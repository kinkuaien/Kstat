// Serve two real public builds at one origin so service-worker and IndexedDB
// upgrades run together. No user browsing profile or production origin is used.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { webkit, chromium } from "playwright";
import { serve } from "../bin/serve.mjs";
import { readJSON } from "../bin/content.mjs";

assert.ok(process.argv[2], "请传入上一版本公开构建的 dist 目录");
const previous = resolve(process.argv[2]);
const next = readJSON(".local/assets.json");
for (const engine of [webkit, chromium]) {
  const browser = await engine.launch(engine === chromium ? { channel: "chrome" } : {});
  let server;
  try {
    server = await serve(0, previous);
    const origin = server.url,
      port = Number(new URL(origin).port);
    const context = await browser.newContext({ locale: "zh-CN", viewport: { width: 1194, height: 834 } });
    const page = await context.newPage();
    const issues = [];
    page.on("pageerror", (e) => issues.push(e.message));
    page.setDefaultTimeout(45000);
    const click = (label) => page.getByRole("button", { name: label, exact: true }).first().click();
    const ready = () =>
      page.waitForFunction(() => document.querySelector(".offline-state")?.innerText.includes("可离线学习"));
    const version = () => page.locator("meta[name=kstat]").getAttribute("content");
    await page.goto(origin + "#/C02-U04/3/2");
    await ready();
    const before = await version();
    assert.ok(before.startsWith("Kstat v") && before !== next.release + " / " + next.rev);
    await click("收藏本节");
    await click("单元笔记");
    const note = "先按频数加权，再除以总数。";
    await page.locator("dialog textarea").fill(note);
    await click("保存笔记");
    await page.locator(".entry input").fill("6");
    await click("提交答案");
    await page.locator(".feedback.wrong").waitFor();

    server.stop();
    server = await serve(port);
    assert.equal(server.url, origin);
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      await reg.update();
    });
    await page.locator("button.update").waitFor();
    await context.setOffline(true);
    await page.locator("button.update").click();
    await page.waitForFunction(
      (rev) => document.querySelector("meta[name=kstat]")?.content.endsWith(rev),
      next.rev,
    );
    await ready();
    assert.equal(await version(), next.release + " / " + next.rev);
    assert.ok(page.url().endsWith("#/C02-U04/3/2"));
    await page.locator(".feedback.wrong").waitFor();
    assert.equal(await page.getByRole("button", { name: "收藏本节" }).getAttribute("aria-pressed"), "true");
    await click("单元笔记");
    assert.equal(await page.locator("dialog textarea").inputValue(), note);
    await click("取消");
    await click("我的学习");
    await click("重做错题");
    await click(/开始练习.*1 题/);
    assert.equal(await page.locator("dialog .entry input").inputValue(), "");
    await page.locator("dialog .entry input").fill("7");
    await click("提交答案");
    await page.locator("dialog .feedback.right").waitFor();
    await click("查看本轮结果");
    await click("结束练习");
    await page.waitForTimeout(250);
    await page.reload();
    await ready();
    await page.locator(".feedback.right").waitFor();
    const caches = await page.evaluate(async () =>
      (await window.caches.keys()).filter((v) => v.startsWith("kstat@")),
    );
    assert.equal(caches.length, 1);
    assert.deepEqual(issues, []);
    console.log(
      engine.name(),
      before,
      "升级到",
      await version(),
      "，保留笔记、收藏、错题、原位置，断网订正和缓存切换通过。",
    );
  } finally {
    server?.stop();
    await browser.close();
  }
}
