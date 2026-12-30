import { guides } from "../labs/guides/index.ts";
import { readFileSync, existsSync } from "node:fs";
export const readJSON = (p) => JSON.parse(readFileSync(p, "utf8"));
export const plan = readJSON("planning/course-map.json");
export function getContent(preview = false) {
  const read = (p) => (preview && !existsSync(p) ? {} : readJSON(p));
  const proofs = readJSON("course/proofs.json");
  const stepLinks = readJSON("course/guide-blocks.json");
  const lessons = {};
  for (const chapter of plan.sources) {
    const reasonsPath = "course/reasons/" + chapter.id + ".json";
    const notes = existsSync(reasonsPath) ? readJSON(reasonsPath) : {};
    const data = read("course/" + chapter.id + ".json");
    for (const u of chapter.units) {
      if (!data[u.id] && !preview) throw Error("缺少单元 " + u.id);
      if (data[u.id]) {
        const lesson = data[u.id];
        lesson.blocks.forEach((block, i) => {
          if (block.formula?.length) block.reasons = notes[u.id]?.[i] ?? [];
        });
        const g = guides[u.id];
        if (g) {
          const frames = g.frames(g.controls.map((c) => c.initial));
          lesson.guide = {
            title: g.title,
            block: g.block,
            proof: proofs[u.id],
            links: stepLinks[u.id].map((n) => n - 1),
            headings: frames.map((s) => s.title),
            bounds: g.controls.map((c) => [c.min, c.max, c.step]),
            choices: g.check.answers.length,
          };
        }
      }
      lessons[u.id] = data[u.id] ?? {
        goal: u.check,
        intro: u.feedback,
        blocks: [],
        questions: [],
        trap: "",
        worked: { question: u.check, steps: [u.feedback], answer: u.feedback },
        takeaway: u.feedback,
      };
    }
  }
  const worked = read("course/worked.json");
  if (preview)
    for (const e of readJSON("planning/examples.json"))
      worked[e.number] ??= { question: e.task, steps: [e.method], answer: e.result };
  return { lessons, worked, r: read("course/r.json") };
}
