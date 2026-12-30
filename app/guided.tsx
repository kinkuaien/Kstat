import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
  ChartSpline,
  Check,
  ChevronDown,
  CircleCheck,
  CircleHelp,
  ListOrdered,
  RotateCcw,
  SlidersHorizontal,
  Lightbulb,
} from "lucide-react";
import { marker, legend, flag } from "./emphasis.tsx";
import { activityFor } from "../labs/guides/activities.ts";
import { Equation } from "./learn.tsx";
import { Notation } from "./notation.tsx";
import { guides } from "../labs/guides/index.ts";
import type { Frame, Guide, Control } from "../labs/guides/types.ts";
import { Diagram } from "../labs/diagram.tsx";
import { MathLine, Range, Seg } from "../labs/ui.tsx";
import {
  guided,
  lessonFor,
  proofTarget,
  pageRange,
  pagesOf,
  type Proof,
  type Unit,
  type Target,
} from "./course.ts";
import type { PathState, Verified } from "./progress.ts";

type Props = {
  unit: Unit;
  go: (target: Target) => void;
  data?: PathState;
  openProof?: boolean;
  proofLevel: number;
  unfoldProof: (n: number) => void;
  verified: boolean;
  save: (state: Omit<PathState, "when">) => void;
};
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);
function Equations({ math }: { math: Frame["math"] }) {
  const lines = Array.isArray(math) ? math : math ? [math] : [];
  return !lines.length ? null : (
    <div className="gd-math">
      {lines.map((f, j) => (
        <MathLine key={j} value={f} />
      ))}
    </div>
  );
}

function Comparison({
  guide,
  origin,
  frames,
  step,
  jump,
}: {
  guide: Guide;
  origin: number[];
  frames: Frame[];
  step: number;
  jump: (index: number) => void;
}) {
  const before = useMemo(() => guide.frames(origin), [guide, origin]);
  const changed = (_: Frame, i: number) => before[i].result !== frames[i].result;
  const unchanged = !changed(frames[step], step);
  const later = frames.findIndex((f, i) => i > step && changed(f, i));
  const next = later >= 0 ? later : frames.findIndex(changed);
  return (
    <div className="gd-before">
      <b>对照条件</b>
      <div className="gd-diff">
        {guide.controls.map((control, i) => {
          const value = guide.compare.values[i];
          const describe = (v: number) => control.choices?.[v] ?? v + (control.unit ?? "");
          return origin[i] === value ? null : (
            <div className="gd-change" key={i}>
              <span>{control.label}</span>{" "}
              <strong>
                {describe(origin[i])} → {describe(value)}
              </strong>
            </div>
          );
        })}
        {unchanged ? (
          <>
            <p>这一步的结论相同。{next < 0 && "对照两次的图和算式，看看哪些量变了，哪些关系保留下来。"}</p>
            {next >= 0 && (
              <button className="text gd-different" onClick={() => jump(next)}>
                看第 {next + 1} 步的变化 · {frames[next].title} <ArrowRight size={16} />
              </button>
            )}
          </>
        ) : (
          <>
            <small>改动前的结果</small>
            <p>{before[step].result}</p>
          </>
        )}
      </div>
    </div>
  );
}

