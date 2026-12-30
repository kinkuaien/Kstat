import { choose, decision, fmt, invZ, normalPDF, pct, powerZ, seq, square, sum, zCDF } from "../stats.ts";
import type { Tail } from "../stats.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import type { Figure, Guides, Trace } from "./types.ts";

const directions: Tail[] = ["左尾", "双尾", "右尾"];
const significance = [0.01, 0.05, 0.1];
const levelChoice = () => pick("显著性水平", ["1%", "5%", "10%"], 1);
const directionChoice = () => pick("事先要问", ["是否更低", "有无变化", "是否更高"]);
const hypotheses = (i: number, ref: number) =>
  [
    tex`H_0:\mu\ge ${ref},\quad H_1:\mu<${ref}`,
    tex`H_0:\mu=${ref},\quad H_1:\mu\ne ${ref}`,
    tex`H_0:\mu\le ${ref},\quad H_1:\mu>${ref}`,
  ][i];
const cups = (n: number, k: number, first = 1): number[][] => {
  if (!k) return [[]];
  return seq(n - k - first + 2).flatMap((i) =>
    cups(n, k - 1, first + i + 1).map((rest) => [first + i, ...rest]),
  );
};
const density = (lo: number, hi: number, center = 0): [number, number][] =>
  seq(161).map((i) => {
    const x = lo + ((hi - lo) * i) / 160;
    return [x, normalPDF(x, center, 1)];
  });
function tails(i: number, x: number, caption: string, critical?: number): Figure {
  const cut = i === 1 ? Math.abs(x) : x;
  const series: Trace[] = [];
  if (i !== 2)
    series.push({ label: "左尾", tone: "blue", mode: "area", points: density(-4.5, i === 1 ? -cut : cut) });
  if (i !== 0) series.push({ label: "右尾", tone: "orange", mode: "area", points: density(cut, 4.5) });
  series.push({ label: "标准正态", tone: "gray", points: density(-4.5, 4.5) });
  return {
    kind: "plot",
    caption,
    x: "Z",
    y: "概率密度",
    xlim: [-4.5, 4.5],
    marks:
      critical !== undefined
        ? [
            ...(i !== 2 ? [row("左门槛", -Math.abs(critical), "gray", fmt(-Math.abs(critical), 4))] : []),
            row("观察 z", x, "purple", fmt(x, 4)),
            ...(i !== 0 ? [row("右门槛", Math.abs(critical), "gray", fmt(Math.abs(critical), 4))] : []),
          ]
        : i === 1 && cut !== 0
          ? [row("左界", -cut, "blue", fmt(-cut, 4)), row("右界", cut, "orange", fmt(cut, 4))]
          : [row("分界", cut, "purple", fmt(cut, 4))],
    series,
  };
}
function twoCurves(delta: number, c: number, area: "误报" | "漏检" | "检出", caption: string): Figure {
  const start = -4,
    end = delta + 4;
  return {
    kind: "plot",
    caption,
    x: "按基准标准化的 Z",
    y: "密度",
    xlim: [start, end],
    marks: [row("临界值", c, "purple", fmt(c, 4))],
    series: [
      {
        label: area,
        mode: "area",
        tone: area === "检出" ? "green" : "orange",
        points: area === "漏检" ? density(start, c, delta) : density(c, end, area === "误报" ? 0 : delta),
      },
      { label: "基准成立", tone: "blue", points: density(start, end) },
      { label: "真实升高", tone: "purple", points: density(start, end, delta) },
    ],
  };
}

