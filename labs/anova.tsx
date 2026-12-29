import { useState } from "react";
import {
  axes,
  Calc,
  GridTable,
  Insight,
  Legend,
  MathLine,
  Meters,
  Panel,
  Plot,
  Range,
  Seg,
  Select,
  amber,
  coral,
  gray,
  plum,
  teal,
} from "./ui.tsx";
import { seq, fmt, pct, mean, sum, square, oneWay, tQuantile, compare } from "./stats.ts";
import { binding, sleep, weights } from "./data.ts";
import grid from "../course/teaching-grid.json";
const gridData = grid as Record<string, number[]>,
  letters = ["A", "B", "C", "D", "E"];
const hues = [teal, plum, amber, "#427599", "#ac536e"];
const titles = [
  "",
  "五组均值要比较多少次",
  "把一次观测拆成三个部分",
  "总变异怎样分成组间和组内",
  "哪些变化会抬高处理均方",
  "让 F 值随两种变异变化",
  "",
  "",
  "",
  "例 9.1 · 先看模型条件",
  "各组人数不等时怎样求总平均",
  "两组比较为什么有 F = t²",
];
const alphas = [0.01, 0.05, 0.1],
  alphaNames = ["0.01", "0.05", "0.10"];

export function Anova({ n }: { n: number }) {
  const data = n === 9 ? weights : n === 11 ? sleep : binding;
  const [gap, G] = useState(1),
    [within, W] = useState(1),
    [k, K] = useState(n === 1 ? 5 : data.length);
  const [g, pick] = useState(0),
    [j, choose] = useState(0),
    [take, reduce] = useState(2),
    [resid, show] = useState(false);
  const trimmed = data.slice(0, k).map((z, i) => (n === 10 && i === 4 ? z.slice(0, take) : z));
  const initial = oneWay(trimmed);
  const groups = trimmed.map((z, i) =>
    z.map(
      (x) => initial.grand + gap * (initial.centers[i] - initial.grand) + within * (x - initial.centers[i]),
    ),
  );
  const t = oneWay(groups),
    centers = t.centers,
    grand = t.grand;
  const chosen = groups[g][j],
    effect = centers[g] - grand,
    error = chosen - centers[g];
  const values = groups.map((z, i) => (resid ? z.map((x) => x - centers[i]) : z));
  const min = Math.min(...values.flat()),
    max = Math.max(...values.flat()),
    d = Math.max(0.1, (max - min) * 0.18);
  const a = axes(0.5, k + 0.5, min - d, max + d, 284, 562, 60, 33, 22);
  const pos = (i: number, o: number) => a.X(i + 1 + 0.58 * (o / (groups[i].length - 1 || 1) - 0.5));
  const names = n === 11 ? ["第 1 组", "第 2 组"] : n === 9 ? seq(5).map((i) => "父系 " + (i + 1)) : letters;
  const df = [t.dfA, t.dfE],
    count = (k * (k - 1)) / 2;
  const two = n === 11 ? compare(groups[0], groups[1], "合并方差") : null;
  const reset = () => {
    G(1);
    W(1);
    K(data.length);
    pick(0);
    choose(0);
    reduce(2);
    show(false);
  };
  const selected = (i: number, l: number) => {
    pick(i);
    choose(l);
  };
  const units = n === 9 ? "体重（原单位）" : n === 11 ? "睡眠延长量（小时）" : "结合率（%）";
  const source =
    n === 9 ? "calvesWeight 的五个父系。" : n === 11 ? "课件例 8.8 的成组模型。" : "表 9.2 的五组结合率。";
  const changed = gap !== 1 || within !== 1 || k !== data.length || n === 10;
  const explanation =
    n === 1
      ? `共 ${count} 对。仅在各次检验独立、全部零假设成立的演示条件下，每次取 0.05 时，至少一次误拒的概率为 ${pct(1 - 0.95 ** count, 2)}。实际两两比较共享数据，不宜直接套用。`
      : n === 2
        ? `所选观测 ${fmt(chosen)} = 总均值 ${fmt(grand)} + 处理效应估计 (${fmt(effect)}) + 残差 (${fmt(error)})。`
        : n === 3
          ? `总平方和 ${fmt(t.ssT)} = 处理平方和 ${fmt(t.ssA)} + 误差平方和 ${fmt(t.ssE)}。各组偏离自身均值的残差和为零。`
          : n === 4
            ? "固定效应模型中，所有总体均值相等时两个均方的期望都是误差方差。把组间差距设为零会让本次样本均方为零，这与反复抽样的期望不同。"
            : n === 9
              ? changed
                ? "修改后为演示数据，原题的诊断检验结果只适用于初始数据。"
                : "独立性要看取样设计。切换到残差图检查可疑点和散布，不能单凭图形断言正态或方差相等。"
              : n === 10
                ? `按每组样本数加权后总均值为 ${fmt(grand)}。不加权平均五个组均值为 ${fmt(mean(centers))}，两者可能不同。`
                : n === 11
                  ? `成组等方差模型下 t = ${fmt(two?.t, 5)}，平方为 ${fmt((two?.t ?? 0) ** 2, 5)}。这里只核对模型恒等式，若按原受试者编号配对，应改为配对分析。`
                  : t.p! < 0.05
                    ? "按当前模型，在 5% 水平拒绝各总体均值相等。总体 F 检验没有指明具体哪两组不同。"
                    : "当前没有足够证据拒绝总体均值相等，仍要考虑效应大小和精度。";
  return (
    <Panel
      title={titles[n]}
      caption={
        source +
        (changed ? "当前使用变换后的示例。" : "当前为原始记录。") +
        " 点击一个观测，查看它与两条均值线的关系。"
      }
      reset={reset}
      chart={
        <>
          <Legend
            items={
              resid
                ? [
                    ["各组残差", teal],
                    ["所选观测", coral],
                  ]
                : [
                    ["组均值", teal],
                    ["总均值", gray],
                    ["所选观测", coral],
                  ]
            }
          />
          <Plot
            axis={a}
            title="组内散布和组间差异"
            xt={seq(k).map((i) => i + 1)}
            xText={(i) => names[i - 1]}
            yLabel={resid ? "残差" : units}
            xLabel="组别"
          >
            <line
              x1={a.left}
              x2={a.right}
              y1={a.Y(resid ? 0 : grand)}
              y2={a.Y(resid ? 0 : grand)}
              stroke={gray}
              strokeDasharray="6 4"
              strokeWidth={1.8}
            />
            {values.map((z, i) => (
              <g key={i}>
                {!resid && (
                  <line
                    x1={a.X(i + 0.64)}
                    x2={a.X(i + 1.36)}
                    y1={a.Y(centers[i])}
                    y2={a.Y(centers[i])}
                    stroke={teal}
                    strokeWidth={3.5}
                    strokeLinecap="round"
                  />
                )}
                {z.map((v, l) => (
                  <g key={l} onClick={() => selected(i, l)} style={{ cursor: "pointer" }}>
                    {g === i && l === j && (
                      <line
                        x1={pos(i, l)}
                        x2={pos(i, l)}
                        y1={a.Y(v)}
                        y2={a.Y(resid ? 0 : centers[i])}
                        stroke={coral}
                        strokeWidth={2.4}
                      />
                    )}
                    <circle
                      r={g === i && l === j ? 7 : 5.5}
                      cx={pos(i, l)}
                      cy={a.Y(v)}
                      fill={g === i && l === j ? coral : "#549a88"}
                      stroke="white"
                      strokeWidth="1.3"
                    />
                    <circle r="10" cx={pos(i, l)} cy={a.Y(v)} fill="transparent">
                      <title>{fmt(v)}</title>
                    </circle>
                  </g>
                ))}
              </g>
            ))}
          </Plot>
          <Meters
            items={
              n === 1
                ? [
                    ["组数", k],
                    ["两两比较", count + " 次"],
                    ["自由度", df.join("，")],
                  ]
                : n === 2
                  ? [
                      ["观测值", fmt(chosen), coral],
                      ["组均值", fmt(centers[g]), teal],
                      ["总均值", fmt(grand)],
                      ["残差", fmt(error)],
                    ]
                  : [
                      ["处理均方", fmt(t.msA)],
                      ["误差均方", fmt(t.msE)],
                      ["F 值", fmt(t.f, 4), teal],
                      ["右尾 P", fmt(t.p, 6), plum],
                    ]
            }
          />
          <div className="split">
            <i style={{ width: (100 * t.ssA) / t.ssT + "%" }} />
          </div>
          <Legend
            items={[
              ["组间 " + pct(t.ssA / t.ssT, 2), teal],
              ["组内 " + pct(t.ssE / t.ssT, 2), plum],
            ]}
          />
        </>
      }
      controls={
        <>
          {n === 1 && (
            <Range
              label="保留的组数"
              min={2}
              max={5}
              value={k}
              set={(v) => {
                K(v);
                selected(0, 0);
              }}
            />
          )}
          {n === 9 && (
            <Seg
              label="观察量"
              names={["原始值", "残差"]}
              values={[0, 1]}
              value={Number(resid)}
              set={(v) => show(!!v)}
            />
          )}
          {n === 10 && (
            <Range
              label="E 组前几条"
              min={1}
              max={5}
              value={take}
              set={(v) => {
                reduce(v);
                selected(4, 0);
              }}
            />
          )}
          <Range label="组间差距 ×" min={0} max={2} step={0.05} value={gap} set={G} />
          <Range label="组内散布 ×" min={0.1} max={3} step={0.1} value={within} set={W} />
          <Select
            label="选中的观测"
            values={groups.flatMap((z, i) => z.map((_, j) => i * 100 + j))}
            names={groups.flatMap((z, i) => z.map((v, j) => names[i] + " · " + (j + 1) + "　" + fmt(v, 2)))}
            value={g * 100 + j}
            set={(v) => selected(Math.floor(v / 100), v % 100)}
          />
          <Meters
            items={[
              ["组均值", fmt(centers[g])],
              ["观测数", groups[g].length],
              ["总均值", fmt(grand)],
            ]}
          />
        </>
      }
      footer={
        <>
          <Insight>{explanation}</Insight>
          <Calc summary="展开方差分析表" open={n === 3 || n === 5}>
            <GridTable
              head={["来源", "平方和 SS", "自由度", "均方 MS", "F", "P"]}
              rows={[
                ["处理", fmt(t.ssA, 5), t.dfA, fmt(t.msA, 5), fmt(t.f, 5), fmt(t.p, 6)],
                ["误差", fmt(t.ssE, 5), t.dfE, fmt(t.msE, 5), "—", "—"],
                ["总计", fmt(t.ssT, 5), t.n - 1, "—", "—", "—"],
              ]}
            />
            <MathLine
              value={`F=\\frac{SS_t/(k-1)}{SS_e/(N-k)}=\\frac{${fmt(t.ssA, 4)}/${t.dfA}}{${fmt(t.ssE, 4)}/${t.dfE}}\\approx ${fmt(t.f, 5)}`}
            />
            <p>组间变换只调整各组均值相对总均值的距离。组内变换同倍缩放各组残差，保留原来的组均值。</p>
            <p>
              当总体误差独立、正态且方差相等时，在零假设下用 F({t.dfA}, {t.dfE}) 作参照。
            </p>
          </Calc>
        </>
      }
    />
  );
}

