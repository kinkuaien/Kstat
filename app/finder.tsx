import { Notation } from "./notation.tsx";
import { memo, useMemo, useRef, useState } from "react";
import { ArrowRight, ChartSpline, ChevronDown, Search } from "lucide-react";
import {
  address,
  chapters,
  guided,
  lessonFor,
  stepForBlock,
  pageRange,
  search,
  searchModes,
  type Hit,
  type SearchMode,
  type Target,
} from "./course.ts";
import { bank, questionTarget } from "./practice.ts";
import { Dot } from "./emphasis.tsx";
import { MathLine, Seg } from "../labs/ui.tsx";

type Go = { go: (t: Target) => void };
const suggestions = [
  "中位数",
  "标准误",
  "正态分布",
  "P 值",
  "置信区间",
  "方差分析",
  "式 2.13",
  "例 8.9",
  "C02-P026",
  "cor.test",
];
export function RelatedStep({ id, block, current, go }: { id: string; block: number; current?: number } & Go) {
  const g = lessonFor(id).guide,
    step = stepForBlock(id, block, current);
  if (!g || (step == null && block !== g.block)) return null;
  return (
    <button
      className="text step-jump"
      title={step == null ? g.title : g.headings[step]}
      onClick={() => go(guided(id, step))}
    >
      <ChartSpline size={16} />
      动手推导{step != null && " · 第 " + (step + 1) + " 步"}
    </button>
  );
}
export function RelatedQuestions({ id, block, go }: { id: string; block: number } & Go) {
  const list = bank.filter((e) => e.id === id && e.section === block);
  return list.map((e) => (
    <button className="text" key={e.key} onClick={() => go(questionTarget(e))}>
      练习第 {e.number} 题 <ArrowRight size={15} />
    </button>
  ));
}

// Typeset one line per result. Expanding a group only typesets the additional
// lines in that group. The full course has over a thousand lines of math.
const FormulaResult = memo(function FormulaResult({ hit, go }: { hit: Hit } & Go) {
  const [show, expand] = useState(false);
  const { id, block } = hit.target;
  const b = lessonFor(id).blocks[block!],
    lines = b.formula!;
  return (
    <article className="lookup">
      <small>
        <Dot id={id} />
        {hit.desc} · PDF {pageRange(b.pages)}
      </small>
      <h3>{hit.title}</h3>
      {!!hit.formulas?.length && <small>关联页编号 · {hit.formulas.join("、")}</small>}
      <div className="lookup-math">
        {lines.slice(0, show ? lines.length : 1).map((s, i) => (
          <div className="lookup-line" key={i}>
            <MathLine value={s} />
            {show && b.reasons?.[i] && <p className="eq-reason">{b.reasons[i]}</p>}
          </div>
        ))}
      </div>
      {show && (
        <>
          <p className="symbols">{b.symbols}</p>
          <Notation lines={lines} id={id} />
        </>
      )}
      <div className="lookup-actions">
        <button className="text" aria-expanded={show} onClick={() => expand(!show)}>
          {show ? "收起" : lines.length > 1 ? "展开 " + lines.length + " 式与符号" : "查看符号含义"}{" "}
          <ChevronDown size={16} />
        </button>
        <button className="text" onClick={() => go(hit.target)}>
          查看讲解 <ArrowRight size={15} />
        </button>
        <RelatedStep id={id} block={block!} go={go} />
        <RelatedQuestions id={id} block={block!} go={go} />
      </div>
    </article>
  );
});

export function Finder({ go }: Go) {
  const [q, set] = useState(""),
    [mode, change] = useState<SearchMode>("全部"),
    [chapter, choose] = useState(""),
    [priority, filter] = useState(false),
    hits = useMemo(() => search(q, mode, chapter, priority), [q, mode, chapter, priority]);
  const equations = mode === "公式速查";
  const [count, more] = useState(1),
    step = equations ? 10 : 35,
    limit = count * step;
  const [i, mark] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  function reset() {
    mark(0);
    more(1);
    if (ref.current) ref.current.scrollTop = 0;
  }
  function move(delta: number) {
    const idx = Math.max(0, Math.min(Math.min(hits.length, limit) - 1, i + delta));
    mark(idx);
    ref.current?.querySelectorAll("[data-match]")[idx]?.scrollIntoView({ block: "nearest" });
  }
  const heading = equations ? " 组公式" : mode === "找练习" ? " 道练习" : " 条内容";
  return (
    <>
      <div className="searchbox">
        <Search size={20} />
        <input
          type="search"
          autoComplete="off"
          aria-label="搜索课程"
          data-focus
          placeholder={
            equations
              ? "输入均值、σ、式 2.13 等"
              : mode === "找练习"
                ? "输入题干关键词或单元名称"
                : "输入知识点、公式编号、例题号或页码"
          }
          value={q}
          onChange={(e) => {
            set(e.target.value);
            reset();
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter" && hits[i]) go(hits[i].target);
            if (["ArrowUp", "ArrowDown"].includes(e.key)) {
              e.preventDefault();
              move(e.key === "ArrowUp" ? -1 : 1);
            }
          }}
        />
      </div>
      <Seg
        label="搜索范围"
        values={searchModes}
        value={mode}
        set={(m) => {
          change(m);
          reset();
          if (m === "全部") {
            choose("");
            filter(false);
          }
        }}
      />
      {mode !== "全部" && (
        <div className="search-filters">
          <div className="search-chapter select">
            <select
              value={chapter}
              aria-label="检索章节"
              onChange={(e) => {
                choose(e.target.value);
                reset();
              }}
            >
              <option value="">全部章节</option>
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.chapter ? c.chapter + " · " : ""}
                  {c.title}
                </option>
              ))}
            </select>
            <ChevronDown size={16} />
          </div>
          <label>
            <input
              type="checkbox"
              checked={priority}
              onChange={(e) => {
                filter(e.target.checked);
                reset();
              }}
            />
            仅红蓝重点
          </label>
        </div>
      )}
      {q.trim() || mode !== "全部" ? (
        <>
          <p className="subtle" role="status">
            {hits.length
              ? "找到 " + hits.length + heading
              : mode === "全部"
                ? "没有匹配的内容。试试更短的关键词，或使用 C02-P026 这样的页码。"
                : "当前范围内没有匹配项。试试切换章节或清空关键词。"}
          </p>
          {!!hits.length && (
            <div className="matches" ref={ref}>
              {hits.slice(0, limit).map((v, j) =>
                equations ? (
                  <div key={address(v.target)} data-match className={j === i ? "selected-formula" : ""}>
                    <FormulaResult hit={v} go={go} />
                  </div>
                ) : (
                  <button
                    data-match
                    className={"list-item" + (j === i ? " highlighted" : "")}
                    key={j}
                    onClick={() => go(v.target)}
                  >
                    <em>{v.type}</em>
                    <span>
                      <b>{v.title}</b>
                      <small>{v.desc}</small>
                    </span>
                    <ArrowRight size={16} />
                  </button>
                ),
              )}
              {limit < hits.length && (
                <button className="text" onClick={() => more(count + 1)}>
                  查看更多
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <p className="subtle">可以从这些内容开始</p>
          <div className="keywords">
            {suggestions.map((s) => (
              <button key={s} className="secondary" onClick={() => set(s)}>
                {s}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
