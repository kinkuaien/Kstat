import { useState } from "react";
import { ArrowLeftRight, Shuffle } from "lucide-react";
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
  Select,
  amber,
  gray,
  plum,
  teal,
  useDrag,
  type Pair,
} from "./ui.tsx";
import {
  seq,
  fmt,
  mean,
  sum,
  clamp,
  square,
  oneWay,
  regression,
  kendall,
  ranks,
  fisherInterval,
  quadratic,
} from "./stats.ts";
import { grass, quartets } from "./data.ts";
import { normalDraw, randomStream } from "./simulation.ts";

const regTitles = [
  "",
  "",
  "交换横纵轴会改变什么",
  "同一条线上的拟合值和残差",
  "怎样让残差平方和最小",
  "用两种检验核对同一条斜率",
  "同一个 x，为什么有两种区间",
  "拟合直线解释了多少变异",
  "例 10.1 · 氮含量与干重",
];
const corTitles = [
  "",
  "",
  "离均差的乘积为什么有正有负",
  "把相关系数换成 t 统计量",
  "Fisher 变换与相关系数区间",
  "把两列观测换成秩",
  "任选两点，判断次序是否相同",
  "相关很强，能说明因果吗",
  "把两个方向的斜率相乘",
];
const lineText = (a: number, b: number) => `${fmt(a, 4)} ${b < 0 ? "−" : "+"} ${fmt(Math.abs(b), 4)}x`;
export function Scatter({ id, n }: { id: string; n: number }) {
  const corr = id.startsWith("C11"),
    manual = !corr && n === 4,
    band = !corr && n === 6,
    quadrants = corr && n === 2;
  const Spear = corr && n === 5,
    Kend = corr && n === 6,
    CI = corr && n === 4,
    slopes = corr && n === 8;
  const inspect = (!corr && n === 5) || (corr && n === 3);
  const [x, xx] = useState(grass.x),
    [y, yy] = useState(grass.y),
    [i, pick] = useState(4),
    [j, pair] = useState(1);
  const [rev, swap] = useState(false),
    [showResiduals, show] = useState(!corr && [3, 4, 7, 8].includes(n));
  const [rank, convert] = useState(Spear),
    [myLine, tryLine] = useState(manual),
    [a0, A] = useState(1),
    [b0, B] = useState(1.1);
  const [target, T] = useState(4),
    [individual, I] = useState(0),
    [level, L] = useState(0.95);
  const one = rev ? y : x,
    two = rev ? x : y,
    rx = ranks(one),
    ry = ranks(two);
  const X = rank ? rx : one,
    Y = rank ? ry : two;
  const m = regression(X, Y),
    opposite = regression(Y, X),
    original = regression(one, two);
  const rho = regression(rx, ry)?.r,
    kt = kendall(one, two);
  const value = m?.r,
    range = value != null ? fisherInterval(value, X.length, level) : null;
  const a = axes(0, rank ? 8 : rev ? 15 : 10, 0, rank ? 8 : rev ? 10 : 15, 337, 565, 48, 33, 22);
  const edit = (index: number, h: number, v: number) => {
    if (rank) return;
    const h0 = clamp(Math.round(h * 10) / 10, 0, a.x2),
      v0 = clamp(Math.round(v * 10) / 10, 0, a.y2);
    xx((prev) => prev.map((z, o) => (o === index ? (rev ? v0 : h0) : z)));
    yy((prev) => prev.map((z, o) => (o === index ? (rev ? h0 : v0) : z)));
    pick(index);
  };
  const dragging = useDrag((k, h, v) => edit(k, a.x(h), a.y(v)));
  const coeff = myLine ? b0 : (m?.b ?? 0),
    base = myLine ? a0 : (m?.a ?? 0),
    drawing = !!m || myLine;
  const fn = (v: number) => base + coeff * v;
  const residuals = X.map((v, k) => Y[k] - fn(v)),
    ss = sum(residuals.map(square));
  const obs = m?.predict(target, level, !!individual);
  const points = seq(81).map((k) => a.x1 + ((a.x2 - a.x1) * k) / 80);
  const violin =
    band && m
      ? points.map((v) => {
          const p = m.predict(v, level, !!individual);
          return [a.X(v), a.Y(p.low), a.Y(p.high)];
        })
      : [];
  const dx = X[i] - mean(X),
    dy = Y[i] - mean(Y);
  const product = (X[i] - X[j]) * (Y[i] - Y[j]);
  const changed = grass.x.some((v, k) => v !== x[k] || grass.y[k] !== y[k]);
  const reset = () => {
    xx(grass.x);
    yy(grass.y);
    pick(4);
    pair(1);
    swap(false);
    show(!corr && [3, 4, 7, 8].includes(n));
    convert(Spear);
    tryLine(manual);
    A(1);
    B(1.1);
    T(4);
    I(0);
    L(0.95);
  };
  const colors: [string, string][] = [
    [myLine ? "候选直线" : "最小二乘线", teal],
    [Kend ? "比较点对" : "选中观测", amber],
  ];
  if (showResiduals) colors.push(["残差", plum]);
  const meters: Pair[] = manual
    ? [
        ["当前残差平方和", fmt(ss, 4), plum],
        ["最小值", fmt(m?.sse, 4), teal],
        ["当前斜率", fmt(coeff)],
      ]
    : band
      ? [
          ["拟合值", fmt(obs?.mid)],
          ["下界", fmt(obs?.low), teal],
          ["上界", fmt(obs?.high), teal],
        ]
      : CI
        ? [
            ["相关系数 r", fmt(value, 5)],
            ["Fisher z", fmt(range?.z, 5)],
            ["区间下界", fmt(range?.low, 5), teal],
            ["区间上界", fmt(range?.high, 5), teal],
          ]
        : Spear
          ? [
              ["Pearson r", fmt(original?.r, 5)],
              ["Spearman rₛ", fmt(rho, 5), teal],
              ["Kendall τᵦ", fmt(kt.tau, 5)],
            ]
          : Kend
            ? [
                ["同序", kt.c],
                ["逆序", kt.d],
                ["并列对", kt.tx + kt.ty + kt.both],
                ["Kendall τᵦ", fmt(kt.tau, 5), teal],
              ]
            : quadrants
              ? [
                  ["当点乘积", fmt(dx * dy), amber],
                  ["样本协方差", fmt(m?.cov, 4)],
                  ["Pearson r", fmt(value, 5), teal],
                ]
              : slopes
                ? [
                    ["y 对 x", fmt(m?.b, 5)],
                    ["x 对 y", fmt(opposite?.b, 5)],
                    ["斜率相乘", m && opposite ? fmt(m.b * opposite.b, 5) : "—", teal],
                    ["r²", fmt(m?.r2, 5)],
                  ]
                : inspect
                  ? [
                      [corr ? "r" : "斜率", fmt(corr ? value : m?.b, 5)],
                      ["t", fmt(m?.t, 5)],
                      ["F", fmt(m?.t != null ? m.t * m.t : null, 5)],
                      ["双侧 t 检验 P", fmt(m?.p, 6), plum],
                    ]
                  : !corr && n === 8
                    ? [
                        ["实测 g/m²", fmt(100 * Y[i], 2)],
                        ["拟合 g/m²", m ? fmt(100 * m.fitted[i], 2) : "—", teal],
                        ["残差 g/m²", m ? fmt(100 * m.resid[i], 2) : "—", plum],
                      ]
                    : !corr && n === 7
                      ? [
                          ["总平方和", fmt(m?.yy)],
                          ["回归平方和", m ? fmt(m.yy - m.sse) : "—", teal],
                          ["残差平方和", fmt(m?.sse), plum],
                          ["R²", fmt(m?.r2, 4)],
                        ]
                      : [
                          ["斜率 b", fmt(m?.b, 4), teal],
                          ["Pearson r", fmt(value, 4), plum],
                          ["R²", fmt(m?.r2, 4)],
                          ["残差平方和", fmt(m?.sse, 3)],
                        ];
  let note = quadrants
    ? "点在两个均值的同一侧时，离均差乘积为正。分处两侧时乘积为负。把所有乘积加起来再除以 n−1，得到样本协方差。"
    : Spear
      ? "遇到相同值时取平均秩。Spearman 相关就是两列秩的 Pearson 相关。切回原值可直接拖动点，比较两个系数的反应。"
      : Kend
        ? `所选两点${i === j ? "相同，请选择另一点" : product > 0 ? "同序，贡献 +1" : product < 0 ? "逆序，贡献 −1" : "至少一列并列"}。并列时采用 τᵦ 修正分母。`
        : band
          ? "平均响应区间反映对条件均值的估计误差。预测单个新值还要考虑个体波动，所以更宽。" +
            (target < Math.min(...X) || target > Math.max(...X) ? "当前 x 在已有观测范围外，属于外推。" : "")
          : manual
            ? "改变截距和斜率，观察紫色残差线段。最小二乘法比较垂直残差的平方和。"
            : CI
              ? "近似区间在 Fisher z 尺度上对称，反变换后一般不再对称。需要独立的二元正态样本，且 |r| < 1。"
              : slopes
                ? "两个方向的斜率乘积等于 r²。相关系数的正负还要按斜率方向决定。"
                : inspect
                  ? "带截距的一元线性回归中，检验斜率为零的双侧 t 与总体回归 F 满足 F = t²。总体相关推断另需独立二元正态样本等前提。"
                  : corr && n === 7
                    ? "图形只显示两列数共同变化。混杂因素、共同时间趋势和数据来源都要核对。没有合适的设计，不能靠高相关证明因果。"
                    : n === 8
                      ? "图中干重的单位为每平方米 100 克。把选中点的观测和拟合值都乘以 100，读出每平方米的克数。正残差表示点在直线上方。"
                      : n === 2
                        ? "交换两轴后 r 不变，但回归的预测目标改变。两个方向的斜率通常不互为倒数。"
                        : n === 7
                          ? "含截距的最小二乘直线满足 R² = 1 − 残差平方和 / 总平方和。高 R² 也不能保证模型合适。"
                          : "当前拟合使用七对观测。斜率描述横轴每增加一个单位，纵轴的拟合平均值改变多少。拖动某个点可以观察它的影响。";
  if (!m || m.r === null) note = "至少一列没有变异，相关系数无定义。自变量全部相同时，斜率也不能唯一估计。";
  const xlabel = rank ? "第一列的秩" : rev ? "干重 DW（100 g/m²）" : "氮含量 N（g/kg）",
    ylabel = rank ? "第二列的秩" : rev ? "氮含量 N（g/kg）" : "干重 DW（100 g/m²）";
  return (
    <Panel
      title={(corr ? corTitles : regTitles)[n]}
      caption={
        (changed ? "当前为修改后的数据。" : "牧草的 7 对数据。") +
        (rank ? "切换到原值后可拖动散点。" : "拖动散点或调节坐标。") +
        (band ? " 阴影以选定的置信水平计算。" : "")
      }
      reset={reset}
      chart={
        <>
          <Legend items={colors} />
          <Plot
            axis={a}
            xLabel={xlabel}
            yLabel={ylabel}
            title="可移动的散点、回归线与残差"
            overlay={X.map((v, k) => (
              <g key={k} {...(!rank ? dragging.bind(k) : {})} onClick={() => pick(k)}>
                <circle
                  cx={a.X(v)}
                  cy={a.Y(Y[k])}
                  r={i === k || (Kend && j === k) ? 8 : 6.5}
                  fill={i === k || (Kend && j === k) ? amber : teal}
                  stroke="#fff"
                  strokeWidth={2}
                />
                <circle cx={a.X(v)} cy={a.Y(Y[k])} r={17} fill="transparent">
                  <title>
                    {k + 1} · ({v}, {Y[k]})
                  </title>
                </circle>
              </g>
            ))}
          >
            {quadrants && (
              <>
                <rect
                  x={a.X(mean(X))}
                  y={a.top}
                  width={a.right - a.X(mean(X))}
                  height={a.Y(mean(Y)) - a.top}
                  fill={teal}
                  opacity=".09"
                />
                <rect
                  x={a.left}
                  y={a.Y(mean(Y))}
                  width={a.X(mean(X)) - a.left}
                  height={a.base - a.Y(mean(Y))}
                  fill={teal}
                  opacity=".09"
                />
                <Line a={a} x={mean(X)} color={gray} dash />
                <line
                  x1={a.left}
                  x2={a.right}
                  y1={a.Y(mean(Y))}
                  y2={a.Y(mean(Y))}
                  stroke={gray}
                  strokeDasharray="5 4"
                />
              </>
            )}
            {band && m && (
              <>
                <polygon
                  points={[
                    ...violin.map((v) => v[0] + "," + v[1]),
                    ...violin
                      .slice()
                      .reverse()
                      .map((v) => v[0] + "," + v[2]),
                  ].join(" ")}
                  fill={plum}
                  opacity=".18"
                />
                <Line a={a} x={target} color={plum} dash />
              </>
            )}
            {drawing &&
              showResiduals &&
              X.map((v, k) => (
                <line
                  key={k}
                  x1={a.X(v)}
                  x2={a.X(v)}
                  y1={a.Y(Y[k])}
                  y2={a.Y(fn(v))}
                  stroke={plum}
                  strokeDasharray="5 3"
                  strokeWidth={2}
                />
              ))}
            {drawing && <path d={curve(a, fn, 0, a.x2, 2)} stroke={teal} fill="none" strokeWidth={2.5} />}
            {Kend && (
              <line
                x1={a.X(X[i])}
                x2={a.X(X[j])}
                y1={a.Y(Y[i])}
                y2={a.Y(Y[j])}
                stroke={amber}
                strokeWidth={2.6}
              />
            )}
          </Plot>
          {drawing && (
            <p className="fnline">
              {myLine ? "候选" : "拟合"}　ŷ = {lineText(base, coeff)}
            </p>
          )}
          <Meters items={meters} />
        </>
      }
      controls={
        <>
          {(Spear || Kend) && (
            <Seg
              values={[0, 1]}
              value={Number(rank)}
              names={["原值", "秩次"]}
              set={(v) => convert(!!v)}
              label="坐标尺度"
            />
          )}
          {band && (
            <>
              <Seg values={[0, 1]} value={individual} names={["平均响应", "新观测"]} set={I} label="区间对象" />
              <Range label="指定 x" min={0} max={10} value={target} set={T} step={0.1} />
            </>
          )}
          {(band || CI) && (
            <Seg
              values={[0.9, 0.95, 0.99]}
              value={level}
              names={["90%", "95%", "99%"]}
              set={L}
              label="置信水平"
              showLabel
            />
          )}
          {manual && (
            <>
              <Range
                label="候选截距 a"
                value={myLine ? a0 : base}
                min={-4}
                max={8}
                step={0.05}
                set={(v) => {
                  tryLine(true);
                  A(v);
                  B(coeff);
                }}
              />
              <Range
                label="候选斜率 b"
                min={-2}
                max={4}
                step={0.05}
                value={coeff}
                set={(v) => {
                  tryLine(true);
                  B(v);
                  A(base);
                }}
              />
              <button className="primary" onClick={() => tryLine(!myLine)}>
                {myLine ? "贴合最小二乘线" : "恢复我的直线"}
              </button>
            </>
          )}
          <Select
            label={Kend ? "第一个点" : "观测编号"}
            values={seq(X.length)}
            names={X.map((v, k) => "#" + (k + 1) + "　(" + v + ", " + Y[k] + ")")}
            value={i}
            set={pick}
          />
          {Kend && (
            <Select
              label="第二个点"
              values={seq(X.length)}
              names={X.map((v, k) => "#" + (k + 1) + "　(" + v + ", " + Y[k] + ")")}
              value={j}
              set={pair}
            />
          )}
          {!rank && (
            <>
              <Range
                label="横坐标 x"
                min={0}
                max={a.x2}
                step={0.1}
                set={(v) => edit(i, v, Y[i])}
                value={X[i]}
              />
              <Range
                label="纵坐标 y"
                min={0}
                max={a.y2}
                step={0.1}
                set={(v) => edit(i, X[i], v)}
                value={Y[i]}
              />
            </>
          )}
          {!corr && !band && (
            <label className="check">
              <input type="checkbox" checked={showResiduals} onChange={() => show(!showResiduals)} />
              显示垂直残差
            </label>
          )}
          {(slopes || n === 2) && (
            <button className="secondary" onClick={() => swap((v) => !v)}>
              <ArrowLeftRight size={16} />
              交换横纵轴
            </button>
          )}
        </>
      }
      footer={
        <>
          <Insight>{note}</Insight>
          <Calc summary="查看数据、秩与拟合计算">
            <GridTable
              head={["编号", "x", "y", "x 的秩", "y 的秩", "拟合值", "残差"]}
              active={i}
              select={pick}
              rows={one.map((v, k) => [
                k + 1,
                v,
                two[k],
                rx[k],
                ry[k],
                fmt(original?.fitted[k]),
                fmt(original?.resid[k]),
              ])}
            />
            <p>
              按原值计算，x̄ = {fmt(mean(one))}，ȳ = {fmt(mean(two))}，乘积和 = {fmt(original?.xy)}， x
              离均差平方和 = {fmt(original?.xx)}，y 离均差平方和 = {fmt(original?.yy)}。
            </p>
            <MathLine
              value={String.raw`b=\frac{L_{xy}}{L_{xx}},\quad a=\bar y-b\bar x,\quad r=\frac{L_{xy}}{\sqrt{L_{xx}L_{yy}}}`}
            />
            {CI && range && <p>z 的标准误为 {fmt(range.se)}。在 z 尺度求两端，再用 tanh 反变换。</p>}
            {inspect && <p>残差自由度为 5，斜率标准误为 {fmt(m?.seb, 5)}。斜率除以标准误可得 t 统计量。</p>}
          </Calc>
        </>
      }
    />
  );
}

