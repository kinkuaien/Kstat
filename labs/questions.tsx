import { useState } from "react";
import { axes, Area, curve, Legend, Line, Plot, Range, amber, gray, plum, teal, useDrag } from "./ui.tsx";
import { clamp, fmt, normalPDF, seq } from "./stats.ts";

type Locate = { kind: "locate"; min: number; max: number; step: number; points: number[]; ref?: "right" | "z" };
export type Figure =
  | Locate
  | { kind: "dots"; groups: number[][]; names: string[]; unit: string }
  | { kind: "normal"; sd: number[] }
  | { kind: "intervals"; intervals: number[][]; truth: number }
  | { kind: "two"; a: number[][]; b: number[][] }
  | { kind: "pairs" | "scatter"; x: number[]; y: number[] }
  | { kind: "latin"; rows: string[] };

function Locator({
  data: g,
  value,
  set,
  locked,
}: {
  data: Locate;
  value: number | null;
  set: (x: number) => void;
  locked: boolean;
}) {
  const [hasMoved, moved] = useState(false);
  const a = axes(g.min, g.max, 0, 1, g.ref ? 200 : 135, 560, 21, 16, 21);
  const safe = (v: number) => +clamp(Math.round(v / g.step) * g.step, g.min, g.max).toFixed(7);
  const where = value == null ? safe((g.min + g.max) / 2) : safe(value);
  function change(v: number) {
    if (!locked) {
      moved(true);
      set(safe(v));
    }
  }
  const drag = useDrag((_, x) => change(a.x(x)));
  const fn = (v: number) => normalPDF(v, 0, 1) * 2;
  return (
    <>
      <Plot
        axis={a}
        title={
          (g.points.length
            ? "图中数值为 " + g.points.join("、") + "。"
            : g.ref === "right"
              ? "标准正态曲线，橙色标记右侧为阴影。"
              : "标准正态曲线。") + "拖动橙色标记定位数值，也可以使用下方输入框"
        }
        yt={[]}
        xt={seq(Math.floor((g.max - g.min) / (g.max - g.min > 10 ? 2 : 1)) + 1).map(
          (k) => g.min + k * (g.max - g.min > 10 ? 2 : 1),
        )}
        overlay={
          <g {...(!locked ? drag.bind(0) : {})}>
            <rect x={a.left - 10} y={a.top} width={a.w + 20} height={a.h + 14} fill="transparent" />
            <path d={`M${a.X(where) - 10} ${a.base - 20} h20 l-10 17Z`} fill={amber} />
            <circle cx={a.X(where)} cy={a.base - 26} r={10} fill="white" stroke={amber} strokeWidth={3} />
          </g>
        }
      >
        {g.ref && (
          <>
            {g.ref === "right" && <Area a={a} fn={fn} from={where} to={a.x2} color={plum} />}
            <path d={curve(a, fn)} fill="none" stroke={teal} strokeWidth={2.4} />
          </>
        )}
        {g.points.map((v, k) => (
          <g key={k}>
            <circle cx={a.X(v)} cy={a.Y(0.48)} r={6} fill={teal} />
            <text textAnchor="middle" x={a.X(v)} y={a.Y(0.48) - 13}>
              {v}
            </text>
          </g>
        ))}
        <Line a={a} x={where} color={amber} dash />
      </Plot>
      <Range
        label="橙色标记"
        min={g.min}
        max={g.max}
        step={g.step}
        value={where}
        set={change}
        disabled={locked}
      />
      {g.step < 0.1 && !locked && (
        <div className="fine-tune" role="group" aria-label="微调标记">
          <button
            className="secondary"
            type="button"
            onClick={() => change(where - g.step)}
            disabled={where <= g.min}
          >
            − {g.step}
          </button>
          <span>微调标记</span>
          <button
            className="secondary"
            type="button"
            onClick={() => change(where + g.step)}
            disabled={where >= g.max}
          >
            + {g.step}
          </button>
        </div>
      )}
      {!locked && !hasMoved && value === null && <small>点按数轴、拖动标记或在下方直接填写数值。</small>}
    </>
  );
}
function DotGroups({
  groups,
  names,
  unit,
  max,
}: {
  groups: number[][];
  names: string[];
  unit: string;
  max?: number;
}) {
  const vals = groups.flat(),
    a = axes(Math.min(0, ...vals), max ?? Math.max(...vals) + 1, -0.55, groups.length - 0.45, 208, 440, 45, 16);
  return (
    <Plot
      axis={a}
      yt={seq(groups.length)}
      yText={(v) => names[groups.length - 1 - v]}
      xLabel={unit}
      title={names.map((n, k) => n + " " + groups[k].join("、")).join("。")}
    >
      {groups.map((group, i) =>
        group.map((v, j) => {
          const number = group.filter((x) => x === v).length,
            index = group.slice(0, j).filter((x) => x === v).length;
          return (
            <circle
              key={i + "-" + j}
              cx={a.X(v)}
              cy={a.Y(groups.length - 1 - i) + (index - (number - 1) / 2) * 12}
              r={5.6}
              fill={[teal, plum, amber][i]}
            />
          );
        }),
      )}
    </Plot>
  );
}
export function QuestionImage({
  g,
  value,
  set,
  locked,
}: {
  g: Figure;
  value: number | null;
  set: (x: number) => void;
  locked: boolean;
}) {
  if (g.kind === "locate") return <Locator data={g} value={value} set={set} locked={locked} />;
  if (g.kind === "dots") return <DotGroups {...g} />;
  if (g.kind === "two")
    return (
      <div className="two-graphs">
        {[g.a, g.b].map((groups, i) => (
          <div key={i}>
            <b>{i ? "乙图" : "甲图"}</b>
            <DotGroups groups={groups} max={13} names={["1 组", "2 组", "3 组"]} unit="读数" />
          </div>
        ))}
      </div>
    );
  if (g.kind === "latin")
    return (
      <div className="mini-latin">
        {g.rows.map((row, i) => (
          <div key={i}>
            {[...row].map((v, j) => (
              <span key={j} className={"factor f" + " ABC".indexOf(v)}>
                {v}
              </span>
            ))}
          </div>
        ))}
      </div>
    );
  if (g.kind === "normal") {
    const a = axes(-6, 6, 0, 0.46, 225, 500, 48, 25);
    return (
      <>
        <Legend
          items={[
            ["甲 · 实线", teal],
            ["乙 · 虚线", plum],
          ]}
        />
        <Plot
          axis={a}
          title={
            g.sd[0] === 1 ? "两条钟形曲线同中心，甲高而窄，乙低而宽" : "两条钟形曲线同中心，乙高而窄，甲低而宽"
          }
          yLabel="密度"
          xLabel="取值"
        >
          {g.sd.map((s, k) => (
            <path
              key={s}
              d={curve(a, (v) => normalPDF(v, 0, s))}
              fill="none"
              stroke={k ? plum : teal}
              strokeDasharray={k ? "6 4" : ""}
              strokeWidth={2.5}
            />
          ))}
        </Plot>
      </>
    );
  }
  if (g.kind === "intervals") {
    const a = axes(0, 10, 0, 6, 217, 480, 30);
    return (
      <Plot
        axis={a}
        yt={[1, 2, 3, 4, 5]}
        yText={(v) => String(6 - v)}
        xt={seq(11)}
        title={`真值 ${g.truth}，区间 ${g.intervals.map((r) => r.join(" 到 ")).join("，")}`}
      >
        <Line a={a} x={g.truth} color={amber} dash />
        {g.intervals.map(([x, y], k) => (
          <g key={k}>
            <line x1={a.X(x)} x2={a.X(y)} y1={a.Y(5 - k)} y2={a.Y(5 - k)} stroke={teal} strokeWidth={3} />
            {[x, y].map((v) => (
              <circle key={v} fill={teal} cx={a.X(v)} cy={a.Y(5 - k)} r={4.5} />
            ))}
          </g>
        ))}
      </Plot>
    );
  }
  const match = g.kind === "pairs",
    a = axes(match ? -0.25 : 0, match ? 1.25 : 8, 0, match ? 14 : 9, 226, 470, 40);
  return (
    <Plot
      axis={a}
      title={
        g.x.map((v, i) => `（${v}，${g.y[i]}）`).join("，") +
        (match ? "，按对象前后配对" : "，最后一个点为橙色")
      }
      xt={match ? [0, 1] : seq(9)}
      xText={(v) => (match ? (v ? "后" : "前") : fmt(v))}
    >
      {g.x.map((v, k) =>
        match ? (
          <g key={k}>
            <line x1={a.X(0)} x2={a.X(1)} y1={a.Y(v)} y2={a.Y(g.y[k])} stroke={gray} strokeWidth={2} />
            <circle cx={a.X(0)} cy={a.Y(v)} r={5} fill={teal} />
            <circle cx={a.X(1)} cy={a.Y(g.y[k])} r={5} fill={plum} />
          </g>
        ) : (
          <circle key={k} cx={a.X(v)} cy={a.Y(g.y[k])} r={6} fill={k === g.x.length - 1 ? amber : teal} />
        ),
      )}
    </Plot>
  );
}
