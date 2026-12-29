import { useState } from "react";
import { Dices, Shuffle } from "lucide-react";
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
  gray,
  plum,
  teal,
  useDrag,
} from "./ui.tsx";
import {
  seq,
  fmt,
  pct,
  hyper,
  mean,
  sum,
  clamp,
  normalPDF,
  normalCDF,
  binomialPMF,
  poissonPMF,
  exactBinomial,
} from "./stats.ts";
import { shuffle } from "./field.tsx";

export function Dice({ start = false }: { start?: boolean }) {
  const [limit, set] = useState(start ? 3 : 7),
    [kind, mode] = useState(start ? "自选" : "恰好"),
    [picks, pick] = useState([1, 6]),
    [last, show] = useState(-1);
  const pairs = seq(36).map((i) => [Math.floor(i / 6) + 1, (i % 6) + 1]);
  const hit = (v: number, i: number) =>
    kind === "自选"
      ? picks.includes(i)
      : kind === "不超过"
        ? v <= limit
        : kind === "至少"
          ? v >= limit
          : v === limit;
  const cells = pairs.map(([a, b], i) => hit(a + b, i)),
    counts = cells.filter(Boolean).length;
  const values = seq(11).map((i) => pairs.filter(([a, b]) => a + b === i + 2).length / 36);
  const a = axes(1.5, 12.5, 0, 0.2, 225, 465, 50, 29);
  const mark = (i: number) => {
    const [x, y] = pairs[i];
    set(x + y);
    show(i);
    if (kind === "自选") pick(picks.includes(i) ? picks.filter((v) => v !== i) : picks.concat(i));
  };
  return (
    <Panel
      title={start ? "一个事件包含几个结果" : "为什么两枚骰子的和不是等可能的"}
      caption="行表示第一枚，列表示第二枚。每格是一个等可能的有序结果。点按格子更改事件。"
      reset={() => {
        set(start ? 3 : 7);
        mode(start ? "自选" : "恰好");
        pick([1, 6]);
        show(-1);
      }}
      chart={
        <>
          <div className="dice-grid">
            <span>点数</span>
            {seq(6).map((k) => (
              <b key={k}>{k + 1}</b>
            ))}
            {seq(6).map((i) => [
              <b key={"h" + i}>{i + 1}</b>,
              ...seq(6).map((j) => {
                const k = i * 6 + j;
                return (
                  <button
                    key={k}
                    className={last === k ? "just" : ""}
                    aria-label={"第一枚 " + (i + 1) + "，第二枚 " + (j + 1) + "，和为 " + (i + j + 2)}
                    aria-pressed={cells[k]}
                    onClick={() => mark(k)}
                  >
                    {i + j + 2}
                  </button>
                );
              }),
            ])}
          </div>
          <Meters
            items={[
              ["事件内", counts + " 格", teal],
              ["事件外", 36 - counts + " 格"],
              ["概率", counts + " / 36 ≈ " + fmt(counts / 36, 4), plum],
            ]}
          />
        </>
      }
      controls={
        <>
          <Select label="点数和的条件" values={["恰好", "不超过", "至少", "自选"]} value={kind} set={mode} />
          {kind !== "自选" ? (
            <Range label="点数和" value={limit} set={set} min={2} max={12} />
          ) : (
            <button className="secondary" onClick={() => pick([])}>
              清空所选格子
            </button>
          )}
          {last >= 0 && (
            <p>
              点中 ({pairs[last].join(", ")})，点数和为 {sum(pairs[last])}。
            </p>
          )}
          <button
            className="primary"
            onClick={() => {
              const k = Math.floor(Math.random() * 36);
              show(k);
            }}
          >
            <Dices size={17} />
            掷一次
          </button>
          {last >= 0 && <p aria-live="polite">橙框{cells[last] ? "落在事件内。" : "没有落入事件。"}</p>}
        </>
      }
      footer={
        <>
          <Insight>
            {kind === "自选"
              ? "掷骰的样本空间有 36 个有序结果。用自选格组成任意事件，观察事件和补事件的概率之和。"
              : "同一条斜线上的点数和相同。和为 7 有 6 种结果，和为 2 只有 1 种。"}
          </Insight>
          <Calc summary="查看各点数和的概率图" open={!start}>
            <Plot
              axis={a}
              xt={seq(11).map((k) => k + 2)}
              title="点数和的概率质量"
              yLabel="概率"
              xLabel="点数和"
            >
              <Bars
                a={a}
                values={values}
                base={2}
                mark={(x) => hit(x, -1)}
                choose={(x) => {
                  mode("恰好");
                  set(x);
                }}
              />
            </Plot>
          </Calc>
        </>
      }
    />
  );
}