export function Galton() {
  const [height, H] = useState(71),
    [slope, B] = useState(2 / 3);
  const expected = (x: number) => 68 + slope * (x - 68),
    y = expected(height);
  const a = axes(61, 75, 61, 75, 345, 500, 40, 30, 25);
  return (
    <Panel
      title="离中心还有多远"
      caption="按图 10.1 的比例作近似读图。移动父母平均身高，找出该组子代中位数。"
      reset={() => {
        H(71);
        B(2 / 3);
      }}
      chart={
        <>
          <Legend
            items={[
              ["偏离保持不变", gray],
              ["子代中位数", teal],
              ["选中组", amber],
            ]}
          />
          <Plot
            title="父母的平均身高与该组子代中位数"
            axis={a}
            xLabel="父母平均身高（英寸）"
            yLabel="子代中位数（英寸）"
          >
            <path d={curve(a, (v) => v)} stroke={gray} strokeDasharray="6 5" fill="none" strokeWidth={2} />
            <path d={curve(a, expected)} stroke={teal} fill="none" strokeWidth={3} />
            <Line a={a} color={gray} x={68} dash />
            <path d={`M${a.left} ${a.Y(68)}H${a.right}`} stroke={gray} strokeDasharray="6 5" />
            <path
              d={`M${a.X(height)} ${a.base}V${a.Y(y)}H${a.left}`}
              fill="none"
              stroke={amber}
              strokeWidth={2}
            />
            <circle cx={a.X(height)} cy={a.Y(y)} r={7} fill={amber} stroke="white" strokeWidth={2} />
          </Plot>
          <Meters
            items={[
              ["父母偏离", fmt(height - 68, 2)],
              ["子代偏离", fmt(y - 68, 2), teal],
              ["子代中位数", fmt(y, 2) + " 英寸", amber],
            ]}
          />
        </>
      }
      controls={
        <>
          <Range min={62} max={74} step={0.5} label="父母平均身高" value={height} unit="英寸" set={H} />
          <Seg
            values={[0, 2 / 3, 1]}
            names={["0", "2/3", "1"]}
            label="偏离保留比例"
            value={slope}
            set={B}
            showLabel
          />
          <p>读图时把两代的共同中心取为 68 英寸。课件中偏离约保留三分之二，另外两档供对照。</p>
        </>
      }
      footer={
        <Insight>
          计算得到 68 + {slope === 2 / 3 ? "⅔" : slope} × ({height} − 68) ≈ {fmt(y, 2)}
          。中位数只描述这一组的中心，具体的子女可能更高或更矮。
        </Insight>
      }
    />
  );
}