export function AnovaPower() {
  const [n, N] = useState(6),
    [effect, D] = useState(0.5),
    [alpha, A] = useState(0.05);
  const at = (count: number, delta = effect) =>
    gridData["power/" + alpha + "/" + count][Math.round(delta * 20)];
  const a = axes(2, 20, 0, 1.03, 295, 530, 54, 31);
  const data = seq(19).map((i) => [i + 2, at(i + 2)]);
  const target = data.find(([, p]) => p >= 0.8);
  return (
    <Panel
      title="增加重复，能否检出组间差异"
      caption="三组固定效应，独立正态误差，组内标准差为 1。各组总体均值为 10−Δ、10、10+Δ。"
      reset={() => {
        N(6);
        D(0.5);
        A(0.05);
      }}
      chart={
        <>
          <Plot axis={a} title="平衡单因素方差分析功效曲线" yLabel="功效" xLabel="每组重复数 n">
            <line x1={a.left} x2={a.right} y1={a.Y(0.8)} y2={a.Y(0.8)} stroke={plum} strokeDasharray="5 4" />
            <polyline
              points={data.map(([x, y]) => a.X(x) + "," + a.Y(y)).join(" ")}
              fill="none"
              stroke={teal}
              strokeWidth={2.8}
            />
            {data.map(([x, y]) => (
              <circle
                key={x}
                cx={a.X(x)}
                cy={a.Y(y)}
                r={x === n ? 8 : 4}
                fill={x === n ? plum : teal}
                stroke="white"
                onClick={() => N(x)}
              />
            ))}
          </Plot>
          <Meters
            items={[
              ["总观测数", 3 * n],
              [effect ? "功效" : "误拒概率", pct(at(n), 2), teal],
              ["达到 80% 所需 n", target ? target[0] : "范围内未达"],
            ]}
          />
        </>
      }
      controls={
        <>
          <Range label="每组重复数" value={n} min={2} max={20} set={N} />
          <Range label="相邻均值差 Δ" value={effect} min={0} max={2} step={0.05} set={D} />
          <Seg label="显著性水平 α" showLabel values={alphas} value={alpha} names={alphaNames} set={A} />
        </>
      }
      footer={
        <Insight>
          {effect ? "较大的效应和更多独立重复会提高检出能力。" : "Δ 为零时，三个总体均值相等，拒绝概率就是 α。"}{" "}
          图中的概率由基础 R 的 power.anova.test 计算并离线保存。
        </Insight>
      }
    />
  );
}

