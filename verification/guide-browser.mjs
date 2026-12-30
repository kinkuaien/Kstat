// Same models and production output as the PWA. The browser profiles are
// disposable. Do not read a learner's local profile or any private course file.
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { existsSync } from "node:fs";
import { chromium, webkit } from "playwright";
import { serve } from "../bin/serve.mjs";
import { getContent, plan, readJSON } from "../bin/content.mjs";
import { guides } from "../labs/guides/index.ts";
import { activities } from "../labs/guides/activities.ts";
const remote = process.env.BASE;
const service = remote ? null : await serve();
const base = remote ?? service.url;
const config = readJSON(".local/assets.json");
const pack = getContent(),
  all = plan.sources.flatMap((c) => c.units.map((u) => u.id));
const portable = path.resolve("outputs", "public", plan.release, plan.release + ".html");
const args = process.argv.slice(2),
  smoke = args.includes("--quick") || !!remote;
const abridged = [
  "C01-U01",
  "C01-U04",
  "C02-U04",
  "C02-U09",
  "C03-U13",
  "C03-U16",
  "C04-U06",
  "C05-U06",
  "C06-U05",
  "C07-U04",
  "C08-U01",
  "C09-U05",
  "C10-U05",
  "C11-U02",
  "C13-U04",
  "C14-U10",
  "SUM-U03",
];
const runs = smoke
  ? [
      ["webkit", 1024, 768],
      ["chromium", 1440, 900],
    ]
  : [
      ["webkit", 1024, 768],
      ["chromium", 390, 844],
      ["chromium", 1440, 900],
    ];
