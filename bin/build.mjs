import { build } from "esbuild";
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { getContent, readJSON, plan } from "./content.mjs";

const preview = process.argv.includes("--preview");
const privateMode = process.argv.includes("--private");
const standalone = process.argv.includes("--public");
if ((standalone && (privateMode || preview)) || (preview && privateMode)) throw Error("不能打包预览版");
const webAddress = "https://kstat-4q2.pages.dev/";
const release = plan.release;
const root = preview ? ".local/preview" : "dist",
  output = (standalone ? "outputs/public/" : "outputs/") + release;
const atlas = getContent(preview);
const manifest = readJSON("planning/page-index.json");
const read = (p) => fs.readFileSync(p, "utf8");
const hash = (v) => createHash("sha256").update(v).digest("hex");
const inputs = ["app", "labs", "labs/guides"].flatMap((d) =>
  fs
    .readdirSync(d)
    .sort()
    .filter((n) => /^[\w-]+\.(tsx?|css|svg)$/.test(n))
    .map((n) => d + "/" + n),
);
inputs.push(
  "bin/build.mjs",
  "bin/worker.js",
  "bin/headers",
  "bin/generators.cjs",
  "prototype/src/stats.ts",
  "planning/course-map.json",
  "planning/examples.json",
  "planning/review.json",
  "course/emphasis.json",
  "course/question-blocks.json",
  "course/number-hints.json",
  "course/teaching-grid.json",
  "package-lock.json",
);
const rev = hash(
  JSON.stringify(atlas) + JSON.stringify(manifest) + inputs.map((p) => hash(read(p))).join(""),
).slice(0, 12);
const define = {
  __ATLAS__: JSON.stringify(atlas),
  __PAGES__: JSON.stringify(manifest),
  __WEB__: JSON.stringify(webAddress),
  __REVISION__: JSON.stringify(rev),
  "process.env.NODE_ENV": '"production"',
};
const bundle = await build({
  entryPoints: ["app/main.tsx"],
  platform: "browser",
  target: ["safari16", "chrome110"],
  bundle: true,
  format: "iife",
  minify: true,
  write: false,
  metafile: true,
  define,
  charset: "utf8",
  legalComments: "none",
  supported: { "inline-script": true },
  alias: { "@stdlib/assert-has-generator-support": "./bin/generators.cjs" },
  loader: { ".txt": "text", ".svg": "dataurl" },
});
const js = bundle.outputFiles[0].text;
if (/<\/script\b/i.test(js)) throw Error("打包脚本含有未转义的 script 结束标签");
const katex = read("node_modules/katex/dist/katex.min.css").replace(
  /src:url\((fonts\/[^)]*\.woff2)\)[^}]*/g,
  (_, font) =>
    "src:url(data:font/woff2;base64," +
    fs.readFileSync("node_modules/katex/dist/" + font).toString("base64") +
    ") format('woff2')",
);
if (katex.includes("url(fonts")) throw Error("外部字体未封入");
const css =
  katex + "\n" + read("app/style.css") + "\n" + read("labs/style.css") + "\n" + read("labs/guides.css");
const assets = {};
fs.rmSync(root, { recursive: true, force: true });
fs.mkdirSync(root, { recursive: true });
const add = (file, data) => {
  fs.writeFileSync(root + "/" + file, data);
  assets[file] = hash(data);
};
const icon = read("app/icon.svg");
for (const size of [180, 192, 512]) {
  add("kstat-" + size + ".png", await sharp(Buffer.from(icon)).resize(size).removeAlpha().png().toBuffer());
}
add("icon.svg", icon);
const manifestWeb = {
  name: "Kstat 生物统计学",
  short_name: "Kstat",
  id: "./",
  description: "可离线自学的生物统计学互动教材",
  lang: "zh-Hans",
  start_url: "./",
  scope: "./",
  display: "standalone",
  theme_color: "#086c5b",
  background_color: "#ffffff",
  icons: [192, 512].flatMap((n) =>
    ["any", "maskable"].map((purpose) => ({
      src: "kstat-" + n + ".png",
      sizes: n + "x" + n,
      type: "image/png",
      purpose,
    })),
  ),
};
add("manifest.webmanifest", JSON.stringify(manifestWeb));
const scriptName = "study-" + hash(js).slice(0, 12) + ".js",
  cssName = "study-" + hash(css).slice(0, 12) + ".css";
add(scriptName, js);
add(cssName, css);

const deps = new Map(),
  lics = new Map();
