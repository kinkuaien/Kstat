import type { Figure, Guides, Tone } from "./types.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import { HR, signs, yields } from "../data.ts";
import {
  binomialPMF,
  choose,
  distribution,
  exactBinomial,
  fitRatio,
  fmt,
  kruskal,
  mcnemar,
  mean,
  pct,
  ranks,
  rankSumExact,
  seq,
  signed,
  signedRankExact,
  square,
  sum,
  table2x2,
} from "../stats.ts";

const signedText = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : "0");
const direction = (v: number): Tone => (v > 0 ? "green" : v < 0 ? "purple" : "gray");
const symbol = (v: number) => (v > 0 ? "＋" : v < 0 ? "−" : "0");
const tones: Tone[] = ["green", "purple", "blue", "orange"];
const names = ["黄圆", "黄皱", "绿圆", "绿皱"];
const pText = (p: number, exact = false) => {
  if (p === 1 || p === 0) return `P＝${p}`;
  if (p > 0.999995) return "P＞0.99999";
  if (exact && p >= 0.0001 && Number(p.toPrecision(5)) === p) return `P＝${p}`;
  const [m, e] = p.toExponential(4).split("e");
  return p < 0.0001
    ? `P≈${Number(m)}×10${[...e].map((v) => (v === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(v)])).join("")}`
    : `P≈${Number(p.toPrecision(5))}`;
};

// A four-cell record is always in row order. Margins count the same observations.
function cross(
  caption: string,
  rows: string[],
  columns: string[],
  counts: number[],
  focus: number[] = [],
): Figure {
  const [a, b, c, d] = counts;
  const entry = (i: number) => cell(counts[i], focus.includes(i) ? "orange" : "blue");
  return table(
    caption,
    ["类别", ...columns, "合计"],
    [
      [rows[0], entry(0), entry(1), a + b],
      [rows[1], entry(2), entry(3), c + d],
      ["合计", a + c, b + d, sum(counts)],
    ],
  );
}
function chiScale(stat: number, df: number, alpha: number): Figure {
  const cut = distribution("χ²", df).q(1 - alpha);
  const max = Math.max(1.45 * cut, 1.12 * stat);
  return line(
    `横轴为卡方量。临界值右侧是 ${pct(alpha)} 拒绝域，阴影只画到轴端。`,
    0,
    max,
    [row("观测", stat, "purple", fmt(stat, 5))],
    [row("临界值", cut, "orange", fmt(cut))],
    [cut, max],
  );
}
function signTails(plus: number, minus: number) {
  const n = plus + minus,
    m = Math.min(plus, minus);
  const bins = seq(n + 1).map((k) => ({ k, ways: Math.round(choose(n, k)), tail: k <= m || k >= n - m }));
  const extreme = sum(bins.filter((v) => v.tail).map((v) => v.ways));
  return { n, m, bins, extreme, total: 2 ** n };
}

