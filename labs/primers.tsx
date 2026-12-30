import { useState } from "react";
import { Diagram } from "./diagram.tsx";
import { MathLine, Range, Seg } from "./ui.tsx";
import { dial, line, row, tex, type Figure } from "./guides/types.ts";
import { fmt, summarize } from "./stats.ts";

// Short, ungraded demonstrations limited to the two existing reading prompts.
// They are not additional slide decks or required chapters.
const start = dial("共同起点", 8, 12, 1, 10, "cm");
export function SameStart() {
  const [x, setX] = useState(start.initial),
    [unequal, slopes] = useState(0);
  const a = (v: number) => 10 + v,
    b = (v: number) => 12 + v + (unequal ? (v - 10) / 2 : 0);
  const figure: Figure = {
    kind: "plot",
    x: "初始株高（厘米）",
    y: "预测末次株高（厘米）",
    xlim: [5, 15],
    ylim: [14, 30],
    series: [
      {
        label: "甲组",
        tone: "green",
        points: [
          [6, a(6)],
          [12, a(12)],
        ],
      },
      {
        label: "乙组",
        tone: "blue",
        points: [
          [8, b(8)],
          [14, b(14)],
        ],
      },
      {
        label: "同一起点的差",
        tone: "purple",
        mode: "both",
        points: [
          [x, a(x)],
          [x, b(x)],
        ],
      },
    ],
    band: [8, 12],
    track: { index: 0 },
    caption: "两组初始株高范围分别是 6–12 和 8–14 厘米。阴影是两者重叠的范围。",
  };
  return (
    <details className="gd-primer">
      <summary>试一试 · 把两组放在同一起点</summary>
      <p>
        用两条假设的直线比较同样高的植株。甲组每多 1 厘米初始高度，预测末次高度多 1
        厘米。改变乙组斜率，再从左往右移动比较位置。
      </p>
      <Seg
        label="两组斜率"
        showLabel
        names={["相同", "乙组更陡"]}
        values={[0, 1]}
        value={unequal}
        set={slopes}
      />
      <Diagram figure={figure} controls={[start]} values={[x]} change={(_, n) => setX(n)} />
      <Range label={start.label} min={start.min} max={start.max} step={1} value={x} set={setX} unit="cm" />
      <MathLine value={tex`\hat y_A=10+x,\qquad\hat y_B=${unequal ? "7+1.5x" : "12+x"}`} />
      <p role="status">
        初始高度都为 {x} 厘米时，乙组减甲组为 {b(x)}−{a(x)}＝{b(x) - a(x)} 厘米。
        {unequal
          ? "两条线不平行，改起点后差值也会变。报告差值时必须说明起点。"
          : "两条线平行，在共同范围内移动，差值始终是 2 厘米。"}
      </p>
    </details>
  );
}
const ending = dial("第三个读数", 2, 12, 1, 6);
export function VectorSample() {
  const [last, change] = useState(ending.initial),
    s = summarize([2, 4, last]);
  return (
    <details className="gd-primer">
      <summary>试一试 · 改向量，看 R 输出</summary>
      <p>
        把第 3 个数改掉，先估一估平均数。这里用本地统计函数同步演算，显示值按 6 位小数舍入，不执行输入的 R
        脚本。
      </p>
      <pre className="output">{`x <- c(2, 4, ${last})\nmean(x)  # ${fmt(s.avg, 6)}\nsd(x)    # ${fmt(s.sd, 6)}`}</pre>
      <Diagram
        figure={line(
          "每个点对应向量中的一个位置。竖线是均值，上下各一个标准差的范围用阴影标记。",
          -2,
          15,
          [row("第 1 项", 2), row("第 2 项", 4), row("第 3 项", last, "purple")],
          [row("均值", s.avg, "orange")],
          [s.avg - s.sd!, s.avg + s.sd!],
          { index: 0 },
        )}
        controls={[ending]}
        values={[last]}
        change={(_, n) => change(n)}
      />
      <Range label={ending.label} value={last} min={ending.min} max={ending.max} set={change} />
      <MathLine value={tex`\bar x=\frac{2+4+${last}}3,\quad s=\sqrt{\frac{SS}{3-1}}\approx ${fmt(s.sd, 4)}`} />
      <p role="status">
        均值约为 {fmt(s.avg, 4)}。三个数分别减去均值，平方后相加得到 SS，约为 {fmt(s.ss, 4)}。sd 先除以 2
        再开方。
      </p>
    </details>
  );
}
