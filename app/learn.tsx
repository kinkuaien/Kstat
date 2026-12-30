import { Notation } from "./notation.tsx";
import { RelatedQuestions, RelatedStep } from "./finder.tsx";
import { grade, parseNum, validAnswer } from "./grading.ts";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChartSpline,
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
import { countCompleted, solutionKey, type Progress, type SolutionState } from "./progress.ts";
import { accept, byKey, numberHint, sectionTarget, type Entry } from "./practice.ts";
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
export function Equation({
  id,
  block: b,
  num: level,
  show: unfold,
}: {
  id: string;
  block: Block;
  num?: number;
  show?: (n: number) => void;
}) {
  const [local, setLocal] = useState(1);
  const num = level ?? local,
    show = unfold ?? setLocal;
  const lines = b.formula ?? [];
  return (
    <>
      {!!lines.length && (
        <div className="logic">
          {lines.slice(0, num).map((f, i) => (
            <div className="eq-row" key={i}>
              {lines.length > 1 && <span className="step-no">{i + 1}</span>}
              <div className="eq-pair">
                <MathLine value={f} />
                {b.reasons?.[i] && <p className="eq-reason">{b.reasons[i]}</p>}
              </div>
            </div>
          ))}
          {lines.length > 1 && (
            <div className="step-tools">
              {num < lines.length ? (
                <>
                  <button type="button" className="text" onClick={() => show(num + 1)}>
                    展开下一式 <ChevronDown size={16} />
                  </button>
                  <button type="button" className="text alt" onClick={() => show(lines.length)}>
                    全部展开
                  </button>
                </>
              ) : (
                <button type="button" className="text" onClick={() => show(1)}>
                  收起推导
                </button>
              )}
              {num > 1 && lines.length > 2 && (
                <button type="button" className="text" onClick={() => show(num - 1)}>
                  退回一式
                </button>
              )}
              <small aria-live="polite">
                {num} / {lines.length}
              </small>
            </div>
          )}
        </div>
      )}
      {b.symbols && <p className="symbols">{b.symbols}</p>}
      {!!lines.length && <Notation id={id} lines={lines.slice(0, num)} />}
    </>
  );
}
export function Article({
  unit,
  nav,
  openSource,
  go,
  readingAt,
  step,
  expanded,
  unfold,
}: LearnProps & {
  readingAt: (block?: number) => void;
  step?: number;
  expanded: Progress["unfolded"];
  unfold: (key: string, n: number) => void;
}) {
  const a = lessonFor(unit.id);
  const paper = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = paper.current!;
    const scroll = root.closest<HTMLElement>(".scroll")!;
    const blocks = [...root.querySelectorAll<HTMLElement>("section[id]")];
    let timer: number | undefined;
    let pending = false;
    function update() {
      if (!pending || !root.isConnected) return;
      pending = false;
      const top = scroll.getBoundingClientRect().top + Math.min(180, scroll.clientHeight * 0.3);
      let block: number | undefined;
      if (scroll.scrollTop > 2)
        blocks.forEach((el, i) => {
          if (el.getBoundingClientRect().top <= top) block = i;
        });
      readingAt(block);
    }
    function moved() {
      pending = true;
      clearTimeout(timer);
      timer = window.setTimeout(update, 160);
    }
    let raf = requestAnimationFrame(() => {
      if (nav.block != null) blocks[nav.block]?.scrollIntoView({ block: "start" });
      // Wait until the initial anchor alignment is finished before listening.
      raf = requestAnimationFrame(() => scroll.addEventListener("scroll", moved, { passive: true }));
    });
    window.addEventListener("pagehide", update);
    return () => {
      cancelAnimationFrame(raf);
      scroll.removeEventListener("scroll", moved);
      window.removeEventListener("pagehide", update);
      clearTimeout(timer);
    };
  }, [nav]);
  return (
    <div className="paper" ref={paper}>
      <p className="lead">{a.intro}</p>
      {a.guide && (
        <button className="text inline-guide" onClick={() => go({ id: unit.id, tab: "跟着学" })}>
          <ListOrdered size={17} />
          跟着学 · {a.guide.title}
          <ArrowRight size={16} />
        </button>
      )}
      {a.blocks.map((b, i) => (
        <section className="section" key={i} id={"section-" + i}>
          <div className="line-title">
            <h2>{b.title}</h2>
            <Source ranges={b.pages} id={unit.id} onOpen={openSource} />
          </div>
          <TermRow ids={b.pages.map((n) => pageId(unit.id, n))} open={openSource} />
          <MarkedBody text={b.body} ids={b.pages.map((n) => pageId(unit.id, n))} />
          <Equation
            id={unit.id}
            block={b}
            num={expanded[unit.id + "/" + i]?.level ?? 1}
            show={(n) => unfold(unit.id + "/" + i, n)}
          />
          <div className="review-links">
            <RelatedStep id={unit.id} block={i} current={step} go={go} />
            <RelatedQuestions id={unit.id} block={i} go={go} />
          </div>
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
  state,
  save,
  unit,
  openSource,
}: {
  detail: Worked;
  state?: SolutionState;
  save: (value: SolutionState) => void;
  example?: Example;
  unit: Unit;
  openSource: (id: string) => void;
}) {
  const level = state?.level ?? 0,
    draft = state?.draft ?? "";
  const advance = (n: number) => save({ level: n, draft, when: Date.now() });
  const write = (v: string) => save({ level, draft: v, when: Date.now() });
  const [clearing, ask] = useState(false);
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
          onChange={(ev) => {
            ask(false);
            write(ev.target.value);
          }}
          placeholder="可选，切换例题后仍会保留"
        />
      </label>
      {(level > 0 || draft) && (
        <div className="draft-meta">
          <small>草稿与步骤随学习记录保存</small>
          {draft && (
            <button
              className="text alt"
              onClick={() => {
                if (clearing) {
                  write("");
                  ask(false);
                } else ask(true);
              }}
            >
              {clearing ? "确认清空草稿" : "清空草稿"}
            </button>
          )}
          {clearing && (
            <button className="text" onClick={() => ask(false)}>
              取消
            </button>
          )}
        </div>
      )}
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
            <button className="primary" onClick={() => advance(level + 1)}>
              {level === 0 ? "查看第一步" : level === d.steps.length ? "揭晓答案" : "下一步"}
              <ArrowRight size={17} />
            </button>
          )}
          {done ? (
            <button
              className="secondary"
              onClick={() => {
                advance(0);
              }}
            >
              <RotateCcw size={16} />
              收起解答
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
export function Cases({
  unit,
  nav,
  go,
  openSource,
  p,
  write,
}: LearnProps & { p: Progress; write: (p: Progress) => void }) {
  const a = lessonFor(unit.id),
    options = examplesFor(unit);
  const selected =
    options.find((e) => e.number === nav.example) ?? (nav.example === "local" ? undefined : options[0]);
  const key = solutionKey(unit.id, selected?.number);
  const start = Math.max(
    0,
    a.questions.findIndex((_, i) => !p.responses[keyFor(unit.id, i)]?.correct),
  );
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
        state={p.solutions[key]}
        save={(v) => write({ ...p, solutions: { ...p.solutions, [key]: v } })}
        example={selected}
        unit={unit}
        openSource={openSource}
      />
      <div className="walk-actions">
        {unit.id === "C03-U13" && !selected && (
          <button className="secondary" onClick={() => go({ id: unit.id, tab: "互动演示", preset: "height" })}>
            <ChartSpline size={17} />
            用曲线验证株高例题
          </button>
        )}
        <button className="text" onClick={() => go({ id: unit.id, tab: "随堂练习", quiz: start })}>
          <ListOrdered size={18} />
          独立做一题
          <ArrowRight size={17} />
        </button>
      </div>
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
export function QuestionForm({
  item,
  current,
  select,
  submit: send,
  checked,
}: {
  item: Entry;
  current: string;
  select: (v: string) => void;
  submit: () => void;
  checked: boolean;
}) {
  const { q } = item,
    block = lessonFor(item.id).blocks[item.section];
  const [invalid, mark] = useState(false);
  const result = checked ? { correct: grade(q, current) } : undefined;
  const feedback = useRef<HTMLDivElement>(null);
  const submitted = useRef(false);
  useEffect(() => {
    if (!checked || !submitted.current) return;
    submitted.current = false;
    feedback.current?.scrollIntoView({ block: "nearest" });
  }, [checked]);
  function submit() {
    if (!validAnswer(q, current)) {
      mark(true);
      return;
    }
    mark(false);
    submitted.current = true;
    send();
  }
  const hint = checked ? numberHint(item, current) : undefined;
  const explanation = q.kind === "choice" ? q.feedback[Number(current)] : q.explanation;
  const right =
    q.kind === "choice"
      ? String.fromCharCode(65 + q.correct) + " · " + q.options[q.correct]
      : String(q.answer) + " " + q.unit;
  return (
    <form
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
          {q.kind === "choice" ? "请先选择一个答案。" : "请填写有限的数字，单位不用输入。可以用分数，如 1/2。"}
        </p>
      )}
      {result ? (
        <div ref={feedback} className={"feedback " + (result.correct ? "right" : "wrong")} role="status">
          <h3>
            {result.correct ? (
              <>
                <CircleCheck size={18} />
                答对了
              </>
            ) : (
              <>
                <CircleAlert size={18} />
                {hint ? "检查你的计算" : "再看一下这一步"}
              </>
            )}
          </h3>
          {hint && (
            <p className="numeric-hint">
              <strong>核对这一步</strong>
              {hint}
            </p>
          )}
          <p>{explanation}</p>
          {!result.correct && (
            <p>
              参考答案为 <b>{right}</b>
              {q.kind === "choice" && "。" + q.feedback[q.correct]}
            </p>
          )}
          <details className="check-concept">
            <summary>
              回看考点 · {block.title}
              <ChevronDown size={17} />
            </summary>
            <p>{block.body}</p>
            <Equation id={item.id} block={block} />
            <small>课件第 {pageRange(block.pages)} 页</small>
          </details>
        </div>
      ) : (
        <button className="primary" type="submit">
          提交答案 <ArrowRight size={17} />
        </button>
      )}
    </form>
  );
}
export function Quiz({
  unit,
  nav,
  p,
  write,
  next,
  go,
  practice,
}: {
  unit: Unit;
  nav: Target;
  p: Progress;
  write: (p: Progress) => void;
  next: () => void;
  go: (t: Target) => void;
  practice: () => void;
}) {
  const qs = lessonFor(unit.id).questions;
  const i = nav.quiz ?? 0,
    k = keyFor(unit.id, i);
  const item = byKey.get(k)!;
  const result = p.working[k] ? undefined : p.responses[k];
  const current = p.working[k]?.input ?? result?.last ?? "";
  function select(input: string) {
    write({ ...p, working: { ...p.working, [k]: { input, when: Date.now() } } });
  }
  function swap(index: number) {
    if (i !== index) go({ id: unit.id, tab: "随堂练习", quiz: index });
  }
  return (
    <div className="paper">
      <div className="q-nav">
        {qs.map((_, j) => (
          <button
            key={j}
            className={
              (j === i ? "current" : "") +
              (p.responses[keyFor(unit.id, j)]?.correct === false ? " pending-question" : "")
            }
            aria-current={i === j}
            onClick={() => swap(j)}
          >
            {p.responses[keyFor(unit.id, j)]?.correct && <Check size={15} />}第 {j + 1} 题
          </button>
        ))}
        <small>
          已答对 {countCompleted(p, unit.id)} / {qs.length}
        </small>
      </div>
      <QuestionForm
        key={k}
        item={item}
        checked={!!result}
        current={current}
        select={select}
        submit={() => write(accept(p, k, current))}
      />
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
            qs.some((_, j) => i !== j && !p.responses[keyFor(unit.id, j)]?.correct) && (
              <button
                className="secondary"
                onClick={() =>
                  swap(qs.findIndex((_, j) => i !== j && !p.responses[keyFor(unit.id, j)]?.correct))
                }
              >
                回看未通过题目
              </button>
            )
          )}
          {result.correct && countCompleted(p, unit.id) === qs.length && (
            <button className="secondary" onClick={practice}>
              练习本章
            </button>
          )}
          {result.correct && (
            <button className="text alt" onClick={() => select("")}>
              重新作答
            </button>
          )}
          <button className="text" onClick={() => go(sectionTarget(item))}>
            复习讲解
          </button>
        </div>
      )}
    </div>
  );
}
