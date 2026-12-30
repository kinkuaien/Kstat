import { getContent, readJSON, plan } from "../bin/content.mjs";
import assert from "node:assert/strict";
import katex from "katex";
const { lessons, r, worked } = getContent();
const hints = readJSON("course/number-hints.json");
const mapping = readJSON("course/question-blocks.json");
const chapters = plan.sources,
  rows = chapters.flatMap((c) => c.pages);
const check = (a, m) => assert.ok(a, m);
const requireText = (s, id) => check(typeof s === "string" && s.trim().length > 0, id + " 缺少文字");
let b = 0,
  n = 0,
  f = 0,
  choice = 0,
  number = 0,
  mapped = new Set(),
  cases = 0;
function workedCheck(w, id) {
  requireText(w.question, id);
  requireText(w.answer, id);
  check(Array.isArray(w.steps) && w.steps.length >= 2, id + " 步骤不完整");
  for (const v of w.steps) requireText(v, id);
}
for (const c of chapters) {
  assert.deepEqual(Object.keys(readJSON("course/" + c.id + ".json")).sort(), c.units.map((u) => u.id).sort());
  for (const u of c.units) {
    const id = u.id,
      l = lessons[id];
    n++;
    for (const field of ["goal", "intro", "trap", "takeaway"]) requireText(l[field], id + " " + field);
    check(Array.isArray(l.blocks) && l.blocks.length >= 1, id + " 缺少讲解");
    for (const block of l.blocks) {
      b++;
      const key = id + " " + block.title;
      requireText(block.title, key);
      requireText(block.body, key);
      check(Array.isArray(block.pages) && block.pages.length, key + " 缺少出处");
      for (const p of block.pages) {
        check(Number.isInteger(p) && p >= u.start && p <= u.end, key + " 越界原页 " + p);
        mapped.add(c.pages[p - 1].id);
      }
      if (block.formula) {
        check(Array.isArray(block.formula), key);
        requireText(block.symbols, key + " 公式需要符号解释");
        for (const v of block.formula) {
          requireText(v, key);
          f++;
          const markup = katex.renderToString(v, {
            displayMode: true,
            strict: "error",
            throwOnError: true,
            trust: false,
          });
          check(markup.includes("katex-mathml") && !markup.includes("katex-error"), key + " " + v);
        }
      }
    }
    workedCheck(l.worked, id);
    check(l.questions.length >= 2 && l.questions.some((q) => q.kind === "choice"), id + " 练习不足");
    assert.equal(mapping[id]?.length, l.questions.length, id + " 练习映射数量不符");
    for (const [i, q] of l.questions.entries()) {
      check(Number.isInteger(mapping[id][i]) && !!l.blocks[mapping[id][i] - 1], id + " 练习定位有误");
      requireText(q.prompt, id);
      if (q.kind === "choice") {
        choice++;
        check(Array.isArray(q.options) && q.options.length > 1, id);
        check(q.options.length === q.feedback.length && new Set(q.options).size === q.options.length, id);
        check(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < q.options.length, id);
        for (const v of [...q.options, ...q.feedback]) requireText(v, id);
      } else {
        number++;
        assert.equal(q.kind, "number", id);
        check(Number.isFinite(q.answer) && Number.isFinite(q.tolerance) && q.tolerance >= 0, id);
        requireText(q.explanation, id);
        const key = id + "/" + (i + 1);
        check(hints[key]?.length, key + " 缺少常见错答反馈");
        const seen = new Set();
        for (const [values, t] of hints[key]) {
          requireText(t, key);
          check(Array.isArray(values) && values.length > 0, key);
          for (const x of values) {
            check(
              Number.isFinite(x) && !seen.has(x) && Math.abs(x - q.answer) > q.tolerance + 1e-12,
              key + " 错答范围冲突",
            );
            seen.add(x);
          }
        }
        check(typeof q.unit === "string", id + " 缺少单位字段");
      }
    }
  }
}
assert.equal(Object.keys(hints).length, number);
assert.equal(Object.keys(mapping).length, Object.keys(lessons).length);
for (const p of rows) if (!["封面", "目录"].includes(p.role)) check(mapped.has(p.id), p.id + " 缺少出处");
const markedEquations = rows.filter((p) => p.labels.some((s) => s.startsWith("式")));
for (const p of markedEquations) {
  const blocks = lessons[p.unitId].blocks.filter((b) => b.pages.includes(p.pdf) && b.formula?.length);
  assert.ok(blocks.length, p.id + " 缺少对应公式");
  for (const tag of p.labels.filter((s) => /^式\d+\./.test(s))) {
    const text = blocks.map((b) => [b.title, b.body, b.symbols, ...b.formula].join(" ")).join(" ");
    for (const n of tag.match(/\d+\.\d+/g)) assert.ok(text.includes(n), p.id + " 缺少编号 " + n);
  }
}
console.log(markedEquations.length + " 个含公式编号的物理页有对应的公式讲解。");
const refs = readJSON("planning/examples.json");
assert.deepEqual(Object.keys(worked).sort(), refs.map((e) => e.number).sort());
for (const e of refs) {
  workedCheck(worked[e.number], e.number);
  cases += worked[e.number].steps.length;
}
assert.deepEqual(
  Object.keys(r).sort(),
  rows
    .filter((p) => p.r)
    .map((p) => p.id)
    .sort(),
);
for (const [id, item] of Object.entries(r)) {
  for (const key of ["title", "input", "code", "output", "read"]) requireText(item[key], id);
  check(
    !/\b(install\.packages|download\.file|system2?|unlink|setwd|eval|source)\s*\(/i.test(item.code),
    id + " R 复现脚本需要检查",
  );
}
const index = readJSON("planning/page-index.json");
let offset = 0;
assert.deepEqual(
  Object.keys(index.pages),
  rows.map((p) => p.id),
);
for (const [id, [start, length]] of Object.entries(index.pages)) {
  assert.equal(start, offset);
  check(length > 0 && length % 4 === 0, id);
  offset += length;
}
assert.equal(offset, index.size);
assert.match(index.digest, /^[0-9a-f]{64}$/);
const content = JSON.stringify({ lessons, worked, r });
for (const bad of [
  /\/Users\//i,
  /\/private\/tmp/i,
  /\b[\w.-]+@[\w.-]+\.[a-z]{2,}\b/i,
  /-----BEGIN [^-]*KEY-----/,
  /\uFFFD/,
]) {
  assert.doesNotMatch(content.match(bad)?.[0] ?? "", bad, "不应发布路径、邮件、密钥或损坏字符");
}
console.log(
  n +
    " 个单元、" +
    b +
    " 个讲解块、" +
    f +
    " 条公式，" +
    mapped.size +
    " 个物理页直接对应讲解，全部实质页通过。",
);
console.log(
  choice +
    " 道选择、" +
    number +
    " 道数值题，" +
    n +
    " 道单元例题，" +
    refs.length +
    " 道编号题的 " +
    cases +
    " 步，" +
    Object.keys(r).length +
    " 个 R 片段。",
);

const { overview, marked } = readJSON("course/emphasis.json");
assert.equal(Object.keys(marked).length, 254);
for (const [color, expectedUnits, expectedPages] of [
  ["red", 54, 250],
  ["blue", 10, 26],
  ["dim", 14, 10],
]) {
  assert.equal(Object.values(overview).filter((p) => p.kind === color).length, expectedUnits);
  assert.equal(Object.values(marked).filter((p) => p[color]).length, expectedPages);
}
for (const [k, p] of Object.entries(overview)) {
  assert.ok(lessons[k] && marked[p.page][p.kind]?.length, k);
  assert.equal(
    p.page,
    "SUM-P" + String(3 + chapters.findIndex((c) => c.id === k.slice(0, 3))).padStart(3, "0"),
  );
}
for (const [key, info] of Object.entries(marked)) {
  assert.ok(
    rows.some((p) => p.id === key),
    key,
  );
  for (const [h, x, y, w, height] of info.rects) {
    assert.ok(
      info[h]?.length && w > 0 && height > 0 && x >= 0 && y >= 0 && x + w <= 100.02 && y + height <= 100.02,
      key,
    );
  }
}
console.log("总结标色映射为 54 节红字、10 节蓝字、14 节次要。254 页含可定位的文字标记。");
