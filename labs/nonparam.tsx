import { useState } from "react";
import {
  axes,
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
  amber,
  gray,
  mint,
  plum,
  teal,
} from "./ui.tsx";
import {
  seq,
  fmt,
  pct,
  sum,
  fitRatio,
  table2x2,
  mcnemar,
  hyper,
  signedRankExact,
  kruskal,
  rankSumExact,
} from "./stats.ts";
import { HR, signs, yields } from "./data.ts";

function Counts({
  names,
  obs,
  expected,
  parts,
}: {
  names: string[];
  obs: number[];
  expected: number[];
  parts: number[];
}) {
  const a = axes(-0.5, names.length - 0.5, 0, Math.max(...obs, ...expected) * 1.13, 254, 490, 55, 27, 15);
  return (
    <>
      <Legend
        items={[
          ["观察频数", teal],
          ["理论频数", amber],
        ]}
      />
      <Plot title="每类观察频数和理论频数" axis={a} xt={seq(obs.length)} xText={(i) => names[i]} yLabel="频数">
        {obs.map((o, i) => (
          <g key={i}>
            <rect
              x={a.X(i - 0.28)}
              width={(a.w * 0.56) / names.length}
              height={a.base - a.Y(o)}
              y={a.Y(o)}
              fill={teal}
              opacity=".85"
              rx={4}
            />
            <line
              x1={a.X(i - 0.35)}
              x2={a.X(i + 0.35)}
              y1={a.Y(expected[i])}
              y2={a.Y(expected[i])}
              stroke={amber}
              strokeWidth={3}
            />
            <text x={a.X(i)} y={a.Y(Math.max(o, expected[i])) - 7} textAnchor="middle">
              {o}
            </text>
          </g>
        ))}
      </Plot>
      <GridTable
        head={["类别", "观察 O", "期望 E", "偏差 O−E", "χ² 贡献"]}
        rows={obs.map((o, i) => [names[i], o, fmt(expected[i]), fmt(o - expected[i]), fmt(parts[i], 4)])}
      />
    </>
  );
}
export function Fit({ multi }: { multi: boolean }) {
  const initial = multi ? [315, 101, 108, 32] : [1503, 99];
  const [obs, O] = useState(initial),
    [correct, C] = useState(!multi);
  const names = multi ? ["黄圆", "黄皱", "绿圆", "绿皱"] : ["青灰色", "红色"];
  const ratio = multi ? [9, 3, 3, 1] : [3, 1],
    fit = fitRatio(obs, ratio, correct);
  const change = (v: number, i: number) => O(obs.map((u, k) => (k === i ? v : multi ? u : 1602 - v)));
  const alpha = multi ? 0.05 : 0.01;
  return (
    <Panel
      title={multi ? "四种种子的偏差怎样合起来" : "红鲤子代表型符合 3∶1 吗"}
      caption={
        multi
          ? "例 13.2 · 改变任一类计数，比较总数和四格期望值。"
          : "例 13.1 · 保持总数 1 602 条不变，在两类间移动计数。"
      }
      reset={() => {
        O(initial);
        C(!multi);
      }}
      chart={
        <>
          <Counts names={names} obs={obs} {...fit} />
          <Meters
            items={[
              ["总数", sum(obs)],
              ["χ²", fmt(fit.stat, 5), teal],
              ["自由度", fit.df],
              ["右尾 P", fmt(fit.p, 6), plum],
            ]}
          />
        </>
      }
      controls={
        <>
          {multi ? (
            names.map((name, i) => (
              <Range
                key={i}
                label={name}
                value={obs[i]}
                min={5}
                max={i ? 200 : 480}
                set={(v) => change(v, i)}
              />
            ))
          ) : (
            <>
              <Range label="青灰色" value={obs[0]} min={0} max={1602} set={(v) => change(v, 0)} />
              <label className="check">
                <input type="checkbox" checked={correct} onChange={() => C(!correct)} />
                半格连续性矫正
              </label>
            </>
          )}
          <button className="secondary" onClick={() => O(multi ? [315, 105, 105, 35] : [1202, 400])}>
            {multi ? "代入恰好符合的计数" : "移到接近 3∶1"}
          </button>
          <p>
            H₀　各类比例为 {ratio.join("∶")}。<br />
            显著水平 α = {alpha}。
          </p>
        </>
      }
      footer={
        <>
          <Insight>
            {Math.min(...fit.expected) <= 5
              ? "理论频数有不超过 5 的格子，按课程要求，当前卡方近似不宜用于正式判断。"
              : fit.p <= alpha
                ? "右尾 P 不大于 α，有证据认为总体比例偏离假设。"
                : "右尾 P 大于 α，尚不能拒绝给定比例。不能据此证明比例精确成立。"}
            {correct && "矫正时从每格绝对偏差中扣去 0.5，最低减到零。"}
          </Insight>
          <Calc>
            <MathLine
              value={
                correct
                  ? String.raw`\chi^2=\sum_i\frac{\max(0,|O_i-E_i|-0.5)^2}{E_i}`
                  : String.raw`\chi^2=\sum_i\frac{(O_i-E_i)^2}{E_i}`
              }
            />
            <p>
              每格期望为总数乘该类的假设概率。第一个格子的期望为 {sum(obs)} × {ratio[0]}/{sum(ratio)} ={" "}
              {fmt(fit.expected[0])}。各格偏差之和为零，比例预先给定，自由度为 {obs.length} − 1。
            </p>
          </Calc>
        </>
      }
    />
  );
}
function Four({
  labels,
  cells,
  expected,
  colors = [],
}: {
  labels: string[];
  cells: number[];
  expected?: number[];
  colors?: string[];
}) {
  const [a, b, c, d] = cells;
  const cell = (i: number) => (
    <span className="freq-cell" style={{ color: colors[i] }}>
      {cells[i]}
      {expected && <small>期望 {fmt(expected[i], 2)}</small>}
    </span>
  );
  return (
    <GridTable
      head={["分类", labels[2], labels[3], "合计"]}
      rows={[
        [labels[0], cell(0), cell(1), a + b],
        [labels[1], cell(2), cell(3), c + d],
        ["合计", a + c, b + d, sum(cells)],
      ]}
    />
  );
}
export function Contingency() {
  const [a, A] = useState(50),
    [b, B] = useState(5),
    [correct, C] = useState(false);
  const obs = [a, 300 - a, b, 200 - b],
    t = table2x2(obs, correct);
  return (
    <Panel
      title="两组能共用同一个比例吗"
      caption="表 13.2 · 保持两行人数不变。移动任一组的人数，观察四格期望数如何一起变化。"
      reset={() => {
        A(50);
        B(5);
        C(false);
      }}
      chart={
        <>
          <Four labels={["吸烟", "不吸烟", "患病", "未患病"]} cells={obs} expected={t.expected} />
          <Meters
            items={[
              ["吸烟组比例", pct(a / 300, 2)],
              ["不吸烟组比例", pct(b / 200, 2)],
              ["合计比例", pct((a + b) / 500, 2), teal],
            ]}
          />
          <Meters
            items={[
              ["χ²（df = 1）", fmt(t.stat, 5)],
              ["近似 P", fmt(t.p, 6), plum],
              ["Fisher 双侧 P", fmt(t.fisher, 6), teal],
            ]}
          />
        </>
      }
      controls={
        <>
          <Range label="吸烟组患病数" value={a} min={1} max={100} set={A} />
          <Range label="不吸烟组患病数" value={b} min={1} max={100} set={B} />
          <label className="check">
            <input type="checkbox" checked={correct} onChange={() => C(!correct)} />
            连续性矫正
          </label>
          <button
            className="secondary"
            onClick={() => {
              A(33);
              B(22);
            }}
          >
            让两组比例相同
          </button>
        </>
      }
      footer={
        <>
          <Insight>
            假定行列独立，吸烟组的期望患病数为 300 × {a + b}/500 = {fmt(t.expected[0])}。
            {Math.min(...t.expected) <= 5 ? "期望数有一格不超过 5，优先看精确检验。" : "四格期望均大于 5。"}
            调查可以提示相关，单凭这张表不能证明因果。
          </Insight>
          <Calc>
            <GridTable
              head={["格子", "O − E", "χ² 贡献"]}
              rows={obs.map((o, i) => [
                ["吸烟患病", "吸烟未患病", "不吸烟患病", "不吸烟未患病"][i],
                fmt(o - t.expected[i]),
                fmt(t.parts[i], 5),
              ])}
            />
          </Calc>
        </>
      }
    />
  );
}

