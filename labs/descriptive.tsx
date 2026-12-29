import { useState } from "react";
import { quantile } from "simple-statistics";
import {
  axes,
  Bars,
  Calc,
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
  coral,
  gray,
  plum,
  teal,
  useDrag,
  type Pair,
} from "./ui.tsx";
import { seq, fmt, pct, courseQuantile, summarize, sum, clamp } from "./stats.ts";
import { grouped } from "./data.ts";

export function Histogram({ n }: { n: number }) {
  const [k, set] = useState(n === 2 ? 0 : 1),
    [closed, rule] = useState("左闭右开"),
    [mode, change] = useState("频数"),
    [pos, pick] = useState(n === 2 ? 44 : 174.5);
  const d = grouped[k],
    right = closed === "左开右闭";
  const counts = right
    ? k
      ? [8, 51, 199, 432, 536, 465, 228, 65, 15, 1]
      : [16, 29, 45, 46, 70, 45, 28, 16, 5]
    : d.counts;
  const m = counts.length,
    total = sum(counts),
    step = k ? 0.1 : 1;
  const lower = (i: number) => d.first + 5 * i;
  const label = (i: number) =>
    (right && i > 0 ? "(" : "[") + lower(i) + ", " + lower(i + 1) + (right ? "]" : ")");
  const j = clamp(right ? Math.ceil((pos - d.first) / 5) - 1 : Math.floor((pos - d.first) / 5), 0, m - 1);
  const cumulative = seq(m).map((i) => sum(counts.slice(0, i + 1)) / total);
  const heights = mode === "频数" ? counts : mode === "频率" ? counts.map((v) => v / total) : cumulative;
  const b = axes(0, m, 0, mode === "累积频率" ? 1.05 : Math.max(...heights) * 1.19, 306, 562, 58, 32, 27);
  const selected = (i: number) => pick(lower(i) + 2);
  return (
    <Panel
      title={n === 2 ? "边界上的观测归入哪一组" : "由一行频数表读出柱高和面积"}
      caption={d.ref + " · " + total + (k ? " 人的身高" : " 株小麦的穗粒数") + "。移动观测标记，或点一根柱子。"}
      reset={() => {
        set(n === 2 ? 0 : 1);
        rule("左闭右开");
        change("频数");
        pick(n === 2 ? 44 : 174.5);
      }}
      chart={
        <>
          <Plot
            axis={b}
            title={d.name + mode + "图"}
            xt={seq(m + 1)}
            xText={(i) => String(lower(i))}
            yLabel={mode}
            xLabel={d.name + "（" + d.unit + "）"}
          >
            {mode === "累积频率" ? (
              <>
                <polyline
                  points={[[b.X(0), b.Y(0)], ...cumulative.map((p, i) => [b.X(i + 1), b.Y(p)])]
                    .map((a) => a.join(","))
                    .join(" ")}
                  stroke={teal}
                  strokeWidth={3}
                  fill="none"
                />
                {cumulative.map((v, i) => (
                  <circle
                    key={i}
                    cx={b.X(i + 1)}
                    cy={b.Y(v)}
                    r={i === j ? 7 : 4.5}
                    stroke="white"
                    strokeWidth={1.3}
                    fill={i === j ? plum : teal}
                    onClick={() => selected(i)}
                  />
                ))}
              </>
            ) : (
              <>
                {heights.map((v, i) => (
                  <g key={i} onClick={() => selected(i)} style={{ cursor: "pointer" }}>
                    <rect
                      x={b.X(i)}
                      y={b.Y(v)}
                      width={b.w / m}
                      height={b.base - b.Y(v)}
                      fill={i === j ? teal : "#c0ded3"}
                      stroke="white"
                    />
                    <text
                      x={b.X(i + 0.5)}
                      y={b.Y(v) - 9}
                      textAnchor="middle"
                      style={{ fontSize: 12, fill: i === j ? teal : gray }}
                    >
                      {fmt(v, 3)}
                    </text>
                  </g>
                ))}
              </>
            )}
            <Line a={b} x={(pos - d.first) / 5} color={plum} dash />
          </Plot>
          <Meters
            items={[
              ["所在组", label(j)],
              ["频数", counts[j], teal],
              ["频率", pct(counts[j] / total, 2)],
              ["累积频率", pct(cumulative[j], 2)],
            ]}
          />
        </>
      }
      controls={
        <>
          <Seg
            values={[0, 1]}
            value={k}
            names={["穗粒数", "身高"]}
            set={(i) => {
              set(i);
              pick(grouped[i].point);
            }}
            label="数据集"
          />
          <Seg values={["左闭右开", "左开右闭"]} value={closed} set={rule} label="组限约定" showLabel />
          <Select values={["频数", "频率", "累积频率"]} value={mode} set={change} label="纵轴" />
          <Range
            min={d.first}
            max={lower(m) - (right ? 0 : step)}
            value={pos}
            step={step}
            label="观测值"
            unit={d.unit}
            set={pick}
          />
          <button className="secondary" onClick={() => pick(k ? 175 : 44)}>
            移到组界 {k ? 175 : 44}
          </button>
        </>
      }
      footer={
        <>
          <Insight>
            {k
              ? "表 2.2 的 [170, 175) 包含 538 人。改成图 2.2（a）的右闭分组，(170, 175] 包含 536 人。"
              : "整数 44 按左闭规则属于 [44, 49)，按右闭规则属于 (39, 44]。"}
            {right ? "右闭模式首组也含最小边界。" : ""}
            {mode === "累积频率" ? "连线连接各组上界的累积频率，组内的精确频率不能从直线反推。" : ""}
          </Insight>
          <Calc summary="逐组查看频数表">
            <GridTable
              head={["区间", "频数", "频率", "累积频率"]}
              rows={counts.map((v, i) => [label(i), v, fmt(v / total, 4), fmt(cumulative[i], 4)])}
              active={j}
              select={selected}
            />
          </Calc>
        </>
      }
    />
  );
}

