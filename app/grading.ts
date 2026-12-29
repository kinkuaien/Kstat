import type { Question } from "./course.ts";

export function parseNum(text: string) {
  const values = text
    .normalize("NFKC")
    .trim()
    .replaceAll("−", "-")
    .replaceAll("⁄", "/")
    .split("/")
    .map((v) => v.trim());
  function valid(a: string) {
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(a)) return false;
    const v = Number(a);
    return Number.isFinite(v) && (v !== 0 || !/[1-9]/.test(a.split(/[eE]/)[0]));
  }
  if (values.length > 2 || !values.every(valid)) return NaN;
  const top = Number(values[0]),
    bottom = values.length === 2 ? Number(values[1]) : 1;
  const answer = top / bottom;
  return Number.isFinite(answer) && (answer !== 0 || top === 0) ? answer : NaN;
}
export function validAnswer(q: Question, input: string) {
  return q.kind === "choice" ? q.options.some((_, i) => String(i) === input) : Number.isFinite(parseNum(input));
}
export function grade(question: Question, input: string) {
  if (question.kind === "choice") return input === String(question.correct);
  const x = parseNum(input);
  return (
    Number.isFinite(x) &&
    Math.abs(x - question.answer) <= question.tolerance + 8 * Number.EPSILON * Math.abs(question.answer)
  );
}