export function Cloud() {
  const [rho, R] = useState(0.65),
    [size, N] = useState(80),
    [seed, S] = useState(17),
    [scale, B] = useState(1);
  const rng = randomStream(seed),
    x: number[] = [],
    y: number[] = [];
  for (let i = 0; i < size; i++) {
    const v = normalDraw(rng);
    x.push(v);
    y.push(scale * (rho * v + Math.sqrt(1 - rho * rho) * normalDraw(rng)));
  }
  const m = regression(x, y)!,
    limit = Math.ceil(Math.max(3.5, ...x.map(Math.abs), ...y.map((v) => Math.abs(v) / scale)));
  const a = axes(-limit, limit, -limit * scale, limit * scale, 338, 510, 50, 30, 23);
  return (
    <Panel
      title="把点云从负相关转到正相关"
      caption="从均值均为零的二元正态模型模拟成对读数。固定同一批随机数，观察总体相关改变时点云的方向。"
      reset={() => {
        R(0.65);
        N(80);
        S(17);
        B(1);
      }}
      chart={
        <>
          <Plot title="成对读数的散点图" axis={a} xLabel="X" yLabel="Y">
            <Line a={a} x={0} color={gray} width={1} />
            <line x1={a.left} x2={a.right} y1={a.Y(0)} y2={a.Y(0)} stroke={gray} />
            {x.map((v, k) => (
              <circle
                key={k}
                cx={a.X(v)}
                cy={a.Y(y[k])}
                r={size > 100 ? 3.6 : 5}
                opacity=".72"
                fill={v * y[k] > 0 ? teal : plum}
              />
            ))}
          </Plot>
          <Legend
            items={[
              ["同向偏离总体均值", teal],
              ["反向偏离总体均值", plum],
            ]}
          />
          <Meters
            items={[
              ["总体 ρ", fmt(rho)],
              ["样本 r", fmt(m.r), teal],
              ["总体协方差", fmt(rho * scale)],
              ["样本协方差", fmt(m.cov), plum],
            ]}
          />
        </>
      }
      controls={
        <>
          <Range label="总体相关 ρ" min={-1} max={1} step={0.05} value={rho} set={R} />
          <Range label="样本对数" min={10} max={400} step={10} value={size} set={N} />
          <Seg
            values={[1, 10, 100]}
            value={scale}
            names={["×1", "×10", "×100"]}
            label="改变 Y 的计量单位"
            showLabel
            set={B}
          />
          <button className="secondary" onClick={() => S((s) => s + 101)}>
            <Shuffle size={17} />
            再抽一批
          </button>
        </>
      }
      footer={
        <Insight>
          把 Y 乘以正数，协方差也乘上这个数，相关系数保持不变。固定总体 ρ 再抽一批，可以看到样本 r 的抽样波动。ρ
          = ±1 时点完全落在直线上。
        </Insight>
      }
    />
  );
}

