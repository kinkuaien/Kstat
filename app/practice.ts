import {
  chapterOf,
  chapters,
  getUnit,
  keyFor,
  lessonFor,
  numOf,
  pagesOf,
  units,
  type Question,
  type Target,
} from "./course.ts";
import { grade, parseNum, validAnswer } from "./grading.ts";
import marks from "../course/emphasis.json";
import hints from "../course/number-hints.json";
import links from "../course/question-blocks.json";
import type { Answer, Progress } from "./progress.ts";

export const scopes = ["全部单元", "红蓝重点", "红字", "蓝字", "淡字", "正文标色", "我的收藏"] as const;
export const modes = ["综合练习", "待订正", "未作答", "曾经答错"] as const;
export type Selection = { chapter: string; scope: (typeof scopes)[number]; mode: (typeof modes)[number] };
export const defaults: Selection = { chapter: "", scope: "全部单元", mode: "综合练习" };
export type Entry = { key: string; id: string; number: number; q: Question; section: number };
export const bank: Entry[] = units.flatMap(({ id }) =>
  lessonFor(id).questions.map((q, i) => ({
    key: keyFor(id, i),
    id,
    number: i + 1,
    q,
    section: (links as Record<string, number[]>)[id][i] - 1,
  })),
);
export const byKey = new Map(bank.map((item) => [item.key, item]));
export const chapterItems = new Map(chapters.map((c) => [c.id, bank.filter((e) => chapterOf(e.id) === c)]));
export const sectionTarget = (e: Entry): Target => ({ id: e.id, tab: "知识讲解", block: e.section });
export const questionTarget = (e: Entry): Target => ({ id: e.id, tab: "随堂练习", quiz: e.number - 1 });
export const describe = (e: Entry) => numOf(e.id) + " " + getUnit(e.id).title + " · 第 " + e.number + " 题";

// Only flag answers with a known numerical interpretation. A different
// error still receives the full solution, without speculation about its cause.
const corrections = hints as unknown as Record<string, [number[], string][]>;
export function numberHint(item: Entry, input: string) {
  if (item.q.kind !== "number" || grade(item.q, input)) return;
  const n = parseNum(input);
  if (!Number.isFinite(n)) return;
  return corrections[item.id + "/" + item.number]?.find(([values]) =>
    values.some((v) => Math.abs(n - v) <= 1e-9 * Math.max(1, Math.abs(v))),
  )?.[1];
}
export function tally(list: Entry[], records: Progress["responses"]) {
  let right = 0,
    wrong = 0,
    fixed = 0;
  for (const { key } of list) {
    const a = records[key];
    if (!a) continue;
    if (!a.correct) wrong++;
    else {
      right++;
      if (a.wasWrong) fixed++;
    }
  }
  return { right, wrong, fixed, fresh: list.length - right - wrong, total: list.length };
}
export function pool({ chapter, scope, mode }: Selection, p: Progress) {
  return (chapter ? (chapterItems.get(chapter) ?? []) : bank).filter(({ id, key }) => {
    const a = p.responses[key];
    if (mode === "待订正" && (!a || a.correct)) return false;
    if (mode === "未作答" && a) return false;
    if (mode === "曾经答错" && !a?.wasWrong) return false;
    const hue = (marks.overview as Record<string, { kind: string }>)[id]?.kind;
    switch (scope) {
      case "红蓝重点":
        return hue === "red" || hue === "blue";
      case "红字":
        return hue === "red";
      case "蓝字":
        return hue === "blue";
      case "淡字":
        return hue === "dim";
      case "正文标色":
        return pagesOf(getUnit(id)).some((page) => Object.hasOwn(marks.marked, page.id));
      case "我的收藏":
        return p.saved.includes(id);
      default:
        return true;
    }
  });
}

