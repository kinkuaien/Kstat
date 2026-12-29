// Check the small, deployable site independently from personal offline packages.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync as read, readdirSync, lstatSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { readJSON, plan } from "../bin/content.mjs";

const { release, rev, assets, preview, webAddress } = readJSON(".local/assets.json");
const pkg = readJSON("package.json"),
  lock = readJSON("package-lock.json");
const digest = (b) => createHash("sha256").update(b).digest("hex");
const text = (f) => read(f, "utf8");
assert.equal(preview, false);
assert.equal(release, "Kstat v" + pkg.version);
assert.equal(release, plan.release);
assert.equal(lock.version, pkg.version);
assert.equal(lock.packages[""].version, pkg.version);
assert.equal(
  text("CHANGELOG.md")
    .split("\n")
    .find((l) => l.startsWith("## ")),
  "## " + release + " " + plan.date,
);
assert.match(rev, /^[0-9a-f]{12}$/);
const assetsList = Object.keys(assets);
const names = [...assetsList, "robots.txt", "sw.js", "_headers"];
assert.deepEqual(readdirSync("dist").sort(), [...names].sort());
assert.deepEqual(
  assetsList.map((n) => n.replace(/^study-[a-f0-9]{12}\./, "study.")).sort(),
  [
    "index.html",
    "icon.svg",
    "kstat-180.png",
    "kstat-192.png",
    "kstat-512.png",
    "licenses.txt",
    "manifest.webmanifest",
    "study.css",
    "study.js",
  ].sort(),
);
const sw = text("dist/sw.js");
assert.ok(sw.startsWith("const RELEASE=" + JSON.stringify(rev) + ",ASSETS=" + JSON.stringify(assets) + ","));
assert.ok(sw.endsWith(text("bin/worker.js")));
assert.equal(text("dist/_headers"), text("bin/headers"));
assert.equal(text("dist/robots.txt"), "User-agent: *\nDisallow: /\n");
const home = text("dist/index.html");
assert.ok(home.includes(release + " / " + rev));
assert.ok(!home.includes("ks-course") && !home.includes("<script>"));
for (const n of names) {
  const file = "dist/" + n;
  assert.ok(lstatSync(file).isFile(), n);
  const buf = read(file);
  if (assets[n]) assert.equal(digest(buf), assets[n], n);
  if (n.startsWith("study-")) {
    assert.ok(home.includes("./" + n));
    assert.ok(n.includes(digest(buf).slice(0, 12)));
  }
  assert.ok(buf.length < 4_000_000, n + " 超出网站资源预期大小");
  if (n.endsWith(".png") || n === "licenses.txt") continue;
  const raw = buf.toString();
  for (const test of [
    /\/Users\//i,
    /\/private\/tmp/i,
    /\/\.local\//i,
    /\b[\w.-]+@[\w.-]+\.[a-z]{2,}\b/i,
    /-----BEGIN [^-]*KEY-----/,
    /\uFFFD/,
    /UklGR[A-Za-z0-9+/]{8000}/,
    /\/9j\/[A-Za-z0-9+/]{5000}/,
  ]) {
    assert.ok(!test.test(raw), n + " 含不适合公开的内容");
  }
}
console.log(
  release,
  rev,
  "· 版本、更新日志、离线清单、公开文件及资源指纹通过，共",
  names.length,
  "个发布文件。",
);
if (process.argv.includes("--live")) {
  assert.equal(webAddress, "https://kstat-4q2.pages.dev/");
  const request = (url, headers = false) =>
    execFileSync(
      "curl",
      [
        "--silent",
        "--show-error",
        "--fail",
        "--retry",
        "3",
        "--connect-timeout",
        "12",
        "--max-time",
        "70",
        "--proto",
        "=https",
        "--compressed",
        ...(headers ? ["--head"] : []),
        url,
      ],
      { maxBuffer: 5e6 },
    );
  for (const name of names) {
    if (name === "_headers") continue;
    const data = request(new URL(name === "index.html" ? "" : name, webAddress).href);
    assert.equal(digest(data), digest(read("dist/" + name)), name + " 在线内容不同");
  }
  const headers = request(webAddress, true).toString().toLowerCase();
  for (const line of text("bin/headers")
    .split("\n")
    .slice(1)
    .map((x) => x.trim())
    .filter(Boolean)) {
    const k = line.slice(0, line.indexOf(":")).toLowerCase();
    const value = line
      .slice(line.indexOf(":") + 1)
      .trim()
      .toLowerCase();
    assert.ok(
      headers.split(/\r?\n/).some((x) => x.startsWith(k + ":") && x.includes(value)),
      k + " 未设置",
    );
  }
  console.log(webAddress, "11 个线上文件逐字节一致，响应头符合预期。");
}
