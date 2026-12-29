import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { getContent, plan, readJSON } from "../bin/content.mjs";

// Exercise the actual learner-side course model and route parser with release data.
const content = getContent();
const source = await build({
  entryPoints: ["app/course.ts"],
  format: "esm",
  bundle: true,
  write: false,
  platform: "node",
  define: {
    __WEB__: JSON.stringify("https://kstat-4q2.pages.dev/"),
    __REVISION__: JSON.stringify("verify"),
    __ATLAS__: JSON.stringify(content),
    __PAGES__: JSON.stringify(readJSON("planning/page-index.json")),
  },
});
const model = await import(
  "data:text/javascript;charset=utf-8;base64," + Buffer.from(source.outputFiles[0].contents).toString("base64")
);

function roundTrip(target) {
  const hash = model.address(target);
  const got = model.locationFor(hash);
  assert.deepEqual(got, target, hash);
}

test("单元、讲解段、练习、编号题和 R 示例都可由网址还原", () => {
  const examples = new Set(),
    r = new Set();
  assert.equal(model.totalQuestions, 297);
  for (const unit of model.units) {
    const id = unit.id;
    const lesson = model.lessonFor(id);
    for (const tab of model.lessonTabs) {
      if (tab === "R 代码" && !model.rFor(unit).length) continue;
      roundTrip({ id, tab });
    }
    for (let i = 0; i < lesson.blocks.length; i++) roundTrip({ id, tab: "知识讲解", block: i });
    for (let i = 0; i < lesson.questions.length; i++) roundTrip({ id, tab: "随堂练习", quiz: i });
    for (const e of model.examplesFor(unit)) {
      const target = model.targetFor(e);
      assert.ok(model.examplesFor(model.getUnit(target.id)).some((x) => x.number === e.number));
      roundTrip(target);
      examples.add(e.number);
    }
    for (const item of model.rFor(unit)) {
      roundTrip({ id, tab: "R 代码", r: item.page.id });
      r.add(item.page.id);
    }
  }
  assert.deepEqual([...examples].sort(), Object.keys(content.worked).sort());
  assert.deepEqual([...r].sort(), Object.keys(content.r).sort());
  assert.equal(model.locationFor("#/C00-U00/0"), null);
});

test("从课件页和复习词定位原始章节", () => {
  let cnt = 0;
  for (const c of plan.sources)
    for (const p of c.pages) {
      const unit = model.getUnit(p.unitId);
      assert.ok(
        model.pagesOf(unit).some((q) => q.id === p.id),
        p.id,
      );
      assert.equal(model.pageId(unit.id, p.pdf), p.id);
      assert.equal(model.chapterOf(unit.id).id, c.id);
      cnt++;
    }
  assert.equal(cnt, 739);
  for (const [term, page] of [
    ["C02-P026", "C02-P026"],
    ["式10.45", "C10-P045"],
    ["式4.2", "C04-P017"],
    ["C03-P087", "C03-P087"],
    ["C14-P058", "C14-P058"],
  ]) {
    const hits = model.search(term);
    assert.ok(
      hits.some((v) => v.target.page === page),
      term + " " + page,
    );
  }
  for (const text of ["P 值", "ANOVA", "标准误", "中位数", "cor.test"])
    assert.ok(model.search(text).length, text);
  for (const e of model.examples) {
    const hits = model.search("例 " + e.number);
    assert.ok(
      hits.some((x) => x.target.example === e.number),
      "例 " + e.number,
    );
  }
});
