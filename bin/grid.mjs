import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const raw = execFileSync("Rscript", ["--vanilla", "verification/teaching-grid.R"], { encoding: "utf8" });
const grid = Object.fromEntries(
  raw
    .trim()
    .split("\n")
    .map((line) => {
      const [k, str] = line.split("\t");
      return [k, str.split(",").map(Number)];
    }),
);
const file = "course/teaching-grid.json";
if (process.argv.includes("--save")) writeFileSync(file, JSON.stringify(grid) + "\n");
const data = JSON.parse(readFileSync(file));
assert.deepEqual(Object.keys(data), Object.keys(grid));
for (const [k, arr] of Object.entries(grid)) {
  assert.equal(data[k].length, arr.length);
  arr.forEach((x, i) => assert.ok(Math.abs(x - data[k][i]) < 1e-10, k + " " + i));
}
console.log(Object.values(grid).flat().length + " 个功效、学生化极差分位点和绘图数据已与 R 核对。");
