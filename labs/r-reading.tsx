import { useState } from "react";
import { Area, Legend, Line, Plot, Seg, amber, axes, curve, gray, plum, teal } from "./ui.tsx";
import {
  decision,
  distribution,
  fmt,
  interval,
  kendall,
  mean,
  oneWay,
  pct,
  ranks,
  regression,
  sampleVariance,
  seq,
  sigma,
  tQuantile,
} from "./stats.ts";
import { acid, grass, quartets, seedling, sleep, weights } from "./data.ts";
import grid from "../course/teaching-grid.json";

// Keep R's printed output fixed and let the reader change the view, not its source data.
function Center() {
  const [compare, select] = useState(0);
  const x = [1, 2, 3, 4, 5, compare ? 6 : 100],
    a = axes(0, 104, 0, 7, 167, 500, 26, 14, 36);
  return (
    <>
      <Seg
        label="第六项"
        values={[0, 1]}
        names={["R 输出 · 100", "改成 6 比较"]}
        value={compare}
        set={select}
      />
      <Legend
        items={[
          ["算术平均数 " + fmt(mean(x), 5), teal],
          ["中位数 3.5", plum],
        ]}
      />
      <Plot
        axis={a}
        title={"六个观测值 " + x.join("、") + "，算术平均数 " + fmt(mean(x), 5) + "，中位数 3.5"}
        yt={[]}
        xt={[0, 20, 40, 60, 80, 100]}
      >
        {x.map((v, i) => (
          <circle key={i} cx={a.X(v)} cy={a.Y(i + 1)} r={4} fill={i === 5 ? amber : gray} />
        ))}
        <Line a={a} x={mean(x)} color={teal} width={2.8} />
        <Line a={a} x={3.5} color={plum} dash />
      </Plot>
      <figcaption>
        {compare
          ? "换成 6，均值与中位数落在同一位置。"
          : "右侧这一项占了总和的 " + pct(100 / 115) + "，把平均数拉向右边。"}
      </figcaption>
    </>
  );
}

function RandomRuns({ id }: { id: string }) {
  const [original, select] = useState(0);
  const coins = id.endsWith("079") || id.endsWith("080");
  const short = id.endsWith("079") || id.endsWith("082");
  const center = coins ? 0.5 : 0;
  const xs = coins
    ? (original ? [4, 5071] : grid.rbinom).map((x, i) => x / (i ? 10000 : 10))
    : original
      ? [-0.01645363, 0.003749129]
      : grid.rnorm;
  const active = xs.slice(0, short ? 1 : 2);
  const a = coins
    ? axes(0.36, 0.64, 0, active.length + 1, short ? 123 : 168, 500, 91, 12, 31)
    : axes(-0.65, 0.25, 0, active.length + 1, short ? 123 : 168, 500, 91, 12, 31);
  return (
    <>
      <Seg
        label="抽样记录"
        values={[0, 1]}
        names={["固定种子 2026", "课件这一次"]}
        value={original}
        set={select}
      />
      <Plot
        axis={a}
        title={(coins ? "正面频率" : "样本均值") + active.join("、") + "，总体值 " + center}
        xt={coins ? [0.4, 0.45, 0.5, 0.55, 0.6] : [-0.6, -0.4, -0.2, 0, 0.2]}
        yt={active.map((_, i) => active.length - i)}
        yText={(v) => (v === active.length ? "n = 10" : "n = 10000")}
        hideGrid
      >
        <Line x={center} a={a} color={plum} dash />
        {active.map((v, i) => (
          <g key={i}>
            <line
              x1={a.X(center)}
              x2={a.X(v)}
              y1={a.Y(active.length - i)}
              y2={a.Y(active.length - i)}
              stroke={teal}
              strokeWidth={4}
            />
            <circle cx={a.X(v)} cy={a.Y(active.length - i)} r={5} fill={teal} />
          </g>
        ))}
      </Plot>
      <figcaption>
        紫线表示{coins ? "正面概率 0.5" : "总体均值 0"}。{coins ? "正面频率" : "样本均值"}
        {short ? "为" : "依次为"} {active.map((v) => fmt(v, 8)).join("、")}。
        {!short && "这次样本量大的一组更接近紫线。"}
      </figcaption>
    </>
  );
}

