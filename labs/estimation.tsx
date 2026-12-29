import { useMemo, useState } from "react";
import {
  axes,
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
  coral,
  gray,
  plum,
  teal,
  useDrag,
} from "./ui.tsx";
import {
  fmt,
  pct,
  mean,
  sigma,
  sum,
  clamp,
  square,
  distribution,
  tQuantile,
  invZ,
  interval,
  binomialPMF,
  type IntervalKind,
} from "./stats.ts";
import { acid, tooth } from "./data.ts";
import { trialStats } from "./simulation.ts";
import { useRuns } from "./sampling.tsx";

export function Moments() {
  const [v, change] = useState(6),
    [d, mode] = useState(3);
  const x = [2, 4, v],
    avg = mean(x),
    sq = mean(x.map(square)),
    ss = sum(x.map((z) => square(z - avg)));
  return (
    <Panel
      title="平方的平均与平均的平方"
      caption="三个果实的质量分别为 2、4 和可调的第三个值，单位为克。对照原点矩与中心矩。"
      reset={() => {
        change(6);
        mode(3);
      }}
      chart={
        <>
          <GridTable
            head={["xᵢ", "xᵢ²", "xᵢ − x̄", "(xᵢ − x̄)²"]}
            rows={x
              .map((z) => [z, z * z, fmt(z - avg), fmt(square(z - avg))])
              .concat([["合计" as unknown as number, sum(x.map(square)), "0", fmt(ss)]])}
          />
          <Meters
            items={[
              ["一阶原点矩", fmt(avg)],
              ["二阶原点矩", fmt(sq)],
              ["二阶中心矩", fmt(ss / 3), teal],
            ]}
          />
          <MathLine value={`m_2=A_2-A_1^2=${fmt(sq)}-${fmt(avg)}^2\\approx ${fmt(ss / 3)}`} />
        </>
      }
      controls={
        <>
          <Range label="第三个果实" min={1} max={12} value={v} set={change} unit="g" />
          <Seg label="平方和的分母" values={[3, 2]} names={["n", "n−1"]} value={d} set={mode} showLabel />
          <Meters items={[[d === 3 ? "矩法方差估计" : "无偏方差估计", fmt(ss / d) + " g²", plum]]} />
        </>
      }
      footer={
        <Insight>
          三个离差的总和是零。给定前两个，第三个就被确定，独立变化的离差只有两个。用 n−1
          除离差平方和可得到总体方差的无偏估计。
        </Insight>
      }
    />
  );
}
export function Likelihood() {
  const [n, N] = useState(4),
    [k, K] = useState(3),
    [p, P] = useState(0.5);
  const fn = (v: number) => binomialPMF(k, n, v);
  const mle = k / n,
    peak = fn(mle);
  const a = axes(0, 1, 0, peak * 1.16, 295, 542, 58, 27);
  const drag = useDrag((_, x) => P(+a.x(x).toFixed(3)));
  return (
    <Panel
      title="固定观测，换一个成功概率"
      caption="n 次独立试验观察到 k 次成功。移动竖线，找出哪一个 p 让这份计数最可能出现。"
      reset={() => {
        N(4);
        K(3);
        P(0.5);
      }}
      chart={
        <>
          <Plot axis={a} yLabel="似然 L(p)" xLabel="候选概率 p" title="二项似然的峰值">
            <path d={curve(a, fn)} fill="none" stroke={teal} strokeWidth="3" />
            <Line a={a} x={mle} dash color={teal} />
            <Line a={a} x={p} color={plum} />
            <g {...drag.bind(0)}>
              <rect x={a.X(p) - 21} y={a.top} width="42" height={a.h} fill="transparent" />
              <circle cx={a.X(p)} cy={a.Y(fn(p))} r="8" fill={plum} />
            </g>
          </Plot>
          <Meters
            items={[
              ["当前似然", fmt(fn(p), 5), plum],
              ["最大似然", fmt(peak, 5)],
              ["最大点 k / n", fmt(mle, 4), teal],
            ]}
          />
        </>
      }
      controls={
        <>
          <Range
            label="试验次数 n"
            value={n}
            set={(v) => {
              N(v);
              K(Math.min(k, v));
            }}
            min={1}
            max={40}
          />
          <Range label="成功次数 k" value={k} set={K} min={0} max={n} />
          <Range label="候选概率 p" value={p} set={P} min={0} max={1} step={0.001} />
          <button className="primary" onClick={() => P(mle)}>
            定位最大点
          </button>
        </>
      }
      footer={
        <>
          <Insight>
            数据固定后，横轴是候选参数。曲线比较不同参数对这些数据的支持程度，不表示参数取各个值的概率。
            {k === 0 || k === n ? "本次最大值在边界上。" : ""}
          </Insight>
          <Calc>
            <MathLine value={`L(p)=\\binom{${n}}{${k}}p^{${k}}(1-p)^{${n - k}}`} />
            <p>只记成功数时有组合系数。若保留有序的成败记录，去掉这个常数仍在相同位置取最大值。</p>
          </Calc>
        </>
      }
    />
  );
}

