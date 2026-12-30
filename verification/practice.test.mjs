import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { getContent, plan, readJSON } from "../bin/content.mjs";

const out = await build({
  stdin: {
    contents:
      'export * from "./app/practice.ts";export * from "./app/progress.ts";export * from "./app/course.ts";',
    resolveDir: process.cwd(),
  },
  platform: "node",
  format: "esm",
  bundle: true,
  write: false,
  define: {
    __WEB__: '""',
    __REVISION__: '"test"',
    __ATLAS__: JSON.stringify(getContent()),
    __PAGES__: JSON.stringify(readJSON("planning/page-index.json")),
  },
});
const m = await import(
  "data:text/javascript;base64," + Buffer.from(out.outputFiles[0].contents).toString("base64")
);
const {
  initial,
  accept,
  remember,
  decode,
  merge,
  startRound,
  answerRound,
  finished,
  results,
  bank,
  byKey,
  pool,
  defaults,
} = m;
const save = (p) => decode(JSON.stringify(p));
const old = {
  schema: 1,
  app: "Kstat",
  updated: 152,
  position: "#/C02-U04/3/2",
  visited: ["C02-U04"],
  done: [],
  saved: ["C02-U04"],
  responses: { "C02-U04/q2": { correct: false, tries: 1, wasWrong: true, when: 152, last: "6" } },
  notes: { "C02-U04": "分母是独立观测的个数。" },
  size: 1,
  seen: { "C02-U04": 145 },
};
const key = "C02-U04/q2";
const answer = (q) => String(q.kind === "choice" ? q.correct : q.answer);
test("题号和考点一一对应，297 道题均可回到同节讲解和原页索引", () => {
  const refs = readJSON("course/question-blocks.json");
  assert.equal(bank.length, 297);
  assert.equal(byKey.size, bank.length);
  assert.deepEqual(Object.keys(refs).sort(), m.units.map((u) => u.id).sort());
  for (const e of bank) {
    const t = m.sectionTarget(e),
      lesson = m.lessonFor(e.id);
    assert.equal(refs[e.id].length, lesson.questions.length);
    assert.ok(Number.isInteger(t.block) && lesson.blocks[t.block]?.body.length > 5, e.key);
    assert.deepEqual(m.locationFor(m.address(t)), t);
    const question = m.questionTarget(e);
    assert.deepEqual(m.locationFor(m.address(question)), question);
    assert.ok(lesson.blocks[t.block].pages.some((page) => m.pages.get(m.pageId(e.id, page))?.unitId === e.id));
  }
});
test("红蓝重点等权、淡字独立，范围与标签相符，每章练习不越界", () => {
  const p = initial(),
    scope = (s) => pool({ ...defaults, scope: s }, p),
    count = (s) => new Set(scope(s).map((x) => x.id)).size;
  assert.equal(count("红字"), 54);
  assert.equal(count("蓝字"), 10);
  assert.equal(count("淡字"), 14);
  assert.equal(count("红蓝重点"), 64);
  assert.equal(scope("红蓝重点").length, scope("红字").length + scope("蓝字").length);
  for (const c of plan.sources) {
    const chapter = pool({ ...defaults, chapter: c.id }, p);
    assert.equal(
      chapter.length,
      c.units.reduce((n, u) => n + m.lessonFor(u.id).questions.length, 0),
    );
    assert.ok(chapter.every((x) => x.id.startsWith(c.id + "-")));
  }
  assert.equal(scope("我的收藏").length, 0);
  p.saved = ["C02-U04"];
  assert.equal(scope("我的收藏").length, 3);
  assert.equal(new Set(m.selectRound(bank, {}, 10).map((k) => byKey.get(k).id)).size, 10);
});
test("0.2 备份导入不丢失旧错题和位置，切换标签后可恢复多条例题与未提交答案", () => {
  const p = save(old);
  assert.deepEqual(m.resume(p, "C02-U04"), m.questionTarget(byKey.get(key)));
  assert.equal(p.round, null);
  const t = m.targetFor(m.examples.find((e) => e.number === "8.9"));
  let next = remember(p, t, 201);
  next.solutions[m.solutionKey(t.id, t.example)] = { level: 1, draft: "算出每对的差", when: 205 };
  next.working[key] = { input: "5+2", when: 210 };
  next = save(remember(next, { id: t.id, tab: "知识讲解", block: 1 }, 215));
  assert.deepEqual(m.resume(next, t.id, "例题推演"), t);
  assert.equal(m.resume(next, t.id).block, 1);
  const newer = merge(p, next);
  assert.equal(newer.solutions["example/8.9"].draft, "算出每对的差");
  assert.equal(newer.working[key].input, "5+2");
  assert.deepEqual(newer.notes, old.notes);
  assert.deepEqual(newer.saved, old.saved);
  assert.deepEqual(newer.responses, old.responses);
});
test("待订正优先，重练独立判分，新答对保留曾错标记，继续和再导入均不改写本轮成绩", () => {
  let p = save(old);
  assert.equal(m.selectRound(bank, p.responses, 5)[0], key);
  assert.equal(pool({ ...defaults, mode: "待订正" }, p).length, 1);
  p.round = startRound([key, "C02-U04/q0"]);
  p.round.input = "１４／２";
  p = save(p);
  p = answerRound(p);
  assert.throws(() => answerRound(p));
  assert.equal(p.responses[key].tries, 2);
  assert.equal(pool({ ...defaults, mode: "待订正" }, p).length, 0);
  assert.equal(pool({ ...defaults, mode: "曾经答错" }, p).length, 1);
  assert.equal(pool({ ...defaults, mode: "未作答" }, p).length, 296);
  p.round.feedback = false;
  p.round.input = "0";
  p = save(answerRound(p));
  p.round.feedback = false;
  assert.ok(finished(p.round));
  assert.ok(results(p.round)[0].correct);
  const later = accept(p, key, "2");
  assert.ok(!later.responses[key].correct && results(later.round)[0].correct);
  const again = merge(later, save(p));
  assert.equal(again.round, later.round);
  assert.equal(again.responses[key].last, "2");
});
test("全课一轮每题仅提交一次，保存恢复后所有单元完成，作答与手动完成分开", () => {
  let p = initial();
  p.done = ["C01-U01"];
  assert.equal(m.tally(bank, p.responses).right, 0);
  p.round = startRound(m.selectRound(bank, p.responses, bank.length));
  for (const k of p.round.keys) {
    p.round.input = answer(byKey.get(k).q);
    p = answerRound(p);
    p.round.feedback = false;
  }
  p = save(p);
  assert.ok(finished(p.round));
  assert.equal(p.done.length, 134);
  assert.equal(results(p.round).filter((x) => x.correct).length, 297);
});
test("畸形备份中的非法题号、重复题目、越界步骤、跨节地址和错误提交全部拒绝", () => {
  const r = startRound([key]);
  for (const patch of [
    { round: { ...r, keys: [key, key] } },
    { round: { ...r, keys: [] } },
    { round: { ...r, keys: ["notfound"] } },
    { round: { ...r, feedback: true } },
    { round: { ...r, picks: ["3/0"] } },
    { round: { ...r, picks: ["3", "4"] } },
    { round: { ...r, input: "x".repeat(200) } },
    { round: { ...r, keys: ["C02-U04/q0"], input: "9999" } },
    { working: { [key]: { input: 4, when: 12 } } },
    { solutions: { "C01-U01/local": { draft: "", level: 11111, when: 10 } } },
    { places: { "C02-U04/3": { to: "#/C01-U01/3", when: 44 } } },
  ])
    assert.throws(() => save({ ...old, ...patch }));
});
test("113 道数值题只在匹配的错答上提供针对性提示，正确、未提交或其他输入都不提示", () => {
  const hints = readJSON("course/number-hints.json");
  let messages = 0,
    examples = 0;
  for (const item of bank) {
    const { q } = item;
    assert.equal(m.numberHint(item, answer(q)), undefined);
    for (const input of ["", "1/0", "invalid", "999999999"]) assert.equal(m.numberHint(item, input), undefined);
    if (q.kind === "choice") continue;
    for (const [values, tip] of hints[item.id + "/" + item.number]) {
      messages++;
      for (const v of values) {
        assert.equal(m.numberHint(item, String(v)), tip, item.key);
        examples++;
      }
    }
  }
  assert.equal(messages, 181);
  assert.equal(examples, 232);
  assert.match(m.numberHint(byKey.get("C02-U09/q1"), "３６／４"), /平方厘米/);
  assert.match(m.numberHint(byKey.get("C03-U13/q1"), "−6/16"), /标准差/);
  assert.match(m.numberHint(byKey.get("C06-U05/q1"), "2.275e-2"), /双尾/);
});
test("综合练习在未作答题中交错章节和题型，每节优先选一道，复习按最早答对时间排列", () => {
  const keys = m.selectRound(bank, {}, bank.length);
  const first = keys.slice(0, 5).map((k) => byKey.get(k));
  assert.equal(new Set(first.map((e) => m.chapterOf(e.id))).size, 5);
  assert.equal(new Set(keys.slice(0, m.units.length).map((k) => byKey.get(k).id)).size, m.units.length);
  assert.ok(
    first.some((e) => e.q.figure) &&
      first.some((e) => e.q.kind === "number" && !e.q.figure) &&
      first.some((e) => e.q.kind === "choice"),
  );
  const p = initial();
  for (const item of first)
    p.responses[item.key] = { ...m.makeAnswer(item.q, answer(item.q)), when: 200 - first.indexOf(item) };
  assert.deepEqual(m.selectRound(first, p.responses, 5), first.map((e) => e.key).reverse());
  assert.deepEqual(m.selectRound(bank, {}, 5), keys.slice(0, 5));
});
