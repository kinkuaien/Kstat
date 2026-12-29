import { useId, useRef, useState, type ReactNode, type PointerEvent as RPointer } from "react";
import { ArrowRight, ChevronDown, Lightbulb, RotateCcw, Sigma } from "lucide-react";
import katex from "katex";
import { fmt, seq, clamp } from "./stats.ts";

export const ink = "#172f34",
  teal = "#087966",
  mint = "#d8f2e8",
  plum = "#705cb7",
  lilac = "#eeeafd",
  amber = "#ab5416",
  coral = "#b5483d",
  gray = "#596b70",
  grid = "#dce5e3";
export type LabProps = { id: string; n: number; go: (id: string) => void };
export type Children = { children: ReactNode };
export function MathLine({ value, small = false }: { value: string; small?: boolean }) {
  const markup = katex.renderToString(value, {
    strict: false,
    throwOnError: false,
    trust: false,
    displayMode: !small,
    output: "htmlAndMathml",
  });
  return <div className={"formula" + (small ? " inline" : "")} dangerouslySetInnerHTML={{ __html: markup }} />;
}
export function Panel({
  title,
  caption,
  chart,
  controls,
  footer,
  reset,
  wide = false,
}: {
  title: string;
  caption?: ReactNode;
  chart: ReactNode;
  controls?: ReactNode;
  footer?: ReactNode;
  reset?: () => void;
  wide?: boolean;
}) {
  return (
    <section aria-label={title} className={"experiment" + (wide ? " full-chart" : "")}>
      <div className="exp-head">
        <div>
          <h2>{title}</h2>
          {caption && <p>{caption}</p>}
        </div>
        {reset && (
          <button onClick={reset} className="reset small">
            <RotateCcw size={16} />
            重置
          </button>
        )}
      </div>
      <div className={"exp-body" + (!controls ? " solo" : "")}>
        <div className="chart">{chart}</div>
        {controls && <div className="controls">{controls}</div>}
      </div>
      {footer && <div className="exp-footer">{footer}</div>}
    </section>
  );
}
export function Range({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  set,
  hint,
  display,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  set: (n: number) => void;
  hint?: string;
  display?: string;
  disabled?: boolean;
}) {
  return (
    <label className="range">
      <span>
        {label}
        <output>
          {display ?? fmt(value, 5)}
          {unit && <small> {unit}</small>}
        </output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{
          backgroundSize:
            (max === min ? 0 : 100 * clamp((value - min) / (max - min), 0, 1)) + "% 5px, 100% 5px",
        }}
        onChange={(e) => set(+e.target.value)}
        aria-label={label}
        aria-valuetext={display ?? value + unit}
      />
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function Seg<T extends string | number>({
  values,
  value,
  set,
  label,
  showLabel = false,
  names,
}: {
  values: readonly T[];
  value: T;
  set: (v: T) => void;
  label: string;
  showLabel?: boolean;
  names?: string[];
}) {
  return (
    <div className="seg-wrap">
      {showLabel && <div className="control-title">{label}</div>}
      <div className="seg" role="group" aria-label={label}>
        {values.map((v, i) => (
          <button key={v} aria-pressed={value === v} onClick={() => set(v)}>
            {names?.[i] ?? v}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Select<T extends string | number>({
  values,
  value,
  set,
  label,
  names,
}: {
  values: readonly T[];
  value: T;
  set: (v: T) => void;
  label: string;
  names?: string[];
}) {
  return (
    <label className="select">
      <span className="control-title">{label}</span>
      <select aria-label={label} value={value} onChange={(e) => set(values[e.target.selectedIndex])}>
        {values.map((v, i) => (
          <option value={v} key={v}>
            {names?.[i] ?? v}
          </option>
        ))}
      </select>
      <ChevronDown size={16} />
    </label>
  );
}
export type Pair = [string, ReactNode, string?];
export function Meters({ items }: { items: Pair[] }) {
  return (
    <dl className="meters">
      {items.map(([key, v, color]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd style={{ color }}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Legend({ items }: { items: [string, string][] }) {
  return (
    <div className="legend">
      {items.map(([name, color]) => (
        <span key={name}>
          <i style={{ backgroundColor: color }} />
          {name}
        </span>
      ))}
    </div>
  );
}
export function Insight({ children }: Children) {
  return (
    <div className="insight">
      <Lightbulb size={19} />
      <div>{children}</div>
    </div>
  );
}
export function Calc({
  children,
  summary = "查看计算过程",
  open = false,
}: Children & { summary?: string; open?: boolean }) {
  return (
    <details className="calc" open={open || undefined}>
      <summary>
        <Sigma size={17} />
        {summary}
        <ChevronDown size={16} />
      </summary>
      <div>{children}</div>
    </details>
  );
}
export function GridTable({
  head,
  rows,
  select,
  active,
  caption,
}: {
  head: ReactNode[];
  rows: ReactNode[][];
  select?: (n: number) => void;
  active?: number;
  caption?: string;
}) {
  return (
    <div className="tbl">
      <table>
        {caption && <caption>{caption}</caption>}
        <thead>
          <tr>
            {head.map((s, i) => (
              <th key={i}>{s}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, j) => (
            <tr key={j} className={active === j ? "marked" : ""} onClick={select ? () => select(j) : undefined}>
              {row.map((s, i) => (
                <td key={i}>
                  {select && i === 0 ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        select(j);
                      }}
                      aria-pressed={active === j}
                    >
                      {s}
                    </button>
                  ) : (
                    s
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function NextAction({ onClick, children }: Children & { onClick: () => void }) {
  return (
    <button className="primary" onClick={onClick}>
      {children}
      <ArrowRight size={17} />
    </button>
  );
}
export const useClip = () => "a" + useId().replace(/\W/g, "");
export function point(e: RPointer<SVGElement>) {
  const svg = e.currentTarget.ownerSVGElement ?? (e.currentTarget as SVGSVGElement);
  const rect = svg.getBoundingClientRect(),
    inv = svg.getScreenCTM()?.inverse();
  return inv
    ? new DOMPoint(e.clientX, e.clientY).matrixTransform(inv)
    : { x: e.clientX - rect.x, y: e.clientY - rect.y };
}
export function useDrag(set: (i: number, x: number, y: number) => void) {
  const grab = useRef<number | null>(null);
  const [active, mark] = useState<number | null>(null);
  return {
    active,
    bind: (i: number) => ({
      onPointerDown: (e: RPointer<SVGElement>) => {
        e.stopPropagation();
        e.preventDefault();
        grab.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        mark(i);
        const { x, y } = point(e);
        set(i, x, y);
      },
      onPointerMove: (e: RPointer<SVGElement>) => {
        if (e.pointerId === grab.current && e.currentTarget.hasPointerCapture(e.pointerId)) {
          const { x, y } = point(e);
          set(i, x, y);
        }
      },
      onLostPointerCapture: () => {
        grab.current = null;
        mark(null);
      },
      style: { cursor: active === i ? "grabbing" : "grab", touchAction: "none" } as const,
    }),
  };
}
export function axes(
  x1: number,
  x2: number,
  y1: number,
  y2: number,
  H = 306,
  W = 550,
  left = 54,
  top = 21,
  right = 21,
) {
  const w = W - left - right,
    h = H - top - 39,
    base = top + h;
  return {
    x1,
    x2,
    y1,
    y2,
    W,
    H,
    w,
    h,
    left,
    top,
    right: W - right,
    base,
    X: (x: number) => left + (w * (x - x1)) / (x2 - x1),
    Y: (y: number) => base - (h * (y - y1)) / (y2 - y1),
    x: (v: number) => x1 + (x2 - x1) * clamp((v - left) / w, 0, 1),
    y: (v: number) => y1 + (y2 - y1) * clamp((base - v) / h, 0, 1),
  };
}
export type Axis = ReturnType<typeof axes>;
export function ticks(a: number, b: number, n = 6) {
  const raw = (b - a) / n,
    unit = 10 ** Math.floor(Math.log10(raw)),
    step = [1, 2, 2.5, 5, 10].find((x) => x >= raw / unit)! * unit;
  if (!step || !Number.isFinite(step)) return [];
  const start = Math.ceil(a / step - 1e-8);
  return seq(Math.floor(b / step + 1e-8) - start + 1).map((i) => Number(((i + start) * step).toPrecision(9)));
}
export function Plot({
  axis: a,
  title,
  children,
  xt,
  yt,
  xLabel,
  yLabel,
  yText = fmtTick,
  xText = fmtTick,
  hideGrid = false,
  overlay,
}: Children & {
  axis: Axis;
  title: string;
  xt?: number[];
  yt?: number[];
  xLabel?: string;
  yLabel?: string;
  yText?: (n: number) => string;
  xText?: (n: number) => string;
  hideGrid?: boolean;
  overlay?: ReactNode;
}) {
  const id = useClip();
  return (
    <svg className="plot" role="img" aria-label={title} viewBox={`0 0 ${a.W} ${a.H}`}>
      <defs>
        <clipPath id={id}>
          <rect x={a.left - 1} y={a.top - 1} width={a.w + 2} height={a.h + 2} />
        </clipPath>
      </defs>
      {(yt ?? ticks(a.y1, a.y2, 5)).map((v) => (
        <g key={v}>
          {!hideGrid && (
            <line
              x1={a.left}
              x2={a.right}
              y1={a.Y(v)}
              y2={a.Y(v)}
              stroke={grid}
              strokeDasharray={v ? "4 4" : undefined}
            />
          )}
          <text x={a.left - 10} y={a.Y(v) + 4} textAnchor="end">
            {yText(v)}
          </text>
        </g>
      ))}
      <path d={`M ${a.left} ${a.top} V ${a.base} H ${a.right}`} fill="none" stroke="#a0b1ae" />
      {(xt ?? ticks(a.x1, a.x2, 7)).map((v) => (
        <g key={v}>
          <line x1={a.X(v)} x2={a.X(v)} y1={a.base} y2={a.base + 5} stroke="#a0b1ae" />
          <text x={a.X(v)} y={a.base + 21} textAnchor="middle">
            {xText(v)}
          </text>
        </g>
      ))}
      {xLabel && (
        <text x={(a.left + a.right) / 2} y={a.H - 1} textAnchor="middle">
          {xLabel}
        </text>
      )}
      {yLabel && (
        <text x={a.left} y={a.top - 9}>
          {yLabel}
        </text>
      )}
      <g clipPath={`url(#${id})`}>{children}</g>
      {overlay}
    </svg>
  );
}
function fmtTick(x: number) {
  return fmt(x, 3);
}
export function curve(a: Axis, fn: (v: number) => number, from = a.x1, to = a.x2, n = 180) {
  return seq(n + 1)
    .map((i) => {
      const v = from + ((to - from) * i) / n;
      const h = fn(v);
      return (i ? "L" : "M") + a.X(v).toFixed(2) + " " + a.Y(Number.isFinite(h) ? h : a.y2).toFixed(2);
    })
    .join("");
}
export function Area({
  a,
  fn,
  from,
  to,
  color,
  opacity = 0.25,
}: {
  a: Axis;
  fn: (x: number) => number;
  from: number;
  to: number;
  color: string;
  opacity?: number;
}) {
  const start = clamp(from, a.x1, a.x2),
    end = clamp(to, a.x1, a.x2);
  if (start >= end) return null;
  return (
    <path
      d={curve(a, fn, start, end) + "L" + a.X(end) + " " + a.base + "H" + a.X(start) + "Z"}
      fill={color}
      fillOpacity={opacity}
    />
  );
}
export function Line({
  a,
  x,
  color = teal,
  dash = false,
  width = 2,
}: {
  a: Axis;
  x: number;
  color?: string;
  dash?: boolean;
  width?: number;
}) {
  return (
    <line
      x1={a.X(x)}
      x2={a.X(x)}
      y1={a.top}
      y2={a.base}
      stroke={color}
      strokeWidth={width}
      strokeDasharray={dash ? "6 4" : undefined}
    />
  );
}
export function Bars({
  a,
  values,
  base = 0,
  width = 0.86,
  mark,
  color = teal,
  choose,
}: {
  a: Axis;
  values: number[];
  base?: number;
  width?: number;
  mark?: (k: number) => boolean;
  color?: string;
  choose?: (k: number) => void;
}) {
  return (
    <>
      {values.map((v, i) => (
        <rect
          key={i}
          x={a.X(i + base - width / 2)}
          y={a.Y(v)}
          width={Math.max(1, a.X(width) - a.X(0))}
          height={Math.max(0, a.base - a.Y(v))}
          rx={2}
          fill={mark && !mark(i + base) ? "#c7d9d4" : color}
          onClick={choose ? () => choose(i + base) : undefined}
          style={{ cursor: choose ? "pointer" : "default" }}
        >
          <title>
            {i + base} · {fmt(v, 5)}
          </title>
        </rect>
      ))}
    </>
  );
}
