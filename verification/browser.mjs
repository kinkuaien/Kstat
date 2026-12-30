import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { webkit, chromium } from "playwright";
import { getContent, plan, readJSON } from "../bin/content.mjs";
import { serve } from "../bin/serve.mjs";

const config = readJSON(".local/assets.json");
const remote = process.env.BASE;
const local = remote ? null : await serve();
const base = remote || local.url;
const single = path.resolve("outputs", plan.release, plan.release + ".html");
const standalone = path.resolve("outputs", "public", plan.release, plan.release + ".html");
const tests = new Set(process.argv.slice(2));
const run = (s) => !tests.size || tests.has(s);
const pack = getContent(),
  units = plan.sources.flatMap((c) => c.units);
const targets = readJSON("course/emphasis.json");
const shots = process.env.KSTAT_SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const screen = async (p, n) => {
  if (shots) await p.screenshot({ path: path.join(shots, n + ".png") });
};
const engines = { webkit, chromium };
async function context(name, width, height, body, offline = false, file = single) {
  const engine = engines[name],
    browser = await engine.launch(
      name === "webkit" ? { headless: true } : { headless: true, channel: "chrome" },
    );
  const c = await browser.newContext({
    offline,
    locale: "zh-CN",
    isMobile: width < 1300,
    hasTouch: width < 1300,
    viewport: { width, height },
    reducedMotion: "reduce",
  });
  const p = await c.newPage(),
    issues = [],
    external = [];
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => issues.push(e.message.slice(0, 210)));
  p.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text().slice(0, 180));
  });
  p.on("request", (r) => {
    if (/^https?:/.test(r.url()) && (offline || !r.url().startsWith(base)))
      external.push(r.url().slice(0, 140));
  });
  try {
    const click = (loc) => (width < 1300 ? loc.tap() : loc.click());
    const button = (s) => p.getByRole("button", { name: s === "原课件" ? /^原课件 / : s, exact: true }).first();
    const press = async (s) => click(button(s));
    const go = async (href) =>
      p.evaluate(async (hash) => {
        if (location.hash === hash) return;
        const old = document.querySelector(".learning");
        location.hash = hash;
        for (let j = 0; j < 300; j++) {
          await new Promise((ok) => requestAnimationFrame(ok));
          if (document.querySelector(".learning") !== old && document.querySelector("h1")) return;
        }
        throw Error("无法转到 " + hash);
      }, "#/" + href);
    const open = async (id = "C01-U01/0") => {
      await p.goto((offline ? pathToFileURL(file).href : base) + "#/" + id, {
        waitUntil: "load",
        timeout: 48000,
      });
      await p.locator("h1").waitFor();
      await p.waitForFunction(
        (status) => document.querySelector(".offline-state")?.textContent.includes(status),
        offline ? "本地课程" : "可离线学习",
        { timeout: 34000 },
      );
      await p.evaluate(() => document.fonts.ready);
    };
    await body({ c, p, go, open, press, click, button, name });
    assert.deepEqual(issues, []);
    assert.deepEqual(external, []);
  } catch (e) {
    console.error(name, width, height, p.url().slice(-90), issues.slice(0, 6), external.slice(0, 2));
    await screen(p, "failure-" + name).catch(() => {});
    throw e;
  } finally {
    await browser.close();
  }
}
async function sweep({ p, go, open, name }, all) {
  await open();
  const problems = [];
  let n = 0,
    formulas = 0,
    figures = 0;
  for (const unit of units) {
    const id = unit.id,
      lesson = pack.lessons[id];
    const showR = Object.keys(pack.r).some(
      (pid) =>
        pid.startsWith(id.slice(0, 3)) &&
        Number(pid.slice(-3)) >= unit.start &&
        Number(pid.slice(-3)) <= unit.end,
    );
    for (const mode of all ? (showR ? [0, 1, 2, 3, 4] : [0, 1, 2, 3]) : [0]) {
      // Keep a full-course walk below Safari/Chromium's burst navigation limits.
      await p.waitForTimeout(115);
      await go(id + "/" + mode);
      const report = await p.evaluate(
        async (a) => {
          const find = (s) => document.querySelector(s),
            all = (s) => Array.from(document.querySelectorAll(s)),
            check = (b, s) => {
              if (!b) info.push(s);
            };
          const text = (s) => find(s)?.innerText ?? "";
          const info = [];
          const tick = () => new Promise((ok) => requestAnimationFrame(ok));
          if (a.mode === 1) {
            all(".step-tools button.alt").forEach((b) => b.click());
            await tick();
            await document.fonts.ready;
            check(
              all(".section[id]").length === a.blocks && all(".section").length === a.blocks + 1,
              "讲解块或本节要点缺失",
            );
            check(
              all(".section .katex").length === a.count,
              "公式数 " + all(".section .katex").length + "/" + a.count,
            );
          }
          if (a.mode === 2) {
            const b = all(".case button").find((b) => b.textContent.trim() === "完整解答");
            check(!!b, "无例题操作");
            b?.click();
            await tick();
            check(text(".conclusion").length > 8, "缺答案");
          }
          if (a.mode === 3) check(!!find(".quiz h2"), "缺题目");
          if (a.mode === 4) check(!!find(".rcode .output"), "缺 R 结果");
          if (a.mode === 0) {
            check(text(".learning").length > 30, "无操作内容");
            check(!!find(".learning button,.learning select,.learning input"), "缺交互操作");
            check(!find(".notice button.secondary"), "组件无法绘制");
          }
          check(text("h1").includes(a.title), "标题不符");
          const content = text(".learning");
          check(
            !/NaN|undefined|Infinity|这页暂时无法显示/.test(content),
            "出现异常文字 " +
              (content.match(/.{0,40}(NaN|undefined|Infinity|这页暂时无法显示).{0,35}/)?.[0] ?? ""),
          );
          check(!find(".katex-error"), "公式错误");
          check(!all(".learning svg").some((s) => /NaN|undefined|Infinity/.test(s.outerHTML)), "SVG 无效");
          for (const el of all(
            ".scroll,.learning,.experiment,.exp-body,.chart,.controls,.paper,.quiz,.lesson-tabs,.exp-head",
          )) {
            if (
              el.scrollWidth - el.clientWidth > 3 &&
              !el.matches(".lesson-tabs") &&
              getComputedStyle(el).display !== "none"
            )
              info.push(el.className + " 宽 " + el.scrollWidth + "/" + el.clientWidth);
          }
          return { info, count: all(".section .katex").length };
        },
        {
          title: unit.title,
          mode,
          count: lesson.blocks.reduce((s, b) => s + (b.formula?.length ?? 0), 0),
          blocks: lesson.blocks.length,
        },
      );
      if (report.info.length) {
        problems.push([id, mode, report.info]);
        if (problems.length <= 4) console.warn(id, mode, report.info);
      }
      n++;
      formulas += report.count;
    }
    if (!all) continue;
    const figureIndex = lesson.questions.findIndex((q) => q.figure);
    if (figureIndex !== -1) {
      await go(id + "/3/" + figureIndex);
      assert.equal(await p.locator(".question-plot").count(), 1, id);
      figures++;
    }
  }
  console.log(
    name,
    p.viewportSize().width,
    n,
    "个学习页面",
    formulas,
    "条展开公式",
    figures,
    "道看图题，异常数",
    problems.length,
  );
  if (problems.length) {
    console.error(JSON.stringify(problems.slice(0, 20)));
    throw Error("存在版面或内容问题");
  }
}
async function study({ p, c, go, open, press, click, button, name }) {
  await open("C03-U16/0");
  const rev = await p.locator("meta[name=kstat]").getAttribute("content");
  assert.ok(rev.includes(config.rev), "版本并非最新 " + rev);
  await press("收藏本节");
  await press("单元笔记");
  await p.locator(".dialog-body textarea").fill("重复抽样，每次保留一个均值。");
  await press("保存笔记");
  await press("随堂练习");
  await click(p.locator(".choices button").first());
  await press("提交答案");
  await p.locator(".feedback").waitFor();
  await p.waitForTimeout(260);
  await c.setOffline(true);
  await p.reload();
  await p.locator(".feedback").waitFor();
  assert.equal(await button("收藏本节").getAttribute("aria-pressed"), "true");
  await press("单元笔记");
  assert.match(await p.locator(".dialog-body textarea").inputValue(), /均值/);
  await press("取消");
  await press("重点复习");
  assert.equal(await p.locator(".focus-item").count(), 64);
  for (const [label, n] of [
    ["红字", 54],
    ["蓝字", 10],
    ["淡字", 14],
  ]) {
    await press(label);
    assert.equal(await p.locator(".focus-item").count(), n);
  }
  await press("关闭");
  await press("搜索课程");
  await p.locator("[type=search]").fill("例8.9");
  await click(p.locator(".list-item").first());
  await press("查看第一步");
  assert.equal(await p.locator(".walk-row").count(), 1);
  await press("完整解答");
  assert.match(await p.locator(".case").innerText(), /4\.062/);
  await go("C02-U04/3");
  await press("第 3 题");
  await p.locator(".question-plot").waitFor();
  await screen(p, name + "-marker");
  const axis = p.locator(".question-plot .plot"),
    b = await axis.boundingBox();
  const point = (n) => ({ x: b.x + (b.width * (21 + (518 * n) / 12)) / 560, y: b.y + (b.height * 70) / 135 });
  if (name === "webkit") await p.touchscreen.tap(point(7).x, point(7).y);
  else {
    await p.mouse.move(point(6).x, point(6).y);
    await p.mouse.down();
    await p.mouse.move(point(7).x, point(7).y, { steps: 10 });
    await p.mouse.up();
  }
  await p.waitForFunction(() => document.querySelector(".entry input").value === "7");
  await press("提交答案");
  await p.locator(".feedback.right").waitFor();
  await p.waitForTimeout(250);
  await p.reload();
  await p.locator(".feedback.right").waitFor();
  assert.match(p.url(), /#\/C02-U04\/3\/2$/);
  await go("C14-U08/0");
  const cell = (i) => p.locator('[data-plot="' + i + '"]');
  if (name === "webkit") {
    await click(cell(0));
    await click(cell(1));
  } else {
    await cell(0).dragTo(cell(1));
  }
  await p.locator(".balance.invalid").waitFor();
  await press("撤销上次操作");
  await p.locator(".balance:not(.invalid)").waitFor();
  await press("重现课件的换行换列");
  assert.equal((await p.locator(".design-row button").allTextContents()).join(""), "CDBEAAEDCBDBEACBCADEEACBD");
  await go("C14-U10/0");
  await press("只改变选中行的 A");
  assert.match(await p.locator(".meters").innerText(), /3 \/ 4/);
  await go("C10-U09/0");
  await press(/^第 4 组\s+r =/);
  await press("暂时去掉第 8 个点");
  assert.match(await p.locator(".meters").innerText(), /—/);
  await screen(p, name + "-quartet");
  console.log(name, rev, "离线重载、收藏、笔记、重点、搜索、逐步答案、拖动评分、拉丁方、正交表及退化回归通过");
}

try {
  if (run("full")) await context("webkit", 1024, 768, (ctx) => sweep(ctx, true));
  if (run("narrow")) await context("chromium", 390, 844, (ctx) => sweep(ctx, false));
  if (run("desktop")) await context("chromium", 1440, 900, (ctx) => sweep(ctx, false));
  if (run("study")) {
    await context("webkit", 1194, 834, study);
    await context("chromium", 1440, 900, study);
  }
  if (run("practice")) {
    await context("webkit", 1024, 768, practice);
    await context("chromium", 1440, 900, practice);
    await context("chromium", 390, 844, practice);
  }
  if (run("finder")) {
    await context("webkit", 1024, 768, finder);
    await context("chromium", 1440, 900, finder);
    await context("chromium", 390, 844, finder);
  }
  if (run("standalone") && (existsSync(standalone) || tests.has("standalone"))) {
    for (const engine of ["webkit", "chromium"]) await context(engine, 1194, 834, publicFile, true, standalone);
  }
  if (run("quiz")) await context("chromium", 1280, 860, quiz);
  if (run("backup")) await context("chromium", 1440, 900, backup);
  if (run("charts")) {
    await context("webkit", 1024, 768, charts);
    await context("chromium", 390, 844, charts);
  }
  if (run("files") && existsSync(single)) {
    for (const engine of ["chromium", "webkit"]) {
      await context(engine, 1194, 834, (ctx) => reader(ctx, true), true);
      await context(engine, 1194, 834, (ctx) => reader(ctx, false));
    }
  }
} finally {
  local?.stop();
}

async function charts({ p, open, go, name, press }) {
  await open();
  let count = 0;
  for (const [id, entry] of Object.entries(pack.r)) {
    const page = plan.sources.flatMap((c) => c.pages).find((row) => row.id === id);
    await go(page.unitId + "/4/" + id);
    const fig = p.locator('[data-r-page="' + id + '"]');
    await fig.waitFor();
    const pane = fig.locator("..");
    assert.equal(await pane.locator(".code code").textContent(), entry.code);
    assert.equal(await pane.locator(".output").textContent(), entry.output);
    await fig.scrollIntoViewIfNeeded();
    if (shots && ["C04-P008", "C05-P049", "C07-P018", "C09-P075", "C10-P052", "C11-P033"].includes(id)) {
      await fig.screenshot({ path: path.join(shots, name + "-" + id + ".png") });
    }
    const toggles = fig.locator(".seg button");
    const n = await toggles.count();
    assert.ok(n >= 2, id);
    for (let i = 0; i < n; i++) {
      const button = toggles.nth(i);
      await button.tap();
      await p.waitForTimeout(45);
      assert.equal(await button.getAttribute("aria-pressed"), "true", id + " " + i);
      const info = await fig.evaluate((element) => ({
        err: /NaN|undefined|Infinity/.test(element.outerHTML),
        scroll: element.scrollWidth - element.clientWidth,
        caption: element.querySelector("figcaption").innerText.length,
        article: document.querySelector(".scroll").scrollWidth - document.querySelector(".scroll").clientWidth,
        svg: element.querySelector("svg.plot").getBoundingClientRect().width,
      }));
      assert.ok(
        !info.err && info.scroll <= 2 && info.article <= 2 && info.caption > 8 && info.svg > 250,
        id + JSON.stringify(info),
      );
      count++;
    }
  }
  await go("C06-U05/3/2");
  await p.locator(".entry input").fill("1.64");
  await press("+ 0.005");
  assert.equal(await p.locator(".entry input").inputValue(), "1.645");
  await press("提交答案");
  await p.locator(".feedback.right").waitFor();
  console.log(name, Object.keys(pack.r).length, "个 R 例子的", count, "个视图和临界点微调通过");
}

async function reader({ p, c, go, open, press, click, button, name }, portable) {
  await open("C02-U01/1");
  if (!portable) await c.setOffline(true);
  await press("原课件");
  if (!portable) {
    const input = p.locator('[aria-label="导入本地原页"]');
    await input.setInputFiles({
      name: "错误的本地课件.html",
      mimeType: "text/html",
      buffer: Buffer.from("<script>window.bad=true</script>"),
    });
    await p.getByText("请选择本版完整的离线 HTML 文件。", { exact: true }).waitFor();
    await input.setInputFiles(single, { timeout: 60000 });
  }
  await p.waitForFunction(() => document.querySelector(".scan img")?.naturalWidth === 1600, undefined, {
    timeout: 35000,
  });
  const select = p.locator(".reader-controls select");
  await select.selectOption("C02-P008");
  await p.waitForFunction(
    () =>
      document.querySelector(".scan img")?.naturalWidth === 1600 && document.querySelector(".page-marks .blue"),
  );
  await p.locator(".viewer .check input").check();
  assert.equal(await p.locator(".mark-outline span").count(), targets.marked["C02-P008"].rects.length);
  const heights = () => p.locator(".slide").evaluate((e) => [e.clientHeight, e.scrollHeight]);
  await p.waitForTimeout(150);
  const [h, H] = await heights();
  assert.ok(H <= h + 2, [h, H].join());
  await screen(p, name + (portable ? "-file" : "-import") + "-page8");
  await press("放大");
  const [a, b] = await heights();
  assert.ok(b > a);
  await press("缩小");
  await press("下一页");
  assert.equal(await select.inputValue(), "C02-P009");
  await press("上一页");
  assert.equal(await select.inputValue(), "C02-P008");
  await press("查看讲解");
  await p.locator(".section").first().waitFor();
  await press("收藏本节");
  await p.waitForTimeout(300);
  await p.reload({ timeout: 50000 });
  await p.locator("h1").waitFor();
  assert.equal(await button("收藏本节").getAttribute("aria-pressed"), "true");
  await go("SUM-U04/0");
  await press("原课件");
  const last = plan.sources.at(-1).pages.at(-1).id;
  await p.locator(".reader-controls select").selectOption(last);
  await p.waitForFunction(() => document.querySelector(".scan img")?.naturalWidth === 1600);
  assert.ok(await button("下一页").isDisabled());
  await press("关闭");
  if (!portable) {
    await press("学习设置");
    await press("移除已导入的原页");
    await press("确认仅移除 739 张本机原页");
    await press("关闭");
    await press("原课件");
    await p.locator(".no-slide").waitFor();
  }
  console.log(name, portable ? "离线 HTML" : "原页私密导入", "翻页、双色框、缩放、书签、重载和末页通过");
}
async function quiz({ p, open, go }) {
  await open();
  let n = 0;
  for (const u of units) {
    const { questions } = pack.lessons[u.id];
    for (const [i, q] of questions.entries()) {
      await p.waitForTimeout(110);
      await go(u.id + "/3/" + i);
      const prompt = await p.locator(".quiz h2").textContent();
      assert.equal(prompt, q.prompt);
      assert.equal(await p.locator(".question-plot").count(), Number(!!q.figure));
      if (q.kind === "choice") await p.locator(".choices button").nth(q.correct).click();
      else await p.locator(".entry input").fill(String(q.answer));
      await p.locator(".quiz .primary").click();
      await p.locator(".feedback.right").waitFor();
      assert.equal(
        await p.locator(".feedback p").first().textContent(),
        q.kind === "choice" ? q.feedback[q.correct] : q.explanation,
      );
      n++;
    }
  }
  await p.waitForTimeout(250);
  await p.reload();
  await p.locator(".feedback.right").waitFor();
  assert.match(await p.locator(".progress").innerText(), /134 \/ 134/);
  await screen(p, "complete");
  console.log(n, "道随堂练习均可独立作答，反馈匹配，全部单元进度已保存");
}
async function backup({ p, c, open, go, press, button }) {
  await open("C02-U04/3/2");
  await p.locator(".entry input").fill("2/0");
  await press("提交答案");
  await p.locator(".quiz [role=alert]").waitFor();
  await p.locator(".entry input").fill("5");
  await press("提交答案");
  await p.locator(".feedback.wrong").waitFor();
  await press("我的学习");
  await press("错题");
  assert.match(await p.locator(".list-item").first().innerText(), /待订正/);
  await p.locator(".list-item").first().click();
  assert.equal(await p.locator(".feedback").count(), 0, "重做前不揭晓答案");
  assert.equal(await p.locator(".entry input").inputValue(), "");
  await p.locator(".entry input").fill("１４／２");
  await press("提交答案");
  await p.locator(".feedback.right").waitFor();
  await press("单元笔记");
  await p.locator("textarea").fill("保留我的笔记");
  await press("保存笔记");
  await press("学习设置");
  await press("较大");
  const download = p.waitForEvent("download");
  await press("导出记录");
  const file = await download;
  assert.equal(file.suggestedFilename(), plan.release + ".json");
  const data = JSON.parse(readFileSync(await file.path(), "utf8"));
  assert.equal(data.notes["C02-U04"], "保留我的笔记");
  assert.equal(data.responses["C02-U04/q2"].tries, 2);
  assert.ok(data.responses["C02-U04/q2"].wasWrong);
  const load = async (val) =>
    p.locator('input[aria-label="导入记录"]').setInputFiles({
      name: "进度.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(val)),
    });
  await load({ ...data, saved: ["UNKNOWN"] });
  await p.getByText(/记录无效或版本不同/).waitFor();
  await load({ ...data, responses: { "C02-U04/q2": { ...data.responses["C02-U04/q2"], last: "1/0" } } });
  await p.getByText(/记录无效或版本不同/).waitFor();
  await load({ ...data, notes: { "C02-U04": "补充一条" }, saved: ["C02-U04"] });
  await press("确认合并");
  await press("关闭");
  assert.equal(await button("收藏本节").getAttribute("aria-pressed"), "true");
  await press("单元笔记");
  assert.match(await p.locator("textarea").inputValue(), /保留我的笔记\n\n补充一条/);
  await press("取消");
  await go("C05-U04/1");
  await p.waitForTimeout(250);
  const newPage = await c.newPage();
  await newPage.goto(base);
  await newPage.locator("h1").waitFor();
  await newPage.waitForTimeout(220);
  await press("收藏本节");
  await p.getByText("未能保存", { exact: true }).waitFor();
  await newPage.close();
  console.log("试错、分数及全角字符输入、订正、导出、拒绝损坏的记录、合并、并发保护均通过");
}
async function practice({ p, open, press, click, go, c, name }) {
  await open("C03-U13/0");
  const sidebar = async () => {
    if (!(await p.locator(".sidebar").isVisible())) await press("课程目录");
  };
  const dialogButton = async (label) =>
    click(p.locator("dialog").getByRole("button", { name: label, exact: true }).first());
  const audit = async (key) => {
    await p.evaluate(() => document.fonts.ready);
    const bad = await p
      .locator("dialog, .dialog-body, .review-body, .practice-dialog form, .chapter-meters")
      .evaluateAll((els) =>
        els
          .filter((n) => n.scrollWidth > n.clientWidth + 2)
          .map((n) => [n.className, n.scrollWidth, n.clientWidth]),
      );
    assert.deepEqual(bad, [], key);
    await screen(p, name + "-" + p.viewportSize().width + "-" + key);
  };
  await c.setOffline(true);
  await press("±2σ");
  const before = await p.locator(".learning .meters").innerText();
  assert.match(before, /95\.45/);
  await press("知识讲解");
  await press("互动演示");
  assert.equal(await p.locator(".learning .meters").innerText(), before);
  await press("载入株高例题");
  const selected = p.locator(".area-pick [aria-pressed=true]");
  for (const view of ["概率密度 f(x)", "标准化 z", "累积分布 F(x)"]) {
    await press(view);
    assert.match(await selected.innerText(), /右尾[\s\S]*2\.275%/);
    const insight = await p.locator(".learning .insight").first().innerText();
    assert.match(insight, /24.*厘米.*Z ＞ 2.*2\.275%/);
    if (view === "标准化 z") await audit("height");
  }
  await press(/^区间/);
  assert.match(await selected.innerText(), /95\.45/);
  await press(/^左尾/);
  assert.match(await selected.innerText(), /2\.275%/);
  await press("中央 95%");
  assert.match(await selected.innerText(), /95%/);
  assert.match(await p.locator(".learning .insight").first().innerText(), /1.96/);
  await press("右尾 5%");
  assert.match(await selected.innerText(), /5%/);
  assert.match(await p.locator(".learning .insight").first().innerText(), /1.645/);
  await press("例题推演");
  await press("用曲线验证株高例题");
  assert.ok(p.url().endsWith("#/C03-U13/0/height"));
  assert.match(await selected.innerText(), /2\.275%/);
  await press("中央 95%");
  await press("知识讲解");
  await press("互动演示");
  assert.match(await selected.innerText(), /95%/);
  await press("例题推演");
  await press("用曲线验证株高例题");
  assert.match(await selected.innerText(), /2\.275%/);
  await go("C02-U04/3/2");
  await p.locator(".entry input").fill("5");
  await press("例题推演");
  await p.locator(".draft textarea").fill("先把高度相加，再除以株数。");
  await press("查看第一步");
  await press("随堂练习");
  assert.equal(await p.locator(".entry input").inputValue(), "5");
  await press("提交答案");
  await p.locator(".feedback.wrong").waitFor();
  await press("例题推演");
  await p.waitForTimeout(160);
  await p.reload();
  assert.equal(await p.locator(".draft textarea").inputValue(), "先把高度相加，再除以株数。");
  assert.equal(await p.locator(".walk-row").count(), 1);
  await go("C01-U01/0");
  await sidebar();
  await press("我的学习");
  await audit("overview");
  await dialogButton("最近");
  await click(p.locator(".library .list-item").filter({ hasText: "2.4 " }).first());
  await p.locator(".draft textarea").waitFor();
  assert.equal(await p.locator(".walk-row").count(), 1);
  await sidebar();
  await press("我的学习");
  await dialogButton("重做错题");
  await audit("configure");
  await dialogButton(/开始练习.*1 题/);
  const panel = p.locator(".review-body");
  await panel.locator(".question-plot").waitFor();
  assert.equal(await panel.locator(".feedback").count(), 0);
  assert.equal(await panel.locator(".entry input").inputValue(), "");
  await panel.locator(".entry input").fill("6");
  await dialogButton("稍后继续");
  await p.waitForTimeout(250);
  await p.reload();
  await p.locator("h1").waitFor();
  await sidebar();
  await click(p.locator(".side-round"));
  assert.equal(await panel.locator(".entry input").inputValue(), "6");
  await dialogButton("提交答案");
  await panel.locator(".feedback.wrong").waitFor();
  assert.match(await panel.locator(".numeric-hint").innerText(), /距离/);
  await click(panel.locator(".check-concept > summary"));
  assert.match(await panel.locator(".check-concept").innerText(), /总量平分/);
  await click(panel.locator(".check-concept .gd-notation > summary"));
  await panel.locator(".check-concept .gd-notation[open] dd").first().waitFor();
  await click(panel.getByRole("button",{name:"展开下一式",exact:true}));
  assert.equal(await panel.locator(".check-concept .eq-reason").count(),2);
  await panel.locator(".feedback.wrong").waitFor();
  await audit("recap");
  await dialogButton("查看本轮结果");
  await audit("missed");
  await dialogButton("只重做本轮错题");
  assert.equal(await panel.locator(".entry input").inputValue(), "");
  await panel.locator(".entry input").fill("14/2");
  await dialogButton("提交答案");
  await panel.locator(".feedback.right").waitFor();
  assert.equal(await panel.locator(".numeric-hint").count(), 0);
  await dialogButton("查看本轮结果");
  assert.match(await panel.innerText(), /本轮答对 1 \/ 1/);
  await dialogButton("结束练习");
  await sidebar();
  await press("重点复习");
  await dialogButton("蓝字");
  await p.locator(".focus-line select").selectOption({ index: 3 });
  await dialogButton("练习所选范围");
  assert.equal(await panel.locator(".select select").first().inputValue(), "C03");
  assert.equal(await panel.locator(".select select").last().inputValue(), "蓝字");
  await dialogButton(/开始练习/);
  const question = await panel.locator(".quiz h2").innerText();
  assert.ok(["C03-U15", "C03-U16"].some((id) => pack.lessons[id].questions.some((q) => q.prompt === question)));
  await click(panel.locator(".choices button").first());
  await dialogButton("提交答案");
  await dialogButton("下一题");
  await audit("focus");
  await dialogButton("另选范围");
  await dialogButton(/开始练习/);
  assert.equal(await panel.locator(".replace-warning").count(), 1);
  await dialogButton("取消");
  await click(panel.locator(".resume-link"));
  assert.match(await panel.locator(".round-head").innerText(), /第 2 /);
  await dialogButton("稍后继续");
  console.log(name, p.viewportSize().width, "断网续学、草稿、图表、错题重做、回看考点、章节与蓝字练习通过");
}

async function finder({ p, open, press, click, c, name, go }) {
  await open();
  await c.setOffline(true);
  const field = p.getByRole("searchbox");
  const search = async () => {
    await p.keyboard.press("Control+k");
    await field.waitFor();
    assert.ok(await field.evaluate((n) => document.activeElement === n));
  };
  await search();
  await press("公式速查");
  assert.match(await p.locator(".searcher .subtle").innerText(), /423 组公式/);
  await press("查看更多");
  assert.equal(await p.locator(".lookup").count(), 20);
  await field.fill("σ");
  await p.getByLabel("检索章节").selectOption("C03");
  await click(p.getByLabel("仅红蓝重点"));
  assert.ok(await p.locator(".lookup").count());
  assert.equal(
    await p.locator(".lookup").count(),
    await p.locator(".lookup .priority-dot:is(.red,.blue)").count(),
  );
  await click(p.getByLabel("仅红蓝重点"));
  await p.getByLabel("检索章节").selectOption("C02");
  await field.fill("式（2.1）");
  const hit = p.locator(".lookup").first();
  await click(hit.locator("button[aria-expanded]").first());
  await hit.locator(".symbols").waitFor();
  await p.evaluate(() => document.fonts.ready);
  assert.match(await hit.innerText(), /求和/);
  assert.equal(await p.locator(".lookup .katex-error").count(), 0);
  const x = await p
    .locator(".searcher, .searcher .dialog-body,.searcher .matches,.lookup, .search-filters")
    .evaluateAll((els) => els.filter((n) => n.scrollWidth > n.clientWidth + 2).map((n) => n.className));
  assert.deepEqual(x, []);
  await screen(p, name + "-" + p.viewportSize().width + "-lookup");
  await click(hit.getByRole("button", { name: "查看讲解" }));
  await p.locator("#section-1").waitFor();
  assert.ok(p.url().endsWith("#/C02-U04/1/1"));
  await click(p.locator("#section-1 .review-links button").last());
  const current = p.url();
  assert.ok(current.includes("#/C02-U04/3/"));
  const quiz = pack.lessons["C02-U04"].questions[Number(current.split("/").at(-1))];
  assert.equal(await p.locator(".quiz h2").innerText(), quiz.prompt);
  if (quiz.kind === "number") await p.locator(".entry input").fill(String(quiz.answer));
  else await click(p.locator(".choices button").nth(quiz.correct));
  await press("提交答案");
  await p.locator(".feedback.right").waitFor();
  await search();
  await press("找练习");
  assert.match(await p.locator(".searcher .subtle").innerText(), /297 道练习/);
  await field.fill(quiz.prompt);
  await field.press("Enter");
  await p.locator("dialog").waitFor({ state: "detached" });
  assert.equal(p.url(), current);
  assert.equal(await p.locator(".feedback").count(), 0);
  await search();
  await field.fill("标准误");
  await field.press("ArrowDown");
  assert.equal(
    await p
      .locator(".searcher [data-match]")
      .nth(1)
      .evaluate((n) => n.classList.contains("highlighted")),
    true,
  );
  await field.fill("方差分析");
  await field.press("Enter");
  await p.locator("dialog.searcher").waitFor({ state: "detached" });
  if (!(await p.locator(".sidebar").isVisible())) await press("课程目录");
  const active = p.locator(".outline [aria-current=page]");
  await active.waitFor();
  await p.waitForFunction(() => {
    const a = document.querySelector(".outline").getBoundingClientRect(),
      b = document.querySelector(".outline [aria-current=page]").getBoundingClientRect();
    return b.top >= a.top - 2 && b.bottom <= a.bottom + 2;
  });
  if (await p.getByRole("button", { name: "收起目录" }).isVisible()) await press("收起目录");
  await press("单元笔记");
  await p.locator("textarea").fill("别忘了看标准差的单位");
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("dialog textarea").inputValue(), "别忘了看标准差的单位");
  await press("放弃更改");
  await p.locator("dialog").waitFor({ state: "detached" });
  await go("C03-U13/1");
  await p.waitForTimeout(120);
  const second = p.locator("#section-2");
  await click(second.locator(".step-tools .alt"));
  await second.evaluate((n) => n.scrollIntoView({ block: "start" }));
  await p.waitForFunction(() => location.hash === "#/C03-U13/1/2");
  assert.ok((await second.locator(".katex").count()) > 1);
  const before = await p.evaluate(() => history.length);
  await p.locator("#section-3").evaluate((n) => n.scrollIntoView({ block: "start" }));
  await p.waitForFunction(() => location.hash === "#/C03-U13/1/3");
  assert.equal(await p.evaluate(() => history.length), before);
  await p.waitForTimeout(200);
  await p.reload();
  await p.waitForFunction(() => document.querySelector(".scroll")?.scrollTop > 0);
  const anchored = await p.evaluate(
    () =>
      document.querySelector("#section-3").getBoundingClientRect().top -
      document.querySelector(".lesson-tabs").getBoundingClientRect().bottom,
  );
  assert.ok(anchored >= 0 && anchored < 80, String(anchored));
  await press("例题推演");
  await press("知识讲解");
  assert.ok(p.url().endsWith("#/C03-U13/1/3"));
  await press("知识讲解");
  assert.equal(await p.locator(".scroll").evaluate((el) => el.scrollTop), 0);
  console.log(
    name,
    p.viewportSize().width,
    "断网查公式、章节标色筛选、符号、跳转讲解与重练、目录跟随和笔记保护通过",
  );
}
async function publicFile({ p, open, press, go, name }) {
  await open("C03-U13/0");
  assert.equal(await p.locator("meta[name=kstat-public]").count(), 1);
  assert.equal(await p.locator("#ks-course").count(), 0);
  await press("原课件");
  await p.locator(".no-slide").waitFor();
  await press("下一页");
  assert.equal(await p.locator("dialog input[type=file], .scan img, .slide img").count(), 0);
  assert.match(await p.locator(".no-slide").innerText(), /不含课件原图/);
  await press("关闭");
  await press("载入株高例题");
  await go("C02-U04/3/2");
  await p.locator(".entry input").fill("14/2");
  await press("提交答案");
  await p.locator(".feedback.right").waitFor();
  await p.waitForTimeout(200);
  await p.reload();
  await p.locator(".feedback.right").waitFor();
  await press("搜索课程");
  await press("公式速查");
  await p.getByRole("searchbox").fill("式2.1");
  await p.locator(".lookup .katex").first().waitFor();
  console.log(name, "公开单文件全程断网，无原图，翻页索引、答题恢复和公式排版通过");
}