for (const file of [...Object.keys(bundle.metafile.inputs), "node_modules/katex/dist/katex.min.css"]) {
  if (!file.includes("node_modules/")) continue;
  for (let dir = path.dirname(file); dir.includes("node_modules"); dir = path.dirname(dir)) {
    const pkg = dir + "/package.json";
    if (!fs.existsSync(pkg)) continue;
    const mod = readJSON(pkg);
    if (!mod.name || !mod.version) continue;
    const key = mod.name + " " + mod.version;
    if (deps.has(key)) break;
    deps.set(key, mod.license);
    const ls = fs.readdirSync(dir).filter((x) => /^(licen[sc]e|notice|copyright)(\..+)?$/i.test(x));
    const text = ls
      .sort()
      .map((x) => read(dir + "/" + x).trim())
      .join("\n");
    if (!text) throw Error("缺少许可信息 " + key);
    lics.set(text, [...(lics.get(text) || []), key]);
    break;
  }
}
const credits = [
  "Kstat · Open source notices",
  ...Array.from(lics, ([text, pkgs]) => pkgs.sort().join(", ") + "\n\n" + text),
].join("\n\n----------------------------\n\n");
add("licenses.txt", credits);
const top = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="theme-color" content="#ffffff"><meta name="application-name" content="Kstat"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Kstat"><meta name="description" content="生物统计学数字教材。通过图形、计算和随堂练习理解统计原理。"><meta name="kstat" content="${release} / ${rev}"><title>Kstat · 生物统计学</title>`;
const body =
  '</head><body><div id="app"><p style="margin:12vh auto;text-align:center;font:18px system-ui">正在打开生物统计学…</p></div><noscript>请允许本页运行 JavaScript 以使用离线互动教材。</noscript>';
const links = `<link rel="icon" href="./icon.svg"><link rel="apple-touch-icon" href="./kstat-180.png"><link rel="manifest" href="./manifest.webmanifest"><link rel="stylesheet" href="./${cssName}">`;
const load = `<script src="./${scriptName}"></script>`;
const end = "</body></html>";
add("index.html", top + links + body + load + end);
const prefix = `const RELEASE=${JSON.stringify(rev)},ASSETS=${JSON.stringify(assets)},STORE='kstat@'+self.registration.scope+'#${hash(JSON.stringify(assets)).slice(0, 18)}';\n`;
fs.writeFileSync(root + "/sw.js", prefix + read("bin/worker.js"));
fs.writeFileSync(root + "/robots.txt", "User-agent: *\nDisallow: /\n");
fs.copyFileSync("bin/headers", root + "/_headers");
if (privateMode || standalone) {
  fs.mkdirSync(".local", { recursive: true });
  const sourcePath = ".local/reader/content.b64";
  if (privateMode && (!fs.existsSync(sourcePath) || hash(fs.readFileSync(sourcePath)) !== manifest.digest))
    throw Error("请先从课件生成匹配的本地原页");
  fs.mkdirSync(output, { recursive: true });
  const versionPath = output + "/" + release + ".html";
  const csp =
    "default-src 'none'; base-uri 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; form-action 'none'";
  const restrictions = `<meta http-equiv="Content-Security-Policy" content="${csp}">`;
  const header = standalone ? top + '<meta name="kstat-public" content="offline">' : top;
  const html =
    header +
    restrictions +
    `<link rel="icon" href="data:image/svg+xml;base64,${Buffer.from(icon).toString("base64")}"><style>${css}</style>` +
    body +
    `<template id="ks-licenses">${credits.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</template><script>document.addEventListener('DOMContentLoaded',function(){${js}\n});</script>`;
  if (standalone) {
    fs.writeFileSync(versionPath, html + end);
  } else {
    fs.writeFileSync(versionPath, html + '<script type="application/octet-stream" id="ks-course">');
    fs.appendFileSync(versionPath, fs.readFileSync(sourcePath));
    fs.appendFileSync(versionPath, "</script>" + end);
  }
  const nativeCSP = csp
    .replace("img-src", "img-src 'self' file:")
    .replace("style-src", "style-src 'self' file:")
    .replace("script-src 'unsafe-inline'", "script-src 'self' file:");
  const notices = `<template id="ks-licenses">${credits.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</template>`;
  fs.writeFileSync(
    ".local/native-index.html",
    header +
      `<meta http-equiv="Content-Security-Policy" content="${nativeCSP}"><link rel="stylesheet" href="./${cssName}">` +
      body +
      notices +
      load +
      end,
  );
}
fs.mkdirSync(".local", { recursive: true });
fs.writeFileSync(".local/assets.json", JSON.stringify({ release, rev, webAddress, assets, preview }, null, 2));
console.log(
  release,
  rev,
  root,
  "·",
  Object.keys(atlas.lessons).length,
  "单元 ·",
  deps.size,
  "开源依赖 ·",
  Math.ceil(Buffer.byteLength(js) / 1024),
  "KiB",
  privateMode ? "已生成离线版及 iPad 资源" : "",
);