export default {
  "C06-U01": {
    block: 2,
    title: "随机摆杯时，能猜中几份答案",
    setup:
      "两种泡法各占一半，随机摆好后必须挑出全部甲类杯。换杯数或换一份固定猜法，看看纯猜时全对的机会会不会改变。",
    controls: [
      pick("总杯数", ["6 杯", "8 杯", "10 杯"], 1),
      pick("猜作甲类的位置", ["前一半", "奇数位", "后一半"], 1),
    ],
    compare: { label: "改成六杯", values: [0, 1] },
    frames: ([size, guess]) => {
      const n = 6 + size * 2,
        k = n / 2,
        picked = seq(k).map((j) => (guess === 0 ? j + 1 : guess === 1 ? 2 * j + 1 : j + 1 + k));
      const arrangements = cups(n, k),
        total = arrangements.length,
        correct = arrangements.filter((a) => a.every((x) => picked.includes(x))).length;
      return [
        {
          title: "先固定猜法，留出另一半",
          why: "假定没有分辨能力，也没有外观或次序的提示，猜法与真实摆法独立。只要勾出所有猜作甲类的位置，剩余就全是乙类。",
          math: tex`n=${n},\quad k=n/2=${k}`,
          result: `勾了第 ${picked.join("、")} 杯，其余 ${k} 杯自动归到乙类。把这些编号倒过来念，仍是同一份答案。`,
          figure: tiles(
            "按编号读，绿色是猜作甲类的杯，灰色为乙类。",
            k,
            seq(n).map((j) =>
              cell(
                `${j + 1} ${picked.includes(j + 1) ? "甲" : "乙"}`,
                picked.includes(j + 1) ? "green" : "gray",
              ),
            ),
          ),
        },
        {
          title: "把等可能的真实摆法数完",
          why: "完全随机使每组甲类位置机会相同。若把每杯都编号来排列，两类内部的换位都会重复计数，因此两类的阶乘都要除去。",
          math: tex`\binom{${n}}{${k}}=\frac{${n}!}{${k}!\,${k}!}=${total}`,
          result: `按最靠前的甲类位置分组，表中各行合计 ${total} 种。第一杯若为甲，还要从其余 ${n - 1} 杯选 ${k - 1} 杯。`,
          figure: table(
            "逐组枚举甲类位置。第二列是该组不同位置组合的个数。",
            ["首个甲类位置", "组合数", "全对数"],
            seq(k + 1).map((j) => {
              const group = arrangements.filter((a) => a[0] === j + 1);
              return [
                j + 1,
                group.length,
                cell(
                  group.filter((a) => a.every((x) => picked.includes(x))).length,
                  j + 1 === picked[0] ? "green" : "gray",
                ),
              ];
            }),
          ),
        },
        {
          title: "只保留与猜法完全一致的一份",
          why: "固定的答案指定了整组甲类位置。要全对，真实摆法就只能与之完全相同。把符合要求的摆法数除以所有等可能的摆法数。",
          math: tex`\Pr(X=${n}\mid H_0)=\frac{${correct}}{${total}}\approx ${fmt(correct / total, 6)}`,
          result: `纯猜全对的机会约 ${pct(correct / total, 3)}。改变猜法仍只命中 ${correct} 种，不能当成 ${n} 次彼此独立的二选一。`,
          figure: {
            kind: "parts",
            caption: "整条列出所有等可能摆法，绿色只有全对的那一份。",
            max: total,
            rows: [{ label: "真实摆法", parts: [row("全对", correct), row("有错", total - correct, "gray")] }],
          },
        },
      ];
    },
    check: {
      question: "四只盒中两只有红签，红签位置完全随机。看不到签时，固定猜前两只有红签，猜全对的概率多大？",
      answers: ["1/16", "1/4", "1/6"],
      correct: 2,
      feedback: [
        "四次独立猜测会允许红签数量随意变化，与已知两只的条件不符。",
        "只确定第一只的颜色还没有确定整份答案。",
        "四个位置任选两个共六种，只有前两个这一种与猜法相同。",
      ],
    },
  },
  "C06-U02": {
    block: 3,
    title: "恰好答对，还是至少答对",
    setup:
      "茶杯分成数量相等的甲乙两类，随机呈送，必须各选一半。改变杯数和错配对数，看看把更好成绩一起计入后，纯猜还能不能解释这份成绩。",
    controls: [
      pick("总杯数", ["6 杯", "8 杯"], 1),
      dial("错配对数", 0, 3, 1, 1, "对"),
      pick("预定拒绝规则", ["P < 5%", "P ≤ 5%"]),
    ],
    compare: { label: "六杯全部判对", values: [0, 0, 0] },
    frames: ([size, wrong, inclusive]) => {
      const r = size + 3,
        n = 2 * r,
        k = r - wrong,
        x = 2 * k,
        total = choose(n, r),
        ways = seq(r + 1).map((j) => square(choose(r, j))),
        atLeast = sum(ways.slice(k)),
        p = atLeast / total,
        reject = inclusive ? p <= 0.05 : p < 0.05;
      return [
        {
          title: "一次错配会错两杯",
          why: "把一杯乙错选进甲组，就有一杯甲被挤进乙组。若选中的甲组里有 k 杯真甲，另一组也恰好有 k 杯真乙。",
          math: tex`k=${r}-${wrong}=${k},\qquad X=2k=${x}`,
          result: `每类判对 ${k} 杯，共 ${x} 杯。两行的错杯成对出现，成绩只能是偶数。`,
          figure: table(
            "按所选类别读两行，绿色对角线是判对的杯数。",
            ["选择", "真甲", "真乙"],
            [
              ["猜甲", cell(k), wrong],
              ["猜乙", wrong, cell(k)],
            ],
          ),
        },
        {
          title: "只数恰好这份成绩",
          why: "从所有真甲中选出命中的杯，再从真乙里选出错选的杯。两步选择搭配起来，乘积就是恰好取得这份成绩的摆法数。",
          math: tex`\Pr_0(X=${x})=\frac{\binom{${r}}{${k}}\binom{${r}}{${wrong}}}{\binom{${n}}{${r}}}=\frac{${ways[k]}}{${total}}`,
          result: `恰好对 ${x} 杯占 ${ways[k]} 种，概率约 ${fmt(ways[k] / total, 6)}。条长只表示各个成绩单独的摆法数。`,
          figure: bars(
            "本次成绩标为紫色。若有更高的成绩，右尾也要包括那些条。",
            ways.map((w, j) => row(`对 ${2 * j} 杯`, w, j === k ? "purple" : "gray")),
          ),
        },
        {
          title: "把更能反驳纯猜的成绩也算上",
          why: "事先关心能否正确分辨，成绩越高越支持它。在纯猜成立的条件下，从本次判对杯数一直累加到全对，才是右尾 P 值。",
          math: tex`P=\Pr_0(X\ge ${x})=\frac{${ways.slice(k).join("+")}}{${total}}\approx ${fmt(p, 6)}`,
          result: `恰好判对 ${x} 杯有 ${ways[k]} 种，更高还有 ${atLeast - ways[k]} 种，共占 ${atLeast}/${total}。${wrong === 0 ? "已经全对，没有更高成绩。" : "只留恰好这一项会低估 P 值。"}`,
          figure: {
            kind: "parts",
            caption: "绿色是恰好达到本次成绩的摆法，若还有更高成绩，就把橙色也算入。",
            max: total,
            rows: [
              {
                label: "摆法数",
                parts: [
                  row("较低", total - atLeast, "gray"),
                  row("恰好", ways[k], "green"),
                  row("更高", atLeast - ways[k], "orange"),
                ].filter((r) => r.value > 0),
              },
            ],
          },
        },
        {
          title: "事先约定等号算哪边",
          why: "离散成绩可能让 P 恰好等于门槛。课件采用严格小于才拒绝，若事先把等号也列入拒绝条件，只有边界上的决定会不同。",
          math: tex`${atLeast}/${total}\ ${p === 0.05 ? "=" : p < 0.05 ? "<" : ">"}\ 0.05`,
          result: `按预定的「${inclusive ? "小于或等于" : "严格小于"} 5%」规则，${reject ? "拒绝纯猜假设，样本支持能分辨" : "未拒绝纯猜假设，证据不足"}。${p === 0.05 ? "本次正好在等号处。" : "本次两种等号约定结论相同。"}`,
          figure: table(
            "比较同一个 P 在两种事先约定下的决定，突出所选规则。",
            ["拒绝条件", "决定"],
            [
              ["P < 5%", cell(p < 0.05 ? "拒绝" : "未拒绝", inclusive ? "gray" : "blue")],
              ["P ≤ 5%", cell(p <= 0.05 ? "拒绝" : "未拒绝", inclusive ? "blue" : "gray")],
            ],
            { index: 2 },
          ),
        },
      ];
    },
    check: {
      question:
        "一个随机配对试验最多得 10 分。纯猜时恰得 8 分的机会是 4%，超过 8 分的机会是 2%。事先问能否胜过纯猜，得 8 分的 P 值是多少？",
      answers: ["6%", "4%", "2%"],
      correct: 0,
      feedback: [
        "恰好 8 分和更高分互不重叠，右尾要把 4% 和 2% 相加。",
        "这只包括本次成绩，漏了更好的成绩。",
        "这只算了严格超过 8 分，遗漏了观察到的 8 分。",
      ],
    },
  },
  "C06-U03": {
    block: 1,
    title: "先写问题，再揭开样本均值",
    setup:
      "用 3400 克作固定基准，假设独立抽取 100 名新生儿，总体标准差已知为 680 克。先选研究问题，再改样本均值，观察什么样的偏离能支持原来的主张。",
    controls: [directionChoice(), dial("样本均值", 3200, 3600, 10, 3370, "克")],
    compare: { label: "左尾却观察到升高", values: [0, 3550] },
    frames: ([i, x]) => {
      const left = i === 0,
        two = i === 1,
        delta = x - 3400,
        z = delta / 68,
        match = two ? delta !== 0 : left ? delta < 0 : delta > 0,
        c = invZ(two ? 0.975 : 0.95),
        crit = left ? -c : c;
      const chance = (m: number) => {
        const effect = (m - 3400) / 68;
        return (i === 2 ? 0 : zCDF(-c - effect)) + (i === 0 ? 0 : zCDF(effect - c));
      };
      return [
        {
          title: "给总体写一对互补的主张",
          why: "μ 表示这批新生儿所代表人群的真实均值。备择假设 H₁ 写想寻找证据的方向，零假设 H₀ 包含其余可能，包括基准值。",
          math: hypotheses(i, 3400),
          result: `预设问题是均值${["是否更低", "是否有变化", "是否更高"][i]}，所以用${directions[i]}。不论抽到怎样的平均数，3400 克都在 H₀ 中。`,
          figure: table(
            "按列判断三种真实均值属于哪一方。",
            ["真实均值", "低于", "等于", "高于"],
            [
              [
                "归属",
                cell(i !== 2 ? "H₁" : "H₀", i !== 2 ? "green" : "gray"),
                cell("H₀", "gray"),
                cell(i !== 0 ? "H₁" : "H₀", i !== 0 ? "green" : "gray"),
              ],
            ],
          ),
        },
        {
          title: "哪些样本结果才算极端",
          why: "用标准正态近似，并预定 5% 水平。找更低看左端，找更高看右端，找变化就把两端都留出。极端方向由问题给定。",
          math: two
            ? tex`|Z|>z_{0.025}\approx ${fmt(c, 4)}`
            : left
              ? tex`Z<-z_{0.05}\approx -${fmt(c, 4)}`
              : tex`Z>z_{0.05}\approx ${fmt(c, 4)}`,
          result: `${two ? "左右各留 2.5%" : left ? "左边留 5%" : "右边留 5%"}。若看过数据再选更有利的单尾，在基准成立时两端各有 5% 的越界机会，总误报率会变成 10%。`,
          figure: tails(i, crit, "阴影是预先约定的拒绝域，与这一次观察值无关。"),
        },
        {
          title: "为什么单侧也能代入等号",
          why: two
            ? "基准下 Z 的均值为零，方差为一。真实均值朝任何一侧移动，抽样分布就向那侧移动，越过同侧界线的机会增大。"
            : "均值的标准误是 68 克，Z 的中心随真实均值移动。真实均值越往零假设内部走，整条曲线就越远离拒绝的一端，所以等号处是最容易误拒绝的情况。",
          math: tex`E_\mu(Z)=\frac{\mu-3400}{68},\quad\operatorname{Var}_\mu(Z)=1`,
          result: two
            ? `均值为 3400 克时拒绝约 5%，偏离 68 克时拒绝约 ${pct(chance(3468), 2)}。`
            : `在 H₀ 内从 3400 克移到 ${left ? 3468 : 3332} 克，误拒绝的机会就从约 5% 降到 ${pct(chance(left ? 3468 : 3332), 2)}。`,
          figure: bars(
            "比较不同真实均值下越界的概率，灰色是零假设范围。",
            [3332, 3400, 3468].map((m) =>
              row(
                `${m} 克`,
                chance(m),
                (two ? m === 3400 : left ? m >= 3400 : m <= 3400) ? "gray" : "green",
                pct(chance(m), 2),
              ),
            ),
          ),
        },
        {
          title: "揭开数据，保留预定方向",
          why: "样本均值只负责提供证据。先减基准看正负，再除以标准误看距离。即使偏离方向相符，也要越过预设界线才能拒绝。",
          math: tex`z=\frac{${x}-3400}{680/\sqrt{100}}\approx ${fmt(z, 4)}`,
          result: `样本均值减基准得 ${delta} 克，${delta === 0 ? "恰在基准" : match ? "方向符合原问题" : "偏向原问题的反方向"}。按原定${directions[i]}规则，${(two ? Math.abs(z) : left ? -z : z) > c ? "拒绝 H₀" : "未拒绝 H₀"}。`,
          figure: line(
            "横轴是样本均值，门槛从标准误倍数换回克。",
            3170,
            3630,
            [row("这次均值", x, "purple")],
            [
              ...(i !== 2 ? [row("左门槛", 3400 - 68 * c, "blue", fmt(3400 - 68 * c, 2))] : []),
              row("基准", 3400, "gray"),
              ...(i !== 0 ? [row("右门槛", 3400 + 68 * c, "orange", fmt(3400 + 68 * c, 2))] : []),
            ],
          ),
        },
      ];
    },
    check: {
      question: "打算在抽样前检验新包装能否让总体平均损耗低于 8 克。备择假设该写哪一个？",
      answers: ["样本平均损耗小于 8 克", "总体平均损耗不等于 8 克", "总体平均损耗小于 8 克"],
      correct: 2,
      feedback: [
        "样本均值量完就知道，假设要写给仍未知的总体。",
        "不等于会把损耗升高也计入，改变了原题方向。",
        "预先只问降低，所以让更小的均值支持备择，使用左尾。",
      ],
    },
  },
  "C06-U04": {
    block: 2,
    title: "把观察点和临界线放上同一把尺",
    setup:
      "按正态近似比较 100 名新生儿的平均体重与 3.4 千克，假定观察独立且总体标准差已知为 0.68 千克。移动观测点、切换预定方向或显著性水平，分清哪条线会移动。",
    controls: [
      dial("本次均重", 3.2, 3.6, 0.01, 3.37, "千克"),
      pick("事先关心", ["更轻", "更重"]),
      levelChoice(),
    ],
    compare: { label: "均重降到 3.28", values: [3.28, 0, 1] },
    frames: ([x, right, i]) => {
      const alpha = significance[i],
        e = 0.68 / 10,
        d = (Math.round(x * 1000) - 3400) / 1000,
        z = d / e,
        c = (right ? 1 : -1) * invZ(1 - alpha),
        threshold = 3.4 + c * e,
        hit = right ? z > c : z < c,
        dist = Math.abs(z - c);
      return [
        {
          title: "先选对波动单位",
          why: "比较的是一百人的平均数。独立观测的均值标准差等于个体标准差除以容量的平方根，不能用单人体重的波动直接衡量均值差。",
          math: tex`e=\frac{0.68}{\sqrt{100}}=0.068`,
          result: `样本均值每差 0.068 千克就相差一个标准误。这次用样本均值减基准得 ${fmt(d)} 千克，先保留正负号。`,
          figure: table(
            "单位均为千克，标准误对应一整组平均数。",
            ["个体标准差", "均值标准误", "本次均值差"],
            [[0.68, cell(0.068, "blue"), cell(fmt(d), "purple")]],
          ),
        },
        {
          title: "用样本计算观察点",
          why: "从本次均值减去基准再除以正的标准误，就把千克换成标准误的倍数 z。改显著性水平不会改动这笔计算。",
          math: tex`z=\frac{${fmt(x, 2)}-3.4}{0.068}\approx ${fmt(z, 6)}`,
          result: `观察点在零点${d === 0 ? "上" : d < 0 ? "左边" : "右边"}，距离约 ${fmt(Math.abs(z), 4)} 个标准误。`,
          figure: line(
            "以基准为零，先只画由观测数据决定的点。",
            -3.3,
            3.3,
            [row("观察点", z, "purple", fmt(z, 4))],
            [row("基准", 0, "gray")],
          ),
        },
        {
          title: "用规则决定临界线",
          why: "课件分位数的下标表示右侧面积。标准正态曲线左右对称，左边要留同样大的面积，就把右边的临界值取相反数。",
          math: right ? tex`c=z_{${alpha}}\approx ${fmt(c, 6)}` : tex`c=-z_{${alpha}}\approx ${fmt(c, 6)}`,
          result: `${right ? "右尾" : "左尾"}留 ${pct(alpha)}，分界在约 ${fmt(c, 6)}。即使换一份样本，只要规则不变，这条线就固定。`,
          figure: tails(right ? 2 : 0, c, "阴影量出拒绝概率的上限，分界由预定尾向和水平决定。"),
        },
        {
          title: "把临界线换回千克",
          why: "从标准化公式反推均值，先乘回标准误再加上基准。这个换算保持左右顺序，因而原单位和标准化单位给出同一决定。",
          math: [
            tex`x_* = 3.4+0.068c\approx ${fmt(threshold, 5)}`,
            right ? tex`z>c\iff\bar x>x_*` : tex`z<c\iff\bar x<x_*`,
          ],
          result: `${fmt(x, 2)} 千克${hit ? "已越过" : "尚未越过"}约 ${fmt(threshold, 5)} 千克的门槛，${hit ? "拒绝" : "未拒绝"} H₀。观察点与线相距约 ${fmt(dist, 4)} 个标准误。`,
          figure: line(
            "紫点是观测均值，色带沿预定方向延伸到图边，单位为千克。",
            3.17,
            3.63,
            [row("本次", x, "purple", fmt(x, 2))],
            [row("门槛", threshold, "orange", fmt(threshold, 5)), row("基准", 3.4, "gray")],
            right ? [threshold, 3.63] : [3.17, threshold],
          ),
        },
      ];
    },
    check: {
      question: "某左尾检验的临界值为 −1.645，本次算出 z 为 −1.4。这个点属于拒绝域吗？",
      answers: ["属于，因为 z 是负数", "不属于，它在临界线右边"],
      correct: 1,
      feedback: [
        "负数只表示低于基准，还要低过左侧门槛。",
        "−1.4 比 −1.645 大，离左尾拒绝域还差 0.245 个标准误。",
      ],
    },
  },
  "C06-U05": {
    block: 2,
    title: "两条线分别量出 P 和 α",
    setup:
      "假设独立取 100 名新生儿，已知总体标准差 680 克，按正态近似与 3400 克比较。先定问题和显著性水平，再移动样本均值，看两种尾面积从哪里开始。",
    controls: [directionChoice(), levelChoice(), dial("样本均值", 3200, 3600, 10, 3370, "克")],
    compare: { label: "同一均值改问有无变化", values: [1, 1, 3370] },
    frames: ([i, j, x]) => {
      const alpha = significance[j],
        z = (x - 3400) / 68,
        t = directions[i],
        two = i === 1,
        left = i === 0;
      const { p, lo, hi } = decision("z", z, alpha, t),
        critical = left ? lo! : hi!,
        rounded = Number(z.toFixed(3)),
        rough = decision("z", rounded, alpha, t).p;
      const prob = left ? tex`\Phi(z)` : two ? tex`2\Phi(-|z|)` : tex`1-\Phi(z)`;
      const start = two ? `−${fmt(Math.abs(z), 4)} 及 ${fmt(Math.abs(z), 4)}` : fmt(z, 4);
      const gap = Math.abs(p - alpha);
      return [
        {
          title: "按假设定好极端方向",
          why: "P 值要假定零假设成立，单尾在等号边界计算。若问题是偏低，越小越极端。若问偏高，越大越极端。问变化时，两个方向都算。",
          math: hypotheses(i, 3400),
          result: `按${t}规则，α 为 ${pct(alpha)}。${two ? `两端各留 ${pct(alpha / 2, 2)}，临界值约 ±${fmt(critical, 4)}。` : `临界值约 ${fmt(critical, 4)}，固定在曲线${left ? "左" : "右"}边。`}`,
          figure: tails(i, critical, "阴影是事先划好的拒绝域，总面积为 α。"),
        },
        {
          title: "从本次结果量起",
          why: "以 3400 克为中心，均值的标准误是 68 克。用观察差除以它得到 z。Φ 表示标准正态曲线从最左边到指定点的累计面积。",
          math: [tex`z=\frac{${x}-3400}{68}\approx ${fmt(z, 6)}`, tex`P=${prob}\approx ${fmt(p, 7)}`],
          result: `观察位置约 ${fmt(z, 4)}。${two && z === 0 ? "此时没有任何结果比观察点更靠近零，P 为 1。" : `从 ${start} 向${left ? "左" : two ? "两端" : "右"}量到尽头，P 约 ${fmt(p, 7)}。`}这是假定基准成立时的尾概率，不能读作基准成立的概率。`,
          figure: {
            ...tails(i, z, "阴影是完整的 P 值。灰线标出原门槛，紫线随观察点移动。", critical),
            track: { index: 2, zero: 3400, unit: 68 },
          },
        },
        {
          title: "分清整片尾部和两线间的面积",
          why: "在同一个零假设模型下，P 从观察界线量，α 从临界线量。较小的尾区完全包含在较大的尾区内，二者相差的部分才是两线之间的面积。",
          math: tex`|P-\alpha|\approx ${fmt(gap, 7)}`,
          result: `P 约 ${fmt(p, 7)}，α 为 ${alpha}，相差约 ${fmt(gap, 7)}。${p < alpha ? "观察值进入了拒绝域，拒绝 H₀。" : "观察值未进入拒绝域，未拒绝 H₀。"}调整 α 只改变门槛。`,
          figure: bars("两条都从零开始画总面积，双尾时每条已合计两端。", [
            row("观察所得 P", p, "purple", fmt(p, 7)),
            row("预定 α", alpha, "orange", fmt(alpha, 3)),
          ]),
        },
        {
          title: "最后才舍入",
          why: "查累积概率需要实际的观察位置。提前舍入 z 可能让界线略微移动，尤其在门槛附近，要用保留精度的数作判断。",
          math: tex`z_{(3)}=${rounded},\quad P_{(3)}\approx ${fmt(rough, 7)}`,
          result: `先把 z 四舍五入到三位小数得到 ${rounded}，P 约 ${fmt(rough, 7)}。直接用原差值计算得约 ${fmt(p, 7)}，${fmt(rough, 7) === fmt(p, 7) ? "显示到七位小数仍相同。" : "末位差别来自中途舍入。"}`,
          figure: table(
            "同一尾向、同一份样本，只改计算途中保留的位数。",
            ["计算方式", "使用的 z", "P 约值"],
            [
              ["原差值", `${x - 3400}/68`, cell(fmt(p, 7))],
              ["先取三位", rounded, fmt(rough, 7)],
            ],
          ),
        },
      ];
    },
    check: {
      question: "事先问平均寿命是否更长，按基准模型算出右尾 P 为 0.03。这个数说明什么？",
      answers: [
        "基准成立时，取得这么大或更大统计量的概率为 3%",
        "基准有 3% 的概率为真",
        "恰好取得这一个数的机会为 3%",
      ],
      correct: 0,
      feedback: [
        "先假定基准成立，再沿事先选定的右尾累加。",
        "给定假设算数据的机会，不能倒过来当作给定数据后假设的概率。",
        "连续模型中单个点的概率为零，3% 对应整片右尾。",
      ],
    },
  },
  "C06-U06": {
    block: 1,
    title: "果实平均质量超过基准了吗",
    setup:
      "从正态总体中独立抽取果实，事先问平均质量是否超过 100 克。调整样本均值、枚数和显著性水平，用两种方法核对最后一句话。",
    controls: [dial("样本均值", 97, 105, 0.5, 103, "克"), dial("独立果实", 9, 64, 1, 25, "枚"), levelChoice()],
    compare: { label: "同样均值，多取 39 枚", values: [103, 64, 1] },
    frames: ([x, n, i]) => {
      const alpha = significance[i],
        e = 10 / Math.sqrt(n),
        d = x - 100,
        z = d / e,
        c = invZ(1 - alpha),
        p = zCDF(-z),
        reject = p < alpha;
      return [
        {
          title: "先交代要推断谁",
          why: "样本单位是一枚独立抽取的果实。目标是整批果实的平均质量 μ。事先只问是否超过基准，等于或低于基准都归入零假设。",
          math: hypotheses(2, 100),
          result: `计划测 ${n} 枚，按已知总体标准差 10 克的正态模型作右尾 z 检验。取 ${pct(alpha)} 为误拒绝风险的上限。`,
          figure: table(
            "在看到样本结果前先写清这些条件。",
            ["抽样单位", "比较基准", "备择方向", "水平"],
            [["一枚", "100 克", cell("高于"), pct(alpha)]],
          ),
        },
        {
          title: "把预定水平变成门槛",
          why: "在总体均值等于 100 克时，标准化差服从标准正态。把容许的误拒绝机会全部放在右尾，就能在数据出来前定下界线。",
          math: [tex`\Pr_{100}(Z>c)=${alpha}`, tex`c=z_{${alpha}}\approx ${fmt(c, 5)}`],
          result: `若观察 z 超过约 ${fmt(c, 5)} 就拒绝。按 ${n} 枚的标准误换算，这相当于样本均值超过约 ${fmt(100 + c * e, 4)} 克。`,
          figure: tails(2, c, "橙色区域对应按规则会报告平均质量升高的结果。"),
        },
        {
          title: "让两种算法相互核对",
          why: "右尾面积随观察点右移而缩小。观察 z 超过临界值和它右边的面积小于 α 是同一件事，比较时用未舍入值。",
          math: [
            tex`z=\frac{${x}-100}{10/\sqrt{${n}}}\approx ${fmt(z, 5)}`,
            tex`P=1-\Phi(z)\approx ${fmt(p, 6)}`,
          ],
          result: `标准误约 ${fmt(e, 4)} 克。z ${reject ? "大于" : "不大于"}临界值，P ${reject ? "小于" : "不小于"} α，两种方法都${reject ? "拒绝" : "未拒绝"} H₀。`,
          figure: table(
            "逐行核对，比较方向恰好相反。",
            ["方法", "观察量", "门槛", "决定"],
            [
              ["z 比较", fmt(z, 5), fmt(c, 5), cell(reject ? "拒绝" : "未拒绝")],
              ["P 比较", fmt(p, 6), alpha, cell(reject ? "拒绝" : "未拒绝")],
            ],
          ),
        },
        {
          title: "用克报告平均质量的变化",
          why: "结论要同时交代测到的差、显著性水平和能支持的总体主张。没有越过门槛只说明证据不足，不能证明平均数恰好等于基准。",
          math: tex`\bar x-\mu_0=${x}-100=${d}`,
          result: `这 ${n} 枚平均 ${x} 克，${d === 0 ? "与基准相同" : `比基准${d > 0 ? "重" : "轻"} ${Math.abs(d)} 克`}。在 ${pct(alpha)} 水平，${reject ? "样本支持" : "现有证据不足以支持"}总体平均质量超过 100 克。`,
          figure: line(
            "回到克的刻度。比较的是总体平均质量，不是单枚能否达标。",
            96,
            109,
            [row("样本均值", x, "purple")],
            [row("基准", 100, "gray"), row("门槛", 100 + c * e, "orange", fmt(100 + c * e, 4))],
            [100 + c * e, 109],
          ),
        },
      ];
    },
    check: {
      question: "事先问新工艺能否降低平均耗水量，左尾 P 为 0.08，预定水平为 5%。报告中哪一句合适？",
      answers: ["已证明耗水量没变", "应改做右尾寻找增加", "还没有足够证据支持平均耗水量降低"],
      correct: 2,
      feedback: [
        "未拒绝可能源自样本不够精确，不能证明相等。",
        "反向检验回答另一个问题，不能因为结果不显著就临时更换。",
        "P 大于预设水平，只能说明这次未达到支持降低的证据标准。",
      ],
    },
  },
  "C06-U07": {
    block: 1,
    title: "同一个决定，何时误报或漏检",
    setup:
      "独立量 16 株苗，假定苗高服从正态分布，已知总体标准差 4 厘米，事先只检验平均苗高是否超过 10 厘米。切换真实均值，移动样本均值或临界线，辨认误报与漏检。",
    controls: [
      pick("假定真实均值", ["10 厘米", "12 厘米"]),
      dial("样本均值", 8, 15, 0.1, 11.8, "厘米"),
      levelChoice(),
    ],
    compare: { label: "同一观察，真实均值 12", values: [1, 11.8, 1] },
    frames: ([truth, x, j]) => {
      const alpha = significance[j],
        { c, power, beta, effect } = powerZ(2, 16, 4, alpha, "右尾"),
        z = x - 10,
        reject = z > c;
      const outcome = truth
        ? reject
          ? "正确检出"
          : "第二类错误，漏检"
        : reject
          ? "第一类错误，误报"
          : "正确未拒绝";
      const label = (r: boolean, t: number, name: string) =>
        cell(name, r === reject && t === truth ? (r === Boolean(t) ? "green" : "red") : "gray");
      return [
        {
          title: "只凭样本做决定",
          why: "先假装看不到真相。零假设是总体平均不超过 10 厘米，按边界 10 定线。均值标准误为 4 除以 √16，恰为 1 厘米。",
          math: [
            tex`z=\frac{${fmt(x, 1)}-10}{4/\sqrt{16}}=${fmt(z, 1)}`,
            tex`c=z_{${alpha}}\approx ${fmt(c, 4)}`,
          ],
          result: `样本平均 ${fmt(x, 1)} 厘米，${reject ? "超过" : "没有超过"}约 ${fmt(10 + c, 4)} 厘米的门槛，故${reject ? "拒绝" : "未拒绝"} H₀。光有这一步还不能判定对错。`,
          figure: line(
            "色带在临界线右边，门槛和观察点都用厘米表示。",
            7.5,
            15.5,
            [row("样本均值", x, "purple", fmt(x, 1))],
            [row("基准", 10, "gray"), row("门槛", 10 + c, "orange", fmt(10 + c, 4))],
            [10 + c, 15.5],
          ),
        },
        {
          title: "用真实状态核对决定",
          why: "先看真实状态所在的列，再看决定所在的行。没有升高却报告升高叫第一类错误。真的升高却没检出叫第二类错误。",
          result: `假定真实均值为 ${truth ? 12 : 10} 厘米，H₀ ${truth ? "不成立" : "成立"}。沿着「${reject ? "拒绝" : "未拒绝"}」这一行读到高亮格，本次是${outcome}。`,
          figure: table(
            "同样的样本决定可以落在两列中。高亮格由所选真值和实际决定共同定位。",
            ["样本决定", "真值 10", "真值 12"],
            [
              ["拒绝", label(true, 0, "第一类错误"), label(true, 1, "正确检出")],
              ["未拒绝", label(false, 0, "正确未拒绝"), label(false, 1, "第二类错误")],
            ],
          ),
        },
        {
          title: "在基准曲线下数误报",
          why: "现在把真实均值固定为 10 厘米，反复抽样。此时 Z 以零为中心。右侧超过临界线就错报升高，这块面积在零假设边界恰好用满 α。",
          math: tex`\Pr_{10}(Z>c)=1-\Phi(c)=${alpha}`,
          result: `只看蓝色基准曲线，线右边误报约占 ${pct(alpha)}。分母是所有真值为 10 的试验，不能换成所有被报告升高的试验。`,
          figure: twoCurves(effect, c, "误报", "两条曲线共用一条临界线，此处仅涂基准曲线右尾。"),
        },
        {
          title: "换到升高后的曲线数漏检",
          why: "若真值为 12 厘米，Z 仍从基准 10 起算，中心移到 2。门槛没有变，换到新曲线的中心看，门槛位置要减去 2。",
          math: [tex`Z\sim N(2,1)\quad(\mu=12)`, tex`\beta(12)=\Pr_{12}(Z\le c)=\Phi(c-2)`],
          result: `在紫色曲线下，临界线左边约 ${pct(beta, 2)} 是漏检，右边约 ${pct(power, 2)} 是正确检出。临界线右移会减少误报，却增加漏检。`,
          figure: twoCurves(effect, c, "漏检", "切换显著性水平，观察同一条临界线左边的漏检面积。"),
        },
        {
          title: "同一真值下，哪两项互补",
          why: "在同一真实状态下，拒绝和未拒绝互斥且合起来覆盖全部决定。第一类和第二类错误来自不同真值，所以 α 与 β 不需要凑成一。",
          math: [tex`\Pr_{10}(Z\le c)=1-\alpha`, tex`\Pr_{12}(Z>c)=1-\beta(12)`],
          result: `基准成立时正确未拒绝占 ${pct(1 - alpha)}，确实升高 2 厘米时正确检出约占 ${pct(power, 2)}。每条各自合计 100%。`,
          figure: {
            kind: "parts",
            caption: "每条代表一种真值下的全部试验，先读未拒绝的一段，再读拒绝的一段。",
            max: 1,
            rows: [
              {
                label: "真值 10",
                parts: [
                  row("正确未拒绝", 1 - alpha, "green", pct(1 - alpha)),
                  row("误报", alpha, "red", pct(alpha)),
                ],
              },
              {
                label: "真值 12",
                parts: [row("漏检", beta, "orange", pct(beta, 2)), row("检出", power, "green", pct(power, 2))],
              },
            ],
          },
        },
      ];
    },
    check: {
      question: "只检验某分拣机的平均速度是否提高。已知真实速度确实提高了，检验却未拒绝零假设，属于哪种情况？",
      answers: ["第一类错误", "第二类错误", "正确未拒绝"],
      correct: 1,
      feedback: [
        "第一类错误要求没有提高却报出了提高。",
        "提高真实存在却没有被检出，符合第二类错误的条件。",
        "只有真实速度没有提高时，未拒绝才是正确决定。",
      ],
    },
  },
  "C06-U08": {
    block: 3,
    title: "想达到八成功效，得量多少株",
    setup:
      "设计一项右尾检验，独立苗高按正态模型处理，已知总体标准差 4 厘米。改变要发现的真实增幅、株数或显著性水平，看检出机会能否达到 80%。",
    controls: [dial("独立株数", 4, 49, 1, 16, "株"), dial("真实增幅", 1, 3, 0.5, 2, "厘米"), levelChoice()],
    compare: { label: "增加到 25 株", values: [25, 2, 1] },
    frames: ([n, delta, j]) => {
      const alpha = significance[j],
        sd = 4,
        e = sd / Math.sqrt(n),
        { power, beta, c, effect } = powerZ(delta, n, sd, alpha, "右尾");
      const target = invZ(0.8),
        raw = square(((c + target) * sd) / delta),
        need = Math.ceil(raw);
      const chance = (size: number, spread = sd) => powerZ(delta, size, spread, alpha, "右尾").power;
      const wider = chance(n, 6),
        doubled = chance(2 * n),
        doublePct = doubled > 0.999995 ? "超过 99.999%" : `约为 ${pct(doubled, 3)}`;
      return [
        {
          title: "把想发现的增幅换成标准误",
          why: "Δ 是设计时假定的真实提升量。均值的标准误随独立株数增加而缩小，同样的几厘米就相当于更多个标准误，记这个倍数为 δ。",
          math: [
            tex`e=\frac{4}{\sqrt{${n}}}\approx ${fmt(e, 4)}`,
            tex`\delta=\frac{\Delta}{e}=\frac{${delta}\sqrt{${n}}}{4}\approx ${fmt(effect, 4)}`,
          ],
          result: `提升 ${delta} 厘米相当于约 ${fmt(effect, 4)} 个标准误。重复测同一株不能替代 ${n} 株独立观测。`,
          figure: bars("两条都以厘米计量，增幅除以标准误就是两条长度之比。", [
            row("真实增幅", delta, "purple"),
            row("标准误", e, "blue", fmt(e, 4)),
          ]),
        },
        {
          title: "定线用基准，量面积用新均值",
          why: "先在基准下用右尾面积 α 定出临界值 c。若真实均值 μ₁ 比基准高 Δ，原来的 Z 就以 δ 为中心。此时越过原线才是正确检出。",
          math: [tex`c=z_{${alpha}}\approx ${fmt(c, 4)}`, tex`Z\sim N(\delta,1),\quad\pi=\Pr_{\mu_1}(Z>c)`],
          result: `基准曲线中心是 0，升高后的中心约 ${fmt(effect, 4)}。从新中心看，临界线在约 ${fmt(c - effect, 4)} 个标准误处。读紫色曲线的右侧面积。`,
          figure: twoCurves(effect, c, "检出", "分界线由蓝色曲线确定。绿色面积是指定增幅下的功效。"),
        },
        {
          title: "漏掉和检出一共占多少",
          why: "Z 减去新中心 δ 后服从标准正态。Φ 表示从最左边累计的面积，积到临界线就是漏检概率 β，右侧是功效 π。",
          math: [
            tex`\beta=\Phi(c-\delta)\approx ${fmt(beta, 5)}`,
            tex`\pi=1-\beta=\Phi(\delta-c)\approx ${fmt(power, 5)}`,
          ],
          result: `真有 ${delta} 厘米增幅时，${n} 株的检出机会约 ${pct(power, 3)}，${power >= 0.8 ? "已达到" : "尚未达到"} 80%。这个概率描述同样设计反复抽样的表现。`,
          figure: {
            kind: "parts",
            max: 1,
            caption: "只在真实增幅已经给定的试验中分两类，二者之和为一。",
            rows: [
              {
                label: "真实提高",
                parts: [row("漏检", beta, "orange", pct(beta, 3)), row("检出", power, "green", pct(power, 3))],
              },
            ],
          },
        },
        {
          title: "把 80% 倒推成最低株数",
          why: "Φ 随横坐标上升。功效至少八成，就要求 δ 减 c 不小于标准正态的第 80 百分位。乘回正的 4/Δ 后两边都为正，可以平方，再向上取整。",
          math: [
            tex`\delta-c\ge\Phi^{-1}(0.8)\approx ${fmt(target, 5)}`,
            tex`n\ge\left[\frac{4(c+\Phi^{-1}(0.8))}{${delta}}\right]^2\approx ${fmt(raw, 4)}`,
          ],
          result: `至少取 ${need} 株。少取一株约有 ${pct(chance(need - 1), 3)} 的机会检出，取足后约为 ${pct(chance(need), 3)}。${n < need ? `当前还差 ${need - n} 株。` : "当前设计已达到目标。"}`,
          figure: table(
            "把门槛前后相邻的两个整数代回功效公式。",
            ["株数", "功效约值", "达到八成"],
            [
              [need - 1, pct(chance(need - 1), 3), cell("否", "orange")],
              [need, pct(chance(need), 3), cell("是")],
            ],
          ),
        },
        {
          title: "换一项条件，看看代价",
          why: "增大样本量或减小个体波动都能拉开两个中心。放宽 α 则让门槛左移，检出更容易，也会增加误报风险。下面每次只改一个条件。",
          math: tex`\pi=\Phi\!\left(\frac{\Delta\sqrt n}{\sigma}-z_\alpha\right)`,
          result: `若已知标准差改为 6 厘米，功效降至约 ${pct(wider, 3)}。若只把株数加倍，功效${doublePct}。总体方差未知时，t 检验的功效另需非中心 t 分布。`,
          figure: bars(
            "固定真实增幅和显著性水平，比较三种设计的检出概率。",
            [
              row("当前设计", power, "blue", pct(power, 3)),
              row("波动增大", wider, "orange", pct(wider, 3)),
              row("株数加倍", doubled, "green", doublePct),
            ],
            1,
          ),
        },
      ];
    },
    check: {
      question: "某检验在总体确实增产 5% 时的漏检率是 0.18。保持同一增幅和设计，功效是多少？",
      answers: ["0.82", "0.18", "还需知道显著性水平"],
      correct: 0,
      feedback: [
        "在这种真实增幅下，检出和漏检互补，所以用一减去 0.18。",
        "0.18 是没能发现真实增产的概率。",
        "给定了同一设计的漏检率就能取补数，显著性水平已体现在该设计中。",
      ],
    },
  },
  "C06-U09": {
    block: 1,
    title: "用一段区间检验不同的基准",
    setup:
      "假设独立取自正态总体，样本平均体重 3370 克，已知均值的标准误为 68 克。移动要检验的总体均值，观察双侧区间和双尾检验怎样给出同一个判断。",
    controls: [dial("假设均值", 3150, 3590, 10, 3400, "克"), levelChoice()],
    compare: { label: "试试区间外的 3530 克", values: [3530, 1] },
    frames: ([m, i]) => {
      const x = 3370,
        e = 68,
        alpha = significance[i],
        level = pct(1 - alpha),
        c = invZ(1 - alpha / 2),
        h = c * e,
        L = x - h,
        U = x + h,
        d = x - m,
        z = d / e,
        p = 2 * zCDF(-Math.abs(z)),
        inside = m >= L && m <= U;
      const upper = x + invZ(1 - alpha) * e;
      return [
        {
          title: "固定样本，在均值轴上画区间",
          why: "双尾检验把 α 平分。查右尾面积为 α/2 的临界值 c，乘标准误 e 得半宽。样本不动时，改动候选均值不会移动区间。",
          math: [tex`h=z_{\alpha/2}e\approx ${fmt(h, 4)}`, tex`\bar x-h\le\mu_0\le\bar x+h`],
          result: `双侧 ${level} 区间约为 [${fmt(L, 3)}, ${fmt(U, 3)}] 克。候选值 ${m} 克落在区间${inside ? "内" : "外"}。`,
          figure: line(
            "色带在总体均值轴上，移动的点是待检验的假设值。",
            3120,
            3620,
            [row("候选均值", m, "purple")],
            [
              row("下限", L, "blue", fmt(L, 2)),
              row("样本均值", x, "gray"),
              row("上限", U, "orange", fmt(U, 2)),
            ],
            [L, U],
          ),
        },
        {
          title: "拆开两侧，换成观察差",
          why: "从左边的不等式移项，得到观察差不能太大。从右边移项，得到观察差不能太小。合并之后，中间改成样本均值减假设值。",
          math: [tex`\bar x-h\le\mu_0\iff\bar x-\mu_0\le h`, tex`\mu_0\le\bar x+h\iff-h\le\bar x-\mu_0`],
          result: `用 3370 减 ${m} 得 ${d} 克。它${inside ? "同时满足两个限制" : d > 0 ? "超过正半宽" : "低于负半宽"}。假设值右移，观察差会向左走。`,
          figure: line(
            "在差值轴上，零表示假设均值与样本均值相同。",
            -250,
            250,
            [row("观察差", d, "purple")],
            [row("负半宽", -h, "orange", fmt(-h)), row("正半宽", h, "blue", fmt(h))],
            [-h, h],
          ),
        },
        {
          title: "三处除以正的标准误",
          why: "每个位置都除以 68，不等号方向保持不变。半宽还原成临界倍数，中间恰好是对应双尾检验的观察 z。",
          math: [tex`-h\le\bar x-\mu_0\le h\iff -c\le z\le c`, tex`z=\frac{${d}}{68}\approx ${fmt(z, 5)}`],
          result: `候选值对应的 z 约 ${fmt(z, 5)}，${inside ? "在两条临界线之间" : "在两条临界线以外"}。按严格越界才拒绝的规则，端点本身保留。`,
          figure: line(
            "这次横轴单位是标准误的倍数，色带是未拒绝域。",
            -3.7,
            3.7,
            [row("观察 z", z, "purple", fmt(z, 4))],
            [row("左界", -c, "blue", fmt(-c, 4)), row("右界", c, "orange", fmt(c, 4))],
            [-c, c],
          ),
        },
        {
          title: "核对模型、水平和尾向",
          why: "双侧区间收集的是相同模型和水平下双尾检验未拒绝的假设值。若事前只问是否偏轻，就要用同水平的单侧上限，不能沿用刚才的双侧上限。",
          math: [tex`P_2=2\Phi(-|z|)\approx ${fmt(p, 6)}`, tex`U_1=\bar x+z_\alpha e\approx ${fmt(upper, 3)}`],
          result: `P 约 ${fmt(p, 6)}，按 ${pct(alpha)} 双尾规则${inside ? "未拒绝" : "拒绝"}均值为 ${m} 克的假设。若另问偏轻，单侧上限约 ${fmt(upper, 3)} 克，须看假设值是否高于这条上限。`,
          figure: table(
            "前两行检验有无变化，末行另问是否偏轻。",
            ["判法", "比较对象", "决定"],
            [
              ["双侧区间", inside ? "包含" : "不含", cell(inside ? "未拒绝" : "拒绝")],
              ["双尾检验", p < alpha ? "P < α" : "P ≥ α", cell(p < alpha ? "拒绝" : "未拒绝")],
              [
                "单侧上限",
                m > upper ? "基准在上方" : "未高于上限",
                cell(m > upper ? "拒绝" : "未拒绝", "gray"),
              ],
            ],
          ),
        },
      ];
    },
    check: {
      question:
        "已知总体标准差时，按正态模型得到双侧 95% 均值区间 [18, 24] 克。用同一模型做双尾 5% 检验，基准为 25 克会怎样？",
      answers: ["未拒绝，因为接近 24", "拒绝，因为 25 在区间外", "必须再做单尾检验"],
      correct: 1,
      feedback: [
        "判断依据是是否处于区间内，接近端点不能替代包含关系。",
        "在匹配的双尾检验中，区间外的候选值对应越过临界线的统计量。",
        "题目已指定双尾，改为单尾会改变分配尾面积的方法。",
      ],
    },
  },
  "C06-U10": {
    block: 2,
    title: "结果显著，增幅就够大吗",
    setup:
      "一项育苗试验把平均增高 1 厘米定为值得采用的门槛，假定独立正态观测且总体标准差已知为 2 厘米。改变观察到的平均增量和样本量，分别检查零差异与实用门槛。",
    controls: [
      dial("平均增量", -0.4, 1.6, 0.1, 0.4, "厘米"),
      pick("独立株数", ["16 株", "64 株", "256 株"], 2),
    ],
    compare: { label: "同一增量只量 16 株", values: [0.4, 0] },
    frames: ([d, i]) => {
      const n = [16, 64, 256][i],
        e = 2 / Math.sqrt(n),
        z = d / e,
        p = 2 * zCDF(-Math.abs(z)),
        h = invZ(0.975) * e,
        L = d - h,
        U = d + h;
      const readP = p < 0.00001 ? "小于 0.00001" : `约为 ${fmt(p, 5)}`;
      return [
        {
          title: "先用厘米看增量",
          why: "在看统计结果前先约定多大的增量有实际价值。零是没有平均变化，1 厘米是采用门槛，这两个参照点回答不同的问题。",
          math: tex`\widehat\Delta=${fmt(d, 1)},\quad\Delta_* =1`,
          result: `样本平均${d === 0 ? "没有变化" : d > 0 ? `增高 ${fmt(d, 1)} 厘米` : `降低 ${fmt(-d, 1)} 厘米`}。单看点估计，${d === 1 ? "恰好达到门槛" : `比门槛${d > 1 ? "高" : "低"} ${fmt(Math.abs(d - 1), 1)} 厘米`}。`,
          figure: line(
            "用同一把厘米尺标出没有变化和值得采用的位置。",
            -0.7,
            1.9,
            [row("观察增量", d, "purple", fmt(d, 1))],
            [row("无变化", 0, "gray"), row("实用门槛", 1, "orange")],
            [1, 1.9],
          ),
        },
        {
          title: "显著性先比较零差异",
          why: "事前问有无变化，按零差异算双尾 P 值。增量不变时，样本量越大，标准误越小，同样的非零增量能跨越更多个标准误。",
          math: [tex`z=\frac{${fmt(d, 1)}}{2/\sqrt{${n}}}=${fmt(z, 3)}`, tex`P_2=2\Phi(-|z|)`],
          result: `${n} 株的标准误是 ${fmt(e, 4)} 厘米，双尾 P ${readP}，在 5% 水平${p < 0.05 ? "拒绝" : "未拒绝"}零差异。这个判断还没有使用 1 厘米门槛。`,
          figure: bars(
            "保持观察增量不变。每条表示离零差几个标准误，紫色是当前株数。",
            [16, 64, 256].map((size) =>
              row(
                `${size} 株`,
                (Math.abs(d) * Math.sqrt(size)) / 2,
                size === n ? "purple" : "gray",
                fmt((Math.abs(d) * Math.sqrt(size)) / 2, 3),
              ),
            ),
            Math.max(1, Math.abs(d) * 8),
          ),
        },
        {
          title: "再用区间比较实用门槛",
          why: "双侧 95% 区间把抽样误差也表示出来。检查它是否包含零能核对显著性，再看上下限与 1 厘米的位置，才能讨论实际意义。",
          math: tex`[L,U]=[\widehat\Delta-z_{0.025}e,\widehat\Delta+z_{0.025}e]`,
          result: `区间约 [${fmt(L, 4)}, ${fmt(U, 4)}] 厘米，${p < 0.05 ? "不含零" : "包含零"}。${U < 1 ? "连上限都低于 1 厘米，支持的增幅不足以达到门槛。" : L >= 1 ? "下限也达到 1 厘米，区间内的增幅均达到门槛。" : "区间跨过 1 厘米，是否达到门槛仍不确定。"}`,
          figure: line(
            "紫点是增量估计，色带是它的区间。分别看两条参照线是否穿过色带。",
            -1.6,
            2.8,
            [row("观察增量", d, "purple", fmt(d, 1))],
            [row("无变化", 0, "gray"), row("实用门槛", 1, "orange")],
            [L, U],
          ),
        },
      ];
    },
    check: {
      question:
        "一项试验把平均增产 5 千克定为实用门槛，增产的双侧 95% 区间为 [1, 3] 千克。怎样同时读出两个判断？",
      answers: ["有统计证据增产，但区间低于实用门槛", "只要显著就达到 5 千克", "达不到门槛就说明没有增产"],
      correct: 0,
      feedback: [
        "区间排除零，又整体落在 5 千克以下，两个判断并不冲突。",
        "显著性比较的是零差异，不能代替 5 千克这条线。",
        "小幅增产可以有统计证据，同时没有达到实用要求。",
      ],
    },
  },
} satisfies Guides;
