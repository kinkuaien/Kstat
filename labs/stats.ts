import { mean, sampleVariance, sum } from "simple-statistics";
import normalCDF from "@stdlib/stats-base-dists-normal-cdf";
import normalPDF from "@stdlib/stats-base-dists-normal-pdf";
import normalQuantile from "@stdlib/stats-base-dists-normal-quantile";
import tCDF from "@stdlib/stats-base-dists-t-cdf";
import tPDF from "@stdlib/stats-base-dists-t-pdf";
import tQuantile from "@stdlib/stats-base-dists-t-quantile";
import fCDF from "@stdlib/stats-base-dists-f-cdf";
import fPDF from "@stdlib/stats-base-dists-f-pdf";
import fQuantile from "@stdlib/stats-base-dists-f-quantile";
import chiCDF from "@stdlib/stats-base-dists-chisquare-cdf";
import chiPDF from "@stdlib/stats-base-dists-chisquare-pdf";
import chiQuantile from "@stdlib/stats-base-dists-chisquare-quantile";
import gammaInc from "@stdlib/math-base-special-gammainc";
import binomialPMF from "@stdlib/stats-base-dists-binomial-pmf";
import poissonPMF from "@stdlib/stats-base-dists-poisson-pmf";

export { mean, sampleVariance, sum, binomialPMF, poissonPMF, normalCDF, normalQuantile, normalPDF, tQuantile };
export { summarize, courseQuantile, dataFor, isAnswer } from "../prototype/src/stats.ts";
export type Family = "z" | "t" | "χ²" | "F";
export type Tail = "左尾" | "双尾" | "右尾";
export const seq = (n: number) => Array.from({ length: n }, (_, i) => i);
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export const square = (n: number) => n * n;
export const fmt = (x: number | null | undefined, digits = 3) =>
  x == null || !Number.isFinite(x)
    ? "—"
    : Math.abs(x) >= 1e6 || (x !== 0 && Math.abs(x) < 0.5 * 10 ** -digits)
      ? x.toExponential(2)
      : String(Number(x.toFixed(digits)));
export const pct = (p: number, d = 1) => fmt(p * 100, d) + "%";
export const sigma = (x: number[]) => Math.sqrt(sampleVariance(x));

function finite(data: number[], n = 1) {
  if (data.length < n || !data.every(Number.isFinite)) throw new RangeError("观测个数不足或含非有限值");
}
function ok(cond: boolean) {
  if (!cond) throw new RangeError("参数不在适用范围内");
}
export const invZ = (p: number) => normalQuantile(p, 0, 1);
export const zCDF = (x: number) => normalCDF(x, 0, 1);

// On the right, subtract the two survival probabilities. Both CDFs
// can round to 1 even while there is a measurable interval between them.
export function normalParts(a: number, b: number, mu = 0, sd = 1) {
  ok([a, b, mu, sd].every(Number.isFinite) && a <= b && sd > 0);
  const za = (a - mu) / sd,
    zb = (b - mu) / sd;
  const left = zCDF(za),
    right = zCDF(-zb);
  const middle = za >= 0 ? zCDF(-za) - right : zCDF(zb) - left;
  return { left, middle, right, za, zb };
}

export function distribution(family: Family, df = 8, df2 = 12) {
  ok(df > 0 && df2 > 0);
  switch (family) {
    case "z":
      return { pdf: (x: number) => normalPDF(x, 0, 1), cdf: zCDF, upper: (x: number) => zCDF(-x), q: invZ };
    case "t":
      return {
        pdf: (x: number) => tPDF(x, df),
        cdf: (x: number) => tCDF(x, df),
        upper: (x: number) => tCDF(-x, df),
        q: (p: number) => tQuantile(p, df),
      };
    case "χ²":
      return {
        pdf: (x: number) => chiPDF(x, df),
        cdf: (x: number) => chiCDF(x, df),
        upper: (x: number) => (x <= 0 ? 1 : gammaInc(x / 2, df / 2, true, true)),
        q: (p: number) => chiQuantile(p, df),
      };
    case "F":
      return {
        pdf: (x: number) => fPDF(x, df, df2),
        cdf: (x: number) => fCDF(x, df, df2),
        upper: (x: number) => (x <= 0 ? 1 : fCDF(1 / x, df2, df)),
        q: (p: number) => fQuantile(p, df, df2),
      };
  }
}

export function decision(family: Family, statistic: number, alpha: number, tail: Tail, df = 8, df2 = 12) {
  ok(Number.isFinite(statistic) && alpha > 0 && alpha < 1);
  const dist = distribution(family, df, df2);
  const left = dist.cdf(statistic),
    right = dist.upper(statistic);
  const p = tail === "左尾" ? left : tail === "右尾" ? right : Math.min(1, 2 * Math.min(left, right));
  const a = tail === "双尾" ? alpha / 2 : alpha;
  const lo = tail === "右尾" ? null : dist.q(a),
    hi = tail === "左尾" ? null : dist.q(1 - a);
  return { p, reject: p <= alpha, lo, hi };
}

