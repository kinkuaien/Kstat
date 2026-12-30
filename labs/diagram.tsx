import { useId, useRef, useState } from "react";
import { clamp, fmt, seq, sum } from "./stats.ts";
import type { Figure, Track, Control, Cell, Row, Tone, Trace } from "./guides/types.ts";

type Chart<K extends Figure["kind"]> = Extract<Figure, { kind: K }>;
const color: Record<Tone, string> = {
  green: "#087764",
  purple: "#7352b6",
  gray: "#65797e",
  orange: "#b15718",
  blue: "#276aa7",
  red: "#b04043",
};
const tones: Tone[] = ["green", "purple", "orange", "blue", "gray", "red"];
const ink = (t?: Tone, i = 0) => color[t ?? tones[i % tones.length]];
const num = (x: number) => fmt(x, 4);
const tell = (r: Row) => r.display ?? num(r.value);
const at = (x: number, min: number, max: number) => (max === min ? 0.5 : clamp((x - min) / (max - min), 0, 1));
const widthOf = (x: number) => 100 * x + "%";
const text = (item: Cell) => (typeof item === "object" ? item.text : item);
const shade = (item: Cell) => (typeof item === "object" ? item.tone : undefined);
type TableChoice = { control: Control; current: number; set: (v: number) => void };
function Board({ g, selection }: { g: Chart<"table">; selection?: TableChoice }) {
  function input(i: number, j: number) {
    if (!g.select || !selection || (g.select.matrix ? j === 0 : j !== 0)) return;
    const { control, current, set } = selection;
    const offset = g.select.matrix ? i * (g.columns.length - 1) + j - 1 : i;
    const v = g.select.order ? g.select.order[offset] : control.min + offset * control.step;
    if (v == null || v > control.max) return; // totals remain plain row headers
    const name = control.choices?.[v] ?? String(v) + (control.unit ?? "");
    return { active: v === current, label: control.label + " · " + name, choose: () => set(v) };
  }
  return (
    <div className="board-scroll" tabIndex={0} role="region" aria-label="数据表，较宽时可横向查看">
      <table aria-label={g.caption} className="dg-table">
        <thead>
          <tr>
            {g.columns.map((c, i) => (
              <th scope="col" key={i}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {g.rows.map((r, i) => (
            <tr key={i}>
              {r.map((item, j) => {
                const Tag = j ? "td" : "th",
                  choice = input(i, j);
                return (
                  <Tag
                    key={j}
                    scope={j ? undefined : "row"}
                    data-paint={shade(item)}
                    className={choice ? "dg-choice" : undefined}
                  >
                    {choice ? (
                      <button
                        type="button"
                        aria-pressed={choice.active}
                        aria-label={choice.label + "，" + text(item)}
                        onClick={choice.choose}
                      >
                        {text(item)}
                      </button>
                    ) : (
                      text(item)
                    )}
                  </Tag>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Tiles({ g }: { g: Chart<"tiles"> }) {
  return (
    <div className="board-scroll" tabIndex={0} role="region" aria-label="排列图，较宽时可横向查看">
      <div
        className="dg-tiles"
        role="list"
        style={{ gridTemplateColumns: `repeat(${g.columns},minmax(${g.columns > 6 ? "2em" : "2.45em"},1fr))` }}
      >
        {g.cells.map((c, i) => (
          <span role="listitem" data-paint={shade(c)} key={i}>
            {text(c)}
          </span>
        ))}
      </div>
    </div>
  );
}
function Measure({ g }: { g: Chart<"bars"> }) {
  const vs = g.rows.map((r) => r.value),
    lo = g.min ?? Math.min(0, ...vs),
    hi = g.max ?? Math.max(0, ...vs);
  const pos = (v: number) => at(v, lo, hi === lo ? hi + 1 : hi),
    zero = pos(0);
  return (
    <div className="dg-bars">
      {g.rows.map((r, i) => {
        const x = pos(r.value);
        return (
          <div key={i} className="dg-bar-row">
            <span>{r.label}</span>
            <div aria-hidden="true">
              <i style={{ left: widthOf(zero) }} />
              <b
                style={{
                  background: ink(r.tone),
                  left: widthOf(Math.min(zero, x)),
                  width: widthOf(Math.abs(x - zero)),
                }}
              />
            </div>
            <strong data-ink={r.tone}>{tell(r)}</strong>
          </div>
        );
      })}
    </div>
  );
}
function Split({ g }: { g: Chart<"parts"> }) {
  const max = g.max ?? Math.max(0, ...g.rows.map((r) => sum(r.parts.map((p) => p.value))));
  return (
    <div className="dg-partial">
      {g.rows.map((r, i) => (
        <div key={i}>
          <b>{r.label}</b>
          <div className="dg-strip" aria-hidden="true">
            {r.parts.map((p, j) => (
              <i key={j} style={{ background: ink(p.tone, j), width: widthOf(max ? p.value / max : 0) }} />
            ))}
          </div>
          <Legend list={r.parts} sequence />
        </div>
      ))}
    </div>
  );
}
function Legend({
  list,
  sequence = false,
  marks = false,
}: {
  list: Row[];
  sequence?: boolean;
  marks?: boolean;
}) {
  return (
    <div className="dg-key">
      {list.map((r, i) => (
        <span key={i}>
          <i className={marks ? "is-line" : undefined} style={{ background: ink(r.tone, sequence ? i : 0) }} />
          {r.label} <b>{tell(r)}</b>
        </span>
      ))}
    </div>
  );
}
function tick(v: number, span: number) {
  if (Math.abs(v) < Math.abs(span) * 1e-12) return "0";
  return fmt(v, Math.max(0, Math.min(7, 2 - Math.floor(Math.log10(span)))));
}
function Scale({ lo, hi }: { lo: number; hi: number }) {
  const labels = seq(5).map((i) => tick(lo + ((hi - lo) * i) / 4, hi - lo));
  return (
    <div className={"dg-x-axis" + (labels.some((t) => t.length >= 6) ? " sparse" : "")}>
      {labels.map((t, i) => (
        <span key={i} style={{ left: i * 25 + "%" }}>
          {t}
        </span>
      ))}
    </div>
  );
}
function Band({ x, band }: { x: (v: number) => number; band?: [number, number] }) {
  return band ? (
    <div className="dg-band" style={{ left: widthOf(x(band[0])), width: widthOf(x(band[1]) - x(band[0])) }} />
  ) : null;
}
function Targets({ x, marks }: { x: (v: number) => number; marks?: Row[] }) {
  return marks?.map((r, i) => (
    <span className="dg-mark" key={i} style={{ left: widthOf(x(r.value)), borderColor: ink(r.tone) }} />
  ));
}
function NumberLine({ g, drag }: { g: Chart<"line">; drag?: Drag }) {
  const x = (v: number) => at(v, g.min, g.max),
    last: number[] = [];
  const dots = g.points
    .map((p, i) => ({ p, i }))
    .sort((a, b) => a.p.value - b.p.value)
    .map(({ p, i }) => {
      const v = x(p.value);
      let lane = last.findIndex((z) => v - z >= 0.047);
      if (lane < 0) lane = last.length;
      last[lane] = v;
      return { p, i, v, lane };
    });
  const compact = dots.length > 8;
  const uniqueDots = Array.from(new Map(g.points.map((p) => [p.tone ?? "green", p])).values());
  return (
    <div className="dg-line">
      <div
        className="dg-rail"
        aria-hidden={drag ? undefined : true}
        style={{ height: Math.max(78, 40 + last.length * 15) }}
      >
        <Band x={x} band={g.band} />
        <Targets x={x} marks={g.marks} />
        {dots.map(({ p, i, v, lane }) => (
          <i
            className="dg-dot"
            style={{ left: widthOf(v), bottom: 5 + lane * 15, background: ink(p.tone) }}
            key={i}
            title={p.label + " " + tell(p)}
          />
        ))}
        <Scale lo={g.min} hi={g.max} />
        {drag && <Grip drag={drag} min={g.min} max={g.max} />}
      </div>
      <Legend list={g.marks ?? []} marks />
      {!compact ? (
        <Legend list={g.points} />
      ) : (
        <>
          <details className="dg-values">
            <summary>查看全部 {g.points.length} 个点</summary>
            <Legend list={g.points} />
          </details>
          {uniqueDots.length > 1 && (
            <div className="dg-key">
              {uniqueDots.map((p, i) => (
                <span key={i}>
                  <i style={{ background: ink(p.tone) }} />
                  {g.points.filter((r) => (r.tone ?? "green") === (p.tone ?? "green")).length} 个点
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
function limits(data: number[], includeZero = false): [number, number] {
  const vals = includeZero ? [0, ...data] : data;
  const lo = Math.min(...vals),
    hi = Math.max(...vals);
  if (lo === hi) {
    const span = Math.max(1, Math.abs(lo) * 0.15);
    return [lo - span, hi + span];
  }
  const margin = 0.045 * (hi - lo);
  return [lo === 0 ? 0 : lo - margin, hi === 0 ? 0 : hi + margin];
}
function Values({ traces, x, y }: { traces: Trace[]; x: string; y: string }) {
  const [open, expand] = useState(false);
  return (
    <details className="dg-values" onToggle={(e) => expand(e.currentTarget.open)}>
      <summary>查看绘图数据</summary>
      {open && (
        <div className="dg-all-data" tabIndex={0} role="region" aria-label="各组坐标">
          <table className="dg-table">
            <thead>
              <tr>
                <th>图例</th>
                <th>{x}</th>
                <th>{y}</th>
              </tr>
            </thead>
            <tbody>
              {traces.flatMap((s, j) =>
                s.points.map(([a, b], i) => (
                  <tr key={j + "-" + i}>
                    <th scope="row">{s.label}</th>
                    <td>{fmt(a, 6)}</td>
                    <td>{fmt(b, 6)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}
function Plot({ g, drag }: { g: Chart<"plot">; drag?: Drag }) {
  const pts = g.series.flatMap((s) => s.points);
  const [a, b] =
    g.xlim ?? limits([...pts.map((v) => v[0]), ...(g.marks ?? []).map((r) => r.value), ...(g.band ?? [])]);
  const [c, d] =
    g.ylim ??
    limits(
      pts.map((v) => v[1]),
      g.series.some((t) => t.mode === "area"),
    );
  const x = (v: number) => at(v, a, b),
    px = (v: number) => (500 * (v - a)) / (b - a),
    py = (v: number) => (190 * (d - v)) / (d - c);
  const legId = useId();
  return (
    <div className="dg-plot">
      <div className="dg-y-name">{g.y}</div>
      <div
        className="dg-grid"
        role={drag ? "group" : "img"}
        aria-label={g.caption + "，横轴为" + g.x + "，纵轴为" + g.y}
        aria-describedby={legId}
      >
        {seq(5).map((i) => (
          <div key={i} className="dg-rule" style={{ bottom: i * 25 + "%" }}>
            <span>{tick(c + ((d - c) * i) / 4, d - c)}</span>
          </div>
        ))}
        <Band x={x} band={g.band} />
        <svg aria-hidden="true" viewBox="0 0 500 190" preserveAspectRatio="none">
          {c < 0 && d > 0 && <line x1={0} x2={500} y1={py(0)} y2={py(0)} stroke="#98afaa" />}
          {a < 0 && b > 0 && <line y1={0} y2={190} x1={px(0)} x2={px(0)} stroke="#98afaa" />}
          {g.series.map(({ points, tone, mode = "line" }, i) => {
            if (!points.length) return null;
            const color = ink(tone, i);
            const path = points.map(([u, v], j) => (j ? "L" : "M") + px(u) + " " + py(v)).join("");
            return (
              <g key={i}>
                {mode === "area" && (
                  <path
                    d={
                      path +
                      "L" +
                      px(points.at(-1)![0]) +
                      " " +
                      py(0) +
                      "L" +
                      px(points[0][0]) +
                      " " +
                      py(0) +
                      "Z"
                    }
                    fill={color}
                    opacity=".28"
                  />
                )}
                {mode !== "dots" && (
                  <path
                    d={path}
                    vectorEffect="non-scaling-stroke"
                    stroke={color}
                    fill="none"
                    strokeWidth={2.35}
                    strokeLinejoin="round"
                  />
                )}
                {(mode === "dots" || mode === "both" || points.length === 1) && (
                  <path
                    d={points.map(([u, v]) => "M" + px(u) + " " + py(v) + "h0.001").join("")}
                    vectorEffect="non-scaling-stroke"
                    stroke={color}
                    strokeLinecap="round"
                    strokeWidth={points.length > 90 ? 5 : 9}
                  />
                )}
              </g>
            );
          })}
        </svg>
        <Targets x={x} marks={g.marks} />
        <Scale lo={a} hi={b} />
        {drag && <Grip drag={drag} min={a} max={b} />}
      </div>
      <div className="dg-x-name">{g.x}</div>
      <div id={legId} className="dg-key">
        {g.series.map((s, i) => (
          <span key={i}>
            <i style={{ background: ink(s.tone, i) }} />
            {s.label}
          </span>
        ))}
      </div>
      <Legend list={g.marks ?? []} marks />
      <Values traces={g.series} x={g.x} y={g.y} />
    </div>
  );
}
export function Diagram({
  figure: g,
  controls,
  values,
  change,
  editable,
}: {
  figure: Figure;
  controls: Control[];
  values: number[];
  change: (index: number, n: number) => void;
  editable?: number;
}) {
  const t = g.track;
  const sel = g.kind === "table" ? g.select : undefined;
  const selection =
    sel && (editable === undefined || editable === sel.index)
      ? {
          control: controls[sel.index],
          current: values[sel.index],
          set: (v: number) => change(sel.index, v),
        }
      : undefined;
  const drag: Drag | undefined =
    t && (editable === undefined || t.index === editable)
      ? { control: controls[t.index], track: t, value: values[t.index], set: (v) => change(t.index, v) }
      : undefined;
  return (
    <figure className="dg" data-figure={g.kind}>
      <div className="dg-stage">
        {g.kind === "plants" ? (
          <Wheat g={g} drag={drag} />
        ) : g.kind === "table" ? (
          <Board g={g} selection={selection} />
        ) : g.kind === "tiles" ? (
          <Tiles g={g} />
        ) : g.kind === "bars" ? (
          <Measure g={g} />
        ) : g.kind === "parts" ? (
          <Split g={g} />
        ) : g.kind === "line" ? (
          <NumberLine g={g} drag={drag} />
        ) : (
          <Plot g={g} drag={drag} />
        )}
      </div>
      <figcaption>
        {selection && (
          <strong className="gd-drag-note">
            {sel?.matrix ? "点任意数值看这格怎么算。 " : "点行首切换「" + selection.control.label + "」。 "}
          </strong>
        )}
        {drag && g.kind !== "plants" && <strong className="gd-drag-note">可拖动图中圆钮。 </strong>}
        {g.caption}
      </figcaption>
    </figure>
  );
}

type Drag = { control: Control; track: Track; value: number; set: (n: number) => void };
function Grip({
  drag,
  min,
  max,
  vertical = false,
}: {
  drag: Drag;
  min: number;
  max: number;
  vertical?: boolean;
}) {
  const {
    value,
    control: c,
    track: { zero = 0, unit = 1 },
    set,
  } = drag;
  const start = useRef<{ id: number; pos: number; value: number; span: number } | null>(null);
  const pos = widthOf(at((value - zero) / unit, min, max));
  function move(v: number) {
    const k = Math.round((v - c.min) / c.step);
    const bounded = clamp(Number((c.min + k * c.step).toPrecision(12)), c.min, c.max);
    if (bounded !== value) set(bounded);
  }
  function end() {
    start.current = null;
  }
  return (
    <div
      className={"dg-handle" + (vertical ? " vertical" : "")}
      role="slider"
      tabIndex={0}
      aria-label={"在图中调节" + c.label}
      aria-orientation={vertical ? "vertical" : "horizontal"}
      aria-valuetext={value + (c.unit ?? "")}
      aria-valuenow={value}
      aria-valuemin={c.min}
      aria-valuemax={c.max}
      style={vertical ? { bottom: pos } : { left: pos }}
      onKeyDown={(e) => {
        const key = e.key;
        if (["Home", "End", "ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"].includes(key)) {
          e.preventDefault();
          move(
            key === "Home"
              ? c.min
              : key === "End"
                ? c.max
                : value + c.step * (key === "ArrowLeft" || key === "ArrowDown" ? -1 : 1),
          );
        }
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        const el = e.currentTarget,
          rect = el.parentElement!.getBoundingClientRect();
        el.setPointerCapture(e.pointerId);
        start.current = {
          id: e.pointerId,
          pos: vertical ? -e.clientY : e.clientX,
          value,
          span: vertical ? rect.height : rect.width,
        };
      }}
      onPointerMove={(e) => {
        const b = start.current;
        if (!b || b.id !== e.pointerId || !b.span) return;
        move(b.value + (((vertical ? -e.clientY : e.clientX) - b.pos) / b.span) * (max - min) * unit);
      }}
      onPointerCancel={end}
      onPointerUp={end}
      onLostPointerCapture={end}
    >
      <span aria-hidden="true">{vertical ? "↕" : "↔"}</span>
    </div>
  );
}

function Wheat({ g, drag }: { g: Chart<"plants">; drag?: Drag }) {
  return (
    <div className="gd-wheat">
      <div className="gd-stalks">
        {seq(5).map((i) => (
          <div className="gd-level" aria-hidden="true" key={i} style={{ bottom: i * 25 + "%" }}>
            <span>{i * 25}</span>
          </div>
        ))}
        {g.heights.map((n, i) => (
          <div key={i} className={"gd-plant" + (i === 3 ? " selected" : "")}>
            {n === null ? (
              <span className="gd-missing">缺测</span>
            ) : (
              <>
                <div className="gd-stem" style={{ height: n + "%" }}>
                  <svg aria-hidden="true" viewBox="0 0 90 160" preserveAspectRatio="none">
                    <path d="M45 160Q48 84 45 14" stroke="currentColor" fill="none" strokeWidth="2.8" />
                    <path
                      fill="currentColor"
                      d="M46 136Q38 106 7 103Q22 96 33 104Q43 111 46 136 M46 114Q58 92 83 75Q58 80 50 93Q45 101 46 114 M46 88Q37 68 14 56Q28 54 39 63Q46 70 46 88 M46 73Q48 58 70 42Q53 44 49 55Q46 62 46 73"
                    />
                    <g
                      fill={i === 3 ? "#8760c5" : "#bd831c"}
                      stroke={i === 3 ? "#7151ab" : "#996612"}
                      strokeWidth=".85"
                    >
                      <path d="M45 16Q38 11 45 0Q52 11 45 16" />
                      {seq(4).map((j) => (
                        <path
                          key={j}
                          transform={`translate(0,${8 * j})`}
                          d="M45 22Q36 21 34 9Q44 12 45 22 M45 22Q54 21 56 9Q46 12 45 22"
                        />
                      ))}
                    </g>
                  </svg>
                </div>
                {i === 3 && drag && <Grip drag={drag} min={0} max={100} vertical />}
              </>
            )}
            <div className="gd-height">
              <span>第 {i + 1} 株</span>
              <b>{n === null ? "缺测" : n + " cm"}</b>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
