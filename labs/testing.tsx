import { useState } from "react";
import { Check, Coffee, Eye, Shuffle } from "lucide-react";
import {
  axes,
  Area,
  Bars,
  Calc,
  curve,
  GridTable,
  Insight,
  Legend,
  Line,
  MathLine,
  Meters,
  Panel,
  Plot,
  Range,
  Seg,
  Select,
  amber,
  coral,
  plum,
  teal,
  useDrag,
  type Pair,
} from "./ui.tsx";
import {
  seq,
  fmt,
  pct,
  mean,
  sigma,
  sum,
  clamp,
  normalPDF,
  normalCDF,
  square,
  distribution,
  decision,
  tQuantile,
  powerZ,
  exactBinomial,
  binomialPMF,
  hyper,
  choose,
  invZ,
  compare,
  type TestMode,
  type Tail,
  type Family,
} from "./stats.ts";
import { seedling, sleep, insect, tooth, acid } from "./data.ts";
import { shuffle } from "./field.tsx";

const alphas = [0.01, 0.05, 0.1],
  alphaText = ["0.01", "0.05", "0.10"];
const sides: Tail[] = ["左尾", "双尾", "右尾"];
export function Tea({ fisher }: { fisher: boolean }) {
  const [n, N] = useState(8),
    [list, update] = useState<number[]>([]);
  const [key, secret] = useState(() => shuffle(seq(n)).slice(0, n / 2)),
    [ready, reveal] = useState(false);
  const [k, set] = useState(fisher ? 3 : 4);
  const half = n / 2,
    correct = list.filter((i) => key.includes(i)).length;
  const possible = seq(half + 1),
    ways = choose(n, half);
  const actual = ready ? correct : k;
  const tail = sum(possible.filter((i) => i >= actual).map((i) => hyper(i, n, half, half)));
  const doReset = (v: number) => {
    N(v);
    update([]);
    reveal(false);
    secret(shuffle(seq(v)).slice(0, v / 2));
    set(fisher ? v / 2 - 1 : v / 2);
  };
  return (
    <Panel
      title={fisher ? "全猜中与至少猜中三杯的差别" : "女士品茶 · 先确定抽取规则"}
      caption={"两种顺序各有 " + half + " 杯，已随机打乱。图案不提供线索，请猜出所有先加奶的杯子。"}
      reset={() => doReset(8)}
      chart={
        <>
          <div className="teas" style={{ gridTemplateColumns: "repeat(" + half + ",minmax(0,1fr))" }}>
            {seq(n).map((i) => (
              <button
                key={i}
                disabled={ready}
                className={ready ? (key.includes(i) ? "milk" : "tea") : ""}
                aria-pressed={list.includes(i)}
                aria-label={"第 " + (i + 1) + " 杯"}
                onClick={() => {
                  if (list.includes(i)) update(list.filter((x) => i !== x));
                  else if (list.length < half) update([...list, i]);
                }}
              >
                <Coffee size={32} />
                <span>{i + 1}</span>
                {list.includes(i) && <Check size={17} />}
                {ready && <small>{key.includes(i) ? "先加奶" : "先加茶"}</small>}
              </button>
            ))}
          </div>
          <Meters
            items={[
              ["已选", list.length + " / " + half],
              ["等可能选法", ways + " 种"],
              ["全对概率", pct(1 / ways, 3), teal],
            ]}
          />
          {ready && (
            <p aria-live="polite">
              你选出的 {half} 杯中，有 {correct} 杯先加奶。其余未选的杯子中也有 {correct} 杯分类正确。
            </p>
          )}
        </>
      }
      controls={
        <>
          <Seg label="总杯数" values={[6, 8, 10]} value={n} set={doReset} showLabel />
          <Range
            label="至少猜中先加奶"
            unit="杯"
            min={0}
            max={half}
            value={actual}
            disabled={ready}
            set={set}
          />
          <Meters items={[["右尾概率", fmt(tail, 6), plum]]} />
          {ready ? (
            <button className="primary" onClick={() => doReset(n)}>
              <Shuffle size={17} />
              重新打乱
            </button>
          ) : (
            <button className="primary" disabled={list.length !== half} onClick={() => reveal(true)}>
              <Eye size={17} />
              揭晓顺序
            </button>
          )}
        </>
      }
      footer={
        <>
          <Insight>
            在完全无法分辨的假设下，随机挑 {half} 杯，猜中至少 {actual} 杯先加奶的概率是 {pct(tail, 3)}
            。改变杯数会改变最小能达到的尾概率。
          </Insight>
          <Calc summary="列出超几何概率表">
            <GridTable
              head={["猜中先加奶", "选法数", "恰好概率", "至少概率"]}
              active={actual}
              rows={possible.map((i) => [
                i,
                Math.round(choose(half, i) ** 2),
                fmt(hyper(i, n, half, half), 5),
                fmt(sum(possible.slice(i).map((j) => hyper(j, n, half, half))), 5),
              ])}
            />
          </Calc>
        </>
      }
    />
  );
}
export function Hypotheses() {
  const [task, select] = useState(0),
    [seen, show] = useState(false);
  const labels = ["是否偏低", "是否改变", "是否偏高"],
    tails: Tail[] = ["左尾", "双尾", "右尾"];
  const z = (3.37 - 3.4) / (0.68 / 10);
  return (
    <Panel
      title="看到数据前，先确定检验方向"
      caption="例 6.1 · 已知全国平均出生体重为 3.40 kg，标准差为 0.68 kg。想比较某院同类新生儿的总体平均出生体重。"
      reset={() => {
        select(0);
        show(false);
      }}
      chart={
        <>
          <Seg
            label="预先提出的问题"
            values={[0, 1, 2]}
            names={labels}
            value={task}
            set={(n) => {
              select(n);
              show(false);
            }}
            showLabel
          />
          <MathLine
            value={
              "H_0:\\mu" + ["\\ge", "=", "\\le"][task] + "3.4\\quad H_1:\\mu" + ["<", "\\ne", ">"][task] + "3.4"
            }
          />
          <p>先选{tails[task]}检验，按零假设边界 μ = 3.4 kg 计算概率。</p>
          {seen && (
            <GridTable
              head={["预先提问", "尾向", "P 值"]}
              rows={tails.map((v, i) => [labels[i], v, fmt(decision("z", z, 0.05, v).p, 5)])}
              active={task}
            />
          )}
        </>
      }
      controls={
        <>
          <button className="primary" disabled={seen} onClick={() => show(true)}>
            查看抽样结果
          </button>
          {seen && (
            <Meters
              items={[
                ["样本均值", "3.37 kg"],
                ["样本量", 100],
                ["z 值", fmt(z, 4)],
                ["对应 P 值", fmt(decision("z", z, 0.05, tails[task]).p, 5), teal],
              ]}
            />
          )}
        </>
      }
      footer={
        <Insight>
          同一组数据，问题不同，尾部的选取就不同。不能看完数据再挑较小的 P 值作为原来问题的答案。
        </Insight>
      }
    />
  );
}
type Trial = { family: Family; df: number; df2: number; x: number; tail: Tail; label: string; reason: string };
const presets: Record<string, Trial> = {
  "C06-U04": {
    family: "z",
    df: 99,
    df2: 1,
    x: (3.37 - 3.4) / 0.068,
    tail: "左尾",
    label: "例 6.2 · 临界值是怎样确定的",
    reason: "零假设边界为 3.40 kg。样本均值 3.37 kg，标准误 0.068 kg。",
  },
  "C06-U05": {
    family: "z",
    df: 99,
    df2: 1,
    x: -1.55,
    tail: "左尾",
    label: "观察 P 值和拒绝域",
    reason: "显著性水平决定拒绝域。观测统计量决定计算 P 值时从哪一点起算。",
  },
  "C07-U01": {
    family: "z",
    df: 99,
    df2: 1,
    x: 1.2,
    tail: "双尾",
    label: "例 7.1 · 已知总体标准差的 z 检验",
    reason: "原题基准 190，均值 193，总体标准差 25，n = 100。",
  },
  "C07-U02": {
    family: "t",
    df: 9,
    df2: 1,
    x: ((mean(seedling) - 1.6) * Math.sqrt(10)) / sigma(seedling),
    tail: "右尾",
    label: "例 7.4 · 由实测苗高得到 t 值",
    reason: "原题均值为 1.655 m，参考高度为 1.60 m。用样本标准差估计标准误。",
  },
  "C07-U05": {
    family: "χ²",
    df: 7,
    df2: 1,
    x: (7 * sigma(acid) ** 2) / 0.065,
    tail: "双尾",
    label: "例 7.10 · 单样本方差检验",
    reason: "假定独立正态样本。原题检验 σ₀² = 0.065，统计量为 (n−1)s²/σ₀²。",
  },
  "C08-U01": {
    family: "F",
    df: 29,
    df2: 29,
    x: square(sigma(tooth[0]) / sigma(tooth[1])),
    tail: "双尾",
    label: "例 8.1 · 两个总体方差相等吗",
    reason: "独立正态两组。先按 OJ / VC 的顺序取样本方差比，分子和分母各 29 个自由度。",
  },
  "C08-U02": {
    family: "z",
    df: 31,
    df2: 47,
    x: (81.23 - 70.63) / Math.sqrt(15.64 ** 2 / 32 + 12.08 ** 2 / 48),
    tail: "双尾",
    label: "例 8.3 · 两个独立均值的 z 检验",
    reason: "原题均值差 81.23 − 70.63。方差已知，差的标准误为 √(15.64²/32 + 12.08²/48)。",
  },
};
export function Rejection({ id }: { id: string }) {
  const init = presets[id],
    fam = init.family;
  const [x, move] = useState(init.x),
    [alpha, A] = useState(0.05),
    [tail, T] = useState<Tail>(init.tail);
  const [h, edit] = useState(seedling),
    [selected, index] = useState(0);
  const [flip, reverse] = useState(false),
    [threshold, setVar] = useState(0.065);
  const [manual, free] = useState(false);
  const two = fam === "F",
    chi = fam === "χ²",
    tt = fam === "t",
    positive = two || chi;
  const df = init.df,
    df2 = init.df2,
    dist = distribution(fam, df, df2);
  const { p, reject, lo, hi } = decision(fam, x, alpha, tail, df, df2);
  const left = positive ? 0 : -4.5,
    right = chi ? 27 : two ? 4.1 : 4.5;
  const max = chi ? 0.15 : two ? 1.2 : 0.46;
  const a = axes(left, right, 0, max, 310, 550, 60, 36, 27);
  const bounded = (v: number) => clamp(v, positive ? 0.01 : left, right);
  const shift = (v: number) => {
    free(true);
    move(v);
  };
  const drag = useDrag((_, x) => shift(+bounded(a.x(x)).toFixed(2)));
  const at = a.X(bounded(x));
  const tailSize = tail === "双尾" ? Math.min(dist.cdf(x), dist.upper(x)) : p;
  const lowTail = tail === "左尾" ? x : tail === "右尾" ? left : dist.q(tailSize);
  const highTail = tail === "右尾" ? x : tail === "左尾" ? right : dist.q(1 - tailSize);
  const reset = () => {
    A(0.05);
    T(init.tail);
    move(init.x);
    edit(seedling);
    index(0);
    reverse(false);
    setVar(0.065);
    free(false);
  };
  const verdict = reject ? "拒绝 H₀" : "不拒绝 H₀";
  return (
    <Panel
      title={init.label}
      caption={init.reason + " 拖动紫线，比较观测值与临界点。"}
      reset={reset}
      chart={
        <>
          <Legend
            items={[
              ["拒绝域", coral],
              ["P 值对应的尾部", plum],
              ["零假设下的密度", teal],
            ]}
          />
          <Plot axis={a} title={fam + " 检验的拒绝域与尾概率"} xLabel={fam + " 统计量"} yLabel="概率密度">
            {lo != null && (
              <>
                <rect x={a.left} y={a.top} width={a.X(lo) - a.left} height={a.h} fill={coral} opacity=".105" />
                <Line a={a} x={lo} color={coral} dash />
              </>
            )}
            {hi != null && (
              <>
                <rect
                  x={a.X(hi)}
                  y={a.top}
                  width={Math.max(0, a.right - a.X(hi))}
                  height={a.h}
                  fill={coral}
                  opacity=".105"
                />
                <Line a={a} x={hi} color={coral} dash />
              </>
            )}
            <Area a={a} fn={dist.pdf} from={left} to={lowTail} color={plum} opacity={0.34} />
            <Area a={a} fn={dist.pdf} from={highTail} to={right} color={plum} opacity={0.34} />
            <path d={curve(a, dist.pdf)} stroke={teal} strokeWidth="3" fill="none" />
            <Line a={a} x={bounded(x)} color={plum} width={2.6} />
            <g {...drag.bind(0)}>
              <rect x={at - 24} y={a.top} height={a.h} width="48" fill="transparent" />
              <circle cx={at} cy={a.Y(dist.pdf(bounded(x)))} r="8" fill={plum} stroke="white" strokeWidth={2} />
            </g>
          </Plot>
          <Meters
            items={[
              [fam + " 统计量", fmt(x, 5), plum],
              ["P 值", fmt(p, 6), teal],
              ["此时判断", verdict, reject ? coral : teal],
            ]}
          />
          <p>
            拒绝域为{" "}
            {[lo == null ? "" : fam + " ≤ " + fmt(lo, 4), hi == null ? "" : fam + " ≥ " + fmt(hi, 4)]
              .filter(Boolean)
              .join(" 或 ")}
            。{positive && tail === "双尾" ? "两侧各留 α/2，临界点相对中心不对称。" : ""}
          </p>
        </>
      }
      controls={
        <>
          <Seg<Tail> label="备择方向" values={sides} value={tail} set={T} showLabel />
          <Seg label="显著性水平 α" values={alphas} names={alphaText} value={alpha} set={A} showLabel />
          <Range
            label={"观测 " + fam}
            min={positive ? 0.01 : left}
            max={right}
            value={bounded(x)}
            set={shift}
            step={0.01}
            display={fmt(x, 4)}
          />
          {tt && (
            <>
              <Select
                label="调整一株苗高"
                values={seq(10)}
                value={selected}
                names={h.map((v, i) => i + 1 + " · " + fmt(v, 2) + " m")}
                set={index}
              />
              <Range
                label="高度"
                value={h[selected]}
                min={1.4}
                max={1.9}
                step={0.01}
                unit="m"
                set={(v) => {
                  const next = h.map((z, i) => (i === selected ? v : z));
                  if (sigma(next) < 1e-10) return;
                  free(false);
                  edit(next);
                  move(((mean(next) - 1.6) * Math.sqrt(10)) / sigma(next));
                }}
              />
            </>
          )}
          {chi && (
            <Range
              label="检验的方差 σ₀²"
              min={0.04}
              max={0.32}
              value={threshold}
              set={(v) => {
                free(false);
                setVar(v);
                move((7 * square(sigma(acid))) / v);
              }}
              step={0.001}
            />
          )}
          {two && (
            <button
              className="secondary"
              onClick={() => {
                reverse(!flip);
                free(false);
                move(flip ? init.x : 1 / init.x);
              }}
            >
              换成{flip ? " OJ / VC" : " VC / OJ"}
            </button>
          )}
          {manual && (
            <button className="text" onClick={reset}>
              恢复初始统计量
            </button>
          )}
        </>
      }
      footer={
        <>
          <Insight>
            {manual ? "现在使用自行拖动的统计量。" : ""}P {reject ? "≤" : " > "} α，{verdict}。
            {reject ? "在所用模型下，观测对零假设不利。" : "证据还不足以否定零假设，不代表已证明它正确。"}
            {x < left || x > right ? "统计量在图窗之外，按真实数值计算。" : ""}
          </Insight>
          <Calc summary="查看尾概率与原始数据">
            <p>
              统计量左侧面积为 {fmt(dist.cdf(x), 7)}，右侧面积为 {fmt(dist.upper(x), 7)}。
              {tail === "双尾"
                ? "等尾双侧 P 值取较小尾概率的两倍，上限为 1。"
                : "按预先提出的问题取" + tail + "概率。"}
            </p>
            {tt && (
              <p>
                苗高列为 {h.join("、")} m。x̄ = {fmt(mean(h), 5)}，s = {fmt(sigma(h), 6)}，由数据得到 t ={" "}
                {fmt(((mean(h) - 1.6) * Math.sqrt(10)) / sigma(h), 6)}。
              </p>
            )}
            {two && (
              <p>
                OJ 的样本方差为 {fmt(square(sigma(tooth[0])))}，VC 为 {fmt(square(sigma(tooth[1])))}
                。当前原始顺序为 {flip ? "VC / OJ" : "OJ / VC"}。
              </p>
            )}
            {chi && (
              <p>
                观测为 {acid.join("、")}。由数据得到 χ² = {fmt((7 * square(sigma(acid))) / threshold, 6)}。
              </p>
            )}
            <p>
              初始统计量 {fmt(init.x, 6)}，显著性水平 0.05，{init.tail}。阴影限于图窗，数值按完整尾部计算。
            </p>
          </Calc>
        </>
      }
    />
  );
}