function Histogram() {
  const [mode, select] = useState(0);
  const perBin = 5000 * 0.5;
  const a = axes(-4, 4, 0, mode ? 0.43 : 1060, 222, 510, 60, 31, 22);
  return (
    <>
      <Seg label="纵坐标" values={[0, 1]} names={["频数 counts", "密度 density"]} value={mode} set={select} />
      <Plot
        axis={a}
        yLabel={mode ? "密度" : "频数"}
        xLabel="观测值"
        xt={seq(9).map((i) => i - 4)}
        title={"固定种子抽样，16 个组的频数为 " + grid.hist.join("、")}
      >
        {grid.hist.map((v, i) => {
          const x = -4 + 0.5 * i,
            y = mode ? v / perBin : v;
          return (
            <rect
              key={i}
              x={a.X(x)}
              width={a.w / 16 - 0.8}
              y={a.Y(y)}
              height={a.base - a.Y(y)}
              fill={i === 8 ? amber : teal}
            >
              <title>
                ({x}, {x + 0.5}]　{y}
              </title>
            </rect>
          );
        })}
      </Plot>
      <figcaption>
        橙色柱对应 (0, 0.5]。
        {mode ? "柱高为 990 ÷ (5000 × 0.5) = 0.396，面积为 0.198。" : "这里落入 990 个值，占全部样本的 19.8%。"}
      </figcaption>
    </>
  );
}

function endpoints(id: string) {
  switch (id) {
    case "C05-P032":
      return interval("已知 σ", 14.5, 2.5, 25, 0.95);
    case "C05-P036":
      return interval("未知 σ", 9.27, 1.4, 16, 0.95);
    case "C05-P043":
      return interval("比率", 0.04, 0, 10000, 0.95);
    case "C05-P045":
      return interval("比率", 0.21, 0, 100, 0.95, true);
    case "C05-P049":
      return interval("方差", 0, sigma(acid), 8, 0.95);
    case "C09-P083": {
      const stats = oneWay(sleep),
        center = stats.centers[0] - stats.centers[1];
      const margin = tQuantile(0.975, stats.dfE) * Math.sqrt((stats.msE * 2) / sleep[0].length);
      return { center, low: center - margin, high: center + margin, width: 2 * margin };
    }
    default:
      throw Error("没有对应的区间 " + id);
  }
}
function Limits({ id }: { id: string }) {
  const [mark, select] = useState(1),
    { low, high, center, width } = endpoints(id);
  const a = axes(low - width * 0.15, high + width * 0.15, 0, 1, 134, 510, 18, 9, 18);
  const rows = [
    { v: low, label: "下限" },
    { v: center, label: "点估计" },
    { v: high, label: "上限" },
  ];
  return (
    <>
      <Seg
        label="查看区间中的位置"
        values={[0, 1, 2]}
        names={rows.map((r) => r.label)}
        value={mark}
        set={select}
      />
      <Plot
        axis={a}
        title={rows.map((r) => r.label + fmt(r.v, 7)).join("，")}
        yt={[]}
        xt={[]}
        overlay={
          <text x={a.X(rows[mark].v)} y={a.base + 23} textAnchor="middle" style={{ fontSize: 16, fill: teal }}>
            {fmt(rows[mark].v, 7)}
          </text>
        }
      >
        {id === "C09-P083" && <Line a={a} x={0} color={amber} dash />}
        <line x1={a.X(low)} x2={a.X(high)} y1={a.Y(0.5)} y2={a.Y(0.5)} stroke={teal} strokeWidth={4} />
        {rows.map(({ v }, i) => (
          <g key={i}>
            {i !== 1 && (
              <line x1={a.X(v)} x2={a.X(v)} y1={a.Y(0.33)} y2={a.Y(0.67)} stroke={teal} strokeWidth={2.5} />
            )}
            {i === mark && <circle cx={a.X(v)} cy={a.Y(0.5)} r={14} fill={teal} opacity={0.16} />}
            <circle cx={a.X(v)} cy={a.Y(0.5)} r={i === mark ? 7 : 4} fill={i === 1 ? plum : teal} />
          </g>
        ))}
      </Plot>
      <figcaption>
        95% 区间的{rows[mark].label}为 {fmt(rows[mark].v, 7)}。
        {id === "C05-P049"
          ? "卡方分布不对称，样本方差靠左。"
          : id === "C09-P083"
            ? "橙色虚线表示差为零，落在两个端点之间。"
            : id === "C05-P045"
              ? "连续性校正使两端各向外移 0.005。"
              : "点估计到任一端点的距离为 " + fmt(width / 2, 7) + "。"}
      </figcaption>
    </>
  );
}

