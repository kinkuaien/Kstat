import { openDB } from "idb";
import { packInfo, release } from "./course.ts";
import { initial, decode, type Progress } from "./progress.ts";
export * from "./progress.ts";

declare global {
  interface Window {
    webkit?: { messageHandlers?: { kstat?: { postMessage: (data: unknown) => Promise<string> } } };
    __ksStudy?: string;
  }
}
const bridge = window.location.protocol === "file:" ? window.webkit?.messageHandlers?.kstat : undefined;
export const native = !!bridge;
export const portable = !!document.getElementById("ks-course") && !native;
export const publicOffline = !!document.querySelector('meta[name="kstat-public"]');
export const localEdition = native || portable || publicOffline;
const storageKey = "Kstat.learn.v1",
  sourceKey = "slides/" + packInfo.digest;
const dbPromise = native
  ? Promise.resolve(null)
  : openDB("Kstat", 1, {
      upgrade(db) {
        db.createObjectStore("saved");
      },
    }).catch(() => null);
let source = false,
  writeLine = Promise.resolve(),
  expected = 0;
const pageKey = (id: string) => sourceKey + "/" + id;
let backend: "app" | "browser" | "local" | "none" = "none";

export async function readProgress() {
  let content: string | null = null;
  if (bridge) {
    const raw = await bridge.postMessage({ task: "load", payload: "" });
    backend = "app";
    content = raw === "null" ? null : raw;
  } else {
    const db = await dbPromise;
    if (db) {
      content = (await db.get("saved", storageKey)) ?? null;
      backend = "browser";
      if (!portable) source = (await db.get("saved", sourceKey)) === "pages-v1";
    } else {
      content = localStorage.getItem(storageKey);
      backend = "local";
    }
  }
  const p = content ? decode(content) : initial();
  expected = p.updated;
  return p;
}
export function persist(p: Progress) {
  const data = JSON.stringify(p);
  const next = writeLine.then(async () => {
    const check = (s: string | null) => {
      if ((s ? JSON.parse(s).updated : 0) !== expected)
        throw Error("其他窗口已保存进度。可先导出本页记录，刷新后再合并。");
    };
    if (backend === "app") await bridge!.postMessage({ task: "save", payload: data, expected });
    else if (backend === "browser") {
      const db = await dbPromise;
      const tx = db!.transaction("saved", "readwrite");
      check(await tx.store.get(storageKey));
      await tx.store.put(data, storageKey);
      await tx.done;
    } else if (backend === "local") {
      check(localStorage.getItem(storageKey));
      localStorage.setItem(storageKey, data);
    } else throw Error("记录未载入。请导出备份。");
    expected = p.updated;
  });
  writeLine = next.catch(() => {});
  return next;
}
export async function exportProgress(p: Progress) {
  const payload = JSON.stringify(p);
  if (bridge) return bridge.postMessage({ task: "export", payload });
  const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = release + ".json";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}
export const hasSource = () => !publicOffline && (localEdition || !!source);
export async function getImage(id: string) {
  if (!Object.hasOwn(packInfo.pages, id)) throw Error("页码不存在");
  if (native) return "./pages/" + id + ".webp";
  const [from, length] = packInfo.pages[id];
  const data = portable
    ? document.getElementById("ks-course")!.textContent!.slice(from, from + length)
    : source
      ? await (await dbPromise)?.get("saved", pageKey(id))
      : null;
  if (!data || data.length !== length) throw Error("原页缺失，请重新导入本地版本。");
  return "data:image/webp;base64," + data;
}
export async function installSource(file: File) {
  if (!packInfo.size || file.size < packInfo.size || file.size > packInfo.size + 24_000_000)
    throw Error("请选择本版完整的离线 HTML 文件。");
  const last = await file.slice(-256).text(),
    end = last.lastIndexOf("</script>");
  if (end < 0) throw Error("文件结尾不完整");
  const to = file.size - (last.length - end),
    data = file.slice(to - packInfo.size, to);
  const b = new Uint8Array(await data.arrayBuffer());
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== packInfo.digest) throw Error("文件和当前原页版本不匹配，未导入。");
  const db = await dbPromise;
  if (!db) throw Error("此浏览器无法保存原页，可直接在电脑打开离线版。");
  // WebKit can reject Blob records in private data stores. Store one ASCII
  // string per page and commit the index with them, without reading 70 MB at startup.
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    const tx = db.transaction("saved", "readwrite");
    await Promise.all([
      tx.done,
      ...Object.entries(packInfo.pages).map(([id, [offset, n]]) =>
        tx.store.put(decoder.decode(b.subarray(offset, offset + n)), pageKey(id)),
      ),
      tx.store.put("pages-v1", sourceKey),
    ]);
    source = true;
  } catch {
    throw Error("浏览器无法保存这套原页。请检查可用储存空间，或直接在电脑打开离线版。");
  }
}
export async function removeSource() {
  const db = await dbPromise;
  if (db) {
    const tx = db.transaction("saved", "readwrite");
    await Promise.all([
      tx.done,
      ...Object.keys(packInfo.pages).map((id) => tx.store.delete(pageKey(id))),
      tx.store.delete(sourceKey),
    ]);
  }
  source = false;
}