export function Power({ errors = false }: { errors?: boolean }) {
  const [n, N] = useState(25),
    [effect, E] = useState(0.4),
    [alpha, A] = useState(0.05),
    [sd, S] = useState(1),
    [cell, pick] = useState(1);
  const { power, beta, c, effect: shift } = powerZ(effect, n, sd, alpha, "右尾");
  const end = Math.max(6, shift + 3.6);
  const x = axes(-3.6, end, 0, 0.49, 273, 545, 57, 30);
  const lines = [(v: number) => normalPDF(v, 0, 1), (v: number) => normalPDF(v, shift, 1)];
  const truths = ["H₀ 为真", "指定的 H₁ 为真"],
    answers = ["不拒绝", "拒绝"];
  const probs = [1 - alpha, alpha, beta, power];
  const labels = ["正确决定", "第一类错误 α", "第二类错误 β", "检验功效 1−β"];
  const text = [
    "没有真实差异，也没有误报差异。",
    "真实没有差异，却拒绝了零假设。",
    "总体实际提高了指定的差值，这次没有检出。",
    "在指定差异下，成功拒绝了零假设。",
  ];
  const k = errors ? cell : 3;
  return (
    <Panel
      title={errors ? "把真实情况和判断放在一起" : "什么能提高检验功效"}
      caption="已知总体标准差，单样本正态右尾检验。绿色为均值等于基准时的分布，紫色为真实均值提高 Δ 时的分布。"
      reset={() => {
        N(25);
        E(0.4);
        A(0.05);
        S(1);
        pick(1);
      }}
      chart={
        <>
          <Legend
            items={[
              ["零假设", teal],
              ["指定差异", plum],
              ["临界值", coral],
            ]}
          />
          <Plot axis={x} title="两个真实状态下的检验统计量分布" xLabel="z 统计量" yLabel="密度">
            <Area
              a={x}
              fn={lines[k < 2 ? 0 : 1]}
              from={k % 2 ? c : x.x1}
              to={k % 2 ? end : c}
              color={k < 2 ? teal : plum}
              opacity={0.32}
            />
            {lines.map((f, i) => (
              <path d={curve(x, f)} fill="none" key={i} stroke={i ? plum : teal} strokeWidth={2.6} />
            ))}
            <Line a={x} x={c} color={coral} dash />
          </Plot>
          {errors ? (
            <div className="error-table">
              <b>真实情况</b>
              {answers.map((t) => (
                <b key={t}>{t} H₀</b>
              ))}
              {truths.map((t, i) => [
                <b key={t}>{t}</b>,
                ...seq(2).map((j) => {
                  const q = i * 2 + j;
                  return (
                    <button key={q} aria-pressed={q === cell} onClick={() => pick(q)}>
                      {labels[q]}
                      <small>{pct(probs[q], 3)}</small>
                    </button>
                  );
                }),
              ])}
            </div>
          ) : (
            <Meters
              items={[
                ["α", pct(alpha)],
                ["β", pct(beta, 3), coral],
                ["功效", pct(power, 3), plum],
              ]}
            />
          )}
        </>
      }
      controls={
        <>
          <Seg label="第一类错误率 α" showLabel values={alphas} names={alphaText} set={A} value={alpha} />
          <Range label="真实差异 Δ" min={0.05} max={1} step={0.05} value={effect} set={E} />
          <Range label="样本量 n" min={2} max={150} value={n} set={N} />
          <Range label="总体标准差 σ" min={0.5} max={3} step={0.1} value={sd} set={S} />
          <Meters
            items={[
              ["右尾临界点", fmt(c)],
              ["标准化差异", fmt(shift)],
            ]}
          />
        </>
      }
      footer={
        <>
          <Insight>
            {errors
              ? text[k] + "阴影对应" + labels[k] + "，概率为 " + pct(probs[k], 3) + "。"
              : "固定真实差异和 α 时，样本越多、波动越小，分布中心相隔的标准误数越大，右尾面积通常越大。"}
          </Insight>
          <Calc>
            <MathLine value={"1-\\beta=\\Phi\\left(\\frac{\\Delta\\sqrt{n}}{\\sigma}-z_{\\alpha}\\right)"} />
            <p>
              按右尾 z 检验，目标功效为 80% 时，所需的最小 n 为{" "}
              {Math.ceil(square(((invZ(0.8) + invZ(1 - alpha)) * sd) / effect))}
              。这是针对给定真实差异计算的设计值。
            </p>
          </Calc>
        </>
      }
    />
  );
}
export function BinTest({ approx }: { approx: boolean }) {
  const init = approx ? [100, 78, 0.8] : [13, 5, 0.2];
  const [n, N] = useState(init[0]),
    [k, K] = useState(init[1]),
    [p, P] = useState(init[2]),
    [tail, T] = useState<Tail>("右尾"),
    [cc, C] = useState(true);
  const exact = exactBinomial(k, n, p, tail);
  const mu = n * p,
    sd = Math.sqrt(n * p * (1 - p)),
    edge = tail === "右尾" ? k - (cc ? 0.5 : 0) : k + (cc ? 0.5 : 0);
  const z = (edge - mu) / sd,
    normal = normalCDF(tail === "右尾" ? -z : z, 0, 1);
  const v = seq(n + 1).map((i) => binomialPMF(i, n, p));
  const left = Math.max(-0.6, Math.min(k - 1.5, Math.floor(mu - 4.3 * sd))),
    right = Math.min(n + 0.6, Math.max(k + 1.5, Math.ceil(mu + 4.3 * sd)));
  const a = axes(left, right, 0, Math.max(...v, normalPDF(mu, mu, sd)) * 1.2, 302, 570, 57, 30, 26);
  const density = (x: number) => normalPDF(x, mu, sd);
  const selected = (v: number) => (tail === "右尾" ? v >= k : v <= k);
  return (
    <Panel
      title={approx ? "例 7.8 · 先决定右尾从哪里起算" : "例 7.5 · 精确相加得到 P 值"}
      caption="深色柱是与观测一样或更极端的成功数。点按柱子或移动滑块选择一个观测。"
      reset={() => {
        N(init[0]);
        K(init[1]);
        P(init[2]);
        T("右尾");
        C(true);
      }}
      chart={
        <>
          <Plot axis={a} title="二项尾概率" yLabel="概率质量" xLabel="成功次数">
            <Bars a={a} values={v} mark={selected} choose={K} width={0.98} />
            {approx && (
              <>
                <Area
                  a={a}
                  fn={density}
                  from={tail === "左尾" ? left : edge}
                  to={tail === "左尾" ? edge : right}
                  color={plum}
                />
                <path d={curve(a, density)} stroke={plum} fill="none" strokeWidth={2.6} />
              </>
            )}
            <Line a={a} x={approx ? edge : k} color={amber} dash />
          </Plot>
          <Meters
            items={[
              ["精确 P 值", fmt(exact, 6), teal],
              ...(approx
                ? ([
                    ["正态近似", fmt(normal, 6), plum],
                    ["连续边界", fmt(edge)],
                  ] as Pair[])
                : ([["观测比率", pct(k / n, 2)]] as Pair[])),
              ["α = 0.05", exact <= 0.05 ? "拒绝" : "不拒绝"],
            ]}
          />
          {approx && (
            <Legend
              items={[
                ["精确计数", teal],
                ["正态近似", plum],
                ["边界", amber],
              ]}
            />
          )}
        </>
      }
      controls={
        <>
          <Seg<Tail> label="尾向" values={["左尾", "右尾"]} set={T} value={tail} />
          <Range
            label="总次数 n"
            value={n}
            min={5}
            max={150}
            set={(v) => {
              N(v);
              K(Math.min(k, v));
            }}
          />
          <Range label="成功次数 k" value={k} min={0} max={n} set={K} />
          <Range label="零假设概率 p₀" value={p} min={0.05} max={0.95} step={0.01} set={P} />
          {approx && (
            <label className="check">
              <input type="checkbox" checked={cc} onChange={() => C(!cc)} />
              使用连续性校正
            </label>
          )}
        </>
      }
      footer={
        <>
          <Insight>
            {approx
              ? `计数 X ${tail === "右尾" ? "≥" : "≤"} ${k}，用连续曲线从 ${edge} 向${tail === "右尾" ? "右" : "左"}取面积。${Math.min(mu, n - mu) < 5 ? "期望成功数或失败数偏小，优先采用精确值。" : ""}`
              : `按零假设给出的 p₀，把成功数从 ${tail === "右尾" ? k : 0} 到 ${tail === "右尾" ? n : k} 的概率相加，包含实际观测这一项。`}
          </Insight>
          {approx && (
            <Calc summary="核对原页的校正方向">
              <p>
                课件原题取 n = 100、p₀ = 0.8、k = 78。右尾 X ≥ 78 要纳入第 78 根柱的全部宽度，因此从 77.5
                起，近似 P ≈ 0.734014。课件从 78.5 起算得到约 0.646170。精确概率为 0.738933。
              </p>
              <p>
                当前计算 z = ({edge} − {fmt(mu)}) / {fmt(sd)} ≈ {fmt(z, 5)}。判断以精确尾概率为准。
              </p>
            </Calc>
          )}
        </>
      }
    />
  );
}
const combined = [
  [1.2, 1.3, 1.4],
  [1.3, 1.4, 1.5],
];
export function Comparison({ id }: { id: string }) {
  const summary = id === "SUM-U03",
    unknown = id === "C08-U03",
    dual = id === "C08-U06";
  const groups = summary ? combined : unknown ? insect : sleep;
  const start = summary ? "信息不足" : unknown ? "Welch" : "配对";
  const [method, set] = useState<TestMode | "信息不足">(start),
    [diff, shift] = useState(0),
    [i, pick] = useState(0);
  const [x, y] = groups,
    Y = y.map((v, j) => v + (j === i ? diff : 0));
  const test = method !== "信息不足" ? compare(x, Y, method) : null,
    paired = method === "配对";
  const a = axes(0.3, 2.7, Math.min(...x, ...Y) - 0.5, Math.max(...x, ...Y) + 0.5, 286, 537, 56, 31);
  const label = unknown ? ["A", "C"] : summary ? ["A", "B"] : ["第 1 组", "第 2 组"];
  const limit = summary ? 0.3 : unknown ? 4 : 2;
  const title = summary
    ? "两列各三个数，该用哪种检验"
    : unknown
      ? "等方差假设如何改变比较"
      : "按同一对象的编号连线";
  const se = test?.se;
  const half = test?.df && se ? tQuantile(0.975, test.df) * se : null;
  return (
    <Panel
      title={title}
      caption={
        summary
          ? "总结第 17 页只给了两列读数。先判断是否掌握了分组方式。"
          : unknown
            ? "InsectSprays 的 A、C 两组。两组观测独立，切换两种方差处理方式。"
            : "sleep 数据。同一受试者在两次观察中各提供一个结果。切换分析方式，比较 P 值和标准误。"
      }
      reset={() => {
        set(start);
        shift(0);
        pick(0);
      }}
      chart={
        <>
          <Plot
            axis={a}
            title="两组观测与配对连线"
            xt={[1, 2]}
            xText={(k) => label[k - 1]}
            yLabel={summary ? "观测值" : unknown ? "计数" : "睡眠延长量（小时）"}
          >
            {paired &&
              x.map((v, j) => (
                <line
                  key={j}
                  x1={a.X(1)}
                  x2={a.X(2)}
                  y1={a.Y(v)}
                  y2={a.Y(Y[j])}
                  stroke={i === j ? amber : "#bed0ca"}
                  strokeWidth={i === j ? 3 : 1.6}
                />
              ))}
            {[x, Y].map((z, k) => (
              <g key={k}>
                {z.map((v, j) => (
                  <circle
                    key={j}
                    cx={a.X(1 + k + (paired ? 0 : ((j % 5) - 2) * 0.065))}
                    cy={a.Y(v)}
                    r={i === j ? 7 : 5.6}
                    fill={i === j ? amber : k ? plum : teal}
                    stroke="white"
                    onClick={() => {
                      pick(j);
                      shift(0);
                    }}
                  />
                ))}
                <line
                  x1={a.X(1 + k - 0.24)}
                  x2={a.X(1 + k + 0.24)}
                  y1={a.Y(mean(z))}
                  y2={a.Y(mean(z))}
                  stroke={k ? plum : teal}
                  strokeWidth={3}
                />
              </g>
            ))}
          </Plot>
          <Meters
            items={
              test
                ? [
                    ["均值差", fmt(test.d)],
                    ["标准误", fmt(test.se, 5)],
                    ["t 值", fmt(test.t, 5), teal],
                    ["双侧 P", fmt(test.p, 6), plum],
                  ]
                : [
                    ["A 均值", fmt(mean(x))],
                    ["B 均值", fmt(mean(Y))],
                    ["均值差", fmt(mean(x) - mean(Y))],
                  ]
            }
          />
        </>
      }
      controls={
        <>
          <Select<TestMode | "信息不足">
            label="分组假设"
            values={
              summary
                ? ["信息不足", "配对", "合并方差", "Welch"]
                : unknown
                  ? ["Welch", "合并方差"]
                  : ["配对", "合并方差", "Welch"]
            }
            value={method}
            set={set}
            names={
              summary
                ? ["尚不清楚分组方式", "一一配对", "独立组 · 等方差", "独立组 · Welch"]
                : unknown
                  ? ["不合并 · Welch", "合并方差"]
                  : ["按 ID 配对", "独立组 · 合并方差", "独立组 · Welch"]
            }
          />
          <Select
            label="第二列的记录"
            values={seq(y.length)}
            value={i}
            names={y.map((v, k) => "#" + (k + 1) + " · " + v)}
            set={(k) => {
              pick(k);
              shift(0);
            }}
          />
          <Range
            label="该记录增减"
            min={-limit}
            max={limit}
            value={diff}
            step={summary ? 0.01 : unknown ? 1 : 0.1}
            set={(v) => shift(unknown ? Math.max(-y[i], v) : v)}
          />
          {test && (
            <Meters
              items={[
                ["自由度", fmt(test.df, 3)],
                [
                  "95% 差值区间",
                  half ? "[" + fmt(test.d - half) + ", " + fmt(test.d + half) + "]" : "无法估计",
                ],
              ]}
            />
          )}
        </>
      }
      footer={
        <>
          <Insight>
            {!test
              ? "信息不足。仅知道均值，无法确定两列是独立组还是成对记录。"
              : test.t == null
                ? "差值没有变异，标准误为零。此时常规 t 统计量无定义，不能把它报告成显著。"
                : summary
                  ? "这里额外假设各独立单位来自近似正态总体。这些前提不能只靠两列三个数来确认。"
                  : paired
                    ? "只比较同一 ID 的两个观测，按第一列减第二列计算差值。原始配对结果 t ≈ −4.062，需注意课件小数点。"
                    : unknown
                      ? "Welch 方法允许方差不同。选择方差模型要结合设计和研究假设，不按 P 值大小挑选。"
                      : "这里用于对照。如果同一人重复接受测量，按独立组分析会忽略配对信息。"}
            {diff !== 0 ? " 现在显示的是修改后的记录。" : ""}
          </Insight>
          <Calc summary={dual ? "核对区间和检验的判断" : "查看两列记录"}>
            <GridTable
              head={["记录", label[0], label[1], ...(paired ? ["差值"] : [])]}
              rows={x.map((v, j) => [j + 1, v, fmt(Y[j]), ...(paired ? [fmt(v - Y[j])] : [])])}
              active={i}
              select={(v) => {
                pick(v);
                shift(0);
              }}
            />
            {half && test && (
              <p>
                95% 区间{Math.abs(test.d) <= half ? "包括" : "不包括"}零。按相应双侧检验，α = 0.05 时
                {test.p! <= 0.05 ? "拒绝" : "不拒绝"}零均值差假设。
              </p>
            )}
          </Calc>
        </>
      }
    />
  );
}

