// Numerical models are pure and free of React so that every teaching example is testable offline.
export type Tone = "green" | "purple" | "orange" | "gray" | "red" | "blue";
export type Cell = string | number | { text: string | number; tone: Tone };
export type Row = { label: string; value: number; tone?: Tone; display?: string };
export type Trace = {
  label: string;
  points: [number, number][];
  tone?: Tone;
  mode?: "line" | "dots" | "both" | "area";
};
// A table may use a different row order from the corresponding control.
export type TableInput = { index: number; matrix?: boolean; order?: number[] };
// Map a draggable mark back to the control's original unit.
export type Track = { index: number; zero?: number; unit?: number };
export type Figure = (
  | { kind: "plants"; heights: (number | null)[] }
  | { kind: "bars"; rows: Row[]; min?: number; max?: number }
  | { kind: "table"; columns: string[]; rows: Cell[][]; select?: TableInput }
  | { kind: "tiles"; columns: number; cells: Cell[] }
  | { kind: "line"; min: number; max: number; points: Row[]; marks?: Row[]; band?: [number, number] }
  | {
      kind: "plot";
      x: string;
      y: string;
      series: Trace[];
      xlim?: [number, number];
      ylim?: [number, number];
      marks?: Row[];
      band?: [number, number];
    }
  | { kind: "parts"; rows: { label: string; parts: Row[] }[]; max?: number }
) & { caption: string; track?: Track };
export type Control = {
  label: string;
  min: number;
  max: number;
  step: number;
  initial: number;
  unit?: string;
  // Short choices indexed by 0,1,..., min=0, step=1, max=choices.length-1.
  choices?: string[];
  embedded?: boolean;
  // Restrict a control to part of a multi-stage example (one-based).
  steps?: number[];
};
export type Frame = {
  title: string;
  why: string;
  math?: string | string[];
  // A numerical or logical readout for the present setting.
  result: string;
  figure: Figure;
};
export type Check = { question: string; answers: string[]; correct: number; feedback: string[] };
export type Guide = {
  // Zero-based position of the most directly related teaching block within this unit.
  block: number;
  title: string;
  setup: string;
  controls: Control[];
  // Optional contrast scenario. The array is in the same order as controls.
  compare: { label: string; values: number[] };
  frames: (values: number[]) => Frame[];
  check: Check;
};
export type Guides = Record<string, Guide>;
export const dial = (
  label: string,
  min: number,
  max: number,
  step: number,
  initial: number,
  unit?: string,
): Control => ({ label, min, max, step, initial, unit });
export const pick = (label: string, choices: string[], initial = 0): Control => ({
  label,
  min: 0,
  max: choices.length - 1,
  step: 1,
  initial,
  choices,
});
export const cell = (text: string | number, tone: Tone = "green"): Cell => ({ text, tone });
export const row = (label: string, value: number, tone: Tone = "green", display?: string): Row => ({
  label,
  value,
  tone,
  display,
});
export const bars = (caption: string, rows: Row[], max?: number): Figure => ({
  kind: "bars",
  caption,
  rows,
  max,
});
export const table = (caption: string, columns: string[], rows: Cell[][], select?: TableInput): Figure => ({
  kind: "table",
  caption,
  columns,
  rows,
  select,
});
export const tiles = (caption: string, columns: number, cells: Cell[]): Figure => ({
  kind: "tiles",
  caption,
  columns,
  cells,
});
export const line = (
  caption: string,
  min: number,
  max: number,
  points: Row[],
  marks: Row[] = [],
  band?: [number, number],
  track?: Track,
): Figure => ({ kind: "line", caption, min, max, points, marks, band, track });
export const tex = String.raw;
