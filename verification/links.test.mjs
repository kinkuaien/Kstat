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
  roundTrip({ id: "C03-U13", tab: "互动演示", preset: "height" });
  assert.equal(model.locationFor("#/C03-U06/0/height").preset, undefined);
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
test("公式检索覆盖全部 423 组，按页码精确区分式 2.1 和 2.10，支持希腊字母与重点筛选", () => {
  const results = model.search("", "公式速查");
  assert.equal(results.length, 423);
  assert.equal(
    results.reduce((n, row) => n + model.lessonFor(row.target.id).blocks[row.target.block].formula.length, 0),
    1247,
  );
  const exact = model.search("式（2.1）", "公式速查");
  assert.ok(exact.length && exact.every((h) => h.formulas.includes("式2.1")));
  assert.deepEqual(model.search("2.1", "公式速查"), exact);
  assert.deepEqual(model.search("公式 2.1", "公式速查"), exact);
  assert.equal(exact[0].target.id, "C02-U04");
  let count = 0;
  for (const c of plan.sources)
    for (const p of c.pages)
      for (const label of p.labels.filter((l) => l.startsWith("式"))) {
        assert.ok(
          model
            .search(label, "公式速查", c.id)
            .some((h) => h.target.id === p.unitId && h.formulas.includes(label)),
          label,
        );
        count++;
      }
  assert.equal(count, 220);
  const marked = readJSON("course/emphasis.json").overview;
  for (const query of ["σ", "μ", "SD", "σ²", "χ²", "α"]) {
    const hits = model.search(query, "公式速查");
    assert.ok(hits.length, query);
    for (const h of hits) roundTrip(h.target);
  }
  const focused = model.search("", "公式速查", "C03", true);
  assert.ok(focused.length);
  assert.ok(
    focused.every((h) => h.target.id.startsWith("C03-") && ["red", "blue"].includes(marked[h.target.id]?.kind)),
  );
  assert.equal(model.search("constructor").length, 0);
  assert.equal(model.search("__proto__").length, 0);
});
test("题干检索不会展示答案，每道题可从搜索直达，跨节或无效的例题和 R 地址不写入记录", () => {
  const all = model.search("", "找练习");
  assert.equal(all.length, 297);
  assert.equal(new Set(all.map((h) => model.address(h.target))).size, 297);
  for (const row of all) {
    const q = model.lessonFor(row.target.id).questions[row.target.quiz];
    assert.equal(row.title, q.prompt);
    roundTrip(row.target);
    assert.ok(model.search(q.prompt, "找练习").some((r) => r.title === q.prompt));
    assert.ok(!("answer" in row || "feedback" in row || "text" in row));
  }
  assert.deepEqual(model.locationFor("#/C01-U01/2/8.9"), { id: "C01-U01", tab: "例题推演" });
  assert.deepEqual(model.locationFor("#/C01-U01/4/C02-P026"), { id: "C01-U01", tab: "R 代码" });
  roundTrip({ id: "C01-U01", tab: "例题推演", example: "local" });
});
