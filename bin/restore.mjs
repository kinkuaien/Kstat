// Recover only the known WebP payload. Never execute or evaluate the input HTML.
import { createHash } from "node:crypto";
import fs from "node:fs";
import { readJSON } from "./content.mjs";

const file = process.argv[2];
if (!file) throw Error("请在命令后指定本版离线 HTML 文件路径。");
const { size, digest } = readJSON("planning/page-index.json");
const length = fs.statSync(file).size;
if (length < size || length > size + 24_000_000) throw Error("文件大小与离线课程不符");
const input = fs.readFileSync(file);
const stop = input.lastIndexOf("</script>");
const tag = '<script type="application/octet-stream" id="ks-course">';
const start = stop - size;
if (start < tag.length || input.toString("utf8", start - tag.length, start) !== tag)
  throw Error("找不到内置课件原页");
const data = input.subarray(start, stop);
const hash = (b) => createHash("sha256").update(b).digest("hex");
if (hash(data) !== digest) throw Error("原页指纹与本版索引不一致");
const directory = ".local/reader",
  dest = directory + "/content.b64";
fs.mkdirSync(directory, { recursive: true });
if (fs.existsSync(dest)) {
  if (hash(fs.readFileSync(dest)) !== digest) throw Error("当前目录已有其他课件，请先保留副本再切换。");
  console.log("已存在相同的课件原页，未重复写入。");
} else {
  fs.writeFileSync(dest, data, { flag: "wx", mode: 0o600 });
  console.log("已离线恢复内置原页，可重新构建 HTML 与 iPad 工程。");
}
