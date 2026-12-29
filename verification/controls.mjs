import { chromium } from "playwright";
import assert from "node:assert/strict";
import { plan } from "../bin/content.mjs";
import { serve } from "../bin/serve.mjs";

const server = await serve(),
  browser = await chromium.launch({ channel: "chrome" });
const c = await browser.newContext({
  viewport: { width: 1194, height: 834 },
  isMobile: true,
  hasTouch: true,
  locale: "zh-CN",
});
const p = await c.newPage(),
  errors = [];
let active = "",
  num = 0;
p.on("pageerror", (e) => errors.push([active, e.message.slice(0, 130)]));
p.on("console", (m) => {
  if (m.type() === "error") errors.push([active, m.text().slice(-180)]);
});
try {
  await p.goto(server.url);
  await p.locator("h1").waitFor();
  for (const u of plan.sources.flatMap((s) => s.units)) {
    active = u.id;
    await p.waitForTimeout(110);
    await p.evaluate((id) => {
      location.hash = "#/" + id + "/0";
    }, active);
    await p.waitForFunction((title) => document.querySelector("h1")?.innerText.includes(title), u.title);
    const result = await p.evaluate(async () => {
      const problems = [];
      let count = 0;
      const tick = () => new Promise((ok) => requestAnimationFrame(ok));
      const find = (q) => Array.from(document.querySelectorAll(".learning " + q));
      const text = () => document.querySelector(".learning")?.innerText ?? "";
      function verify(s) {
        count++;
        if (
          /这页暂时无法显示|NaN|undefined|Infinity/.test(text()) ||
          find(".katex-error").length ||
          find("svg").some((el) => /NaN|undefined|Infinity/.test(el.outerHTML))
        )
          problems.push(s);
        for (const e of find(".chart,.controls,.experiment")) {
          if (e.scrollWidth - e.clientWidth > 4)
            problems.push("溢出 " + s + " " + e.className + " " + e.scrollWidth + "/" + e.clientWidth);
        }
      }
      for (const d of find(".calc")) d.open = true;
      await tick();
      verify("初始");
      for (const r of find("input[type=range]")) {
        if (r.disabled || !r.isConnected) continue;
        const initial = r.value,
          label = r.getAttribute("aria-label");
        for (const v of [r.max, r.min, initial]) {
          if (!r.isConnected) break;
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(r, v);
          r.dispatchEvent(new Event("input", { bubbles: true }));
          await tick();
          verify(label + "=" + v);
        }
      }
      for (const se of find(".controls select")) {
        if (se.disabled || !se.isConnected) continue;
        const initial = se.selectedIndex;
        for (const i of [se.options.length - 1, 0, initial]) {
          if (!se.isConnected) break;
          se.selectedIndex = i;
          se.dispatchEvent(new Event("change", { bubbles: true }));
          await tick();
          verify(se.getAttribute("aria-label") + " 选项 " + i);
        }
      }
      for (const e of find(".seg button,input[type=checkbox]")) {
        if (e.disabled || !e.isConnected) continue;
        const label = e.innerText || e.parentElement?.textContent;
        e.click();
        await tick();
        verify(label);
      }
      for (const b of find(".controls button.secondary,.controls button.primary,.reset")) {
        if (b.disabled || !b.isConnected || b.closest(".run-tools") || b.innerText.includes("连续")) continue;
        b.click();
        await tick();
        verify(b.textContent);
      }
      return { count, problems: [...new Set(problems)] };
    });
    num += result.count;
    if (result.problems.length) errors.push([active, ...result.problems.slice(0, 5)]);
    if (errors.length > 80) break;
  }
  console.log("控件与端点状态", num, "处，发现", errors.length, "项");
  if (errors.length) console.log(JSON.stringify(errors.slice(0, 30)));
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
  server.stop();
}