const titles: Record<number, string> = {
  4: "移动观测，找出均值的平衡点",
  5: "一个极端值能把中心拉多远",
  6: "分位数在排序后的哪个位置",
  8: "比较极差和四分位距",
  9: "把离差变成方差",
  10: "换个单位，变异系数会怎样",
  11: "拉长一侧的尾部",
  12: "箱线图里，谁需要复核",
};
function start(n: number) {
  if (n === 5 || n === 6) return [1, 2, 3, 4, 5, 100];
  if (n === 10) return [43, 45, 47, 53, 55, 57];
  if (n === 12) return [34, 35, 36, 39, 40, 41, 42, 43, 44, 45, 46, 93];
  if (n === 11) return [20, 30, 40, 50, 50, 60, 70, 80];
  return [18, 30, 35, 40, 48, 63];
}
export function Description({ n }: { n: number }) {
  const orig = start(n),
    size = orig.length;
  const [values, fill] = useState(orig),
    [index, pick] = useState(size - 1);
  const [p, setP] = useState(0.25),
    [method, select] = useState("课件"),
    [denom, den] = useState("样本"),
    [scale, multiply] = useState(1);
  const reset = () => {
    fill(orig);
    pick(size - 1);
    setP(0.25);
    select("课件");
    den("样本");
    multiply(1);
  };
  const s = summarize(values),
    m = s.avg,
    med = s.med,
    sd = s.sd!,
    pop = denom === "总体";
  const d = pop ? size : size - 1,
    v = s.ss / d,
    sdev = Math.sqrt(v);
  const a = axes(0, 100, 0, size, Math.max(260, size * 29 + 68), 561, 43, 20, 29);
  const q = (f: number) => (method === "课件" ? courseQuantile(values, f) : quantile(values, f));
  const q1 = q(0.25),
    q3 = q(0.75),
    width = q3 - q1;
  const min = s.ordered[0].value,
    max = s.ordered.at(-1)!.value;
  const low = q1 - 1.5 * width,
    high = q3 + 1.5 * width;
  const outside = (v: number) => v < low || v > high;
  const inner = values.filter((x) => !outside(x));
  const changed = values.some((x, i) => x !== orig[i]),
    prob = q(p);
  const adjust = (i: number, x: number) => {
    pick(i);
    fill((prev) => prev.map((v, k) => (i === k ? clamp(Math.round(x), n === 10 ? 1 : 0, 100) : v)));
  };
  const drag = useDrag((i, x) => adjust(i, a.x(x)));
  const distance = values.map((x) => x - m);
  const shape = (k: number) =>
    sd === 0 ? null : sum(distance.map((v) => (v / sd) ** k)) / (size - 1) - (k === 4 ? 3 : 0);
  const pos = method === "课件" ? size * p : 1 + (size - 1) * p;
  const ranks =
    method === "课件"
      ? Math.abs(pos - Math.round(pos)) < 1e-9
        ? [Math.round(pos), Math.round(pos) + 1]
        : [Math.floor(pos) + 1]
      : [Math.floor(pos), Math.ceil(pos)];
  const relevant = (i: number) => n === 6 && ranks.includes(i + 1);
  const box = [8, 12].includes(n);
  const labels: Pair[] =
    n === 9
      ? [
          ["离差平方和", fmt(s.ss)],
          ["方差", fmt(v), teal],
          ["标准差", fmt(sdev), plum],
        ]
      : n === 6
        ? [
            ["课件 · type 2", fmt(courseQuantile(values, p)), teal],
            ["R 默认 · type 7", fmt(quantile(values, p)), plum],
            ["百分位数", fmt(p * 100) + "%"],
          ]
        : n === 10
          ? [
              ["均值", fmt(m * scale)],
              ["样本标准差", fmt(sd * scale)],
              ["变异系数", pct(sd / m, 2), plum],
            ]
          : n === 11
            ? [
                ["均值", fmt(m)],
                ["偏度", fmt(shape(3)), teal],
                ["超额峰度", fmt(shape(4)), plum],
              ]
            : box
              ? [
                  ["极差", max - min],
                  ["四分位距", fmt(width), teal],
                  ["箱线图标记", values.filter(outside).length + " 个", coral],
                ]
              : [
                  ["算术平均数", fmt(m, 4), teal],
                  ["中位数", fmt(med), plum],
                  ["样本标准差", fmt(sd)],
                ];
  const insight =
    n === 4
      ? "所有离差相加为 0。移动一个点，均值只改变这次移动距离的 1/" + size + "。"
      : n === 5
        ? "把第 6 个数从 100 拖回 6。只要它没有越过中间位置，排在中间的两个数就不变。"
        : n === 6
          ? `按${method === "课件" ? "式（2.8），np" : "插值法，第 1 + (n − 1)p 项的位置"} = ${fmt(pos)}。${method === "课件" ? (ranks.length === 2 ? "取下标相邻的两项平均。" : "取向下取整后的下一项。") : "在相邻顺序统计量间按小数部分插值。"}当前值为 ${fmt(prob)}。`
          : n === 8
            ? "极差只看最小与最大值。箱体覆盖 Q₁ 到 Q₃，宽度主要反映中间一半的分散。"
            : n === 9
              ? `总离差平方和不变。用 ${pop ? "N 描述这批完整总体" : "n − 1 估计总体方差"}，除数为 ${d}。标准差再开平方，回到原单位。`
              : n === 10
                ? "仅改变长度的计量单位，会让均值和标准差按同一倍数变化。CV 只有在有绝对零点且均值为正、不接近零时才便于解释。"
                : n === 11
                  ? sd === 0
                    ? "所有点相同，标准差为 0，标准化后计算的偏度和峰度均无定义。"
                    : "这里采用教材补充的样本矩口径。三次方保留偏离方向，四次方会放大远端观测。"
                  : `箱线图围栏为 [${fmt(low)}, ${fmt(high)}]，红点提示回查。用 x̄ ± 3s 则标记 ${distance.filter((t) => Math.abs(t) > 3 * sd).length} 个。后者有近似正态等条件，不能机械删除数据。`;
  return (
    <Panel
      title={titles[n]}
      caption={
        (n === 5 || n === 6 ? (changed ? "已修改课件示例。" : "第 26 页示例。") : "") +
        "拖动圆点，或选择编号后调节数值。"
      }
      reset={reset}
      chart={
        <>
          <Legend
            items={[
              [n === 6 ? "所选分位数" : "均值", teal],
              ["中位数", plum],
              ...(n === 12 ? [["需复核", coral] as [string, string]] : []),
            ]}
          />
          <Plot
            axis={a}
            title="逐行拖动数据点"
            xt={seq(11).map((i) => 10 * i)}
            xText={(v) => String(v * scale)}
            yt={[]}
            xLabel={n === 10 ? "长度（" + (scale === 1 ? "cm" : "mm") + "）" : "观测值"}
            overlay={values.map((v, i) => {
              const y = a.Y(size - i - 0.5),
                x = a.X(v),
                active = index === i,
                color = outside(v) && n === 12 ? coral : active ? teal : "#559b90";
              return (
                <g key={i} {...drag.bind(i)}>
                  <text x={a.left - 14} y={y + 5} textAnchor="end">
                    #{i + 1}
                  </text>
                  <line x1={a.left} x2={a.right} y1={y} y2={y} stroke="#e1e8e6" />
                  {[4, 9].includes(n) && (
                    <line
                      x1={a.X(m)}
                      x2={x}
                      y1={y}
                      y2={y}
                      stroke={v >= m ? teal : plum}
                      strokeWidth={4}
                      opacity=".52"
                    />
                  )}
                  {active && <circle cx={x} cy={y} r="14" fill={color} opacity=".14" />}
                  <circle cx={x} cy={y} r={active ? 9 : 7} fill={color} stroke="white" strokeWidth={1.6} />
                  <text
                    x={x + (v > 89 ? -13 : 13)}
                    y={y + 5}
                    textAnchor={v > 89 ? "end" : "start"}
                    style={{ fontWeight: 600, fill: color }}
                  >
                    {v * scale}
                  </text>
                  <rect
                    x={a.left - 13}
                    width={a.w + 26}
                    y={y - Math.min(21, a.h / size / 2)}
                    height={Math.min(42, a.h / size)}
                    fill="transparent"
                  />
                </g>
              );
            })}
          >
            {box && <rect fill="#e3f2eb" x={a.X(q1)} y={a.top} width={a.X(q3) - a.X(q1)} height={a.h} />}
            <Line a={a} x={n === 6 ? prob : m} color={teal} dash />
            <Line a={a} x={med} color={plum} dash={false} />
          </Plot>
          {box && (
            <svg className="plot" viewBox="0 0 561 84" aria-label="箱子标出两个四分位数" role="img">
              <line x1={a.X(Math.min(...inner))} x2={a.X(Math.max(...inner))} y1="35" y2="35" stroke={teal} />
              {[Math.min(...inner), Math.max(...inner)].map((x, i) => (
                <path key={i} d={`M${a.X(x)} 26v18`} stroke={teal} strokeWidth="2" />
              ))}
              <rect
                x={a.X(q1)}
                y="19"
                width={Math.max(1, a.X(q3) - a.X(q1))}
                height="32"
                stroke={teal}
                fill="#c2eadf"
              />
              <path d={`M${a.X(med)} 18v34`} stroke={plum} strokeWidth="3" />
              {values.filter(outside).map((v, i) => (
                <circle key={i} cx={a.X(v)} cy="35" r="5" fill={coral} />
              ))}
              <text x="280" y="75" textAnchor="middle">
                Q₁ = {fmt(q1)}　Q₂ = {fmt(med)}　Q₃ = {fmt(q3)}
              </text>
            </svg>
          )}
          <Meters items={labels} />
        </>
      }
      controls={
        <>
          <Select
            label="正在调整"
            values={seq(size)}
            value={index}
            set={pick}
            names={values.map((v, i) => "第 " + (i + 1) + " 个数 · " + v * scale)}
          />
          <Range
            label="观测值"
            value={values[index]}
            min={n === 10 ? 1 : 0}
            max={100}
            set={(v) => adjust(index, v)}
            display={String(values[index] * scale)}
          />
          {n === 5 && (
            <button className="secondary" onClick={() => adjust(5, values[5] === 6 ? 100 : 6)}>
              将第 6 个数改为 {values[5] === 6 ? 100 : 6}
            </button>
          )}
          {n === 9 && (
            <Seg
              label="分母"
              values={["样本", "总体"]}
              names={["样本 n−1", "总体 N"]}
              value={denom}
              set={den}
              showLabel
            />
          )}
          {n === 6 && <Range label="分位比例 p" value={p} min={0.01} max={0.99} step={0.01} set={setP} />}
          {(n === 6 || box) && (
            <Seg values={["课件", "R 默认"]} label="分位数口径" showLabel value={method} set={select} />
          )}
          {n === 10 && (
            <Seg
              values={[1, 10]}
              label="切换单位"
              names={["厘米", "毫米"]}
              showLabel
              value={scale}
              set={multiply}
            />
          )}
          {n === 11 && (
            <button className="secondary" onClick={() => fill([5, 42, 48, 50, 50, 52, 58, 95])}>
              同均值 · 拉长两尾
            </button>
          )}
          <div>
            <p className="control-title">从小到大排列</p>
            <div className="sorted">
              {s.ordered.map(({ value, i }, r) => (
                <button
                  aria-label={value * scale + "，第 " + (i + 1) + " 个数，排序第 " + (r + 1)}
                  aria-pressed={i === index}
                  className={relevant(r) ? "highlight" : ""}
                  key={i}
                  onClick={() => pick(i)}
                >
                  {value * scale}
                </button>
              ))}
            </div>
          </div>
        </>
      }
      footer={
        <>
          <Insight>{insight}</Insight>
          <Calc summary="展开数据与计算">
            <MathLine value={`\\bar{x}=\\frac{${fmt(s.sum * scale)}}{${size}}\\approx ${fmt(m * scale, 4)}`} />
            <GridTable
              head={["编号", "观测值", "离差", "离差平方"]}
              rows={values.map((v, i) => [
                i + 1,
                v * scale,
                fmt(distance[i] * scale, 4),
                fmt((distance[i] * scale) ** 2, 4),
              ])}
              select={pick}
              active={index}
            />
            <MathLine
              value={`${pop ? "\\sigma" : "s"}^2=\\frac{${fmt(s.ss * scale ** 2, 4)}}{${d}}\\approx ${fmt(v * scale ** 2, 4)}`}
            />
          </Calc>
        </>
      }
    />
  );
}