export function Quartet() {
  const [i, I] = useState(0),
    [mask, M] = useState(false),
    [omit, O] = useState(false);
  const labels = ["大致线性", "存在弯曲", "纵向离群", "高杠杆点"];
  const notes = [
    "第一组的点在直线上下分散，仍需核对残差和观测来源。",
    "第二组的中间点在直线上方，两端偏低，说明直线遗漏了弯曲。",
    "第三组的第 3 个点远高于其余点的趋势。比较隐藏这个点前后的斜率。",
    "第四组只有第 8 个点的横坐标与其他点不同。没有这个点就无法唯一确定直线。",
  ];
  const a = axes(3, 20, 2, 14, 174, 252, 29, 9, 15);
  const selected = quartets[i],
    k = i === 3 ? 7 : 2,
    filter = (_: number, j: number) => !(omit && j === k);
  const fit = regression(selected.x.filter(filter), selected.y.filter(filter));
  return (
    <Panel
      title="四组相似的结果，四幅不同的图"
      caption="各组原始统计量四舍五入后几乎相同。选中一组看细节，也可以暂时隐藏散点，只比较拟合直线。"
      reset={() => {
        I(0);
        M(false);
        O(false);
      }}
      chart={
        <>
          <div className="quartets">
            {quartets.map(({ x, y }, j) => {
              const line = j === i ? fit : regression(x, y);
              return (
                <button
                  key={j}
                  onClick={() => {
                    I(j);
                    O(false);
                  }}
                  aria-pressed={i === j}
                >
                  <span aria-hidden="true">
                    <Plot
                      axis={a}
                      title={"Anscombe 第 " + (j + 1) + " 组"}
                      xt={[5, 10, 15, 20]}
                      yt={[4, 8, 12]}
                    >
                      {line && (
                        <path
                          d={curve(a, (z) => line.a + line.b * z)}
                          stroke={plum}
                          strokeWidth={2}
                          fill="none"
                        />
                      )}
                      {!mask &&
                        x.map((v, o) => (
                          <circle
                            key={o}
                            cx={a.X(v)}
                            cy={a.Y(y[o])}
                            r={4}
                            stroke="white"
                            fill={j === i && o === k && i >= 2 ? amber : teal}
                            opacity={j === i && o === k && omit ? 0.12 : 1}
                          />
                        ))}
                    </Plot>
                  </span>
                  <span>
                    第 {j + 1} 组　r = {fmt(line?.r, 3)}
                  </span>
                </button>
              );
            })}
          </div>
          <Meters
            items={[
              ["第 " + (i + 1) + " 组斜率", fmt(fit?.b, 4), teal],
              ["截距", fmt(fit?.a, 4)],
              ["双侧 P", fmt(fit?.p, 5), plum],
            ]}
          />
        </>
      }
      controls={
        <>
          <label className="check">
            <input type="checkbox" checked={mask} onChange={() => M(!mask)} />
            只显示拟合线
          </label>
          {i >= 2 && (
            <button className="secondary" onClick={() => O(!omit)}>
              {omit ? "放回" : "暂时去掉"}第 {k + 1} 个点
            </button>
          )}
          <b>
            第 {i + 1} 组 · {labels[i]}
          </b>
          <p>{notes[i]}</p>
        </>
      }
      footer={
        <Insight>
          每幅图横轴为 x，纵轴为
          y，坐标范围一致。隐藏异常观测可以帮助识别影响，正式分析中先核查记录和形成原因，不能为改变结论随意删点。
        </Insight>
      }
    />
  );
}