export function FourWays() {
  const [mode, M] = useState(0),
    [b, B] = useState(23),
    [c, C] = useState(16),
    [k, K] = useState(3);
  const cells = mode ? [k, 4 - k, 4 - k, k] : [56, b, c, 5];
  const t = mcnemar(b, c),
    probs = seq(5).map((i) => hyper(i, 8, 4, 4)),
    right = sum(probs.slice(k));
  return (
    <Panel
      title="先辨认数据怎样配成四格"
      caption={
        mode
          ? "八杯茶 · 两种制茶方式各 4 杯，两种判断也各 4 杯。"
          : "同一批对象都由两种方法判断，重点看两种判断相反的格子。"
      }
      reset={() => {
        M(0);
        B(23);
        C(16);
        K(3);
      }}
      chart={
        <>
          <Four
            labels={mode ? ["实际甲", "实际乙", "判断甲", "判断乙"] : ["A 阳性", "A 阴性", "B 阳性", "B 阴性"]}
            cells={cells}
            colors={mode ? [teal, gray, gray, teal] : [gray, plum, plum, gray]}
          />
          {mode ? (
            <>
              <div className="tea-matrix">
                {probs.map((v, i) => (
                  <button
                    key={i}
                    aria-pressed={i === k}
                    style={{ color: i >= k ? teal : gray }}
                    onClick={() => K(i)}
                  >
                    <small>左上 {i}</small>
                    <b>{Math.round(v * 70)}/70</b>
                  </button>
                ))}
              </div>
              <Meters
                items={[
                  ["判断正确", k * 2 + " 杯"],
                  ["Fisher 右尾", fmt(right, 5), teal],
                  ["Fisher 双侧", fmt(table2x2(cells).fisher, 5), plum],
                ]}
              />
            </>
          ) : (
            <Meters
              items={[
                ["不一致", b + c],
                ["McNemar χ²", fmt(t.stat, 5)],
                ["近似 P", fmt(t.p, 5), plum],
                ["精确双侧 P", fmt(t.exact, 5), teal],
              ]}
            />
          )}
        </>
      }
      controls={
        <>
          <Seg values={[0, 1]} names={["成对判断", "八杯茶"]} label="例子" set={M} value={mode} />
          {mode ? (
            <Range min={0} max={4} label="左上格" value={k} set={K} />
          ) : (
            <>
              <Range min={0} max={40} label="仅 A 阳性" value={b} set={B} />
              <Range min={0} max={40} label="仅 B 阳性" value={c} set={C} />
            </>
          )}
          <p>
            {mode
              ? "固定两行和两列合计。一次选择就决定整张表。"
              : "保持双阳性和双阴性不变。改变不一致格时，总人数也随之改变。"}
          </p>
        </>
      }
      footer={
        <Insight>
          {mode
            ? `随机猜测时共有 70 种等可能的分法。预先问是否比随机猜测更准，累加左上格至少为 ${k} 的概率。双侧则累加概率不超过当前表的所有结果。`
            : b + c
              ? `按式（13.5）计算 (${b} − ${c})² / (${b} + ${c})。精确双侧值按 ${b + c} 对不一致对象的两个方向等可能计算。`
              : "没有不一致对象，公式分母为零，这组数据无法提供方向差异的信息。"}
        </Insight>
      }
    />
  );
}