function TailArea({ id }: { id: string }) {
  const [view, choose] = useState(id === "C06-P036" ? 1 : 0);
  const single = id.startsWith("C06"),
    t = id === "C07-P018";
  const stat = single
    ? (3.37 - 3.4) / (0.68 / 10)
    : t
      ? (mean(seedling) - 1.6) / (sigma(seedling) / Math.sqrt(seedling.length))
      : 1.2;
  const family = t ? "t" : "z",
    alpha = t ? 0.01 : 0.05;
  const { p, hi, lo } = decision(family, stat, alpha, single ? "左尾" : "双尾", 9);
  const { pdf } = distribution(family, 9);
  const a = axes(-4.8, 4.8, 0, 0.43, 198, 510, 24, 13, 24);
  const inset = axes(2.6, 4.8, 0, pdf(2.6) * 1.05, 145, 510, 32, 28, 24);
  const cut = view ? lo! : -Math.abs(stat);
  return (
    <>
      <Seg label="阴影的含义" values={[0, 1]} names={["P 值", "拒绝域"]} value={view} set={choose} />
      <Plot
        axis={a}
        yt={[]}
        xt={[-4, -3, -2, -1, 0, 1, 2, 3, 4]}
        title={family + " 值 " + fmt(stat, 6) + "，" + (single ? "左尾" : "双尾") + " P = " + fmt(p, 7)}
      >
        <Area a={a} fn={pdf} from={a.x1} to={cut} color={view ? amber : plum} opacity={0.55} />
        {!single && <Area a={a} fn={pdf} from={-cut} to={a.x2} color={view ? amber : plum} opacity={0.55} />}
        <path d={curve(a, pdf)} stroke={teal} strokeWidth={2.5} fill="none" />
        <Line a={a} x={stat} color={plum} />
        <Line a={a} x={lo!} color={amber} dash />
        {hi != null && <Line a={a} x={hi} color={amber} dash />}
      </Plot>
      <Legend
        items={[
          [family + " = " + fmt(stat, 6), plum],
          ["临界值 " + (single ? fmt(lo, 6) : "±" + fmt(hi, 6)), amber],
        ]}
      />
      {t && (
        <Plot
          axis={inset}
          xt={[2.6, 3, 3.4, 3.8, 4.2, 4.6]}
          yt={[]}
          yLabel="右尾局部放大 · 左尾对称"
          title={"右侧从 " + fmt(-cut, 6) + " 向右的尾部面积为 " + fmt((view ? alpha : p) / 2, 8)}
        >
          <Area a={inset} fn={pdf} from={-cut} to={inset.x2} color={view ? amber : plum} opacity={0.65} />
          <path d={curve(inset, pdf)} stroke={teal} strokeWidth={2.4} fill="none" />
          <Line a={inset} x={stat} color={plum} />
          <Line a={inset} x={hi!} color={amber} dash />
        </Plot>
      )}
      <figcaption>
        阴影表示
        {view
          ? "显著性水平 α = " + alpha + " 对应的拒绝域"
          : (single ? "左尾" : "两端合计") + "的概率 P = " + fmt(p, 7)}
        。{t && "从 " + fmt(-cut, 6) + " 到正无穷的面积为 " + fmt((view ? alpha : p) / 2, 8) + "。"}
        {p <= alpha ? "观测值落在拒绝域内。" : "观测值没有落入拒绝域。"}
      </figcaption>
    </>
  );
}

function Calves({ residuals }: { residuals: boolean }) {
  const [mark, group] = useState(0);
  const fits = oneWay(weights);
  const data = weights.map((xs, i) => xs.map((x) => x - (residuals ? fits.centers[i] : 0)));
  const a = axes(0.55, 5.45, residuals ? -53 : 35, residuals ? 56 : 130, 225, 494, 54, 26, 16);
  return (
    <>
      <Seg
        label="查看父系"
        values={[0, 1, 2, 3, 4]}
        names={seq(5).map((i) => "父系 " + (i + 1))}
        value={mark}
        set={group}
      />
      <Plot
        axis={a}
        title={residuals ? "每组减去组均值得到残差，组内平均残差为 0" : "五个父系各八个观测，短线为组均值"}
        xt={[1, 2, 3, 4, 5]}
        yLabel={residuals ? "残差" : "出生体重"}
        xLabel="父系"
      >
        {data.map((xs, i) => (
          <g key={i}>
            {xs.map((v, j) => (
              <circle
                key={j}
                cx={a.X(i + 1 + (j - 3.5) * 0.068)}
                cy={a.Y(v)}
                r={4.3}
                fill={i === mark ? plum : teal}
                opacity={i === mark ? 1 : 0.52}
              />
            ))}
            <path
              d={`M${a.X(i + 0.68)} ${a.Y(residuals ? 0 : fits.centers[i])}h${(a.w * 0.64) / 4.9}`}
              stroke={i === mark ? plum : teal}
              strokeWidth={2.4}
            />
          </g>
        ))}
      </Plot>
      <figcaption>
        父系 {mark + 1} 的平均体重为 {fmt(fits.centers[mark])}。
        {residuals
          ? "比如第一个观测的残差为 " +
            weights[mark][0] +
            " − " +
            fmt(fits.centers[mark]) +
            " = " +
            fmt(data[mark][0]) +
            "。R 对全部 40 个残差做了检验。"
          : "组内样本方差为 " + fmt(sampleVariance(weights[mark]), 2) + "。比较五列点的纵向分散程度。"}
      </figcaption>
    </>
  );
}