export function Curvature() {
  const [amount, A] = useState(1),
    [model, M] = useState(0),
    [resid, R] = useState(false);
  const { x, y } = quartets[1],
    line = regression(x, y)!;
  const data = y.map((v, i) => line.fitted[i] + amount * (v - line.fitted[i]));
  const lin = regression(x, data)!,
    quad = quadratic(x, data)!;
  const fn = model ? quad.evaluate : (v: number) => lin.a + lin.b * v;
  const a = axes(3, 15, resid ? -5 : 0, resid ? 5 : 13, 314, 510, 39, 29);
  const color = model ? plum : teal;
  return (
    <Panel
      title="先看弯曲，再看残差"
      caption="从四组数据的第二组出发，改变各点偏离原直线的程度。两种模型总是使用同一批点。"
      reset={() => {
        A(1);
        M(0);
        R(false);
      }}
      chart={
        <>
          <Plot
            axis={a}
            xLabel="x"
            yLabel={resid ? "残差" : "y"}
            title={resid ? "残差随 x 的变化" : "两种模型下的拟合与观测"}
          >
            <path d={curve(a, resid ? () => 0 : fn)} fill="none" stroke={color} strokeWidth={2.8} />
            {x.map((v, k) => (
              <g key={k}>
                <line
                  x1={a.X(v)}
                  x2={a.X(v)}
                  y1={a.Y(resid ? 0 : fn(v))}
                  y2={a.Y(data[k] - (resid ? fn(v) : 0))}
                  stroke={amber}
                  strokeDasharray="4 3"
                  strokeWidth={2}
                />
                <circle cx={a.X(v)} cy={a.Y(data[k] - (resid ? fn(v) : 0))} r={5} stroke="white" fill={color} />
              </g>
            ))}
          </Plot>
          <p className="fnline">
            ŷ ={" "}
            {model
              ? lineText(quad.a, quad.b) + (quad.c < 0 ? " − " : " + ") + fmt(Math.abs(quad.c), 5) + "x²"
              : lineText(lin.a, lin.b)}
          </p>
          <Meters
            items={[
              ["直线残差平方和", fmt(lin.sse, 6), teal],
              ["二次曲线残差平方和", fmt(quad.sse, 6), plum],
            ]}
          />
        </>
      }
      controls={
        <>
          <Seg values={[0, 1]} names={["直线", "二次曲线"]} value={model} set={M} label="拟合模型" />
          <Range label="偏离倍数" min={0} max={1.5} step={0.1} value={amount} set={A} />
          <label className="check">
            <input type="checkbox" checked={resid} onChange={() => R(!resid)} />
            改看残差图
          </label>
        </>
      }
      footer={
        <Insight>
          若残差随 x
          呈弯曲的规律，直线可能遗漏系统趋势。增加二次项后训练数据的残差平方和不会增大，还要结合原理和预测表现判断模型是否合适。
        </Insight>
      }
    />
  );
}