export function Decompose() {
  const [mode, M] = useState(0),
    [shift, S] = useState(0),
    [correct, C] = useState(true);
  const obs = mode
    ? [80 + shift, 40 - shift, 40 - shift, shift]
    : [175 + shift, 42 - shift, 38 - shift, 25 + shift];
  const [a, b, c, d] = obs,
    t = fitRatio(obs, [9, 3, 3, 1]),
    row = fitRatio([a + b, c + d], [3, 1], correct),
    col = fitRatio([a + c, b + d], [3, 1], correct),
    ind = table2x2(obs, correct);
  return (
    <Panel
      title="边际比例都正确，联合比例也会正确吗"
      caption="同时向对角两格各移入一个，另两格各移出一个。行合计与列合计保持不变。"
      reset={() => {
        M(0);
        S(0);
        C(true);
      }}
      chart={
        <>
          <Four
            cells={obs}
            labels={["第一行", "第二行", "第一列", "第二列"]}
            expected={t.expected}
            colors={[teal, plum, plum, teal]}
          />
          <GridTable
            head={["待检验的条件", "df", "χ²", "右尾 P"]}
            rows={[t, row, col, ind].map((v, i) => [
              ["整体 9∶3∶3∶1", "行边际 3∶1", "列边际 3∶1", "行列独立"][i],
              v.df,
              fmt(v.stat, 5),
              fmt(v.p, 6),
            ])}
          />
        </>
      }
      controls={
        <>
          <Seg
            values={[0, 1]}
            names={["教材例题", "边际吻合"]}
            value={mode}
            label="数据"
            set={(v) => {
              M(v);
              S(0);
            }}
          />
          <Range label="对角格各增减" value={shift} min={mode ? 0 : -25} max={mode ? 40 : 38} set={S} />
          <label className="check">
            <input type="checkbox" checked={correct} onChange={() => C(!correct)} />
            三个子问题用半格矫正
          </label>
          <p>表中小字给出 9∶3∶3∶1 的期望数。若只假定独立，右下格期望为 {fmt(ind.expected[3], 3)}。</p>
        </>
      }
      footer={
        <Insight>
          移动后，前两项边际检验数值不变，行列独立性却可能改变。这里把假设拆成三个问题，各自的期望数和矫正方法不同，不能要求三个
          χ² 相加等于整体 χ²。
        </Insight>
      }
    />
  );
}

