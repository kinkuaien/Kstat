import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { readJSON, plan } from "./content.mjs";

const standalone = process.argv.includes("--public");
const release = plan.release,
  version = readJSON("package.json").version;
const build = version
  .split(".")
  .map(Number)
  .reduce((v, n) => v * 100 + n, 0);
if (release !== "Kstat v" + version) throw Error("版本不一致");
const packed = readJSON(".local/assets.json"),
  manifest = readJSON("planning/page-index.json");
if (
  packed.preview ||
  packed.release !== release ||
  !fs.readFileSync(".local/native-index.html", "utf8").includes(release + " / " + packed.rev)
)
  throw Error("先生成完整的本地版网页");
const work = fs.mkdtempSync(path.join(os.tmpdir(), "kstat-swift-"));
const dir = path.join(work, release + ".swiftpm"),
  out = (standalone ? "outputs/public/" : "outputs/") + release;
try {
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync("ipad/KstatApp.swift", dir + "/KstatApp.swift");
  fs.writeFileSync(
    dir + "/Package.swift",
    fs
      .readFileSync("ipad/Package.swift.in", "utf8")
      .replace("__BUILD__", String(build))
      .replace("__VERSION__", version),
  );
  const pages = dir + "/Web/pages/";
  fs.mkdirSync(standalone ? dir + "/Web" : pages, { recursive: true });
  fs.copyFileSync(".local/native-index.html", dir + "/Web/index.html");
  for (const [name, digest] of Object.entries(packed.assets)) {
    if (name === "index.html") continue;
    if (path.basename(name) !== name) throw Error("无效资源名");
    const data = fs.readFileSync("dist/" + name);
    if (createHash("sha256").update(data).digest("hex") !== digest) throw Error(name + " 与网页指纹不符");
    fs.writeFileSync(dir + "/Web/" + name, data);
  }
  if (standalone !== fs.readFileSync(dir + "/Web/index.html", "utf8").includes('name="kstat-public"'))
    throw Error("打包模式错误");
  if (!standalone) {
    const check = createHash("sha256");
    // Use the same verified byte stream as the single-file edition, so a clean
    // checkout can rebuild from one local HTML instead of 739 individual files.
    const source = fs.readFileSync(".local/reader/content.b64");
    if (
      source.length !== manifest.size ||
      createHash("sha256").update(source).digest("hex") !== manifest.digest
    )
      throw Error("本机原页指纹不一致");
    for (const [key, [start, length]] of Object.entries(manifest.pages)) {
      if (!/^(?:C\d\d|SUM)-P\d{3}$/.test(key)) throw Error("无效的页码");
      const data = Buffer.from(source.toString("ascii", start, start + length), "base64");
      if (data.toString("ascii", 0, 4) !== "RIFF" || data.toString("ascii", 8, 12) !== "WEBP")
        throw Error("原页格式错误 " + key);
      check.update(data.toString("base64"));
      fs.writeFileSync(pages + key + ".webp", data);
    }
    if (
      check.digest("hex") !== manifest.digest ||
      fs.readdirSync(pages).length !== Object.keys(manifest.pages).length
    )
      throw Error("原页数据与网页索引不符");
  }
  const icon = dir + "/Assets.xcassets/AppIcon.appiconset",
    info = { author: "xcode", version: 1 };
  fs.mkdirSync(icon, { recursive: true });
  fs.writeFileSync(dir + "/Assets.xcassets/Contents.json", JSON.stringify({ info }));
  fs.writeFileSync(
    icon + "/Contents.json",
    JSON.stringify({
      info,
      images: [{ filename: "Kstat.png", idiom: "universal", platform: "ios", size: "1024x1024" }],
    }),
  );
  await sharp("app/icon.svg")
    .resize(1024)
    .removeAlpha()
    .png()
    .toFile(icon + "/Kstat.png");
  fs.mkdirSync(out, { recursive: true });
  const zip = out + "/" + release + ".swiftpm.zip";
  execFileSync("zip", ["-q", "-X", "-r", "package.zip", release + ".swiftpm"], { cwd: work });
  fs.copyFileSync(path.join(work, "package.zip"), zip);
  console.log(zip, "· Build", build, "· 资源指纹正确");
} finally {
  fs.rmSync(work, { force: true, recursive: true });
}
