import { useState } from "react";
import { Dices, RotateCcw } from "lucide-react";
import { mean, fmt, seq, sigma } from "./stats.ts";
import { Calc, Meters, Seg, teal, useClip } from "./ui.tsx";

const plants = [78, 92, 73, 86, 81, 96, 75, 88, 67, 83, 91, 74];
const average = mean(plants);
const first = [0, 3, 6, 8, 10];
const X = (i: number) => 68 + i * 50;
const Y = (cm: number) => 298 - cm * 2.31;
export function shuffle<T>(items: T[], rng = Math.random) {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function Wheat({ index: i, active }: { index: number; active: boolean }) {
  const h = plants[i] * 2.31,
    lean = [-7, 6, -5, 3, 8, -6, 6, -6, 3, 7, -8, 5][i];
  const bend = Math.sin(3 * i) * 3;
  const stem = active ? "#147764" : "#9a773c",
    grain = active ? "#148777" : "#d9a249";
  const light = active ? "#54b29a" : "#efc373",
    leaf = active ? "#369780" : "#a9b164";
  return (
    <g transform={`translate(${X(i)} 298)`}>
      <path
        d={`M0 1 Q${bend} -${h * 0.44} ${lean} -${h - 38}`}
        fill="none"
        stroke={stem}
        strokeWidth={2.6}
        strokeLinecap="round"
      />
      {[0.18, 0.31, 0.48, 0.57].map((v, k) => {
        const d = (i + k) % 2 === 0 ? 1 : -1;
        const a = lean * v * 0.9,
          height = -h * v;
        const w = (k < 2 ? 22 : 18) + 3 * Math.sin(k * i);
        return (
          <g key={k} transform={`translate(${a} ${height}) scale(${d} ${k === 3 ? 0.78 : 1})`}>
            <path
              d={`M0 0 C8 -29 ${w - 5} -31 ${w + 6} -43 C${w * 0.5} -17 12 -8 0 0`}
              fill={k % 2 ? leaf : grain}
              opacity={0.96}
            />
            <path d={`M0 0 Q11 -22 ${w + 4} -41`} stroke={stem} fill="none" opacity=".63" />
          </g>
        );
      })}
      <g transform={`translate(${lean} ${-h + 10}) rotate(${lean * 1.7})`}>
        <path d="M0 36 V-8" stroke={stem} strokeWidth="2" />
        {seq(5).flatMap((k) =>
          [-1, 1].map((s) => (
            <g key={s * 10 + k} transform={`translate(0 ${k * 7 + (s === 1 ? 2 : 0)}) scale(${s} 1)`}>
              <path
                d="M0 8 Q-1 0 7 -4 Q8 5 0 8Z"
                fill={s === 1 ? grain : light}
                stroke={stem}
                strokeWidth=".55"
              />
              <path d="M6.7 -3 L10 -14" stroke={stem} strokeWidth=".85" strokeLinecap="round" />
            </g>
          )),
        )}
        <path d="M0 3 Q-6 -4 0 -11 Q6 -5 0 3Z" fill={grain} stroke={stem} strokeWidth=".5" />
        <path
          d="M0 -10 L0 -18 M-1 -6 L-4 -16 M2 -6 L5 -16"
          fill="none"
          stroke={stem}
          strokeWidth=".9"
          strokeLinecap="round"
        />
      </g>
    </g>
  );
}

export function Field({ mode = 1 }: { mode?: number }) {
  const [chosen, change] = useState(first);
  const [method, setMethod] = useState("随机");
  const [reveal, setReveal] = useState(mode === 4);
  const [last, update] = useState<number | null>(null);
  const [tries, count] = useState(1);
  const data = chosen.map((i) => plants[i]);
  const m = mean(data),
    uid = useClip();
  const population = seq(plants.length);
  const draw = (n: number, how: string) => {
    const order =
      how === "只取高株"
        ? population.sort((i, j) => plants[j] - plants[i])
        : how === "从左取"
          ? population
          : shuffle(population);
    update(m);
    count((t) => t + 1);
    change(order.slice(0, n).sort((a, b) => a - b));
    setMethod(how);
  };
  const pick = (i: number) => {
    if (chosen.length === 1 && chosen[0] === i) return;
    update(m);
    setMethod("手选");
    change(chosen.includes(i) ? chosen.filter((v) => v !== i) : [...chosen, i].sort((a, b) => a - b));
  };
  const reset = () => {
    change(first);
    setMethod("随机");
    update(null);
    count(1);
    setReveal(mode === 4);
  };
  return (
    <section className="experiment field" aria-label="麦田取样">
      <div className="exp-head">
        <div>
          <h2>{mode === 2 ? "小麦株高怎样测" : mode === 4 ? "从总体中抽一个样本" : "麦田取样"}</h2>
          <p>点选麦株，或随机抽取一组。每株上方的数字是株高。</p>
        </div>
        <button className="reset small" onClick={reset}>
          <RotateCcw size={16} />
          重置
        </button>
      </div>
      <div className="exp-body">
        <div className="chart field-chart">
          <div className="field-top">
            <span>株高（cm）</span>
            <div className="legend">
              <span>
                <i style={{ background: teal }} />
                已选
              </span>
              <span>
                <i style={{ background: "#dba34c" }} />
                未选
              </span>
              <span>
                <b />
                样本均值
              </span>
            </div>
          </div>
          <svg className="field-plot" viewBox="0 0 658 346" role="group" aria-label="十二株小麦，点按改变样本">
            <defs>
              <linearGradient id={uid} x2="0" y2="1">
                <stop stopColor="#f0f9f6" />
                <stop offset="1" stopColor="#fff7e1" />
              </linearGradient>
              <linearGradient id={uid + "a"} x2="0" y2="1">
                <stop stopColor="#dae9d4" />
                <stop offset="1" stopColor="#e8efdd" />
              </linearGradient>
            </defs>
            <rect x="0" y="0" width="658" height="346" rx="14" fill={`url(#${uid})`} />
            <circle cx="558" cy="82" r="42" fill="#f8db8e" opacity=".58" />
            <path
              fill="#fff"
              opacity=".82"
              d="M427 66 q6 -9 20 -8 q8 -17 23 -10 q20 -33 48 -4 q20 -5 24 11 q19 0 29 11Z M92 99 q10 -13 30 -10 q14 -18 34 -11 q15 -3 25 13 q10 0 19 8Z"
            />
            <g stroke="#739086" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity=".7">
              <path d="M328 48 q8 -1 12 5 q4 -8 12 -9 M363 31 q5 0 9 4 q3 -6 9 -7 M384 52 q6 0 8 5 q4 -5 9 -5" />
            </g>
            <path
              fill="#dbece4"
              d="M0 206 Q93 167 168 184 T319 182 Q439 213 554 161 Q617 133 658 154 V311 H0Z"
            />
            <path
              fill={`url(#${uid}a)`}
              d="M0 179 Q130 218 213 207 Q300 193 374 220 Q501 229 658 187 V310 H0Z"
            />
            <path fill="#c8dfc8" opacity=".82" d="M0 272 Q167 192 384 245 Q500 268 658 228 V309 H0Z" />
            <path fill="#efead0" d="M0 256 Q126 275 224 263 T482 280 Q570 254 658 264 V346 H0Z" />
            {seq(5).map((i) => (
              <path
                key={i}
                d={`M${60 + i * 116} 297 L${320 + (i - 2) * 39} 255`}
                stroke="#d8dda7"
                strokeWidth={4}
                opacity=".55"
              />
            ))}
            {[0, 20, 40, 60, 80, 100].map((v) => (
              <g key={v}>
                <text x="32" y={Y(v) + 5} textAnchor="end" fontSize="13" fill="#637770">
                  {v}
                </text>
                <line
                  x1={41}
                  x2={643}
                  y1={Y(v)}
                  y2={Y(v)}
                  stroke="#83948b"
                  strokeOpacity={v ? 0.27 : 0.55}
                  strokeDasharray={v ? "4 5" : undefined}
                />
              </g>
            ))}
            {reveal && (
              <line
                x1={41}
                x2={643}
                y1={Y(average)}
                y2={Y(average)}
                stroke="#b25c24"
                strokeWidth={2}
                strokeDasharray="2 4"
              />
            )}
            <line
              x1={41}
              x2={643}
              y1={Y(m)}
              y2={Y(m)}
              stroke="#7060b3"
              strokeWidth="2"
              strokeDasharray="8 5"
              opacity=".9"
            />
            {plants.map((value, i) => {
              const active = chosen.includes(i);
              return (
                <g key={i} className={active ? "selected plant" : "plant"}>
                  <rect
                    className="plant-hit"
                    x={X(i) - 24}
                    y={20}
                    width="48"
                    height={323}
                    rx="9"
                    fill="transparent"
                    role="button"
                    aria-label={`第 ${i + 1} 株，${value} 厘米`}
                    aria-pressed={active}
                    tabIndex={0}
                    onClick={() => pick(i)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        pick(i);
                      }
                    }}
                  />
                  <g pointerEvents="none" aria-hidden="true">
                    <Wheat index={i} active={active} />
                    <rect
                      x={X(i) - 18}
                      y={Y(value) - 41}
                      width="36"
                      height="23"
                      rx="7"
                      fill={active ? "#087966" : "#fff"}
                      fillOpacity={active ? 1 : 0.9}
                    />
                    <text
                      x={X(i)}
                      y={Y(value) - 24}
                      textAnchor="middle"
                      fontSize={15}
                      fontWeight="600"
                      fill={active ? "white" : "#786335"}
                    >
                      {value}
                    </text>
                    <circle
                      cx={X(i)}
                      cy={321}
                      r={10}
                      strokeWidth={1.35}
                      stroke={active ? teal : "#acaa83"}
                      fill={active ? teal : "#fffef7"}
                    />
                    {active ? (
                      <path
                        transform={`translate(${X(i) - 5} 321)`}
                        d="M0 0 l3.2 3.1 L10 -4"
                        stroke="white"
                        strokeLinecap="round"
                        strokeWidth="2"
                        fill="none"
                      />
                    ) : (
                      <text x={X(i)} y={325.5} fontSize="12.5" fill="#6a694d" textAnchor="middle">
                        {i + 1}
                      </text>
                    )}
                  </g>
                </g>
              );
            })}
          </svg>
          <div className="field-numbers">
            {plants.map((v, i) => (
              <button
                key={i}
                aria-pressed={chosen.includes(i)}
                aria-label={`第 ${i + 1} 株，${v} 厘米`}
                onClick={() => pick(i)}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="sample-info">
            <span>
              已选 <b>{chosen.length}</b> / 12 株
            </span>
            <span>{data.join("、")} cm</span>
          </div>
        </div>
        <div className="controls">
          <div className="large-metric" aria-live="polite">
            <span>样本平均株高</span>
            <div>
              <b>{m.toFixed(1)}</b> cm
            </div>
            <small>
              {last === null
                ? "选择不同的麦株，观察均值变化"
                : Math.abs(m - last) < 0.0001
                  ? "与上一次的均值相同"
                  : `比上次${m > last ? "高" : "低"} ${fmt(Math.abs(m - last), 2)} cm`}
            </small>
          </div>
          <Seg
            values={[3, 5, 8]}
            label="抽取株数"
            showLabel
            value={chosen.length}
            names={["3 株", "5 株", "8 株"]}
            set={(v) => draw(v, "随机")}
          />
          <button className="primary" onClick={() => draw(chosen.length, "随机")}>
            <Dices size={19} />
            随机抽样
          </button>
          <button
            className="secondary"
            onClick={() => draw(chosen.length, "只取高株")}
            disabled={chosen.length === 12}
          >
            只选最高的 {chosen.length} 株
          </button>
          <label className="check">
            <input type="checkbox" checked={reveal} onChange={() => setReveal((v) => !v)} />
            对照总体均值{reveal && <b>{fmt(average, 2)} cm</b>}
          </label>
        </div>
      </div>
      <div className="exp-footer">
        <div className="reading-line">
          <b>观察</b>
          <span>
            {chosen.length === 12
              ? "测量了全部 12 株。这时得到本地块的总体均值。"
              : method === "只取高株"
                ? `同样取 ${chosen.length} 株，只挑高株会系统性地高估这片地的平均株高。试着重新随机抽取。`
                : reveal
                  ? `这块示例田的总体均值固定为 ${fmt(average, 2)} cm。当前样本均值与它相差 ${fmt(Math.abs(m - average), 2)} cm。`
                  : tries === 1 && method === "随机"
                    ? "同一片麦田，换一组植株，算出的平均株高还会一样吗？"
                    : "抽到不同的植株，样本平均数就可能变化。试试勾选「对照总体均值」。"}
          </span>
        </div>
        <Calc summary="展开数据与计算">
          <p>把选中各株的高度加起来，再除以株数。</p>
          <div className="formula plain">
            x̄ = ({data.join(" + ")}) ÷ {data.length} ≈ {fmt(m, 3)} cm
          </div>
          <Meters
            items={[
              ["样本量 n", data.length],
              ["样本标准差 s", data.length > 1 ? fmt(sigma(data)) + " cm" : "至少要 2 株"],
              ["总体株数", 12],
            ]}
          />
          <p>这里把图中 12 株当作完整总体。真实调查往往只量一部分，取样时应让每株都有机会入选。</p>
        </Calc>
      </div>
    </section>
  );
}