const initial: Record<number, [IntervalKind, number, number, number, string, string]> = {
  5: ["已知 σ", 14.5, 2.5, 25, "例 5.1 · 平均蛋白质含量", "%"],
  6: ["未知 σ", 9.27, 1.4, 16, "例 5.2 · 平均树高", "m"],
  7: ["比率", 0.21, 0, 100, "例 5.4 · 总体比率", ""],
  8: ["方差", 0, sigma(acid), 8, "例 5.5 · 总体方差", ""],
  9: [
    "两均值差",
    mean(tooth[0]) - mean(tooth[1]),
    Math.sqrt((square(sigma(tooth[0])) + square(sigma(tooth[1]))) / 2),
    30,
    "例 5.6 · OJ 与 VC 的均值差",
    "",
  ],
};
const levels = [0.9, 0.95, 0.99],
  names = ["90%", "95%", "99%"];
export function Confidence({ mode }: { mode: number }) {
  const [kind, estimate, baseSd, n0, title, unit] = initial[mode];
  const [n, N] = useState(n0),
    [level, L] = useState(0.95),
    [sd, S] = useState(baseSd),
    [adj, C] = useState(mode === 7);
  const [success, K] = useState(21),
    [example, change] = useState(false);
  const meanDiff = mode === 9,
    prop = mode === 7,
    varMode = mode === 8,
    center = prop ? success / n : estimate;
  const item = interval(kind, center, sd, n, level, adj);
  const orig = interval(kind, example ? 0.04 : estimate, baseSd, example ? 10000 : n0, 0.95, !example && prop);
  const doubled = interval(kind, center, sd, 2 * n, level, adj);
  const all = [orig, item, doubled];
  const left = Math.min(...all.map((v) => v.low)),
    right = Math.max(...all.map((v) => v.high)),
    w = Math.max(right - left, 0.004);
  const a = axes(left - w * 0.12, right + w * 0.12, 0, 4, 281, 552, 83, 19, 29);
  const nameAt = (n: number) => ["", "双倍 n", "当前", "原题"][n];
  const label = (v: number) => (prop ? pct(v, 3) : fmt(v, 5));
  const reset = () => {
    N(n0);
    S(baseSd);
    L(0.95);
    C(prop);
    K(21);
    change(false);
  };
  const size = (v: number) => {
    if (prop) K(Math.max(1, Math.min(v - 1, Math.round((success * v) / n))));
    N(v);
  };
  const unitTitle = example ? "例 5.3 · 总体比率" : title;
  return (
    <Panel
      title={unitTitle}
      caption={
        (meanDiff ? "两组相互独立，方差同质，每组均抽 n 个。" : "") +
        "改变样本量或置信水平，与原题的 95% 区间对照。点表示估计值，线段表示区间。"
      }
      reset={reset}
      chart={
        <>
          {prop && (
            <Seg
              label="原题"
              values={[0, 1]}
              value={Number(example)}
              names={["例 5.4　21 / 100", "例 5.3　400 / 10 000"]}
              set={(v) => {
                change(!!v);
                K(v ? 400 : 21);
                N(v ? 10000 : 100);
                C(!v);
                L(0.95);
              }}
            />
          )}
          <Plot
            axis={a}
            title="原题、当前及双倍样本量的区间宽度比较"
            yt={[1, 2, 3]}
            yText={nameAt}
            xLabel={
              prop ? "总体比率" : varMode ? "总体方差 σ²" : meanDiff ? "均值差 OJ − VC" : "总体均值 " + unit
            }
          >
            {meanDiff && <Line a={a} x={0} dash color={gray} />}
            {all.map((v, i) => {
              const y = a.Y(3 - i),
                color = [gray, teal, plum][i],
                x1 = a.X(v.low),
                x2 = a.X(v.high);
              return (
                <g key={i}>
                  <path
                    d={`M${x1} ${y - 9}v18m0 -9H${x2}m0 -9v18`}
                    stroke={color}
                    strokeWidth={3.4}
                    strokeLinecap="round"
                    fill="none"
                  />
                  <circle cx={a.X(v.center)} cy={y} r="6.5" fill={color} stroke="white" strokeWidth={1.5} />
                  <text
                    x={clamp((x1 + x2) / 2, a.left + 70, a.right - 70)}
                    y={y - 17}
                    textAnchor="middle"
                    style={{ fontWeight: 600, fill: color }}
                  >
                    [{label(v.low)}, {label(v.high)}]
                  </text>
                </g>
              );
            })}
          </Plot>
          <Meters
            items={[
              ["当前宽度", label(item.width), teal],
              ["双倍 n 的宽度", label(doubled.width), plum],
              [
                varMode ? "自由度" : prop ? "样本比率" : meanDiff ? "合并标准差" : "标准误",
                varMode ? n - 1 : prop ? pct(center, 3) : fmt(meanDiff ? sd : item.se, 4),
              ],
            ]}
          />
          {varMode && (
            <small>
              原题为 8 个观测，样本方差 {fmt(square(baseSd), 8)}。调节后的样本方差固定或由下方滑块指定。
            </small>
          )}
        </>
      }
      controls={
        <>
          <Range
            label={meanDiff ? "每组样本量 n" : "样本量 n"}
            value={n}
            min={example ? 1000 : prop ? 20 : varMode ? 3 : 5}
            max={example ? 20000 : prop ? 500 : 150}
            step={example ? 100 : 1}
            set={size}
          />
          <Seg label="置信水平" values={levels} names={names} value={level} set={L} showLabel />
          {prop ? (
            <>
              <Range label="观察到的成功数" value={success} set={K} min={1} max={n - 1} step={1} />
              <label className="check">
                <input type="checkbox" checked={adj} onChange={() => C(!adj)} />
                加连续性校正
              </label>
            </>
          ) : (
            <Range
              label={
                varMode
                  ? "样本标准差 s"
                  : mode === 5
                    ? "总体标准差 σ"
                    : meanDiff
                      ? "合并标准差 sₚ"
                      : "样本标准差 s"
              }
              value={sd}
              min={0.01}
              max={varMode ? 1 : meanDiff ? 15 : 6}
              step={0.01}
              set={S}
            />
          )}
          <Meters
            items={[
              ["下限", label(item.low)],
              ["上限", label(item.high)],
              ["置信水平", pct(level), teal],
            ]}
          />
        </>
      }
      footer={
        <>
          <Insight>
            {varMode
              ? "方差区间的端点来自两个不同的卡方分位数，估计值未必在区间正中。"
              : prop
                ? "这里用课件的正态近似。改变 n 时成功数取最接近的整数，当前比率可能略变。" +
                  (Math.min(success, n - success) < 5 || item.low < 0 || item.high > 1
                    ? "本组接近边界，区间可能越界，正态近似不可靠。"
                    : "")
                : "固定其他信息时，提高置信水平会增宽区间，增大 n 会减小标准误。这里的比较假设估计值与离散程度保持不变。"}
          </Insight>
          <Calc summary="从分位数还原端点">
            <MathLine
              value={
                varMode
                  ? "\\left[\\frac{(n-1)s^2}{\\chi^2_{\\alpha/2,n-1}},\\frac{(n-1)s^2}{\\chi^2_{1-\\alpha/2,n-1}}\\right]"
                  : prop
                    ? "\\hat p\\pm\\left(z_{\\alpha/2}\\sqrt{\\hat p(1-\\hat p)/n}" +
                      (adj ? "+1/(2n)" : "") +
                      "\\right)"
                    : meanDiff
                      ? "(\\bar x_1-\\bar x_2)\\pm t_{\\alpha/2,2n-2}\\,s_p\\sqrt{2/n}"
                      : mode === 5
                        ? "\\bar x\\pm z_{\\alpha/2}\\,\\sigma/\\sqrt n"
                        : "\\bar x\\pm t_{\\alpha/2,n-1}\\,s/\\sqrt n"
              }
            />
            <p>
              式中下标表示上侧概率。α / 2 = {fmt((1 - level) / 2, 5)}。
              {varMode
                ? `当前把 ${fmt((n - 1) * sd ** 2, 6)} 分别除以 ${fmt(distribution("χ²", n - 1).q((1 + level) / 2), 5)}、${fmt(distribution("χ²", n - 1).q((1 - level) / 2), 5)}。`
                : `临界值为 ${fmt(item.critical, 6)}，标准误为 ${fmt(item.se, 6)}。${prop && adj ? "再在半宽中加入 " + fmt(0.5 / n, 6) + "。" : ""}以 ${fmt(item.center, 6)} 为中心，向两侧各留 ${fmt(item.width / 2, 6)}。`}
            </p>
          </Calc>
        </>
      }
    />
  );
}

