import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  CircleAlert,
  ListChecks,
  RotateCcw,
  SquarePen,
} from "lucide-react";
import { chapters, labelOf, ordinal, units, type Target } from "./course.ts";
import { describePlace, resume, type Progress } from "./progress.ts";
import { QuestionForm } from "./learn.tsx";
import { Dot } from "./emphasis.tsx";
import { Seg, Select } from "../labs/ui.tsx";
import {
  answerRound,
  bank,
  byKey,
  chapterItems,
  currentIndex,
  defaults,
  describe,
  finished,
  modes,
  pool,
  results,
  scopes,
  sectionTarget,
  selectRound,
  startRound,
  tally,
  type Selection,
} from "./practice.ts";

export type PracticeOpen = (filter?: Partial<Selection>) => void;
type Props = { p: Progress; go: (t: Target) => void };
type Totals = ReturnType<typeof tally>;
function Meter({ stats: s }: { stats: Totals }) {
  return (
    <div className="review-bar" aria-hidden>
      <i style={{ width: (s.right * 100) / s.total + "%" }} />
      <i style={{ width: (s.wrong * 100) / s.total + "%" }} />
    </div>
  );
}
function Counts({ stats: s }: { stats: Totals }) {
  return (
    <div className="review-counts">
      <span>
        已答对 <strong>{s.right}</strong>
      </span>
      <span>
        待订正 <strong>{s.wrong}</strong>
      </span>
      <span>
        未作答 <strong>{s.fresh}</strong>
      </span>
    </div>
  );
}
export function Overview({ p, go, practice }: Props & { practice: PracticeOpen }) {
  const stats = tally(bank, p.responses);
  const previous = p.visited.find((id) => id !== p.visited[0]);
  const last = previous ? resume(p, previous) : null;
  return (
    <div className="study-overview">
      <div className="study-overview-title">
        <h3>练习进度</h3>
        <small>
          已学完 {p.done.length} / {units.length} 节
        </small>
      </div>
      <Meter stats={stats} />
      <Counts stats={stats} />
      <div className="review-actions">
        <button className="primary" onClick={() => practice()}>
          <ListChecks size={18} />
          {!p.round
            ? "专项练习"
            : finished(p.round)
              ? "查看本轮结果"
              : "继续练习 · " + (currentIndex(p.round) + 1) + " / " + p.round.keys.length}
        </button>
        {stats.wrong > 0 && (
          <button className="secondary" onClick={() => practice({ mode: "待订正" })}>
            重做错题
          </button>
        )}
        {p.round && (
          <button className="text" onClick={() => practice({})}>
            另选范围
          </button>
        )}
      </div>
      {last && (
        <button className="resume-link" onClick={() => go(last)}>
          <BookOpen size={19} />
          <span>
            <small>接着学习 · {describePlace(last)}</small>
            <b>{labelOf(last.id)}</b>
          </span>
          <ArrowRight size={18} />
        </button>
      )}
      <div className="study-overview-title">
        <h3>按章练习</h3>
        <small>答对题数 / 全部题数</small>
      </div>
      <div className="chapter-meters">
        {chapters.map((c) => {
          const stat = tally(chapterItems.get(c.id)!, p.responses);
          return (
            <button
              key={c.id}
              onClick={() => practice({ chapter: c.id })}
              aria-label={
                ordinal(c) +
                " " +
                c.title +
                " " +
                stat.right +
                " / " +
                stat.total +
                "，待订正 " +
                stat.wrong +
                " 题，未作答 " +
                stat.fresh +
                " 题，选择练习"
              }
            >
              <span className="ordinal">{ordinal(c)}</span>
              <span>{c.title}</span>
              <Meter stats={stat} />
              <span className="review-fraction">
                {stat.right} / {stat.total}
              </span>
              <ChevronRight size={16} />
            </button>
          );
        })}
      </div>
      <p className="subtle">每道题按最近一次提交的结果统计。手动标记学完不会增加答对题数。</p>
    </div>
  );
}
export function Practice({
  p,
  go,
  write,
  close,
  selection,
}: Props & { write: (p: Progress) => void; close: () => void; selection?: Partial<Selection> }) {
  const r = p.round;
  const [setup, configure] = useState(!r || selection !== undefined);
  const [filter, set] = useState<Selection>({ ...defaults, ...selection });
  const [size, limit] = useState(5);
  const [confirm, ask] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const index = r ? currentIndex(r) : 0;
  const end = !!r && finished(r);
  const view = setup ? "setup" : end ? "end" : "q" + index;
  useEffect(() => {
    const panel = root.current;
    if (!panel) return;
    panel.closest(".dialog-body")?.scrollTo(0, 0);
    panel.focus({ preventScroll: true });
  }, [view]);
  function start(keys: string[]) {
    write({ ...p, round: startRound(keys) });
    configure(false);
    ask(false);
  }
  function change(patch: Partial<Selection>) {
    ask(false);
    set({ ...filter, ...patch });
  }
  function render() {
    if (setup || !r) {
      const items = pool(filter, p);
      const keys = selectRound(items, p.responses, size || items.length);
      const active = r && !finished(r);
      return (
        <>
          {active && (
            <button
              className="resume-link"
              onClick={() => {
                ask(false);
                configure(false);
              }}
            >
              <SquarePen size={19} />
              <span>
                <small>
                  继续上轮 · 第 {index + 1} / {r.keys.length} 题
                </small>
                <b>{describe(byKey.get(r.keys[index])!)}</b>
              </span>
              <ArrowRight size={18} />
            </button>
          )}
          <div className="scope-fields">
            <Select
              label="章节"
              values={["", ...chapters.map((c) => c.id)]}
              names={["全课", ...chapters.map((c) => ordinal(c) + "　" + c.title)]}
              value={filter.chapter}
              set={(chapter) => change({ chapter })}
            />
            <Select label="单元范围" values={scopes} value={filter.scope} set={(scope) => change({ scope })} />
          </div>
          <Seg label="练习内容" values={modes} value={filter.mode} set={(mode) => change({ mode })} showLabel />
          <Seg
            label="每轮题数"
            values={[5, 10, 20, 0]}
            names={["5 题", "10 题", "20 题", "全部"]}
            value={size}
            set={(n) => {
              limit(n);
              ask(false);
            }}
            showLabel
          />
          <div className="pool-detail" role="status">
            <h3>{items.length ? "符合条件的练习共 " + items.length + " 道" : "这个范围暂时没有题目"}</h3>
            {items.length > 0 ? (
              <>
                <Counts stats={tally(items, p.responses)} />
                <p>
                  {filter.mode === "综合练习"
                    ? "先练待订正的题，再练没做过的题，最后回顾较早答对的题。"
                    : filter.mode === "曾经答错"
                      ? "包含已订正的题目，作答前隐藏之前的答案。"
                      : "同一轮不会重复出题。"}
                  答题时可以关闭窗口，稍后从「我的学习」继续。
                </p>
              </>
            ) : (
              <p>
                {filter.scope === "我的收藏"
                  ? "先收藏想复习的单元，或选择其他范围。"
                  : "可以换一个章节或放宽筛选条件。"}
              </p>
            )}
          </div>
          {confirm && (
            <p className="replace-warning" role="alert">
              上轮还没结束。开始新一轮会替换上轮进度，已提交的答题记录会保留。
            </p>
          )}
          <div className="review-actions">
            <button
              className="primary"
              disabled={!keys.length}
              onClick={() => {
                if (active && !confirm) {
                  ask(true);
                  return;
                }
                start(keys);
              }}
            >
              {confirm ? "确认开始新一轮" : keys.length ? "开始练习 · " + keys.length + " 题" : "开始练习"}
              <ArrowRight size={17} />
            </button>
            {confirm && (
              <button className="text" onClick={() => ask(false)}>
                取消
              </button>
            )}
          </div>
        </>
      );
    }
    if (end) {
      const rows = results(r),
        missed = rows.filter((x) => !x.correct);
      return (
        <>
          <div className="round-summary">
            <h3>
              本轮答对 {rows.length - missed.length} / {rows.length} 题
            </h3>
            <p>
              {missed.length
                ? "还有 " + missed.length + " 题可重练。点击下方题目可回到对应讲解。"
                : "本轮全部答对了。可点击题目回顾相关讲解。"}
            </p>
          </div>
          <div className="review-actions">
            {!!missed.length && (
              <button className="primary" onClick={() => start(missed.map((x) => x.item.key))}>
                <RotateCcw size={17} />
                只重做本轮错题
              </button>
            )}
            <button className={missed.length ? "secondary" : "primary"} onClick={() => configure(true)}>
              另选范围
            </button>
            <button
              className="text"
              onClick={() => {
                write({ ...p, round: null });
                close();
              }}
            >
              结束练习
            </button>
          </div>
          <div className="matches">
            {rows.map(({ item, correct }) => (
              <button key={item.key} className="list-item" onClick={() => go(sectionTarget(item))}>
                {correct ? <Check size={18} color="#087462" /> : <CircleAlert color="#a64932" size={18} />}
                <span>
                  <b>{item.q.prompt}</b>
                  <small>
                    {correct ? "答对" : "答错"} · {describe(item)}
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        </>
      );
    }
    const item = byKey.get(r.keys[index])!;
    return (
      <>
        <div className="round-head">
          <span>
            <Dot id={item.id} />
            {describe(item)}
          </span>
          <b>
            第 {index + 1} / {r.keys.length} 题
          </b>
        </div>
        <div className="round-progress" aria-hidden>
          <span style={{ width: (r.picks.length / r.keys.length) * 100 + "%" }} />
        </div>
        <QuestionForm
          key={item.key}
          item={item}
          current={r.feedback ? r.picks[index] : r.input}
          checked={r.feedback}
          select={(input) => write({ ...p, round: { ...r, input, when: Date.now() } })}
          submit={() => write(answerRound(p))}
        />
        <div className="review-actions">
          {r.feedback && (
            <button
              className="primary"
              onClick={() => write({ ...p, round: { ...r, feedback: false, when: Date.now() } })}
            >
              {index === r.keys.length - 1 ? "查看本轮结果" : "下一题"}
              <ArrowRight size={17} />
            </button>
          )}
          {r.feedback && (
            <button className="text" onClick={() => go(sectionTarget(item))}>
              打开本节讲解
            </button>
          )}
          <button className="text alt" onClick={close}>
            稍后继续
          </button>
          <button className="text alt" onClick={() => configure(true)}>
            另选范围
          </button>
        </div>
      </>
    );
  }
  return (
    <div
      className="review-body"
      ref={root}
      tabIndex={-1}
      role="group"
      aria-label={setup ? "选择练习范围" : end ? "本轮结果" : "第 " + (index + 1) + " 题"}
    >
      {render()}
    </div>
  );
}