function Checkpoint({
  guide,
  choice,
  answer,
}: {
  guide: Guide;
  choice?: number;
  answer: (i?: number) => void;
}) {
  const q = guide.check,
    correct = choice === q.correct;
  return (
    <section className="gd-check" aria-labelledby="gd-question">
      <div className="gd-kicker">
        <CircleHelp size={17} />
        换个例子试试
      </div>
      <h3 id="gd-question">{q.question}</h3>
      <div className="gd-answers" role="group" aria-label="选一个答案，立即查看理由">
        {q.answers.map((s, i) => (
          <button
            type="button"
            aria-pressed={choice === i}
            onClick={() => answer(i)}
            key={s}
            data-correct={i === choice ? correct : undefined}
          >
            <span>{String.fromCharCode(65 + i)}</span>
            {s}
            {choice === i && correct && <Check size={18} />}
          </button>
        ))}
      </div>
      <div role="status">
        {choice != null && (
          <div className={"gd-feedback " + (correct ? "is-true" : "is-false")}>
            <p>
              <strong>{correct ? "答对了。" : "再想一步。"}</strong>
              {q.feedback[choice]}
            </p>
            <button className="text" onClick={() => answer()}>
              <RotateCcw size={15} />
              重新作答
            </button>
          </div>
        )}
      </div>
      <small>这道自检题可以反复尝试，不计入随堂练习成绩。</small>
    </section>
  );
}

function ProofPane({
  id,
  proof,
  expanded,
  proofLevel,
  unfoldProof,
}: { id: string; proof: Proof; expanded?: boolean } & Pick<Props, "proofLevel" | "unfoldProof">) {
  const panel = useRef<HTMLDetailsElement>(null);
  useLayoutEffect(() => {
    if (!expanded || !panel.current) return;
    const current = panel.current;
    current.open = true;
    const frame = requestAnimationFrame(() => current.scrollIntoView({ block: "start", behavior: "instant" }));
    return () => cancelAnimationFrame(frame);
  }, [expanded]);
  function reveal(n: number) {
    unfoldProof(n);
    requestAnimationFrame(() => {
      const current = panel.current;
      if (!current?.open) return;
      // Keep the next line visible after it moves the button on short screens.
      const element = n === proofLevel + 1 ? current.querySelector(".step-tools") : current;
      element?.scrollIntoView({ block: element === current ? "start" : "nearest", behavior: "instant" });
    });
  }
  return (
    <details ref={panel} className="gd-proof">
      <summary>
        <span>再推一步</span>
        {proof.title}
      </summary>
      <p>{proof.body}</p>
      <Equation
        id={id}
        num={proofLevel}
        show={reveal}
        block={{
          title: proof.title,
          body: proof.body,
          pages: [],
          formula: proof.lines.map(([math]) => math),
          reasons: proof.lines.map(([, reason]) => reason),
        }}
      />
      <div className="gd-back">
        <button
          type="button"
          className="text"
          onClick={() => {
            const heading = panel.current?.closest("section")?.querySelector<HTMLElement>("#gd-step-title");
            heading?.focus({ preventScroll: true });
            heading?.scrollIntoView({ block: "start", behavior: "instant" });
          }}
        >
          <ChartSpline size={16} />
          回到本步图表
        </button>
        <small>推导按题设展开，图表保留你调过的参数。</small>
      </div>
    </details>
  );
}

