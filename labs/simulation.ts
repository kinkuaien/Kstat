import { mean, seq, sigma } from "./stats.ts";
export function randomStream(seed: number) {
  let v = 1 + (Math.abs(Math.floor(seed)) % 2147483646);
  return () => {
    v = (v * 16807) % 2147483647;
    return v / 2147483647;
  };
}
export function normalDraw(rng: () => number) {
  return Math.sqrt(-2 * Math.log(rng())) * Math.cos(2 * Math.PI * rng());
}
export type Source = "整数 0–9" | "偏态总体" | "正态总体" | "是非结果" | "两均值之差" | "两比率之差" | "0 或 2";
export function population(source: Source, n: number, p = 0.4, q = 0.65) {
  switch (source) {
    case "整数 0–9":
      return { mu: 4.5, se: Math.sqrt(8.25 / n), draw: (r: () => number) => Math.floor(r() * 10) };
    case "偏态总体":
      return { mu: 1, se: 1 / Math.sqrt(n), draw: (r: () => number) => -Math.log(r()) };
    case "正态总体":
      return { mu: 10, se: 2 / Math.sqrt(n), draw: (r: () => number) => 10 + 2 * normalDraw(r) };
    case "是非结果":
      return { mu: p, se: Math.sqrt((p * (1 - p)) / n), draw: (r: () => number) => +(r() < p) };
    case "两比率之差":
      return {
        mu: p - q,
        se: Math.sqrt((p * (1 - p) + q * (1 - q)) / n),
        draw: (r: () => number) => +(r() < p),
        draw2: (r: () => number) => +(r() < q),
      };
    case "两均值之差":
      return {
        mu: 2,
        se: Math.sqrt(13 / n),
        draw: (r: () => number) => 12 + 3 * normalDraw(r),
        draw2: (r: () => number) => 10 + 2 * normalDraw(r),
      };
    case "0 或 2":
      return { mu: 1, se: 1 / Math.sqrt(n), draw: (r: () => number) => (r() < 0.5 ? 0 : 2) };
  }
}
export function samples(seed: number, source: Source, n: number, p: number, q: number, count: number) {
  const rng = randomStream(seed),
    { mu, se, draw, draw2 } = population(source, n, p, q);
  const history: number[] = [],
    first: number[] = [],
    draws: number[][] = [],
    seconds: number[][] = [];
  for (let i = 0; i < count; i++) {
    const x = seq(n).map(() => draw(rng)),
      y = draw2 ? seq(n).map(() => draw2(rng)) : [];
    history.push(mean(x) - (draw2 ? mean(y) : 0));
    first.push(x[0]);
    draws.push(x);
    seconds.push(y);
  }
  return { mu, se, history, first, draws, seconds };
}
export function bins(data: number[], min: number, max: number, total: number) {
  const groups = seq(total).map(() => 0);
  for (const v of data) {
    if (v < min || v > max) continue;
    groups[Math.min(total - 1, Math.floor(((v - min) * total) / (max - min)))]++;
  }
  return groups;
}
export function trialStats(seed: number, n: number, rep: number) {
  const rng = randomStream(seed),
    mu = 10,
    sd = 2;
  return seq(rep).map(() => {
    const sample = seq(n).map(() => mu + sd * normalDraw(rng));
    return { mean: mean(sample), sd: sigma(sample) };
  });
}
