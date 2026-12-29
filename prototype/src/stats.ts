import { mean, median, sampleVariance, variance, quantile } from "simple-statistics";

// 本节以课件第二章 PDF 26 页为原始状态。0—100 为讲解用整数范围。
export const ORIGINAL = 100;
export const LOW = 0;
export const HIGH = 100;

export function dataFor(last: number): number[] {
  if (!Number.isInteger(last) || last < LOW || last > HIGH) throw new RangeError("第六个数应为 0 到 100 的整数");
  return [1, 2, 3, 4, 5, last];
}

function validated(x: readonly number[]) {
  if (!x.length || !x.every(Number.isFinite)) throw new RangeError("请给出有限的观测值");
}

// 课件式（2.8）。只在 0 < p < 1 使用内部分支。端点与 R 的 type=2 约定一致。
export function courseQuantile(values: readonly number[], p: number) {
  validated(values);
  if (!(p >= 0 && p <= 1)) throw new RangeError("p 必须在 0 和 1 之间");
  const x = [...values].sort((a, b) => a - b);
  if (p === 0 || p === 1) return x[p === 0 ? 0 : x.length - 1];
  const pos = p * x.length;
  const n = Math.round(pos);
  if (n > 0 && n < x.length && Math.abs(pos - n) <= 4 * Number.EPSILON * Math.max(1, pos))
    return x[n - 1] / 2 + x[n] / 2;
  return x[Math.min(x.length - 1, Math.floor(pos))];
}

export function summarize(x: number[]) {
  validated(x);
  const ordered = x.map((value, i) => ({ value, i })).sort((a,b)=>a.value-b.value || a.i-b.i);
  const avg = mean(x);
  const med = median(x);
  const ss = x.reduce((total, v) => total + (v - avg) ** 2, 0);
  const s2 = x.length > 1 ? sampleVariance(x) : null;
  const varPop = variance(x);
  if (![avg, med, ss, s2 ?? 0, varPop].every(Number.isFinite)) throw new RangeError("数据超出本节的计算范围");
  return {
    x, ordered, sum: x.reduce((a,b)=>a+b,0), avg, med, ss,
    s2, sd: s2 === null ? null : Math.sqrt(s2), varPop, sdPop: Math.sqrt(varPop),
    type2: [courseQuantile(x, .25), med, courseQuantile(x, .75)],
    type7: [.25, .5, .75].map(p => quantile(x, p)),
  };
}

export function isAnswer(input: string, answer: number, tolerance = 1e-8) {
  const text = input.normalize("NFKC").trim();
  return /^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)$/.test(text)
    && Number.isFinite(Number(text)) && Math.abs(Number(text) - answer) <= tolerance;
}
