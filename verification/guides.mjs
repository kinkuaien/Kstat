// Validate authored frames at the initial setting, the contrast example, the
// ends of each slider, categorical levels and combinations of extremes.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import katex from "katex";
import { activities } from "../labs/guides/activities.ts";
import { plan, readJSON } from "../bin/content.mjs";
const proofs = readJSON("course/proofs.json");
const stepLinks = readJSON("course/guide-blocks.json");
const flags = readJSON("course/emphasis.json").overview;
const requested = process.argv.slice(2);
const chapters = plan.sources.filter((c) => !requested.length || requested.includes(c.id));
assert.ok(chapters.length > 0 && (!requested.length || chapters.length === requested.length), "找不到相应章节");
let n = 0,
  steps = 0,
  focused = 0,
  formulas = 0,
  cases = 0,
  annotated = 0,
  context = "";
const seen = new Set(),
  checkedTex = new Set(),
  kinds = new Set(),
  failure = [];
const finite = (x) => assert.ok(Number.isFinite(x), `无效数值 ${x}`);
function prose(t, min = 1) {
  assert.ok(typeof t === "string" && t.trim().length >= min, `文字不完整 ${JSON.stringify(t)}`);
  assert.doesNotMatch(t, /undefined|NaN|Infinity|\uFFFD|null\b|[<>]script\b/iu);
}
function rows(arr, positive = false, allowEmpty = false) {
  assert.ok(Array.isArray(arr) && (allowEmpty || arr.length));
  for (const r of arr) {
    prose(r.label);
    finite(r.value);
    if (positive) assert.ok(r.value >= 0, "分段含负数");
    if (r.display !== undefined) prose(r.display);
  }
}
function cells(data) {
  assert.ok(data.length);
  for (const c of data) {
    const x = typeof c === "object" ? c.text : c;
    if (typeof x === "number") finite(x);
    else if (x !== "") prose(x);
  }
}
function extent(range, allowZero = false) {
  if (!range) return;
  const [lo, hi] = range;
  finite(lo);
  finite(hi);
  assert.ok(allowZero ? hi >= lo : hi > lo, "坐标或区间未升序 " + range);
}
function diagram(fig) {
  prose(fig.caption);
  kinds.add(fig.kind);
  if (fig.kind === "plants") {
    assert.equal(fig.heights.length, 4);
    for (const v of fig.heights) assert.ok(v === null || (Number.isFinite(v) && v > 0 && v <= 100));
  } else if (fig.kind === "table") {
    assert.ok(fig.columns.length && fig.rows.length);
    for (const r of fig.rows) {
      assert.equal(r.length, fig.columns.length, fig.caption + " 列数不符");
      cells(r);
    }
  } else if (fig.kind === "tiles") {
    assert.ok(Number.isInteger(fig.columns) && fig.columns >= 1);
    cells(fig.cells);
  } else if (fig.kind === "parts") {
    assert.ok(fig.rows.length);
    for (const r of fig.rows) {
      prose(r.label);
      rows(r.parts, true);
      if (fig.max != null)
        assert.ok(r.parts.reduce((s, p) => s + p.value, 0) <= fig.max + 1e-7, "分段超出最大值");
    }
  } else if (fig.kind === "bars") {
    rows(fig.rows);
    for (const r of fig.rows) {
      assert.ok(
        (fig.min == null || r.value >= fig.min - 1e-7) && (fig.max == null || r.value <= fig.max + 1e-7),
        `数值超出条形图范围 ${r.value} / ${fig.min} ~ ${fig.max}`,
      );
    }
  } else if (fig.kind === "line") {
    extent([fig.min, fig.max]);
    extent(fig.band, true);
    rows(fig.points, false, true);
    rows(fig.marks ?? [], false, true);
    for (const x of [...fig.points, ...(fig.marks ?? [])].map((p) => p.value).concat(fig.band ?? []))
      assert.ok(x >= fig.min - 1e-7 && x <= fig.max + 1e-7, `数轴范围 ${fig.min} ~ ${fig.max} 外的坐标 ${x}`);
  } else if (fig.kind === "plot") {
    prose(fig.x);
    prose(fig.y);
    extent(fig.xlim);
    extent(fig.ylim);
    extent(fig.band, true);
    rows(fig.marks ?? [], false, true);
    assert.ok(fig.series.length && fig.series.some((s) => s.points.length), "缺少曲线或散点");
    for (const s of fig.series) {
      prose(s.label);
      for (const [x, y] of s.points) {
        finite(x);
        finite(y);
      }
    }
  } else throw Error("图形类型 " + fig.kind);
}
function tex(t) {
  prose(t);
  if (checkedTex.has(t)) return;
  const html = katex.renderToString(t, {
    displayMode: true,
    strict: "error",
    throwOnError: true,
    trust: false,
  });
  assert.ok(html.includes("katex-mathml") && !html.includes("katex-error"), t);
  checkedTex.add(t);
}
function checkModel(u, lesson, g) {
  const priority = ["red", "blue"].includes(flags[u.id]?.kind);
  assert.ok(Number.isInteger(g.block) && lesson.blocks[g.block], "讲解段落不存在");
  prose(g.title, 3);
  prose(g.setup, 10);
  const controls = g.controls,
    start = controls.map((c) => c.initial);
  assert.ok(controls.length > 0 && controls.length <= 4);
  prose(g.compare.label);
  assert.equal(g.compare.values.length, start.length);
  assert.notDeepEqual(g.compare.values, start, "对照设置不能与初始相同");
  let samples = [start, g.compare.values],
    corners = [[]];
  for (const [i, c] of controls.entries()) {
    prose(c.label);
    for (const x of [c.min, c.max, c.step, c.initial, g.compare.values[i]]) finite(x);
    assert.ok(c.min < c.max && c.step > 0);
    if (c.choices)
      assert.ok(
        c.min === 0 &&
          c.step === 1 &&
          c.max === c.choices.length - 1 &&
          c.choices.every((x) => typeof x === "string" && x.trim()),
      );
    const count = (c.max - c.min) / c.step;
    for (const v of [c.initial, g.compare.values[i], c.max]) {
      const k = (v - c.min) / c.step;
      assert.ok(
        v >= c.min && v <= c.max && Math.abs(Math.round(k) - k) < 1e-7,
        "控件步长不符 " + c.label + " " + v,
      );
    }
    const values = Array.from({ length: Math.min(12, Math.round(count)) + 1 }, (_, j) =>
      Number((c.min + c.step * Math.round((j * count) / Math.min(12, Math.round(count)))).toPrecision(12)),
    );
    corners = corners.flatMap((t) => [c.min, c.max].map((x) => [...t, x]));
    for (const v of values) samples.push(start.map((x, k) => (k === i ? v : x)));
  }
  const q = g.check;
  prose(q.question, 5);
  assert.ok(
    q.answers.length >= 2 &&
      q.feedback.length === q.answers.length &&
      Number.isInteger(q.correct) &&
      q.answers[q.correct] &&
      new Set(q.answers).size === q.answers.length,
  );
  q.answers.forEach((s) => prose(s));
  q.feedback.forEach((s) => prose(s, 5));
  const initialFrames = g.frames([...start]),
    size = initialFrames.length;
  const proof = proofs[u.id];
  assert.equal(!!proof, priority, "红蓝重点应逐个提供推导");
  if (proof) {
    assert.ok(
      priority && Number.isInteger(proof.step) && proof.step >= 1 && proof.step <= size,
      "追问定位有误",
    );
    prose(proof.title, 8);
    prose(proof.body, 12);
    assert.ok(proof.lines.length >= 3);
    for (const pair of proof.lines) {
      assert.equal(pair.length, 2);
      tex(pair[0]);
      prose(pair[1], 12);
    }
  }
  for (const [i, c] of controls.entries()) {
    if (c.steps) assert.ok(c.steps.every((s) => Number.isInteger(s) && s >= 1 && s <= size));
    if (c.embedded)
      assert.ok(
        initialFrames.some((s) => s.figure.select?.index === i),
        "内嵌控件需要点选表",
      );
  }
  assert.equal(stepLinks[u.id]?.length, size, "推导步骤与讲解链接数量不符");
  stepLinks[u.id].forEach((n, i) =>
    assert.ok(Number.isInteger(n) && lesson.blocks[n - 1], `第 ${i + 1} 步缺讲解`),
  );
  assert.ok(size >= (priority ? 4 : 3), "步骤太少");
  assert.equal(new Set(initialFrames.map((s) => s.title)).size, size, "重复步骤");
  assert.deepEqual(g.frames([...start]), initialFrames, "重复计算结果不同");
  const diagrams = new Set(),
    readings = new Set(),
    distinct = new Set(),
    active = new Set();
  for (const vals of samples.concat(corners)) {
    context = u.id + " " + JSON.stringify(vals);
    if (distinct.has(context)) continue;
    distinct.add(context);
    const list = g.frames(Object.freeze([...vals]));
    assert.equal(list.length, size, "改变参数后步骤数量发生变化");
    const signal = JSON.stringify(list.map((s) => [s.figure, s.result, s.math]));
    if (readings.size && !readings.has(signal))
      vals.forEach((v, k) => {
        if (v !== start[k] && vals.every((x, i) => i === k || start[i] === x)) active.add(k);
      });
    readings.add(signal);
    diagrams.add(JSON.stringify(list.map((s) => s.figure)));
    for (const [j, f] of list.entries()) {
      context = u.id + " " + JSON.stringify(vals) + " 第 " + (j + 1) + " 步";
      prose(f.title, 2);
      prose(f.why, 6);
      prose(f.result, 2);
      diagram(f.figure);
      if (f.figure.kind === "table" && f.figure.select) {
        const { index, order, matrix } = f.figure.select;
        const control = controls[index];
        assert.ok(control && control.step === 1, "点表参数缺失");
        const choices = control.max - control.min + 1;
        const available = f.figure.rows.length * (matrix ? f.figure.columns.length - 1 : 1);
        assert.ok(
          available === choices || (!matrix && available === choices + 1 && f.figure.rows.at(-1)[0] === "合计"),
          "点表与控件选项数不符",
        );
        if (order)
          assert.deepEqual(
            [...order].sort((a, b) => a - b),
            Array.from({ length: choices }, (_, k) => k + control.min),
            "点表次序",
          );
      }
      if (f.figure.track) {
        const t = f.figure.track,
          ctrl = controls[t.index];
        assert.ok(ctrl && !ctrl.choices);
        assert.ok((t.unit ?? 1) > 0);
        const { min, max, xlim, kind } = f.figure;
        const [a, b] = kind === "plants" ? [0, 100] : kind === "line" ? [min, max] : xlim;
        for (const v of [ctrl.min, ctrl.max]) {
          const x = (v - (t.zero ?? 0)) / (t.unit ?? 1);
          assert.ok(x >= a - 1e-7 && x <= b + 1e-7, "拖动操作超出坐标范围");
        }
      }
      for (const line of Array.isArray(f.math) ? f.math : f.math ? [f.math] : []) tex(line);
    }
    cases++;
  }
  assert.ok(diagrams.size > 1 && readings.size > 1, "图形和计算需要随输入改变");
  for (const [k, c] of controls.entries()) {
    if (active.has(k)) continue;
    const altered = g.compare.values.map((v, j) => (j === k ? (v === c.max ? c.min : c.max) : v));
    assert.ok(
      samples.some(
        (v) =>
          v[k] !== start[k] &&
          v.every((x, i) => i === k || x === start[i]) &&
          JSON.stringify(g.frames(v)) !== JSON.stringify(initialFrames),
      ) || JSON.stringify(g.frames(altered)) !== JSON.stringify(g.frames(g.compare.values)),
      "输入不起作用 " + c.label,
    );
  }
  assert.equal(!!activities[u.id], priority, "重点验证范围不符");
  if (priority) {
    const a = activities[u.id],
      c = controls[a.control],
      v = a.example;
    prose(a.goal, 12);
    prose(a.hint, 8);
    prose(a.insight, 10);
    assert.ok(a.step > 0 && a.step <= size && Number.isInteger(a.step));
    assert.ok(
      c && v >= c.min && v <= c.max && Math.abs((v - c.min) / c.step - Math.round((v - c.min) / c.step)) < 1e-7,
    );
    assert.ok(a.accepts(v) && !a.accepts(c.initial));
    const before = initialFrames[a.step - 1],
      inputs = [...start];
    inputs[a.control] = v;
    const after = g.frames(inputs)[a.step - 1];
    diagram(after.figure);
    assert.notDeepEqual(before.figure, after.figure, "动手验证图形未改变");
    assert.notEqual(before.result, after.result, "动手验证没有结果变化");
    for (const t of Array.isArray(after.math) ? after.math : after.math ? [after.math] : []) tex(t);
    focused++;
  }
  n++;
  steps += size;
  formulas += initialFrames.reduce((a, f) => a + (Array.isArray(f.math) ? f.math.length : Number(!!f.math)), 0);
}
function checkNotes(u, l, notes) {
  assert.equal(notes?.length, l.blocks.length, "讲解块数量不符");
  for (const [i, b] of l.blocks.entries()) {
    const ns = notes[i];
    assert.ok(Array.isArray(ns));
    assert.equal(ns.length, b.formula?.length ?? 0, `${i + 1} 段 ${b.title} 公式与理由数量不符`);
    for (const t of ns) {
      prose(t, 7);
      assert.ok(!seen.has(t), "重复理由 " + t);
      seen.add(t);
      annotated++;
    }
  }
}
for (const c of chapters) {
  const lessons = readJSON("course/" + c.id + ".json"),
    file = "course/reasons/" + c.id + ".json";
  const m = "../labs/guides/" + c.id + ".ts";
  const ready = existsSync(new URL(m, import.meta.url));
  const guides = ready ? (await import(m)).default : {};
  const reasons = existsSync(file) ? readJSON(file) : {};
  const ids = c.units.map((u) => u.id).sort();
  if (!requested.length) {
    assert.deepEqual(Object.keys(guides).sort(), ids, c.id + " 演示单元不齐");
    assert.deepEqual(Object.keys(reasons).sort(), ids, c.id + " 公式注释不齐");
  } else
    console.log(
      c.id,
      `草稿检查，演示 ${Object.keys(guides).length}/${ids.length}，讲解 ${Object.keys(reasons).length}/${ids.length}`,
    );
  for (const u of c.units) {
    for (const [data, test] of [
      [guides, checkModel],
      [reasons, checkNotes],
    ]) {
      if (requested.length && !data[u.id]) continue;
      context = u.id;
      try {
        test(u, lessons[u.id], data[u.id]);
      } catch (e) {
        failure.push(context + " " + e.message.slice(0, 340));
      }
    }
  }
}
if (!requested.length) {
  assert.deepEqual(
    Object.keys(stepLinks).sort(),
    plan.sources.flatMap((c) => c.units.map((u) => u.id)).sort(),
    "步骤讲解不齐",
  );
  const { guides } = await import("../labs/guides/index.ts");
  assert.deepEqual(
    Object.keys(guides).sort(),
    plan.sources.flatMap((c) => c.units.map((u) => u.id)).sort(),
    "运行时导入不完整",
  );
  assert.equal(Object.keys(activities).length, focused);
  assert.deepEqual(Object.keys(proofs).sort(), Object.keys(activities).sort(), "追问和任务应逐项相符");
  const marked = readJSON("course/emphasis.json").marked;
  let pages = 0,
    words = 0;
  for (const c of chapters) {
    const lessons = readJSON("course/" + c.id + ".json");
    for (const p of c.pages) {
      const m = marked[p.id],
        count = (m?.red?.length ?? 0) + (m?.blue?.length ?? 0);
      if (!count) continue;
      assert.ok(
        lessons[p.unitId].blocks.some((b) => b.pages.includes(p.pdf)),
        p.id + " 重点词缺少讲解",
      );
      pages++;
      words += count;
    }
  }
  for (const id of Object.keys(proofs)) assert.ok(stepLinks[id]);
  console.log(
    Object.keys(proofs).length,
    "个重点追问，共",
    Object.values(proofs).reduce((s, p) => s + p.lines.length, 0),
    "行推导。",
  );
  console.log(focused, "套动手验证，正文标色", pages, "页，", words, "处红蓝词。");
}
console.log(
  `${n} 节（重点 ${focused}），${steps} 步推演，默认 ${formulas} 行动态公式，${annotated} 条逐式说明，${cases} 组参数，图形 ${[...kinds]}。`,
);
if (failure.length) {
  console.error(failure.join("\n"));
  process.exitCode = 1;
}