export function SignLab({ n }: { n: number }) {
  const paired = n !== 7,
    rank = n === 10;
  const data = paired ? HR[0].slice(0, rank ? 5 : 15) : signs,
    other = HR[1].slice(0, rank ? 5 : 15);
  const [mid, M] = useState(180),
    [contrast, D] = useState(rank ? 1 : -1),
    [post, P] = useState(other),
    [index, I] = useState(rank ? 4 : 9);
  const diffs = data.map((v, i) => (paired ? (post[i] - v) * contrast : v - mid));
  const s = signedRankExact(diffs),
    r = s.r.slice();
  const signedRanks = diffs.map((d) => (d ? Math.sign(d) * r.shift()! : 0));
  const limit = rank ? 6 : Math.max(...diffs.map(Math.abs), 10) * 1.18;
  const a = axes(-0.5, data.length - 0.5, -limit, limit, 262, 492, 41, 28, 15);
  const label = rank ? "带符号的秩" : paired ? "心率差（次/分）" : "发芽粒数与基准之差";
  return (
    <Panel
      title={rank ? "先排绝对差，再放回符号" : paired ? "一对只贡献一个方向" : "把每袋计数换成正负号"}
      caption={
        rank
          ? "使用例 13.12 的前五对数据。零差不参加编秩，并列取平均秩。"
          : paired
            ? "例 13.12 · 切换相减的次序或改变某一对的后测数值。"
            : "例 13.11 · 试把基准从 180 改为 181，留意有几袋退出计数。"
      }
      reset={() => {
        M(180);
        D(rank ? 1 : -1);
        P(other);
        I(rank ? 4 : 9);
      }}
      chart={
        <>
          <Legend
            items={[
              ["正", teal],
              ["负", plum],
              ["零差，剔除", gray],
            ]}
          />
          <Plot
            axis={a}
            title={label}
            yLabel={label}
            xLabel={paired ? "对象编号" : "袋号"}
            xt={seq(data.length)}
            xText={(v) => String(v + 1)}
          >
            <line x1={a.left} x2={a.right} y1={a.Y(0)} y2={a.Y(0)} stroke={gray} />
            {(rank ? signedRanks : diffs).map((v, k) => (
              <g key={k} onClick={() => I(k)} cursor="pointer">
                {k === index && (
                  <rect
                    x={a.X(k - 0.45)}
                    y={a.top}
                    width={(a.w / data.length) * 0.9}
                    height={a.h}
                    fill={mint}
                    opacity=".65"
                  />
                )}
                <rect
                  x={a.X(k - 0.26)}
                  y={Math.min(a.Y(v), a.Y(0)) - (!v ? 1 : 0)}
                  height={Math.max(2, Math.abs(a.Y(v) - a.Y(0)))}
                  width={(a.w / data.length) * 0.52}
                  rx="2"
                  fill={v > 0 ? teal : v < 0 ? plum : gray}
                />
                <rect
                  x={a.X(k - 0.45)}
                  y={a.top}
                  width={(a.w / data.length) * 0.9}
                  height={a.h}
                  fill="transparent"
                >
                  <title>
                    #{k + 1}　{v}
                  </title>
                </rect>
              </g>
            ))}
          </Plot>
          <Meters
            items={
              rank
                ? [
                    ["正秩和", s.wPlus, teal],
                    ["负秩和", s.wMinus, plum],
                    ["较小秩和", Math.min(s.wPlus, s.wMinus)],
                    ["精确双侧 P", fmt(s.exact, 5)],
                  ]
                : [
                    ["正 / 负", s.plus + " / " + s.minus, teal],
                    ["零差", s.ties],
                    ["有效 n", s.n],
                    ["双侧 P", fmt(s.p, 6), plum],
                  ]
            }
          />
        </>
      }
      controls={
        <>
          {paired ? (
            <Seg label="相减方向" values={[-1, 1]} value={contrast} set={D} names={["前 − 后", "后 − 前"]} />
          ) : (
            <Range label="假设中位数" unit="粒" min={165} max={185} value={mid} set={M} />
          )}
          <Select
            label={paired ? "选择对象" : "选择袋号"}
            values={seq(data.length)}
            names={data.map((v, k) => "#" + (k + 1) + "　" + (paired ? v + " → " + post[k] : v + " 粒"))}
            value={index}
            set={I}
          />
          {paired && (
            <Range
              label="该对象的后测"
              unit="次/分"
              value={post[index]}
              min={55}
              max={95}
              set={(v) => P(post.map((x, i) => (i === index ? v : x)))}
            />
          )}
          <p>
            第 {index + 1} {paired ? "对" : "袋"}的差为 {diffs[index]}。
            {diffs[index] === 0
              ? "与基准相同，剔除。"
              : rank
                ? "按绝对值排序后的秩为 " + Math.abs(signedRanks[index]) + "。"
                : diffs[index] > 0
                  ? "计入正号。"
                  : "计入负号。"}
          </p>
        </>
      }
      footer={
        <>
          <Insight>
            {!s.n
              ? "全部为零差，无法从方向推断差异。"
              : rank
                ? `在独立且对称的零假设下，枚举 ${s.total} 种符号分配，有 ${s.extreme} 种至少和当前一样极端。负秩和按绝对量显示。`
                : `去掉 ${s.ties} 个零差后，以 ${s.n} 次独立判断、正号概率为 0.5 的二项分布计算。${paired ? "反转相减方向会交换正负，双侧 P 不变。" : "一个袋子算一个观察单位。"}`}
          </Insight>
          <Calc summary="核对原值和每个符号">
            <GridTable
              active={index}
              select={I}
              head={[
                "编号",
                paired ? "前测" : "发芽数",
                paired ? "后测" : "基准",
                "差",
                "符号",
                ...(rank ? ["秩"] : []),
              ]}
              rows={data.map((v, i) => [
                i + 1,
                v,
                paired ? post[i] : mid,
                diffs[i],
                diffs[i] > 0 ? "+" : diffs[i] < 0 ? "−" : "剔除",
                ...(rank ? [Math.abs(signedRanks[i]) || "—"] : []),
              ])}
            />
          </Calc>
        </>
      }
    />
  );
}