export type IntervalKind = "已知 σ" | "未知 σ" | "比率" | "方差" | "两均值差";
export function interval(
  kind: IntervalKind,
  estimate: number,
  sd: number,
  n: number,
  level: number,
  correct = false,
) {
  ok(Number.isInteger(n) && n >= 2 && sd >= 0 && level > 0 && level < 1 && Number.isFinite(estimate + sd));
  const a = (1 - level) / 2,
    v = n - 1;
  if (kind === "方差") {
    const low = (v * sd ** 2) / chiQuantile(1 - a, v),
      high = (v * sd ** 2) / chiQuantile(a, v);
    return { low, high, width: high - low, center: sd ** 2, se: null, critical: null };
  }
  const two = kind === "两均值差";
  const proportion = kind === "比率";
  if (proportion) ok(estimate >= 0 && estimate <= 1);
  const se = proportion ? Math.sqrt((estimate * (1 - estimate)) / n) : sd * Math.sqrt((two ? 2 : 1) / n);
  const critical = kind === "未知 σ" || two ? tQuantile(1 - a, two ? 2 * v : v) : invZ(1 - a);
  const h = critical * se + (proportion && correct ? 0.5 / n : 0);
  return { low: estimate - h, high: estimate + h, width: 2 * h, center: estimate, se, critical };
}

export function choose(n: number, k: number) {
  if (k < 0 || k > n || !Number.isInteger(n) || !Number.isInteger(k)) return 0;
  let b = 1;
  for (let i = 1; i <= Math.min(k, n - k); i++) b *= (n + 1 - i) / i;
  return b;
}
export function hyper(k: number, N: number, K: number, n: number) {
  ok([N, K, n].every(Number.isInteger) && K >= 0 && K <= N && n >= 0 && n <= N);
  return (choose(K, k) * choose(N - K, n - k)) / choose(N, n);
}
export function exactBinomial(x: number, n: number, p: number, tail: Tail) {
  ok(Number.isInteger(n) && n > 0 && Number.isInteger(x) && x >= 0 && x <= n && p >= 0 && p <= 1);
  const mass = binomialPMF(x, n, p);
  return Math.min(
    1,
    sum(
      seq(n + 1)
        .filter((i) =>
          tail === "左尾" ? i <= x : tail === "右尾" ? i >= x : binomialPMF(i, n, p) <= mass * (1 + 1e-7),
        )
        .map((i) => binomialPMF(i, n, p)),
    ),
  );
}
export function powerZ(delta: number, n: number, sd: number, alpha: number, tail: Tail) {
  ok(n > 0 && sd > 0 && alpha > 0 && alpha < 1);
  const effect = (delta * Math.sqrt(n)) / sd;
  const c = invZ(1 - alpha / (tail === "双尾" ? 2 : 1));
  const power = (tail === "右尾" ? 0 : zCDF(-c - effect)) + (tail === "左尾" ? 0 : zCDF(effect - c));
  return { power, beta: 1 - power, c, effect };
}

export type TestMode = "合并方差" | "Welch" | "配对" | "已知方差";
export function compare(x: number[], y: number[], mode: TestMode) {
  finite(x, 2);
  finite(y, 2);
  const n = x.length,
    m = y.length,
    ax = mean(x),
    ay = mean(y);
  const d = ax - ay,
    vx = sampleVariance(x),
    vy = sampleVariance(y);
  let se = Math.sqrt(vx / n + vy / m),
    df = n + m - 2;
  if (mode === "配对") {
    ok(n === m);
    df = n - 1;
    se = sigma(x.map((v, i) => v - y[i])) / Math.sqrt(n);
  }
  if (mode === "合并方差") se = Math.sqrt((((n - 1) * vx + (m - 1) * vy) / df) * (1 / n + 1 / m));
  if (mode === "Welch") df = se ** 4 / ((vx / n) ** 2 / (n - 1) + (vy / m) ** 2 / (m - 1));
  if (mode === "已知方差") df = Infinity;
  if (se <= Number.EPSILON * Math.max(1, ...x.map(Math.abs), ...y.map(Math.abs)) * 8)
    return { d, df: null, se: 0, t: null, p: null };
  const t = d / se,
    p = mode === "已知方差" ? 2 * zCDF(-Math.abs(t)) : 2 * tCDF(-Math.abs(t), df);
  return { d, df, se, t, p };
}