export function Events() {
  const [overlap, adjust] = useState(2),
    [event, select] = useState("A ∪ B");
  const total = 12,
    k = overlap,
    left = 6 - k,
    right = 4 - k;
  const match = seq(total).map((i) => {
    const A = i < 6,
      B = i >= left && i < left + 4;
    return {
      i,
      A,
      B,
      selected: event === "A ∪ B" ? A || B : event === "A ∩ B" ? A && B : event === "A | B" ? A && B : !A,
    };
  });
  const cond = event === "A | B",
    num = match.filter((x) => x.selected).length,
    den = cond ? 4 : 12;
  return (
    <Panel
      title="固定两个事件的大小，改变交集"
      caption="12 个等可能结果中，A 占 6 个，B 占 4 个。调节有多少个结果同时属于 A 和 B。"
      reset={() => {
        adjust(2);
        select("A ∪ B");
      }}
      chart={
        <>
          <svg viewBox="0 0 530 230" className="plot" role="img" aria-label="集合在十二个等可能点上的重叠">
            <rect
              x={17}
              y={22}
              width={6 * 41 - 4}
              height={121}
              rx="14"
              stroke={teal}
              strokeWidth={2}
              fill="#e6f5ed"
            />
            <rect
              x={17 + left * 41}
              y={69}
              width={4 * 41 - 4}
              height={116}
              rx="14"
              stroke={plum}
              strokeWidth={2}
              fill="#d8cef8"
              opacity=".65"
            />
            <text x={29} y={48} style={{ fill: teal, fontWeight: 600 }}>
              A · 6
            </text>
            <text x={31 + left * 41} y={172} style={{ fill: plum, fontWeight: 600 }}>
              B · 4
            </text>
            {match.map((t) => (
              <g key={t.i} opacity={cond && !t.B ? 0.24 : 1}>
                <circle
                  cx={35 + 41 * t.i}
                  cy={104}
                  r="15"
                  stroke="#b3c8c0"
                  fill={t.selected ? teal : "white"}
                />
                <text
                  x={35 + 41 * t.i}
                  y={109}
                  textAnchor="middle"
                  style={{ fill: t.selected ? "white" : teal }}
                >
                  {t.i + 1}
                </text>
              </g>
            ))}
            <text x="265" y="219" textAnchor="middle">
              深色点表示{cond ? "限定到 B 后仍满足 A" : "所选事件中的结果"}
            </text>
          </svg>
          <Meters
            items={[
              ["仅 A", left],
              ["两者都有", k, plum],
              ["仅 B", right],
              ["都没有", 2 + k],
            ]}
          />
        </>
      }
      controls={
        <>
          <Seg
            values={["A ∪ B", "A ∩ B", "A | B", "非 A"]}
            value={event}
            set={select}
            label="选择事件"
            showLabel
          />
          <Range label="重叠点数" value={k} set={adjust} min={0} max={4} />
          <Meters items={[["当前概率", num + " / " + den + " ≈ " + fmt(num / den), teal]]} />
          <button className="secondary" onClick={() => adjust(2)}>
            使 A、B 独立
          </button>
        </>
      }
      footer={
        <Insight>
          {cond ? "已知 B 后，分母只含 4 个结果。" : "并集个数等于 6 + 4 − " + k + " = " + (10 - k) + "。"}
          {k === 2
            ? "此时 P(A∩B) = P(A)P(B) = 1/6，两个事件独立。"
            : k === 0
              ? "A、B 不相交。知道 B 发生，就排除了 A，它们不独立。"
              : "此时 P(A∩B) 与 P(A)P(B) 不相等。"}
        </Insight>
      }
    />
  );
}
export function Winnings() {
  const [p, set] = useState(0.5),
    [fund, money] = useState(80),
    [path, select] = useState(2);
  const chances = [p * p, p * (1 - p), (1 - p) * p, (1 - p) ** 2],
    win = 1 - chances[3];
  return (
    <Panel
      title="五局三胜，打到 2∶1 暂停"
      caption="A 已赢两局，B 已赢一局。点选假想的后两局，看谁最后获胜。"
      reset={() => {
        set(0.5);
        money(80);
        select(2);
      }}
      chart={
        <>
          <div className="branch-grid">
            {["AA", "AB", "BA", "BB"].map((v, i) => (
              <button key={i} aria-pressed={path === i} onClick={() => select(i)}>
                <span>A　B　A</span>
                <b>{v.split("").join("　")}</b>
                <span>{pct(chances[i])}</span>
                <b>{i === 3 ? "B" : "A"} 胜</b>
              </button>
            ))}
          </div>
          <p>
            {path < 2
              ? "A 在第 4 局已经赢了，补记第 5 局是为了列全路径。"
              : path === 2
                ? "B 追成平局后，最后一局 A 胜。"
                : "B 必须连胜两局才能反超。"}
          </p>
          <div className="split">
            <i style={{ width: pct(win, 4) }} />
          </div>
          <Meters
            items={[
              ["A 期望所得", fmt(fund * win, 2), teal],
              ["B 期望所得", fmt(fund * (1 - win), 2), plum],
            ]}
          />
        </>
      }
      controls={
        <>
          <Range label="A 每局胜率" value={p} set={set} min={0.1} max={0.9} step={0.05} display={pct(p)} />
          <Range label="总分数" value={fund} set={money} min={20} max={200} step={10} />
          <MathLine value="P(W_A)=1-(1-p)^2" />
        </>
      }
      footer={
        <Insight>
          假设各局独立，A 最终获胜的概率为 {pct(win, 2)}。按每条路径的概率给所得加权，才是当前的期望价值。
        </Insight>
      }
    />
  );
}
export function Affine() {
  const [a, scale] = useState(1),
    [b, shift] = useState(0),
    [width, set] = useState(1);
  const x = [5 - width, 5 + width],
    y = x.map((v) => a * v + b);
  const ax = axes(-38, 38, 0, 3, 216);
  return (
    <Panel
      title="平移和缩放怎样改变方差"
      caption="X 等可能取两个值。上排是 X，下排是 Y = aX + b。"
      reset={() => {
        scale(1);
        shift(0);
        set(1);
      }}
      chart={
        <>
          <Plot axis={ax} title="变换前后的均值和两点离差" yt={[1, 2]} yText={(v) => (v === 2 ? "X" : "Y")}>
            {[x, y].map((z, i) => (
              <g key={i}>
                <line
                  x1={ax.X(z[0])}
                  x2={ax.X(z[1])}
                  y1={ax.Y(2 - i)}
                  y2={ax.Y(2 - i)}
                  stroke={i ? plum : teal}
                  strokeWidth={4}
                  opacity=".4"
                />
                {z.map((v, j) => (
                  <circle key={j} cx={ax.X(v)} cy={ax.Y(2 - i)} r="8" fill={i ? plum : teal} />
                ))}
                <text x={ax.X(mean(z))} y={ax.Y(2 - i) - 18} textAnchor="middle">
                  {z.join("，")}
                </text>
              </g>
            ))}
          </Plot>
          <GridTable
            head={["变量", "期望", "方差"]}
            rows={[
              ["X", 5, width ** 2],
              ["Y", a * 5 + b, (a * width) ** 2],
            ]}
          />
        </>
      }
      controls={
        <>
          <Seg
            values={[1, 4]}
            value={width}
            set={set}
            names={["4 与 6", "1 与 9"]}
            label="原始取值"
            showLabel
          />
          <Range label="倍数 a" min={-3} max={3} value={a} set={scale} />
          <Range label="平移 b" min={-10} max={10} value={b} set={shift} />
        </>
      }
      footer={
        <Insight>
          平移会同时移动每个点和中心。方差只随 a² 改变，Var(Y) = {a * a} × {width ** 2} = {(a * width) ** 2}。
        </Insight>
      }
    />
  );
}

