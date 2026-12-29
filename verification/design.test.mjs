import { test } from "node:test";
import assert from "node:assert/strict";
import { randomStream } from "../labs/simulation.ts";
import { seq } from "../labs/stats.ts";
import {
  complete,
  incomplete,
  latin,
  splitA,
  splitB,
  l9,
  l8,
  checkArrangement,
  checkOrthogonal,
  swapCells,
  aliases,
  headings,
  shuffled,
  fieldSample,
  plotHeights,
} from "../labs/design.ts";

test("按课件检查完全、平衡不完全区组和拉丁方", () => {
  for (const [mode, table] of [
    ["complete", complete],
    ["incomplete", incomplete],
    ["latin", latin],
  ]) {
    const v = checkArrangement(mode, table);
    assert.ok(v.valid);
    assert.ok(v.counts.every((n) => n === v.expected));
    for (let i = 0; i < 20; i++) {
      const rng = randomStream(i + 134702);
      const swap = mode === "latin" ? shuffled(table, rng) : table.map((r) => shuffled(r, rng));
      assert.ok(checkArrangement(mode, swap).valid);
    }
  }
  const pairs = checkArrangement("incomplete", incomplete).pairs;
  assert.equal(pairs.length, 15);
  assert.ok(pairs.every((p) => p.times === 2));
  assert.deepEqual(
    incomplete.flatMap((g, i) => (g.includes(1) && g.includes(2) ? [i + 1] : [])),
    [2, 10],
  );
  assert.equal(checkArrangement("complete", swapCells(complete, 1, 11)).valid, false);
  assert.equal(checkArrangement("incomplete", swapCells(incomplete, 0, 3)).valid, false);
  assert.equal(checkArrangement("latin", swapCells(latin, 1, 4)).valid, false);
  const moved = [4, 2, 0, 3, 1].map((i) => [3, 1, 4, 0, 2].map((j) => latin[i][j]));
  assert.ok(checkArrangement("latin", moved).valid);
  assert.deepEqual(
    moved.map((r) => r.map((v) => " ABCDE"[v]).join("")),
    ["CDBEA", "AEDCB", "DBEAC", "BCADE", "EACBD"],
  );
});
test("裂区重复数和组合次数", () => {
  assert.equal(splitA.flat().length, 9);
  assert.equal(splitB.flat().length, 36);
  for (const a of [1, 2, 3]) {
    const idx = seq(9).filter((i) => splitA.flat()[i] === a);
    assert.equal(idx.length, 3);
    for (const b of [1, 2, 3, 4])
      assert.equal(
        idx.reduce((s, i) => s + splitB[i].filter((x) => x === b).length, 0),
        3,
      );
  }
});
test("L9 和 L8 的任意两列都均衡，错格能被检出", () => {
  assert.ok(checkOrthogonal(l8, 2).valid);
  assert.ok(checkOrthogonal(l9, 3).valid);
  assert.equal(checkOrthogonal(l9, 3).pairs.length, 6);
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 4; j++) {
      const invalid = l9.map((row) => row.slice());
      invalid[i][j] = (invalid[i][j] % 3) + 1;
      const v = checkOrthogonal(invalid, 3);
      assert.equal(v.valid, false);
      assert.equal(v.singles.filter(Boolean).length, 3);
      assert.equal(v.pairs.filter((p) => !p.valid).length, 3);
    }
  const only = checkOrthogonal(swapCells(l9, 0, 12), 3);
  assert.ok(only.singles.every(Boolean));
  assert.equal(only.valid, false);
  assert.equal(l8[2].join(""), "1221122");
  assert.deepEqual(
    aliases(headings[0]).map((s) => s.join()),
    ["A", "B", "AB", "C", "AC", "BC", ""],
  );
  assert.deepEqual(
    aliases(headings[1]).map((s) => s.join()),
    ["A", "B", "AB,CD", "C", "AC,BD", "AD,BC", "D"],
  );
  assert.deepEqual(
    aliases(headings[3]).map((s) => s.join()),
    ["A,DE", "B,CD", "AB,CE", "C,BD", "AC,BE", "D,AE,BC", "E,AD"],
  );
});
test("抽样框、层内分配、群与系统抽样的起点", () => {
  for (let k = 0; k < 100; k++)
    for (let m = 0; m < 5; m++) {
      const g = fieldSample(m, k * 17847, k % 10);
      assert.equal(new Set(g).size, 10);
      assert.ok(g.every((i) => Number.isFinite(plotHeights[i])));
      if (m === 1) assert.ok(seq(5).every((b) => g.filter((i) => Math.floor(i / 20) === b).length === 2));
      if (m === 2) assert.equal(new Set(g.map((i) => Math.floor(i / 10))).size, 1);
      if (m === 3) assert.ok(g.every((i) => i % 10 === k % 10));
    }
  assert.equal(new Set(seq(10).flatMap((i) => fieldSample(3, 1, i))).size, 100);
});
