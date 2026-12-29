import plan from "../planning/course-map.json";
import corrections from "../planning/review.json";
import cases from "../planning/examples.json";
import marks from "../course/emphasis.json";

export const release = plan.release;
export type Page = (typeof plan.sources)[number]["pages"][number];
export type Chapter = (typeof plan.sources)[number];
export type Unit = Chapter["units"][number] & { bookSection?: string };
export type Block = { title: string; pages: number[]; body: string; formula?: string[]; symbols?: string };
export type Worked = { question: string; steps: string[]; answer: string };
export type Choice = { kind: "choice"; prompt: string; options: string[]; correct: number; feedback: string[] };
export type Numeric = {
  kind: "number";
  prompt: string;
  answer: number;
  tolerance: number;
  unit: string;
  explanation: string;
};
export type Question = (Choice | Numeric) & { figure?: import("../labs/questions.tsx").Figure };
export type Lesson = {
  goal: string;
  intro: string;
  blocks: Block[];
  worked: Worked;
  trap: string;
  questions: Question[];
  takeaway: string;
};
export type RCard = {
  title: string;
  input: string;
  code: string;
  output: string;
  read: string;
  lines?: string[];
};
export type Example = (typeof cases)[number] & Worked;
export type Note = (typeof corrections)[number];
type Atlas = { lessons: Record<string, Lesson>; worked: Record<string, Worked>; r: Record<string, RCard> };
declare const __ATLAS__: Atlas;
declare const __PAGES__: { pages: Record<string, [number, number]>; size: number; digest: string };
declare const __WEB__: string;
declare const __REVISION__: string;
export const revision = __REVISION__;
export const webAddress = __WEB__;
export const packInfo = __PAGES__;
const atlas = __ATLAS__;
export const chapters = plan.sources;
export const reading = plan.references;
export const pages = new Map<string, Page>(chapters.flatMap((c) => c.pages.map((p) => [p.id, p] as const)));
export const examples: Example[] = cases.map((e) => ({ ...e, ...atlas.worked[e.number] }));
export const units = chapters.flatMap((c) => c.units);
export const totalQuestions = Object.values(atlas.lessons).reduce((s, l) => s + l.questions.length, 0);
export const chapterOf = (id: string) => chapters.find((c) => c.id === id.split("-")[0])!;
export const mapUnit = new Map<string, Unit>(units.map((u) => [u.id, u]));
export const getUnit = (id: string): Unit => mapUnit.get(id) ?? units[0];
export const lessonFor = (id: string) => atlas.lessons[id];
export const indexOf = (id: string) => Number(id.split("-U")[1]);
export const ordinal = (c: Chapter) => (c.chapter ? String(c.chapter).padStart(2, "0") : "总");
export const numOf = (id: string) => {
  const c = chapterOf(id);
  return (c.chapter ?? "综合") + "." + indexOf(id);
};
export const labelOf = (id: string) => numOf(id) + " " + getUnit(id).title;
export const keyFor = (id: string, n: number) => id + "/q" + n;
export const pagesOf = (u: Unit) => chapterOf(u.id).pages.slice(u.start - 1, u.end);
export const pageId = (id: string, n: number) => id.split("-")[0] + "-P" + String(n).padStart(3, "0");
export const rFor = (u: Unit) =>
  pagesOf(u)
    .filter((p) => atlas.r[p.id])
    .map((p) => ({ ...atlas.r[p.id], page: p }));
export const notesFor = (u: Unit) =>
  corrections.filter((k) => k.pages.some((id) => pages.get(id)?.unitId === u.id));
export const examplesFor = (u: Unit) =>
  examples.filter((e) => e.source === u.id.split("-")[0] && e.start <= u.end && e.end >= u.start);
