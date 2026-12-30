import { test } from "node:test";
import assert from "node:assert/strict";
import { parseNum, grade, validAnswer } from "../app/grading.ts";
import { getContent } from "../bin/content.mjs";

test("支持全角、负号、分数和科学记数法", () => {
  for (const [v, n] of [
    ["＋０.５", 0.5],
    ["½", 0.5],
    ["−1", -1],
    ["１４ ／ ２", 7],
    [".05", 0.05],
    ["－３ｅ２", -300],
    ["-2 / -8", 0.25],
    [" 1. ", 1],
  ])
    assert.equal(parseNum(v), n);
  for (const s of [
    "",
    " ",
    "/",
    "1/0",
    "0/0",
    "7/∞",
    "2/3/4",
    "a2",
    "1 / NaN",
    "0xff",
    "1e999",
    "1/1e999",
    "1e-999",
    "1e-308/1e308",
  ])
    assert.ok(Number.isNaN(parseNum(s)), s);
});
test("全部练习的判分函数均拒绝空输入和无效选项，正确项计分，其他项不计分", () => {
  const lessons = getContent().lessons;
  for (const [id, l] of Object.entries(lessons))
    for (const q of l.questions) {
      for (const text of ["", " ", "1/0", "NaN", "Infinity", "constructor", "[object Object]"]) {
        assert.ok(!validAnswer(q, text), id);
        assert.ok(!grade(q, text), id);
      }
      if (q.kind === "number") {
        assert.ok(grade(q, String(q.answer)));
        assert.ok(!grade(q, String(q.answer + Math.max(1, 2 * q.tolerance))));
        if (q.figure) {
          assert.ok(q.answer >= q.figure.min && q.answer <= q.figure.max);
          assert.ok(Math.abs(q.answer / q.figure.step - Math.round(q.answer / q.figure.step)) < 1e-10);
        }
      } else {
        for (let n = 0; n < q.options.length; n++) {
          assert.ok(validAnswer(q, String(n)));
          assert.equal(grade(q, String(n)), n === q.correct);
        }
        assert.equal(validAnswer(q, String(q.options.length)), false);
      }
    }
});

test("113 道数值题在容差内、端点与刚越界的两个方向都按同一规则判分", () => {
  let n = 0;
  for (const [id, l] of Object.entries(getContent().lessons))
    for (const [i, q] of l.questions.entries()) {
      if (q.kind !== "number") continue;
      const context = id + " 第 " + (i + 1) + " 题";
      n++;
      assert.ok(q.tolerance >= 0, context);
      const justOutside = Math.max(
        64 * Number.EPSILON * Math.max(1, Math.abs(q.answer), q.tolerance),
        q.tolerance * 1e-6,
      );
      for (const sign of [-1, 1]) {
        for (const factor of [0, 0.5, 1])
          assert.equal(
            grade(q, String(q.answer + sign * q.tolerance * factor)),
            true,
            context + " 容差内或端点",
          );
        assert.equal(
          grade(q, String(q.answer + sign * (q.tolerance + justOutside))),
          false,
          context + " 超出容差",
        );
      }
    }
  assert.equal(n, 113);
});