function AnovaRows({ calves }: { calves: boolean }) {
  const [i, select] = useState(0);
  const fit = oneWay(calves ? weights : sleep);
  const values = i ? [fit.ssA, fit.ssE] : [fit.msA, fit.msE];
  const a = axes(0, Math.max(...values) * 1.18, 0, 3, 171, 510, 89, 13, 30);
  return (
    <>
      <Seg label="表中的列" values={[0, 1]} names={["均方 Mean Sq", "平方和 Sum Sq"]} value={i} set={select} />
      <Plot
        axis={a}
        yt={[1, 2]}
        yText={(v) => (v === 1 ? "组内" : "组间")}
        hideGrid
        title={"组间 " + fmt(values[0], 5) + "，组内 " + fmt(values[1], 5)}
      >
        {values.map((v, j) => (
          <rect
            key={j}
            x={a.left}
            y={a.Y(2 - j) - 10}
            width={a.X(v) - a.left}
            height={20}
            rx={3}
            fill={j ? plum : teal}
          />
        ))}
      </Plot>
      <figcaption>
        {i
          ? "组间和组内的平方和分别除以自由度 " + fit.dfA + "、" + fit.dfE + "，就得到两个均方。"
          : "F = 组间均方 ÷ 组内均方 ≈ " +
            fmt(values[0], 4) +
            " ÷ " +
            fmt(values[1], 4) +
            " ≈ " +
            fmt(fit.f, 4) +
            "。"}
      </figcaption>
    </>
  );
}

function Anscombe() {
  const [i, select] = useState(0);
  const { x, y } = quartets[i],
    a = axes(3, 20, 2, 14, 227, 490, 38, 20, 27),
    line = regression(x, y)!;
  return (
    <>
      <Seg
        label="R 系数表中的行"
        values={[0, 1, 2, 3]}
        names={["x1", "x2", "x3", "x4"]}
        value={i}
        set={select}
      />
      <Plot
        axis={a}
        title={"Anscombe 第 " + (i + 1) + " 组，斜率 " + fmt(line.b, 6)}
        xLabel={"x" + (i + 1)}
        yLabel={"y" + (i + 1)}
      >
        <path d={curve(a, (v) => line.a + line.b * v)} stroke={plum} strokeWidth={2} fill="none" />
        {x.map((v, j) => (
          <circle key={j} cx={a.X(v)} cy={a.Y(y[j])} fill={teal} r={4.8} />
        ))}
      </Plot>
      <figcaption>
        x{i + 1} 这一行的斜率为 {fmt(line.b, 7)}，除以标准误 {fmt(line.seb, 7)}，得到 t ≈ {fmt(line.t, 6)}。
        {
          [
            "点云沿着直线分布。",
            "图中的弧度值得留意。",
            "第三个观测明显高于直线。",
            "只有一个观测偏离了 x = 8。",
          ][i]
        }
      </figcaption>
    </>
  );
}

