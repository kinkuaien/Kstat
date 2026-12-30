import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as s from "../labs/stats.ts";
import { samples, trialStats, bins } from "../labs/simulation.ts";
import {
  HR,
  signs,
  grass,
  yields,
  quartets,
  sleep,
  insect,
  binding,
  tooth,
  weights,
  acid,
} from "../labs/data.ts";

const reference = JSON.parse(readFileSync(new URL("r-baseline.json", import.meta.url))).values;
const close = (x, r, msg = "误差", tol = 1e-9) => {
  const error = Math.abs(x - r);
  assert.ok(
    Number.isFinite(x) && (r === 0 ? error < 1e-12 : error / Math.abs(r) <= tol),
    msg + "　计算 " + x + "，基准 " + r,
  );
};
function same(k, ...a) {
  const r = reference[k];
  assert.equal(a.length, r.length, k);
  a.forEach((x, i) => close(x, r[i], k + " / " + i));
}
test("查验均值、方差、比率区间，连续性校正与 R 一致", () => {
  for (const [id, kind, estimate, sd, n, correct] of [
    ["5.1", "已知 σ", 14.5, 2.5, 25, false],
    ["5.2", "未知 σ", 9.27, 1.4, 16, false],
    ["5.3", "比率", 0.04, 0, 10000, false],
    ["5.4", "比率", 0.21, 0, 100, true],
    ["5.5", "方差", 0, s.sigma(acid), 8, false],
  ]) {
    const z = s.interval(kind, estimate, sd, n, 0.95, correct);
    same(id, ...(kind === "比率" ? [] : kind === "方差" ? [sd * sd] : [z.critical]), z.low, z.high);
    close(z.width, z.high - z.low);
  }
  const t = s.compare(tooth[0], tooth[1], "合并方差");
  const h = t.se * s.tQuantile(0.975, t.df);
  same("5.6", t.d - h, t.d + h);
});
test("单尾、双尾与临界值的对偶关系", () => {
  for (const [family, df, df2] of [
    ["t", 1, 4],
    ["t", 14.739, 5],
    ["χ²", 7, 10],
    ["F", 3, 5],
    ["F", 20, 4],
    ["z", 1, 1],
  ]) {
    const d = s.distribution(family, df, df2);
    for (const p of [0.005, 0.025, 0.05, 0.5, 0.8, 0.95, 0.975, 0.995]) {
      const x = d.q(p);
      close(d.cdf(x), p, family);
      close(d.upper(x), 1 - p, family);
    }
    for (const tail of ["双尾", "左尾", "右尾"]) {
      const cut = s.decision(family, d.q(0.5), 0.05, tail, df, df2);
      for (const p of [0.001, 0.04, 0.5, 0.97, 0.999]) {
        const x = d.q(p),
          t = s.decision(family, x, 0.05, tail, df, df2);
        assert.equal(t.reject, (cut.lo !== null && x < cut.lo) || (cut.hi !== null && x > cut.hi));
      }
    }
  }
});
test("精确分布、边界与功效", () => {
  same("6.tea", s.hyper(4, 8, 4, 4), s.hyper(3, 6, 3, 3), s.hyper(3, 8, 4, 4) + s.hyper(4, 8, 4, 4));
  same("7.5", s.exactBinomial(5, 13, 0.2, "右尾"));
  for (const [p, x, q] of [
    [0, 0, 1],
    [1, 10, 1],
    [0, 1, 0],
    [1, 4, 0],
  ])
    close(s.exactBinomial(x, 10, p, "双尾"), q);
  for (const n of [2, 4, 12, 40, 100]) close(s.sum(s.seq(n + 1).map((i) => s.hyper(i, 180, 53, n))), 1);
  for (const tail of ["双尾", "左尾", "右尾"]) close(s.powerZ(0, 30, 5, 0.05, tail).power, 0.05);
  const power = (n, delta = 1) => s.powerZ(delta, n, 3, 0.05, "双尾").power;
  assert.ok(power(80) > power(25));
  close(power(45), power(45, -1));
  close(s.exactBinomial(78, 100, 0.8, "右尾"), reference["7.8"][2]);
});
test("配对、合并方差、Welch、方差比与 F = t²", () => {
  const ftest = ([x, y], key) => {
    const f = s.sampleVariance(x) / s.sampleVariance(y),
      d1 = x.length - 1,
      d2 = y.length - 1;
    same(key, f, d1, d2, s.decision("F", f, 0.05, "双尾", d1, d2).p);
  };
  ftest(tooth, "8.1");
  ftest(insect, "8.2");
  const welch = s.compare(...insect, "Welch"),
    pool = s.compare(...sleep, "合并方差"),
    paired = s.compare(...sleep, "配对");
  same("8.7", welch.t, welch.df, welch.p);
  same("8.8", pool.t, pool.df, pool.p);
  same("8.9", paired.d, paired.se, paired.t, paired.df, paired.p);
  const anova = s.oneWay(sleep),
    a = s.oneWay(binding),
    b = s.oneWay(weights);
  same("9.ss", a.ssA, a.ssE, a.ssT, a.f, a.p);
  close(b.f, reference["9.1"][2]);
  close(b.p, reference["9.1"][3]);
  same("9.3", anova.f, anova.p, pool.t ** 2);
});
test("回归、Fisher 区间和四组数据", () => {
  const { x, y } = grass,
    g = s.regression(x, y),
    ci = s.fisherInterval(g.r, x.length);
  same("10.1", g.a, g.b, g.r2);
  same("10.2", ...quartets.map((q) => s.regression(q.x, q.y).b));
  same("11.1", g.r, g.t, g.df, g.p, ci.low, ci.high);
  same("11.2", g.t * g.t, g.p);
  close(s.regression(s.ranks(x), s.ranks(y)).r, reference["11.5"][0]);
  close(s.kendall(x, y).tau, reference["11.7"][0]);
  close(s.regression(y, x).b * g.b, g.r2);
  close(s.sum(g.resid), 0);
  const at = g.predict(3.9),
    single = g.predict(3.9, 0.95, true);
  assert.ok(single.low < at.low && single.high > at.high);
  close(at.mid, g.fitted[4]);
  const q = s.quadratic([0, 1, 2, 3], [1, 4, 5, 4]);
  close(q.a, 1);
  close(q.b, 4);
  close(q.c, -1);
  close(q.sse, 0);
});
test("适合性、四格表、极小右尾与双向符号", () => {
  const t = s.fitRatio([1503, 99], [3, 1], true),
    m = s.fitRatio([315, 101, 108, 32], [9, 3, 3, 1]);
  same("13.1", t.stat, t.p);
  same("13.2", m.stat, m.df, m.p);
  assert.ok(t.p > 0 && t.p < 1e-66);
  const a = s.table2x2([50, 250, 5, 195], true),
    b = s.table2x2([50, 250, 5, 195]);
  same("13.5", ...a.expected, a.stat, a.df, a.p, b.stat, b.df, b.p);
  close(s.table2x2([3, 1, 1, 3]).fisher, 34 / 70);
  close(s.mcnemar(15, 5).stat, 5);
  const changes = HR[0].map((v, i) => v - HR[1][i]);
  for (const [id, d] of [
    ["13.11", signs.map((x) => x - 180)],
    ["13.12", changes],
  ]) {
    const w = s.signed(d);
    same(id, w.plus, w.minus, w.ties, w.p);
    close(w.p, s.signed(d.map((x) => -x)).p);
  }
  const w = s.signedRankExact(changes.slice(0, 5).map((x) => -x));
  same("13.signed", w.wMinus, w.wPlus);
  close(w.exact, 0.125);
  const u = s.rankSumExact(...yields);
  same("13.ranks", u.w, u.other);
  close(u.p, 0.2);
  assert.equal(u.values.length, 70);
  const h = s.kruskal([
    [1, 2],
    [3, 4],
    [5, 6],
  ]);
  close(h.stat, 32 / 7);
  assert.equal(h.correction, 1);
  assert.deepEqual(s.ranks([7, 3, 7, 8]), [2.5, 1, 2.5, 4]);
  const v = s.signedRankExact([-4, 2, -2, 0]);
  close(v.wMinus, 4.5);
  close(v.wPlus, 1.5);
});
test("零差、无变异、非法参数与不可识别模型不会产生伪结论", () => {
  assert.equal(s.mcnemar(0, 0).p, null);
  assert.equal(s.regression([0.1, 0.1, 0.1], [1, 2, 3]), null);
  assert.equal(s.regression([1, 2, 3], [0.1, 0.1, 0.1]).r, null);
  assert.equal(s.regression([1, 2, 3], [0.1, 0.2, 0.3]).p, null);
  assert.equal(s.quadratic([1, 2, 2], [1, 2, 3]), null);
  assert.equal(s.kendall([1, 1, 1], [1, 2, 3]).tau, null);
  assert.equal(s.fisherInterval(1, 10), null);
  assert.equal(s.fisherInterval(0.5, 3), null);
  assert.equal(
    s.oneWay([
      [0.1, 0.1, 0.1],
      [2, 2, 2],
    ]).f,
    null,
  );
  assert.equal(s.signedRankExact([0, 0, 0]).exact, null);
  assert.equal(
    s.kruskal([
      [3, 3],
      [3, 3],
    ]).p,
    null,
  );
  assert.equal(s.compare([1.2, 1.3, 1.4], [1.3, 1.4, 1.5], "配对").t, null);
  for (const run of [
    () => s.compare([1, 2], [1, 2, 3], "配对"),
    () => s.table2x2([0, 0, 1, 1]),
    () => s.goodness([1, 0], [1, 0]),
    () => s.ranks([NaN, 1]),
    () => s.interval("已知 σ", 1, 1, 0, 0.95),
    () => s.interval("比率", 1.1, 0, 3, 0.95),
    () => s.decision("t", Infinity, 0.05, "右尾"),
    () => s.exactBinomial(2, 1, 0.5, "双尾"),
    () => s.oneWay([[1], [2]]),
    () => s.regression([1, 2], [1, 2]),
    () => s.distribution("F", 0, 3),
  ])
    assert.throws(run, RangeError);
});
test("抽样可重现、区间覆盖波动和分组端点", () => {
  const a = samples(2, "整数 0–9", 5, 0.5, 0.5, 101),
    b = samples(2, "整数 0–9", 5, 0.5, 0.5, 100);
  assert.deepEqual(a.history.slice(0, 100), b.history);
  close(a.se, reference["4.replacement"][2]);
  assert.deepEqual(bins([-1, 0, 1, 2, 3, 4, 5], 0, 4, 4), [1, 1, 1, 2]);
  const trials = trialStats(352, 16, 2000);
  const coverage = s.mean(
    trials.map((t) => {
      const v = s.interval("未知 σ", t.mean, t.sd, 16, 0.95);
      return +(v.low <= 10 && v.high >= 10);
    }),
  );
  assert.ok(coverage > 0.925 && coverage < 0.975, "模拟覆盖 " + coverage);
});

test("正态曲线、株高与连续性校正：极端右尾仍保留有效数字", () => {
  const height = s.normalParts(16, 24, 20, 2);
  close(height.za, -2);
  close(height.zb, 2);
  close(height.right, 0.022750131948179212);
  close(height.left, height.right);
  close(height.middle, 0.95449973610364158);
  close(s.normalParts(9, 10).middle, 1.1285122074235991e-19);
  close(s.normalParts(15, 15).right, 3.6709661993127514e-51);
  for (const lo of [-10, -5, 0, 1, 2, 4, 9, 11, 14]) {
    const { left, middle, right } = s.normalParts(lo, lo + 0.5);
    close(left + middle + right, 1);
    close(middle, s.normalParts(-lo - 0.5, -lo).middle);
    assert.ok(middle > 0);
    close(s.normalParts(lo, lo).middle, 0);
  }
  assert.throws(() => s.normalParts(1, 0));
  assert.throws(() => s.normalParts(1, 2, 0, 0));
  assert.throws(() => s.normalParts(0, 1, Infinity, 1));
});