const multiData = oneWay(binding),
  ordered = [2, 0, 3, 1, 4];
const kinds = ["LSD", "Bonferroni", "Tukey", "SNK", "Duncan"];
const grouping = [
  ["a", "b", "b", "c", "d"],
  ["a", "ab", "b", "c", "c"],
  ["a", "ab", "b", "c", "c"],
  ["a", "b", "b", "c", "d"],
  ["a", "b", "b", "c", "d"],
];
export function Multiple({ ranges }: { ranges: boolean }) {
  const [rule, change] = useState(ranges ? 2 : 0),
    [l, L] = useState(3),
    [r, R] = useState(4);
  const s = multiData,
    x = ordered.map((i) => s.centers[i]),
    diff = Math.abs(x[l] - x[r]);
  const width = Math.abs(l - r) + 1;
  const crit = (m: number, count: number) =>
    m < 2
      ? tQuantile(1 - 0.05 / (m === 0 ? 2 : 20), 20) * Math.sqrt((2 * s.msE) / 5)
      : gridData[(m === 4 ? "duncan/" : "q/") + "0.05"][m === 2 ? 3 : count - 2] * Math.sqrt(s.msE / 5);
  const bound = crit(rule, width);
  const a = axes(74, 84, 0, 6, 260, 535, 53, 23, 32);
  const labels = ordered.map((i) => letters[i]);
  const right = (v: number) => {
    if (v === l) L(r);
    R(v);
  };
  const left = (v: number) => {
    if (v === r) R(l);
    L(v);
  };
  return (
    <Panel
      title={ranges ? "为什么同一对均值有时共用字母" : "比较五个均值时怎样限制误报"}
      caption="表 9.2 的原始数据。按均值从高到低排列。点选两个组，切换比较方法。显著性水平固定为 0.05。"
      reset={() => {
        change(ranges ? 2 : 0);
        L(3);
        R(4);
      }}
      chart={
        <>
          <Plot
            axis={a}
            title="按均值排序的五组及多重比较字母"
            yt={[1, 2, 3, 4, 5]}
            yText={(i) => labels[5 - i]}
            xLabel="平均结合率（%）"
          >
            {x.map((v, i) => (
              <g
                key={i}
                onClick={() => {
                  if (i !== r) {
                    L(r);
                    R(i);
                  }
                }}
                style={{ cursor: "pointer" }}
              >
                <line
                  x1={a.left}
                  x2={a.X(v)}
                  y1={a.Y(5 - i)}
                  y2={a.Y(5 - i)}
                  stroke={i === l || i === r ? teal : "#c7d9d4"}
                  strokeWidth={2.5}
                />
                <circle
                  cx={a.X(v)}
                  cy={a.Y(5 - i)}
                  r={i === l || i === r ? 8 : 6}
                  fill={i === l || i === r ? teal : "#a2beb4"}
                />
                <text x={a.X(v) - 12} y={a.Y(5 - i) - 8} textAnchor="end">
                  {fmt(v, 2)}
                </text>
                <text x={a.X(v) + 17} y={a.Y(5 - i) + 5} style={{ fill: plum, fontSize: 17, fontWeight: 630 }}>
                  {grouping[rule][i]}
                </text>
                <rect x={a.left} width={a.w} y={a.Y(5 - i) - 16} height={32} fill="transparent" />
              </g>
            ))}
          </Plot>
          <Meters
            items={[
              ["绝对差", fmt(diff, 4), teal],
              ["比较门槛", fmt(bound, 5), plum],
              ["本组结果", diff > bound ? "差异显著" : "未达显著"],
            ]}
          />
        </>
      }
      controls={
        <>
          <Select label="比较方法" values={seq(5)} value={rule} names={kinds} set={change} />
          <Select label="组一" values={seq(5)} names={labels} value={l} set={left} />
          <Select label="组二" values={seq(5)} names={labels} value={r} set={right} />
          <Meters
            items={[
              ["含两端的跨度", width],
              ["误差均方", fmt(s.msE, 4)],
            ]}
          />
        </>
      }
      footer={
        <>
          <Insight>
            {labels[l]} 与 {labels[r]}{" "}
            {diff > bound ? "不共用字母。" : "共用字母，说明这个方法未检出两组差异。"}
            {rule === 0
              ? "普通 LSD 对每个组对采用同一单次水平。"
              : rule === 1
                ? "共有 10 个组对，Bonferroni 把单次水平改为 0.005。"
                : rule === 2
                  ? "Tukey 对所有组对统一按 5 个均值的学生化极差取门槛。"
                  : "图中门槛取决于当前跨度。字母按本例完整的逐步比较结果标注。"}
            E 组按原数据重算为 75.32%。
          </Insight>
          <Calc summary="对照本例的五种分组">
            <GridTable
              head={["组别", "均值", ...kinds]}
              rows={x.map((v, i) => [labels[i], fmt(v, 2), ...grouping.map((g) => g[i])])}
            />
            <MathLine
              value={rule < 2 ? "D=t_{\\alpha'/2,20}\\sqrt{2MS_e/5}" : "D=q_{\\alpha',r,20}\\sqrt{MS_e/5}"}
            />
            <p>
              表中各列独立阅读。共用字母不等于总体均值已被证明相等。SNK 与 Duncan
              要按从大到小的跨度规则逐步比较。
            </p>
          </Calc>
        </>
      }
    />
  );
}
export function TwoWay() {
  const [gap, change] = useState(1),
    [interaction, I] = useState(1.5),
    [n, N] = useState(4),
    [model, set] = useState("均固定");
  const means = seq(2).map((i) => [-1, 0, 1].map((j) => 10 + j + (i ? 1 : -1) * (gap + j * interaction)));
  const cols = seq(3).map((j) => mean(means.map((r) => r[j]))),
    rows = means.map((r) => mean(r)),
    grand = mean(rows);
  const ssA = 3 * n * sum(rows.map((m) => square(m - grand))),
    ssB = 2 * n * sum(cols.map((m) => square(m - grand)));
  const ssAB = n * sum(means.flatMap((row, i) => row.map((m, j) => square(m - rows[i] - cols[j] + grand))));
  const msE = 2,
    msI = ssAB / 2,
    dfe = 6 * (n - 1);
  const denominator = [model === "均固定" ? msE : msI, model === "均随机" ? msI : msE, msE];
  const sources = ["A", "B", "A × B"],
    ms = [ssA, ssB / 2, msI],
    df = [1, 2, 2];
  const a = axes(0.65, 3.35, 0, 20, 268, 532, 50, 28);
  return (
    <Panel
      title="两条线为什么不再平行"
      caption="两因素平衡交叉设计。A 有 2 个水平，B 有 3 个水平。调节效应，观察各格均值和检验分母。"
      reset={() => {
        change(1);
        I(1.5);
        N(4);
        set("均固定");
      }}
      chart={
        <>
          <Legend
            items={[
              ["A₁", teal],
              ["A₂", plum],
            ]}
          />
          <Plot axis={a} title="两水平在不同条件下的均值" xt={[1, 2, 3]} xText={(i) => "B" + i} yLabel="格均值">
            {means.map((row, i) => (
              <g key={i}>
                <polyline
                  points={row.map((v, j) => a.X(j + 1) + "," + a.Y(v)).join(" ")}
                  stroke={hues[i]}
                  strokeWidth="3"
                  fill="none"
                />
                {row.map((v, j) => (
                  <circle key={j} cx={a.X(j + 1)} cy={a.Y(v)} r={7} fill={hues[i]} stroke="white" />
                ))}
              </g>
            ))}
          </Plot>
          <GridTable
            head={["来源", "自由度", "均方", "分母", "F"]}
            rows={sources
              .map((label, i) => [
                label,
                df[i],
                fmt(ms[i]),
                (i === 0 && model !== "均固定") || (i === 1 && model === "均随机") ? "MSₐᵦ" : "MSₑ",
                denominator[i] > 0 ? fmt(ms[i] / denominator[i]) : "无定义",
              ])
              .concat([["误差", dfe, fmt(msE), "—", "—"]])}
          />
        </>
      }
      controls={
        <>
          <Range label="A 的主效应幅度" value={gap} min={0} max={3} step={0.25} set={change} />
          <Range label="互作幅度" value={interaction} min={-4} max={4} step={0.25} set={I} />
          <Range label="每格重复数" min={2} max={10} value={n} set={N} />
          <Select values={["均固定", "均随机", "A 固定 B 随机"]} value={model} label="效应模型" set={set} />
          <button className="secondary" onClick={() => I(0)}>
            消除互作
          </button>
        </>
      }
      footer={
        <Insight>
          三个 B 水平下，A₂ 减 A₁ 分别为 {cols.map((_, j) => fmt(means[1][j] - means[0][j])).join("、")}。
          {interaction === 0 ? "差相同，线平行，互作均方为零。" : "差随 B 改变，出现互作。"}示例固定误差均方为
          2，分母按表 9.10 的模型约定选取。
        </Insight>
      }
    />
  );
}