export function Guided({ unit, go, data, save, verified, openProof, proofLevel, unfoldProof }: Props) {
  const guide = guides[unit.id];
  const initial = useMemo(() => guide.controls.map((c) => c.initial), [guide]);
  const { step, values, choice } = data ?? { step: 0, values: initial, choice: undefined };
  const [origin, keep] = useState<number[] | null>(null);
  const [showAll, toggle] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const frames = useMemo(() => guide.frames(values), [guide, values]);
  const n = frames.length,
    frame = frames[step],
    q = guide.check;
  const comparing = same(guide.compare.values, values);
  const shown = (c: Control) => !c.steps || c.steps.includes(step + 1);
  const canCompare = guide.controls.some((c, i) => shown(c) && c.initial !== guide.compare.values[i]);
  const lesson = lessonFor(unit.id),
    block = lesson.guide?.links[step] ?? guide.block,
    ref = lesson.blocks[block];
  const jump = (index: number) => {
    save({ step: index, values, choice });
    requestAnimationFrame(() => {
      const root = top.current,
        scroll = root?.closest(".scroll");
      if (!root || !scroll) return;
      const section = root.querySelector<HTMLElement>(".gd-inner");
      const steps = root.querySelector<HTMLElement>(".gd-stepper");
      const box = scroll.getBoundingClientRect();
      if (!steps || !section) return;
      const current = steps.querySelector<HTMLElement>('[aria-current="step"]');
      if (current && steps.scrollWidth > steps.clientWidth) {
        const x = current.getBoundingClientRect(),
          b = steps.getBoundingClientRect();
        if (x.left < b.left + 4 || x.right > b.right - 4)
          steps.scrollLeft += x.left + x.width / 2 - b.left - b.width / 2;
      }
      const first = box.height < 760 || box.width < 640 ? steps : root;
      if (
        first.getBoundingClientRect().top < box.top - 8 ||
        section.getBoundingClientRect().bottom > box.bottom - 8
      )
        first.scrollIntoView({ block: "start", behavior: "instant" });
    });
  };
  const adjust = (v: number[]) => save({ step, values: v, choice });
  const change = (k: number, value: number) => {
    keep(null);
    adjust(values.map((v, i) => (i === k ? Number(value.toPrecision(12)) : v)));
  };
  function swap() {
    if (comparing) {
      adjust(origin ?? initial);
      keep(null);
    } else {
      keep(values);
      adjust(guide.compare.values);
    }
  }
  const source = () => go({ id: unit.id, tab: "知识讲解", block });
  return (
    <div className="guided" ref={top} data-unit={unit.id} data-step={step}>
      <header className="gd-header">
        <h2>{guide.title}</h2>
        <div className="gd-header-actions">
          {activityFor(unit.id) && (
            <button className="text gd-try" onClick={() => go({ ...guided(unit.id), activity: true })}>
              {verified ? <CircleCheck size={16} /> : <SlidersHorizontal size={16} />}
              {verified ? "已验证 · 再试" : "动手验证"}
            </button>
          )}
          <button className="text alt gd-review" aria-expanded={showAll} onClick={() => toggle(!showAll)}>
            <ListOrdered size={16} />
            {showAll ? "收起回顾" : "连起来看"}
            <ChevronDown size={15} />
          </button>
          <button
            className="text alt gd-reset"
            onClick={() => {
              keep(null);
              save({ step: 0, values: initial });
              toggle(false);
            }}
          >
            <RotateCcw size={16} />
            从头学
          </button>
        </div>
      </header>
      {showAll && (
        <section className="gd-overview" aria-label="完整过程">
          <p>按目前的参数回看全过程。点步骤标题可以回到对应的图。</p>
          {frames.map((s, i) => (
            <div className="gd-summary-step" key={i}>
              <button
                className="text"
                onClick={() => {
                  toggle(false);
                  jump(i);
                }}
              >
                {i + 1}　{s.title}
                <ArrowRight size={16} />
              </button>
              <p>{s.why}</p>
              <Equations math={s.math} />
              <p className="gd-answer">{s.result}</p>
            </div>
          ))}
          <button
            className="text"
            onClick={() => {
              toggle(false);
              jump(step);
            }}
          >
            回到当前步骤 <ArrowRight size={16} />
          </button>
        </section>
      )}
      <div className="gd-stepper" role="group" aria-label="选择推导步骤">
        {frames.map((s, i) => (
          <button
            key={i}
            className={step > i ? "past" : ""}
            onClick={() => jump(i)}
            aria-label={`第 ${i + 1} 步，${s.title}`}
            title={s.title}
            aria-current={step === i ? "step" : undefined}
          >
            <span>{i + 1}</span>
          </button>
        ))}
        <button
          className="gd-end"
          aria-label="换个例子自检"
          aria-current={step === n ? "step" : undefined}
          onClick={() => jump(n)}
        >
          <span>{choice === q.correct && <CircleCheck size={15} />}自检</span>
        </button>
      </div>
      <div className="gd-inner">
        {frame ? (
          <section aria-labelledby="gd-step-title">
            <div className="gd-title">
              <h3 id="gd-step-title" tabIndex={-1} aria-live="polite" aria-atomic="true">
                <small>
                  {step + 1} / {n}
                </small>
                {frame.title}
              </h3>
              <nav className="gd-skip" aria-label="推导翻步">
                <button className="icon" disabled={!step} aria-label="上一步" onClick={() => jump(step - 1)}>
                  <ArrowLeft size={18} />
                </button>
                <button className="primary gd-next" onClick={() => jump(step + 1)}>
                  {step + 1 === n ? "试一题" : "下一步"}
                  <ArrowRight size={16} />
                </button>
              </nav>
            </div>
            <p className="gd-why">{frame.why}</p>
            <div className="gd-work">
              <div className="gd-drawing">
                <Diagram
                  key={step}
                  figure={frame.figure}
                  controls={guide.controls}
                  values={values}
                  change={change}
                />
                <Equations math={frame.math} />
                {frame.math && (
                  <Notation id={unit.id} lines={Array.isArray(frame.math) ? frame.math : [frame.math]} />
                )}
              </div>
              <div className="gd-controls">
                {guide.controls.map(
                  (control, i) =>
                    shown(control) &&
                    !control.embedded && (
                      <ControlView key={i} control={control} value={values[i]} set={(v) => change(i, v)} />
                    ),
                )}
                <div className="gd-settings">
                  {canCompare && (
                    <button className="gd-compare" onClick={swap} aria-pressed={comparing}>
                      <ArrowRightLeft size={16} />
                      {comparing ? (origin ? "回到刚才的设置" : "回到初始值") : guide.compare.label}
                    </button>
                  )}
                  <button
                    className="text alt"
                    disabled={same(initial, values)}
                    onClick={() => {
                      keep(null);
                      adjust(initial);
                    }}
                  >
                    <RotateCcw size={14} />
                    还原参数
                  </button>
                </div>
              </div>
            </div>
            <div className="gd-result" role="status" aria-atomic="true">
              <b>读结果</b>
              <p>{frame.result}</p>
            </div>
            {canCompare && comparing && origin && (
              <Comparison guide={guide} origin={origin} frames={frames} step={step} jump={jump} />
            )}
            {lesson.guide?.proof?.step === step + 1 && (
              <ProofPane
                id={unit.id}
                proof={lesson.guide.proof}
                expanded={openProof}
                proofLevel={proofLevel}
                unfoldProof={unfoldProof}
              />
            )}
            <div className="gd-forward">
              <button className="text" onClick={() => jump(step + 1)}>
                {step + 1 === n ? "用新例子检查理解" : "接下来学" + " · " + frames[step + 1].title}
                <ArrowRight size={17} />
              </button>
            </div>
          </section>
        ) : (
          <>
            <Checkpoint guide={guide} choice={choice} answer={(choice) => save({ step, values, choice })} />
            <div className="gd-links">
              <button className="text alt" onClick={() => jump(n - 1)}>
                <ArrowLeft size={16} />
                回看最后一步
              </button>
              <button className="primary" onClick={() => go({ id: unit.id, tab: "随堂练习" })}>
                进入随堂练习
                <ArrowRight size={16} />
              </button>
            </div>
          </>
        )}
      </div>
      <StudyTerms unit={unit} go={go} />
      <div className="gd-references">
        <button className="text" onClick={source}>
          <BookOpen size={17} />
          查看讲解 · {ref.title}
          <small>第 {pageRange(ref.pages)} 页</small>
        </button>
        <button className="text alt" onClick={() => go({ id: unit.id, tab: "互动演示" })}>
          <ChartSpline size={17} />
          自由操作图表
        </button>
      </div>
    </div>
  );
}

