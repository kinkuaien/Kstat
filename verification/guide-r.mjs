// Compare the data that actually reach the diagrams, rather than testing
// only the statistical helpers. All inputs are synthetic or already in course data.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { guides } from "../labs/guides/index.ts";
import { binding } from "../labs/data.ts";
const indices = (n) => Array.from({ length: n }, (_, i) => i);
const frames = (id, values) => guides[id].frames(values).map((f) => f.figure);
const vals = (rows) => rows.map((x) => x.value);
const refs = [];
const compare = (id, actual, code, tolerance = 2e-10) => {
  assert.ok(actual.length && actual.every(Number.isFinite), id);
  refs.push({ id, actual, code, tolerance });
};
for (let n = 5; n <= 8; n++)
  for (let j = 0; j <= 100; j += 5) {
    const a = frames("C02-U06", [n, j]);
    compare(
      "C02-U06",
      [a[2].marks[0].value, a[3].points[1].value],
      `{x=c(1,3,4,7,9,12,18,21)[1:${n}];p=${j}/100;c(quantile(x,p,type=2),quantile(x,p))}`,
    );
  }
for (let v = 2; v <= 16; v++) {
  const a = frames("C02-U09", [v, 0, 3, 2]);
  compare(
    "C02-U09",
    [...vals(a[4].rows), ...a[5].rows.flatMap((r) => r.slice(1)), ...vals(a[6].rows), ...a[7].band],
    `{
 x=c(2,4,6,${v});p=mean((x-mean(x))^2); pairs=expand.grid(x,x)
 allpairs=apply(pairs,1,var);s=mean(allpairs);c(var(x),p,allpairs,p,s,s/2,mean(x)+c(-1,1)*sd(x))}`,
  );
}
// Enumerate repeated sampling beyond n=2 without using the analytical shortcut.
for (const last of [2, 5, 8, 16])
  for (const n of [3, 4, 5, 6]) {
    const f = frames("C02-U09", [last, 0, 3, n])[6];
    compare(
      "C02-U09 n=" + n,
      vals(f.rows),
      `{
    x=c(2,4,6,${last}); k=${n}; samples=expand.grid(rep(list(x),k));
    v=mean((x-mean(x))^2); ss=apply(samples,1,function(y) sum((y-mean(y))^2)); c(v,mean(ss/(k-1)),mean(ss/k))}`,
    );
  }
for (const b of [0, 1])
  for (let d = -3; d <= 3; d++) {
    const a = frames("C02-U11", [b, d]);
    compare(
      "C02-U11",
      [vals(a[2].rows).reduce((s, v) => s + v, 0) / 8, a[3].rows[1].value],
      `{
 x=if(${b}) c(0,rep(2,7),4) else c(rep(1,4),2,rep(3,4)); i=if(${d}<0) 1 else 9
 x[i]=x[i]+(${d});z=as.vector(scale(x));c(sum(z^3)/8,sum(z^4)/8-3)}`,
    );
  }
for (let v = 13; v <= 45; v++) {
  const a = frames("C02-U12", [v, 0]);
  compare(
    "C02-U12",
    [...a[0].band, ...vals(a[1].marks), ...a[2].band],
    `{
 x=c(7,8,8,9,9,10,10,11,11,12,13,${v});q=quantile(x,c(.25,.75),type=2);
 c(q,q+c(-1.5,1.5)*diff(q),mean(x)+c(-3,3)*sd(x))}`,
  );
}
for (let m = 18; m <= 26; m += 2)
  for (let s = 2; s <= 4; s++)
    for (let x = 20; x <= 26; x++) {
      const a = frames("C03-U13", [m, s, x]);
      const z = a[2].marks[0].value;
      const peak = a[0].series[0].points.find(([v]) => Math.abs(v - m) < 1e-9);
      const density = a[2].series[0].points[0][1];
      compare(
        "C03-U13",
        [z, peak[1], density],
        `c((${x}-${m})/${s},dnorm(${m},${m},${s}),dnorm((${x}-${m})/${s}))`,
      );
    }
for (let k = 0; k < 3; k++)
  for (const s of [0, 1]) {
    const a = frames("C04-U03", [k, 1, s]);
    const peaks = a[2].series.slice(0, 2).map((t) => Math.max(...t.points.map((p) => p[1])));
    compare("C04-U03", peaks, `dnorm(50,50,${s ? 8 : 4}/sqrt(c(1,${[4, 16, 64][k]})))`);
  }
for (let n = 5; n <= 100; n += 5)
  for (let i = 0; i < 3; i++) {
    const a = frames("C05-U05", [n, i]);
    compare("C05-U05", vals(a[4].marks), `14.5+c(-1,1)*qnorm(${[0.95, 0.975, 0.995][i]})*2.5/sqrt(${n})`);
  }
for (let v = 3200; v <= 3600; v += 10)
  for (let t = 0; t < 3; t++) {
    const a = frames("C06-U05", [t, 1, v]);
    compare(
      "C06-U05",
      [a[2].rows[0].value],
      `{ z=(${v}-3400)/68; ${["pnorm(z)", "2*pnorm(-abs(z))", "pnorm(z,lower.tail=FALSE)"][t]} }`,
    );
  }