const fileRuns = ["webkit", "chromium"].map((x) => [x, 1194, 834, true]);
if (args.includes("--file")) assert.ok(existsSync(portable), "请先 npm run build:public");
if (!remote && existsSync(portable)) runs.push(...fileRuns);
const trouble = [];
async function run(name, width, height, file = false) {
  const compact = width < 1280,
    engine = name === "webkit" ? webkit : chromium;
  const browser = await engine.launch(name === "webkit" ? {} : { channel: "chrome" });
  try {
    const ctx = await browser.newContext({
      offline: file,
      locale: "zh-CN",
      viewport: { width, height },
      reducedMotion: "reduce",
      isMobile: compact,
      hasTouch: compact,
    });
    const page = await ctx.newPage(),
      pass = name + " " + width + (file ? " HTML" : "");
    page.setDefaultTimeout(18000);
    page.on("pageerror", (e) => trouble.push(pass + " " + e.message.slice(0, 110)));
    page.on("console", (e) => {
      if (e.type() === "error") trouble.push(pass + " " + e.text().slice(0, 110));
    });
    page.on("request", (req) => {
      if (/^https?:/.test(req.url()) && (file || !req.url().startsWith(base)))
        trouble.push(pass + " 非站内请求");
    });
    const open = async (id) => {
      await page.goto((file ? pathToFileURL(portable).href : base) + "#/" + id, { timeout: 50000 });
      await page.locator("h1").waitFor();
      if (!file) {
        assert.equal(
          await page.locator('meta[name="kstat"]').getAttribute("content"),
          config.release + " / " + config.rev,
        );
        await page.waitForFunction(
          () => document.querySelector(".offline-state")?.innerText.includes("可离线学习"),
          null,
          { timeout: 45000 },
        );
      } else {
        assert.equal(await page.locator("#ks-course, .scan img").count(), 0);
        assert.equal(await page.locator("meta[name=kstat-public]").count(), 1);
      }
      await page.evaluate(() => document.fonts.ready);
    };
    const go = async (route, selector) => {
      await page.evaluate((hash) => {
        if (location.hash !== hash) location.hash = hash;
      }, "#/" + route);
      await page.locator(selector).first().waitFor();
    };
    const tap = async (l) => (compact ? l.tap() : l.click());
    const hit = (s) => tap(page.locator(s).first());
    const guide = async (id) => go(id + "/5", '.guided:not(.gd-activity)[data-unit="' + id + '"]');
    const get = async (s) => page.locator(s).first().innerText();
    await open("C01-U01/5");
    if (!file) await ctx.setOffline(true);
    await page.locator(".gd-stalks .dg-handle").waitFor();
    async function drag(selector, dx, dy) {
      const el = page.locator(selector).first();
      await el.scrollIntoViewIfNeeded();
      const r = await el.boundingBox();
      assert.ok(r);
      const x = r.x + r.width / 2,
        y = r.y + r.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y + dy, { steps: 6 });
      await page.mouse.up();
    }
    await drag(".gd-stalks .dg-handle", 0, -35);
    assert.equal(await page.locator(".gd-controls input").inputValue(), "94", "高度拖动");
    await page.locator(".dg-handle").press("ArrowDown");
    assert.equal(await page.locator(".gd-controls input").inputValue(), "93", "高度键盘");
    await hit(".gd-controls .seg button:nth-child(2)");
    await page.locator(".gd-missing").waitFor();
    await hit(".gd-next");
    assert.match(await get(".gd-result"), /误把缺测/);
    await guide("C02-U09");
    await hit(".gd-stepper button:nth-child(4)");
    await page.locator(".gd-controls input").press("ArrowRight");
    await page.locator('[data-step="3"] .gd-result').waitFor();
    const old = await get(".gd-result");
    await hit(".gd-compare");
    await page.locator(".gd-before").waitFor();
    assert.ok((await get(".gd-before")).includes(old.replace("读结果", "").trim()));
    assert.match(await get(".gd-change"), /9.*→.*8/);
    await hit(".gd-compare");
    assert.equal(await get(".gd-result"), old);
    await page.locator(".gd-controls input").press("ArrowLeft");
    await hit(".gd-compare");
    assert.match(await get(".gd-different"), /第 5 步/);
    await hit(".gd-different");
    await page.locator('[data-step="4"] .gd-before').waitFor();
    await hit(".gd-compare");
    await page.locator(".gd-controls input").press("ArrowRight");
    await hit(".gd-review");
    assert.equal(await page.locator(".gd-summary-step").count(), 8);
    await hit(".gd-summary-step:nth-of-type(6) button");
    await page.locator('[data-step="5"] .dg-table').waitFor();
    assert.equal(await page.locator(".dg-table tbody td").count(), 16);
    const cells = page.locator(".dg-choice button");
    assert.equal(await cells.count(), 16);
    await tap(cells.nth(10));
    assert.match(await get(".gd-result"), /再次抽到同一株.*0 平方厘米/);
    await cells.nth(12).press("Enter");
    assert.match(await get(".gd-result"), /第 4 株.*第 1 株.*24.5 平方厘米/);
    assert.match(await get(".gd-math"), /24\.5/);
    await go("C02-U09/5/why", ".gd-proof[open]");
    await hit(".gd-proof .step-tools button:first-child");
    await page.waitForTimeout(250);
    await page.reload({ timeout: 48000 });
    await page.locator(".gd-proof[open] .eq-row:nth-child(2)").waitFor();
    assert.equal(await page.locator(".gd-proof .eq-reason").count(), 2);
    await hit(".gd-proof .step-tools .alt");
    assert.equal(await page.locator(".gd-proof .eq-reason").count(), 8);
    assert.match(await get(".gd-proof"), /交叉项为零/);
    await hit(".gd-proof .gd-back button");
    assert.equal(await page.evaluate(() => document.activeElement?.id), "gd-step-title");
    assert.equal(await page.locator(".gd-controls input").first().inputValue(), "9");
    await hit(".gd-proof .step-tools button:last-of-type");
    assert.equal(await page.locator(".gd-proof .eq-reason").count(), 7);
    await hit(".gd-proof > summary");
    const repeat = page.locator(".gd-controls input").nth(1);
    await repeat.press("End");
    assert.match(await get(".gd-result"), /低估了约 5%/);
    await hit(".gd-stepper button:nth-child(8)");
    await hit(".gd-references button");
    await page.locator("#section-2").waitFor();
    assert.match(page.url(), /#\/C02-U09\/1\/2$/);
    await hit("#section-2 .step-jump");
    await page.locator('[data-step="7"] .gd-result').waitFor();
    assert.match(page.url(), /#\/C02-U09\/5\/step-8$/);
    assert.equal(await page.locator(".gd-controls input").inputValue(), "9");
    await page.reload({ timeout: 48000 });
    await page.locator('[data-step="7"] .gd-result').waitFor();
    assert.equal(await page.locator(".gd-controls input").inputValue(), "9");
    await hit(".gd-end");
    assert.equal(await page.locator(".gd-feedback").count(), 0);
    await hit(".gd-answers button:first-child");
    await page.locator(".gd-feedback.is-false").waitFor();
    await hit(".gd-answers button:nth-child(2)");
    await page.locator(".gd-feedback.is-true").waitFor();
    await hit(".gd-try");
    await hit(".gd-submit");
    await page.locator('[data-state="miss"]').waitFor();
    assert.equal(await get(".gd-activity .gd-proof-link span"), pack.lessons["C02-U09"].guide.proof.title);
    await hit(".gd-demo");
    await page.locator('[data-state="show"]').waitFor();
    assert.equal(await page.locator(".gd-submit").count(), 0);
    await hit(".gd-redo");
    await page.locator(".gd-controls input").press("Home");
    for (let i = 0; i < 2; i++) await page.locator(".gd-controls input").press("ArrowRight");
    await hit(".gd-submit");
    await page.locator('[data-state="success"]').waitFor();
    await hit(".gd-activity .gd-header-actions button:first-child");
    await page.locator(".gd-feedback.is-true").waitFor();
    await hit(".gd-stepper button:nth-child(3)");
    await hit(".gd-notation > summary");
    assert.match(await get(".gd-notation"), /平方和/);
    await hit(".gd-terms > summary");
    await hit(".gd-terms .terms button");
    await page.locator(".paper .section").first().waitFor();
    const eq = "#section-0";
    await hit(eq + " .step-tools button:first-child");
    assert.equal(await page.locator(eq + " .eq-reason").count(), 2);
    await page.waitForTimeout(240);
    await page.reload({ timeout: 48000 });
    await page.locator(eq + " .eq-row:nth-child(2)").waitFor();
    assert.equal(await page.locator(eq + " .eq-reason").count(), 2);
    await guide("C02-U09");
    await page.locator('[data-step="2"] .gd-result').waitFor();
    await hit(".gd-stepper button:nth-child(6)");
    assert.equal(await cells.nth(12).getAttribute("aria-pressed"), "true");
    await hit(".gd-stepper button:nth-child(7)");
    assert.equal(await repeat.inputValue(), "20");
    await hit(".gd-stepper button:nth-child(3)");
    assert.equal(await page.locator(".gd-controls input").inputValue(), "9");
    assert.match(await get(".gd-try"), /已验证/);
    await hit(".gd-end");
    await page.locator(".gd-feedback.is-true").waitFor();
    await hit(".gd-reset");
    await guide("C03-U13");
    await hit(".gd-try");
    await hit(".gd-notation > summary");
    assert.match(await get(".gd-notation"), /标准正态累计概率/);
    await hit(".gd-notation > summary");
    const handle = ".gd-activity .dg-handle";
    await page.locator(handle).waitFor();
    const plot = await page.locator(".gd-activity .dg-grid").boundingBox();
    await drag(handle, -plot.width / 10, 0);
    assert.equal(await page.locator(".gd-controls input").inputValue(), "22");
    assert.match(await get(".gd-result"), /15\.865/);
    await hit(".gd-submit");
    await page.locator('[data-state="success"]').waitFor();
    await guide("C06-U05");
    await hit(".gd-stepper button:nth-child(2)");
    const cutoff = page.locator(".gd-drawing .dg-handle");
    await cutoff.press("End");
    assert.equal(await page.locator(".gd-controls input").inputValue(), "3600");
    await cutoff.press("Home");
    assert.equal(await page.locator(".gd-controls input").inputValue(), "3200");
    await hit(".gd-reset");
    if (!(await page.locator('[aria-label="课程说明"]').isVisible())) await hit('[aria-label="课程目录"]');
    await hit('[aria-label="课程说明"]');
    const self = page.locator("dialog .gd-primer");
    await tap(self.nth(0).locator(":scope > summary"));
    await self.nth(0).locator('input[type="range"]').press("End");
    assert.match(await self.nth(0).innerText(), /＝2 厘米/);
    await tap(self.nth(0).getByRole("button", { name: "乙组更陡" }));
    assert.match(await self.nth(0).innerText(), /＝3 厘米/);
    await tap(self.nth(1).locator(":scope > summary"));
    await self.nth(1).locator('input[type="range"]').press("End");
    assert.match(await self.nth(1).locator("pre").innerText(), /mean\(x\)\s+# 6[.0]*\nsd\(x\)\s+# 5\.291503/);
    await page.keyboard.press("Escape");
    await page.locator("dialog").waitFor({ state: "detached" });
    if (!(await page.locator(".side-library").first().isVisible())) await hit('[aria-label="课程目录"]');
    await tap(page.locator(".side-library").filter({ hasText: "重点复习" }));
    const whyLinks = page.locator("dialog .gd-proof-link");
    await whyLinks.first().waitFor();
    assert.equal(await whyLinks.count(), Object.keys(activities).length);
    await tap(whyLinks.filter({ hasText: pack.lessons["C02-U09"].guide.proof.title }));
    await page.locator(".gd-proof[open] .eq-row:nth-child(7)").waitFor();
    assert.match(page.url(), /#\/C02-U09\/5\/why$/);
    await hit(".gd-proof .step-tools button:first-child");
    await hit(".gd-proof .step-tools button:first-child");
    assert.equal(await page.locator(".gd-proof .eq-reason").count(), 1);
    await hit(".gd-proof > summary");
    if (await page.locator(".dimmer").isVisible()) await hit('[aria-label="收起目录"]');
    console.log(pass, "断网、图内拖动、键盘、对照还原、两章自学、推导定位与验证续学通过");
    if (file) return;
    const ids = smoke ? abridged : all;
    let n = 0,
      judgments = 0,
      interactive = 0,
      words = 0;
    for (const id of ids) {
      await guide(id);
      const g = guides[id],
        values = g.controls.map((c) => c.initial),
        frames = g.frames(values),
        contrast = g.frames(g.compare.values);
      const tables = frames.map(({ figure }, step) => {
        const t = figure.select;
        if (!t) return null;
        interactive++;
        const c = g.controls[t.index];
        return (t.order ?? Array.from({ length: c.max - c.min + 1 }, (_, j) => c.min + j)).map((v) => {
          const row = values.slice();
          row[t.index] = v;
          return { chosen: values[t.index] === v, result: g.frames(row)[step].result };
        });
      });
      const data = {
        tables,
        proof: pack.lessons[id].guide.proof,
        id,
        expected: frames.map((f, i) => [
          f.title,
          f.result,
          f.figure.kind,
          pack.lessons[id].blocks[pack.lessons[id].guide.links[i]].title,
        ]),
        check: g.check,
        swapped: contrast.map((f) => f.result),
        activity: !!activities[id],
      };
      const report = await page.evaluate(async ({ id, expected, check, swapped, activity, tables, proof }) => {
        const issues = [],
          root = document.querySelector(".guided"),
          sel = (s) => root.querySelector(s),
          list = (s) => Array.from(root.querySelectorAll(s));
        const assert = (v, msg) => {
          if (!v) issues.push(id + "." + (Number(root.dataset.step) + 1) + " " + msg);
        };
        const tick = () => new Promise((ok) => requestAnimationFrame(ok));
        const click = async (s) => {
          const el = sel(s);
          if (!el) throw Error(id + " 缺少 " + s);
          el.click();
          await tick();
        };
        function layout() {
          assert(!sel(".katex-error"), "KaTeX");
          assert(!/undefined|NaN|Infinity/.test(root.innerText), "非数");
          assert(!list(".dg svg").some((el) => /NaN|undefined|Infinity/.test(el.outerHTML)), "图形无效");
          for (const el of [
            root.closest(".scroll"),
            root,
            ...list(
              ".gd-proof,.gd-proof .logic,.gd-proof .eq-pair,.gd-inner,.gd-header,.gd-controls,.gd-stepper,.gd-drawing,.gd-result,.gd-answers,.dg,.gd-title,.gd-work,.dg-bar-row,.dg-grid,.gd-why,.gd-answer",
            ),
          ]) {
            if (el.matches(".gd-stepper,.dg-grid")) continue;
            if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 3)
              assert(false, el.className + " 溢出 " + el.scrollWidth + "/" + el.clientWidth);
          }
          for (const el of list(".gd-result > b, .gd-before > b, .gd-proof > summary > span")) {
            assert(el.offsetHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1, "结果标题换行");
          }
          for (const el of list(".dg-level span,.gd-level span,.dg-rule span,.dg-x-axis span")) {
            if (el.clientWidth && el.offsetHeight > parseFloat(getComputedStyle(el).fontSize) * 2)
              assert(false, "刻度换行 " + el.textContent);
          }
        }
        await click(".gd-reset");
        assert(list(".gd-stepper button").length === expected.length + 1, "步数");
        assert(!!sel(".gd-try") === activity, "重点验证入口");
        const k = expected.findIndex(([, txt], i) => swapped[i] !== txt);
        for (const [i, [title, result, kind, ref]] of expected.entries()) {
          if (i) await click(".gd-next");
          assert(root.dataset.step === String(i), "跳步");
          assert(sel("#gd-step-title")?.textContent.includes(title), "标题");
          assert(sel(".gd-references button")?.textContent.includes(ref), "本步讲解");
          assert(sel(".gd-result p")?.textContent === result, "模型结果");
          assert(sel(".dg")?.dataset.figure === kind, "图类型");
          layout();
          assert(!!sel(".gd-proof") === (i + 1 === proof?.step), "追问位置");
          if (i + 1 === proof?.step) {
            await click(".gd-proof > summary");
            assert(sel(".gd-proof summary").textContent.includes(proof.title), "追问标题");
            await click(".gd-proof .step-tools .alt");
            const lines = list(".gd-proof .eq-row");
            assert(lines.length === proof.lines.length, "追问推导步数");
            lines.forEach((el, j) => {
              assert(el.querySelector(".eq-reason")?.textContent === proof.lines[j][1], "追问依据");
              assert(!!el.querySelector(".katex"), "追问排版");
            });
            layout();
            await click(".gd-proof > summary");
          }
          const choices = tables[i];
          if (choices) {
            const button = ".dg-choice button";
            assert(list(button).length === choices.length, "表格行数");
            const changeRow = async (j) => {
              list(button)[j].click();
              await tick();
              assert(list(button)[j].getAttribute("aria-pressed") === "true", "选中状态");
              assert(list(button + '[aria-pressed="true"]').length === 1, "必须只选一个");
              assert(sel(".gd-result p")?.textContent === choices[j].result, "点表结果");
            };
            for (let j = 0; j < choices.length; j++) await changeRow(j);
            await changeRow(choices.findIndex((v) => v.chosen));
            layout();
          }
          if (i === Math.max(k, 0)) {
            await click(".gd-compare");
            assert(sel(".gd-result p")?.textContent === swapped[i], "对照失败");
            assert(!!sel(".gd-change"), "缺少对照条件");
            assert(
              swapped[i] === result
                ? sel(".gd-before p")?.textContent.includes("结论相同")
                : sel(".gd-before p")?.textContent === result,
              "缺少原值",
            );
            layout();
            await click(".gd-compare");
            assert(sel(".gd-result p")?.textContent === result, "还原");
          }
        }
        await click(".gd-next");
        assert(!sel(".gd-feedback"), "提前出现反馈");
        assert(sel(".gd-check h3")?.textContent === check.question, "题意");
        for (let i = 0; i < check.answers.length; i++) {
          await click(".gd-answers button:nth-child(" + (i + 1) + ")");
          assert(sel(".gd-feedback")?.textContent.includes(check.feedback[i]), "错因");
          assert(!!sel(".gd-feedback.is-true") === (i === check.correct), "判分");
          layout();
        }
        await click(".gd-feedback button");
        assert(!sel(".gd-feedback"), "重做仍有答案");
        const links = list(".gd-terms .terms button").length;
        if (links) {
          await click(".gd-terms summary");
          layout();
        }
        return { issues, links };
      }, data);
      n += frames.length;
      words += report.links;
      trouble.push(...report.issues.map((t) => pass + " " + t));
      if (report.issues.length) console.log(pass, report.issues.slice(0, 3));
      const task = activities[id];
      if (task) {
        await go(id + "/5/try", '.gd-activity[data-unit="' + id + '"]');
        const v = [...values];
        v[task.control] = task.example;
        const expected = g.frames(v)[task.step - 1].result;
        const faults = await page.evaluate(
          async ({ target, expected, id, ref }) => {
            const root = document.querySelector(".gd-activity"),
              find = (s) => root.querySelector(s);
            const tick = () => new Promise((ok) => requestAnimationFrame(ok));
            const click = async (s) => {
              find(s).click();
              await tick();
            };
            const errors = [];
            if (!find(".gd-forward button")?.textContent.includes(ref)) errors.push(id + " 未定位原理");
            await click(".gd-restart");
            await click(".gd-submit");
            if (root.dataset.state !== "miss") errors.push(id + " 初值不应达标");
            const input = find(".gd-controls input");
            if (input) {
              Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(
                input,
                String(target),
              );
              input.dispatchEvent(new Event("input", { bubbles: true }));
              await tick();
            } else await click(".gd-controls .seg button:nth-child(" + (target + 1) + ")");
            await click(".gd-submit");
            if (root.dataset.state !== "success" || find(".gd-result p").textContent !== expected)
              errors.push(id + " 未按当前值通过");
            if (
              root.scrollWidth > root.clientWidth + 3 ||
              root.closest(".scroll").scrollWidth > root.closest(".scroll").clientWidth + 3
            )
              errors.push(id + " 验证界面溢出");
            return errors;
          },
          {
            target: task.example,
            expected,
            id,
            ref: pack.lessons[id].blocks[pack.lessons[id].guide.links[task.step - 1]].title,
          },
        );
        trouble.push(...faults.map((t) => pass + " " + t));
        judgments++;
      }
    }
    if (!smoke) {
      assert.equal(interactive, 26);
      assert.equal(words, 495);
      assert.equal(judgments, 64);
      assert.equal(
        n,
        Object.values(pack.lessons).reduce((v, l) => v + l.guide.headings.length, 0),
      );
    }
    console.log(
      pass,
      ids.length,
      "节",
      n,
      "步",
      interactive,
      "张点选表",
      judgments,
      "个重点任务",
      words,
      "处正文红蓝标记，反馈逐项核验",
    );
  } finally {
    await browser.close();
  }
}
try {
  for (const task of runs) {
    if (args.includes("--only-file") && !task[3]) continue;
    if (args.includes("--mobile") && task[1] !== 390) continue;
    await run(...task);
  }
  assert.equal(trouble.length, 0, trouble.slice(0, 15).join("\n"));
} finally {
  service?.stop();
}
