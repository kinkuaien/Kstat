import { openDB } from "idb";
import { grade, validAnswer } from "./grading.ts";
import {
  address,
  getUnit,
  keyFor,
  lessonFor,
  locationFor,
  mapUnit,
  packInfo,
  release,
  units,
  type Target,
} from "./course.ts";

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

export type Answer = { tries: number; correct: boolean; wasWrong: boolean; last: string; when: number };
export type Progress = {
  schema: 1;
  app: "Kstat";
  updated: number;
  position: string;
  visited: string[];
  done: string[];
  saved: string[];
  responses: Record<string, Answer>;
  notes: Record<string, string>;
  size: number;
  seen: Record<string, number>;
};
export function initial(): Progress {
  return {
    schema: 1,
    app: "Kstat",
    updated: 0,
    position: "#/" + units[0].id + "/0",
    visited: [],
    done: [],
    saved: [],
    responses: {},
    notes: {},
    size: 1,
    seen: {},
  };
}
const ids = (val: unknown) => Array.isArray(val) && val.every((x) => typeof x === "string" && mapUnit.has(x));
const stamp = (n: unknown) => Number.isSafeInteger(n) && Number(n) >= 0;
const validSet = new Set(units.flatMap((u) => lessonFor(u.id).questions.map((_, i) => keyFor(u.id, i))));
export function decode(text: string): Progress {
  if (text.length > 2_000_000) throw Error("文件过大");
  const p = JSON.parse(text);
  if (
    !p ||
    p.app !== "Kstat" ||
    p.schema !== 1 ||
    !stamp(p.updated) ||
    typeof p.position !== "string" ||
    !locationFor(p.position) ||
    !ids(p.visited) ||
    !ids(p.done) ||
    !ids(p.saved) ||
    ![1, 1.1, 1.2].includes(p.size) ||
    [p.responses, p.notes, p.seen].some((v) => !v || typeof v !== "object" || Array.isArray(v))
  )
    throw Error("这不是可识别的 Kstat 学习记录。");
  const safe = initial();
  for (const [k, a] of Object.entries(p.responses) as [string, Answer][]) {
    if (
      !validSet.has(k) ||
      !a ||
      !stamp(a.tries) ||
      !stamp(a.when) ||
      a.tries < 1 ||
      typeof a.correct !== "boolean" ||
      typeof a.wasWrong !== "boolean" ||
      typeof a.last !== "string" ||
      a.last.length > 160
    )
      throw Error("题目记录有误");
    const [unit, no] = k.split("/q"),
      question = lessonFor(unit).questions[Number(no)];
    if (!validAnswer(question, a.last) || grade(question, a.last) !== a.correct || (!a.correct && !a.wasWrong))
      throw Error("题目记录和作答不符");
    safe.responses[k] = {
      tries: a.tries,
      correct: a.correct,
      when: a.when,
      wasWrong: a.wasWrong,
      last: a.last,
    };
  }
  for (const [k, t] of Object.entries(p.notes)) {
    if (!mapUnit.has(k) || typeof t !== "string" || t.length > 2000) throw Error("笔记格式不正确");
    safe.notes[k] = t;
  }
  for (const [k, n] of Object.entries(p.seen)) {
    if (!mapUnit.has(k) || !stamp(n)) throw Error("学习位置有误");
    safe.seen[k] = Number(n);
  }
  return {
    ...safe,
    updated: p.updated,
    size: p.size,
    position: address(locationFor(p.position)!),
    visited: [...new Set<string>(p.visited)],
    saved: [...new Set<string>(p.saved)],
    done: [...new Set<string>(p.done)],
  };
}
export function merge(a: Progress, b: Progress): Progress {
  const union = (x: string[], y: string[]) => [...new Set([...x, ...y])];
  const responses = { ...a.responses },
    notes = { ...a.notes },
    seen = { ...a.seen };
  for (const [id, item] of Object.entries(b.responses)) {
    const old = responses[id];
    if (!old) {
      responses[id] = item;
      continue;
    }
    const keep = old.when >= item.when ? old : item;
    responses[id] = {
      ...keep,
      tries: Math.max(item.tries, old.tries),
      wasWrong: old.wasWrong || item.wasWrong,
    };
  }
  for (const [id, text] of Object.entries(b.notes)) {
    if (!notes[id]) notes[id] = text;
    else if (!notes[id].includes(text)) {
      const next = notes[id] + "\n\n" + text;
      if (next.length > 2000)
        throw Error(getUnit(id).title + " 的合并笔记超过 2,000 字，已保留原记录。请先精简笔记。");
      notes[id] = next;
    }
  }
  for (const [id, n] of Object.entries(b.seen)) seen[id] = Math.max(n, seen[id] ?? 0);
  return {
    ...a,
    visited: union(a.visited, b.visited),
    done: union(a.done, b.done),
    saved: union(a.saved, b.saved),
    responses,
    notes,
    seen,
  };
}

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
export const countCompleted = (p: Progress, id: string) =>
  lessonFor(id).questions.filter((_, i) => p.responses[keyFor(id, i)]?.correct).length;
export const answeredAll = (p: Progress, id: string) =>
  countCompleted(p, id) === lessonFor(id).questions.length;
export const recentPosition = (p: Progress): Target => locationFor(p.position) ?? { id: units[0].id };
