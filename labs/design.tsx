import { useRef, useState, type PointerEvent } from "react";
import { ArrowLeftRight, Shuffle } from "lucide-react";
import {
  Calc,
  GridTable,
  Insight,
  Legend,
  Meters,
  Panel,
  Range,
  Seg,
  Select,
  amber,
  coral,
  gray,
  plum,
  teal,
} from "./ui.tsx";
import { mean, seq, fmt } from "./stats.ts";
import {
  aliases,
  checkArrangement,
  checkOrthogonal,
  complete,
  countLevels,
  factors,
  fieldSample,
  headings,
  incomplete,
  l8,
  l9,
  latin,
  plotHeights,
  sampleNames,
  shuffled,
  splitA,
  splitB,
  swapCells,
} from "./design.ts";

export function SamplingPlan() {
  const [mode, M] = useState(3),
    [seed, S] = useState(7916),
    [start, P] = useState(0),
    [pos, I] = useState(0);
  const group = fieldSample(mode, seed, start),
    avg = mean(group.map((i) => plotHeights[i])),
    truth = mean(plotHeights);
  const draw = () => {
    S((s) => s + 13613);
    if (mode === 3) P(Math.floor(Math.random() * 10));
  };
  const desc = [
    "从 100 株的清单中不放回随机抽取 10 株。每组 10 株的样本被选到的机会相同。",
    "按相邻两行划成一层，每层各随机选两株。五层大小相同，可以给各层均值相等的权重。",
    "一次随机抽中整行 10 株。这里实际只抽了一个群，同群读数相似时，不能把 10 株当 10 个独立的群。",
    "每行 10 株，按行编号，间隔为 10。第一列靠田边，每行起始的一株都偏矮。从 1 起抽会整列落在田边。",
    "有意在认为有代表性的地段中选择 10 株。其他地段没有机会入样，无法从这个选择过程直接估计全田抽样误差。",
  ];
  return (
    <Panel
      title="同样量十株，能代表整片地吗"
      caption="模拟麦田有 10 行，每行 10 株，按行编号。颜色越深植株越高，圆点是入样位置。"
      reset={() => {
        M(3);
        S(7916);
        P(0);
        I(0);
      }}
      chart={
        <>
          <div className="field-sample">
            {plotHeights.map((v, i) => (
              <button
                key={i}
                aria-label={`第 ${i + 1} 株，${v} 厘米，${group.includes(i) ? "入样" : "未入样"}`}
                onClick={() => I(i)}
                className={pos === i ? "focus" : ""}
                style={{ backgroundColor: `hsl(161 34% ${98 - (v - 58) * 1.22}%)` }}
              >
                {group.includes(i) && <i />}
              </button>
            ))}
          </div>
          <small>
            第 {pos + 1} 株 · 株高 {plotHeights[pos]} cm · {group.includes(pos) ? "本次入样" : "本次未入样"}
          </small>
          <Meters
            items={[
              ["全田均值", fmt(truth, 2)],
              ["样本均值", fmt(avg, 2), teal],
              ["误差（cm）", fmt(avg - truth, 2), plum],
            ]}
          />
        </>
      }
      controls={
        <>
          <Select label="抽样方法" values={seq(5)} names={sampleNames} value={mode} set={M} />
          {mode === 3 && <Range label="首个编号" min={1} max={10} value={start + 1} set={(v) => P(v - 1)} />}
          {mode !== 4 && (
            <button className="primary" onClick={draw}>
              <Shuffle size={17} />
              {mode === 3 ? "随机选起点" : "重抽十株"}
            </button>
          )}
          <p>{desc[mode]}</p>
        </>
      }
      footer={
        <Insight>
          这里知道全田所有株高，所以能算出这一次的误差。实际调查通常不知道真值。随机抽样也可能偏得较多，要结合抽样方法评估不确定性。
        </Insight>
      }
    />
  );
}
export function Allocation() {
  const pairedRows = () => seq(5).map(() => shuffled([1, 2]));
  const allRows = () => {
    const v = shuffled([1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
    return seq(5).map((i) => v.slice(i * 2, i * 2 + 2));
  };
  const [mode, M] = useState(1),
    [groups, G] = useState([
      [1, 2],
      [2, 1],
      [2, 1],
      [1, 2],
      [1, 2],
    ]);
  const [focus, I] = useState(0),
    heights = [60, 62, 68, 67, 72, 73, 79, 80, 85, 87];
  const meanFor = (t: number) => mean(heights.filter((_, i) => groups.flat()[i] === t));
  function draw(v: number) {
    M(v);
    G(v === 1 ? pairedRows() : allRows());
  }
  return (
    <Panel
      title="随机化的范围决定了比较方式"
      caption="十株幼苗按初始株高相近排成五行。选中某一行，比较两种设计允许的分派。"
      reset={() => {
        M(1);
        I(0);
        G([
          [1, 2],
          [2, 1],
          [2, 1],
          [1, 2],
          [1, 2],
        ]);
      }}
      chart={
        <>
          <Legend
            items={[
              ["处理 A", teal],
              ["处理 B", plum],
            ]}
          />
          <div className="allocations">
            {groups.map((row, i) => (
              <button key={i} aria-pressed={focus === i} onClick={() => I(i)}>
                <small>
                  {mode ? "配对" : "位置"} {i + 1}
                </small>
                {row.map((t, j) => (
                  <span key={j} className={"factor f" + t}>
                    {heights[i * 2 + j]} mm · {" AB"[t]}
                  </span>
                ))}
              </button>
            ))}
          </div>
          <Meters
            items={[
              ["A 初始均值", fmt(meanFor(1))],
              ["B 初始均值", fmt(meanFor(2))],
              ["异处理的行", groups.filter((r) => r[0] !== r[1]).length + " / 5", teal],
            ]}
          />
        </>
      }
      controls={
        <>
          <Seg values={[0, 1]} names={["完全随机", "事先配对"]} value={mode} set={draw} label="分派方式" />
          <button className="primary" onClick={() => draw(mode)}>
            <Shuffle size={16} />
            重新分派
          </button>
          {mode === 1 && (
            <button className="secondary" onClick={() => G(swapCells(groups, focus * 2, focus * 2 + 1))}>
              <ArrowLeftRight size={16} />
              交换第 {focus + 1} 对
            </button>
          )}
          <p>
            {mode
              ? "每对内部各给一种处理。分析时比较五个对内差值。"
              : "在十株中随机选五株接受 A，余下五株接受 B。两株刚好排在一行不构成配对。"}
          </p>
        </>
      }
      footer={
        <Insight>
          配对依据来自试验前已知的相似性。两组样本量相同或表格刚好对齐，都不能单独证明有配对关系。
        </Insight>
      }
    />
  );
}

// Each cell supports a drag, two taps or two keyboard activations.
function useExchange(rows: number[][], set: (rows: number[][]) => void) {
  const [selected, select] = useState(-1),
    [hover, H] = useState(-1);
  const start = useRef<[number, number] | null>(null),
    suppress = useRef(false);
  function cancel() {
    select(-1);
    H(-1);
    start.current = null;
  }
  function swap(i: number, j: number) {
    if (i !== j) set(swapCells(rows, i, j));
    cancel();
  }
  function target(e: PointerEvent<HTMLButtonElement>) {
    const cell = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLButtonElement>("button[data-plot]");
    return cell?.dataset.plot !== undefined &&
      cell.closest("[data-board]") === e.currentTarget.closest("[data-board]")
      ? Number(cell.dataset.plot)
      : -1;
  }
  function bind(i: number) {
    return {
      "data-plot": i,
      "aria-pressed": selected === i,
      "data-hover": hover === i,
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        if (e.button !== 0 || !e.isPrimary) return;
        suppress.current = false;
        start.current = [e.clientX, e.clientY];
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
        if (!start.current || !e.isPrimary) return;
        if (Math.hypot(e.clientX - start.current[0], e.clientY - start.current[1]) > 6) {
          suppress.current = true;
          select(i);
          H(target(e));
        }
      },
      onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
        if (!start.current || !e.isPrimary) return;
        const j = target(e);
        if (suppress.current) {
          if (j >= 0) swap(i, j);
          else cancel();
        }
        start.current = null;
      },
      onPointerCancel: cancel,
      onClick: (e: { detail: number }) => {
        if (suppress.current && e.detail !== 0) {
          suppress.current = false;
          return;
        }
        if (selected < 0) select(i);
        else swap(selected, i);
      },
    };
  }
  return { bind, cancel, selected };
}

