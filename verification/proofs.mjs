// Read exactly what the reader sees after ≈. A new numerical approximation
// requires its own independent R check. Symbolic approximations have no digits.
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readJSON } from "../bin/content.mjs";

const results = execFileSync("Rscript", ["--vanilla", "verification/proofs.R"], { encoding: "utf8" });
const refs = new Map();
for (const line of results.trim().split(/\r?\n/)) {
  const [id, ...values] = line.split("\t");
  assert.ok(!refs.has(id) && values.length, id);
  refs.set(id, values.map(Number));
}
let checks = 0;
const proofs = readJSON("course/proofs.json");
for (const [id, proof] of Object.entries(proofs)) {
  const visible = proof.lines.flatMap(([math]) =>
    Array.from(math.matchAll(/\\approx\s*(-?\d+\.\d+)/g), (m) => m[1]),
  );
  const values = refs.get(id) ?? [];
  assert.equal(visible.length, values.length, id + " 的近似数与 R 基准未逐个对应");
  visible.forEach((s, index) => {
    const precision = s.split(".")[1].length;
    const expected = values[index];
    assert.ok(
      Number.isFinite(expected) && Math.abs(Number(s) - expected) <= 0.5 * 10 ** -precision + 1e-13,
      id + " 显示 " + s + "，R 计算为 " + expected,
    );
    checks++;
  });
}
for (const id of refs.keys()) assert.ok(proofs[id], id);
console.log("重点追问中的", checks, "个小数近似值已按显示精度逐一匹配独立 R 算式。");