function Doses() {
  const [mode, select] = useState(0);
  const x = [0.5, 1, 2],
    y = grid.tooth_dose,
    fit = regression(x, y)!;
  const a = axes(0, 2.25, 0, 31, 224, 490, 48, 28, 24);
  return (
    <>
      <Seg
        label="选择剂量模型"
        values={[0, 1]}
        names={["按组 factor(dose)", "连续剂量 dose"]}
        value={mode}
        set={select}
      />
      <Plot
        axis={a}
        xt={[0, 0.5, 1, 1.5, 2]}
        title={"三个均值为 " + y.join("、") + "，按剂量拟合斜率为 " + fmt(fit.b, 6)}
        xLabel="剂量 (mg)"
        yLabel="平均长度"
      >
        {!!mode && <path d={curve(a, (v) => fit.a + fit.b * v)} stroke={plum} strokeWidth={2.2} fill="none" />}
        {x.map((v, j) => (
          <g key={j}>
            {!mode && (
              <line
                x1={a.X(v - 0.16)}
                x2={a.X(v + 0.16)}
                y1={a.Y(y[j])}
                y2={a.Y(y[j])}
                stroke={teal}
                strokeWidth={3}
              />
            )}
            <circle cx={a.X(v)} cy={a.Y(y[j])} r={5} fill={teal} />
          </g>
        ))}
      </Plot>
      <figcaption>
        {mode
          ? "每组样本量相等。紫线经过 x = 0 时的截距为 " + fmt(fit.a, 4) + "，斜率为 " + fmt(fit.b, 6) + "。"
          : "圆点代表三个组的均值 " +
            y.join("、") +
            "。第一组作基准，另两组分别比它高 " +
            fmt(y[1] - y[0]) +
            "、" +
            fmt(y[2] - y[0]) +
            "。"}
      </figcaption>
    </>
  );
}

function Grass({ id }: { id: string }) {
  const [view, select] = useState(id === "C11-P033" || id === "C11-P038" ? 1 : 0);
  const x = view ? ranks(grass.x) : grass.x,
    y = view ? ranks(grass.y) : grass.y;
  const fit = regression(x, y)!,
    pair = kendall(x, y);
  const a = view ? axes(0.5, 7.5, 0.5, 7.5, 248, 482, 40, 27, 22) : axes(0, 8.5, 0, 13, 248, 482, 40, 27, 22);
  const residuals = id === "C11-P022" && !view;
  return (
    <>
      <Seg label="横纵轴上的量" values={[0, 1]} names={["原始测量", "换成排名"]} value={view} set={select} />
      <Plot
        axis={a}
        title={
          view ? "七对排名完全相同，全部同向" : "氮含量与干重的七个点呈上升趋势，Pearson 相关系数为 0.943256"
        }
        xLabel={view ? "氮含量的秩" : "氮含量"}
        yLabel={view ? "干重的秩" : "干重"}
      >
        <path d={curve(a, (v) => fit.a + fit.b * v)} stroke={plum} strokeWidth={2} fill="none" />
        {x.map((v, i) => (
          <g key={i}>
            {residuals && (
              <line
                x1={a.X(v)}
                x2={a.X(v)}
                y1={a.Y(y[i])}
                y2={a.Y(fit.fitted[i])}
                stroke={amber}
                strokeWidth={3.5}
              />
            )}
            <circle cx={a.X(v)} cy={a.Y(y[i])} fill={teal} r={4.7} />
          </g>
        ))}
      </Plot>
      <figcaption>
        {view
          ? "两列的秩完全一致。Spearman 相关为 " +
            fmt(fit.r) +
            "，" +
            pair.c +
            " 对协同、" +
            pair.d +
            " 对不协同，Kendall τ 为 " +
            fmt(pair.tau) +
            "。"
          : residuals
            ? "橙色竖线表示残差的长度。回归解释的变异占 " + pct(fit.r2!, 2) + "。"
            : "两列都在上升，但七个观测没有严格落在一条直线上。Pearson r = " + fmt(fit.r, 6) + "。"}
      </figcaption>
    </>
  );
}

export function RReading({ id }: { id: string }) {
  const view = () => {
    if (id === "C02-P026") return <Center />;
    if (id.startsWith("C03")) return <RandomRuns id={id} />;
    if (id === "C04-P008") return <Histogram />;
    if (id.startsWith("C05") || id === "C09-P083") return <Limits id={id} />;
    if (id.startsWith("C06") || id.startsWith("C07")) return <TailArea id={id} />;
    if (id === "C09-P075" || id === "C09-P076") return <Calves residuals={id === "C09-P076"} />;
    if (id === "C09-P077" || id === "C09-P082") return <AnovaRows calves={id === "C09-P077"} />;
    if (id === "C10-P052") return <Anscombe />;
    if (id === "C10-P057") return <Doses />;
    if (id.startsWith("C11")) return <Grass id={id} />;
    throw Error("缺少 R 读图 " + id);
  };
  return (
    <figure className="r-reading" data-r-page={id} aria-label="图解 R 输出">
      {view()}
    </figure>
  );
}