export function Pooled() {
  const [groups, G] = useState(yields),
    [i, I] = useState(5);
  const all = groups.flat(),
    t = rankSumExact(groups[0], groups[1]);
  const order = seq(8).sort((a, b) => all[a] - all[b]),
    name = (v: number) => (v < 4 ? "A" : "B") + ((v % 4) + 1);
  const unique = [...new Set(t.values)].sort((a, b) => a - b);
  const counts = unique.map((v) => t.values.filter((w) => v === w).length);
  const a = axes(9, 27, 0, Math.max(...counts) + 1, 213, 510, 42, 29, 15);
  const setValues = (v: number) => G(groups.map((g, j) => g.map((o, k) => (4 * j + k === i ? v : o))));
  return (
    <Panel
      title="八块地有 70 种分组"
      caption="先按产量合排，点选地块并改变产量。下方每根柱子表示重新分组后能产生这个秩和的分法数。"
      reset={() => {
        G(yields);
        I(5);
      }}
      chart={
        <>
          <div className="rank-line">
            {order.map((v) => (
              <button
                key={v}
                onClick={() => I(v)}
                aria-pressed={v === i}
                style={{ color: v < 4 ? teal : plum }}
              >
                <span>{name(v)}</span>
                <b>{t.r[v]}</b>
              </button>
            ))}
          </div>
          <Plot
            axis={a}
            title="固定各组数目下的秩和分布"
            xLabel="A 组秩和"
            yLabel="分法数"
            xt={[10, 12, 14, 16, 18, 20, 22, 24, 26]}
          >
            {unique.map((v, k) => (
              <rect
                key={v}
                x={a.X(v - 0.21)}
                width={(a.w * 0.42) / 18}
                y={a.Y(counts[k])}
                height={a.base - a.Y(counts[k])}
                fill={Math.abs(v - t.center) >= Math.abs(t.w - t.center) ? plum : "#bdcec9"}
              />
            ))}
            <Line a={a} x={t.w} color={amber} dash />
          </Plot>
          <Meters
            items={[
              ["A 秩和", t.w, teal],
              ["B 秩和", t.other, plum],
              ["极端分法", t.extreme + "/70"],
              ["精确双侧 P", fmt(t.p, 5)],
            ]}
          />
        </>
      }
      controls={
        <>
          <Select
            label="选择地块"
            values={seq(8)}
            names={all.map((v, k) => name(k) + "　" + v.toFixed(2))}
            value={i}
            set={I}
          />
          <Range label={name(i) + " 产量"} min={620} max={780} step={0.01} value={all[i]} set={setValues} />
          <button className="secondary" onClick={() => setValues(all[order.find((k) => k !== i)!])}>
            与另一块最低产量并列
          </button>
          <button
            className="secondary"
            onClick={() =>
              G([
                [710, 720, 730, 740],
                [650, 660, 670, 680],
              ])
            }
          >
            两组完全分开
          </button>
        </>
      }
      footer={
        <>
          <Insight>
            橙线是当前秩和，紫柱是距中心 18 至少一样远的分法。两组各四个对象时共有 70
            种分法，最极端的两种分法给出 2/70。并列时按当前平均秩枚举。
          </Insight>
          <Calc summary="按产量核对名次">
            <GridTable
              head={["地块", "产量", "合排秩"]}
              rows={order.map((v) => [name(v), all[v], t.r[v]])}
              active={order.indexOf(i)}
              select={(v) => I(order[v])}
            />
          </Calc>
        </>
      }
    />
  );
}

