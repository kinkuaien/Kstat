import { useRef, useState, type PointerEvent } from "react";
import { Check, GripVertical, ArrowDown, ArrowUp, Shuffle } from "lucide-react";
import { Panel, Insight, Range, Meters, teal, plum, NextAction, Calc } from "./ui.tsx";
import { shuffle } from "./field.tsx";
import { mean, sigma, seq, fmt, decision } from "./stats.ts";

type Sorting = { title: string; labels: string[]; items: [string, number, string][] };
const decks: Record<string, Sorting> = {
  "C02-U01": {
    title: "给田间记录找一个合适的数据类型",
    labels: ["计数", "连续测量", "无序类别", "有序等级"],
    items: [
      ["小麦穗粒数为 43 粒", 0, "每粒是一个计数单位。两穗的平均值可以带小数，单穗粒数仍只取整数。"],
      ["花冠呈紫色", 2, "白、黄、紫没有内在的大小顺序，编号也不会产生距离。"],
      ["株高为 83.2 cm", 1, "读数会随测量精度改变。显示到一位小数也不改变连续性。"],
      ["倒伏程度为中等", 3, "轻、中、重有顺序，但相邻等级间的距离未必相同。"],
    ],
  },
  "C04-U02": {
    title: "抽样分布可以回答哪种问题",
    labels: ["参数估计", "假设检验", "只描述样本"],
    items: [
      ["一批幼苗的总体平均高度可能落在哪个区间？", 0, "未知高度是要估计的量，用区间交代精度。"],
      ["本次量了 16 株，样本均值为 9.27 cm。", 2, "这句话只概括已测的 16 株。"],
      ["若总体均值是 10 cm，眼下的偏差罕见吗？", 1, "先采用假定值，借零假设下的分布度量偏离。"],
      ["用样本中具有某一性状的比例推测总体比例。", 0, "样本比率作为总体比率的点估计。"],
    ],
  },
  "C04-U10": {
    title: "从取样条件找到参照分布",
    labels: ["标准正态", "t 分布", "χ² 分布", "F 分布"],
    items: [
      ["独立正态样本，σ 已知。把均值减去 μ 后除以 σ/√n。", 0, "均值正态且标准误已知，标准化后服从标准正态。"],
      ["正态总体的独立样本，考察 (n−1)S²/σ²。", 2, "以样本均值为中心损失一个自由度。"],
      ["独立正态样本，用 S/√n 代替未知的均值标准误。", 1, "随机分母增加不确定性，参照 t(n−1)。"],
      [
        "两组独立的正态样本，各自用样本方差除以总体方差，再取二者之比。",
        3,
        "两个独立卡方量各除以自身自由度，按顺序相除。",
      ],
    ],
  },
  "C06-U10": {
    title: "给检验结论划定范围",
    labels: ["数据支持", "证据不足", "还需实际标准"],
    items: [
      ["双侧 P 为 0.03，预先取 α 为 0.05。按约定拒绝均值相等。", 0, "在模型条件成立时，P 小于预设显著性水平。"],
      ["双侧 P 为 0.21，因此两总体完全相同。", 1, "未拒绝不代表相等，也可能是估计不够精确。"],
      ["两均值只差 0.2 cm，检验显著，是否值得改变生产方案？", 2, "是否有用取决于成本、最小有价值差异和区间。"],
      ["P 为 0.01，所以零假设正确的概率就是 1%。", 1, "P 的前提是假定零假设成立，不能倒转条件。"],
    ],
  },
  "C13-U01": {
    title: "能从记录中保留什么信息",
    labels: ["类别频数", "差值符号", "等级秩次", "原值与均值"],
    items: [
      ["四类表型的个数是否与理论比例一致？", 0, "按类别统计频数，比较实际和期望。"],
      [
        "两独立组只保留从低到高的次序，希望比较分布位置。",
        2,
        "可以合并排序比较秩和，若要解释为位置差异还需形状等条件。",
      ],
      ["前后成对测量，只可信地知道升高还是降低。", 1, "只保留差值正负，先剔除差值为零的对。"],
      ["独立正态样本，关心均值，测量的间隔有意义。", 3, "原值包含可用的距离信息，可以考虑均值的参数方法。"],
    ],
  },
  "C14-U01": {
    title: "从数据产生方式辨认研究",
    labels: ["现有资料", "抽样调查", "主动试验"],
    items: [
      ["整理过去十年已有的县级产量报表。", 0, "使用既有记录，先核对统计口径及缺失情况。"],
      ["在同一块田随机安排三个灌溉水平后比较收成。", 2, "研究者安排处理，随机分配有助于比较处理效果。"],
      ["在已有果园中随机抽取果树，记录当年的果数。", 1, "研究者选树记录现状，没有给树安排处理。"],
      ["查看往年气象记录与当时收成的关联。", 0, "先有记录，后提问题。分析关联还要考虑其他变量。"],
    ],
  },
  "C14-U04": {
    title: "试验出现这些困难，先做什么",
    labels: ["独立重复", "随机化", "局部控制", "统一测量"],
    items: [
      [
        "同一处理仅有一个独立小区，无法了解小区间散布。",
        0,
        "增加独立小区。同一小区量多株，不能替代小区层次的重复。",
      ],
      ["地块从北到南有已知的土壤梯度。", 2, "把条件相近的单元划成区组，再在区组中安排处理。"],
      ["分配时容易把长势好的材料留给某组。", 1, "用预先规定的随机规则减少主观选择。"],
      ["两人对高度起点的理解不一致。", 3, "先统一起止位置、单位和测量方法。单纯增大样本不能自动纠正系统偏差。"],
    ],
  },
};
export function Classify({ id }: { id: string }) {
  const { title, items, labels } = decks[id];
  const [pos, page] = useState(0),
    [feedback, answer] = useState<number | null>(null);
  const [point, move] = useState<{ x: number; y: number } | null>(null);
  const [over, hover] = useState(-1),
    ref = useRef<HTMLDivElement>(null);
  const [item, correct, why] = items[pos];
  function target(e: PointerEvent) {
    return Array.from(ref.current!.querySelectorAll("button")).findIndex((b) => {
      const r = b.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
  }
  function step(i: number) {
    page(i);
    answer(null);
  }
  return (
    <Panel
      title={title}
      caption="把这条记录拖到对应类别，或直接点按类别。"
      reset={() => step(0)}
      chart={
        <>
          <div className="sort-step">
            {items.map((_, i) => (
              <button key={i} aria-pressed={i === pos} onClick={() => step(i)}>
                {i + 1}
              </button>
            ))}
          </div>
          <div
            className="drag-item"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              move({ x: e.clientX, y: e.clientY });
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                move({ x: e.clientX, y: e.clientY });
                hover(target(e));
              }
            }}
            onPointerUp={(e) => {
              const t = target(e);
              if (t >= 0) answer(t);
              move(null);
              hover(-1);
            }}
            onPointerCancel={() => {
              move(null);
              hover(-1);
            }}
          >
            <GripVertical size={20} />
            {item}
          </div>
          {point && (
            <div aria-hidden className="ghost" style={{ left: point.x, top: point.y }}>
              {item}
            </div>
          )}
          <div className="buckets" ref={ref}>
            {labels.map((text, j) => (
              <button
                className={over === j ? "over" : feedback === j ? (j === correct ? "hit" : "miss") : ""}
                key={text}
                onClick={() => answer(j)}
              >
                {feedback === j && j === correct && <Check size={16} />}
                {text}
              </button>
            ))}
          </div>
        </>
      }
      footer={
        <div aria-live="polite" className="walk-actions flush">
          {feedback === null ? (
            <span>
              第 {pos + 1} / {items.length} 条。先读清楚记录的含义。
            </span>
          ) : (
            <>
              <span>
                <b>{feedback === correct ? "判断正确。" : "更适合归入「" + labels[correct] + "」。"}</b>
                {why}
              </span>
              <NextAction onClick={() => step((pos + 1) % items.length)}>
                {pos === items.length - 1 ? "回到第一条" : "下一条"}
              </NextAction>
            </>
          )}
        </div>
      }
    />
  );
}
const sequences = [
  [
    ["确定对象与分组", "限定研究对象，确定处理、重复和随机分配方案。"],
    ["逐个记录", "按一致的单位收集数据，保留每一行对应的实验单位。"],
    ["整理和作图", "检查遗漏、异常和分布形状，概括样本。"],
    ["估计目标量", "用数值与区间说明可能的差异和不确定性。"],
    ["按计划检验", "对预先提出的问题作判断，结合实际意义解释结果。"],
  ],
  [
    ["明确问题和前提", "先看样本如何获得，检查适用条件。"],
    ["提出假设", "写出零假设和备择假设，在看结果前明确方向。"],
    ["选统计量及显著性水平", "说明零假设下的分布与拒绝规则。"],
    ["代入观测", "计算统计量，再按既定尾向计算 P 值。"],
    ["解释结论", "与显著性水平比较，回到问题并说明证据的限度。"],
  ],
];
export function Order({ test = false }: { test?: boolean }) {
  const ordered = sequences[test ? 1 : 0],
    [items, set] = useState([1, 0, 3, 4, 2]);
  const [chosen, mark] = useState(-1),
    [checked, check] = useState(false);
  const first = items.findIndex((v, i) => v !== i);
  function swap(a: number, b: number) {
    const s = items.slice();
    [s[a], s[b]] = [s[b], s[a]];
    set(s);
    mark(-1);
    check(false);
  }
  const restart = () => {
    set(shuffle(seq(items.length)));
    check(false);
    mark(-1);
  };
  return (
    <Panel
      title={test ? "还原一次完整检验" : "把研究过程排成一条线"}
      caption="选择两行互换位置，或使用上下箭头调整顺序。"
      reset={restart}
      chart={
        <div className="ordering">
          {items.map((v, i) => (
            <div key={v} className={chosen === i ? "chosen" : checked ? (i === v ? "hit" : "miss") : ""}>
              <button onClick={() => (chosen !== -1 ? swap(chosen, i) : mark(i))} aria-pressed={chosen === i}>
                <b>{i + 1}</b>
                <span>
                  {ordered[v][0]}
                  {checked && <small>{ordered[v][1]}</small>}
                </span>
              </button>
              <button
                className="icon"
                aria-label={"上移" + ordered[v][0]}
                disabled={!i}
                onClick={() => swap(i, i - 1)}
              >
                <ArrowUp size={17} />
              </button>
              <button
                className="icon"
                aria-label={"下移" + ordered[v][0]}
                disabled={i === items.length - 1}
                onClick={() => swap(i, i + 1)}
              >
                <ArrowDown size={17} />
              </button>
            </div>
          ))}
        </div>
      }
      controls={
        <>
          <button
            className="primary"
            onClick={() => {
              check(true);
              mark(-1);
            }}
          >
            检查顺序
          </button>
          <button className="secondary" onClick={restart}>
            <Shuffle size={17} />
            打乱重排
          </button>
          {checked && (
            <button
              className="text"
              onClick={() => {
                set(seq(items.length));
                mark(-1);
              }}
            >
              查看参考顺序
            </button>
          )}
        </>
      }
      footer={
        <div role="status">
          {checked
            ? first === -1
              ? "顺序合理。" +
                (test
                  ? "研究问题决定尾向，不能看完结果再改尾向。"
                  : "这里按课件演示先估计再检验。分析目的不同，也可以单独做估计。")
              : "建议先调整第 " + (first + 1) + " 步。" + ordered[first][1]
            : test
              ? "从研究问题开始，以能回答原问题的一句话结束。"
              : "按先设计、后收集，再描述、估计和检验的次序排列。"}
        </div>
      }
    />
  );
}

