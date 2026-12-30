import { activityFor } from "../labs/guides/activities.ts";
import { grade, validAnswer } from "./grading.ts";
import {
  address,
  home,
  guided,
  getUnit,
  keyFor,
  lessonFor,
  locationFor,
  mapUnit,
  lessonTabs,
  examplesFor,
  type Tab,
  units,
  type Target,
} from "./course.ts";

import { byKey, decodeRound, type Round } from "./practice.ts";
export type Answer = { tries: number; correct: boolean; wasWrong: boolean; last: string; when: number };
export type SolutionState = { draft: string; level: number; when: number };
export type Resume = { to: string; when: number };
export type Pending = { input: string; when: number };
export type PathState = { step: number; values: number[]; choice?: number; when: number };
export type LevelState = { level: number; when: number };
export type Verified = { value: number; when: number };
export type Progress = {
  verified: Record<string, Verified>;
  paths: Record<string, PathState>;
  unfolded: Record<string, LevelState>;
  places: Record<string, Resume>;
  solutions: Record<string, SolutionState>;
  working: Record<string, Pending>;
  round: Round | null;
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
    paths: {},
    verified: {},
    unfolded: {},
    places: {},
    solutions: {},
    working: {},
    round: null,
    app: "Kstat",
    updated: 0,
    position: address(home),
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
const solutionLimits = new Map<string, number>();
for (const u of units) {
  solutionLimits.set(solutionKey(u.id), lessonFor(u.id).worked.steps.length + 1);
  for (const e of examplesFor(u)) solutionLimits.set(solutionKey(u.id, e.number), e.steps.length + 1);
}
export function solutionKey(id: string, example?: string) {
  return example && example !== "local" ? "example/" + example : id + "/local";
}
function entries<T>(value: unknown) {
  if (value === undefined) return [];
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("学习记录格式不正确");
  return Object.entries(value) as [string, T][];
}
const placeKey = (t: Target) => t.id + "/" + lessonTabs.indexOf(t.tab ?? lessonTabs[0]);
export function remember(p: Progress, t: Target, when = Date.now()): Progress {
  const to = address(t);
  return {
    ...p,
    position: to,
    visited: [t.id, ...p.visited.filter((k) => k !== t.id)],
    seen: { ...p.seen, [t.id]: when },
    places: { ...p.places, [placeKey(t)]: { to, when } },
  };
}
export function resume(p: Progress, id: string, tab?: Tab): Target {
  if (tab) return locationFor(p.places[placeKey({ id, tab })]?.to ?? "") ?? { id, tab };
  const entry = lessonTabs
    .map((tab) => p.places[placeKey({ id, tab })])
    .filter(Boolean)
    .sort((a, b) => b.when - a.when)[0];
  return locationFor(entry?.to ?? "") ?? guided(id);
}
export function describePlace(t: Target) {
  if (t.activity) return "动手验证";
  if (t.example) return t.example === "local" ? "迁移例题" : "例 " + t.example;
  if (t.quiz != null) return "随堂练习 · 第 " + (t.quiz + 1) + " 题";
  if (t.block != null) return "知识讲解 · " + lessonFor(t.id).blocks[t.block].title;
  return t.tab ?? lessonTabs[0];
}
export function decode(text: string): Progress {
  if (text.length > 5_000_000) throw Error("文件过大");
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
  // Version 0.2 backups contain only the last global position. Recover it
  // before importing per-unit locations from newer backups.
  const last = locationFor(p.position)!;
  safe.places[placeKey(last)] = { to: address(last), when: p.seen[last.id] ?? p.updated };
  for (const [k, v] of entries<Resume>(p.places)) {
    const t = v && typeof v.to === "string" && locationFor(v.to);
    if (!t || placeKey(t) !== k || address(t) !== v.to || !stamp(v.when)) throw Error("学习位置有误");
    safe.places[k] = { to: v.to, when: v.when };
  }
  for (const [id, entry] of entries<Verified>(p.verified)) {
    const activity = activityFor(id),
      range = activity && lessonFor(id)?.guide?.bounds[activity.control];
    if (!activity || !range || !entry || !stamp(entry.when) || !Number.isFinite(entry.value))
      throw Error("验证记录有误");
    const [low, high, step] = range;
    const n = (entry.value - low) / step;
    if (
      entry.value < low ||
      entry.value > high ||
      Math.abs(n - Math.round(n)) > 1e-7 ||
      !activity.accepts(entry.value)
    )
      throw Error("记录未达到验证目标");
    safe.verified[id] = { value: entry.value, when: entry.when };
  }
  for (const [id, state] of entries<PathState>(p.paths)) {
    const guide = mapUnit.has(id) && lessonFor(id).guide;
    if (
      !guide ||
      !state ||
      !stamp(state.when) ||
      !stamp(state.step) ||
      state.step > guide.headings.length ||
      !Array.isArray(state.values) ||
      state.values.length !== guide.bounds.length ||
      (state.choice !== undefined && (!stamp(state.choice) || state.choice >= guide.choices))
    )
      throw Error("分步学习记录有误");
    const values = guide.bounds.map(([min, max, step], i) => {
      const v = state.values[i],
        ticks = (v - min) / step;
      if (
        !Number.isFinite(v) ||
        v < min ||
        v > max ||
        !Number.isFinite(ticks) ||
        Math.abs(ticks - Math.round(ticks)) > 1e-7
      )
        throw Error("演示参数超出范围");
      return Number((min + Math.round(ticks) * step).toPrecision(12));
    });
    safe.paths[id] = { step: state.step, values, when: state.when, choice: state.choice };
  }
  for (const [key, entry] of entries<LevelState>(p.unfolded)) {
    const [id, ix] = key.split("/");
    const lesson = mapUnit.has(id) ? lessonFor(id) : undefined;
    const max = ix === "why" ? lesson?.guide?.proof?.lines.length : lesson?.blocks[Number(ix)]?.formula?.length;
    if (
      !max ||
      key !== id + "/" + (ix === "why" ? "why" : Number(ix)) ||
      !entry ||
      !stamp(entry.when) ||
      !stamp(entry.level) ||
      entry.level < 1 ||
      entry.level > max
    )
      throw Error("公式步骤有误");
    safe.unfolded[key] = { level: entry.level, when: entry.when };
  }
  for (const [k, v] of entries<SolutionState>(p.solutions)) {
    const max = solutionLimits.get(k);
    if (
      !max ||
      !v ||
      !stamp(v.when) ||
      !stamp(v.level) ||
      v.level > max ||
      typeof v.draft !== "string" ||
      v.draft.length > 1600
    )
      throw Error("例题草稿格式不正确");
    safe.solutions[k] = { draft: v.draft, when: v.when, level: v.level };
  }
  for (const [k, v] of entries<Pending>(p.working)) {
    const e = byKey.get(k);
    if (
      !e ||
      !v ||
      !stamp(v.when) ||
      typeof v.input !== "string" ||
      v.input.length > 120 ||
      (e.q.kind === "choice" && v.input && !validAnswer(e.q, v.input))
    )
      throw Error("未提交的答案有误");
    safe.working[k] = { input: v.input, when: v.when };
  }
  if (p.round !== undefined && p.round !== null) safe.round = decodeRound(p.round);
  for (const [k, a] of Object.entries(p.responses) as [string, Answer][]) {
    if (
      !byKey.has(k) ||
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
  function newer<T extends { when: number }>(left: Record<string, T>, right: Record<string, T>) {
    const next = { ...left };
    for (const [id, value] of Object.entries(right))
      if (!next[id] || next[id].when < value.when) next[id] = value;
    return next;
  }
  const working = newer(a.working, b.working);
  for (const [id, d] of Object.entries(working))
    if (responses[id] && d.when < responses[id].when) delete working[id];
  const places = newer(a.places, b.places);
  const solutions = newer(a.solutions, b.solutions);
  return {
    ...a,
    verified: newer(a.verified, b.verified),
    paths: newer(a.paths, b.paths),
    unfolded: newer(a.unfolded, b.unfolded),
    working,
    places,
    solutions,
    round: a.round ?? b.round,
    visited: union(a.visited, b.visited).sort((l, r) => (seen[r] ?? 0) - (seen[l] ?? 0)),
    done: union(a.done, b.done),
    saved: union(a.saved, b.saved),
    responses,
    notes,
    seen,
  };
}

export const countCompleted = (p: Progress, id: string) =>
  lessonFor(id).questions.filter((_, i) => p.responses[keyFor(id, i)]?.correct).length;
export const answeredAll = (p: Progress, id: string) =>
  countCompleted(p, id) === lessonFor(id).questions.length;
export const recentPosition = (p: Progress): Target => locationFor(p.position) ?? { id: units[0].id };