export function Arrangement({ n }: { n: number }) {
  const latinMode = n === 8,
    inc = n === 7,
    original = latinMode ? latin : inc ? incomplete : complete;
  const [board, G] = useState(original),
    [focus, I] = useState(1),
    [previous, undo] = useState<number[][] | null>(null);
  const change = (rows: number[][]) => {
    undo(board);
    G(rows);
  };
  const exchange = useExchange(board, change);
  const result = checkArrangement(latinMode ? "latin" : inc ? "incomplete" : "complete", board);
  const rowOk = result.byRow.filter(Boolean).length,
    colOk = result.byCol.filter(Boolean).length,
    pairOk = result.pairs.filter((p) => p.times === 2).length;
  const labels = latinMode ? ["A", "B", "C", "D", "E"] : seq(6).map((k) => "T" + (k + 1));
  const title = latinMode
    ? "每头牛、每个时期都用到五种饲料"
    : inc
      ? "十个区组，十五对处理"
      : "把六种处理放进三个区组";
  const caption = latinMode
    ? "例 14.1 · 每行一头牛，每列一个泌乳时期。"
    : inc
      ? "按原图每列的顺序，把每个区组横向排成一行。"
      : "一行代表一条地力相近的区组，三行地力由北向南变化。";
  const randomize = () => {
    exchange.cancel();
    if (latinMode) {
      const cols = shuffled(seq(5)),
        symbols = shuffled([1, 2, 3, 4, 5]);
      change(shuffled(latin).map((row) => cols.map((j) => symbols[row[j] - 1])));
    } else change((inc ? shuffled(incomplete) : complete).map((row) => shuffled(row)));
  };
  const issue = result.byRow.indexOf(false),
    badColumn = result.byCol.indexOf(false);
  const fail =
    issue !== -1
      ? `第 ${issue + 1} ${latinMode ? "头牛" : "组"}中出现了重复的${latinMode ? "饲料" : "处理"}。`
      : badColumn !== -1
        ? `第 ${badColumn + 1} 个时期中有重复。`
        : `有 ${15 - pairOk} 对处理的同组次数不等于 2。`;
  return (
    <Panel
      title={title}
      caption={caption + "可拖动两格互换，也可依次点选两格。"}
      reset={() => {
        G(original);
        undo(null);
        exchange.cancel();
        I(1);
      }}
      chart={
        <>
          <div data-board="" className={"design-board" + (inc ? " grouped" : "")}>
            {latinMode && (
              <div className="design-row">
                <small>时期</small>
                {seq(5).map((k) => (
                  <span key={k} className={result.byCol[k] ? "" : "bad"}>
                    {k + 1}
                  </span>
                ))}
              </div>
            )}
            {board.map((row, i) => (
              <div className={"design-row" + (result.byRow[i] ? "" : " bad")} key={i}>
                <small>
                  {latinMode ? "牛" : inc ? "" : "组"} {i + 1}
                </small>
                {row.map((v, j) => (
                  <button
                    key={j}
                    className={`factor f${v}${inc && v === focus ? " focused" : ""}`}
                    aria-label={`第 ${i + 1} 行，第 ${j + 1} 列，${labels[v - 1]}`}
                    {...exchange.bind(i * row.length + j)}
                  >
                    {labels[v - 1]}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className={"balance " + (result.valid ? "" : "invalid")} role="status">
            {result.valid
              ? latinMode
                ? "各行、各列的饲料均不重复。"
                : inc
                  ? "每个处理重复 5 次，每对同组 2 次。"
                  : "每组都有 T1 至 T6，各出现一次。"
              : fail}
          </div>
          <Meters
            items={
              latinMode
                ? [
                    ["合格的行", rowOk + " / 5"],
                    ["合格的列", colOk + " / 5"],
                    ["每种饲料安排", 5 + " 次", teal],
                  ]
                : inc
                  ? [
                      ["无重复的组", rowOk + " / 10"],
                      ["同现两次的处理对", pairOk + " / 15", teal],
                    ]
                  : [
                      ["完整区组", rowOk + " / 3"],
                      ["总小区数", 18],
                      ["每处理重复", 3 + " 次", teal],
                    ]
            }
          />
        </>
      }
      controls={
        <>
          <button className="primary" onClick={randomize}>
            <Shuffle size={16} />
            {latinMode ? "随机排列行、列和字母" : inc ? "随机排列区组和组内顺序" : "各区组内重新随机"}
          </button>
          {latinMode && (
            <button
              className="secondary"
              onClick={() => {
                exchange.cancel();
                change([4, 2, 0, 3, 1].map((i) => [3, 1, 4, 0, 2].map((j) => latin[i][j])));
              }}
            >
              重现课件的换行换列
            </button>
          )}
          {inc && (
            <>
              <Select label="查看指定处理" names={labels} values={[1, 2, 3, 4, 5, 6]} value={focus} set={I} />
              <p>
                {result.pairs
                  .filter((p) => p.v === focus || p.w === focus)
                  .map((p) => `与 T${p.v === focus ? p.w : p.v} 同组 ${p.times} 次`)
                  .join("，")}
                。
              </p>
            </>
          )}
          <button
            className="secondary"
            disabled={!previous}
            onClick={() => {
              if (previous) {
                G(previous);
                exchange.cancel();
                undo(null);
              }
            }}
          >
            撤销上次操作
          </button>
          <p>
            {exchange.selected >= 0
              ? "已选中一格，再点另一格交换，点本格取消。"
              : latinMode
                ? "试试只互换第一行的两格。行仍然合格，哪两列会出现重复？"
                : inc
                  ? "只保持每种处理出现五次，能保证任意一对都同组两次吗？"
                  : "在同一行内交换，再跨行交换不同处理，比较检查结果。"}
          </p>
        </>
      }
      footer={
        <>
          <Insight>
            {latinMode
              ? "行和列分别控制牛的个体差异与时期差异。检查通过只说明结构合格，正式安排还要执行随机化。"
              : inc
                ? "每种处理出现 5 次，每次遇见 2 个同伴。5 × 2 次相遇均分给其他 5 种处理，得到 λ = 2。"
                : "相同处理出现在不同区组的同一位置是允许的。区组内各有全部处理，可以比较同一背景下的处理差异。"}
          </Insight>
          {inc && (
            <Calc summary="核对全部 15 对处理">
              <GridTable
                head={["处理对", "所在区组", "同组次数"]}
                rows={result.pairs.map(({ v, w, times }) => [
                  `T${v}、T${w}`,
                  board.flatMap((g, i) => (g.includes(v) && g.includes(w) ? [i + 1] : [])).join("、") || "—",
                  times,
                ])}
              />
            </Calc>
          )}
        </>
      }
    />
  );
}

export function SplitPlot() {
  const [main, A] = useState(splitA),
    [sub, B] = useState(splitB),
    [stage, S] = useState(2),
    [focus, I] = useState(3);
  const [k, K] = useState(0);
  return (
    <Panel
      title="先分主区，再在主区内随机"
      caption="图 14.7 · 每行代表一个重复，大框是主区，框内四格是副区。选择主区可查看其中的四种组合。"
      reset={() => {
        A(splitA);
        B(splitB);
        S(2);
        I(3);
        K(0);
      }}
      chart={
        <>
          <div className="split-plots">
            {main.flat().map((v, i) => (
              <button
                key={i}
                aria-pressed={k === i}
                className={focus === v ? "active" : ""}
                onClick={() => {
                  I(v);
                  K(i);
                }}
              >
                <b>A{v}</b>
                <span>
                  {sub[i].map((u, j) => (
                    <i key={j} className={"factor " + (stage === 2 ? "f" + u : "")}>
                      {stage === 2 ? "B" + u : "·"}
                    </i>
                  ))}
                </span>
              </button>
            ))}
          </div>
          <small>
            第 {Math.floor(k / 3) + 1} 个重复，第 {(k % 3) + 1} 个主区　
            {stage === 2 ? sub[k].map((v) => `A${main.flat()[k]}B${v}`).join("、") : "等待副处理随机分派"}
          </small>
          <Meters
            items={[
              ["A" + focus + " 的主区", 3, teal],
              ["A" + focus + " 的副区", stage === 1 ? "待分派" : 12],
              ["全图副区", stage === 1 ? "待分派" : 36],
            ]}
          />
        </>
      }
      controls={
        <>
          <button
            className="secondary"
            onClick={() => {
              const rows = splitA.map((r) => shuffled(r));
              A(rows);
              S(1);
              I(rows.flat()[k]);
            }}
          >
            ① 随机安排主处理 A
          </button>
          <button
            className="primary"
            onClick={() => {
              B(splitB.map((r) => shuffled(r)));
              S(2);
            }}
          >
            ② 固定 A，随机安排 B
          </button>
          <button
            className="secondary"
            disabled={stage !== 2}
            onClick={() => B(sub.map((r, i) => (i === k ? shuffled(r) : r)))}
          >
            只重排所选主区的 B
          </button>
          <p>实线标出相同 A 水平的主区。下层的 B 只在所属主区内重新排列。</p>
        </>
      }
      footer={
        <Insight>
          A{focus} 独立分派给三个主区。每个主区再分四个副区，不能据此把 A{focus} 的重复数写成
          12。经典裂区分析对主处理和副处理使用不同的误差项。
        </Insight>
      }
    />
  );
}

export function Ortho() {
  const [board, G] = useState(l9),
    [pair, P] = useState(0),
    [entry, I] = useState(3);
  const result = checkOrthogonal(board, 3),
    { i, j } = result.pairs[pair];
  const counts = countLevels(board, i, j),
    row = board[entry];
  const rename = () => G(board.map((r) => r.map((v, c) => (c === i ? 4 - v : v))));
  return (
    <Panel
      title="九次试验怎样覆盖九对水平"
      caption="表 14.1 · 任选两列，格中的数字表示该水平对在九行中出现的次数。选择试验号查看它落在哪一格。"
      reset={() => {
        G(l9);
        P(0);
        I(3);
      }}
      chart={
        <>
          <div className="oa-table">
            <div className="oa-run">
              <div>
                <small>试验</small>
                {factors.slice(0, 4).map((f, x) => (
                  <strong key={f} style={{ color: x === i || x === j ? teal : gray }}>
                    {f}
                  </strong>
                ))}
              </div>
              {board.map((r, o) => (
                <button key={o} onClick={() => I(o)} aria-pressed={entry === o}>
                  <small>{o + 1}</small>
                  {r.map((v, c) => (
                    <b key={c} style={{ color: i === c || j === c ? teal : gray }}>
                      {v}
                    </b>
                  ))}
                </button>
              ))}
            </div>
            <div>
              <div className="oa-pairs">
                <div>
                  <small>次数</small>
                  {seq(3).map((v) => (
                    <span key={v}>
                      {factors[j]}
                      {v + 1}
                    </span>
                  ))}
                </div>
                {counts.map((r, a) => (
                  <div key={a}>
                    <span>
                      {factors[i]}
                      {a + 1}
                    </span>
                    {r.map((v, b) => (
                      <b
                        key={b}
                        className={
                          (v !== 1 ? "broken " : "") + (row[i] === a + 1 && row[j] === b + 1 ? "chosen" : "")
                        }
                      >
                        {v}
                      </b>
                    ))}
                  </div>
                ))}
              </div>
              <p>
                试验 {entry + 1}　{row.map((v, t) => factors[t] + v).join(" ")}
              </p>
            </div>
          </div>
          <Meters
            items={[
              ["均衡单列", result.singles.filter(Boolean).length + " / 4"],
              ["均衡列对", result.pairs.filter((v) => v.valid).length + " / 6", result.valid ? teal : coral],
            ]}
          />
        </>
      }
      controls={
        <>
          <Select
            label="选择两列"
            values={seq(6)}
            value={pair}
            names={result.pairs.map((p) => factors[p.i] + " 与 " + factors[p.j] + (p.valid ? "" : " · 不均衡"))}
            set={P}
          />
          <button className="secondary" onClick={() => G(shuffled(board))}>
            <Shuffle size={16} />
            打乱整行次序
          </button>
          <button className="secondary" onClick={rename}>
            整列 {factors[i]} 的 1、3 互换
          </button>
          <button
            className="secondary"
            onClick={() => G(board.map((r, k) => r.map((v, c) => (k === entry && c === i ? (v % 3) + 1 : v))))}
          >
            只改变选中行的 {factors[i]}
          </button>
          <button
            className="secondary"
            onClick={() => {
              const other = board.findIndex((r) => r[i] !== row[i]);
              if (other !== -1) G(swapCells(board, entry * 4 + i, other * 4 + i));
            }}
          >
            只交换 {factors[i]} 列中的两格
          </button>
        </>
      }
      footer={
        <Insight>
          {result.valid
            ? "全部 6 对列都各有 9 种水平对，每种出现一次。打乱整行或统一替换一列的水平标签，会保留这种均衡。"
            : "有列对出现遗漏或重复。即使单列的每个水平都出现三次，也要逐对核实水平组合。重置可以返回表 14.1。"}
        </Insight>
      }
    />
  );
}
export function Columns() {
  const [mode, M] = useState(0),
    [entry, I] = useState(2),
    [c, C] = useState(2);
  const cols = headings[mode],
    r = l8[entry],
    labels = aliases(cols);
  return (
    <Panel
      title="表头怎样决定哪些效应会混杂"
      caption="表 14.2、14.3 · L₈(2⁷) 有 8 行、7 列。切换主效应所占的列，再读实际处理组合。"
      reset={() => {
        M(0);
        I(2);
        C(2);
      }}
      chart={
        <>
          <div className="oa-run l8">
            <div>
              <small>试验</small>
              {seq(7).map((v) => (
                <button key={v} onClick={() => C(v)} aria-pressed={v === c}>
                  列{v + 1}
                </button>
              ))}
            </div>
            <div className="oa-head">
              <small>表头</small>
              {labels.map((names, k) => (
                <b key={k} style={{ color: names.length > 1 ? amber : teal }}>
                  {names.join("\n") || "空"}
                </b>
              ))}
            </div>
            {l8.map((row, i) => (
              <button key={i} aria-pressed={entry === i} onClick={() => I(i)}>
                <small>{i + 1}</small>
                {row.map((v, k) => (
                  <b key={k} style={{ color: k === c ? plum : cols.includes(k + 1) ? teal : gray }}>
                    {v}
                  </b>
                ))}
              </button>
            ))}
          </div>
          <p>
            试验 {entry + 1} 分派的处理为 <b>{cols.map((col, x) => factors[x] + r[col - 1]).join("　")}</b>。
          </p>
        </>
      }
      controls={
        <>
          <Select
            label="安排主效应"
            values={seq(4)}
            names={headings.map((a) => factors.slice(0, a.length).join("") + " → " + a.join(", "))}
            value={mode}
            set={M}
          />
          <Select
            label="检查哪一列"
            values={seq(7)}
            names={seq(7).map((k) => "第 " + (k + 1) + " 列")}
            value={c}
            set={C}
          />
          <p>
            该列
            {labels[c].length > 1
              ? "同时表示 " + labels[c].join("、") + "，这些效应不能分开估计。"
              : labels[c].length
                ? "在当前主效应和两因素互作中只对应 " + labels[c][0] + "。"
                : "在当前表头中留空。"}
            第 {entry + 1} 行的编码为 {r[c]}。
          </p>
        </>
      }
      footer={
        <>
          <Insight>
            把水平 1、2 改写为 +1、−1。第 1、2 列的符号相乘得到第 3
            列。互作列记录已有水平搭配产生的比较，实际只分派主因素的水平。
          </Insight>
          <Calc summary="查看全部表头关系">
            <GridTable
              head={["列号", "主效应和两因素互作", "能否分别估计"]}
              rows={labels.map((o, i) => [
                i + 1,
                o.join("、") || "空",
                o.length > 1 ? "同列混杂" : o.length ? "未与所列其他项混杂" : "未指定",
              ])}
            />
          </Calc>
        </>
      }
    />
  );
}