export function Means() {
  const [x, X] = useState(3),
    [y, Y] = useState(6),
    [kind, mode] = useState("等路程"),
    [n, count] = useState(3);
  const h = 2 / (1 / x + 1 / y),
    avg = (x + y) / 2,
    g = Math.sqrt(x * y),
    metric = kind === "等路程" ? h : kind === "等时长" ? avg : kind === "连续倍数" ? g : null;
  const q =
    kind === "连续倍数" ? [x, x * y] : kind === "等路程" ? [6 / x, 6 / y] : kind === "等时长" ? [x, y] : [n, 2];
  const b = axes(0, 3, 0, Math.max(...q) * 1.3, 250);
  const unit =
    kind === "等路程"
      ? "用时（小时）"
      : kind === "等时长"
        ? "路程（千米）"
        : kind === "连续倍数"
          ? "累计倍数"
          : "出现次数";
  const text =
    kind === "等路程"
      ? `每段 6 千米，总路程÷总时间 = 12 ÷ (${fmt(6 / x)} + ${fmt(6 / y)}) ≈ ${fmt(h)} 千米/时。`
      : kind === "等时长"
        ? "各走一小时，所走路程相加，再除以 2 小时。"
        : kind === "连续倍数"
          ? `连续两期后为原来的 ${x * y} 倍。每期都乘 ${fmt(g)}，两期得到相同的总倍数。`
          : x === y
            ? "两种标签数值相等，合并后只有一种值。"
            : n === 2
              ? "两个值出现次数一样多，没有唯一众数。"
              : "众数是出现最频繁的观测值。";
  return (
    <Panel
      title="根据问题选一个代表值"
      caption="先选情境，再改变两个数。相同数值换一种含义，概括的方法也会变。"
      reset={() => {
        X(3);
        Y(6);
        mode("等路程");
        count(3);
      }}
      chart={
        <>
          <Seg label="情境" values={["等路程", "等时长", "连续倍数", "找众数"]} value={kind} set={mode} />
          <Plot
            title={unit}
            axis={b}
            xt={[1, 2]}
            xText={(i) =>
              kind === "找众数"
                ? "数值 " + [x, y][i - 1]
                : kind === "连续倍数"
                  ? "第 " + i + " 期"
                  : i === 1
                    ? "去程"
                    : "回程"
            }
            yLabel={unit}
          >
            <Bars a={b} values={q} base={1} width={0.68} />
            {q.map((v, i) => (
              <text x={b.X(i + 1)} y={b.Y(v) - 9} textAnchor="middle" key={i}>
                {fmt(v)}
              </text>
            ))}
          </Plot>
          <Meters
            items={
              metric == null
                ? [
                    ["出现次数", n + 2],
                    ["众数", x === y || n > 2 ? x : n === 2 ? "并列" : y, teal],
                  ]
                : [
                    ["算术平均数", fmt(avg), kind === "等时长" ? teal : gray],
                    ["几何平均数", fmt(g), kind === "连续倍数" ? teal : gray],
                    ["调和平均数", fmt(h), kind === "等路程" ? teal : gray],
                  ]
            }
          />
        </>
      }
      controls={
        <>
          <Range label="第一个数" value={x} set={X} min={1} max={10} />
          <Range label="第二个数" value={y} set={Y} min={1} max={10} />
          {metric == null ? (
            <Range label="第一个数的次数" min={1} max={6} value={n} set={count} />
          ) : (
            <MathLine
              value={
                kind === "等路程"
                  ? "H=\\frac{2}{1/x+1/y}"
                  : kind === "连续倍数"
                    ? "G=\\sqrt{xy}"
                    : "\\bar x=\\frac{x+y}{2}"
              }
            />
          )}
          {metric == null && <small>第二个数固定出现 2 次。</small>}
        </>
      }
      footer={<Insight>{text}</Insight>}
    />
  );
}
