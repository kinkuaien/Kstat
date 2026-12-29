import { seq } from "./stats.ts";
import { randomStream } from "./simulation.ts";

export function shuffled<T>(values: readonly T[], random = Math.random) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const indexRows = (s: string[]) => s.map((row) => [...row].map(Number));
export const complete = indexRows(["462153", "164352", "341526"]);
export const incomplete = indexRows(["613", "251", "451", "134", "423", "235", "456", "264", "356", "621"]);
export const latin = ["ABCDE", "BADEC", "CEBAD", "DCEBA", "EDACB"].map((row) =>
  [...row].map((c) => " ABCDE".indexOf(c)),
);
export const splitA = indexRows(["321", "231", "132"]);
export const splitB = indexRows(["2413", "3214", "1432", "1342", "2143", "3124", "2413", "2341", "2314"]);
export const l9 = indexRows(["1111", "1222", "1333", "2123", "2231", "2312", "3132", "3213", "3321"]);
export const l8 = seq(8).map((i) => {
  const a = (i >> 2) & 1,
    b = (i >> 1) & 1,
    c = i & 1;
  return [a, b, a ^ b, c, a ^ c, b ^ c, a ^ b ^ c].map((v) => v + 1);
});
export const factors = ["A", "B", "C", "D", "E"];
export const headings = [
  [1, 2, 4],
  [1, 2, 4, 7],
  [1, 2, 4, 6],
  [1, 2, 4, 6, 7],
];
export function aliases(cols: number[]) {
  const names = seq(7).map(() => [] as string[]);
  cols.forEach((v, i) => names[v - 1].push(factors[i]));
  for (let i = 0; i < cols.length; i++)
    for (let j = i + 1; j < cols.length; j++) {
      const k = l8[0].findIndex((_, c) =>
        l8.every((row) => (row[cols[i] - 1] === row[cols[j] - 1] ? 1 : 2) === row[c]),
      );
      names[k].push(factors[i] + factors[j]);
    }
  return names;
}
export function transpose(rows: number[][]) {
  return rows[0].map((_, c) => rows.map((r) => r[c]));
}
export function swapCells(rows: number[][], i: number, j: number) {
  const flat = rows.flat(),
    cols = rows[0].length;
  if (i < 0 || j < 0 || Math.max(i, j) >= flat.length) throw new RangeError("位置超出表格");
  [flat[i], flat[j]] = [flat[j], flat[i]];
  return rows.map((_, k) => flat.slice(k * cols, (k + 1) * cols));
}
export function checkArrangement(mode: "complete" | "incomplete" | "latin", rows: number[][]) {
  const total = mode === "latin" ? 5 : 6,
    values = seq(total).map((i) => i + 1),
    blockWidth = mode === "incomplete" ? 3 : total;
  const correct = (r: number[]) =>
    r.length === blockWidth && r.every((v) => values.includes(v)) && new Set(r).size === blockWidth;
  const byRow = rows.map(correct),
    byCol = mode === "latin" ? transpose(rows).map(correct) : [];
  const flat = rows.flat(),
    expected = mode === "complete" ? 3 : 5,
    counts = values.map((v) => flat.filter((i) => i === v).length);
  const pairs = values.flatMap((v) =>
    values
      .filter((w) => v < w)
      .map((w) => ({ v, w, times: rows.filter((r) => r.includes(v) && r.includes(w)).length })),
  );
  const balanced = pairs.every((p) => p.times === 2);
  const valid =
    byRow.every(Boolean) &&
    byCol.every(Boolean) &&
    counts.every((v) => v === expected) &&
    (mode !== "incomplete" || balanced);
  return { valid, byRow, byCol, counts, pairs, balanced, expected };
}
export function countLevels(rows: number[][], a: number, b: number, k = 3) {
  return seq(k).map((i) =>
    seq(k).map((j) => rows.filter((row) => row[a] === i + 1 && row[b] === j + 1).length),
  );
}
export function checkOrthogonal(rows: number[][], k: number) {
  const c = transpose(rows),
    target = rows.length / (k * k);
  const singles = c.map((col) =>
    seq(k).every((v) => col.filter((w) => w === v + 1).length === rows.length / k),
  );
  const pairs = c.flatMap((_, i) =>
    seq(i).map((j) => ({
      i: j,
      j: i,
      valid: countLevels(rows, j, i, k)
        .flat()
        .every((n) => n === target),
    })),
  );
  return { singles, pairs, valid: singles.every(Boolean) && pairs.every((p) => p.valid) };
}

export const sampleNames = ["简单随机", "分层随机", "整群", "系统", "典型"];
export const plotHeights = seq(100).map((i) =>
  Math.round(74 + Math.floor(i / 10) * 2.15 + (i % 10 === 0 ? -12 : 0) + Math.sin(i * 17) * 2.5),
);
export function fieldSample(mode: number, seed: number, start: number) {
  const r = randomStream(seed);
  if (mode === 0) return shuffled(seq(100), r).slice(0, 10);
  if (mode === 1)
    return seq(5).flatMap((i) =>
      shuffled(seq(20), r)
        .slice(0, 2)
        .map((v) => v + i * 20),
    );
  if (mode === 2) {
    const row = Math.floor(r() * 10);
    return seq(10).map((i) => row * 10 + i);
  }
  if (mode === 3) return seq(10).map((i) => i * 10 + start);
  return [32, 34, 36, 38, 43, 45, 47, 49, 54, 56];
}
