import { useEffect, useMemo, useState } from "react";
import { Pause, Play, Shuffle } from "lucide-react";
import {
  axes,
  Area,
  Calc,
  curve,
  Insight,
  Legend,
  Line,
  Meters,
  Panel,
  Plot,
  Range,
  Seg,
  Select,
  amber,
  plum,
  teal,
} from "./ui.tsx";
import { seq, fmt, pct, mean, sigma, sum, normalPDF, square, distribution, type Family } from "./stats.ts";
import { bins, randomStream, samples, normalDraw, type Source } from "./simulation.ts";

export function useRuns(initial = 40, capacity = 2000, step = 10) {
  const [count, set] = useState(initial),
    [active, toggle] = useState(false);
  const [seed, S] = useState(17296);
  useEffect(() => {
    if (!active) return;
    if (count >= capacity) {
      toggle(false);
      return;
    }
    const t = setTimeout(() => set((n) => Math.min(capacity, n + step)), 110);
    return () => clearTimeout(t);
  }, [count, active, step, capacity]);
  const restart = (n = initial, fresh = false) => {
    toggle(false);
    set(n);
    if (fresh) S((s) => s + 11239);
  };
  return {
    count,
    seed,
    restart,
    controls: (
      <div className="runs">
        <button
          className="primary"
          onClick={() => {
            if (count >= capacity) set(1);
            toggle(!active);
          }}
        >
          {active ? <Pause size={16} /> : <Play size={16} />}
          {active ? "暂停" : count >= capacity ? "重新播放" : "连续抽取"}
        </button>
        <div>
          {[1, Math.min(100, step * 10)].map((k) => (
            <button
              key={k}
              disabled={count >= capacity}
              className="secondary"
              onClick={() => {
                toggle(false);
                set(Math.min(capacity, count + k));
              }}
            >
              +{k} 次
            </button>
          ))}
        </div>
        <button className="text" onClick={() => restart(1, true)}>
          <Shuffle size={16} />
          重新抽一组
        </button>
      </div>
    ),
  };
}
export function Frequency({ dice }: { dice: boolean }) {
  const { count, controls, seed, restart } = useRuns(30, 3000, 15);
  const [p, set] = useState(0.35);
  const chance = dice ? 1 / 6 : p;
  const s = useMemo(() => {
    const rng = randomStream(seed),
      data = seq(3000).map(() => (dice ? 1 + Math.floor(rng() * 6) : +(rng() < p)));
    let c = 0;
    return {
      data,
      rate: data.map((x, i) => {
        if (x === (dice ? 6 : 1)) c++;
        return c / (i + 1);
      }),
    };
  }, [seed, p, dice]);
  const v = s.rate[count - 1],
    a = axes(0, Math.max(40, count), 0, 1, 280, 550, 49, 31);
  return (
    <Panel
      title={dice ? "掷出 6 的频率会固定下来吗" : "次数增加时，频率怎样接近概率"}
      caption="曲线每向右走一步，就多观察一次。重新抽取会产生一条不同的模拟轨迹。"
      reset={() => {
        restart(30, true);
        set(0.35);
      }}
      chart={
        <>
          <Legend
            items={[
              ["累计频率", teal],
              ["理论概率", plum],
            ]}
          />
          <Plot axis={a} title="累计频率的波动" yLabel="频率" xLabel="累计试验次数">
            <line
              x1={a.left}
              x2={a.right}
              y1={a.Y(chance)}
              y2={a.Y(chance)}
              stroke={plum}
              strokeWidth={2}
              strokeDasharray="6 4"
            />
            <polyline
              points={s.rate
                .slice(0, count)
                .map((x, i) => a.X(i + 1).toFixed(1) + "," + a.Y(x).toFixed(1))
                .join(" ")}
              stroke={teal}
              fill="none"
              strokeWidth={2}
            />
            <circle cx={a.X(count)} cy={a.Y(v)} r={5} fill={teal} />
          </Plot>
          <Meters
            items={[
              ["试验次数", count],
              [dice ? "掷出 6" : "成功次数", Math.round(v * count)],
              ["当前频率", pct(v, 2), teal],
              ["理论概率", pct(chance, 2), plum],
            ]}
          />
        </>
      }
      controls={
        <>
          {!dice && (
            <Range
              label="单次成功率 p"
              min={0.05}
              max={0.95}
              step={0.05}
              value={p}
              set={(v) => {
                set(v);
                restart();
              }}
            />
          )}
          {controls}
          <p>最近 {Math.min(count, 10)} 次</p>
          <div className="draw-values">
            {s.data.slice(Math.max(0, count - 10), count).map((x, i) => (
              <b className={x === (dice ? 6 : 1) ? "accent" : ""} key={i}>
                {x}
              </b>
            ))}
          </div>
        </>
      }
      footer={
        <Insight>
          当前频率偏离理论概率 {fmt(Math.abs(v - chance), 5)}
          。次数增加时，偏差仍可能暂时变大。大数定律说的是长期趋势。
        </Insight>
      }
    />
  );
}
const defaultSource: Record<string, Source> = {
  "C03-U16": "偏态总体",
  "C04-U05": "是非结果",
  "C04-U07": "两均值之差",
  "C04-U08": "两比率之差",
  "C05-U01": "正态总体",
  "C05-U04": "0 或 2",
};
const titles: Record<string, string> = {
  "C03-U16": "偏斜的总体也能产生钟形均值分布吗",
  "C04-U01": "从十个数中重复抽样",
  "C04-U03": "分清样本量与重复次数",
  "C04-U05": "从成功次数到样本比率",
  "C04-U07": "把两组独立样本的均值相减",
  "C04-U08": "两组抽样比率之差",
  "C05-U01": "一次得到一个估计值",
  "C05-U04": "只用第一个观测，还是取样本均值",
};
export function Sampling({ id }: { id: string }) {
  const start = defaultSource[id] ?? "整数 0–9",
    binary = start === "是非结果" || start === "两比率之差",
    both = start.startsWith("两");
  const quality = id === "C05-U04",
    clt = id === "C03-U16",
    est = id === "C05-U01";
  const [source, select] = useState<Source>(start),
    [n, size] = useState(5),
    [p, P] = useState(0.4),
    [q, Q] = useState(0.65);
  const [show, format] = useState(0);
  const { count, seed, controls, restart } = useRuns(100, 3000, 20);
  const data = useMemo(() => samples(seed, source, n, p, q, 3000), [seed, source, n, p, q]);
  const { history, draws, seconds, mu, se } = data;
  const used = quality && show ? data.first : history;
  const first = used.slice(0, count),
    center = clt && show ? 0 : binary && show && !both ? mu * n : mu;
  const error = quality && show ? 1 : clt && show ? 1 : binary && show && !both ? se * n : se;
  const transform = (v: number) => (clt && show ? (v - mu) / se : binary && show && !both ? v * n : v);
  const obs = first.map(transform),
    x = draws[count - 1],
    y = seconds[count - 1];
  const quantum = binary
    ? show && !both
      ? 1
      : 1 / n
    : quality
      ? show
        ? 2
        : 2 / n
      : source === "整数 0–9" && n <= 5
        ? 1 / n
        : 0;
  const discrete = quantum > 0;
  const spread = error * 3.9;
  let min = discrete
    ? Math.floor(Math.min(...obs, center - spread) / quantum) * quantum - quantum / 2
    : Math.min(...obs, center - spread);
  let max = discrete
    ? Math.ceil(Math.max(...obs, center + spread) / quantum) * quantum + quantum / 2
    : Math.max(...obs, center + spread);
  if (discrete && binary) {
    min = both ? -1 - quantum / 2 : -quantum / 2;
    max = (show && !both ? n : 1) + quantum / 2;
  }
  if (discrete && quality) {
    min = -quantum / 2;
    max = 2 + quantum / 2;
  }
  if (discrete && source === "整数 0–9") {
    min = -quantum / 2;
    max = 9 + quantum / 2;
  }
  const classes = discrete ? Math.round((max - min) / quantum) : 28;
  const hist = bins(obs, min, max, classes),
    w = (max - min) / classes;
  const height = (x: number) => normalPDF(x, center, error) * w;
  const a = axes(min, max, 0, (Math.max(...hist) / count) * 1.12 + 0.001, 282, 560, 58, 30, 20);
  const asympt = Math.max(...hist) / count >= height(center) * 0.8 && (!quality || !show);
  const update = (k: number) => {
    size(k);
    restart(100);
  };
  const valueName =
    quality && show
      ? "第一项"
      : clt && show
        ? "标准化均值"
        : binary
          ? both
            ? "比率差"
            : show
              ? "成功次数"
              : "样本比率"
          : both
            ? "均值差"
            : "样本均值";
  const now = transform(used[count - 1]);
  const reset = () => {
    select(start);
    size(5);
    format(0);
    P(0.4);
    Q(0.65);
    restart(100, true);
  };
  const note = quality
    ? "两个估计量都无偏。第一个观测的标准误始终为 1，样本均值的标准误随 n 增大而缩小。"
    : binary
      ? "成功数除以 n 才是样本比率。理论标准误按总体成功率计算，两组独立时差的方差相加。"
      : both
        ? "两组总体均值分别为 12 与 10，标准差为 3 与 2。差的方差是 9/n + 4/n，最后开平方才是标准误。"
        : clt
          ? "偏态总体采用平均数为 1 的指数分布。随着样本量增大，标准化后的均值分布通常更接近标准正态。"
          : est
            ? "总体均值 μ 是固定的未知目标。用样本均值估计是规则，每次实际算出的数才是估计值。"
            : "增大 n 改变均值的标准误。重复次数增加只让这张模拟图更稳定。";
  return (
    <Panel
      title={titles[id]}
      caption={
        source === "整数 0–9"
          ? "每次从 0 至 9 中等概率、有放回地抽取 n 个整数。每次抽样只给图上贡献一个均值。"
          : source === "正态总体"
            ? "从均值 10、标准差 2 的正态总体抽取独立样本，每次保留一个均值。"
            : both
              ? "每次分别独立抽取 n 个观测，统计量按第一组减第二组计算。"
              : "每次抽 n 个独立观测，按同一规则计算一个数，再重复抽样。"
      }
      reset={reset}
      chart={
        <>
          <Legend
            items={[
              [valueName + "的频率", teal],
              ["理论中心", plum],
              ...(asympt ? [["正态参照", amber] as [string, string]] : []),
            ]}
          />
          <Plot axis={a} title={valueName + "的模拟分布"} xLabel={valueName} yLabel="各组频率">
            {hist.map((v, i) => (
              <rect
                key={i}
                x={a.X(min + i * w) + 0.5}
                width={Math.max(1, a.w / classes - 1)}
                y={a.Y(v / count)}
                height={(a.h * v) / count / (a.y2 - a.y1)}
                fill={now >= min + i * w && now < min + (i + 1) * w ? teal : "#97cdbd"}
              />
            ))}
            {asympt && <path d={curve(a, height)} fill="none" stroke={amber} strokeWidth="2.4" />}
            <Line a={a} x={center} dash color={plum} />
          </Plot>
          <Meters
            items={[
              ["第 " + count + " 次", fmt(now), teal],
              ["模拟均值", fmt(mean(obs))],
              ["模拟标准差", count > 1 ? fmt(sigma(obs)) : "待抽样"],
              ["理论标准误", fmt(error), plum],
            ]}
          />
          <div className="recent-sample">
            <small>{both ? "本轮第一组" : "本轮观测"}</small>
            <div className="draw-values">
              {x.map((v, i) => (
                <b key={i}>{fmt(v, 2)}</b>
              ))}
            </div>
            {both && (
              <>
                <small>本轮第二组</small>
                <div className="draw-values">
                  {y.map((v, i) => (
                    <b key={i}>{fmt(v, 2)}</b>
                  ))}
                </div>
              </>
            )}
          </div>
        </>
      }
      controls={
        <>
          {!binary && !both && !quality && !est && !clt && (
            <Select<Source>
              label="抽样总体"
              values={["整数 0–9", "偏态总体", "正态总体"]}
              value={source}
              set={(v) => {
                select(v);
                restart();
              }}
            />
          )}
          {binary && (
            <Range
              label={both ? "第一组概率 p₁" : "成功概率 p"}
              min={0.1}
              max={0.9}
              step={0.05}
              value={p}
              set={(v) => {
                P(v);
                restart();
              }}
            />
          )}
          {binary && both && (
            <Range
              label="第二组概率 p₂"
              min={0.1}
              max={0.9}
              step={0.05}
              value={q}
              set={(v) => {
                Q(v);
                restart();
              }}
            />
          )}
          {(clt || quality || (binary && !both)) && (
            <Seg
              values={[0, 1]}
              names={clt ? ["原始均值", "标准化"] : quality ? ["取均值", "取首项"] : ["比率", "成功数"]}
              value={show}
              set={format}
              label="显示统计量"
            />
          )}
          <Range label="每次样本量 n" min={1} max={50} value={n} set={update} />
          <Seg values={[1, 5, 20, 50]} value={n} label="常用样本量" set={update} />
          <Meters
            items={[
              ["累计抽样", count + " 次"],
              ["理论中心", fmt(center), plum],
            ]}
          />
          {controls}
        </>
      }
      footer={
        <>
          <Insight>{note}</Insight>
          <Calc summary="核对这一轮">
            <p>
              这一轮{both ? "第一组" : ""}的平均数为 {fmt(mean(x), 5)}
              {both ? "，第二组为 " + fmt(mean(y), 5) : ""}。本次统计量为 {fmt(now, 5)}。
            </p>
            <p>
              最近 {Math.min(count, 8)} 次得到{" "}
              {obs
                .slice(-8)
                .map((z) => fmt(z))
                .join("、")}
              。柱高是落入该组的次数除以 {count}。{asympt ? "正态参照按理论密度乘以组宽绘制。" : ""}
            </p>
          </Calc>
        </>
      }
    />
  );
}