const times = [
  [
    "17 世纪",
    "留下记录",
    "Graunt 与 Petty",
    "按地区和年份汇总记录，让不同地方的人口状况可以比较。",
    "某地本年记录了 420 例。",
    "计数",
  ],
  [
    "17–19 世纪",
    "描述随机性",
    "Bernoulli、Laplace、de Moivre 与 Gauss",
    "用概率说明重复观察中哪些现象会稳定，哪些偏差可能由随机性引起。",
    "观察越多，出现某一结果的频率越趋近相应概率。",
    "概率",
  ],
  [
    "19–20 世纪",
    "刻画变异",
    "Galton、Pearson 与 Weldon",
    "把测量引入生物问题，用分布、相关和回归描述个体之间的差异与联系。",
    "这批观测的两个性状通常一起增加。",
    "统计描述",
  ],
  [
    "20 世纪初",
    "由样本推断",
    "Gosset、Fisher、Neyman 与 E. Pearson",
    "小样本统计、试验设计、参数估计和假设检验发展起来。将不确定性写入推断。",
    "重复抽样时，这种区间构造方法有多高的覆盖率？",
    "统计推断",
  ],
];
export function Timeline() {
  const [i, step] = useState(0);
  const t = times[i];
  return (
    <Panel
      title="一条记录能回答什么问题"
      caption="选择时间线上的一个阶段，比较同一批资料能支持的结论。"
      chart={
        <>
          <div className="timeline">
            {times.map(([when, label], k) => (
              <button key={label} aria-pressed={k === i} onClick={() => step(k)}>
                <small>{when}</small>
                <i />
                {label}
              </button>
            ))}
          </div>
          <div className="time-reading">
            <h3>{t[2]}</h3>
            <p>{t[3]}</p>
            <p>“{t[4]}”</p>
          </div>
        </>
      }
      footer={
        <Insight>
          这一阶段强调<b>{t[5]}</b>。统计方法不断扩展，今天依然要从准确的原始记录开始。
        </Insight>
      }
    />
  );
}
export function TableReading() {
  const values = [
    ["植株编号", "株高", "单位", "花色"],
    ["A01", "82", "cm", "紫"],
    ["A02", "76", "cm", "白"],
    ["A03", "83", "cm", "紫"],
  ];
  const [s, pick] = useState(5),
    r = Math.floor(s / 4),
    c = s % 4;
  const message =
    r === 0
      ? [
          "编号用来区分植株，不能把编号相加求均值。",
          "这是变量名，表示每株都要测的特征。",
          "单位决定数值尺度。录入时也可以把单位写在列标题里。",
          "这是分类变量。不同花色之间没有数值大小。",
        ][c]
      : [
          "这是第 " + r + " 株的标识。同行其余单元格都属于这一株。",
          "这是株高的一次观测值。连同单位应读作 " + values[r][1] + " cm。",
          "厘米是长度单位。换成毫米时数值也要相应乘以 10。",
          "这是第 " + r + " 株花色的具体取值。可以统计该颜色出现的次数。",
        ][c];
  return (
    <Panel
      title="读懂一条观测记录"
      caption="分别点选列名、一个数值及它的单位。"
      chart={
        <div className="sheet-grid">
          {values.map((row, j) =>
            row.map((v, k) => (
              <button
                className={j === 0 ? "header" : ""}
                key={j * 4 + k}
                aria-pressed={j * 4 + k === s}
                onClick={() => pick(j * 4 + k)}
              >
                {v}
              </button>
            )),
          )}
        </div>
      }
      controls={
        <>
          <h3>{values[r][c]}</h3>
          <p aria-live="polite">{message}</p>
        </>
      }
      footer="一行对应一个观察单位，一列记录一种属性。解释数值前，先找到行和列的含义。"
    />
  );
}
export function Factors() {
  const [a, A] = useState(2),
    [b, B] = useState(3),
    [r, R] = useState(3),
    [hit, choose] = useState(0);
  return (
    <Panel
      title="把因素水平交叉成处理"
      caption="每个田块独立分配一种处理。点选一种组合，看它的重复数。"
      reset={() => {
        A(2);
        B(3);
        R(3);
        choose(0);
      }}
      chart={
        <>
          <div
            className="factor-matrix"
            style={{ gridTemplateColumns: "75px repeat(" + b + ", minmax(0,1fr))" }}
          >
            <span>品种 ↓</span>
            {seq(b).map((i) => (
              <b key={i}>水量 B{i + 1}</b>
            ))}
            {seq(a).map((i) => [
              <b key={"a" + i}>品种 A{i + 1}</b>,
              ...seq(b).map((j) => (
                <button key={i + "-" + j} aria-pressed={hit === i * b + j} onClick={() => choose(i * b + j)}>
                  <span>
                    A{i + 1}B{j + 1}
                  </span>
                  <span className="reps">
                    {seq(r).map((k) => (
                      <i key={k} />
                    ))}
                  </span>
                </button>
              )),
            ])}
          </div>
          <Meters
            items={[
              ["因素数", 2],
              ["处理数", a * b],
              ["独立小区数", a * b * r, teal],
            ]}
          />
        </>
      }
      controls={
        <>
          <Range
            label="品种水平数"
            value={a}
            min={1}
            max={4}
            set={(v) => {
              A(v);
              choose(0);
            }}
          />
          <Range
            label="水量水平数"
            value={b}
            min={1}
            max={4}
            set={(v) => {
              B(v);
              choose(0);
            }}
          />
          <Range label="每处理重复" value={r} min={1} max={6} set={R} />
        </>
      }
      footer={
        <Insight>
          组合 A{Math.floor(hit / b) + 1}B{(hit % b) + 1} 分配给 {r} 个独立小区。每个小区再测 5 株时，共有{" "}
          {5 * r} 次株高记录，独立重复仍为 {r} 个。
        </Insight>
      }
    />
  );
}
export function Accuracy() {
  const [shift, bias] = useState(4),
    [spread, scatter] = useState(1.4);
  const d = [-1.5, 1.2, 0.6, -1, 0.4, -0.6, 1.3, -0.4];
  const x = d.map((v) => v * spread + shift);
  return (
    <Panel
      title="测得很集中，就一定准确吗"
      caption="靶心表示真值 80 cm。水平位置记录误差，竖向位置只用来错开圆点。"
      reset={() => {
        bias(4);
        scatter(1.4);
      }}
      chart={
        <svg className="plot" viewBox="0 0 510 310" role="img" aria-label="八次观测与真值的偏差">
          {[5, 4, 3, 2, 1].map((r, i) => (
            <circle key={r} cx="255" cy="146" r={r * 27} fill={i % 2 ? "#f1f9f6" : "white"} stroke="#bad5cd" />
          ))}
          <path d="M27 146 H483 M255 4 V281" stroke="#b3c9c4" strokeDasharray="4 3" />
          <circle cx="255" cy="146" r="6" fill={plum} />
          {x.map((v, i) => (
            <circle key={i} cx={255 + v * 18} cy={146 + (i - 3.5) * 8} r={6} fill={teal} stroke="white" />
          ))}
          <line
            x1={255 + mean(x) * 18}
            x2={255 + mean(x) * 18}
            y1="50"
            y2="255"
            stroke={teal}
            strokeDasharray="4 3"
          />
          {[-10, -5, 0, 5, 10].map((z) => (
            <text key={z} x={255 + z * 18} y="300" textAnchor="middle">
              {80 + z} cm
            </text>
          ))}
        </svg>
      }
      controls={
        <>
          <Range label="系统偏移" min={-5} max={5} step={0.5} set={bias} value={shift} unit="cm" />
          <Range label="随机散布倍数" min={0.2} max={4} step={0.2} set={scatter} value={spread} />
          <Meters
            items={[
              ["测量均值", fmt(80 + mean(x), 2) + " cm", teal],
              ["与真值之差", fmt(mean(x), 2) + " cm"],
              ["样本标准差", fmt(sigma(x), 2) + " cm"],
            ]}
          />
          <button className="secondary" onClick={() => bias(0)}>
            校准零点
          </button>
        </>
      }
      footer={
        <Insight>校准可以改变整体偏移。缩小随机波动能提高精确性，但系统偏移仍可能存在。紫点表示真值。</Insight>
      }
    />
  );
}
export function SmallDifference() {
  const [n, size] = useState(8),
    [s, spread] = useState(3);
  const se = s * Math.sqrt(2 / n),
    t = 1 / se,
    df = 2 * n - 2;
  const { p, reject } = decision("t", t, 0.05, "双尾", df);
  return (
    <Panel
      title="两块地的平均株高差了 1 cm"
      caption="假设样本相互独立、来自等方差正态总体。固定均值差，改变每组株数和组内散布。"
      reset={() => {
        size(8);
        spread(3);
      }}
      chart={
        <>
          <svg viewBox="0 0 520 240" className="plot" role="img" aria-label="均值左右一倍标准误">
            {seq(11).map((i) => (
              <g key={i}>
                <path stroke="#dce5df" d={`M${60 + i * 43} 24 V188`} />
                <text x={60 + i * 43} y={210} textAnchor="middle">
                  {76 + i}
                </text>
              </g>
            ))}
            {[81, 80].map((v, i) => (
              <g key={v}>
                <text x="25" y={65 + 80 * i} textAnchor="middle">
                  {i ? "乙" : "甲"}
                </text>
                <line
                  x1={60 + 43 * (v - 76 - s / Math.sqrt(n))}
                  x2={60 + 43 * (v - 76 + s / Math.sqrt(n))}
                  y1={60 + 80 * i}
                  y2={60 + 80 * i}
                  stroke={i ? plum : teal}
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <circle
                  cx={60 + 43 * (v - 76)}
                  cy={60 + 80 * i}
                  r="9"
                  stroke="white"
                  strokeWidth={2}
                  fill={i ? plum : teal}
                />
              </g>
            ))}
            <text x="266" y="237" textAnchor="middle">
              株高（cm） · 均值 ± 1 个标准误
            </text>
          </svg>
          <Meters
            items={[
              ["均值差", "1 cm"],
              ["差的标准误", fmt(se)],
              ["双侧 P", fmt(p, 4), teal],
            ]}
          />
        </>
      }
      controls={
        <>
          <Range label="每组株数" value={n} set={size} min={4} max={120} />
          <Range label="合并标准差" value={s} set={spread} min={0.5} max={7} step={0.5} unit="cm" />
        </>
      }
      footer={
        <>
          <Insight>
            均值差不变。当前按 α = 0.05 {reject ? "拒绝" : "不能拒绝"}两组总体均值相同的假设。显著与否还不能回答
            1 cm 是否重要。
          </Insight>
          <Calc>
            <p>
              标准误 = {s} × √(2 / {n}) ≈ {fmt(se)}。t = 1 / {fmt(se)} ≈ {fmt(t)}，自由度为 {df}。
            </p>
          </Calc>
        </>
      }
    />
  );
}