export function oneWay(groups: number[][]) {
  ok(groups.length >= 2);
  groups.forEach((g) => finite(g));
  const data = groups.flat(),
    n = data.length,
    k = groups.length;
  ok(n > k);
  const centers = groups.map((g) => mean(g)),
    grand = mean(data);
  const ssA = sum(groups.map((g, i) => g.length * square(centers[i] - grand)));
  const ssE = sum(groups.map((g, i) => sum(g.map((x) => square(x - centers[i])))));
  const dfA = k - 1,
    dfE = n - k,
    msA = ssA / dfA,
    msE = ssE / dfE;
  const f = msE > 0 && groups.some((g) => g.some((x) => x !== g[0])) ? msA / msE : null;
  const p = f === null ? null : distribution("F", dfA, dfE).upper(f);
  return { centers, grand, n, dfA, dfE, ssA, ssE, ssT: ssA + ssE, msA, msE, f, p };
}

export function ranks(x: number[]) {
  finite(x);
  return x.map((v) => 1 + x.filter((y) => y < v).length + (x.filter((y) => y === v).length - 1) / 2);
}

export function regression(x: number[], y: number[]) {
  finite(x, 3);
  finite(y, 3);
  ok(x.length === y.length);
  const n = x.length,
    xm = mean(x),
    ym = mean(y),
    df = n - 2;
  const xx = sum(x.map((v) => square(v - xm))),
    yy = sum(y.map((v) => square(v - ym)));
  const xy = sum(x.map((v, i) => (v - xm) * (y[i] - ym)));
  if (xx <= 0 || x.every((v) => v === x[0])) return null;
  const constant = y.every((v) => v === y[0]);
  const b = constant ? 0 : xy / xx,
    a = constant ? y[0] : ym - b * xm,
    r = yy > 0 && !constant ? clamp(xy / Math.sqrt(xx * yy), -1, 1) : null;
  const fitted = x.map((v) => a + b * v),
    resid = fitted.map((v, i) => y[i] - v);
  const sse = sum(resid.map(square)),
    mse = sse / df,
    seb = Math.sqrt(mse / xx);
  const t = seb > 0 && sse > Number.EPSILON ** 2 * 64 * Math.max(...y.map(square)) * n ? b / seb : null;
  const p = t !== null ? 2 * tCDF(-Math.abs(t), df) : null;
  const predict = (v: number, level = 0.95, individual = false) => {
    ok(Number.isFinite(v) && level > 0 && level < 1);
    const mid = a + b * v,
      se = Math.sqrt(mse * ((individual ? 1 : 0) + 1 / n + square(v - xm) / xx)),
      h = tQuantile((1 + level) / 2, df) * se;
    return { mid, low: mid - h, high: mid + h, se };
  };
  return {
    n,
    xm,
    ym,
    xx,
    yy,
    xy,
    a,
    b,
    r,
    r2: r === null ? null : r * r,
    df,
    cov: xy / (n - 1),
    fitted,
    resid,
    mse,
    sse,
    seb,
    t,
    p,
    predict,
  };
}
export function kendall(x: number[], y: number[]) {
  finite(x, 2);
  finite(y, 2);
  ok(x.length === y.length);
  let c = 0,
    d = 0,
    tx = 0,
    ty = 0,
    both = 0;
  for (let i = 1; i < x.length; i++)
    for (let j = 0; j < i; j++) {
      const dx = x[i] - x[j],
        dy = y[i] - y[j];
      if (dx * dy > 0) c++;
      else if (dx * dy < 0) d++;
      else if (dx && !dy) ty++;
      else if (dy && !dx) tx++;
      else both++;
    }
  const denom = Math.sqrt((c + d + tx) * (c + d + ty));
  return { c, d, tx, ty, both, tau: denom ? (c - d) / denom : null };
}

export function goodness(obs: number[], expected: number[], correct = false, df = obs.length - 1) {
  finite(obs, 2);
  finite(expected, 2);
  ok(df > 0 && obs.length === expected.length && obs.every((x) => x >= 0) && expected.every((x) => x > 0));
  ok(Math.abs(sum(obs) - sum(expected)) < 1e-8);
  const parts = obs.map(
    (x, i) => square(Math.max(0, Math.abs(x - expected[i]) - (correct ? 0.5 : 0))) / expected[i],
  );
  const stat = sum(parts);
  return { stat, parts, p: distribution("χ²", df).upper(stat), df };
}
export function table2x2(obs: number[], correct = false) {
  ok(obs.length === 4 && obs.every((v) => Number.isInteger(v) && v >= 0));
  const [a, b, c] = obs,
    N = sum(obs),
    K = a + c,
    n = a + b;
  ok(K > 0 && K < N && n > 0 && n < N);
  const expected = [n * K, n * (N - K), (N - n) * K, (N - n) * (N - K)].map((v) => v / N);
  const mass = hyper(a, N, K, n);
  const fisher = Math.min(
    1,
    sum(
      seq(Math.min(K, n) + 1)
        .map((i) => hyper(i, N, K, n))
        .filter((v) => v <= mass * (1 + 1e-7)),
    ),
  );
  return { ...goodness(obs, expected, correct, 1), expected, fisher };
}
export function signed(d: number[]) {
  finite(d);
  const diffs = d.filter((x) => x !== 0),
    n = diffs.length,
    plus = diffs.filter((x) => x > 0).length;
  const r = n ? ranks(diffs.map(Math.abs)) : [];
  const wPlus = sum(r.filter((_, i) => diffs[i] > 0));
  return {
    n,
    plus,
    minus: n - plus,
    ties: d.length - n,
    r,
    wPlus,
    wMinus: sum(r) - wPlus,
    p: n ? exactBinomial(plus, n, 0.5, "双尾") : null,
  };
}