export function TwoRates() {
  const [x, A] = useState(210),
    [y, B] = useState(168),
    [mode, select] = useState("合并估计");
  const n = 250,
    m = 240,
    u = x / n,
    v = y / m,
    pooled = (x + y) / (m + n),
    d = u - v;
  const separate = Math.sqrt((u * (1 - u)) / n + (v * (1 - v)) / m),
    merged = Math.sqrt(pooled * (1 - pooled) * (1 / n + 1 / m));
  const se = mode === "合并估计" ? merged : separate;
  const z =
    se < 1e-15
      ? null
      : (mode === "连续校正" ? Math.sign(d) * Math.max(0, Math.abs(d) - 0.5 / n - 0.5 / m) : d) / se;
  const p = z == null ? null : 2 * normalCDF(-Math.abs(z), 0, 1);
  const good = Math.min(n, m) * Math.min(pooled, 1 - pooled) >= 5;
  return (
    <Panel
      title="两个独立比率怎样比较"
      caption="两组总数为 250 和 240。改变成功数，观察合并与分别估计的标准误。"
      reset={() => {
        A(210);
        B(168);
        select("合并估计");
      }}
      chart={
        <>
          <GridTable
            head={["组别", "成功", "未成功", "样本比率"]}
            rows={[
              ["甲", x, n - x, pct(u, 2)],
              ["乙", y, m - y, pct(v, 2)],
            ]}
          />
          <div className="split">
            <i style={{ width: 100 * u + "%" }} />
          </div>
          <div className="split">
            <i style={{ width: 100 * v + "%" }} />
          </div>
          <Legend
            items={[
              ["成功", teal],
              ["未成功", plum],
            ]}
          />
          <Meters
            items={[
              ["比率差", fmt(d, 4)],
              ["标准误", fmt(se, 6)],
              ["z", fmt(z, 5)],
              ["双侧 P", fmt(p, 7), teal],
            ]}
          />
        </>
      }
      controls={
        <>
          <Range label="甲组成功数" value={x} set={A} min={0} max={n} />
          <Range label="乙组成功数" value={y} set={B} min={0} max={m} />
          <Select label="估计方法" values={["合并估计", "分别估计", "连续校正"]} value={mode} set={select} />
          <Meters items={[["合并比率", pct(pooled, 3)]]} />
        </>
      }
      footer={
        <Insight>
          {!se
            ? "选用的标准误为零，不能直接套用 z 检验。可查看列联表精确方法。"
            : !good
              ? "有期望频数小于 5，正态近似可能不可靠。"
              : mode === "合并估计"
                ? "在两总体比率相等的零假设下，用全部成功数除以总观测数，得到共同成功率的估计。"
                : mode === "分别估计"
                  ? "分别用两组比率估计方差，常用于均值差形式的区间估计。"
                  : "按教材公式向零点校正半个计数，使用分别估计的标准误。"}{" "}
          此处只讨论两组独立观测。
        </Insight>
      }
    />
  );
}
