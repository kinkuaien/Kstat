import { useState, type ReactNode } from "react";
import { ArrowRight, Check, CircleHelp, ListOrdered, SlidersHorizontal } from "lucide-react";
import {
  guided,
  proofTarget,
  lessonFor,
  chapterOf,
  chapters,
  numOf,
  pagesOf,
  units,
  type Page,
  type Target,
} from "./course.ts";
import type { Progress } from "./progress.ts";
import type { PracticeOpen } from "./review.tsx";
import marks from "../course/emphasis.json";
import { Seg } from "../labs/ui.tsx";

export type Hue = "red" | "blue" | "dim";
type Area = [Hue, number, number, number, number];
type Flag = { kind: Hue; page: string };
export type Colors = Partial<Record<Hue, string[]>> & { rects: Area[] };
const overview: Record<string, Flag> = marks.overview as Record<string, Flag>;
const links = marks.marked as unknown as Record<string, Colors>;
export const flag = (id: string): Flag | undefined => overview[id];
export const marker = (page: string): Colors | undefined => links[page];
export const hues: Hue[] = ["red", "blue", "dim"];
export const legend: Record<Hue, string> = { red: "红字重点", blue: "蓝字重点", dim: "淡字次要" };
export const important = (id: string) => ["red", "blue"].includes(flag(id)?.kind ?? "");
export const mainList = units.filter((u) => important(u.id));
export const labelsFor = (id: string) => hues.flatMap((h) => links[id]?.[h] ?? []);

