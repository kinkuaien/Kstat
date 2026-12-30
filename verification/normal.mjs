// Check the actual learner-side arithmetic against base R, including intervals
// whose probability cannot be recovered by subtracting two CDFs near one.
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { normalParts } from "../labs/stats.ts";

const raw = execFileSync(
  "Rscript",
  [
    "--vanilla",
    "-e",
    `
for (mu in c(0,20)) for (sd in c(0.4,1,2,5))
  for (z in c(-30,-16,-10,-3,-2,-1,-.25,0,.5,1,2,3,8,9,10,16,25))
    for (width in c(0,.01,.5,1,4)) {
      a <- mu + z*sd
      b <- mu + (z+width)*sd
      tails <- a>=mu
      middle <- abs(pnorm(b,mu,sd,lower.tail=!tails)-pnorm(a,mu,sd,lower.tail=!tails))
      row <- c(a,b,mu,sd,pnorm(a,mu,sd),middle,pnorm(b,mu,sd,lower.tail=FALSE))
      cat(paste(sprintf("%.17g",row),collapse=" "), "\\n",sep="")
    }
`,
  ],
  { encoding: "utf8" },
);
const rows = raw.trim().split(/\r?\n/);
for (const row of rows) {
  const [a, b, mu, sd, ...expected] = row.split(" ").map(Number);
  const { left, middle, right } = normalParts(a, b, mu, sd);
  assert.equal(expected.length, 3);
  for (const [j, value] of [left, middle, right].entries()) {
    const ref = expected[j];
    assert.ok(ref === 0 ? value === 0 : Math.abs(value / ref - 1) < 1e-9, row + " · " + j + " · " + value);
  }
  assert.ok(Math.abs(left + middle + right - 1) < 1e-13);
}
assert.equal(rows.length, 680);
console.log(rows.length, "组正态分布区间和两尾概率与 R pnorm 相符。");