export function FamilyPlot({ kind }: { kind: Family }) {
  const [df, set] = useState(kind === "t" ? 3 : 6),
    [df2, second] = useState(15);
  const [flip, reverse] = useState(false),
    [seed, newSeed] = useState(8172);
  const d1 = flip ? df2 : df,
    d2 = flip ? df : df2;
  const t = kind === "t",
    chi = kind === "χ²",
    f = kind === "F";
  const dist = distribution(kind, d1, d2),
    norm = distribution("z");
  const right = t ? 5 : chi ? Math.ceil(dist.q(0.995)) : Math.min(14, Math.ceil(dist.q(0.987)));
  const peak = t
    ? 0.46
    : chi
      ? Math.min(0.62, dist.pdf(Math.max(0.01, df - 2)) * 1.28)
      : Math.min(1.49, dist.pdf(Math.max(0.01, (((d1 - 2) / d1) * d2) / (d2 + 2))) * 1.27);
  const a = axes(t ? -5 : 0, right, 0, peak, 290, 550, 54, 30);
  const x = dist.q(0.95);
  const [s1, s2] = useMemo(() => {
    const rng = randomStream(seed);
    return [seq(df).map(() => normalDraw(rng)), seq(df2).map(() => normalDraw(rng))];
  }, [df, df2, seed]);
  const val1 = sum(s1.map(square)),
    val2 = sum(s2.map(square));
  const F = val1 / df / (val2 / df2);
  return (
    <Panel
      title={t ? "自由度增加，t 曲线怎样靠近正态" : chi ? "把独立标准正态量平方后相加" : "交换两个方差的位置"}
      caption={
        t
          ? "试着把自由度从 1 调到 30，注意尾部和临界点。"
          : chi
            ? "每增加一个独立标准正态量，就增加一个自由度。"
            : "分子与分母各来自一个独立的标准化方差。"
      }
      reset={() => {
        set(t ? 3 : 6);
        second(15);
        reverse(false);
        newSeed(8172);
      }}
      chart={
        <>
          <Legend
            items={[
              [kind + " 分布", teal],
              ["右尾 5%", plum],
              ...(t ? [["标准正态", amber] as [string, string]] : []),
            ]}
          />
          <Plot axis={a} title={kind + " 密度曲线"} yLabel="密度" xLabel={kind}>
            <Area a={a} fn={dist.pdf} from={x} to={a.x2} color={plum} opacity={0.36} />
            <path d={curve(a, dist.pdf)} fill="none" stroke={teal} strokeWidth={3} />
            {t && (
              <path d={curve(a, norm.pdf)} fill="none" stroke={amber} strokeDasharray="6 5" strokeWidth={2} />
            )}
            <Line a={a} x={x} dash color={plum} />
          </Plot>
          <Meters
            items={[
              ["自由度", f ? d1 + "，" + d2 : df],
              ["上侧 5% 临界值", fmt(x, 4), plum],
              t
                ? ["方差", df > 2 ? fmt(df / (df - 2)) : "不存在"]
                : chi
                  ? ["期望", df]
                  : ["期望", d2 > 2 ? fmt(d2 / (d2 - 2)) : "不存在"],
            ]}
          />
          {chi && (
            <div className="draw-values">
              {s1.map((v, i) => (
                <b key={i}>{fmt(v, 2)}²</b>
              ))}
            </div>
          )}
          {f && (
            <p>
              模拟值为 {fmt(flip ? 1 / F : F, 4)}。将分子和分母调换后为 {fmt(flip ? F : 1 / F, 4)}。
            </p>
          )}
        </>
      }
      controls={
        <>
          <Range label={f ? "第一组自由度" : "自由度"} value={df} set={set} min={f ? 2 : 1} max={t ? 60 : 30} />
          {t && <Seg values={[1, 2, 10, 30]} value={df} set={set} label="常用自由度" />}
          {f && (
            <>
              <Range label="第二组自由度" min={2} max={40} value={df2} set={second} />
              <Seg
                values={[0, 1]}
                names={["第一组在上", "第二组在上"]}
                label="分子"
                value={Number(flip)}
                set={(v) => reverse(!!v)}
              />
            </>
          )}
          {chi && <Meters items={[["平方和", fmt(val1), teal]]} />}
          {!t && (
            <button className="secondary" onClick={() => newSeed((s) => s + 1943)}>
              再模拟一次
            </button>
          )}
          {t && <p>独立正态样本的均值用样本标准差标准化时，样本量 n = {df + 1}。</p>}
        </>
      }
      footer={
        <Insight>
          {t
            ? "小自由度的 t 分布尾部更厚。自由度 1 时期望不存在，自由度不超过 2 时没有有限方差。"
            : chi
              ? "这组标准正态数的平方和是一次卡方观测。若先用样本均值估计中心，残差平方和只有 n−1 个自由度。"
              : "F 的分布由有顺序的两个自由度决定。取倒数后交换两个自由度。"}{" "}
          图示截取主要区域，尾部数值由完整分布计算。
        </Insight>
      }
    />
  );
}
