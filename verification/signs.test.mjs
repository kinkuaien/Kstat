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