export function kruskal(groups: number[][]) {
  ok(groups.length >= 2);
  groups.forEach((g) => finite(g));
  const data = groups.flat(),
    r = ranks(data),
    n = data.length,
    df = groups.length - 1;
  let pos = 0;
  const totals = groups.map((g) => {
    const s = sum(r.slice(pos, pos + g.length));
    pos += g.length;
    return s;
  });
  const h = (12 / (n * (n + 1))) * sum(totals.map((t, i) => (t * t) / groups[i].length)) - 3 * (n + 1);
  const counts = [...new Set(data)].map((v) => data.filter((x) => x === v).length);
  const correction = 1 - sum(counts.map((t) => t ** 3 - t)) / (n ** 3 - n);
  const stat = correction ? Math.max(0, h / correction) : null;
  return { r, totals, stat, df, correction, p: stat === null ? null : distribution("χ²", df).upper(stat) };
}

export function fisherInterval(r: number, n: number, level = 0.95) {
  if (Math.abs(r) >= 1 || !Number.isFinite(r) || n <= 3 || !Number.isInteger(n)) return null;
  const z = Math.atanh(r),
    se = 1 / Math.sqrt(n - 3),
    h = se * invZ((1 + level) / 2);
  return { z, se, low: Math.tanh(z - h), high: Math.tanh(z + h) };
}
export function quadratic(x: number[], y: number[]) {
  const base = regression(x, y),
    model = regression(x, x.map(square));
  if (!base || !model || new Set(x).size < 3 || model.sse < 1e-18) return null;
  const c = sum(model.resid.map((r, i) => r * base.resid[i])) / model.sse;
  const b = base.b - c * model.b,
    a = base.a - c * model.a;
  const evaluate = (v: number) => a + b * v + c * v * v;
  return { a, b, c, evaluate, sse: sum(x.map((v, i) => square(evaluate(v) - y[i]))) };
}

// Small-sample conditional distributions. Keep repeated outcomes with their multiplicities.
export function rankSumExact(x: number[], y: number[]) {
  finite(x);
  finite(y);
  const ranksAll = ranks(x.concat(y)),
    n = ranksAll.length,
    m = x.length;
  ok(n <= 18);
  const center = (m * (n + 1)) / 2,
    w = sum(ranksAll.slice(0, m)),
    values: number[] = [];
  function visit(begin: number, remaining: number, v: number) {
    if (!remaining) {
      values.push(v);
      return;
    }
    for (let i = begin; i <= n - remaining; i++) visit(i + 1, remaining - 1, v + ranksAll[i]);
  }
  visit(0, m, 0);
  const extreme = values.filter((v) => Math.abs(v - center) >= Math.abs(w - center)).length;
  return { r: ranksAll, w, other: (n * (n + 1)) / 2 - w, center, values, extreme, p: extreme / values.length };
}
export function signedRankExact(d: number[]) {
  const s = signed(d);
  ok(s.n <= 16);
  if (!s.n) return { ...s, exact: null, extreme: 0, total: 0 };
  let sums = [0];
  for (const r of s.r) sums = sums.concat(sums.map((v) => v + r));
  const center = sum(s.r) / 2,
    extreme = sums.filter((v) => Math.abs(v - center) >= Math.abs(s.wPlus - center)).length;
  return { ...s, exact: extreme / sums.length, extreme, total: sums.length };
}
export function mcnemar(b: number, c: number) {
  ok([b, c].every((v) => Number.isInteger(v) && v >= 0));
  if (!b && !c) return { stat: null, p: null, exact: null };
  const stat = square(b - c) / (b + c);
  return { stat, p: distribution("χ²", 1).upper(stat), exact: exactBinomial(b, b + c, 0.5, "双尾") };
}
export function fitRatio(obs: number[], ratio: number[], correct = false) {
  ok(
    obs.length === ratio.length && ratio.every((v) => v > 0) && obs.every((v) => Number.isInteger(v) && v >= 0),
  );
  const expected = ratio.map((v) => (v * sum(obs)) / sum(ratio));
  return { ...goodness(obs, expected, correct), expected };
}
