import { notations } from "./signs.ts";
export function Notation({ lines, id }: { lines: string[]; id: string }) {
  const local = notations(lines, id);
  if (!local.length) return null;
  return (
    <details className="gd-notation">
      <summary>
        这些符号怎么读
        <span>
          {local
            .map(([, title]) => title.split("　")[0])
            .filter((s) => s.length <= 3)
            .slice(0, 5)
            .join("　")}
        </span>
      </summary>
      <dl>
        {local.map(([, title, meaning]) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{meaning}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