export function Coding() {
  const [mode, M] = useState(0),
    [b, B] = useState(8),
    [c, C] = useState(4);
  const means = [4, b, c],
    groups = means.map((v) => [v - 1, v + 1]),
    fit = oneWay(groups);
  const m = regression([1, 1, 2, 2, 3, 3], groups.flat())!,
    xs = [1, 2, 3],
    names = ["甲", "乙", "丙"];
  const a = axes(0.4, 3.6, 0, 12, 285, 490, 37, 29, 15);
  return (
    <Panel
      title="品种名称能直接当数字用吗"
      caption="每个品种有两条长度记录，甲作为参照。调节乙和丙的平均长度，比较两种编码造成的拟合差异。"
      reset={() => {
        M(0);
        B(8);
        C(4);
      }}
      chart={
        <>
          <Legend
            items={[
              ["实测长度", teal],
              ["品种平均", amber],
              ["编号直线", plum],
            ]}
          />
          <Plot
            title="用编号或指示变量拟合三组长度"
            axis={a}
            xt={xs}
            xText={(v) => names[v - 1] + " (" + v + ")"}
            yLabel="长度（cm）"
          >
            {mode === 1 && (
              <path d={curve(a, (v) => m.a + m.b * v, 1, 3)} stroke={plum} fill="none" strokeWidth={3} />
            )}
            {xs.map((v, i) => (
              <g key={i}>
                {groups[i].map((o) => (
                  <circle key={o} cx={a.X(v)} cy={a.Y(o)} r={6} fill={teal} />
                ))}
                <line
                  x1={a.X(v - 0.22)}
                  x2={a.X(v + 0.22)}
                  y1={a.Y(means[i])}
                  y2={a.Y(means[i])}
                  stroke={amber}
                  strokeWidth={3}
                />
                {mode === 1 && <circle cx={a.X(v)} cy={a.Y(m.a + m.b * v)} r={5} stroke="white" fill={plum} />}
              </g>
            ))}
          </Plot>
          <Meters
            items={[
              ["指示变量残差平方和", fmt(fit.ssE), amber],
              ["编号残差平方和", fmt(m.sse), plum],
            ]}
          />
        </>
      }
      controls={
        <>
          <Seg label="编码方式" values={[0, 1]} names={["指示变量", "连续编号"]} value={mode} set={M} />
          <Range label="乙组均值" min={2} max={10} step={0.5} value={b} unit="cm" set={B} />
          <Range label="丙组均值" min={2} max={10} step={0.5} value={c} unit="cm" set={C} />
          <p>
            {mode
              ? "用编号拟合 ŷ = " + lineText(m.a, m.b)
              : "截距为 4，乙与甲之差为 " + (b - 4) + "，丙与甲之差为 " + (c - 4) + "。"}
          </p>
        </>
      }
      footer={
        <Insight>
          编号法强加了相邻两组等差的条件。指示变量允许三个品种有各自的均值，残差平方和等于单因素方差分析的组内平方和。
        </Insight>
      }
    />
  );
}