function ControlView({
  control: c,
  value,
  set,
}: {
  control: Control;
  value: number;
  set: (n: number) => void;
}) {
  if (c.choices)
    return (
      <Seg
        label={c.label}
        showLabel
        names={c.choices}
        values={c.choices.map((_, j) => j)}
        value={value}
        set={set}
      />
    );
  return <Range label={c.label} min={c.min} max={c.max} step={c.step} value={value} set={set} unit={c.unit} />;
}

function StudyTerms({ unit, go }: Pick<Props, "unit" | "go">) {
  const links = useMemo(() => {
    const blocks = lessonFor(unit.id).blocks;
    return pagesOf(unit).flatMap((p) => {
      const tags = marker(p.id);
      if (!tags) return [];
      const possible = blocks.map((b, i) => ({ b, i })).filter(({ b }) => b.pages.includes(p.pdf));
      return (["red", "blue"] as const).flatMap((h) =>
        (tags[h] ?? []).map((word) => {
          const target =
            possible.find(({ b }) => b.title.includes(word)) ??
            possible.find(({ b }) => b.body.includes(word)) ??
            possible[0];
          return { word, h, page: p.pdf, block: target?.i };
        }),
      );
    });
  }, [unit]);
  return !links.length ? null : (
    <details className="gd-terms">
      <summary>
        正文红蓝重点 <span>按页回看讲解 · {links.length} 处</span>
      </summary>
      <div className="terms">
        {links.map(({ h, word, page, block }, i) => (
          <button
            key={i}
            type="button"
            className={h}
            aria-label={legend[h] + " " + word + " 第 " + page + " 页讲解"}
            onClick={() => go({ id: unit.id, tab: "知识讲解", block })}
          >
            {word}
            <small>第 {page} 页</small>
          </button>
        ))}
      </div>
    </details>
  );
}

