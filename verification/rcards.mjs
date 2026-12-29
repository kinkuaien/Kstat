import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
const cards = JSON.parse(readFileSync(new URL("../course/r.json", import.meta.url)));
const temp = mkdtempSync(join(tmpdir(), "kstat-r-"));
const outputs = {};
try {
  for (const [key, c] of Object.entries(cards)) {
    assert.doesNotMatch(
      c.code,
      /\b(library|require|install\.packages|download\.file|system2?|unlink|setwd|eval|source)\s*\(/i,
    );
    const result = spawnSync("Rscript", ["--vanilla", "-"], {
      cwd: temp,
      input: "options(warn=2, digits=7)\n" + c.code + "\n",
      encoding: "utf8",
      timeout: 15000,
    });
    assert.equal(result.status, 0, key + " " + (result.error?.message ?? result.stderr.slice(0, 500)));
    outputs[key] = result.stdout;
    // The course shows the key rows in Chinese. Ignore the printed page's old
    // stochastic draws, console indices and confidence-level headings only.
    const numeric = (s) =>
      (
        s
          .replace(/\[\d+\]/g, "")
          .replace(/95\s*%/g, "")
          .match(/[-+]?\d*\.?\d+(?:e[+-]?\d+)?/gi) ?? []
      ).map(Number);
    const printed =
      key === "C04-P008" ? c.output.slice(c.output.indexOf("mean =")) : c.output.split("课件第")[0];
    const expected = numeric(printed),
      actual = numeric(result.stdout);
    assert.ok(expected.length, key);
    let last = -1;
    for (const n of expected) {
      const found = actual.findIndex((v, j) => j > last && (n === v || Math.abs(v - n) <= Math.abs(n) * 1e-10));
      assert.ok(found >= 0, key + " 输出中的数值 " + n + " 未能按顺序对应 R 结果");
      last = found;
    }
  }
  assert.match(outputs["C09-P077"], /0\.0308/);
  assert.match(outputs["C09-P083"], /3\.46262/);
  assert.match(outputs["C11-P022"], /40\.344/);
  assert.match(outputs["C02-P026"], /19\.16667/);
  assert.match(outputs["C11-P020"], /0\.9432/);
  console.log(
    Object.keys(cards).length + " 段 R 代码均已在新的基础 R 进程中单独运行，展示的计算结果逐项吻合。",
  );
} finally {
  rmSync(temp, { force: true, recursive: true });
}