export function ManyRanks() {
  const [shift, B] = useState(2),
    [tie, T] = useState(true);
  const base = [1, 4, 2, 6, 3],
    groups = seq(3).map((i) => base.map((v, j) => v + i * shift + (tie ? 0 : (i + 1) * 0.1 + j * 0.01)));
  const s = kruskal(groups),
    names = ["甲", "乙", "丙"],
    a = axes(0, 16, -0.4, 2.4, 208, 484, 40, 26, 16);
  return (
    <Panel
      title="把三组评分放在同一把秩尺上"
      caption="演示数据，每组 5 人。比较组均秩和全部 15 人的平均秩。"
      reset={() => {
        B(2);
        T(true);
      }}
      chart={
        <>
          <Legend
            items={[
              ["个人秩", teal],
              ["组平均秩", plum],
              ["整体平均秩", amber],
            ]}
          />
          <Plot
            axis={a}
            title="三组评分的合排秩和平均秩"
            xLabel="合排秩"
            yt={[0, 1, 2]}
            yText={(v) => names[2 - v]}
            xt={[1, 3, 5, 8, 11, 13, 15]}
          >
            <Line a={a} x={8} color={amber} dash />
            {s.r.map((v, j) => (
              <circle key={j} cx={a.X(v)} cy={a.Y(2 - Math.floor(j / 5))} r={5.7} fill={teal} stroke="#fff" />
            ))}
            {s.totals.map((v, i) => (
              <rect key={i} x={a.X(v / 5) - 2.2} y={a.Y(2 - i) - 13} width={4.4} height={26} fill={plum} />
            ))}
          </Plot>
          <GridTable
            head={["组", "评分", "秩和", "平均秩"]}
            rows={groups.map((g, i) => [
              names[i],
              g.map((v) => fmt(v, 2)).join(" · "),
              s.totals[i],
              fmt(s.totals[i] / 5),
            ])}
          />
          <Meters
            items={[
              ["并列校正系数", fmt(s.correction, 4)],
              ["H", fmt(s.stat, 5), teal],
              ["近似 P（df = 2）", fmt(s.p, 5), plum],
            ]}
          />
        </>
      }
      controls={
        <>
          <Range label="相邻组的评分差" min={0} max={8} value={shift} set={B} />
          <label className="check">
            <input type="checkbox" checked={tie} onChange={() => T(!tie)} />
            使用整数评分
          </label>
          <p>取消勾选可加入固定的小数差别，比较处理并列名次前后的变化。这组数据只用于演示算法。</p>
        </>
      }
      footer={
        <Insight>
          平均秩相距越远，H 通常越大。并列时先取平均秩，再用校正系数调整
          H。这里列出卡方近似值，小样本应谨慎解释。总体检验不能指出具体哪两组不同。
        </Insight>
      }
    />
  );
}
