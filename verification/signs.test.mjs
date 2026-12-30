import { test } from "node:test";
import assert from "node:assert/strict";
import { notations } from "../app/signs.ts";
const reads = (id, ...lines) =>
  notations(lines, id)
    .map(([, label]) => label)
    .join(" ");
test("有下标的命令和省略花括号的单数字参数仍能查读法", () => {
  const s = reads("C09-U03", String.raw`\sum_{j=1}^5 e_{ij} = \frac15\sum_j X_{ij}`);
  for (const term of ["求和", "组内残差", "两层编号", "相除"]) assert.ok(s.includes(term), term);
  assert.match(reads("C14-U07", String.raw`\binom62`), /组合数/);
  assert.match(reads("C03-U13", String.raw`P(X>20)=1-\Phi(z)`), /标准正态累计概率/);
  assert.match(reads("C03-U13", String.raw`\phi(0)`), /密度/);
  assert.doesNotMatch(reads("C02-U07", String.raw`\sqrt[n]{7}`), /平方根/);
  assert.match(reads("C02-U07", String.raw`\sqrt[n]{7}`), /开 n 次方/);
  assert.doesNotMatch(reads("C03-U14", String.raw`X\sim P(\lambda)`), /P　概率/);
});
test("同一符号在不同章节按该节语境阅读", () => {
  const model = String.raw`\alpha+\beta x+\varepsilon_i`;
  const reg = reads("C10-U03", model);
  assert.match(reg, /截距/);
  assert.match(reg, /斜率/);
  assert.doesNotMatch(reg, /漏检|预先选定/);
  const test = reads("C06-U08", String.raw`\Phi(z_\alpha)=1-\alpha,\ \pi=1-\beta`);
  assert.match(test, /漏检/);
  assert.match(test, /检验功效/);
  assert.match(test, /预先选定/);
  assert.doesNotMatch(test, /截距|斜率|圆周率/);
  assert.match(reads("C14-U06", String.raw`\beta_j`), /区组效应/);
  assert.match(reads("C09-U12", String.raw`\beta_j`), /第二个因素/);
  assert.match(reads("C11-U02", String.raw`\rho`), /相关系数/);
  assert.match(reads("C05-U09", String.raw`\rho`), /方差比/);
  assert.doesNotMatch(reads("C07-U03", String.raw`\hat p=5/13,\quad p_0=0.2`), /P 值/);
  assert.match(reads("C06-U05", String.raw`|P-\alpha|`), /P 值/);
  assert.doesNotMatch(reads("C14-U10", String.raw`\prod_j s_j`), /标准差/);
});

test("n−1 在分位数、二项次数、两两比较与排列中分别计数", () => {
  for (const [id, formula, expected] of [
    ["C02-U06", "h=1+(n-1)p", /间隔/],
    ["C03-U11", "np(1-p)^{n-1}", /剩余次数/],
    ["C11-U06", "n(n-1)/2", /可配对/],
    ["C14-U08", "n!(n-1)!", /阶乘/],
  ]) {
    const entries = notations([formula], id);
    assert.ok(
      entries.some(([, title]) => expected.test(title)),
      id,
    );
    assert.ok(
      entries.every(([, , why]) => !why.includes("自由度")),
      id,
    );
  }
  for (const id of ["C02-U09", "C04-U04", "C05-U08", "C07-U02", "C08-U01"]) {
    assert.match(reads(id, "s^2=SS/(n-1)"), /自由度/);
  }
});
test("尾面积、标准误和秩相关随公式含义解读", () => {
  const tail = reads("C04-U09", String.raw`F_{\alpha,a,b}=1/F_{1-\alpha,b,a}`);
  assert.match(tail, /右尾面积/);
  assert.match(tail, /方差比/);
  assert.doesNotMatch(tail, /预先选定/);
  assert.match(reads("C06-U08", String.raw`\alpha=0.05`), /预先选定/);
  assert.match(reads("C09-U08", "q=R/s"), /标准误/);
  assert.doesNotMatch(reads("C09-U08", "q=R/s"), /样本标准差/);
  for (const expr of ["r_s=1", "r_{s}=0.9"]) {
    assert.match(reads("C11-U05", expr), /斯皮尔曼/);
    assert.doesNotMatch(reads("C11-U05", expr), /样本标准差/);
  }
  assert.doesNotMatch(reads("C14-U04", "d_s+d_b+d_e"), /样本标准差/);
  assert.match(reads("C09-U09", "e_{3,8}=36.875"), /组内残差/);
  assert.match(reads("C11-U02", "r=0"), /皮尔逊/);
  assert.match(reads("C07-U02", "t=2.897"), /检验统计量/);
  assert.doesNotMatch(reads("C02-U07", "(at+bt)/(2t)"), /检验统计量/);
  assert.doesNotMatch(reads("C09-U05", "MS_t/MS_e"), /检验统计量/);
  assert.match(reads("C02-U06", String.raw`j=\lfloor h\rfloor`), /向下取整/);
});
