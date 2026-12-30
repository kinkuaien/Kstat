import { chromium } from "playwright";
import { serve } from "../bin/serve.mjs";
import { plan } from "../bin/content.mjs";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const all = process.argv.includes("--all");
const within = process.argv.slice(2).filter((k) => k.includes("-U"));
const server = await serve(),
  browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({
  locale: "zh-CN",
  viewport: { width: 1194, height: 834 },
  reducedMotion: "reduce",
});
const req = createRequire(import.meta.url);
await ctx.addInitScript({ path: req.resolve("axe-core/axe.min.js") });
const page = await ctx.newPage(),
  problems = new Map();
let checked = 0;
async function audit(key) {
  await page.evaluate(() => document.fonts.ready);
  const issues = await page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      resultTypes: ["violations"],
    });
    return result.violations.map((v) => ({
      rule: v.id,
      impact: v.impact,
      n: v.nodes.length,
      node: v.nodes[0].target[0],
      why: v.nodes[0].failureSummary?.slice(0, 280),
    }));
  });
  checked++;
  for (const item of issues) {
    const id = item.rule + " " + item.node;
    if (!problems.has(id)) problems.set(id, { item, keys: [key] });
    else problems.get(id).keys.push(key);
  }
}
try {
  await page.goto(server.url);
  await page.locator("h1").waitFor();
  const cases = within.length
    ? within
    : all
      ? plan.sources.flatMap((ch) => ch.units.map((u) => u.id))
      : [
          "C01-U01",
          "C01-U06",
          "C02-U09",
          "C03-U09",
          "C03-U13",
          "C03-U16",
          "C04-U04",
          "C05-U06",
          "C05-U10",
          "C06-U07",
          "C07-U05",
          "C08-U04",
          "C09-U05",
          "C09-U12",
          "C10-U06",
          "C11-U05",
          "C13-U04",
          "C14-U08",
          "C14-U10",
          "SUM-U01",
        ];
  for (let key of [
    ...cases,
    ...(all && !within.length ? cases.map((id) => id + "/5") : []),
    ...(all && !within.length
      ? Object.keys((await import("../labs/guides/activities.ts")).activities).map((id) => id + "/5/try")
      : []),
    ...(all && !within.length
      ? Object.keys((await import("../labs/guides/activities.ts")).activities).map((id) => id + "/5/why")
      : []),
    ...(within.length
      ? []
      : [
          ...(all ? [] : ["C02-U09/5/why", "C11-U02/5/why"]),
          "C02-U09/5/step-6",
          "C05-U06/5/step-1",
          "C09-U03/5/step-3",
          "C13-U04/5/step-4",
          "C14-U11/5/step-5",
          "C02-U05/1",
          "C02-U05/2",
          "C02-U05/4",
          "C02-U04/3/2",
          "C03-U16/3",
          "C03-U13/1",
        ]),
  ]) {
    const dest = "#/" + key + (key.includes("/") ? "" : "/0");
    await page.evaluate((s) => {
      location.hash = s;
    }, dest);
    await page.waitForTimeout(160);
    await page.locator(".learning").waitFor();
    if (key.endsWith("/why")) {
      await page.locator(".gd-proof[open] .step-tools .alt").click();
      await page.locator(".gd-proof .eq-row:nth-child(3)").waitFor();
      const glossary = page.locator(".gd-proof .gd-notation > summary");
      if (await glossary.count()) await glossary.click();
    }
    await audit(key);
  }
  if (!within.length) {
    for (const item of ["重点复习", "搜索课程", "我的学习", "单元笔记", "学习设置", "原课件", "课程说明"]) {
      await page
        .getByRole("button", { name: item === "原课件" ? /^原课件 / : item, exact: true })
        .first()
        .click();
      await page.locator("dialog[open]").waitFor();
      await audit(item);
      if (item === "课程说明") {
        for (const [i, name] of ["同一起点比较", "向量与标准差"].entries()) {
          await page.locator("dialog .gd-primer > summary").nth(i).click();
          await audit(name);
        }
      }
      await page.keyboard.press("Escape");
      await page.locator("dialog").waitFor({ state: "detached" });
    }
    await page.keyboard.press("Control+k");
    await page.getByRole("searchbox").waitFor();
    assert.ok(await page.getByRole("searchbox").evaluate((el) => document.activeElement === el));
    const openInside = async (name) =>
      page.locator("dialog").getByRole("button", { name, exact: true }).first().click();
    await openInside("公式速查");
    await page.getByRole("searchbox").fill("式 2.1");
    await page.locator(".lookup button[aria-expanded]").first().click();
    await audit("公式检索与符号解释");
    await openInside("找练习");
    await page.getByRole("searchbox").fill("中位数");
    await audit("练习检索");
    await page.keyboard.press("Escape");
    await page.evaluate(() => {
      location.hash = "#/C02-U04/3/2";
    });
    await page.locator(".entry input").fill("6");
    await page.locator(".quiz [type=submit]").click();
    await page.locator(".check-concept > summary").click();
    await page.locator(".numeric-hint").waitFor();
    await audit("错答提示与考点");
    await page.getByRole("button", { name: "我的学习", exact: true }).first().click();
    await openInside("错题");
    await audit("错题过滤");
    await openInside("总览");
    await openInside("重做错题");
    await audit("专项练习设置");
    await openInside(/开始练习/);
    await audit("专项练习题目");
    await page.locator("dialog .entry input").fill("5");
    await openInside("提交答案");
    await page.locator("dialog .check-concept > summary").click();
    await audit("专项练习反馈");
    await openInside("查看本轮结果");
    await audit("专项练习结果");
    await openInside("结束练习");
    await page.setViewportSize({ width: 820, height: 1100 });
    const toggle = page.getByRole("button", { name: "课程目录", exact: true });
    await toggle.click();
    await page.locator(".sidebar").waitFor();
    await audit("小屏目录");
    await page.keyboard.press("Escape");
    await page.locator(".sidebar").waitFor({ state: "hidden" });
  }
  for (const { item, keys } of problems.values())
    console.log(keys.slice(0, 8).join("/"), keys.length, JSON.stringify(item));
  console.log("axe-core 无障碍规则检查", checked, "个界面，发现", problems.size, "类问题。");
  assert.equal(problems.size, 0);
} finally {
  await browser.close();
  server.stop();
}