// Keep the ordering reproducible across devices. Take one new question per
// unit before repeating a unit, cycling chapters and varying question types.
function distributeNew(list: Entry[]) {
  const pools = new Map<string, Map<string, Entry[]>>();
  for (const e of list) {
    const chapter = chapterOf(e.id).id;
    if (!pools.has(chapter)) pools.set(chapter, new Map());
    const groups = pools.get(chapter)!;
    if (!groups.has(e.id)) groups.set(e.id, []);
    groups.get(e.id)!.push(e);
  }
  const next: Entry[] = [];
  const types = ["choice", "figure", "number", "choice", "number"];
  while (next.length < list.length) {
    const chapters = [...pools.values()].map((groups) => [...groups.values()].filter((row) => row.length));
    while (chapters.some((rows) => rows.length)) {
      for (const rows of chapters) {
        if (!rows.length) continue;
        const want = types[next.length % types.length];
        const fits = ({ q }: Entry) => (q.figure ? "figure" : q.kind) === want;
        const group = rows.findIndex((row) => row.some(fits));
        const [row] = rows.splice(Math.max(0, group), 1);
        next.push(...row.splice(Math.max(0, row.findIndex(fits)), 1));
      }
    }
  }
  return next;
}
export function selectRound(list: Entry[], records: Progress["responses"], limit: number) {
  const attempted = list
    .filter((e) => records[e.key])
    .sort((a, b) => records[a.key].when - records[b.key].when);
  const overdue = attempted.filter((e) => !records[e.key].correct);
  const fresh = distributeNew(list.filter((e) => !records[e.key]));
  const review = attempted.filter((e) => records[e.key].correct);
  return [...overdue, ...fresh, ...review].slice(0, limit).map((e) => e.key);
}

export type Round = {
  keys: string[];
  picks: string[];
  input: string;
  feedback: boolean;
  when: number;
};
export function startRound(keys: string[]): Round {
  if (!keys.length || keys.some((k) => !byKey.has(k)) || new Set(keys).size !== keys.length)
    throw Error("请重新选择练习范围");
  return { keys: [...keys], picks: [], input: "", feedback: false, when: Date.now() };
}
export function decodeRound(r: Round): Round {
  if (
    !r ||
    !Array.isArray(r.keys) ||
    r.keys.length > bank.length ||
    !Array.isArray(r.picks) ||
    r.picks.length > r.keys.length ||
    typeof r.feedback !== "boolean" ||
    (r.feedback && !r.picks.length) ||
    typeof r.input !== "string" ||
    r.input.length > 120 ||
    ((r.feedback || r.picks.length === r.keys.length) && !!r.input) ||
    !Number.isSafeInteger(r.when) ||
    r.when < 0
  )
    throw Error("专项练习进度有误");
  const result = startRound(r.keys);
  r.picks.forEach((v, index) => {
    if (typeof v !== "string" || v.length > 120 || !validAnswer(byKey.get(result.keys[index])!.q, v))
      throw Error("专项练习作答有误");
  });
  if (
    r.input &&
    byKey.get(r.keys[r.picks.length])!.q.kind === "choice" &&
    !validAnswer(byKey.get(r.keys[r.picks.length])!.q, r.input)
  )
    throw Error("专项练习选项有误");
  return { ...result, picks: [...r.picks], input: r.input, feedback: r.feedback, when: r.when };
}
export const finished = (r: Round) => !r.feedback && r.picks.length === r.keys.length;
export const currentIndex = (r: Round) => r.picks.length - Number(r.feedback);
export function makeAnswer(q: Question, value: string, old?: Answer): Answer {
  if (!validAnswer(q, value)) throw Error("答案格式有误");
  const correct = grade(q, value);
  return {
    correct,
    tries: (old?.tries ?? 0) + 1,
    last: value,
    wasWrong: !correct || !!old?.wasWrong,
    when: Date.now(),
  };
}
export function accept(p: Progress, key: string, value: string): Progress {
  const { id, q } = byKey.get(key)!;
  const answer = makeAnswer(q, value, p.responses[key]);
  const responses = { ...p.responses, [key]: answer };
  const working = { ...p.working };
  delete working[key];
  const complete = lessonFor(id).questions.every((_, i) => responses[keyFor(id, i)]?.correct);
  return { ...p, working, responses, done: complete && !p.done.includes(id) ? [...p.done, id] : p.done };
}
export function answerRound(p: Progress): Progress {
  const r = p.round;
  if (!r || r.feedback || finished(r)) throw Error("没有待提交的题目");
  const key = r.keys[r.picks.length];
  const next = accept(p, key, r.input);
  return {
    ...next,
    round: { ...r, feedback: true, picks: [...r.picks, r.input], input: "", when: Date.now() },
  };
}
export function results(r: Round) {
  return r.picks.map((value, i) => {
    const item = byKey.get(r.keys[i])!;
    return { item, value, correct: grade(item.q, value) };
  });
}