export function Coverage({ dual = false }: { dual?: boolean }) {
  const [level, set] = useState(0.95),
    [n, N] = useState(16),
    [sigmaKnown, method] = useState(1),
    [test, T] = useState(10);
  const { seed, count, controls, restart } = useRuns(36, 1000, 8);
  const data = useMemo(() => trialStats(seed, n, 1000), [seed, n]);
  const c = sigmaKnown ? invZ((1 + level) / 2) : tQuantile((1 + level) / 2, n - 1);
  const target = dual ? test : 10;
  const intervals = data.slice(0, count).map((row) => {
    const se = (sigmaKnown ? 2 : row.sd) / Math.sqrt(n),
      h = c * se;
    const z = (row.mean - target) / se,
      inside = Math.abs(z) <= c;
    return { ...row, se, h, z, inside };
  });
  const hits = intervals.filter((x) => x.inside).length,
    last = intervals.at(-1)!,
    shown = intervals.slice(-36);
  const width = Math.max(
    1.6,
    12 / Math.sqrt(n),
    Math.abs(target - 10) + 0.3,
    ...shown.map((row) => Math.abs(row.mean - 10) + row.h + 0.05),
  );
  const a = axes(10 - width, 10 + width, 0, 36, 338, 555, 43, 14, 27);
  const p = 2 * distribution(sigmaKnown ? "z" : "t", n - 1).cdf(-Math.abs(last.z));
  return (
    <Panel
      title={dual ? "同一次抽样的区间和双侧检验" : "95% 描述的是长期覆盖率"}
      caption="总体均值固定为 10，标准差为 2。每一横线代表一个独立样本构造的区间。图中最多展示最近 36 次。"
      reset={() => {
        set(0.95);
        N(16);
        method(1);
        T(10);
        restart(36, true);
      }}
      chart={
        <>
          <Legend
            items={[
              [dual ? "包含假设值" : "覆盖真值", teal],
              [dual ? "不含假设值" : "没有覆盖", coral],
              [dual ? "假设值" : "真值 10", plum],
            ]}
          />
          <Plot axis={a} title="重复置信区间" yt={[]} xLabel="总体均值">
            <Line a={a} x={target} color={plum} width={2.5} />
            {shown.map((v, i) => {
              const y = a.Y(35.5 - i),
                color = v.inside ? teal : coral;
              return (
                <g key={i}>
                  <line
                    x1={a.X(v.mean - v.h)}
                    x2={a.X(v.mean + v.h)}
                    y1={y}
                    y2={y}
                    stroke={color}
                    strokeWidth={i === shown.length - 1 ? 4 : 2.25}
                  />
                  <circle cx={a.X(v.mean)} cy={y} r={3.4} fill={color} />
                </g>
              );
            })}
          </Plot>
          <Meters
            items={
              dual
                ? [
                    ["最近一次统计量", fmt(last.z)],
                    ["双侧 P", fmt(p, 5)],
                    ["判断", last.inside ? "不拒绝" : "拒绝", last.inside ? teal : coral],
                  ]
                : [
                    ["抽样", count + " 次"],
                    ["覆盖真值", hits + " 次", teal],
                    ["实际覆盖比例", pct(hits / count, 2), plum],
                  ]
            }
          />
        </>
      }
      controls={
        <>
          <Seg
            label="构造方法"
            values={[1, 0]}
            names={["已知 σ", "用样本 s"]}
            value={sigmaKnown}
            set={method}
          />
          <Seg label="置信水平" values={levels} names={names} value={level} set={set} showLabel />
          <Range
            label="每次样本量"
            min={3}
            max={100}
            value={n}
            set={(v) => {
              N(v);
              restart();
            }}
          />
          {dual && <Range label="假设值 μ₀" min={8} max={12} step={0.1} value={test} set={T} />}
          {controls}
        </>
      }
      footer={
        <Insight>
          本次区间为 [{fmt(last.mean - last.h)}, {fmt(last.mean + last.h)}]，{last.inside ? "包含" : "不包含"}{" "}
          {target}。
          {dual
            ? `同一模型下 α = ${fmt(1 - level)} 的双侧检验与 ${pct(level)} 区间结论一致。采用闭区间，恰在端点时保留假设。`
            : "每次抽样都会换一条区间，真实参数保持不动。一次已算出的区间只会覆盖或不覆盖，不能把置信水平当作这一个区间的概率。"}
        </Insight>
      }
    />
  );
}