export const sourceRange = (a: number, b: number) => String(a) + (b === a ? "" : "–" + b);
export const pageRange = (ns: number[]) => {
  const a = [...new Set(ns)].sort((a, b) => a - b);
  let parts: string[] = [];
  for (let i = 0; i < a.length; i++) {
    let j = i;
    while (a[j + 1] === a[j] + 1) j++;
    parts.push(sourceRange(a[i], a[j]));
    i = j;
  }
  return parts.join("、");
};
export const lessonTabs = ["互动演示", "知识讲解", "例题推演", "随堂练习", "R 代码"] as const;
export type Tab = (typeof lessonTabs)[number];
export type Target = {
  id: string;
  tab?: Tab;
  page?: string;
  example?: string;
  quiz?: number;
  block?: number;
  r?: string;
};
export const home: Target = { id: units[0].id, tab: "互动演示" };
export const targetFor = (e: Example): Target => ({
  id: pages.get(pageId(e.source, e.start))!.unitId,
  tab: "例题推演",
  example: e.number,
});
export function locationFor(h: string): Target | null {
  const [id, mode, key] = h.replace(/^#\/?/, "").split("/");
  if (!mapUnit.has(id)) return null;
  const tab = lessonTabs[Number(mode)] ?? lessonTabs[0];
  const target: Target = { id, tab };
  if (tab === "例题推演" && key) target.example = key;
  if (tab === "R 代码" && key) target.r = key;
  if (tab === "随堂练习" && key && lessonFor(id).questions[Number(key)]) target.quiz = Number(key);
  if (tab === "知识讲解" && key && lessonFor(id).blocks[Number(key)]) target.block = Number(key);
  return target;
}
export function address(t: Target) {
  return (
    "#/" +
    t.id +
    "/" +
    lessonTabs.indexOf(t.tab ?? lessonTabs[0]) +
    (t.example
      ? "/" + t.example
      : t.r
        ? "/" + t.r
        : t.quiz != null
          ? "/" + t.quiz
          : t.block != null
            ? "/" + t.block
            : "")
  );
}

export type Hit = { title: string; desc: string; target: Target; type: string; score: number };
const norm = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[“”「」\s·、。()]/g, "");
const related: Record<string, string> = {
  se: "标准误",
  sd: "标准差",
  anova: "方差分析",
  ci: "置信区间",
  clt: "中心极限定理",
  pvalue: "p值",
  p值: "p值",
  pearson: "pearson",
  iqr: "四分位距",
  cv: "变异系数",
  正态曲线: "正态",
  卡方: "卡方",
  χ2: "卡方",
  抽样误差: "标准误",
  最小二乘法: "最小二乘",
  f检验: "f检验",
};
export function search(q: string): Hit[] {
  const term = norm(q);
  if (!term) return [];
  const queries = [...new Set([term, related[term]].filter(Boolean))];
  const results: Hit[] = [];
  function put(title: string, desc: string, target: Target, type: string, value: string, base: number) {
    const t = norm(title),
      v = norm(value);
    let score = 0;
    for (const query of queries) {
      score = Math.max(
        score,
        t === query ? 120 : t.startsWith(query) ? 90 : t.includes(query) ? 70 : v.includes(query) ? 35 : 0,
      );
    }
    if (score) results.push({ title, desc, target, type, score: score + base });
  }
  for (const u of units) {
    const c = chapterOf(u.id),
      a = lessonFor(u.id),
      name = labelOf(u.id);
    put(
      u.title,
      numOf(u.id) + " · " + c.title,
      { id: u.id },
      "单元",
      name + " " + u.id + " 第" + c.chapter + "章" + c.title,
      25,
    );
    a.blocks.forEach((b, i) =>
      put(
        b.title,
        name,
        { id: u.id, tab: "知识讲解", block: i },
        "讲解",
        b.body + (b.symbols ?? "") + (b.formula ?? []).join(" "),
        4,
      ),
    );
    for (const e of examplesFor(u))
      put("例 " + e.number + "　" + e.task, name, targetFor(e), "例题", e.question + e.method + e.number, 22);
    for (const r of rFor(u))
      put(r.title, name, { id: u.id, tab: "R 代码", r: r.page.id }, "R", r.code + " " + r.input, 13);
    for (const p of pagesOf(u)) {
      const key = p.labels.join(" ") + (p.labels.length ? " · " : "") + p.focus;
      const marked = (marks.marked as Record<string, { red?: string[]; blue?: string[]; dim?: string[] }>)[
        p.id
      ];
      const tags = [...(marked?.red ?? []), ...(marked?.blue ?? []), ...(marked?.dim ?? [])].join(" ");
      put(
        key,
        name + " · PDF " + p.pdf,
        { id: u.id, page: p.id },
        "原页",
        p.id +
          " " +
          p.labels.join(" ") +
          " " +
          c.chapter +
          "章第" +
          p.pdf +
          "页" +
          " " +
          p.data.join(",") +
          " PDF" +
          p.pdf +
          " " +
          tags,
        0,
      );
    }
  }
  return results.sort((a, b) => b.score - a.score);
}
