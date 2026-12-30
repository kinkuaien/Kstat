// Exercise every reachable input, not just the author's worked example.
// Qualitative questions identify a named design or premise. Numeric questions
// are checked from the question data and definitions by a separate R process.
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { activities } from "../labs/guides/activities.ts";
import { guides } from "../labs/guides/index.ts";
import { readJSON } from "../bin/content.mjs";

const concepts = new Map(
  Object.entries({
    "C05-U06": "总体已知",
    "C06-U03": "有无变化",
    "C10-U03": "逐日增大",
    "C11-U03": "干重全相等",
    "C11-U06": "只氮并列",
    "C14-U04": "带内各抽签",
    "C14-U05": "同批两果配对",
    "C14-U06": "跨组错换两签",
    "C14-U09": "只重抽副区",
  }),
);
const flags = readJSON("course/emphasis.json").overview;
const ids = Object.keys(flags).filter((k) => ["red", "blue"].includes(flags[k].kind));
assert.deepEqual(Object.keys(activities).sort(), ids.sort());
const lines = [];
let total = 0;
for (const id of ids) {
  const task = activities[id],
    guide = guides[id],
    ctrl = guide.controls[task.control];
  let hits = 0;
  for (let j = 0; j <= Math.round((ctrl.max - ctrl.min) / ctrl.step); j++) {
    const value = Number((ctrl.min + j * ctrl.step).toPrecision(12));
    const accepted = task.accepts(value);
    const v = guide.controls.map((c, i) => (i === task.control ? value : c.initial));
    const f = guide.frames(v)[task.step - 1];
    assert.ok(f.result.length > 0, id);
    assert.doesNotMatch(JSON.stringify(f), /NaN|Infinity|undefined/, id);
    if (accepted) hits++;
    if (concepts.has(id)) {
      assert.ok(ctrl.choices?.includes(concepts.get(id)), id);
      assert.equal(accepted, ctrl.choices[value] === concepts.get(id), id);
    } else lines.push([id, value, Number(accepted)].join("\t"));
    total++;
  }
  assert.ok(hits > 0 && hits <= Math.round((ctrl.max - ctrl.min) / ctrl.step), id);
}
const checked = execFileSync("Rscript", ["--vanilla", "verification/targets.R"], {
  input: lines.join("\n") + "\n",
  encoding: "utf8",
}).trim();
assert.equal(Number(checked), ids.length - concepts.size);
console.log(
  `${ids.length} 个红蓝任务的 ${total} 档输入全部核对通过。其中 R 独立验算 ${checked} 个任务的 ${lines.length} 档，其余 ${concepts.size} 个核对条件与选项。`,
);