type Feedback = "try" | "miss" | "success" | "show";
export function ActivityView({
  unit,
  go,
  onSolved,
  verified,
}: Pick<Props, "unit" | "go"> & { onSolved: (v: number) => void; verified?: Verified }) {
  const task = activityFor(unit.id)!;
  const guide = guides[unit.id],
    ctrl = guide.controls[task.control],
    lesson = lessonFor(unit.id),
    proof = lesson.guide?.proof,
    block = lesson.guide?.links[task.step - 1] ?? guide.block;
  const [value, choose] = useState(verified?.value ?? ctrl.initial);
  const [status, update] = useState<Feedback>(verified ? "success" : "try");
  const [hint, reveal] = useState(false);
  const c = flag(unit.id)!;
  const root = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = root.current,
      parent = panel?.closest(".scroll");
    if (panel && parent && panel.getBoundingClientRect().bottom > parent.getBoundingClientRect().bottom)
      panel.scrollIntoView({ block: "start", behavior: "instant" });
  }, [unit.id]);
  const current = useMemo(
    () => guide.frames(guide.controls.map((c, i) => (task.control === i ? value : c.initial)))[task.step - 1],
    [guide, task, value],
  );
  const reset = () => {
    choose(ctrl.initial);
    update("try");
    reveal(false);
  };
  function focusFeedback() {
    requestAnimationFrame(() => feedback.current?.scrollIntoView({ block: "nearest", behavior: "instant" }));
  }
  function verify() {
    if (status === "show") return;
    if (task.accepts(value)) {
      onSolved(value);
      update("success");
    } else {
      update("miss");
      reveal(true);
    }
    focusFeedback();
  }
  const solved = status === "success",
    shown = status === "show";
  return (
    <div
      className="guided gd-activity"
      ref={root}
      data-unit={unit.id}
      data-step={task.step - 1}
      data-state={status}
    >
      <header className="gd-header">
        <h2>
          <SlidersHorizontal size={19} /> 动手验证 · {unit.title}{" "}
          <small className={"term-text " + c.kind}>{legend[c.kind]}</small>
        </h2>
        <div className="gd-header-actions">
          <button className="text" onClick={() => go(guided(unit.id))}>
            <ArrowLeft size={16} />
            回到推导
          </button>
          <button className="text alt gd-restart" onClick={reset}>
            <RotateCcw size={16} />
            重新试
          </button>
        </div>
      </header>
      <section className="gd-inner" aria-labelledby="gd-task-title">
        <h3 id="gd-task-title">{task.goal}</h3>
        <div className="gd-work">
          <div className="gd-drawing">
            <Diagram
              figure={current.figure}
              controls={guide.controls}
              values={guide.controls.map((c, i) => (i === task.control ? value : c.initial))}
              change={(_, v) => {
                choose(v);
                if (!shown) update("try");
              }}
              editable={task.control}
            />
            <Equations math={current.math} />
            {current.math && <Notation id={unit.id} lines={[current.math].flat()} />}
          </div>
          <div className="gd-controls">
            <ControlView
              control={ctrl}
              value={value}
              set={(v) => {
                choose(Number(v.toPrecision(12)));
                if (!shown) update("try");
              }}
            />
            <div className="gd-fixed">
              {guide.controls.map((item, i) =>
                i === task.control ||
                item.embedded ||
                (item.steps && !item.steps.includes(task.step)) ? null : (
                  <span key={i}>
                    {item.label}　{item.choices?.[item.initial] ?? String(item.initial) + (item.unit ?? "")}
                  </span>
                ),
              )}
            </div>
            <div className="gd-verify">
              {shown ? (
                <button className="primary gd-redo" onClick={reset}>
                  自己试一次
                </button>
              ) : solved ? (
                <button className="primary gd-redo" onClick={reset}>
                  <RotateCcw size={16} />
                  再试一次
                </button>
              ) : (
                <button className="primary gd-submit" onClick={verify}>
                  检查结果
                </button>
              )}
              {!solved && !shown && (
                <button className="text gd-hint" aria-expanded={hint} onClick={() => reveal(!hint)}>
                  <Lightbulb size={16} />
                  {hint ? "收起提示" : "看提示"}
                </button>
              )}
            </div>
            {hint && !solved && !shown && (
              <div className="gd-clue">
                <p>{task.hint}</p>
                <button
                  className="text gd-demo"
                  onClick={() => {
                    choose(task.example);
                    update("show");
                    focusFeedback();
                  }}
                >
                  看看示范 <ArrowRight size={15} />
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="gd-result" role="status" aria-atomic="true">
          <b>当前结果</b>
          <p>{current.result}</p>
        </div>
        <div role="status" ref={feedback}>
          {status !== "try" && (
            <div className={"gd-feedback " + (solved ? "is-true" : shown ? "is-shown" : "is-false")}>
              <p>
                <strong>{solved ? "验证通过。" : shown ? "示范不计入验证。" : "还没达到目标。"}</strong>
                {status === "miss"
                  ? "对照当前结果和目标，按提示调一调，再检查一次。"
                  : shown && value !== task.example
                    ? "可以继续观察。点「自己试一次」可重新从初始条件出发。"
                    : task.insight}
              </p>
            </div>
          )}
        </div>
        {proof && status !== "try" && (
          <button className="text gd-proof-link" onClick={() => go(proofTarget(unit.id, proof))}>
            <CircleHelp size={16} />
            <span>{proof.title}</span>
          </button>
        )}
        <div className="gd-forward">
          <button className="text" onClick={() => go({ id: unit.id, tab: "知识讲解", block })}>
            查看原理 · {lesson.blocks[block].title}
            <ArrowRight size={16} />
          </button>
        </div>
      </section>
      <div className="gd-references">
        <button className="text" onClick={() => go(guided(unit.id))}>
          <ListOrdered size={17} />
          继续分步推导
        </button>
        <small>{verified ? "已保存这次独立验证" : "独立完成后保存记录"} · 不计入随堂练习</small>
      </div>
      <StudyTerms unit={unit} go={go} />
    </div>
  );
}