for (let n = 70; n <= 90; n++)
  for (const side of [0, 1]) {
    const a = frames("C07-U04", [side, n]);
    compare(
      "C07-U04",
      vals(a[4].rows).slice(0, 2),
      side
        ? `c(pnorm(${n}+.5,80,4),pbinom(${n},100,.8))`
        : `c(pnorm(${n}-.5,80,4,lower.tail=FALSE),pbinom(${n - 1},100,.8,lower.tail=FALSE))`,
    );
  }
for (const s of [0.5, 0.75, 1, 1.25, 1.5])
  for (const full of [0, 1])
    for (const flip of [0, 1]) {
      const a = frames("C08-U01", [s, full, flip]);
      compare(
        "C08-U01",
        vals(a[1].rows),
        `{ data=ToothGrowth; oj=subset(data,supp=="OJ")$len; vc=subset(data,supp=="VC")$len; v=c(var(oj[rep(1:10,3)<=${full ? 10 : 5}])*${s}^2,var(vc)); if(${flip})rev(v) else v}`,
      );
    }
for (let i = 0; i <= 6; i++)
  for (let j = 0; j <= 6; j++) {
    const a = frames("C09-U05", [i / 4, j / 2, 0]);
    if (!j) assert.equal(a[2].rows[0][2], "无法计算", "零组内均方应拦截");
    const ms = j ? vals(a[2].rows) : [Number(a[2].rows[0][0]), a[2].rows[0][1].text];
    compare(
      "C09-U05",
      ms,
      `{grp=factor(rep(1:5,each=5)); v=c(${binding.flat()});ctr=ave(v,grp);
 y=(ctr-mean(v))*${i / 4}+(v-ctr)*${j / 2}; anova(lm(y~grp))[["Mean Sq"]]}`,
      j ? 2e-10 : 5.01e-6,
    );
  }
for (let s = -2; s <= 2; s += 0.5)
  for (let k = 0; k <= 3; k++) {
    const a = frames("C10-U05", [s, k]);
    compare(
      "C10-U05",
      a[5].rows.map((r) => Number(r[1])),
      `{x=1:5;y=12+(${s})*(x-3)+${k}*c(1,-1,0,-1,1);anova(lm(y~x))[["Sum Sq"]]}`,
    );
  }
for (const type of indices(5))
  for (const mm of [0, 1]) {
    const a = frames("C11-U02", [type, 2, mm]);
    const x = a[2].rows.map((r) => r[1]),
      y = a[2].rows.map((r) => r[2]);
    compare(
      "C11-U02",
      [...a[3].rows.map((r) => Number(r[1])), ...a[2].rows.map((r) => Number(r[3].text ?? r[3]))],
      `{x=c(${x}); y=c(${y}); c(var(x)*4,var(y)*4,(x-mean(x))*(y-mean(y)))}`,
    );
  }
for (const x of indices(56)) {
  const a = frames("C13-U04", [x, 0, 0]);
  compare(
    "C13-U04",
    a[3].rows.map((r) => Number(r[4])),
    `{m=matrix(c(${x},300-${x},55-${x},145+${x}),nrow=2,byrow=TRUE);as.vector(t(chisq.test(m,correct=FALSE)$residuals^2))}`,
    5.01e-6,
  );
}
for (const last of indices(21).map((i) => i + 72)) {
  const a = frames("SUM-U01", [last, 80]);
  compare("SUM-U01", a[3].band, `t.test(c(76,82,78,84,80,${last}))$conf.int`);
}
for (let x = 2; x <= 12; x++) {
  const { summarize } = await import("../labs/stats.ts");
  const v = summarize([2, 4, x]);
  compare("自学 15", [v.avg, v.sd], `c(mean(c(2,4,${x})),sd(c(2,4,${x})))`);
}
const script =
  "options(warn=-1)\n" +
  refs
    .map(({ code }) => "local({v=as.numeric(" + code + ');cat(sprintf("%.17g",v),sep=" ");cat("\\n")})')
    .join("\n") +
  "\n";
const actual = execFileSync("Rscript", ["--vanilla", "-"], {
  input: script,
  encoding: "utf8",
  maxBuffer: 8 * 1024 * 1024,
})
  .trimEnd()
  .split(/\r?\n/);
assert.equal(actual.length, refs.length);
let n = 0;
for (const [i, { id, actual: values, tolerance }] of refs.entries()) {
  const expected = actual[i].trim().split(/\s+/).map(Number);
  assert.equal(expected.length, values.length, id);
  for (const [j, value] of values.entries()) {
    const delta = Math.abs(value - expected[j]);
    assert.ok(
      delta <= tolerance,
      `${id} 组 ${i} 第 ${j + 1} 项，模型 ${value} 与 R ${expected[j]} 差 ${delta}`,
    );
    n++;
  }
}
console.log(`${refs.length} 组导学参数、${n} 个图形与算式数值匹配 R。`);