export default {
  "C13-U01": {
    block: 1,
    title: "一颗梨能留下哪些信息",
    setup:
      "从六棵树各取一颗梨称重，试着更改第四颗的重量和比较基准。看看均值、分类次数、正负号与名次各保留了什么。",
    controls: [dial("第四颗重量", 40, 75, 1, 63, "克"), dial("比较基准", 46, 54, 1, 50, "克")],
    compare: { label: "第四颗与第二颗同重", values: [56, 50] },
    frames: ([fourth, ref]) => {
      const data = [48, 56, 51, fourth, 50, 45],
        r = ranks(data);
      const d = data.map((v) => v - ref),
        s = signed(d);
      const peers = data.filter((x) => x === fourth).length;
      return [
        {
          title: "按克数看距离",
          why: "数轴上每个点代表一棵树的一颗梨。要估计平均重量这个总体参数，可以把六个克数相加再均分。离得远的点会明显影响均值。",
          math: tex`\bar x=\frac{\sum x_i}{6}=\frac{${sum(data)}}{6}`,
          result: `平均约 ${fmt(mean(data), 2)} 克。第 4 颗离 ${ref} 克的基准线有 ${Math.abs(d[3])} 克。`,
          figure: line(
            "横轴为重量（克），点按取样编号标记，同重的点留在同一位置。",
            38,
            77,
            data.map((v, i) => row(`梨${i + 1}`, v, i === 3 ? "orange" : "green")),
            [row("基准", ref, "purple")],
          ),
        },
        {
          title: "把重量装进三格",
          why: "若只问轻、相等、重各有几颗，让每颗梨只进一格。格里数到的颗数叫频数，三格合计应回到原来的样本量。",
          math: tex`n_-+n_0+n_+=${s.minus}+${s.ties}+${s.plus}=6`,
          result: `轻于基准的有 ${s.minus} 颗，恰好相等的有 ${s.ties} 颗，重于基准的有 ${s.plus} 颗。只比较方向时剩 ${s.n} 个符号。`,
          figure: bars(
            "柱长表示颗数。相同一格内差几克已看不出来。",
            [row("较轻", s.minus, "purple"), row("相等", s.ties, "gray"), row("较重", s.plus)],
            6,
          ),
        },
        {
          title: "把名次送回原编号",
          why: "只看方向就用重量减基准取符号。还要看谁更重，就把所有重量从小到大排名，并列者平分占据的名次。符号检验保留方向，秩检验保留次序，两者都要认清独立单位。",
          math: [
            tex`d_4=${fourth}-${ref}=${d[3]}`,
            tex`r_4=1+${data.filter((x) => x < fourth).length}+\frac{${peers}-1}{2}=${r[3]}`,
          ],
          result: `比第 4 颗轻的有 ${data.filter((x) => x < fourth).length} 颗，和它同重的连自己共 ${peers} 颗。第 4 颗的符号是 ${symbol(d[3])}，秩为 ${r[3]}，不带克这个单位。`,
          figure: table(
            "沿同一行比较原读数、方向和排序信息。只移动基准不会改变秩。",
            ["树号", "克", "差值", "符号", "秩"],
            data.map((x, i) => [
              i + 1,
              x,
              signedText(d[i]),
              cell(symbol(d[i]), direction(d[i])),
              cell(r[i], i === 3 ? "orange" : "blue"),
            ]),
          ),
        },
      ];
    },
    check: {
      question:
        "六个独立果园各报一个果实等级，只知道一等优于二等、二等优于三等。要保留优劣次序，怎样整理更合适？",
      answers: ["只数果园总数", "按等级统一排秩", "把级差当作克数"],
      correct: 1,
      feedback: [
        "总数只说明有多少记录，优劣信息已经丢失。",
        "先约定从差到好或从好到差，同等级取平均秩，能够保留先后。",
        "等级没有给出重量差，一等与二等之间相差多少克无从得知。",
      ],
    },
  },
  "C13-U02": {
    block: 2,
    title: "两种体色怎样偏离三比一",
    setup:
      "从例 13.1 的两色计数或另外两组练习数出发，每多记一条青灰鱼就少记一条红鱼。切换半格校正约定，观察小期望格和右尾判断。",
    controls: [
      pick("起始计数", ["例 13.1", "接近三比一", "仅 20 条"]),
      dial("青灰增减", -5, 5, 1, 0, "条"),
      pick("偏差处理", ["按课件原式", "最低截为零", "不校正"]),
    ],
    compare: { label: "小样本恰好三比一", values: [2, 0, 0] },
    frames: ([sample, move, method]) => {
      const [a, b] = [
        [1503, 99],
        [60, 20],
        [15, 5],
      ][sample];
      const n = a + b,
        o = [a + move, b - move],
        labels = ["青灰", "红色"];
      const { expected: e } = fitRatio(o, [3, 1]);
      const d = o.map((x, i) => x - e[i]),
        gap = Math.abs(d[0]);
      const h = method === 0 ? gap - 0.5 : method === 1 ? Math.max(0, gap - 0.5) : gap;
      const parts = e.map((v) => square(h) / v),
        stat = sum(parts);
      const usable = e[1] > 5,
        p = usable ? distribution("χ²", 1).upper(stat) : exactBinomial(o[0], n, 0.75, "双尾");
      const mass = usable ? [] : seq(n + 1).map((k) => binomialPMF(k, n, 0.75));
      const rule =
        method === 0 ? tex`u=|O_i-E_i|-0.5` : method === 1 ? tex`u=\max(0,|O_i-E_i|-0.5)` : tex`u=|O_i-E_i|`;
      const detail =
        method === 0
          ? "照原式先减半格，差为零时括号内会变成负半格。"
          : method === 1
            ? "最多减掉实际的差，偏差不足半格就取零。"
            : "保留原来的绝对差，不作半格校正。";
      return [
        {
          title: "固定总数，分出四份",
          why: "假定每条鱼独立且只记一种体色。若青灰占三份、红色占一份，理论上每四条平均有一条红鱼。期望是长期平均数，可以有小数。",
          math: [tex`n=${o[0]}+${o[1]}=${n}`, tex`E_1=3n/4=${e[0]},\quad E_2=n/4=${e[1]}`],
          result: `红色的期望最小，为 ${e[1]} 条。${usable ? "两格期望都大于 5，可以用本课的卡方近似。" : "恰好等于 5，未通过本课的严格检查。最后改用二项精确法。"}`,
          figure: {
            kind: "parts",
            caption: "两条带总长相同，先看青灰和红色的分界在哪里。",
            max: n,
            rows: [o, e].map((xs, j) => ({
              label: j ? "理论" : "观察",
              parts: xs.flatMap((x, i) => (x ? [row(labels[i], x, i ? "orange" : "blue")] : [])),
            })),
          },
        },
        {
          title: "找出多的和少的",
          why: "观察数 O 减期望数 E 得到每格的带符号偏差。总条数相同，向第一格挪一条就得从第二格拿走一条。",
          math: tex`d_i=O_i-E_i,\quad d_1+d_2=0`,
          result: `青灰偏差 ${signedText(d[0])} 条，红色偏差 ${signedText(d[1])} 条。直接相加为零，两格的偏离要分开算。`,
          figure: table(
            "横读同一体色，先对齐观察和期望，最后才做减法。",
            ["体色", "观察 O", "期望 E", "差"],
            labels.map((s, i) => [s, o[i], e[i], cell(signedText(d[i]), direction(d[i]))]),
          ),
        },
        {
          title: "半格扣在什么地方",
          why: `计数按整条跳动，连续曲线却可以落在两个整数之间。两类时可把半个计数单位计入近似。${detail}`,
          math: [rule, tex`|d_1|=|d_2|=${gap},\quad u=${h}`],
          result: `两格用于平方的数都是 ${signedText(h)}，平方后为 ${square(h)}。${gap === 0 && method === 0 ? "即使完全吻合，原式也会给出非零贡献，试试最低截为零。" : "半格的处理发生在各格平方之前。"}`,
          figure: line("放大绝对差附近的半格变化。两点重合说明本次实际没有扣减。", gap - 1, gap + 1, [
            row("绝对差", gap, "blue"),
            row("平方前", h, "orange"),
          ]),
        },
        {
          title: "让每格按自己的期望折算",
          why: "两格的分子相同，分母却相差三倍。同样的起伏对少见体色更显眼。把两格贡献相加才得到一次总体比较。",
          math: [
            tex`q_i=\frac{u^2}{E_i}`,
            tex`\chi^2=\frac{${square(h)}}{${e[0]}}+\frac{${square(h)}}{${e[1]}}`,
          ],
          result: `青灰贡献约 ${fmt(parts[0], 6)}，红色约 ${fmt(parts[1], 6)}，合计约 ${fmt(stat, 6)}。${h === 0 ? "两格都为零。" : "红色这一格占总量的四分之三。"}`,
          figure: bars(
            "柱长是各格对卡方量的贡献，没有条数单位。",
            parts.map((x, i) => row(labels[i], x, i ? "orange" : "blue", fmt(x, 6))),
            Math.max(...parts, 0.01),
          ),
        },
        usable
          ? {
              title: "在一个自由度下看右尾",
              why: "两色比例事先给定，固定总数后只剩一格能自由变化。偏多和偏少都已平方，所以用一个自由度的卡方曲线看右尾，预先取 1% 水平。",
              math: [tex`\nu=2-1=1`, tex`P=\Pr(\chi^2_1\geq \chi^2_{\rm obs})`],
              result: `${pText(p)}，${p <= 0.01 ? "观测点进入拒绝域，有证据认为比例偏离 3∶1。" : "观测点在临界值左侧，证据不足以拒绝 3∶1。"}检验不能说明偏离原因。`,
              figure: chiScale(stat, 1, 0.01),
            }
          : {
              title: "小期望格改走精确法",
              why: "红色期望只有 5 条，前一步只演示算法。若各条独立且青灰概率为四分之三，记恰有 k 条青灰的概率为 pₖ。把概率不大于当前结果的情形合起来。",
              math: [tex`X\sim B(20,3/4)`, tex`P=\sum_{k:\,p_k\leq p_{${o[0]}}}p_k`],
              result: `观察到 ${o[0]} 条青灰，双侧精确 ${pText(p)}。在 1% 水平${p <= 0.01 ? "拒绝" : "没有足够证据拒绝"}三比一假设。切换半格选项不会改变这个概率。`,
              figure: tiles(
                "每格是一种可能的青灰条数，星号标出观察值。把橙格各自的概率相加，不能只数橙格的个数。",
                3,
                mass.map((v, k) =>
                  cell(`${k} 条${k === o[0] ? " ★" : ""}`, v <= mass[o[0]] * (1 + 1e-7) ? "orange" : "gray"),
                ),
              ),
            },
      ];
    },
    check: {
      question: "两类花共 81 朵，理论上各占一半，实际有 46 朵白花。按课件半格校正，白花一格平方前应取多少？",
      answers: ["5.5", "4.5", "5"],
      correct: 2,
      feedback: [
        "46 减 40.5 得 5.5，这是未校正的绝对差。",
        "把期望先凑成 41 又扣半格，会重复调整。",
        "期望保持 40.5，绝对差 5.5 再扣半格，得到 5。",
      ],
    },
  },
  "C13-U03": {
    block: 1,
    title: "把十六份预测对到四格种子",
    setup:
      "例 13.2 的 556 粒种子分成黄圆、黄皱、绿圆、绿皱四类。改动绿皱粒数时从黄圆补差，改动黄皱时从绿圆补差，看看哪一格对总偏离影响最大。",
    controls: [
      dial("绿皱", 16, 56, 1, 32, "粒"),
      dial("黄皱", 85, 120, 1, 101, "粒"),
      pick("追踪表型", names, 3),
    ],
    compare: { label: "绿皱增至 55 粒", values: [55, 101, 3] },
    frames: ([wrinkles, yellow, j]) => {
      const o = [347 - wrinkles, yellow, 209 - yellow, wrinkles];
      const weights = [9, 3, 3, 1],
        fit = fitRatio(o, weights),
        e = fit.expected;
      const d = o.map((x, i) => x - e[i]);
      const largest = Math.max(...fit.parts),
        which = names.filter((_, i) => fit.parts[i] === largest);
      const grid = seq(16).map((i) => (i >= 12 ? 2 : 0) + (i % 4 === 3 ? 1 : 0));
      return [
        {
          title: "先分清粒数和比例",
          why: "颜色定行，形状定列，一粒种子只能进一个交叉格。右边和下边的合计只是把同一批种子换个方向数一遍。",
          math: tex`N=${o.join("+")}=556`,
          result: `沿“${names[j][0]}”行找到“${names[j][1]}”列，交点是 ${o[j]} 粒${names[j]}。要比较的是四格的联合比例。`,
          figure: cross("橙格是追踪对象，行末和列底用来核对总数。", ["黄", "绿"], ["圆", "皱"], o, [j]),
        },
        {
          title: "展开两个三比一",
          why: "假设黄、绿各占三份和一份，圆、皱也如此。再假设颜色和形状独立，四种行份与四种列份就能搭出十六个等可能的小格。",
          math: [
            tex`p_{${j + 1}}=\frac{${j < 2 ? 3 : 1}}4\cdot\frac{${j % 2 ? 1 : 3}}4=\frac{${weights[j]}}{16}`,
            tex`E_{${j + 1}}=556\cdot\frac{${weights[j]}}{16}=${e[j]}`,
          ],
          result: `${names[j]}占 ${weights[j]} 份，每份平均 34.75 粒，期望为 ${e[j]} 粒。理论份额事先给定，不随样本调动。`,
          figure: tiles(
            "前三行代表黄，前三列代表圆。每个方块是一份理论概率，橙色标出要数的份额。",
            4,
            grid.map((i) => cell(names[i], i === j ? "orange" : "gray")),
          ),
        },
        {
          title: "每格用自己的分母",
          why: "用观察数减期望数看偏离方向，再把差平方除以本格的期望。四格期望都大于 5，四类的比较不扣两类才用的半格。",
          math: tex`q_{${j + 1}}=\frac{(${o[j]}-${e[j]})^2}{${e[j]}}`,
          result: `${names[j]}比预期${d[j] > 0 ? "多" : "少"} ${Math.abs(d[j])} 粒，贡献约 ${fmt(fit.parts[j], 5)}。各行带符号的差合计为 0。`,
          figure: table(
            "理论数不要取整。最后一列保留五位小数以内，合计使用原精度。",
            ["表型", "观察数", "期望", "差", "贡献"],
            names.map((name, i) => [
              cell(name, i === j ? "orange" : "gray"),
              o[i],
              e[i],
              signedText(d[i]),
              fmt(fit.parts[i], 5),
            ]),
            { index: 2 },
          ),
        },
        {
          title: "找出贡献最大的格子",
          why: "相差同样多的粒数，对理论上少见的种子更出乎意料。柱子按平方再除以期望后的数值画，长短已经不表示实际粒数。",
          math: tex`\chi^2=q_1+q_2+q_3+q_4\approx ${fmt(fit.stat, 6)}`,
          result: `${which.join("、")}的贡献最大，约 ${fmt(largest, 5)}。所选${names[j]}占总量的 ${pct(fit.parts[j] / fit.stat, 2)}，不能用单格代替整体。`,
          figure: bars(
            "按原表型顺序比较各项，橙色始终跟随所选格。",
            fit.parts.map((x, i) => row(names[i], x, i === j ? "orange" : "blue", fmt(x, 5))),
          ),
        },
        {
          title: "四格只作一次判断",
          why: "假定各粒独立，四个概率都事先给定。总数固定，填完三格便能补出末格，所以用三个自由度看 5% 右尾。",
          math: tex`\nu=4-1=3,\quad P=\Pr(\chi^2_3\ge\chi^2_{\rm obs})`,
          result: `${pText(fit.p)}。${fit.p <= 0.05 ? "点落入右侧拒绝域，有证据认为至少一类概率偏离预测。" : "点在临界值左侧，资料与预测相容，仍不能证明四类概率恰好如此。"}`,
          figure: chiScale(fit.stat, 3, 0.05),
        },
      ];
    },
    check: {
      question: "某次调查按事前给定的四类概率拟合。甲类预期 80 实见 86，乙类预期 20 实见 16。哪一格贡献更大？",
      answers: ["乙类", "甲类", "两格一样"],
      correct: 0,
      feedback: [
        "乙类贡献为 16÷20＝0.8，大于甲类的 36÷80＝0.45。",
        "甲类虽然多了 6 个，较大的期望会降低同等偏差的分量。",
        "比较时分子、分母都不同，要分别折算后再比。",
      ],
    },
  },
  "C13-U04": {
    block: 1,
    title: "锁住行列合计，再移动一格",
    setup:
      "保留表 13.2 的 500 人、300 名吸烟者和 55 名患者。改变左上格，沿行列找出被牵动的另外三格，再比较观察与独立假设。",
    controls: [
      dial("吸烟且患病", 0, 55, 1, 50, "人"),
      pick("追踪交叉格", ["吸烟患病", "吸烟未病", "不吸烟患病", "不吸烟未病"]),
      pick("算法", ["直接计算", "半格校正"]),
    ],
    compare: { label: "两行患病率相同", values: [33, 0, 0] },
    frames: ([a, j, correct]) => {
      const rows = ["吸烟", "不吸烟"],
        cols = ["患病", "未患病"];
      const labels = rows.flatMap((r) => cols.map((c) => r + c));
      const o = [a, 300 - a, 55 - a, 145 + a],
        t = table2x2(o, !!correct),
        e = t.expected;
      const d = o.map((x, i) => x - e[i]),
        r = j < 2 ? 300 : 200,
        c = j % 2 ? 445 : 55;
      const h = Math.max(0, Math.abs(d[j]) - (correct ? 0.5 : 0));
      return [
        {
          title: "左上格改变，另外三格跟着动",
          why: "一人只记一次。第一行合计固定为 300，第一列合计固定为 55，分别减掉左上格可补出右上和左下。最后由第二行合计补齐右下。",
          math: [tex`O_{12}=300-${a}=${o[1]}`, tex`O_{21}=55-${a}=${o[2]},\quad O_{22}=200-${o[2]}=${o[3]}`],
          result: `选中的${labels[j]}有 ${o[j]} 人。向右核对行和为 ${r}，向下核对列和为 ${c}，总数保持 500。`,
          figure: cross("表内是实际人数，橙色格随追踪选项移动。", rows, cols, o, [j]),
        },
        {
          title: "假定两行共享列比例",
          why: "若是否吸烟不改变患病概率，两行都应用全体的患病比例 55/500，未患病则用余下的 445/500。用所在行人数乘相应比例得到期望。",
          math: tex`E_{${j < 2 ? 1 : 2}${(j % 2) + 1}}=${r}\times\frac{${c}}{500}=${e[j]}`,
          result: `${labels[j]}预期 ${e[j]} 人。四个理论数中最小的是 22，均超过 5。只动左上格的观察数时，边际不变，整张期望表也不变。`,
          figure: cross("与上一步对准同一个交叉格。这张表表示独立时的平均人数。", rows, cols, e, [j]),
        },
        {
          title: "沿对角线追踪偏差",
          why: "每行两格的观察数和期望用的是同一个行和，偏差必定互相抵消。每列也是这样，所以左上与右下同向，另外两格反向。",
          math: tex`d_{11}=d_{22}=${a}-33=${d[0]},\quad d_{12}=d_{21}=${-d[0]}`,
          result:
            d[0] === 0
              ? "四根柱都回到零点，观察表正好等于期望表。"
              : `${labels[j]}偏差为 ${signedText(d[j])} 人。四个绝对差都是 ${Math.abs(d[j])} 人，却只剩一格能自由变化。`,
          figure: bars(
            "零点两侧分列超出和不足的部分，顺序为先读第一行再读第二行。",
            d.map((x, i) => row(labels[i], x, direction(x))),
          ),
        },
        {
          title: "读出四份贡献",
          why: `${correct ? "每格先把绝对差减半格，最低取零，再平方。" : "先把各格偏差平方，避免正负相消。"}用本格理论人数作分母，少见格子的同样偏差会得到更大的分量。`,
          math: [tex`q=\frac{${h}^2}{${e[j]}}`, tex`\chi^2=\sum_{i,j}q_{ij},\qquad \nu=(2-1)(2-1)=1`],
          result: `${labels[j]}这一格贡献约 ${fmt(t.parts[j], 5)}，四格合计约 ${fmt(t.stat, 5)}。${h ? "理论数最小的不吸烟患病格贡献最大。" : "本次各格贡献均为零。"}`,
          figure: table(
            "橙色行名对应追踪格。平方前一列已按所选算法处理。",
            ["交叉格", "观察数", "期望", "平方前", "贡献"],
            labels.map((v, i) => [cell(v, i === j ? "orange" : "gray"), o[i], e[i], h, fmt(t.parts[i], 5)]),
            { index: 1 },
          ),
        },
        {
          title: "把检验结论放回调查",
          why: "若不同受访者独立，可在一个自由度下用右尾概率判断关联。再用各行自己的实际患病率描述方向，调查中的其他差异仍可能影响结果。",
          math: [
            tex`\hat p_1=\frac{${a}}{300},\quad\hat p_2=\frac{${o[2]}}{200}`,
            tex`P=\Pr(\chi^2_1\ge\chi^2_{\rm obs})`,
          ],
          result: `两行实际患病率约为 ${pct(a / 300, 2)} 和 ${pct(o[2] / 200, 2)}。${pText(t.p)}，在 5% 水平${t.p <= 0.05 ? "有证据提示两属性关联，不能由此断定因果。" : "证据不足以认定有关联。"}`,
          figure: bars(
            "柱长表示行内百分比，合并值 11% 是构造独立期望时的参照。",
            [a / 300, o[2] / 200, 0.11].map((v, i) => row([...rows, "合并"][i], v * 100, tones[i], pct(v, 2))),
            30,
          ),
        },
      ];
    },
    check: {
      question: "一张记录花色和花形的 2×2 表已经锁定行和与列和。左上格增加 2 朵，四格仍可行时，右下格怎么变？",
      answers: ["减少 2 朵", "增加 2 朵", "保持不变"],
      correct: 1,
      feedback: [
        "右上和左下各要少 2 朵，右下再少会使第二行合计变小。",
        "先用第一列合计推出左下少 2 朵，第二行要补回这 2 朵。",
        "若右下不变，第二行和第二列就都无法维持原合计。",
      ],
    },
  },
  "C13-U05": {
    block: 0,
    title: "两张四格表，两种抽法",
    setup:
      "先在表 13.5 的 39 个不一致对象间调换方向，再到品茶题改变分对的杯数。看清谁和谁配对，分别找出可以重新分派的符号或杯位。",
    controls: [
      dial("仅甲阳性", 0, 39, 1, 23, "人"),
      dial("首类判对", 0, 4, 1, 3, "杯"),
      pick("品茶问题", ["是否猜得更准", "任一方向关联"]),
    ],
    compare: { label: "两法分歧大，八杯全对", values: [33, 4, 0] },
    frames: ([b, x, two]) => {
      const c = 39 - b,
        obs = [56, b, c, 5],
        mm = mcnemar(b, c);
      const paired = signTails(b, c);
      const ways = seq(5).map((k) => Math.round(choose(4, k) * choose(4, 4 - k)));
      const included = ways.map((w, k) => (two ? w <= ways[x] : k >= x));
      const extreme = sum(ways.filter((_, k) => included[k])),
        p = extreme / 70;
      return [
        {
          title: "同一人同时决定行和列",
          why: "甲法的结果定行，乙法的结果定列，每人贡献一个交叉格。主对角线上的两次判断一致，只有右上和左下两格会拉开阳性总数。",
          math: [tex`n_A=56+${b}=${56 + b},\quad n_B=56+${c}=${56 + c}`, tex`n_A-n_B=${b}-${c}=${b - c}`],
          result: `共同阳性 56 人，共同阴性 5 人。仅甲阳性 ${b} 人，仅乙阳性 ${c} 人，甲的阳性数减乙得 ${signedText(b - c)} 人。`,
          figure: cross(
            "沿主对角线读一致人数，两格橙色记录相反方向。",
            ["甲阳", "甲阴"],
            ["乙阳", "乙阴"],
            obs,
            [1, 2],
          ),
        },
        {
          title: "只给不一致的对象重新定方向",
          why: "若各对独立且两个方向等可能，固定不一致总数后，仅甲阳性的个数像 39 次公平投币。McNemar 的近似量也只用这两格，双侧精确值可直接数符号排法。",
          math: [
            tex`\chi^2=\frac{(${b}-${c})^2}{39},\quad X\sim B(39,1/2)`,
            tex`P_{\rm exact}=\frac{${paired.extreme}}{2^{39}}`,
          ],
          result: `图中分界与 19.5 对照。未校正卡方量约 ${fmt(mm.stat, 4)}，近似 ${pText(mm.p!)}。精确 ${pText(mm.exact!)}，在 5% 水平${mm.exact! <= 0.05 ? "有" : "没有充分"}证据表明阳性率不同，准确性还要另查。`,
          figure: {
            kind: "parts",
            caption: "每条只放 39 人。前一段是仅甲阳性，后一段是仅乙阳性。",
            max: 39,
            rows: [
              {
                label: "观察数",
                parts: [b, c].flatMap((n, i) =>
                  n ? [row(i ? "仅乙" : "仅甲", n, i ? "purple" : "green")] : [],
                ),
              },
              { label: "等机会", parts: [row("仅甲", 19.5), row("仅乙", 19.5, "purple")] },
            ],
          },
        },
        {
          title: "换到八个杯位",
          why: "品茶题给两种制法各四杯，还规定恰好圈四杯为第一类。这里只作一次判断，行是真实类别，列是判断类别。两套合计固定使左上一个数决定整表。",
          math: [
            tex`O=\begin{pmatrix}${x}&${4 - x}\\${4 - x}&${x}\end{pmatrix}`,
            tex`E_{ij}=\frac{4\times4}{8}=2`,
          ],
          result: `上排猜对 ${x} 杯，下排也猜对 ${x} 杯，共 ${2 * x} 杯。每格期望只有 2，适合固定边际用 Fisher 精确法。`,
          figure: tiles(
            "上排真实第一类，下排真实第二类。每格一杯，字是判断类别，绿色为判对。",
            4,
            seq(8).map((i) => {
              const first = i < 4 ? i < x : i - 4 < 4 - x;
              return cell(first ? "判一" : "判二", first === i < 4 ? "green" : "orange");
            }),
          ),
        },
        {
          title: "一张表有多少种圈法",
          why: "若完全靠猜，从八个杯位圈四个的每种选法等可能。恰有 k 杯来自第一类时，还要从第二类圈足余下的杯数。两批选择互相搭配，选法数相乘。",
          math: [tex`M=\binom84=70`, tex`m_{${x}}=\binom4{${x}}\binom4{${4 - x}}=${ways[x]}`],
          result: `当前左上格为 ${x}，整张表占 ${ways[x]}/70。五行选法数共 ${sum(ways)}，每一行对应一种可行的四格表。`,
          figure: table(
            "横读两个真实类别中各圈几杯，最后一列数具体的杯位选法。",
            ["左上 k", "一类圈", "二类圈", "选法数"],
            ways.map((w, k) => [cell(k, k === x ? "orange" : "gray"), k, 4 - k, w]),
            { index: 1 },
          ),
        },
        {
          title: "先定问题，再合并极端表",
          why: two
            ? "双侧用每张表本身的概率判断极端程度。把选法数不超过观察表的各行都计入，一般的表不能直接把单侧值翻倍。"
            : "若事先只问是否猜得更准，左上越大才越有利。把观察到的这一格及其右方所有格的选法相加，不能漏掉全对的可能。",
          math: [two ? tex`P=\Pr(m_X\le m_{${x}})` : tex`P=\Pr(X\ge ${x})`, tex`P=\frac{${extreme}}{70}`],
          result: `橙色合计 ${extreme} 种，${pText(p)}。按 5% 水平，${p <= 0.05 ? "有" : "没有充分"}证据支持${two ? "判断与制法有关联。" : "辨别优于随机猜测。"}`,
          figure: bars(
            "横条长度是选法数，橙色行才放入本次尾概率。",
            ways.map((w, k) => row(`左上为 ${k}`, w, included[k] ? "orange" : "gray")),
          ),
        },
      ];
    },
    check: {
      question:
        "同一批独立样本交给两台设备各判一次合格与否。只有 7 件的判断不同，要精确比较合格率，应重新分配什么？",
      answers: ["这 7 件的分歧方向", "所有样本的设备编号", "两台设备共同合格的件数"],
      correct: 0,
      feedback: [
        "固定 7 件后，每件只剩哪台判合格这一种方向选择，可按二项模型计算。",
        "设备判断在同一件样本内成对，打散会丢掉这种依赖。",
        "共同合格会同时给两台设备加一，无法改变两台的差额。",
      ],
    },
  },
  "C13-U06": {
    block: 1,
    title: "边际都对，四格还能偏吗",
    setup:
      "把教材例 13.10 的 280 个观察按体色和翅型交叉排列。切换行列合计并挪动右下格，分别追踪单格贡献和三个不同的问题。",
    controls: [
      pick("行列合计", ["教材例 13.10", "两边均三比一", "第一行增至 230"]),
      dial("右下格", 5, 36, 1, 25, "个"),
    ],
    compare: { label: "边际相符，联合偏离", values: [1, 30] },
    frames: ([m, d]) => {
      const [r, c] = [
        [217, 213],
        [210, 210],
        [230, 210],
      ][m];
      const o = [r + c - 280 + d, 280 - c - d, 280 - r - d, d],
        joint = fitRatio(o, [9, 3, 3, 1]);
      const tests = [
        fitRatio([r, 280 - r], [3, 1], true),
        fitRatio([c, 280 - c], [3, 1], true),
        table2x2(o, true),
      ];
      const names = ["体色为三比一", "翅型为三比一", "两性状独立"];
      const alerts = names.filter((_, i) => tests[i].p <= 0.05 / 3);
      const labels = ["色1翅1", "色1翅2", "色2翅1", "色2翅2"];
      return [
        {
          title: "沿表边先看两个比例",
          why: "联合比例 9∶3∶3∶1 要求两个方向各为 3∶1，还要求两性状独立。先合并每行、每列，看它们能否分别给出三份和一份。",
          math: tex`280\times(3/4,1/4)=(210,70)`,
          result: `体色两行合计 ${r}、${280 - r}，翅型两列合计 ${c}、${280 - c}。${r === 210 && c === 210 ? "两套比例都吻合，仍须看格内的搭配。" : "右下格再移动也不会改变这两套合计。"}`,
          figure: cross(
            "行列合计固定后，橙色格一动，另外三格同步补差。",
            ["体色1", "体色2"],
            ["翅型1", "翅型2"],
            o,
            [3],
          ),
        },
        {
          title: "固定四类预测，拆开总量",
          why: "先用同一组理论数 157.5、52.5、52.5、17.5。观察减期望保留方向，平方后除以各自期望得到份额。四项能加回总量，彼此却受总数约束。",
          math: [tex`q_i=(O_i-E_i)^2/E_i`, tex`\chi^2=\sum q_i\approx ${fmt(joint.stat, 5)},\quad \nu=3`],
          result: `右下格偏差 ${signedText(d - 17.5)}，贡献约 ${fmt(joint.parts[3], 4)}。整体 ${pText(joint.p)}，在 5% 水平${joint.p <= 0.05 ? "提示联合比例有偏离。" : "未发现充分的联合偏离证据。"}`,
          figure: bars(
            "柱长表示同一个卡方量的份额，标签末尾给出偏差方向。",
            joint.parts.map((v, i) =>
              row(labels[i] + symbol(o[i] - joint.expected[i]), v, tones[i], fmt(v, 5)),
            ),
          ),
        },
        {
          title: "只问独立时，重算格内预期",
          why: "检验独立性时允许两个边际比例由数据决定。把实测行和乘列和再除以总数，得到另一张期望表。边际正好符合三比一时，两张预测才会一致。",
          math: [
            tex`E^{\rm fit}_{11}=280\times9/16=157.5`,
            tex`E^{\rm ind}_{11}=\frac{${r}\times${c}}{280}=${tests[2].expected[0]}`,
          ],
          result: `左上格实有 ${o[0]} 个，按独立性预期 ${tests[2].expected[0]} 个。${m === 1 ? "两列期望相同也不保证观察值相符。" : "两套预期有别，不能沿用原来按固定比例算出的四个贡献。"}`,
          figure: table(
            "同一行对照两套期望。固定比例用题设，独立性用样本边际。",
            ["格子", "观察数", "固定比例", "独立"],
            labels.map((s, i) => [s, o[i], joint.expected[i], cell(fmt(tests[2].expected[i], 4), "blue")]),
          ),
        },
        {
          title: "给三个问题各留一次判断",
          why: "两个边际各有两类，独立表锁住边际后也只剩一格自由。三项各用一个自由度，绝对差扣半格并以零为下限。若事先合控 5% 误报风险，可将限额均分。",
          math: [tex`\alpha_*=\frac{0.05}{3}\approx0.01667`, tex`\nu_1=\nu_2=\nu_3=1`],
          result: `${alerts.length ? `按分项门槛拒绝“${alerts.join("”和“")}”的假设。` : "三项均未达到分项门槛。"}这里分开的是三个问题，三个校正量无须加回原来的总量。`,
          figure: table(
            "每行单独与同一个分项门槛比较。橙色表示该项达到门槛。",
            ["检验", "校正 χ²", "右尾", "判断"],
            tests.map((t, i) => [
              names[i],
              fmt(t.stat, 5),
              pText(t.p),
              cell(t.p <= 0.05 / 3 ? "拒绝" : "未拒绝", t.p <= 0.05 / 3 ? "orange" : "gray"),
            ]),
          ),
        },
      ];
    },
    check: {
      question:
        "某批果实的颜色和形状都各有一半，实际只见红圆和黄长两种，红长和黄圆均未出现。哪个问题最能解释这种现象？",
      answers: ["颜色是否各半", "形状是否各半", "两个属性是否独立"],
      correct: 2,
      feedback: [
        "红黄计数已各占一半，合并形状会漏掉搭配信息。",
        "圆长计数也已各占一半，形状的单独比例看不见空格。",
        "若两者独立，四种搭配各应占四分之一。保留交叉格才能发现缺少的搭配。",
      ],
    },
  },
  "C13-U07": {
    block: 1,
    title: "十袋种子各投一票",
    setup:
      "例 13.11 每袋抽 200 粒，记录十袋各有多少粒发芽。移动比较基准或更改第十袋的读数，观察相等项和双侧尾区怎样一起变化。",
    controls: [dial("比较基准", 168, 184, 1, 180, "粒"), dial("第十袋发芽数", 168, 190, 1, 181, "粒")],
    compare: { label: "第十袋正好压线", values: [180, 180] },
    frames: ([ref, last]) => {
      const data = signs.map((x, i) => (i === 9 ? last : x)),
        d = data.map((x) => x - ref),
        s = signed(d);
      const { n, m, bins, extreme, total } = signTails(s.plus, s.minus);
      const tail = bins.filter((v) => v.k <= m);
      return [
        {
          title: "比较的是每袋计数",
          why: "袋是独立取样的单位。一袋即使抽了两百粒，在这个中位数问题里也只提供一次读数。把基准放在同一条数轴上，向右是多，向左是少。",
          math: tex`\xi_0=${ref},\qquad \frac{${ref}}{200}=${ref / 200}`,
          result: `基准相当于每袋 ${pct(ref / 200)} 的种子发芽。第十袋有 ${last} 粒发芽，${last === ref ? "点落在基准线上。" : `在基准线${last > ref ? "右" : "左"}边 ${Math.abs(last - ref)} 粒处。`}`,
          figure: line(
            "横轴为每袋发芽粒数，同样的粒数仍各画一个点。",
            166,
            192,
            data.map((x, i) => row(`袋${i + 1}`, x, direction(d[i]))),
            [row("基准", ref, "orange")],
          ),
        },
        {
          title: "每袋只记一个方向",
          why: "各袋都减同一个基准。正差记加号，负差记减号，相等的袋子保留编号但不给任何一边投票。相差一粒与十粒的权重相同。",
          math: [tex`d_{10}=${last}-${ref}=${last - ref}`, tex`n=n_++n_-=${s.plus}+${s.minus}=${n}`],
          result: `数出 ${s.plus} 正、${s.minus} 负、${s.ties} 零。有效样本为 ${n} 袋，较少一边有 ${m} 票。`,
          figure: tiles(
            "从左到右按袋号读。灰色零差退出后面的概率计算。",
            5,
            d.map((v, i) => cell(`${i + 1}袋 ${symbol(v)}`, direction(v))),
          ),
        },
        {
          title: "数一数有多少串符号",
          why: "发芽数取整数，要另假定排除相等后正负机会各半。若各袋独立，正号总数 X 恰好为 k 时，只需选出它们占据的 k 个位置，其余全是负号。",
          math: [
            tex`\Pr(X=k)=\binom{${n}}k\,2^{-${n}}`,
            tex`\binom{${n}}{${m}}=${tail[m].ways},\quad 2^{${n}}=${total}`,
          ],
          result: `共有 ${total} 种等可能的符号串。正号不超过 ${m} 个时，从 0 个起逐行数，共 ${sum(tail.map((v) => v.ways))} 种。`,
          figure: table(
            "只列较少一端。正号和负号数合起来始终等于有效袋数。",
            ["正号 k", "负号", "排法数", "总排法"],
            tail.map((v) => [v.k, n - v.k, cell(v.ways, "blue"), total]),
          ),
        },
        {
          title: "两边都算，中心只算一次",
          why: "双侧问题既看正号过少也看负号过少。每根柱是一种正号数，柱高是排法数。把两端所有至少这样失衡的排法合起来，再除以总排法数。",
          math: [tex`P=\Pr\bigl(\{X\le ${m}\}\cup\{X\ge ${n - m}\}\bigr)`, tex`P=\frac{${extreme}}{${total}}`],
          result: `橙色共 ${extreme} 种，${pText(extreme / total, true)}。${2 * m === n ? "中间一柱在两端重合，只算一次。" : ""}按 5% 水平${extreme / total <= 0.05 ? "有" : "没有充分"}证据说明两方向失衡。合计发芽率是否达标还需另问。`,
          figure: bars(
            "按正号个数从小到大排列，橙色柱的排法数计入双侧概率。",
            bins.map((v) => row(`${v.k} 个正号`, v.ways, v.tail ? "orange" : "gray")),
          ),
        },
      ];
    },
    check: {
      question:
        "八个独立班级分别与一个基准比较，五个高、一个低、两个相等。假定非零方向等可能，哪几种正号数要计入双侧尾区？",
      answers: ["只有 1 和 5", "0、1、5、6", "0、1、7、8"],
      correct: 1,
      feedback: [
        "还要算上六个方向完全一致的两种更极端情形。",
        "两项相等不计票，六票中较少一边有一票，正号至多一票或至少五票都应计入。",
        "相等的班级没有方向，最多只有六个正号。",
      ],
    },
  },
  "C13-U08": {
    block: 1,
    title: "十五个编号，多少个方向",
    setup:
      "例 13.12 中每个编号都有运动前后两次心率记录，单位为次/分钟。改动第 5 或第 10 对的后测并反转相减方向，观察哪些符号和结论会变。",
    controls: [
      dial("第 5 对后测", 68, 80, 1, 72, "次/分钟"),
      dial("第 10 对后测", 70, 78, 1, 74, "次/分钟"),
      pick("相减顺序", ["前减后", "后减前"]),
    ],
    compare: { label: "同一批改用后减前", values: [72, 74, 1] },
    frames: ([fifth, tenth, reverse]) => {
      const before = HR[0],
        after = HR[1].map((x, i) => (i === 4 ? fifth : i === 9 ? tenth : x));
      const [left, right] = reverse ? [after, before] : [before, after];
      const d = left.map((x, i) => x - right[i]),
        s = signed(d);
      const up = reverse ? s.plus : s.minus,
        down = reverse ? s.minus : s.plus;
      const { n, m, bins, extreme, total } = signTails(s.plus, s.minus);
      const zero = d.flatMap((x, i) => (!x ? [i + 1] : []));
      return [
        {
          title: "按编号对齐两次读数",
          why: "同一头猪的前后心率可以相关。沿同一行取两次读数，先抵消这个对象原来偏高或偏低的部分。独立性要求放在不同对象之间。",
          math: [
            reverse ? tex`d_i=x_{i,\rm post}-x_{i,\rm pre}` : tex`d_i=x_{i,\rm pre}-x_{i,\rm post}`,
            tex`d_{10}=${left[9]}-${right[9]}=${d[9]}`,
          ],
          result: `30 次读数只能组成 15 对。第 5 对的差是 ${signedText(d[4])}，第 10 对的差是 ${signedText(d[9])} 次/分钟。`,
          figure: table(
            "前后两列一直按时间排列，改变相减顺序只会改变差值列。",
            ["编号", "运动前", "运动后", reverse ? "后减前" : "前减后"],
            before.map((x, i) => [i + 1, x, after[i], cell(signedText(d[i]), direction(d[i]))]),
          ),
        },
        {
          title: "把正负翻译成实际升降",
          why: reverse
            ? "用后测减前测，正号表示后来升高。把差只留方向，运动后多一次或多十次都只记一票。"
            : "用前测减后测，负号才表示后来升高。每一对的差只留方向，下降幅度再大也只记一票。",
          math: tex`(n_+,n_-,n_0)=(${s.plus},${s.minus},${s.ties})`,
          result: `无论选哪种减法，实际升高 ${up} 对、下降 ${down} 对、相等 ${s.ties} 对。${zero.length ? `编号 ${zero.join("、")} 的零差没有方向。` : "这一批没有零差。"}`,
          figure: tiles(
            "每格依次写编号、差的符号和真实变化，核对升降时要先读相减顺序。",
            5,
            d.map((x, i) =>
              cell(
                `${i + 1} ${symbol(x)}${after[i] > before[i] ? "升" : after[i] < before[i] ? "降" : "平"}`,
                direction(x),
              ),
            ),
          ),
        },
        {
          title: "减去持平的对数",
          why: "零差不参加投票。若各对独立且两个方向机会相同，每个有效对就像投一次公平硬币，正号总数 X 服从二项分布。",
          math: [tex`n=15-${s.ties}=${n}`, tex`X\sim B(${n},1/2),\quad m=\min(${s.plus},${s.minus})=${m}`],
          result: `下条带只剩 ${n} 对。较少的方向有 ${m} 对，分母是 ${total} 种符号排列。反转减法只交换正负两段。`,
          figure: {
            kind: "parts",
            caption: "上条保留全部配对，下条去掉相等对。每段长按配对个数画。",
            max: 15,
            rows: [
              {
                label: "原记录",
                parts: [
                  row("正差", s.plus),
                  row("负差", s.minus, "purple"),
                  ...(s.ties ? [row("相等", s.ties, "gray")] : []),
                ],
              },
              { label: "有效对", parts: [row("正差", s.plus), row("负差", s.minus, "purple")] },
            ],
          },
        },
        {
          title: "把互为镜像的两尾配起来",
          why: "事先问的是两个方向有没有失衡。正号很少和负号很少同样极端，把正号数互补的两列并排读，逐行相加再除以全部排法。",
          math: [tex`P=\Pr(X\le ${m})+\Pr(X\ge ${n - m})`, tex`P=\frac{${extreme}}{2^{${n}}}`],
          result: `${pText(extreme / total, true)}。在 5% 水平${extreme / total <= 0.05 ? "有证据表明方向失衡，运动后升高更常见。" : "尚不足以断言两个方向失衡。"}双侧概率不随减法方向改变，也无法给出平均升幅。`,
          figure: table(
            "左、右两尾各数一次。正号个数互补的两种情形有一样多的排法。",
            ["左尾正号", "排法", "右尾正号", "排法", "本行合计"],
            bins
              .slice(0, m + 1)
              .map((v) => [v.k, v.ways, n - v.k, bins[n - v.k].ways, cell(2 * v.ways, "orange")]),
          ),
        },
      ];
    },
    check: {
      question:
        "同一株苗在两天的高度为 13 和 17 厘米，另一株两天都是 12 厘米。固定用第一天减第二天，这两株给符号检验几票？",
      answers: ["一正一负", "两个负号", "只有一个负号"],
      correct: 2,
      feedback: [
        "第二株相等，不能把它补作正号。",
        "第一株差为负，第二株差为零，零没有升降方向。",
        "第一株给出 −4，记一票负号。第二株原记录保留，计算方向时剔除。",
      ],
    },
  },
  "C13-U09": {
    block: 2,
    title: "八块地只排一条队",
    setup:
      "从课文两组玉米产量出发，改动 A3 或 B2 地块的收成。看组名怎样随产量移动，再找出和当前秩和一样偏或更偏的分组。",
    controls: [
      dial("A3 产量", 660, 760, 1, 693, "千克/亩"),
      pick("B2 产量（千克/亩）", ["740.88", "700.14", "680", "780"]),
    ],
    compare: { label: "A1 与 B2 并列", values: [693, 1] },
    frames: ([a3, mode]) => {
      const a = yields[0].map((v, i) => (i === 2 ? a3 : v)),
        b = yields[1].map((v, i) => (i === 1 ? [740.88, 700.14, 680, 780][mode] : v));
      const t = rankSumExact(a, b),
        data = a.concat(b);
      const order = data
        .map((v, i) => ({
          v,
          id: `${i < 4 ? "A" : "B"}${1 + (i % 4)}`,
          rank: t.r[i],
          tone: (i < 4 ? "green" : "purple") as Tone,
        }))
        .sort((u, v) => u.v - v.v);
      const tied = order.find((o, i) => i > 0 && o.v === order[i - 1].v);
      const distance = Math.abs(t.w - t.center);
      const distances = t.values.map((w) => Math.abs(w - t.center));
      const bins = [...new Set(distances)]
        .sort((x, y) => x - y)
        .map((v) => ({ v, n: distances.filter((d) => d === v).length }));
      const cutoff = bins.find(({ v }) => distances.filter((x) => x >= v).length / t.values.length <= 0.05);
      return [
        {
          title: "先找两组在哪儿交错",
          why: "A 组和 B 组各有四块不同的地，没有一一配对。把两组产量放在同一数轴上，可以看见一个值要跨过哪些地块才会改变名次。",
          math: tex`N=n_A+n_B=4+4=8`,
          result: `从低到高是 ${order.map((v) => v.id).join("、")}。B2 收成 ${b[1]} 千克/亩，严格低于它的有 ${data.filter((x) => x < b[1]).length} 块地。`,
          figure: line(
            "横轴为千克/亩。绿色 A 组无杂草，紫色 B 组有少量杂草，数字保留地块号。",
            630,
            790,
            order.map((v) => row(v.id, v.v, v.tone)),
          ),
        },
        {
          title: "占了哪几个位置",
          why: "从最小的产量开始发名次，两组共用同一套秩。并列者占据相邻位置，各取这些位置的平均数，分回去的总分不变。",
          math: tex`r_{\rm B2}=1+${data.filter((x) => x < b[1]).length}+\frac{${data.filter((x) => x === b[1]).length}-1}{2}=${t.r[5]}`,
          result: tied
            ? `产量 ${tied.v} 的地块并列，分别拿到秩 ${tied.rank}。同产量的两个地块都保留。`
            : `没有并列，位置号就是秩。A3 领到 ${t.r[2]}，B2 领到 ${t.r[5]}。`,
          figure: table(
            "按产量升序读，地块号跟着原数走。最后一列才是分给每块地的秩。",
            ["位置", "地块", "千克/亩", "秩"],
            order.map((v, i) => [i + 1, cell(v.id, v.tone), v.v, cell(v.rank, v.tone)]),
          ),
        },
        {
          title: "按原组把名次收回",
          why: "拿到秩后再按组相加。若一开始各组各排四名，两组必然都得 10 分。合排后，分配给两组的总分固定，分给哪组多少才有比较意义。",
          math: [tex`W_A=${t.r.slice(0, 4).join("+")}=${t.w}`, tex`W_B=${t.r.slice(4).join("+")}=${t.other}`],
          result: `核对两组秩和 ${t.w}＋${t.other}＝36。原始秩和都减去 1＋2＋3＋4＝10 后，平移量 U 分别为 ${t.w - 10} 和 ${t.other - 10}。`,
          figure: {
            kind: "parts",
            caption: "每条分四段，按原地块编号列出该地块拿到的名次，条长是原始秩和。",
            max: 26,
            rows: ["A", "B"].map((g, i) => ({
              label: `${g} 组`,
              parts: t.r.slice(i * 4, i * 4 + 4).map((x, j) => row(`${g}${j + 1}`, x, tones[j])),
            })),
          },
        },
        {
          title: "把秩和放回分组中心",
          why: "若各块独立且两组同分布，组名可以交换。每块的平均秩为 36 除以 8，任选四块的秩和因此围绕 18 波动。比较双侧偏离时要看离中心多远。",
          math: [tex`E_0(W_A)=4\times\frac{36}{8}=18`, tex`|W_A-18|=|${t.w}-18|=${distance}`],
          result: `A 组秩和为 ${t.w}，B 组为 ${t.other}，都离中心 ${distance}。用平移后的 U 看时中心也要减 10。`,
          figure: line(
            "横轴为原始秩和，中央线标出随机分组的期望。两点互为镜像。",
            9,
            27,
            [row("A 组", t.w), row("B 组", t.other, "purple")],
            [row("中心", 18, "gray")],
          ),
        },
        {
          title: "重分八块地，数两端",
          why: "从八个地块编号中选四个给 A 组，其余给 B 组。即使有同秩，地块编号仍然不同。将距中心至少和当前一样远的分法计入双侧概率。",
          math: [tex`\binom84=70`, tex`P=\Pr(|W_A-18|\ge ${distance})=\frac{${t.extreme}}{70}`],
          result: `${pText(t.p, true)}。${cutoff ? `本批秩离中心至少 ${cutoff.v} 才达到 5% 水平。` : "本批并列使最极端的分法也多于 5%。"}${t.p <= 0.05 ? "有证据提示两组分布不同。" : "暂不能据此判断两组分布有差异。"}`,
          figure: bars(
            "相同距离的左右两端合并画一根柱，橙色柱的分法数进入分子。",
            bins.map((v) => row(`距离 ${v.v}`, v.n, v.v >= distance ? "orange" : "gray")),
          ),
        },
      ];
    },
    check: {
      question:
        "甲、乙两组独立记录各三个。合排后甲的两个并列值同占第 2、3 位，另一个在第 6 位。甲的原始秩和是多少？",
      answers: ["11", "5", "10"],
      correct: 0,
      feedback: [
        "两个并列值各取 2.5，加上第 6 秩共得 11。",
        "从 11 扣去 1＋2＋3 后才得到 5，那是平移后的 U。",
        "并列各记 2 会少掉一个名次，应把第 2 和第 3 位平分。",
      ],
    },
  },
  "C13-U10": {
    block: 0,
    title: "遮住方向排秩，再把符号送回",
    setup:
      "只取例 13.12 前五对心率，初始用运动后减运动前。改动最后两对的后测，试着造出零差、并列或一次很大的下降，观察负秩和怎样变。",
    controls: [
      dial("第 4 对后测", 47, 82, 1, 77, "次/分钟"),
      dial("第 5 对后测", 55, 91, 1, 72, "次/分钟"),
      pick("差的方向", ["后减前", "前减后"]),
    ],
    compare: { label: "第四对持平，第五对下降 16", values: [64, 58, 0] },
    frames: ([fourth, fifth, reverse]) => {
      const pre = HR[0].slice(0, 5),
        post = [...HR[1].slice(0, 3), fourth, fifth];
      const d = pre.map((x, i) => (reverse ? x - post[i] : post[i] - x));
      const t = signedRankExact(d);
      const retained = d
        .flatMap((x, i) => (x === 0 ? [] : [{ x, id: i + 1 }]))
        .map((v, i) => ({ ...v, r: t.r[i], m: Math.abs(v.x) }));
      const sorted = [...retained].sort((a, b) => a.m - b.m);
      const slots = (v: number) => {
        const first = sorted.findIndex((x) => x.m === v) + 1,
          last = sorted.filter((x) => x.m <= v).length;
        return first === last ? String(first) : `${first}–${last}`;
      };
      const tie = sorted.find((v, i) => i && v.m === sorted[i - 1].m);
      const total = sum(t.r),
        small = Math.min(t.wPlus, t.wMinus);
      const pos = retained.filter((v) => v.x > 0),
        neg = retained.filter((v) => v.x < 0);
      const sums = seq(t.total).map((mask) => sum(t.r.map((r, i) => (mask & (1 << i) ? r : 0))));
      return [
        {
          title: "一对先变成一个差",
          why: `同一编号的两次读数共享个体背景。统一用${reverse ? "前减后，负差" : "后减前，正差"}表示运动后升高。零差没有方向，先标出来，免得给它分配名次。`,
          math: [
            reverse ? tex`d_i=x_{i,\rm pre}-x_{i,\rm post}` : tex`d_i=x_{i,\rm post}-x_{i,\rm pre}`,
            tex`n=5-${t.ties}=${t.n}`,
          ],
          result: `第 5 对差为 ${signedText(d[4])} 次/分钟。五对中有 ${t.ties} 对持平，剩下 ${t.n} 对参加排序。这里没有用其余十对。`,
          figure: table(
            "沿一行相减，灰色零差保留在记录中。单位为次/分钟。",
            ["编号", "前", "后", "差", "幅度"],
            d.map((v, i) => [i + 1, pre[i], post[i], cell(signedText(v), direction(v)), Math.abs(v)]),
          ),
        },
        {
          title: "暂时遮住正负号",
          why: "取绝对值后只比较变动有多大。把非零幅度从小到大排，第一个位置给 1 分，并列的几个幅度各取所占位置的平均分，这个分数叫秩。",
          math: [
            tex`r_i=\operatorname{rank}(|d_i|)`,
            tie
              ? tex`r_{${tie.id}}=\frac{${sorted.findIndex((v) => v.m === tie.m) + 1}+${sorted.filter((v) => v.m <= tie.m).length}}{2}=${tie.r}`
              : tex`r_{${sorted[0].id}}=1,\quad r_{${sorted[t.n - 1].id}}=${t.n}`,
          ],
          result: tie
            ? `幅度 ${tie.m} 占第 ${slots(tie.m)} 位，各得秩 ${tie.r}。上升或下降相同幅度都拿相同的秩。`
            : `最小幅度 ${sorted[0].m} 来自第 ${sorted[0].id} 对，得秩 1。最大幅度 ${sorted[t.n - 1].m} 领到秩 ${t.n}。`,
          figure: table(
            "按幅度排序，保留原编号供下一步找回符号。并列时看占位区间。",
            ["原编号", "幅度", "占位", "秩"],
            sorted.map((v) => [v.id, v.m, slots(v.m), cell(v.r, "blue")]),
          ),
        },
        {
          title: "按编号找回原来的方向",
          why: "按原编号找出哪一对上升或下降。原差为正就把秩放进正差一边，原差为负就放进负差一边。符号只决定归属，两边都加正的名次。",
          math: [
            tex`W_+=${pos.length > 1 ? pos.map((v) => v.r).join("+") + "=" : ""}${t.wPlus}`,
            tex`W_-=${neg.length > 1 ? neg.map((v) => v.r).join("+") + "=" : ""}${t.wMinus}`,
          ],
          result: `${t.plus} 个正号分到 ${t.wPlus} 分，${t.minus} 个负号分到 ${t.wMinus} 分。只数符号会漏掉不同变化幅度的差别。`,
          figure: table(
            "回到原编号顺序。每行的秩只进一列，空位用短横线表示。",
            ["原编号", "原差", "正差得秩", "负差得秩"],
            retained.map((v) => [
              v.id,
              signedText(v.x),
              v.x > 0 ? cell(v.r) : "—",
              v.x < 0 ? cell(v.r, "purple") : "—",
            ]),
          ),
        },
        {
          title: "两边能否拼回总秩和",
          why: "正秩和与负秩和合在一起，每个名次恰用一次，并列取平均也保留总分。全部分数等于从 1 加到有效对数。按课文取小的一边为 T，越接近零说明秩越偏向一边。",
          math: [
            tex`W_++W_-=\frac{${t.n}\times${t.n + 1}}{2}=${total}`,
            tex`T=\min(${t.wPlus},${t.wMinus})=${small}`,
          ],
          result: `合计 ${total} 分，较小一边拿到 ${small} 分。${small === 0 ? "全部名次都落在同一个方向。" : "即使调换减法方向，较小的和仍相同。"}`,
          figure: bars(
            "柱长表示分到的名次总和。负秩和仍从零向正方向画。",
            [row("正秩和", t.wPlus), row("负秩和", t.wMinus, "purple")],
            total,
          ),
        },
        {
          title: "固定幅度，翻转所有方向",
          why: "若各对独立，且零假设下差值关于零对称，给定每个非零幅度后，两个方向机会相等。给每一对试遍正、负两种方向，列出所有组合，数出较小秩和不超过观察值的组合。",
          math: [tex`M=2^{${t.n}}=${t.total}`, tex`\Pr(T\le ${small})=\frac{${t.extreme}}{${t.total}}`],
          result: `橙格共 ${t.extreme} 个，双侧 ${pText(t.exact!, true)}。这批最多五对，即使全朝一边，双侧也至少有两种排法，达不到 5% 水平。`,
          figure: tiles(
            `每格是一种符号组合，写的是正秩和。用 ${total} 减它得负秩和，任一边至多 ${small} 分便涂橙。`,
            4,
            sums.map((v) => cell(v, Math.min(v, total - v) <= small ? "orange" : "gray")),
          ),
        },
      ];
    },
    check: {
      question: "同一方向的四个配对差是 −6、＋2、−2、0。去掉零差并给并列幅度平均秩，负秩和是多少？",
      answers: ["2", "−4.5", "4.5"],
      correct: 2,
      feedback: [
        "两个负号只是负差的个数，变化幅度还没有参加分配。",
        "负号标记这些秩属于哪边，名次本身都按正数累加。",
        "两项幅度 2 各得 1.5，幅度 6 得 3。两个负差拿到 1.5 与 3，合计 4.5。",
      ],
    },
  },
  "C13-U11": {
    block: 1,
    title: "七块地，三组名次怎样比",
    setup:
      "三组独立地块的叶色由浅到深记为 1 到 7 分，每组有两块或三块地。改动丙组首项，或把高分都记到同一上限，观察并列对总体比较的影响。",
    controls: [dial("丙组首项", 1, 7, 1, 6, "分"), dial("最高可记", 1, 7, 1, 7, "分")],
    compare: { label: "四分以上都记四分", values: [6, 4] },
    frames: ([first, cap]) => {
      const groups = [
        [1, 2],
        [3, 4, 5],
        [first, 7],
      ].map((g) => g.map((x) => Math.min(x, cap)));
      const names = ["甲", "乙", "丙"],
        sizes = groups.map((g) => g.length),
        t = kruskal(groups),
        data = groups.flat();
      const averages = t.totals.map((s, i) => s / sizes[i]),
        parts = averages.map((x, i) => sizes[i] * square(x - 4));
      const order = data
        .map((v, i) => ({ v, rank: t.r[i], group: i < 2 ? 0 : i < 5 ? 1 : 2 }))
        .sort((a, b) => a.v - b.v);
      const ties = [...new Set(data)].map((v) => data.filter((x) => x === v).length).filter((n) => n > 1);
      // With fixed group sizes and ties, all label permutations have the same correction.
      // Multiplying the weighted deviation by 24 keeps comparisons at the boundary exact.
      const score = (totals: number[]) =>
        sum(totals.map((r, i) => square(2 * r - 8 * sizes[i]) * (6 / sizes[i])));
      const observed = score(t.totals);
      const choices = seq(7).flatMap((i) => seq(i).map((j) => [j, i]));
      let extreme = 0,
        ways = 0;
      for (const a of choices)
        for (const c of choices) {
          if (c.some((i) => a.includes(i))) continue;
          const x = sum(a.map((i) => t.r[i])),
            z = sum(c.map((i) => t.r[i]));
          if (score([x, 28 - x - z, z]) >= observed) extreme++;
          ways++;
        }
      return [
        {
          title: "先让三组排在同一条队里",
          why: "叶色的深浅有先后，档位之间的距离未必相等。把七个分数合排，同分者平分所占位置的秩。所有秩仍从 1 到 7 分配出去。",
          math: tex`\bar R=\frac{1+2+\cdots+7}{7}=4`,
          result: `按当前上限记录后，${ties.length ? `有 ${ties.length} 批并列，最大一批有 ${Math.max(...ties)} 块地。` : "七个分数互不相同。"}总体名次的中心始终是 4。`,
          figure: table(
            "从浅到深读。相同分数可以来自不同组，表里的组名用于分回名次。",
            ["组", "记分", "合排秩"],
            order.map((v) => [cell(names[v.group], tones[v.group]), v.v, v.rank]),
          ),
        },
        {
          title: "按组大小分摊秩和",
          why: "乙组多一块地，直接比秩和容易把地块多误读为颜色深。先把各组秩和分别除以组大小，再看它们离共同中心有多远。",
          math: [tex`\bar R_j=\frac{R_j}{n_j}`, tex`\bar R_2=\frac{${t.totals[1]}}{3}`],
          result: `甲乙丙的秩和依次为 ${t.totals.join("、")}，平均秩约为 ${averages.map((v) => fmt(v)).join("、")}。越靠右表示整体名次越大。`,
          figure: line(
            "横轴为平均秩。对齐中心线读偏离方向，重叠的组仍各有一个点。",
            1,
            7,
            averages.map((v, i) => row(names[i], v, tones[i], fmt(v))),
            [row("全体中心", 4, "gray")],
          ),
        },
        {
          title: "把平均秩的偏离合起来",
          why: "每组平均秩离中心的差先平方，再乘这组的地块数。合计后按七个位置本来的离散程度折算。并列会压缩秩的起伏，校正系数 C 记录还剩多少。",
          math: [
            tex`H=\frac{12}{7\times8}\sum_j n_j(\bar R_j-4)^2`,
            tex`C=1-\frac{${sum(ties.map((n) => n ** 3 - n))}}{7^3-7}`,
          ],
          result:
            t.stat === null
              ? "七个分数相同，三根柱都为零。校正系数为零，不能再相除，也就没有可比较的次序。"
              : `加权平方和约 ${fmt(sum(parts), 4)}，未校正 H 约 ${fmt((sum(parts) * 12) / 56, 4)}。C 约 ${fmt(t.correction, 4)}，除以它后得到 ${fmt(t.stat, 4)}。`,
          figure: bars(
            "柱长是各组对加权平方和的贡献。C 的分子把每批并列人数的立方减去该人数后累加。",
            parts.map((x, i) => row(names[i], x, tones[i], fmt(x, 4))),
            Math.max(...parts, 1),
          ),
        },
        {
          title: "样本小，直接重排组名",
          why: "若七块地独立且在零假设下同分布，组名可以交换。先给甲选两块，再从余下五块给丙选两块，余下三块给乙。每次保留原秩，重新算三组的总偏离。",
          math:
            t.stat === null ? tex`C=0` : [tex`M=\binom72\binom52=${ways}`, tex`P=\frac{${extreme}}{${ways}}`],
          result:
            t.stat === null
              ? "每种分法下三组平均秩都是 4。此时没有可用的校正统计量，不报告检验概率。"
              : `${ways} 种分法中有 ${extreme} 种的总偏离至少这么大，${pText(extreme / ways, true)}。在 5% 水平${extreme / ways <= 0.05 ? "有组间差异证据，具体哪两组还需另作比较。" : "还不能认定三组分布有差异。"}`,
          figure:
            t.stat === null
              ? tiles(
                  "任意交换组名都只能分到相同的秩。每格代表一块地。",
                  4,
                  t.r.map((v) => cell(v, "gray")),
                )
              : bars(
                  "按原组大小重分，每种分法只计一次。并列的地块仍有不同的编号。",
                  [row("至少这样偏", extreme, "orange"), row("更靠近中心", ways - extreme, "gray")],
                  ways,
                ),
        },
      ];
    },
    check: {
      question:
        "三组独立果实只记成熟等级。甲组 8 个，秩和 64，乙组 4 个，秩和 32。只看甲、乙的平均秩，能读出什么？",
      answers: ["甲是乙的两倍", "两组平均秩相同", "乙组平均秩更高"],
      correct: 1,
      feedback: [
        "变成两倍的是总秩和，同时甲组的果观察数也正好翻倍。",
        "64 除以 8 与 32 除以 4 都得 8，这两组的平均名次相同。",
        "乙组样本少，秩和也按相同比例减少，平均秩没有提高。",
      ],
    },
  },
} satisfies Guides;
