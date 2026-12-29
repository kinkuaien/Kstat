import { grade, parseNum, validAnswer } from "./grading.ts";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Copy,
  FileText,
  ListOrdered,
  RotateCcw,
  X,
} from "lucide-react";
import {
  lessonFor,
  examplesFor,
  keyFor,
  pageId,
  pageRange,
  rFor,
  notesFor,
  type Block,
  type Unit,
  type Worked,
  type Target,
  type Example,
} from "./course.ts";
import { countCompleted, type Progress, type Answer } from "./storage.ts";
import { MathLine, Insight, Seg } from "../labs/ui.tsx";
import { MarkedBody, TermRow } from "./emphasis.tsx";
import { QuestionImage } from "../labs/questions.tsx";
import { RReading } from "../labs/r-reading.tsx";

export type LearnProps = { unit: Unit; nav: Target; openSource: (p: string) => void; go: (t: Target) => void };
function Source({ ranges, id, onOpen }: { ranges: number[]; id: string; onOpen: (id: string) => void }) {
  return (
    <button className="pg-link" onClick={() => onOpen(pageId(id, ranges[0]))}>
      <FileText size={14} />
      PDF {pageRange(ranges)}
    </button>
  );
}
export function WarningNotes({ unit, openSource }: { unit: Unit; openSource: (id: string) => void }) {
  const notes = notesFor(unit);
  return (
    <>
      {notes.map((d) => (
        <aside key={d.id} className="notice">
          <h3>
            <CircleAlert size={18} />
            原页核对 · {d.type}
          </h3>
          <p>{d.issue}</p>
          <p>{d.action}</p>
          <div className="notice-end">
            {d.pages.map((p) => (
              <button className="pg-link" key={p} onClick={() => openSource(p)}>
                {p}
              </button>
            ))}
            <small>{d.evidence}</small>
          </div>
        </aside>
      ))}
    </>
  );
}
function Equation({ block: b }: { block: Block }) {
  const [num, show] = useState(1);
  const lines = b.formula ?? [];
  return (
    <>
      {!!lines.length && (
        <div className="logic">
          {lines.slice(0, num).map((f, i) => (
            <div className="eq-row" key={i}>
              {lines.length > 1 && <span className="step-no">{i + 1}</span>}
              <MathLine value={f} />
            </div>
          ))}
          {lines.length > 1 && (
            <div className="step-tools">
              {num < lines.length ? (
                <>
                  <button className="text" onClick={() => show((n) => n + 1)}>
                    展开下一式 <ChevronDown size={16} />
                  </button>
                  <button className="text alt" onClick={() => show(lines.length)}>
                    全部展开
                  </button>
                </>
              ) : (
                <button className="text" onClick={() => show(1)}>
                  收起推导
                </button>
              )}
              <small>
                {num} / {lines.length}
              </small>
            </div>
          )}
        </div>
      )}
      {b.symbols && <p className="symbols">{b.symbols}</p>}
    </>
  );
}
export function Article({ unit, nav, openSource, go }: LearnProps) {
  const a = lessonFor(unit.id);
  useEffect(() => {
    if (nav.block == null) return;
    const raf = requestAnimationFrame(() =>
      document.getElementById("section-" + nav.block)?.scrollIntoView({ block: "start" }),
    );
    return () => cancelAnimationFrame(raf);
  }, [nav]);
  return (
    <div className="paper">
      <p className="lead">{a.intro}</p>
      {a.blocks.map((b, i) => (
        <section className="section" key={i} id={"section-" + i}>
          <div className="line-title">
            <h2>{b.title}</h2>
            <Source ranges={b.pages} id={unit.id} onOpen={openSource} />
          </div>
          <TermRow ids={b.pages.map((n) => pageId(unit.id, n))} open={openSource} />
          <MarkedBody text={b.body} ids={b.pages.map((n) => pageId(unit.id, n))} />
          <Equation block={b} />
        </section>
      ))}
      <Insight>
        <b>容易混淆的地方</b>
        <p>{a.trap}</p>
      </Insight>
      <WarningNotes unit={unit} openSource={openSource} />
      <section className="section">
        <h2>本节要点</h2>
        <p>{a.takeaway}</p>
      </section>
      <button className="primary" onClick={() => go({ id: unit.id, tab: "例题推演" })}>
        试做例题 <ArrowRight size={17} />
      </button>
    </div>
  );
}
export function Recall({ unit, go }: Pick<LearnProps, "unit" | "go">) {
  const [reveal, show] = useState(false);
  return (
    <div className="recall">
      <div>
        <h3>想一想</h3>
        <p>{unit.check}</p>
        {reveal && <p className="recall-answer">{unit.feedback}</p>}
      </div>
      <div>
        <button className="text" aria-expanded={reveal} onClick={() => show(!reveal)}>
          {reveal ? "收起" : "查看提示"}
          <ChevronDown size={16} />
        </button>
        <button className="text" onClick={() => go({ id: unit.id, tab: "知识讲解" })}>
          <BookOpen size={17} />
          阅读讲解
        </button>
      </div>
    </div>
  );
}
function Solution({
  detail: d,
  example: e,
  unit,
  openSource,
}: {
  detail: Worked;
  example?: Example;
  unit: Unit;
  openSource: (id: string) => void;
}) {
  const [level, advance] = useState(0);
  const [draft, write] = useState("");
  const done = level > d.steps.length;
  return (
    <section className="case">
      <div className="line-title">
        <h2>{e ? "例 " + e.number + "　" + e.task : "本节练习例题"}</h2>
        {e && (
          <Source
            ranges={Array.from({ length: e.end - e.start + 1 }, (_, i) => i + e.start)}
            id={e.source}
            onOpen={openSource}
          />
        )}
      </div>
      <p>{d.question}</p>
      <label className="draft">
        <span>先写下你的思路或答案</span>
        <textarea
          rows={2}
          maxLength={1600}
          value={draft}
          onChange={(ev) => write(ev.target.value)}
          placeholder="可选，草稿仅保留在当前例题中"
        />
      </label>
      <div className="walk">
        {d.steps.slice(0, level).map((v, i) => (
          <div key={i} className="walk-row">
            <span>{i + 1}</span>
            <p>{v}</p>
          </div>
        ))}
        {done && (
          <div className="conclusion">
            <h3>
              <CircleCheck size={18} />
              结果与解释
            </h3>
            <p>{d.answer}</p>
            {e && (
              <small>
                {e.evidence === "概念题"
                  ? "概念判断"
                  : e.evidence.includes("规则")
                    ? "R 布局规则核验"
                    : e.evidence + " · 核心数值已复算"}
              </small>
            )}
          </div>
        )}
        <div className="walk-actions">
          {!done && (
            <button className="primary" onClick={() => advance((n) => n + 1)}>
              {level === 0 ? "查看第一步" : level === d.steps.length ? "揭晓答案" : "下一步"}
              <ArrowRight size={17} />
            </button>
          )}
          {done ? (
            <button
              className="secondary"
              onClick={() => {
                advance(0);
                write("");
              }}
            >
              <RotateCcw size={16} />
              重新作答
            </button>
          ) : (
            <button className="text" onClick={() => advance(d.steps.length + 1)}>
              完整解答
            </button>
          )}
          <small>
            {Math.min(level, d.steps.length)} / {d.steps.length} 步
          </small>
        </div>
      </div>
      {level > 0 && e && <WarningNotes unit={unit} openSource={openSource} />}
    </section>
  );
}
export function Cases({ unit, nav, go, openSource }: LearnProps) {
  const a = lessonFor(unit.id),
    options = examplesFor(unit);
  const selected =
    options.find((e) => e.number === nav.example) ?? (nav.example === "local" ? undefined : options[0]);
  return (
    <div className="paper">
      {options.length > 0 && (
        <div className="case-list">
          <Seg
            label="选择例题"
            values={[...options.map((e) => e.number), "local"]}
            names={[...options.map((e) => "例 " + e.number), "迁移例题"]}
            value={selected?.number ?? "local"}
            set={(example) => go({ id: unit.id, tab: "例题推演", example })}
          />
        </div>
      )}
      <Solution
        key={selected?.number ?? "local"}
        detail={selected ?? a.worked}
        example={selected}
        unit={unit}
        openSource={openSource}
      />
      <button className="text" onClick={() => go({ id: unit.id, tab: "随堂练习" })}>
        <ListOrdered size={18} />
        独立做一题
        <ArrowRight size={17} />
      </button>
    </div>
  );
}
function Code({ code }: { code: string }) {
  const [note, tell] = useState("复制");
  const ref = useRef<HTMLElement>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      tell("已复制");
    } catch {
      const sel = window.getSelection();
      if (sel && ref.current) {
        sel.selectAllChildren(ref.current);
        tell("已选中，请复制");
      }
    }
    setTimeout(() => tell("复制"), 2300);
  }
  return (
    <div className="code">
      <button onClick={copy}>
        <Copy size={16} />
        {note}
      </button>
      <pre>
        <code ref={ref}>{code}</code>
      </pre>
    </div>
  );
}
export function RStudy({ unit, nav, go, openSource }: LearnProps) {
  const list = rFor(unit);
  return (
    <div className="paper">
      <p className="subtle">下方是预先运行并核对的 R 示例。复制代码可以在自己的 R 环境中复现。</p>
      {list.map((item) => (
        <details className="rcode" key={item.page.id} open={!nav.r || item.page.id === nav.r}>
          <summary>
            {item.title}
            <ChevronDown size={18} />
          </summary>
          <div className="line-title">
            <h3>输入数据</h3>
            <Source ranges={[item.page.pdf]} id={unit.id} onOpen={openSource} />
          </div>
          <p>{item.input}</p>
          <Code code={item.code} />
          <h3>运行结果</h3>
          <pre className="output">{item.output}</pre>
          <RReading id={item.page.id} />
          <Insight>
            <b>怎样读这段输出</b>
            <p>{item.read}</p>
          </Insight>
          {item.lines?.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </details>
      ))}
      <button className="secondary" onClick={() => go({ id: unit.id, tab: "互动演示" })}>
        回到本节互动演示 <ArrowRight size={16} />
      </button>
    </div>
  );
}
export function Quiz({
  unit,
  nav,
  p,
  record,
  next,
  go,
}: {
  unit: Unit;
  nav: Target;
  p: Progress;
  record: (key: string, ans: Answer) => void;
  next: () => void;
  go: (x: Target) => void;
}) {
  const qs = lessonFor(unit.id).questions;
  const i = nav.quiz != null && qs[nav.quiz] ? nav.quiz : 0;
  const k = keyFor(unit.id, i),
    a = p.responses[k],
    q = qs[i];
  const [value, select] = useState<string | null>(null);
  const [invalid, mark] = useState(false);
  if (!q) return null;
  const result = value === null ? a : undefined;
  const current = value ?? a?.last ?? "";
  function swap(index: number) {
    if (i !== index) go({ id: unit.id, tab: "随堂练习", quiz: index });
  }
  function submit() {
    if (!validAnswer(q, current)) {
      mark(true);
      return;
    }
    const correct = grade(q, current);
    record(k, {
      correct,
      tries: (a?.tries ?? 0) + 1,
      wasWrong: !correct || !!a?.wasWrong,
      when: Date.now(),
      last: current,
    });
    select(null);
    mark(false);
  }
  const explanation = q.kind === "choice" ? q.feedback[Number(current)] : q.explanation;
  const right =
    q.kind === "choice"
      ? String.fromCharCode(65 + q.correct) + " · " + q.options[q.correct]
      : String(q.answer) + " " + q.unit;
  return (
    <div className="paper">
      <div className="q-nav">
        {qs.map((_, j) => (
          <button key={j} className={j === i ? "current" : ""} aria-current={i === j} onClick={() => swap(j)}>
            {p.responses[keyFor(unit.id, j)]?.correct && <Check size={15} />}第 {j + 1} 题
          </button>
        ))}
        <small>
          已答对 {countCompleted(p, unit.id)} / {qs.length}
        </small>
      </div>
      <form
        key={k}
        className="quiz"
        onSubmit={(e) => {
          e.preventDefault();
          if (!result) submit();
        }}
      >
        <h2>{q.prompt}</h2>
        {q.figure && (
          <div className="question-plot">
            <QuestionImage
              g={q.figure}
              locked={!!result}
              value={current !== "" && Number.isFinite(parseNum(current)) ? parseNum(current) : null}
              set={(v) => {
                select(String(v));
                mark(false);
              }}
            />
          </div>
        )}
        {q.kind === "choice" ? (
          <div className="choices" role="group" aria-label="答案选项">
            {q.options.map((s, j) => {
              const picked = String(j) === current;
              return (
                <button
                  type="button"
                  disabled={!!result}
                  aria-pressed={picked}
                  key={j}
                  onClick={() => {
                    select(String(j));
                    mark(false);
                  }}
                  className={
                    result ? (j === q.correct ? "right" : picked ? "wrong" : "") : picked ? "picked" : ""
                  }
                >
                  <i>{String.fromCharCode(65 + j)}</i>
                  <span>{s}</span>
                  {result && (j === q.correct ? <Check size={19} /> : picked ? <X size={19} /> : null)}
                </button>
              );
            })}
          </div>
        ) : (
          <label className="entry">
            <input
              value={current}
              maxLength={120}
              readOnly={!!result}
              type="text"
              autoComplete="off"
              aria-label="数值答案"
              placeholder="输入数值或分数"
              onChange={(e) => {
                select(e.target.value);
                mark(false);
              }}
            />
            <span>{q.unit}</span>
            {q.tolerance > 0 && <small>允许误差 ±{q.tolerance}</small>}
          </label>
        )}
        {invalid && (
          <p role="alert">
            {q.kind === "choice"
              ? "请先选择一个答案。"
              : "请填写有限的数字，单位不用输入。可以用分数，如 1/2。"}
          </p>
        )}
        {result ? (
          <div className={"feedback " + (result.correct ? "right" : "wrong")} role="status">
            <h3>
              {result.correct ? (
                <>
                  <CircleCheck size={18} />
                  答对了
                </>
              ) : (
                <>
                  <CircleAlert size={18} />
                  再看一下这一步
                </>
              )}
            </h3>
            <p>{explanation}</p>
            {!result.correct && (
              <p>
                参考答案为 <b>{right}</b>
                {q.kind === "choice" && "。" + q.feedback[q.correct]}
              </p>
            )}
          </div>
        ) : (
          <button className="primary" type="submit">
            提交答案 <ArrowRight size={17} />
          </button>
        )}
      </form>
      {result && (
        <div className="walk-actions">
          {!result.correct && (
            <button className="primary" onClick={() => select("")}>
              <RotateCcw size={16} />
              再试一次
            </button>
          )}
          {i < qs.length - 1 ? (
            <button className={result.correct ? "primary" : "secondary"} onClick={() => swap(i + 1)}>
              下一题 <ArrowRight size={16} />
            </button>
          ) : countCompleted(p, unit.id) === qs.length ? (
            <button className="primary" onClick={next}>
              完成本节 <ArrowRight size={16} />
            </button>
          ) : (
            <button
              className="secondary"
              onClick={() => swap(qs.findIndex((_, j) => !p.responses[keyFor(unit.id, j)]?.correct))}
            >
              回看未通过题目
            </button>
          )}
          {result.correct && (
            <button className="text alt" onClick={() => select("")}>
              重新作答
            </button>
          )}
          <button className="text" onClick={() => go({ id: unit.id, tab: "知识讲解" })}>
            复习讲解
          </button>
        </div>
      )}
    </div>
  );
}