export function Dot({ id }: { id: string }) {
  const f = flag(id);
  return f ? (
    <i className={"priority-dot " + f.kind} aria-label={legend[f.kind]} title={legend[f.kind]} role="img" />
  ) : null;
}
export function UnitFlag({ id, open }: { id: string; open: (p: string) => void }) {
  const f = flag(id);
  return f ? (
    <button className={"unit-flag " + f.kind} title="在课程总结中查看" onClick={() => open(f.page)}>
      <i className={"priority-dot " + f.kind} />
      {legend[f.kind]}
    </button>
  ) : null;
}
export function PageMark({ page }: { page: Page }) {
  const tags = marker(page.id);
  if (!tags) return null;
  return (
    <div className="page-marks">
      {hues
        .filter((h) => tags[h]?.length)
        .map((h) => (
          <div key={h} className={"term-line " + h}>
            <b>{legend[h]}</b>
            <span>{tags[h]!.join("　")}</span>
          </div>
        ))}
    </div>
  );
}
export function Rects({ id }: { id: string }) {
  return (
    <div className="mark-outline" aria-hidden>
      {marker(id)?.rects.map(([h, x, y, w, ht], i) => (
        <span key={i} className={h} style={{ left: x + "%", top: y + "%", width: w + "%", height: ht + "%" }} />
      ))}
    </div>
  );
}
type Term = { shade: Hue; word: string; id: string };
function getTerms(ids: string[]) {
  const list: Term[] = [];
  for (const id of ids)
    for (const shade of hues) {
      for (const word of marker(id)?.[shade] ?? [])
        if (!list.some((t) => t.word === word && t.shade === shade)) list.push({ shade, word, id });
    }
  return list;
}
export function TermRow({ ids, open }: { ids: string[]; open: (s: string) => void }) {
  const ts = getTerms(ids);
  if (!ts.length) return null;
  return (
    <div className="terms">
      {ts.map(({ id, shade, word }, i) => (
        <button
          key={i}
          className={shade}
          title={legend[shade] + " · " + id}
          aria-label={legend[shade] + " " + word + " " + id}
          onClick={() => open(id)}
        >
          {word}
        </button>
      ))}
    </div>
  );
}
export function MarkedBody({ text, ids }: { text: string; ids: string[] }) {
  const terms = getTerms(ids)
    .filter((t) => t.word.length > 1 && t.word.length <= 20)
    .sort((a, b) => b.word.length - a.word.length);
  if (!terms.length) return <p>{text}</p>;
  const pieces: ReactNode[] = [];
  const matched = new Set<string>();
  let start = 0;
  for (let pos = 0; pos < text.length; pos++) {
    const t = terms.find((k) => !matched.has(k.word) && text.startsWith(k.word, pos));
    if (!t) continue;
    if (pos > start) pieces.push(text.slice(start, pos));
    pieces.push(
      <strong key={pos} className={"term-text " + t.shade} title={legend[t.shade] + " · " + t.id}>
        {t.word}
      </strong>,
    );
    matched.add(t.word);
    pos += t.word.length - 1;
    start = pos + 1;
  }
  pieces.push(text.slice(start));
  return <p>{pieces}</p>;
}
export function Priorities({
  go,
  done,
  verified,
  practice,
}: {
  go: (n: Target) => void;
  done: string[];
  verified: Progress["verified"];
  practice: PracticeOpen;
}) {
  const [filter, type] = useState(0),
    [chapter, select] = useState("全课");
  const colors: Hue[] = ["red", "blue", "dim"];
  const base = units.filter((u) => chapter === "全课" || chapterOf(u.id).title === chapter);
  const list = base.filter((u) =>
    filter === 0
      ? important(u.id)
      : filter === 4
        ? pagesOf(u).some((p) => marker(p.id))
        : flag(u.id)?.kind === colors[filter - 1],
  );
  const experiments = list.filter((u) => important(u.id)),
    passed = experiments.filter((u) => verified[u.id]);
  const first = list.find((u) => !done.includes(u.id));
  return (
    <div className="focus-sheet">
      <p>
        按课程总结第 3–15 页归类。<b className="term-text red">红字</b>与<b className="term-text blue">蓝字</b>
        同为重点，<b className="term-text dim">淡字</b>
        可留到后面复习。选择「正文标色」可以查看各页单独强调的词句。
      </p>
      <Seg
        label="复习范围"
        values={[0, 1, 2, 3, 4]}
        names={["全部重点", "红字", "蓝字", "淡字", "正文标色"]}
        value={filter}
        set={type}
      />
      <div className="focus-line">
        <select value={chapter} aria-label="重点所属章" onChange={(e) => select(e.target.value)}>
          <option>全课</option>
          {chapters.map((c) => (
            <option key={c.id} value={c.title}>
              {c.chapter ?? "综合"}　{c.title}
            </option>
          ))}
        </select>
        <small>
          已学 {list.filter((u) => done.includes(u.id)).length} / {list.length} 节
          {experiments.length > 0 && (
            <>
              　已验证 {passed.length} / {experiments.length}
            </>
          )}
        </small>
      </div>
      <div className="priority-actions">
        {first && (
          <button className="primary" onClick={() => go({ id: first.id, tab: "知识讲解" })}>
            从 {numOf(first.id)} 继续复习 <ArrowRight size={17} />
          </button>
        )}
        {!!list.length && (
          <button className="secondary" onClick={() => go({ id: (first ?? list[0]).id, tab: "跟着学" })}>
            分步学{filter === 0 ? "红蓝重点" : "所选范围"}
          </button>
        )}
        {!!list.length && (
          <button
            className="secondary"
            onClick={() =>
              practice({
                chapter: chapters.find((c) => c.title === chapter)?.id ?? "",
                scope: (["红蓝重点", "红字", "蓝字", "淡字", "正文标色"] as const)[filter],
              })
            }
          >
            练习所选范围
          </button>
        )}
      </div>
      {list.length === 0 && <p className="empty">本章没有此类标记，可选择其他范围。</p>}
      <div className="focus-grid">
        {list.map((u) => {
          const f = flag(u.id),
            c = chapterOf(u.id),
            proof = lessonFor(u.id).guide?.proof;
          const ids = pagesOf(u)
            .filter((p) => marker(p.id))
            .map((p) => p.id);
          return (
            <article className="focus-item" key={u.id}>
              <button className="list-item" onClick={() => go({ id: u.id, tab: "知识讲解" })}>
                {filter !== 4 && <Dot id={u.id} />}
                <span>
                  <b>
                    {numOf(u.id)}　{u.title}
                  </b>
                  <small>
                    {c.title} · {filter === 4 ? ids.length + " 页标色" : f ? legend[f.kind] : ""}
                  </small>
                </span>
                {done.includes(u.id) && <Check size={16} />}
                <ArrowRight size={17} />
              </button>
              <div className="gd-item-links">
                <button className="text" onClick={() => go(guided(u.id))}>
                  <ListOrdered size={15} />
                  跟着学
                </button>
                {important(u.id) && (
                  <button className="text" onClick={() => go({ ...guided(u.id), activity: true })}>
                    {verified[u.id] ? <Check size={15} /> : <SlidersHorizontal size={15} />}
                    {verified[u.id] ? "已验证 · 再试" : "动手验证"}
                  </button>
                )}
              </div>
              {proof && (
                <button className="text gd-proof-link" onClick={() => go(proofTarget(u.id, proof))}>
                  <CircleHelp size={16} />
                  <span>{proof.title}</span>
                </button>
              )}
              {filter === 4 && <TermRow ids={ids} open={(page) => go({ id: u.id, page, tab: "知识讲解" })} />}
              {filter === 4 && (
                <div className="page-numbers">
                  {ids.map((id) => (
                    <button key={id} onClick={() => go({ id: u.id, page: id })}>
                      {Number(id.slice(-3))}
                    </button>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
      {filter === 3 && chapter === "全课" && (
        <p className="subtle">
          总结第 2 页还将第 12 章和第 15 章列为淡字。两章没有独立课件，单列在「课程说明」中。
        </p>
      )}
    </div>
  );
}
