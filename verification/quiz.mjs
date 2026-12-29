import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { getContent } from "../bin/content.mjs";
const raw = execFileSync("Rscript", ["--vanilla", "verification/quiz.R"], { encoding: "utf8" });
const numbers = new Map(
  raw
    .trim()
    .split(/\r?\n/)
    .map((l) => {
      const [id, x] = l.split("\t");
      assert.ok(Number.isFinite(Number(x)), id);
      return [id, Number(x)];
    }),
);
let count = 0;
for (const [key, val] of Object.entries(getContent().lessons)) {
  val.questions.forEach((q, j) => {
    if (q.kind !== "number") return;
    count++;
    const id = key + "/" + (j + 1),
      expected = numbers.get(id);
    assert.ok(numbers.delete(id), id + " 无独立参考值");
    const delta = Math.abs(expected - q.answer);
    const epsilon = Number.EPSILON * Math.max(1, Math.abs(expected)) * 16;
    assert.ok(
      delta <= q.tolerance + epsilon,
      id + " 预设答案 " + q.answer + " 与独立计算 " + expected + " 不符",
    );
    const decimals = q.tolerance ? Math.round(-Math.log10(2 * q.tolerance)) : null;
    if (decimals != null)
      assert.ok(Math.abs(Number(expected.toFixed(decimals)) - q.answer) <= epsilon, id + " 舍入不符");
  });
}
assert.equal(numbers.size, 0);
console.log(count, "道数值题的题设已用独立 R 算式复算，答案和舍入均相符。");
