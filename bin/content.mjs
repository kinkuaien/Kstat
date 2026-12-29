import { readFileSync, existsSync } from "node:fs";
export const readJSON = (p) => JSON.parse(readFileSync(p, "utf8"));
export const plan = readJSON("planning/course-map.json");
export function getContent(preview = false) {
  const read = (p) => (preview && !existsSync(p) ? {} : readJSON(p));
  const lessons = {};
  for (const chapter of plan.sources) {
    const data = read("course/" + chapter.id + ".json");
    for (const u of chapter.units) {
      if (!data[u.id] && !preview) throw Error("缺少单元 " + u.id);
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