export function Normal({ mode = 13 }: { mode?: number }) {
  const simple = mode === 6;
  const [mu, M] = useState(0),
    [sd, S] = useState(1),
    [low, L] = useState(simple ? 0.1 : -1),
    [high, H] = useState(simple ? 0.3 : 1);
  const [cdf, C] = useState(false);
  const b = axes(
    simple ? -0.1 : Math.min(-6, Math.floor(mu - 3 * sd), Math.floor(low)),
    simple ? 0.6 : Math.max(6, Math.ceil(mu + 3 * sd), Math.ceil(high)),
    0,
    cdf ? 1.06 : simple ? 2.45 : Math.max(0.5, 0.45 / sd),
    298,
    555,
    55,
    32,
  );
  const F = (x: number) => (simple ? clamp(x * 2, 0, 1) : normalCDF(x, mu, sd));
  const f = (x: number) => (simple ? (x >= 0 && x <= 0.5 ? 2 : 0) : normalPDF(x, mu, sd));
  const p = F(high) - F(low);
  const drag = useDrag((i, x) => {
    const v = Number(b.x(x).toFixed(simple ? 2 : 1));
    if (i === 0) L(Math.min(v, high));
    else H(Math.max(v, low));
  });
  const reset = () => {
    M(0);
    S(1);
    L(simple ? 0.1 : -1);
    H(simple ? 0.3 : 1);
    C(false);
  };
  const overlay = [low, high].map((x, i) => (
    <g key={i} {...drag.bind(i)}>
      <rect x={b.X(x) - 13} y={b.top} width={26} height={b.h} fill="transparent" />
      <circle cx={b.X(x)} cy={b.base} r="8" fill={i ? plum : teal} strokeWidth="2" stroke="white" />
    </g>
  ));
  return (
    <Panel
      title={simple ? "密度的高度和面积" : "正态曲线下的区间概率"}
      caption="拖动两条竖线改变区间。切换到累积分布，用两个端点的纵坐标相减。"
      reset={reset}
      chart={
        <>
          <Seg
            values={[0, 1]}
            value={Number(cdf)}
            set={(v) => C(!!v)}
            label="曲线"
            names={["概率密度 f(x)", "累积分布 F(x)"]}
          />
          <Plot
            axis={b}
            title={cdf ? "累积概率" : "密度与面积"}
            overlay={overlay}
            yLabel={cdf ? "F(x)" : "f(x)"}
            xLabel={simple ? "长度（cm）" : "x"}
          >
            {!cdf && <Area a={b} fn={f} from={low} to={high} color={teal} opacity={0.23} />}
            {!simple && <Line a={b} x={mu} color={gray} dash width={1.4} />}
            <path
              d={curve(b, cdf ? F : f, b.x1, b.x2, simple ? 700 : 210)}
              stroke={teal}
              strokeWidth="3"
              fill="none"
            />
            {[low, high].map((x, i) => (
              <g key={i}>
                <Line a={b} x={x} color={i ? plum : teal} dash />
                {cdf && (
                  <>
                    <line
                      x1={b.left}
                      x2={b.X(x)}
                      y1={b.Y(F(x))}
                      y2={b.Y(F(x))}
                      stroke={i ? plum : teal}
                      strokeDasharray="5 4"
                    />
                    <circle cx={b.X(x)} cy={b.Y(F(x))} r={5} fill={i ? plum : teal} />
                  </>
                )}
              </g>
            ))}
          </Plot>
          <Meters
            items={[
              ["左端累计", fmt(F(low), 4)],
              ["右端累计", fmt(F(high), 4)],
              ["区间概率", pct(p, 3), teal],
            ]}
          />
        </>
      }
      controls={
        <>
          {!simple && (
            <>
              <Range label="均值 μ" value={mu} min={-3} max={3} step={0.1} set={M} />
              <Range label="标准差 σ" value={sd} min={0.4} max={2.5} step={0.1} set={S} />
            </>
          )}
          <Range label="左端 a" value={low} min={b.x1} max={high} step={simple ? 0.01 : 0.1} set={L} />
          <Range label="右端 b" value={high} min={low} max={b.x2} step={simple ? 0.01 : 0.1} set={H} />
          {!simple ? (
            <div>
              <span className="control-title">以均值为中心取区间</span>
              <div className="seg">
                {[1, 2, 3].map((k) => (
                  <button
                    key={k}
                    onClick={() => {
                      L(+(mu - k * sd).toFixed(2));
                      H(+(mu + k * sd).toFixed(2));
                    }}
                  >
                    ±{k}σ
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button
              className="secondary"
              onClick={() => {
                L(0.25);
                H(0.25);
              }}
            >
              把区间缩成一个点
            </button>
          )}
        </>
      }
      footer={
        <>
          <Insight>
            {simple
              ? "均匀分布在 [0, 0.5] 上的密度是 2。高度可以超过 1，面积始终不超过 1。"
              : "灰虚线是均值。增大 σ，曲线会变矮变宽。图窗外仍有尾部，整条曲线的面积为 1。"}
            {low === high ? "区间宽度为 0，概率也为 0。" : ""}
          </Insight>
          <Calc summary={simple ? "核对面积" : "标准化并核对概率"}>
            {!simple && (
              <p>
                z = (x − μ) / σ。左端 z 为 {fmt((low - mu) / sd)}，右端 z 为 {fmt((high - mu) / sd)}。
              </p>
            )}
            <p>
              P(a &lt; X ≤ b) = F(b) − F(a) ≈ {fmt(F(high), 5)} − {fmt(F(low), 5)} ≈ {fmt(p, 5)}。
            </p>
          </Calc>
        </>
      }
    />
  );
}
export function MassDensity() {
  const [mode, choose] = useState("离散"),
    [x, set] = useState(3),
    discrete = mode === "离散";
  const density = (v: number) => normalPDF(v, 3, 1);
  const b = axes(-0.5, 6.5, 0, 0.5, 280, 540, 48, 28);
  const values = seq(7).map((i) => binomialPMF(i, 6, 0.5));
  const point = discrete ? values[x] : 0;
  const cumulative = discrete ? sum(values.slice(0, x + 1)) : normalCDF(x, 3, 1);
  return (
    <Panel
      title="同一个阈值，读出三种不同的量"
      caption="比较二项分布 B(6, 0.5) 和正态分布 N(3, 1)，检查点值和累计量的区别。"
      chart={
        <>
          <Plot axis={b} title="点概率与密度" xt={seq(7)} yLabel={discrete ? "概率质量" : "密度"}>
            {discrete ? (
              <Bars a={b} values={values} mark={(i) => i <= x} choose={set} />
            ) : (
              <>
                <Area a={b} fn={density} from={-0.5} to={x} color={teal} />
                <path d={curve(b, density)} fill="none" stroke={teal} strokeWidth="3" />
              </>
            )}
            <Line a={b} x={x} color={plum} dash />
          </Plot>
          <Meters
            items={[
              [discrete ? "概率质量" : "密度高度", fmt(discrete ? point : density(x), 4)],
              ["P(X = x)", fmt(point, 4), plum],
              ["P(X ≤ x)", fmt(cumulative, 4), teal],
            ]}
          />
        </>
      }
      controls={
        <>
          <Seg label="变量取值" values={["离散", "连续"]} value={mode} set={choose} />
          <Range label="阈值 x" value={x} min={0} max={6} set={set} />
        </>
      }
      footer={
        <Insight>
          {discrete
            ? "每根柱的高度都是对应整数的概率。累积概率是从最小值加到当前值。"
            : "密度值不是点概率。连续变量准确等于某一点的概率为 0，累计量由曲线下的面积给出，计算包含图外尾部。"}
        </Insight>
      }
    />
  );
}

export function CountLaw({ kind }: { kind: number }) {
  const inv = kind === 10,
    poisson = kind === 11,
    compare = kind === 14;
  const [n, N] = useState(inv || poisson ? 100 : compare ? 30 : 10);
  const [p, P] = useState(inv || poisson ? 0.0056 : 0.5);
  const [k, K] = useState(inv || poisson ? 2 : compare ? 15 : 5);
  const [method, change] = useState(inv || poisson ? "至少" : "恰好");
  const [goal, setGoal] = useState(0.95),
    [approx, select] = useState(compare ? "正态" : "泊松");
  const mu = n * p,
    sd = Math.sqrt(mu * (1 - p)),
    maxN = inv ? 4700 : compare || poisson ? 200 : 40;
  const last = Math.min(n, Math.max(k, Math.ceil(mu + 4.5 * sd), Math.min(9, n))),
    first = Math.max(0, Math.min(k, Math.floor(mu - 4.5 * sd)));
  const from = last - first > 80 ? Math.max(0, Math.floor(mu - 4 * sd)) : first;
  const to = last - first > 80 ? Math.min(n, Math.ceil(mu + 4 * sd)) : last;
  const v = seq(to - from + 1).map((i) => binomialPMF(i + from, n, p));
  const type = method === "恰好" ? 0 : method === "至少" ? 1 : -1;
  const active = (x: number) => (type > 0 ? x >= k : type < 0 ? x <= k : x === k);
  const exact = type === 0 ? binomialPMF(k, n, p) : exactBinomial(k, n, p, type > 0 ? "右尾" : "左尾");
  const norm = (x: number) => normalCDF(x, mu, sd);
  const approxNormal =
    type === 0 ? norm(k + 0.5) - norm(k - 0.5) : type < 0 ? norm(k + 0.5) : normalCDF(mu - k + 0.5, 0, sd);
  const pois =
    type === 0
      ? poissonPMF(k, mu)
      : type < 0
        ? sum(seq(k + 1).map((i) => poissonPMF(i, mu)))
        : sum(seq(Math.max(55, Math.ceil(mu + 13 * Math.sqrt(mu)) + 30)).map((i) => poissonPMF(i + k, mu)));
  const approxVal = approx === "泊松" ? pois : approxNormal;
  const plotN = approx === "正态";
  const approxPoints = v.map((_, i) =>
    plotN ? norm(from + i + 0.5) - norm(from + i - 0.5) : poissonPMF(from + i, mu),
  );
  const bound = Math.log1p(-goal) / Math.log1p(-p);
  const minimum = Math.max(1, Math.ceil(bound - 1e-11));
  const b = axes(from - 0.6, to + 0.6, 0, Math.max(...v, ...approxPoints) * 1.18, 284, 550, 60, 35, 29);
  const updateN = (x: number) => {
    N(x);
    K(Math.min(k, x));
  };
  const reset = () => {
    N(inv || poisson ? 100 : compare ? 30 : 10);
    P(inv || poisson ? 0.0056 : 0.5);
    K(inv || poisson ? 2 : compare ? 15 : 5);
    setGoal(0.95);
    change(inv || poisson ? "至少" : "恰好");
    select(compare ? "正态" : "泊松");
  };
  return (
    <Panel
      title={
        inv
          ? "从补事件反求最小样本量"
          : poisson
            ? "用同一均值比较二项与泊松"
            : compare
              ? "三种分布可以有多接近"
              : "独立重复 n 次，成功几次"
      }
      caption={
        inv
          ? "例 3.4 的单次概率为 0.0056。先看至少两次，再按下方目标反求至少一次。"
          : "实心柱表示符合条件的结果。调整 n、p、k，观察分布中心和尾部。"
      }
      reset={reset}
      chart={
        <>
          <Legend
            items={[
              [method + " " + k + " 次", teal],
              ["其他次数", "#bfd7d1"],
              ...(compare || poisson ? [[approx + "近似", plum] as [string, string]] : []),
            ]}
          />
          <Plot
            axis={b}
            title="二项概率与近似"
            yLabel="概率"
            xt={to - from <= 12 ? seq(to - from + 1).map((i) => from + i) : undefined}
            xLabel="成功次数 x"
          >
            <Bars a={b} base={from} values={v} mark={active} choose={K} />
            {(compare || poisson) && (
              <>
                <polyline
                  points={approxPoints.map((w, i) => [b.X(from + i), b.Y(w)].join(",")).join(" ")}
                  fill="none"
                  stroke={plum}
                  strokeWidth="2.5"
                />
                {approxPoints.map((w, i) => (
                  <circle key={i} cx={b.X(from + i)} cy={b.Y(w)} fill={plum} r={2.6} />
                ))}
              </>
            )}
          </Plot>
          <Meters
            items={[
              ["二项精确概率", fmt(exact, 6), teal],
              ...(compare || poisson
                ? [[approx + "近似", fmt(approxVal, 6), plum] as [string, string, string]]
                : []),
              ["均值 np", fmt(mu, 4)],
              ["二项方差", fmt(mu * (1 - p), 4)],
            ]}
          />
          {(from > 0 || to < n) && (
            <small>
              图示 {from} 至 {to} 次的主要区域，数值按完整事件计算。
            </small>
          )}
        </>
      }
      controls={
        <>
          <Range label="总次数 n" value={n} min={1} max={maxN} set={updateN} />
          <Range
            label="成功概率 p"
            value={p}
            min={inv || poisson ? 0.001 : 0.01}
            max={inv || poisson ? 0.05 : 0.99}
            step={inv || poisson ? 0.0001 : 0.01}
            set={P}
          />
          <Seg label="事件条件" values={["恰好", "至少", "至多"]} value={method} set={change} />
          <Range label="次数 k" value={k} min={0} max={n} set={K} />
          {compare && <Seg label="叠加近似" values={["正态", "泊松"]} value={approx} set={select} showLabel />}
          {inv && (
            <>
              <Range
                label="至少一次的目标概率"
                value={goal}
                min={0.5}
                max={0.99}
                step={0.01}
                display={pct(goal)}
                set={setGoal}
              />
              <button
                className="secondary"
                onClick={() => {
                  change("至少");
                  K(1);
                  N(minimum);
                }}
              >
                代入最少 {minimum} 次
              </button>
            </>
          )}
          {kind === 9 && (
            <button
              className="secondary"
              onClick={() => {
                N(1);
                K(1);
              }}
            >
              只做一次 · 两点分布
            </button>
          )}
        </>
      }
      footer={
        <>
          <Insight>
            {inv
              ? `至少一次要求 1 − (1−p)ⁿ ≥ ${fmt(goal)}。下界 ${fmt(bound, 4)} 向上取整为 ${minimum}。取 ${minimum - 1} 次时为 ${pct(-Math.expm1((minimum - 1) * Math.log1p(-p)), 5)}，取 ${minimum} 次时为 ${pct(-Math.expm1(minimum * Math.log1p(-p)), 5)}。`
              : poisson || compare
                ? plotN
                  ? "用均值 np 和方差 np(1−p) 的正态分布，在整数两侧各留半个单位算面积。p 靠近边界且 n 小时近似可能很差。"
                  : "保持 λ = np。单次概率较小且次数多时，泊松概率点通常更接近二项柱。紫色连线只帮助比较离散概率。"
                : "每次只有两种可能，各次独立且成功率相同。n = 1 时，成功数只能是 0 或 1。"}
          </Insight>
          <Calc>
            <MathLine value={"P(X=j)=\\binom{n}{j}p^j(1-p)^{n-j}"} />
            <p>
              {type > 0
                ? "把从 k 到 n 的概率相加，等价于 1 减去从 0 到 k−1 的概率和。"
                : type < 0
                  ? "从 0 加到 k，包含端点 k。"
                  : "只取 j = k 这一项。"}
            </p>
            {inv && <MathLine value={"n\\ge\\frac{\\log(1-\\text{goal})}{\\log(1-p)}"} />}
          </Calc>
        </>
      }
    />
  );
}

export function Urn() {
  const [K, setK] = useState(7),
    [n, size] = useState(5),
    [k, pick] = useState(2),
    [replace, back] = useState(0);
  const [draw, record] = useState<number[]>([]);
  const N = 10,
    p = K / N,
    lo = Math.max(0, n - (N - K)),
    hi = Math.min(K, n);
  const mass = seq(n + 1).map((i) => (replace ? binomialPMF(i, n, p) : hyper(i, N, K, n)));
  const b = axes(-0.5, n + 0.5, 0, Math.max(...mass) * 1.18, 205, 520, 52, 31);
  const sample = () =>
    record(replace ? seq(n).map(() => Math.floor(N * Math.random())) : shuffle(seq(N)).slice(0, n));
  const clear = () => {
    record([]);
  };
  return (
    <Panel
      title="抽走一张，下一张的概率会变吗"
      caption="10 张卡片中有一部分带标记。观察放回与不放回两种方式下，抽中标记的个数分布。"
      reset={() => {
        setK(7);
        size(5);
        pick(2);
        back(0);
        clear();
      }}
      chart={
        <>
          <div className="urn">
            {seq(10).map((i) => (
              <span key={i} className={(i < K ? "success " : "") + (draw.includes(i) ? "sampled" : "")}>
                {i + 1}
                {draw.includes(i) && <b>×{draw.filter((v) => v === i).length}</b>}
              </span>
            ))}
          </div>
          <p aria-live="polite">
            {draw.length
              ? "抽出编号 " +
                draw.map((i) => i + 1).join("、") +
                "，其中带标记 " +
                draw.filter((i) => i < K).length +
                " 张。"
              : "绿色代表带标记。橙色边框与次数显示本轮抽到的卡片。"}
          </p>
          <Plot axis={b} title="抽中的标记数概率" xt={seq(n + 1)} xLabel="抽中的标记数" yLabel="概率">
            <Bars a={b} values={mass} mark={(i) => i === k} choose={pick} />
          </Plot>
          <Meters
            items={[
              ["恰有 " + k + " 张", fmt(mass[k], 5), teal],
              ["可能取值", (replace ? 0 : lo) + " – " + (replace ? n : hi)],
              ["期望", fmt(n * p)],
            ]}
          />
        </>
      }
      controls={
        <>
          <Seg
            values={[0, 1]}
            names={["不放回", "放回"]}
            label="抽法"
            value={replace}
            set={(v) => {
              back(v);
              clear();
            }}
          />
          <Range
            label="带标记张数 K"
            value={K}
            set={(v) => {
              setK(v);
              clear();
            }}
            min={1}
            max={9}
          />
          <Range
            label="抽取张数 n"
            value={n}
            set={(v) => {
              size(v);
              pick(Math.min(v, k));
              clear();
            }}
            min={1}
            max={10}
          />
          <Range label="标记数 k" value={k} set={pick} min={0} max={n} />
          <button className="primary" onClick={sample}>
            <Shuffle size={17} />
            抽一组
          </button>
        </>
      }
      footer={
        <>
          <Insight>
            {replace
              ? "每次放回后，下一次仍按 K / 10 抽取，可以用二项分布。"
              : `不放回时最多抽到 ${hi} 张，至少抽到 ${lo} 张。${k < lo || k > hi ? "当前 k 不可能出现，概率为 0。" : "端点也是可能的结果。"}`}
          </Insight>
          <Calc>
            <MathLine
              value={
                replace
                  ? `\\binom{${n}}{${k}}(${p})^{${k}}(1-${p})^{${n - k}}`
                  : `\\frac{\\binom{${K}}{${k}}\\binom{${10 - K}}{${n - k}}}{\\binom{10}{${n}}}`
              }
            />
            <p>
              方差为 {fmt(n * p * (1 - p) * (replace ? 1 : (N - n) / (N - 1)), 5)}。不放回时增加有限总体修正因子
              (N−n)/(N−1)。
            </p>
          </Calc>
        </>
      }
    />
  );
}
