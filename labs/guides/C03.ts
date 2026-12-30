import type { Guides, Row, Tone, Trace } from "./types.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import {
  binomialPMF,
  choose,
  fmt,
  hyper,
  invZ,
  normalParts,
  normalPDF,
  poissonPMF,
  seq,
  square,
  sum,
  zCDF,
} from "../stats.ts";

// Keep the value used for plotting separate from its rounded label.
const decimal = (x: number, digits = 4) =>
  Math.abs(x) >= 1e-10 && Math.abs(x) < 1e-5 ? x.toFixed(10).replace(/0+$/, "") : fmt(x, digits);
const probability = (label: string, value: number, tone: Tone = "green", digits = 4): Row =>
  row(label, value, tone, decimal(value, digits));
const curve = (lo: number, hi: number, f: (x: number) => number, steps = 100): Trace["points"] =>
  seq(steps + 1).map((i) => {
    const x = i === steps ? hi : lo + ((hi - lo) * i) / steps;
    return [x, f(x)];
  });
const dice = seq(36).map((index) => {
  const i = Math.floor(index / 6) + 1,
    j = (index % 6) + 1;
  return { i, j, total: i + j };
});

export default {
  "C03-U01": {
    block: 1,
    title: "一格记录与一组结果",
    setup:
      "先掷红骰再掷白骰，各记一次点数，两枚骰子都公平且独立。换一条记录或修改点数和的要求，看看哪些格子合格。",
    controls: [
      pick("红骰和白骰", ["1 和 6", "6 和 1", "3 和 3", "6 和 6"]),
      pick("点数和", ["等于", "不超过", "至少"]),
      dial("界限", 1, 13, 1, 7),
    ],
    compare: { label: "和不超过 12", values: [3, 1, 12] },
    frames: ([sample, op, k]) => {
      const index = [5, 30, 14, 35][sample],
        { i, j, total } = dice[index];
      const match = (s: number) => [s === k, s <= k, s >= k][op];
      const a = dice.filter((t) => match(t.total)).length;
      const kind =
        a === 0
          ? "不可能事件"
          : a === 36
            ? "必然事件"
            : a === 1
              ? "只含一个点的基本事件"
              : "含多个点的随机事件";
      const symbol = ["=", tex`\le`, tex`\ge`][op];
      return [
        {
          title: "每次只落一格",
          why: "按顺序记数，行看红骰，列看白骰。每行都能配六列，所有格子合起来叫样本空间 Ω。",
          math: tex`|\Omega|=6\times6=36,\quad \omega=(${i},${j})`,
          result: `第 ${i} 行第 ${j} 列给出这次记录，点数和为 ${total}。${i === j ? "两枚点数相同，交换后仍在原格。" : "交换两枚点数会换格，和却不变。"}`,
          figure: tiles(
            "格内先写红骰，再写白骰。绿色只标本次记录。",
            6,
            dice.map((d, t) => cell(`${d.i},${d.j}`, t === index ? "green" : "gray")),
          ),
        },
        {
          title: "用条件圈出事件",
          why: "事件 A 收进所有满足要求的格子。把格内点对换写成和，同一个和可以出现在好几行。",
          math: tex`A=\{(i,j)\in\Omega\mid i+j${symbol}${k}\}`,
          result: `和${["等于", "不超过", "至少为"][op]} ${k} 的有 ${a} 格。这次的 ${total} ${match(total) ? "满足" : "不满足"}条件，事件${match(total) ? "发生" : "未发生"}。`,
          figure: tiles(
            "绿色格子一起构成 A，灰色格子都在 A 外。",
            6,
            dice.map((d) => cell(d.total, match(d.total) ? "green" : "gray")),
          ),
        },
        {
          title: "检查覆盖了多少格",
          why: "没有合格格子就不可能发生，覆盖全部就一定发生。这里每格等可能，合格格数除以总格数还能给出概率。",
          math: tex`P(A)=\frac{|A|}{36}=\frac{${a}}{36}`,
          result: `合格 ${a} 格，余下 ${36 - a} 格。这是${kind}，本次是否命中不会改变这项分类。`,
          figure: bars("两条分别计数，长度合计为 36 格。", [row("合格", a), row("不合格", 36 - a, "gray")], 36),
        },
      ];
    },
    check: {
      question: "两盆苗分别编号甲、乙，逐盆记开花或未开花，四种记录都可能。恰好一盆开花包含几个样本点？",
      answers: ["1 个", "2 个", "3 个"],
      correct: 1,
      feedback: [
        "只记总盆数才会把两条记录合并。",
        "甲开乙未开、甲未开乙开分别占一个点。",
        "两盆都开也有花，却不满足恰好一盆。",
      ],
    },
  },
  "C03-U02": {
    block: 2,
    title: "两个分母各数什么",
    setup: "一枚公平骰子独立掷出一串示例点数。改变查看的次数和达标线，比较已记录的达标频率与下一掷的达标概率。",
    controls: [dial("查看前几次", 4, 20, 1, 10, "次"), dial("至少几点达标", 2, 6, 1, 6, "点")],
    compare: { label: "前 18 次看 5 点以上", values: [18, 5] },
    frames: ([n, k]) => {
      const data = [3, 5, 2, 4, 6, 5, 1, 1, 4, 3, 6, 5, 2, 2, 6, 4, 1, 6, 4, 3].slice(0, n);
      const m = data.filter((x) => x >= k).length,
        count = 7 - k,
        f = m / n,
        p = count / 6;
      const diff = m * 6 - count * n;
      return [
        {
          title: "数已经掷出的点数",
          why: "每次掷骰只记一条。事件 A 是达到分数线，频率 W 的分母 n 是看过的记录数，分子 m 是其中达标的次数。",
          math: tex`W(A)=\frac{m}{n}=\frac{${m}}{${n}}`,
          result: `前 ${n} 次有 ${m} 次达到 ${k} 点或以上，频率约为 ${decimal(f)}。`,
          figure: tiles(
            "从左到右逐行读，每个绿色格子贡献一次达标。",
            5,
            data.map((x) => cell(x, x >= k ? "green" : "gray")),
          ),
        },
        {
          title: "换成一次的所有可能",
          why: "预测下一掷要看骰子的六个面。它们机会相同，能直接按面数分配概率，过去掷出几次不影响这一步。",
          math: tex`P(A)=\frac{6-${k}+1}{6}=\frac{${count}}6`,
          result: `${k === 6 ? "只有 6 点这一个面达标" : `从 ${k} 到 6 共 ${count} 个达标面`}，独立再掷一次的达标概率约为 ${decimal(p)}。`,
          figure: tiles(
            "这里一格代表一个可能的面，六格合起来才是一次试验的所有可能。",
            6,
            seq(6).map((i) => cell(i + 1, i + 1 >= k ? "purple" : "gray")),
          ),
        },
        {
          title: "比较同一件事的两种数",
          why: "频率和概率都在 0 到 1 之间，可以相减。有限记录有波动，先乘 100 才能把差说成百分点。",
          math: tex`W(A)-P(A)=\frac{${m}}{${n}}-\frac{${count}}6`,
          result:
            diff === 0
              ? "两条齐平，这批碰巧与理论值相同。多掷一次仍可能分开。"
              : `这批频率比模型概率${diff > 0 ? "高" : "低"}约 ${decimal((100 * Math.abs(diff)) / (6 * n), 2)} 个百分点。下一次不用补偿这段差距。`,
          figure: bars(
            "两条用同一刻度，绿色随记录段变化，紫色只随达标线变化。",
            [probability("这批频率", f), probability("下次概率", p, "purple")],
            1,
          ),
        },
      ];
    },
    check: {
      question:
        "八张等可能抽到的标签中有两张印星。每次抽后放回并混匀，12 次抽中星 5 次。下次独立抽到星的概率是多少？",
      answers: ["5/12", "1/2", "2/8"],
      correct: 2,
      feedback: [
        "5/12 是这批记录中的频率。",
        "有星和无星两类所含标签数不同，不能平分概率。",
        "放回后仍有八张等可能的标签，其中两张印星。",
      ],
    },
  },
  "C03-U03": {
    block: 3,
    title: "已知一项后还剩几株",
    setup:
      "12 株苗里 6 株有斑点，4 株有锯齿，等机会抽一株。调整两种特征重叠的株数，试着先知道其中一项，再判断另一项。",
    controls: [dial("两种都有", 0, 4, 1, 3, "株"), pick("已知条件", ["有锯齿", "有斑点"])],
    compare: { label: "重叠 2 株", values: [2, 0] },
    frames: ([both, given]) => {
      const b = given ? 6 : 4,
        a = given ? 4 : 6,
        B = given ? "斑点" : "锯齿",
        A = given ? "锯齿" : "斑点",
        either = a + b - both;
      return [
        {
          title: "每株只放进一格",
          why: "把要问的特征叫 A，已知特征叫 B。两项都有叫交集，从各自总数里扣掉交集才是只具备一项的株数。",
          math: tex`|A\cap B|=${both},\quad |A\setminus B|=${a}-${both}`,
          result: `只带${A}的有 ${a - both} 株，只带${B}的有 ${b - both} 株。${both === 0 ? "交集为空，两项互斥。" : `另有 ${both} 株两项都有。`}`,
          figure: tiles(
            "一格一株，双表示两项都有，无表示两项都没有。",
            4,
            seq(12).map((i) =>
              i < both
                ? cell("双", "purple")
                : i < a
                  ? cell(A)
                  : i < either
                    ? cell(B, "blue")
                    : cell("无", "gray"),
            ),
          ),
        },
        {
          title: "至少一项与两项都无",
          why: "两类株数直接相加，会把交集数两次。减去一次得到并集，剩下的就是并集的补事件。",
          math: [
            tex`P(A\cup B)=\frac{${a}+${b}-${both}}{12}=\frac{${either}}{12}`,
            tex`P(\overline{A\cup B})=1-\frac{${either}}{12}`,
          ],
          result: `有任一特征的占 ${either}/12，两项都无的占 ${12 - either}/12。${both === 0 ? "互斥仍漏掉了两项都无的苗，所以两项不互为补事件。" : "两项都有的苗已经算在第一条里。"}`,
          figure: bars(
            "两条覆盖全部 12 株，互不重叠。",
            [row("至少一项", either), row("两项都无", 12 - either, "gray")],
            12,
          ),
        },
        {
          title: "只在已知范围内数",
          why: `已知 B 发生，就只在有${B}的 ${b} 株中挑。竖线右边是已知条件，分子要在留下的苗里找同时有${A}的。`,
          math: tex`P(A\mid B)=\frac{P(A\cap B)}{P(B)}=\frac{${both}/12}{${b}/12}=\frac{${both}}{${b}}`,
          result: `分母从 12 换成 ${b}，其中 ${both} 株有${A}，条件概率为 ${both}/${b}。`,
          figure: tiles(
            `这里只保留有${B}的苗，紫色格子同时有${A}。`,
            b,
            seq(b).map((i) => (i < both ? cell("双", "purple") : cell(B, "blue"))),
          ),
        },
        {
          title: "还原交集并判断独立",
          why: "先取到 B，再看其中 A 占多少，两项相乘就回到交集概率。只有当得知 B 不改变 A 的机会时，才可以直接乘两个原概率。",
          math: [
            tex`P(B)P(A\mid B)=\frac{${b}}{12}\cdot\frac{${both}}{${b}}=\frac{${both}}{12}`,
            tex`P(A)P(B)=\frac{6\cdot4}{12^2}=\frac{2}{12}`,
          ],
          result: `交集占 ${both}/12，${both === 2 ? "恰好等于两概率之积，两个特征独立。" : "与独立时的 2/12 不同，两个特征不独立。"}`,
          figure: bars(
            "同一分母下比较实际交集与独立时应有的交集。",
            [row("实际交集", both / 12, "purple", `${both}/12`), row("若独立", 2 / 12, "gray", "2/12")],
            4 / 12,
          ),
        },
      ];
    },
    check: {
      question: "从编号 1 至 8 的卡片中等机会抽一张。已知编号是偶数，编号大于 5 的概率是多少？",
      answers: ["2/4", "2/8", "3/4"],
      correct: 0,
      feedback: [
        "留下 2、4、6、8 四张，其中 6 和 8 大于 5。",
        "这是从全部卡片抽到大于 5 的偶数的概率。",
        "5 以上的 6、7、8 中，7 已被偶数条件排除。",
      ],
    },
  },
  "C03-U04": {
    block: 2,
    title: "叶片数与叶长怎样读",
    setup:
      "假设一株苗的叶片数等可能为 1 到 4 片，最长叶片的实际长度在 0 到 5 厘米间均匀分布。移动同一个数字界限，分别读恰好、至多和尺子读数的概率。",
    controls: [dial("数字界限", 1, 4, 1, 3), pick("尺子最小刻度", ["1 厘米", "0.1 厘米"], 1)],
    compare: { label: "整厘米读到 2", values: [2, 0] },
    frames: ([k, fine]) => {
      const h = fine ? 0.1 : 1,
        lo = k - h / 2,
        hi = k + h / 2;
      return [
        {
          title: "一根柱就是一份概率",
          why: "叶片数 X 是离散变量，能列出每个可能值。四种片数机会相同，概率质量就是每个整数各自分到的概率。",
          math: tex`P(X=${k})=\frac14,\quad P(X\le ${k})=\frac{${k}}4`,
          result: `紫色这一条表示恰有 ${k} 片。把它和所有更小的片数合起来，至多 ${k} 片的概率为 ${k / 4}。`,
          figure: bars(
            "紫色标界限，绿色在界限以下，灰色不计入累计概率。",
            seq(4).map((i) => row(`${i + 1} 片`, 0.25, i + 1 === k ? "purple" : i + 1 < k ? "green" : "gray")),
            0.3,
          ),
        },
        {
          title: "长度看面积",
          why: "实际长度 Y 可以连续细分。均匀分布把总面积 1 铺在 5 厘米上，高度是每厘米 0.2，单独一点没有宽度。",
          math: [tex`P(Y=${k})=0`, tex`P(Y\le ${k})=\int_0^{${k}}\frac15\,dy=\frac{${k}}5`],
          result: `从 0 到 ${k} 厘米的矩形面积为 ${k / 5}。同样问不超过 ${k}，片数要加柱高，长度要累积面积。`,
          figure: {
            kind: "plot",
            caption: "整条水平线给出密度，左边填充的面积给出累计概率。",
            x: "叶长（厘米）",
            y: "密度（每厘米）",
            xlim: [0, 5],
            ylim: [0, 0.26],
            marks: [row("界限", k, "purple")],
            series: [
              {
                label: "左侧面积",
                points: [
                  [0, 0.2],
                  [k, 0.2],
                ],
                mode: "area",
                tone: "green",
              },
              {
                label: "长度密度",
                points: [
                  [0, 0.2],
                  [5, 0.2],
                ],
                tone: "blue",
              },
            ],
          },
        },
        {
          title: "尺上一个数代表一段",
          why: "按最小刻度四舍五入时，读数左右各半格内的长度会记成同一个数。先找两端，再用区间宽度乘密度。",
          math: tex`P(${lo}\le Y<${hi})=\frac{${h}}5=${h / 5}`,
          result: `尺上读到 ${k} 厘米对应宽 ${h} 厘米的一段，概率为 ${h / 5}。刻度更细，归入同一读数的长度更少。`,
          figure: line(
            "数轴放大读数附近，色带是会被记为该读数的长度范围，单位为厘米。",
            k - h,
            k + h,
            [row("读数", k)],
            [row("左端", lo, "purple"), row("右端", hi, "blue")],
            [lo, hi],
          ),
        },
      ];
    },
    check: {
      question: "一台电子秤只显示 0.5 克的整数倍，物品的实际质量按连续变量建模。屏幕显示 4 克对应什么？",
      answers: ["实际质量恰等于 4 克", "一段质量归入一个离散读数"],
      correct: 1,
      feedback: [
        "精确等于一个点的概率为零，秤还有有限的分辨率。",
        "相近的质量会显示成同一个数，读数的可能值能逐项列出。",
      ],
    },
  },
  "C03-U05": {
    block: 2,
    title: "点数和怎样累加",
    setup: "公平六面骰子独立掷两次，记点数和为 X。移动界限，再决定是否计入界限本身，看看概率差了几格。",
    controls: [dial("点数和界限", 2, 12, 1, 8), pick("计入规则", ["不超过", "小于"])],
    compare: { label: "严格小于 8", values: [8, 1] },
    frames: ([k, strict]) => {
      const counts = seq(11).map((i) => dice.filter((d) => d.total === i + 2).length);
      const eq = counts[k - 2],
        below = sum(counts.slice(0, k - 2)),
        hit = below + (strict ? 0 : eq);
      const left = Math.max(1, k - 6),
        right = Math.min(6, k - 1);
      return [
        {
          title: "沿斜线找相同的和",
          why: "行是第一次点数，列是第二次点数。固定和 k 后，第二次必须补到 k，且两次都只能在 1 到 6 之间。",
          math: tex`j=${k}-i,\quad ${left}\le i\le ${right}`,
          result: `第一次可从 ${left} 取到 ${right}，和为 ${k} 的斜线有 ${eq} 格。每个有序点对的概率都是 1/36。`,
          figure: tiles(
            "每格写两次点数的和，紫色圈出恰好等于界限的格子。",
            6,
            dice.map((d) => cell(d.total, d.total === k ? "purple" : "gray")),
          ),
        },
        {
          title: "把同一条斜线并成一条",
          why: "每格只对应一个和，格子互不重叠。把各条斜线的格数除以 36，就得到各个和的概率，不能把 11 个和等分。",
          math: tex`P(X=${k})=\frac{${eq}}{36},\qquad \sum_{j=2}^{12}P(X=j)=1`,
          result: `和为 7 有 6 格，和为 2 只有 1 格。紫色这条的概率为 ${eq}/36，绿色各条合计 ${below}/36。`,
          figure: bars(
            "标签是点数和，每条长度按概率绘制，紫色标出界限。",
            counts.map((count, i) =>
              row(
                String(i + 2),
                count / 36,
                i + 2 === k ? "purple" : i + 2 < k ? "green" : "gray",
                `${count}/36`,
              ),
            ),
            6 / 36,
          ),
        },
        {
          title: "看清端点是否留下",
          why: "累计函数 F 把界限本身也算进来。整数和若严格小于 k，最大只算到 k−1，因此两个问题相差界限这一条。",
          math: tex`P(X${strict ? "<" : tex`\le`}${k})=F(${k - strict})=\frac{${hit}}{36}`,
          result: `${strict ? "排除" : "计入"}和为 ${k} 的 ${eq} 格后，共 ${hit} 格，概率约为 ${decimal(hit / 36)}。换一个不等号会相差 ${eq}/36。`,
          figure: table(
            "上下两行相差恰好一条斜线，绿色标出所选规则。",
            ["条件", "格数", "累计概率"],
            [0, 1].map((s) => {
              const n = below + (s ? 0 : eq);
              return [`X ${s ? "＜" : "≤"} ${k}`, n, s === strict ? cell(`${n}/36`) : `${n}/36`];
            }),
            { index: 1 },
          ),
        },
      ];
    },
    check: {
      question:
        "一盒中红笔支数 X 只能取整数。已知不超过 3 支的概率是 0.7，恰有 3 支的概率是 0.2。少于 3 支的概率是多少？",
      answers: ["0.5", "0.7", "0.9"],
      correct: 0,
      feedback: [
        "从累计到 3 的概率里减去恰有 3 支的部分，得到 0.5。",
        "0.7 把边界上的 3 支也包括了。",
        "再加 0.2 会把 3 支这一项算两遍。",
      ],
    },
  },
  "C03-U06": {
    block: 2,
    title: "一块面积，两种算法",
    setup:
      "设叶尖到刻线的距离 X 在 0 到 1 厘米内，密度从 0 沿直线升到每厘米 2。移动左右界限，比较梯形面积和两端累计概率之差。",
    controls: [dial("左端 a", 0, 0.4, 0.1, 0.2, "厘米"), dial("右端 b", 0.5, 1, 0.1, 0.8, "厘米")],
    compare: { label: "只看 0.4 到 0.5", values: [0.4, 0.5] },
    frames: ([left, right]) => {
      const i = Math.round(10 * left),
        j = Math.round(10 * right),
        a = i / 10,
        b = j / 10;
      const fa = (i * i) / 100,
        fb = (j * j) / 100,
        area = (j * j - i * i) / 100;
      const marks = [row("a", a, "purple"), row("b", b, "orange")];
      return [
        {
          title: "先核对整块面积",
          why: "横轴每向右走一厘米，高度升高 2，所以区间内密度是横坐标的两倍。三角形底乘高再除以 2，正好给出总概率 1。",
          math: tex`f(x)=2x\ (0\le x\le1),\qquad \tfrac12\times1\times2=1`,
          result: `两端的高度分别为每厘米 ${i / 5} 和 ${j / 5}。最高处达到 2 也合理，概率还要看宽度。`,
          figure: {
            kind: "plot",
            caption: "全三角形表示总概率，竖线只标出要量的两处位置。",
            x: "距离（厘米）",
            y: "密度（每厘米）",
            marks,
            series: [
              {
                label: "全部面积",
                tone: "blue",
                mode: "area",
                points: [
                  [0, 0],
                  [1, 2],
                ],
              },
            ],
          },
        },
        {
          title: "用两端的平均高度",
          why: "截出的图形两边竖直，上边是直线。两端高度的平均数乘宽度是精确面积，左端为零时同样适用。",
          math: [tex`P(a<X\le b)=\frac{2a+2b}{2}(b-a)`, tex`=${(j + i) / 10}\times ${(j - i) / 10}=${area}`],
          result: `平均高度是每厘米 ${(i + j) / 10}，宽 ${(j - i) / 10} 厘米，所选概率为 ${area}。单独增删一个端点不改变面积。`,
          figure: {
            kind: "plot",
            caption: "只为 a 到 b 之间的面积着色，直线外的部分不计。",
            x: "距离（厘米）",
            y: "密度（每厘米）",
            marks,
            series: [
              {
                label: "所取面积",
                tone: "green",
                mode: "area",
                points: [
                  [a, 2 * a],
                  [b, 2 * b],
                ],
              },
              {
                label: "密度",
                tone: "blue",
                points: [
                  [0, 0],
                  [1, 2],
                ],
              },
            ],
          },
        },
        {
          title: "再用累计曲线作差",
          why: "从 0 到 x 的小三角形底为 x、高为 2x，所以累计概率是 x 的平方。累计到右端后扣掉左端以前的整块面积。",
          math: [tex`F(x)=\int_0^x 2t\,dt=x^2\quad(0\le x\le1)`, tex`F(b)-F(a)=${fb}-${fa}=${area}`],
          result: `两点的纵坐标从 ${fa} 升到 ${fb}，升幅 ${area} 等于刚才的面积。这张图直接读高度差。`,
          figure: {
            kind: "plot",
            caption: "纵轴已换成累计概率，两个点分别是两端的累计值。",
            x: "距离（厘米）",
            y: "累计概率",
            marks,
            series: [
              { label: "累计曲线", tone: "blue", points: curve(0, 1, square) },
              {
                label: "端点",
                tone: "purple",
                mode: "dots",
                points: [
                  [a, fa],
                  [b, fb],
                ],
              },
            ],
          },
        },
        {
          title: "把三段拼回全长",
          why: "左边、选中段和右边互不重叠且盖满全部可能。右边还剩多少，直接用 1 减去累计到右端的概率。",
          math: tex`F(a)+[F(b)-F(a)]+[1-F(b)]=1`,
          result: `左段 ${fa}，中段 ${area}，右段 ${(100 - j * j) / 100}，三段相加正好是 1。这里的条长表示概率，和厘米数不同。`,
          figure: {
            kind: "parts",
            caption: "从左向右按概率拼接，长度为零的段省去。",
            max: 1,
            rows: [
              {
                label: "总概率",
                parts: [
                  probability("左段", fa, "purple"),
                  probability("中段", area),
                  probability("右段", (100 - j * j) / 100, "orange"),
                ].filter((r) => r.value > 0),
              },
            ],
          },
        },
      ];
    },
    check: {
      question: "一条连续密度曲线在 2 到 3 之间是斜直线，两端高度分别为 0.2 和 0.6。落在这段的概率是多少？",
      answers: ["0.6", "0.8", "0.4"],
      correct: 2,
      feedback: [
        "0.6 只是右端的密度，整段没有这样高。",
        "两端相加后要除以 2 才是平均高度。",
        "平均高度 0.4 乘宽度 1，得到面积 0.4。",
      ],
    },
  },
  "C03-U07": {
    block: 1,
    title: "中断的比赛怎样分奖金",
    setup:
      "五局三胜，甲以 2 比 1 领先时中断，原约定胜者独得奖金。假设各局独立，改变甲每局胜率和奖金，看看按继续比赛的期望能分多少。",
    controls: [pick("甲每局胜率", ["25%", "50%", "75%"], 1), dial("总奖金", 40, 200, 20, 100, "元")],
    compare: { label: "甲每局仅赢四分之一", values: [0, 100] },
    frames: ([level, prize]) => {
      const p = (level + 1) / 4,
        q = 1 - p,
        paths = [p * p, p * q, q * p, q * q],
        win = 1 - q * q,
        share = prize * win;
      return [
        {
          title: "把还没打的两局列全",
          why: "甲再赢一局就结束。即使第四局已经决出胜负，也在纸上补记一个第五局结果。各局独立，所以每条顺序的概率用乘法。",
          math: tex`p=${p},\quad q=1-p=${q},\quad pq=${p * q}`,
          result: `甲先赢、乙后赢这条路径占 ${p * q}。${p === 0.5 ? "四条路径恰好等可能。" : "四条路径并非等可能，不能只数条数。"}`,
          figure: table(
            "前两行的第五局是假想的，给谁发奖金只看实际胜者。",
            ["第四局", "第五局", "路径概率", "胜者"],
            paths.map((v, i) => [
              i < 2 ? "甲" : "乙",
              i % 2 ? "乙" : "甲",
              v,
              i === 3 ? cell("乙", "purple") : cell("甲"),
            ]),
          ),
        },
        {
          title: "把路径合并到胜者",
          why: "乙落后一局，翻盘必须连赢两局。末行以外的三条路径互斥，概率相加就是甲最终获胜的机会，也可用 1 减去末行。",
          math: [tex`P(W_B)=q^2=${q * q}`, tex`P(W_A)=1-q^2=${win}`],
          result: `甲当前的单局胜率为 ${p}，整场获胜概率为 ${win}。乙的机会只占右边的 ${q * q}。`,
          figure: {
            kind: "parts",
            caption: "把所有可能按胜者拼成总概率 1。",
            max: 1,
            rows: [{ label: "整场", parts: [probability("甲胜", win), probability("乙胜", q * q, "purple")] }],
          },
        },
        {
          title: "给每种所得配权重",
          why: "记甲真正赛完拿到的金额为 X。赢时拿全额，输时拿零元，把各笔钱乘以对应机会再相加，得到长期平均所得。",
          math: tex`E(X)=${prize}\times ${win}+0\times ${q * q}=${share}`,
          result: `甲的期望是 ${share} 元。它落在两种金额之间，真正赛完只会落到两端之一。`,
          figure: line(
            "两个点是甲可能拿到的钱，参考线标按概率加权的平均金额，单位为元。",
            0,
            prize,
            [row("输", 0, "gray"), row("赢", prize)],
            [row("期望", share, "purple")],
          ),
        },
        {
          title: "用总额核对分配",
          why: "每种结局两人所得都加成同一笔奖金。两份期望也应加成总额，即使一人赢时另一人一定输，期望仍能相加。",
          math: tex`E(${prize}-X)=${prize}-${share}=${prize - share}`,
          result: `按继续比赛的机会分，甲领 ${share} 元，乙领 ${prize - share} 元。比分只告诉我们各自还要赢几局。`,
          figure: bars(
            "条长是中断时按期望分到的金额，单位为元。",
            [row("甲", share), row("乙", prize - share, "purple")],
            prize,
          ),
        },
      ];
    },
    check: {
      question: "一个盒里有四张等可能抽到的券，三张写 2 分，一张写 10 分。抽一张的期望得分是多少？",
      answers: ["6 分", "4 分", "2 分"],
      correct: 1,
      feedback: [
        "只平均两种分值，相当于让它们各占一半。",
        "四张券等可能，分值之和为 16，除以 4 得 4 分。",
        "2 分出现得最多，另有一次机会能拿 10 分，也要算进去。",
      ],
    },
  },
  "C03-U08": {
    block: 1,
    title: "改记分后离中心多远",
    setup:
      "四张等可能的分数卡写着 2、4、4、6，抽一张得 X 分。把分数乘一个数再加固定分，看看中心、离差和方差各怎么变。",
    controls: [dial("乘数 a", -2, 3, 1, 2), dial("加分 b", 0, 6, 1, 1, "分")],
    compare: { label: "只加 4 分", values: [1, 4] },
    frames: ([a, b]) => {
      const x = [2, 4, 4, 6],
        y = x.map((t) => a * t + b),
        mu = 4 * a + b,
        d = y.map((t) => t - mu),
        v = 2 * a * a;
      return [
        {
          title: "把中心一起移动",
          why: "每张卡的权重都是四分之一，包括两张相同的 4 分卡。把四个新分数平均，乘数和固定加分都会作用到原来的中心。",
          math: [tex`E(X)=\frac{2+4+4+6}{4}=4`, tex`Y=aX+b,\quad E(Y)=4a+b=${mu}`],
          result: `新中心为 ${mu} 分。${a < 0 ? "负乘数把卡片的高低顺序反过来了。" : a === 0 ? "四张卡全部落在中心。" : "两张原来同分的卡仍重合在中心。"}`,
          figure: line(
            "每张新卡各占一个点，分数相同的点也都保留，参考线是新中心。",
            Math.min(...y) - 1,
            Math.max(...y) + 1,
            y.map((t, i) => row(`卡 ${i + 1}`, t)),
            [row("新中心", mu, "purple")],
          ),
        },
        {
          title: "先看带方向的离差",
          why: "离差是卡片得分减中心。每张卡加了 b，中心也加了 b，相减后只剩原来离差的 a 倍。",
          math: tex`Y-E(Y)=a(X-4),\qquad E[Y-E(Y)]=0`,
          result: `四张卡的新离差为 ${d.join("、")} 分，合计为 0。${a === 0 ? "这次每张都没有偏离。" : "直接求平均会让左右两边抵消。"}`,
          figure: table(
            "逐行看原分、变换后的分数和新离差，最后一列保留正负号。",
            ["原分", "新分", "新中心", "离差"],
            x.map((t, i) => [t, y[i], mu, cell(d[i], d[i] < 0 ? "orange" : "green")]),
          ),
        },
        {
          title: "平方后再按机会平均",
          why: "离差平方都非负。这里列的是全部等可能的卡片，用四分之一作权重，求得的是分布的方差。",
          math: [
            tex`\operatorname{Var}(X)=\frac{4+0+0+4}{4}=2`,
            tex`\operatorname{Var}(Y)=\frac{${d[0] ** 2}+0+0+${d[3] ** 2}}{4}=${v}`,
          ],
          result: `两端卡片各贡献 ${square(d[0]) / 4} 分²，方差为 ${v} 分²。加分项不改变这四个平方。`,
          figure: bars(
            "各条是新离差的平方，还没除以 4。",
            d.map((t, i) => row(`卡 ${i + 1}`, t * t)),
            Math.max(1, d[0] ** 2),
          ),
        },
        {
          title: "区分方差和标准差",
          why: "每个离差乘 a，平方后就乘 a²。方差开平方才回到分数单位，倍数随之变为 a 的绝对值。",
          math: [tex`\operatorname{Var}(Y)=(${a})^2\times 2=${v}`, tex`\sigma_Y=|${a}|\sqrt 2`],
          result: `方差是原来的 ${a * a} 倍，标准差是原来的 ${Math.abs(a)} 倍，约为 ${decimal(Math.sqrt(v))} 分。`,
          figure: table(
            "同列比较，方差和标准差的单位不同。",
            ["记分", "方差（分²）", "标准差（分）"],
            [
              ["原来", 2, decimal(Math.sqrt(2))],
              ["现在", cell(v), cell(decimal(Math.sqrt(v)))],
            ],
          ),
        },
        {
          title: "再抽一次和抄一遍",
          why: "放回混匀后独立再抽一次，两个新分数相减时负号也要平方，两份方差相加。抄写同一次分数再相减，差恒为零。",
          math: tex`\operatorname{Var}(Y_1-Y_2)=${v}+${v}=${2 * v}`,
          result: `独立两抽的差有 ${2 * v} 分²的方差。${a === 0 ? "乘数为零，两种做法都没有波动。" : "抄写作差的方差为 0，不能把同一次当独立两次。"}`,
          figure: bars(
            "比较两种差值的方差，单位为分²。",
            [row("独立重抽", 2 * v), row("同次抄写", 0, "gray")],
            Math.max(1, 2 * v),
          ),
        },
      ];
    },
    check: {
      question: "一次测量的方差是 3。对同一次读数先乘 −2，再加 5，新方差是多少？",
      answers: ["−6", "17", "12"],
      correct: 2,
      feedback: [
        "方差是平方离差的平均，不会带负号。",
        "加 5 会把中心也推高 5，不应再给方差加 5。",
        "离差乘 −2 后平方变为原来的 4 倍，4 乘 3 得 12。",
      ],
    },
  },
  "C03-U09": {
    block: 2,
    title: "哪几粒发芽与发了几粒",
    setup:
      "一排种子逐粒记发芽为 1，未发芽为 0，假定彼此独立且发芽率相同。改变总粒数、单粒发芽率和未发芽数，比较指定位置与只问总数的机会。",
    controls: [
      dial("总粒数 n", 4, 12, 1, 6, "粒"),
      pick("单粒发芽率", ["25%", "50%", "75%"], 2),
      dial("恰有几粒未发芽", 0, 4, 1, 2, "粒"),
    ],
    compare: { label: "12 粒中发芽 10 粒", values: [12, 2, 2] },
    frames: ([n, level, m]) => {
      const p = (level + 1) / 4,
        q = 1 - p,
        k = n - m,
        one = p ** k * q ** m,
        ways = Math.round(choose(n, k)),
        mass = ways * one;
      return [
        {
          title: "先给一粒记分",
          why: "指示变量 I 只取 0 或 1。发芽概率叫 p，另一种结果分到剩下的概率。这一粒就有一个两点分布。",
          math: tex`P(I=1)=${p},\quad P(I=0)=1-p=${q}`,
          result: `1 的概率是 ${p}，0 的概率是 ${q}。期望为 0 乘 ${q} 加 1 乘 ${p}，也就是 ${p}。`,
          figure: bars(
            "两条表示单粒的两种结果，长度相加为 1。",
            [probability("0 未发芽", q, "gray"), probability("1 发芽", p)],
            1,
          ),
        },
        {
          title: "固定一条具体记录",
          why: "假设所有发芽的都排在前面。独立让各位置的概率相乘，每个 1 提供一个 p，每个 0 提供一个 1−p。",
          math: tex`P(A)=${p}^{${k}}\times ${q}^{${m}}`,
          result: `这条指定记录有 ${k} 个 1 和 ${m} 个 0，整条发生的概率约为 ${decimal(one, 8)}。`,
          figure: tiles(
            "从左向右逐行读，这里只展示一种排列。",
            Math.min(n, 6),
            seq(n).map((i) => (i < k ? cell(1) : cell(0, "gray"))),
          ),
        },
        {
          title: "放开对位置的限制",
          why: "只规定发芽总数时，从 n 个位置挑出 k 个放 1，其他位置自动填 0。不同排列互斥，每条都含同样多的两种因子。",
          math: [tex`\binom{${n}}{${k}}=\frac{${n}!}{${k}!\,${m}!}=${ways}`, tex`P(X=${k})=${ways}\,P(A)`],
          result: `共有 ${ways} 种位置选法，恰好 ${k} 粒发芽的概率约为 ${decimal(mass, 8)}。${ways === 1 ? "这次只有一种排法，两条等长。" : `只问总数的概率是指定排列的 ${ways} 倍。`}`,
          figure: bars("用同一刻度比较一条排列和全部合格排列。", [
            probability("指定位置", one, "purple", 8),
            probability("只问总数", mass, "green", 8),
          ]),
        },
        {
          title: "把各个总数放在一起",
          why: "固定 n 粒，每粒只分两类，彼此独立且概率 p 相同，所有指示变量相加就服从二项分布。可能的总数从 0 到 n。",
          math: [tex`X=\sum_{i=1}^{${n}}I_i\sim B(${n},${p})`, tex`P(X=j)=\binom{${n}}j p^j(1-p)^{${n}-j}`],
          result: `共有 ${n + 1} 种总数，紫色标出 ${k} 粒。若各粒受同一因素影响而相关，就不能照用这些概率。`,
          figure: bars(
            "每条是一种发芽总数的概率，所有条的概率加起来是 1。",
            seq(n + 1).map((j) =>
              probability(`${j} 粒`, binomialPMF(j, n, p), j === k ? "purple" : "green", 6),
            ),
          ),
        },
        {
          title: "总数与比例的波动",
          why: "单粒的平方仍等于自身，方差是 p 乘 1−p。独立求和时方差相加，改成比例再除以 n，方差随之除以 n²。",
          math: [
            tex`E(X)=np=${n * p},\quad \operatorname{Var}(X)=np(1-p)=${n * p * q}`,
            tex`\operatorname{Var}(X/n)=\frac{p(1-p)}n`,
          ],
          result: `预期发芽 ${n * p} 粒，比例的标准差约为 ${decimal(Math.sqrt((p * q) / n))}。固定 p 增加总粒数，总数更分散，比例却更集中。`,
          figure: table(
            "次数换成比例后，中心和标准差都除以总粒数。",
            ["记录", "期望", "标准差"],
            [
              ["发芽数", n * p, decimal(Math.sqrt(n * p * q))],
              ["发芽比例", p, cell(decimal(Math.sqrt((p * q) / n)))],
            ],
          ),
        },
      ];
    },
    check: {
      question:
        "五盏灯各自独立地以相同概率点亮，概率在 0 与 1 之间。恰亮四盏的概率是只有第五盏不亮的概率的几倍？",
      answers: ["5 倍", "4 倍", "1 倍"],
      correct: 0,
      feedback: [
        "不亮的灯有五个可选位置，每种排列等可能且互斥。",
        "四是亮灯数，位置要从全部五盏里选。",
        "固定第五盏漏掉了其余四个可能的熄灯位置。",
      ],
    },
  },
  "C03-U10": {
    block: 2,
    title: "从至少两株到至少一株",
    setup:
      "独立查看 100 株苗，每株出现标记的概率相同，先问至少两株带标记的机会。再改为至少找到一株，调整单株概率和目标把握，反求最少要看多少株。",
    controls: [
      pick("单株概率 p", ["0.0056", "0.01", "0.02", "0.05", "0.1"]),
      pick("至少一株的目标", ["90%", "95%", "99%"], 1),
    ],
    compare: { label: "单株 1% 且目标 99%", values: [1, 2] },
    frames: ([level, goal]) => {
      const p = [0.0056, 0.01, 0.02, 0.05, 0.1][level],
        q = 1 - p,
        limit = [0.1, 0.05, 0.01][goal],
        target = 1 - limit;
      const none = q ** 100,
        once = 100 * p * q ** 99,
        tail = 1 - none - once;
      const bound = Math.log(limit) / Math.log1p(-p),
        n = Math.ceil(bound),
        hit = (m: number) => -Math.expm1(m * Math.log1p(-p));
      return [
        {
          title: "先数零株和一株",
          why: "记没有标记的概率为 q。零株要求 100 次都没遇到，一株要指定哪一次遇到，再让其余 99 次都没遇到。",
          math: [tex`q=1-${p}=${q},\qquad P(X=0)=q^{100}`, tex`P(X=1)=100pq^{99}`],
          result: `零株的概率约为 ${decimal(none, 7)}，一株约为 ${decimal(once, 7)}。第二条包含 100 种互斥的位置选法。`,
          figure: bars(
            "这两条是没有达到两株的所有情形。",
            [probability("零株", none, "gray", 7), probability("恰好一株", once, "purple", 7)],
            1,
          ),
        },
        {
          title: "留下至少两株",
          why: "总数从 0 到 100。把零株和恰好一株都去掉，就留下 2 到 100 株的全部可能，恰好两株要保留。",
          math: tex`P(X\ge2)=1-q^{100}-100pq^{99}`,
          result: `绿色部分约为 ${decimal(tail, 6)}。如果只扣零株，就会把紫色的一株也算进来。`,
          figure: {
            kind: "parts",
            max: 1,
            caption: "三段互不重叠，共占总概率 1。",
            rows: [
              {
                label: "100 株",
                parts: [
                  probability("零株", none, "gray", 6),
                  probability("一株", once, "purple", 6),
                  probability("至少两株", tail, "green", 6),
                ],
              },
            ],
          },
        },
        {
          title: "换问题，找出允许落空的概率",
          why: "现在只需遇到一株，样本量 n 未知。至少一株的反面只剩零株，把目标从 1 中扣掉就是落空概率的上限。",
          math: tex`1-q^n\ge ${target}\iff q^n\le ${limit}`,
          result: `要有 ${target * 100}% 的把握，允许落空至多 ${limit * 100}%。看 100 株时落空约为 ${decimal(none, 6)}，${none > limit ? "还得继续加株数" : "已经达标，可以检查更小的株数"}。`,
          figure: bars("落空概率越低越好，和上限比较即可。", [
            probability("看 100 株", none, "orange", 6),
            probability("落空上限", limit, "blue"),
          ]),
        },
        {
          title: "让指数里的株数显出来",
          why: "取对数可把幂次 n 移到前面。因为 q 在 0 和 1 之间，它的对数为负，两边同除时小于等于要反向。",
          math: [
            tex`n\ln(${q})\le\ln(${limit})`,
            tex`n\ge\frac{\ln(${limit})}{\ln(${q})}\approx ${decimal(bound, 5)}`,
          ],
          result: `实数下限落在 ${n - 1} 与 ${n} 之间。株数只能选整数，所以从界线向右找第一个点 ${n}。`,
          figure: line(
            "只放大下限附近，两个整数分居界线两侧。",
            n - 1.35,
            n + 0.35,
            [row("少一株", n - 1, "orange"), row("候选", n)],
            [row("下限", bound, "purple", decimal(bound, 5))],
          ),
        },
        {
          title: "多一株刚好跨过目标",
          why: "每增加一株，落空概率再乘 q，至少找到一株的概率就增大。只要前一个整数不足而当前整数够，就证明是最小值。",
          math: tex`1-q^{${n - 1}}<${target}\le 1-q^{${n}}`,
          result: `看 ${n - 1} 株约为 ${decimal(hit(n - 1), 8)}，看 ${n} 株约为 ${decimal(hit(n), 8)}。用未舍入的数判断，最少看 ${n} 株。`,
          figure: table(
            "保留足够小数位，看清两行离同一目标还有多远。",
            ["株数", "至少一株", "目标", "判断"],
            [n - 1, n].map((m) => [
              m,
              decimal(hit(m), 8),
              target,
              m === n ? cell("够") : cell("不足", "orange"),
            ]),
          ),
        },
      ];
    },
    check: {
      question: "每次独立抽签的中奖率为 0.5，至少中一次的概率要达到 0.9。最少抽几次？",
      answers: ["2 次", "3 次", "4 次"],
      correct: 2,
      feedback: [
        "两次都不中仍有 1/4 的机会，超过允许的 0.1。",
        "三次至少中一次为 0.875，即使写成一位小数也没有真正达标。",
        "四次都不中为 1/16，至少中一次为 0.9375，前一次仍不足。",
      ],
    },
  },
  "C03-U11": {
    block: 3,
    title: "同样的平均次数，机会分多细",
    setup:
      "一小时内有 n 次独立的信号检测，每次至多响一次且概率相同。固定或调整每小时平均响声数，再改检测次数，比较二项精确值和泊松近似值。",
    controls: [
      pick("一小时平均次数 λ", ["0.56", "1", "2", "4"]),
      pick("一小时检测次数 n", ["5", "20", "100", "500"], 2),
      dial("关注恰好响几次", 0, 4, 1, 1, "次"),
    ],
    compare: { label: "5 次检测平均响 4 次", values: [3, 0, 4] },
    frames: ([level, count, k]) => {
      const lambda = [0.56, 1, 2, 4][level],
        n = [5, 20, 100, 500][count],
        p = lambda / n;
      const bin = (j: number, m = n) => binomialPMF(j, m, lambda / m),
        pois = (j: number) => poissonPMF(j, lambda);
      const binTail = 1 - bin(0) - bin(1),
        poisTail = 1 - pois(0) - pois(1);
      return [
        {
          title: "先把一小时换算到一次",
          why: "λ 是一小时内的平均次数，可以大于 1。二项模型有 n 次相同机会，每次概率为 p，要让平均总数等于 λ，就用 λ 除以 n。",
          math: tex`np=\lambda,\quad p=\frac{${lambda}}{${n}}=${decimal(p, 6)}`,
          result: `一小时平均响 ${lambda} 次，单次检测响的概率为 ${decimal(p, 6)}。若平均速率不变，两小时的平均响声数是 ${2 * lambda}。`,
          figure: table(
            "机会和平均次数随时长一起增加，单次概率保持不变。",
            ["时长", "机会数", "平均次数", "单次概率"],
            [1, 2].map((t) => [`${t} 小时`, n * t, lambda * t, decimal(p, 6)]),
          ),
        },
        {
          title: "同一个计数问两种模型",
          why: "二项计数 X 要先选出响声出现的位置。固定平均数，增加检测次数并降低单次概率，得到泊松计数 Y 的公式，只含 λ 和所问次数 k。",
          math: [tex`P(X=k)=\binom nk p^k(1-p)^{n-k}`, tex`P(Y=k)=e^{-\lambda}\frac{\lambda^k}{k!}`],
          result: `恰响 ${k} 次，二项概率约为 ${decimal(bin(k), 7)}，泊松概率约为 ${decimal(pois(k), 7)}。泊松允许超过 ${n} 次，原检测规则不允许。`,
          figure: bars("下面两条都是恰好响指定次数的概率。", [
            probability("二项精确", bin(k), "green", 7),
            probability("泊松近似", pois(k), "purple", 7),
          ]),
        },
        {
          title: "看宽度也看上限",
          why: "两种模型平均次数相同，二项方差却多乘了 1−p。每次越容易响，这个因子越小，直接套用泊松就越会高估波动。",
          math: tex`\operatorname{Var}(X)=\lambda(1-p),\quad\operatorname{Var}(Y)=\lambda`,
          result: `二项方差为 ${decimal(lambda * (1 - p), 7)}，泊松方差为 ${lambda}。图中只画到 8 次，泊松模型在更右边仍分配了概率。`,
          figure: {
            kind: "plot",
            caption: "每个整数上比两点的高度，横轴中间的小数没有概率点。",
            x: "一小时响声数",
            y: "恰好该次数的概率",
            marks: [row("所问", k, "orange")],
            series: [
              {
                label: "二项",
                tone: "green",
                mode: "dots",
                points: seq(9).map((i) => [i, i > n ? 0 : bin(i)]),
              },
              { label: "泊松", tone: "purple", mode: "dots", points: seq(9).map((i) => [i, pois(i)]) },
            ],
          },
        },
        {
          title: "至少两次要扣掉哪两项",
          why: "两种计数都能把零次和一次的概率从 1 中扣掉。泊松式中这两项分别含有 1 和 λ，提出公共因子就能合写。",
          math: [tex`P(Y\ge2)=1-e^{-\lambda}(1+\lambda)`, tex`P(X\ge2)=1-(1-p)^n-np(1-p)^{n-1}`],
          result: `至少响两次，二项精确值约为 ${decimal(binTail, 7)}，泊松近似约为 ${decimal(poisTail, 7)}。相差约 ${decimal(Math.abs(poisTail - binTail), 7)}。`,
          figure: table(
            "每行合计为 1，最后一列扣掉前两种可能。",
            ["模型", "零次", "一次", "至少两次"],
            [
              ["二项", decimal(bin(0), 6), decimal(bin(1), 6), cell(decimal(binTail, 6))],
              ["泊松", decimal(pois(0), 6), decimal(pois(1), 6), cell(decimal(poisTail, 6), "purple")],
            ],
          ),
        },
        {
          title: "固定均值再细分机会",
          why: "保持 λ 和 k 不变才能单看机会数的作用。把每个二项概率减去同一个泊松概率再取绝对值，差距越小近似越贴近。",
          math: tex`n\to\infty,\quad p=\lambda/n\quad\Longrightarrow\quad P(X=k)\to P(Y=k)`,
          result: `看恰响 ${k} 次，当前 ${n} 次检测的误差约为 ${decimal(Math.abs(bin(k) - pois(k)), 8)}。极限保证误差趋零，不保证每次细分都更好。`,
          figure: bars(
            "各条是恰好指定次数的绝对误差，绿色是所选检测次数。",
            [5, 20, 100, 500].map((m) =>
              probability(`${m} 次检测`, Math.abs(bin(k, m) - pois(k)), m === n ? "green" : "gray", 8),
            ),
          ),
        },
      ];
    },
    check: {
      question:
        "一个计数器每分钟平均记录 0.4 次闪光，平均速率不变。用泊松分布描述连续 5 分钟的总次数，参数应取多少？",
      answers: ["0.4", "2", "0.08"],
      correct: 1,
      feedback: [
        "0.4 只覆盖一分钟，少计了其余四分钟。",
        "平均速率乘时长，5 分钟平均记录 2 次。",
        "0.4 已经是每分钟的速率，累计 5 分钟要乘 5。",
      ],
    },
  },
  "C03-U12": {
    block: 1,
    title: "抽过的卡还放回吗",
    setup:
      "十张卡中有些画了星，每次混匀等机会抽一张，共抽五次。改变星卡总数和放回规则，比较恰好抽到指定张数星卡的机会。",
    controls: [
      dial("星卡总数 M", 1, 9, 1, 7, "张"),
      dial("想抽到的星卡数 k", 0, 5, 1, 2, "张"),
      pick("抽后处理", ["不放回", "放回重抽"]),
    ],
    compare: { label: "同一盒放回重抽", values: [7, 2, 1] },
    frames: ([m, k, replace]) => {
      const p = m / 10,
        lo = replace ? 0 : Math.max(0, m - 5),
        hi = replace ? 5 : Math.min(m, 5),
        ok = k >= lo && k <= hi;
      const star = replace ? m : m - 1,
        den = replace ? 10 : 9,
        ways1 = Math.round(choose(m, k)),
        ways2 = Math.round(choose(10 - m, 5 - k)),
        orders = Math.round(choose(5, k));
      const prob = (x: number) => (replace ? binomialPMF(x, 5, p) : hyper(x, 10, m, 5));
      const v = 5 * p * (1 - p),
        corrected = (v * 5) / 9;
      return [
        {
          title: "先假定第一张有星",
          why: "用 I 记是否抽到星卡，抽到记 1。知道第一张有星后，放回就恢复原构成，不放回时星卡数和总张数各减一。",
          math: tex`P(I_2=1\mid I_1=1)=\frac{${star}}{${den}}`,
          result: `第一次抽中星卡的概率为 ${m}/10。已知第一张有星，第二次为 ${star}/${den}，${replace ? "仍与第一次相同。" : "比原来低。"}`,
          figure: tiles(
            "假定已抽中一张星卡，逐格查看第二次抽取时盒中的卡。",
            5,
            seq(den).map((i) => (i < star ? cell("星") : cell("空", "gray"))),
          ),
        },
        {
          title: "哪几种张数凑得齐",
          why: replace
            ? "放回后同一张卡可以反复出现。盒中两类都存在，所以五次中每次都能抽到任一类。"
            : "盒里空卡有限，抽完它们仍空着的位置只能用星卡补足。星卡数也不能超过盒中星卡总数或抽取次数。",
          math: replace ? tex`0\le X\le 5` : tex`\max(0,5-${10 - m})\le X\le\min(5,${m})`,
          result: `五次合计的星卡数能从 ${lo} 到 ${hi}。所问的 ${k} 张${ok ? "在这个范围内。" : k < lo ? "太少，空卡不够。" : "太多，星卡不够。"}`,
          figure: tiles(
            "格内写星卡张数，绿色表示可能，灰色表示不可能，括号标出所问张数。",
            6,
            seq(6).map((i) => cell(i === k ? `(${i})` : i, i < lo || i > hi ? "gray" : "green")),
          ),
        },
        {
          title: "按抽取规则数选法",
          why: replace
            ? "每次放回后独立重抽，星卡概率 p 固定为 M 除以 10。按二项模型选好五次中哪些位置出现星卡，再乘一条记录的概率。"
            : "不放回时五张卡的每个组合等可能。先选星卡再选空卡，选法数相乘，分母是十张中选五张的全部组合。这就是超几何模型。",
          math: replace
            ? tex`P(X=${k})=\binom5{${k}}p^{${k}}(1-p)^{${5 - k}}`
            : tex`P(X=${k})=\frac{\binom{${m}}{${k}}\binom{${10 - m}}{${5 - k}}}{\binom{10}{5}}=\frac{${ways1 * ways2}}{252}`,
          result: `${replace ? `五次中有 ${orders} 种星卡位置。` : `星卡有 ${ways1} 种选法，空卡有 ${ways2} 种。`}恰好 ${k} 张的概率${ok ? "约为 " + decimal(prob(k), 6) : "为 0"}。`,
          figure: bars(
            "五次合计的星卡张数分布，紫色标出所问张数，概率为零的条目没有长度。",
            seq(6).map((i) => probability(`${i} 张`, prob(i), i === k ? "purple" : "green", 6)),
          ),
        },
        {
          title: "平均相同，分散程度不同",
          why: "抽之前每个位置抽到星卡的概率 p 都是 M 除以 10。不放回时，已抽到星卡会压低下一次的机会，超几何方差要在二项方差上乘修正系数。",
          math: [tex`E(X)=5p=${m / 2}`, tex`V_{\rm B}=5p(1-p),\quad V_{\rm H}=V_{\rm B}\frac{10-5}{10-1}`],
          result: `两种抽法都平均抽中 ${m / 2} 张。当前${replace ? "放回" : "不放回"}，方差约为 ${decimal(replace ? v : corrected)} 张²。不放回时只有放回方差的 5/9。`,
          figure: bars("比较星卡总数的方差，绿色是当前规则。", [
            probability("超几何", corrected, replace ? "gray" : "green"),
            probability("二项", v, replace ? "green" : "gray"),
          ]),
        },
      ];
    },
    check: {
      question: "八张票中六张有奖，不放回地随机抽四张。有奖张数最少是多少？",
      answers: ["0 张", "1 张", "2 张"],
      correct: 2,
      feedback: [
        "抽到零张有奖票需要四张无奖票，盒中只有两张。",
        "一张有奖仍要搭配三张无奖票，数量不够。",
        "把两张无奖票全抽出，还要用两张有奖票补齐四张。",
      ],
    },
  },
  "C03-U13": {
    block: 3,
    title: "一株苗高出几个标准差",
    setup:
      "把一批果苗的株高近似看作正态分布。移动平均高度、标准差和观察界限，看看有多大比例高过界限，再找出最高 5% 从哪里开始。",
    controls: [
      dial("平均高度 μ", 18, 26, 2, 20, "厘米"),
      dial("标准差 σ", 2, 4, 1, 2, "厘米"),
      dial("观察界限 x", 20, 26, 1, 24, "厘米"),
    ],
    compare: { label: "标准差增至 4 厘米", values: [20, 4, 24] },
    frames: ([mu, sd, x]) => {
      const z = (x - mu) / sd,
        tail = zCDF(-z),
        peak = normalPDF(mu, mu, sd);
      const one = invZ(0.95),
        two = invZ(0.975),
        cut = mu + one * sd,
        lower = mu - two * sd,
        upper = mu + two * sd;
      const density = (v: number) => normalPDF(v, mu, sd);
      return [
        {
          title: "认清曲线的中心与宽度",
          why: "正态曲线关于均值 μ 对称，记号 N 的第二个参数写方差 σ²。标准差 σ 越大，摊开同一份总面积，峰就越低。",
          math: [tex`X\sim N(${mu},${sd ** 2})`, tex`f(\mu)=\frac1{\sigma\sqrt{2\pi}}\approx ${decimal(peak)}`],
          result: `峰在 ${mu} 厘米，高约为每厘米 ${decimal(peak)}。两侧各走一个标准差，到 ${mu - sd} 和 ${mu + sd} 厘米，整条曲线下面积仍为 1。`,
          figure: {
            kind: "plot",
            caption: "固定坐标刻度，比较峰的移动和高低。图外两端仍有很小的面积。",
            x: "株高（厘米）",
            y: "密度（每厘米）",
            xlim: [0, 44],
            track: { index: 0 },
            ylim: [0, 0.22],
            series: [{ label: "株高密度", tone: "green", points: curve(0, 44, density, 220) }],
            marks: [row("均值", mu, "purple")],
            band: [mu - sd, mu + sd],
          },
        },
        {
          title: "先减均值，再除以标准差",
          why: "分子是界限与均值相差的厘米数，分母是一份标准差的厘米数。单位约掉后，z 的正负保留方向，绝对值给出份数。",
          math: tex`z=\frac{x-\mu}{\sigma}=\frac{${x}-${mu}}{${sd}}\approx ${decimal(z)}`,
          result: `界限相对中心的差为 ${x - mu} 厘米，${z === 0 ? "恰在中心，z 为 0。" : `落在中心${z > 0 ? "右" : "左"}侧约 ${decimal(Math.abs(z))} 个标准差处。`}分母取 ${sd}，方差 ${sd ** 2} 还要开方。`,
          figure: line(
            "数轴已换成标准差单位，色带从 −1 到 1，圆点是当前界限。",
            -4.5,
            4.5,
            [row("界限", z, "green", decimal(z))],
            [row("中心", 0, "purple")],
            [-1, 1],
            { index: 2, zero: mu, unit: sd },
          ),
        },
        {
          title: "高过界限要看右边",
          why: "标准化保持大小次序。Φ 读的是标准正态曲线左侧的累计面积，用 1 减去它，或利用对称性读负 z 左侧，就得到右尾。",
          math: tex`P(X>${x})=1-\Phi(z)=\Phi(-z)\approx ${decimal(tail, 7)}`,
          result: `高过 ${x} 厘米的比例约为 ${decimal(100 * tail, 5)}%，${z === 0 ? "正好一半" : z > 0 ? "不足一半" : "超过一半"}。曲线上某一点的高度不能当成这段概率。`,
          figure: {
            kind: "plot",
            caption: "着色部分从界限向右延伸。图画到 5，计算一直取到正无穷。",
            x: "标准化株高",
            y: "标准正态密度",
            xlim: [-5, 5],
            track: { index: 2, zero: mu, unit: sd },
            ylim: [0, 0.42],
            marks: [row("界限", z, "purple", decimal(z))],
            series: [
              { label: "右尾", mode: "area", tone: "green", points: curve(z, 5, (v) => normalPDF(v, 0, 1)) },
              { label: "标准正态", tone: "blue", points: curve(-5, 5, (v) => normalPDF(v, 0, 1), 200) },
            ],
          },
        },
        {
          title: "从右尾 5% 反求高度",
          why: "只留右尾 5%，对应左侧累计 95%。先找标准正态上这个位置，再乘标准差、加回均值，把标准化坐标换回厘米。",
          math: [
            tex`z_{0.05}=\Phi^{-1}(0.95)\approx1.645`,
            tex`x_*=\mu+\sigma z_{0.05}\approx ${decimal(cut, 3)}`,
          ],
          result: `最高 5% 约从 ${decimal(cut, 3)} 厘米开始。观察界限 ${x} 厘米在这条线${x > cut ? "右侧，右尾更小" : "左侧，右尾更大"}。`,
          figure: line(
            "点是观察界限，参考线给出均值和最高 5% 的起点。",
            10,
            36,
            [row("界限", x)],
            [row("均值", mu, "gray"), row("上侧 5%", cut, "purple", decimal(cut, 3))],
          ),
        },
        {
          title: "中间 95% 要分两尾",
          why: "若要把同样的 5% 留给两侧，对称性让每端各占 2.5%。右界要查累计 97.5% 的位置，左界与它关于均值对称。",
          math: [tex`z_{0.025}=\Phi^{-1}(0.975)\approx1.960`, tex`P(|X-\mu|\le \sigma z_{0.025})=0.95`],
          result: `中间 95% 约在 ${decimal(lower, 3)} 至 ${decimal(upper, 3)} 厘米。右界高于刚才的 ${decimal(cut, 3)} 厘米，因为这次右边只留 2.5%。`,
          figure: line(
            "色带给出中央 95%，圆点仍是同一株高界限，单位为厘米。",
            10,
            36,
            [row("界限", x)],
            [row("下界", lower, "purple", decimal(lower, 3)), row("上界", upper, "purple", decimal(upper, 3))],
            [lower, upper],
          ),
        },
      ];
    },
    check: {
      question: "一种果实质量按正态模型计算，平均 80 克，方差 25 克²。70 克的位置如何读？",
      answers: ["比均值低 2 个标准差", "比均值低 0.4 个标准差", "比均值高 2 个标准差"],
      correct: 0,
      feedback: [
        "标准差为 5 克，70 减 80 得 −10 克，除以 5 得 −2。",
        "25 是方差，分母先开平方才能与克数相除。",
        "70 小于 80，标准化坐标在零的左边。",
      ],
    },
  },
  "C03-U14": {
    block: 3,
    title: "一根概率柱要配多宽的面积",
    setup:
      "30 盏指示灯彼此独立，每盏亮起的概率相同。改变亮灯概率和想查的盏数，用二项精确值检验泊松与正态近似。",
    controls: [
      pick("每盏亮灯概率", ["0.05", "0.2", "0.5", "0.8", "0.95"], 2),
      pick("相对均值取整后", ["少 1 盏", "取整值", "多 1 盏"], 1),
    ],
    compare: { label: "亮灯概率降至 5%", values: [0, 1] },
    frames: ([level, offset]) => {
      const p = [0.05, 0.2, 0.5, 0.8, 0.95][level],
        mu = 30 * p,
        v = mu * (1 - p),
        sd = Math.sqrt(v),
        k = Math.round(mu) + offset - 1;
      const exact = binomialPMF(k, 30, p),
        pois = poissonPMF(k, mu),
        area = (j: number) => normalParts(j - 0.5, j + 0.5, mu, sd).middle;
      const a = area(k),
        errP = Math.abs(exact - pois),
        errN = Math.abs(exact - a);
      const density = (x: number) => normalPDF(x, mu, sd);
      return [
        {
          title: "先让三种模型对齐中心",
          why: "固定 30 个独立机会，亮灯数 X 用二项分布。泊松计数 Y 只用均值一个参数，正态变量 Z 可以同时匹配二项的均值和方差。",
          math: [
            tex`\mu=30p=${mu},\quad v=30p(1-p)=${decimal(v)}`,
            tex`X\sim B(30,p),\quad Y\sim P(\mu),\quad Z\sim N(\mu,v)`,
          ],
          result: `三者中心都是 ${mu} 盏。二项方差是泊松的 ${decimal(1 - p)} 倍。把中心四舍五入再按选项调整，这次比较 ${k} 盏。`,
          figure: table(
            "同列比较参数，只有二项模型把次数限制在 0 到 30。",
            ["模型", "均值", "方差", "取值"],
            [
              ["二项", mu, cell(decimal(v)), "0 至 30"],
              ["泊松", mu, cell(mu, "purple"), "非负整数"],
              ["正态", mu, decimal(v), "实数"],
            ],
          ),
        },
        {
          title: "将一个整数铺成一格",
          why: "二项和泊松可以直接求恰好 k 次。正态在一个点上的概率是零，用与左右相邻整数的中点划界，才得到一格宽的面积。",
          math: [
            tex`P(X=${k})\approx P(${k - 0.5}<Z\le ${k + 0.5})`,
            tex`P(${k - 0.5}<Z\le ${k + 0.5})\approx ${decimal(a, 6)}`,
          ],
          result: `用 ${k - 0.5} 到 ${k + 0.5} 的着色面积近似，约为 ${decimal(a, 6)}。这是连续性校正，不能直接拿曲线在 ${k} 处的高度。`,
          figure: {
            kind: "plot",
            caption: "只画均值两边各四个标准差内的密度，填充部分宽度为 1。",
            x: "亮灯数对应位置",
            y: "正态密度",
            series: [
              { label: "一格面积", tone: "green", mode: "area", points: curve(k - 0.5, k + 0.5, density, 32) },
              { label: "匹配的正态", tone: "blue", points: curve(mu - 4 * sd, mu + 4 * sd, density, 160) },
            ],
            marks: [row("整数", k, "purple")],
          },
        },
        {
          title: "把三种概率放上同一纵轴",
          why: "把每个整数都换成各自的一格面积后，三组点表示的都是概率。预期亮灯和不亮灯数都较多时，二项形状通常更接近正态。",
          math: tex`np=${mu},\quad n(1-p)=${decimal(30 - mu)}`,
          result: `预期亮 ${mu} 盏、灭 ${decimal(30 - mu)} 盏。${Math.min(mu, 30 - mu) < 5 ? "其中一类很少，要留意边界附近的偏斜。" : "两类都有一定数量，还要核对所问位置的实际误差。"}`,
          figure: {
            kind: "plot",
            caption: "只比较 0 至 30 的整数。泊松在右端外、正态在两端外仍可能分到概率。",
            x: "亮灯数",
            y: "每格概率",
            marks: [row("所问", k, "orange")],
            series: [
              {
                label: "二项",
                tone: "green",
                mode: "dots",
                points: seq(31).map((i) => [i, binomialPMF(i, 30, p)]),
              },
              {
                label: "泊松",
                tone: "purple",
                mode: "dots",
                points: seq(31).map((i) => [i, poissonPMF(i, mu)]),
              },
              { label: "正态格面积", tone: "blue", mode: "dots", points: seq(31).map((i) => [i, area(i)]) },
            ],
          },
        },
        {
          title: "用精确值量两次误差",
          why: "从两种近似值各减去同一个二项精确值，取绝对值比较偏离大小。用未取整的概率计算，避免先舍入改变差值。",
          math: tex`P(X=${k})=\binom{30}{${k}}p^{${k}}(1-p)^{${30 - k}}\approx ${decimal(exact, 6)}`,
          result: `恰亮 ${k} 盏时，${errP < errN ? "泊松" : "正态"}近似更接近二项精确值。这里只比较了这一个整数，其他位置要另算。`,
          figure: table(
            "第一行是基准，末列越小越接近。",
            ["模型", "概率", "绝对误差"],
            [
              ["二项", decimal(exact, 6), 0],
              ["泊松", decimal(pois, 6), cell(decimal(errP, 6), "purple")],
              ["正态", decimal(a, 6), cell(decimal(errN, 6), "blue")],
            ],
          ),
        },
      ];
    },
    check: {
      question: "用连续正态曲线近似整数计数。若问恰好 6 个，连续性校正后该读哪里？",
      answers: ["6 处的高度", "5.5 至 6.5 的面积", "6.5 右边的面积"],
      correct: 1,
      feedback: [
        "曲线高度是密度，单独一个点没有宽度。",
        "与 5 和 7 的中点分别是 5.5、6.5，刚好围住整数 6 的一格。",
        "6.5 右侧从代表 7 的那格开始，漏掉了 6。",
      ],
    },
  },
  "C03-U15": {
    block: 0,
    title: "频率会每次都更准吗",
    setup:
      "有放回地独立抽卡，星卡比例固定，抽到星记 1，没抽到记 0。改变抽取次数、星卡比例和允许的误差，先看一条可能的记录，再合计所有合格记录的概率。",
    controls: [
      pick("抽取次数 n", ["10", "20", "40", "80", "160"]),
      pick("星卡比例 p", ["20%", "50%"], 1),
      dial("允许误差 ε", 5, 15, 5, 10, "个百分点"),
    ],
    compare: { label: "抽 160 次，误差不变", values: [4, 1, 10] },
    frames: ([level, rate, margin]) => {
      const sizes = [10, 20, 40, 80, 160],
        n = sizes[level],
        percent = rate ? 50 : 20,
        p = percent / 100,
        e = margin / 100;
      const m = (n * percent) / 100,
        w = (m + 1) / (n + 1),
        lo = (percent - margin) / 100,
        hi = (percent + margin) / 100;
      // Compare integer counts before converting to floating point. Endpoints are excluded.
      const from = (r: number) => Math.floor((r * (percent - margin)) / 100) + 1;
      const to = (r: number) => Math.ceil((r * (percent + margin)) / 100) - 1;
      const inside = (r: number) => sum(seq(to(r) - from(r) + 1).map((j) => binomialPMF(from(r) + j, r, p)));
      const values = sizes.map(inside),
        mass = values[level];
      const low = sum(seq(from(n)).map((i) => binomialPMF(i, n, p)));
      const high = sum(seq(n - to(n)).map((i) => binomialPMF(i + to(n) + 1, n, p)));
      return [
        {
          title: "先画一条固定的容许带",
          why: "频率 W 是星卡次数 M 除以总次数 n。先把容许误差从百分点换成小数，再从真比例 p 向左右各走这么远。",
          math: [tex`W_n=\frac{M}{n},\quad |W_n-${p}|<${e}`, tex`${lo}<W_n<${hi}`],
          result: `只收下频率严格在 ${percent - margin}% 到 ${percent + margin}% 之间的记录。改变次数时，这两个界限可以一直保持不动。`,
          figure: line(
            "数轴表示星卡频率，色带两端不计入，中心是真比例。",
            0,
            1,
            [row("真比例", p)],
            [row("左界", lo, "purple"), row("右界", hi, "purple")],
            [lo, hi],
          ),
        },
        {
          title: "多抽一次也能偏得更远",
          why: "先特意挑一条频率正好等于 p 的可能记录，再假设下一张是星卡。分子和分母都加 1，频率就离开了中心。",
          math: [
            tex`W_{${n}}=\frac{${m}}{${n}}=${p}`,
            tex`W_{${n + 1}}=\frac{${m + 1}}{${n + 1}}\approx ${decimal(w, 6)}`,
          ],
          result: `偏差从 0 变为约 ${decimal(100 * (w - p), 4)} 个百分点，${100 * (m + 1) < (n + 1) * (percent + margin) ? "仍在带内" : "已不在带内"}。大数定律不保证每增加一张都更准。`,
          figure: table(
            "这是刻意选的一条记录，第二行只多一张星卡。",
            ["总次数", "星卡数", "频率", "绝对偏差"],
            [
              [n, m, p, 0],
              [n + 1, m + 1, decimal(w, 6), cell(decimal(w - p, 6), "orange")],
            ],
          ),
        },
        {
          title: "改问所有记录中有多大机会达标",
          why: "把频率界限乘正数 n，得到星卡次数的范围。次数只取整数，碰到界限本身要跳过。各次独立同概率，所以可逐项加二项概率。",
          math: [
            tex`${from(n)}\le M\le ${to(n)},\qquad M\sim B(${n},${p})`,
            tex`P(|W_n-p|<\varepsilon)=\sum_{j=${from(n)}}^{${to(n)}}P(M=j)`,
          ],
          result: `抽 ${n} 次，${from(n) === to(n) ? `只有恰好抽中 ${from(n)} 次星卡才合格。` : `抽中星卡 ${from(n)} 到 ${to(n)} 次都合格。`}合格概率约为 ${decimal(mass, 7)}，两边不合格的概率合计约 ${decimal(low + high, 7)}。`,
          figure: {
            kind: "parts",
            caption: "各段长度按概率计算，绿色为带内，两端包含恰好碰界的记录。",
            max: 1,
            rows: [
              {
                label: "所有记录",
                parts: [
                  probability("偏低", low, "orange", 6),
                  probability("带内", mass, "green", 6),
                  probability("偏高", high, "purple", 6),
                ],
              },
            ],
          },
        },
        {
          title: "增加次数，保持误差带不变",
          why: "每次都用同一个正误差 ε，把所有落在带内的机会加起来。大数定律说的是这个概率随 n 趋于无穷而趋于 1，有限几次比较不必单调。",
          math: [tex`\operatorname{Var}(W_n)=\frac{p(1-p)}n`, tex`P(|W_n-p|<\varepsilon)\longrightarrow 1`],
          result: `抽 10 次时带内概率约为 ${decimal(values[0], 6)}，抽 160 次时约为 ${decimal(values[4], 6)}。绿色是当前 ${n} 次，比较的是多批记录会有多大比例达标。`,
          figure: bars(
            "每条都按二项分布逐项相加，没有用随机模拟。",
            sizes.map((r, i) => probability(`${r} 次`, values[i], r === n ? "green" : "gray", 6)),
            1,
          ),
        },
        {
          title: "把频率换成每次平均得分",
          why: "若星卡得 5 分，其他卡得 0 分，平均分就是频率乘 5。对独立同分布且平均值有限的观测，大数定律也说明平均数会集中在总体均值附近。",
          math: tex`\bar X_n=5W_n,\qquad E(X_i)=5p=${percent / 20}`,
          result: `平均分在 ${(percent - margin) / 20} 与 ${(percent + margin) / 20} 分之间的概率仍约为 ${decimal(mass, 6)}。这里问是否靠近中心，若要看偏差除以标准误后的分布形状，就要用中心极限定理。`,
          figure: table(
            "计分单位变了，两行选中的是完全相同的抽卡记录。",
            ["统计量", "中心", "固定误差", "带内概率"],
            [
              ["频率", p, e, decimal(mass, 6)],
              ["平均分", percent / 20, margin / 20, cell(decimal(mass, 6))],
            ],
          ),
        },
      ];
    },
    check: {
      question: "从平均质量有限的果实总体独立同分布抽样。想让样本均值离总体均值不到 1 克，大数定律说明什么？",
      answers: ["每加一个果实都更准", "这种机会随容量增大趋近 1", "每个果实都越来越接近均值"],
      correct: 1,
      feedback: [
        "新来一个很重的果实，当前平均数可能暂时偏得更远。",
        "固定 1 克的误差范围，样本均值落入其中的概率趋于 1。",
        "增加样本量影响平均数的波动，单个果实的分布仍和原来一样。",
      ],
    },
  },
  "C03-U16": {
    block: 2,
    title: "放大均值的偏差，看它怎样分布",
    setup:
      "每次从同一盒分数卡中等机会抽一张，放回混匀，独立抽满 n 张算一组。换卡片、组内张数和标准化界限，比较各组均值的精确累计概率与标准正态曲线。",
    controls: [
      pick("盒中卡片", ["0、0、0、0、1", "0、0、1、3"]),
      pick("每组张数 n", ["1", "4", "16", "64"], 1),
      pick("标准化界限 z", ["−1", "0", "1"], 2),
    ],
    compare: { label: "同一盒每组 64 张", values: [0, 3, 2] },
    frames: ([box, level, index]) => {
      const cards = box ? [0, 0, 1, 3] : [0, 0, 0, 0, 1],
        n = [1, 4, 16, 64][level],
        z = index - 1;
      const mu = sum(cards) / cards.length,
        variance = sum(cards.map(square)) / cards.length - mu * mu;
      const sd = Math.sqrt(variance),
        se = sd / Math.sqrt(n),
        totalSD = sd * Math.sqrt(n);
      // Add each possible next card to each running total. Repeated labels carry repeated weight.
      let masses = [1];
      for (let r = 0; r < n; r++) {
        const next = seq(masses.length + Math.max(...cards)).map(() => 0);
        masses.forEach((weight, s) => {
          for (const card of cards) next[s + card] += weight / cards.length;
        });
        masses = next;
      }
      const a = mu + z * se,
        cut = Math.floor(a * n + 1e-12);
      const prob = sum(masses.slice(0, Math.max(0, cut + 1))),
        normal = zCDF(z);
      const cdf: Trace["points"] = [];
      let cumulative = 0;
      masses.forEach((weight, s) => {
        const pos = (s - n * mu) / totalSD;
        if (pos < -3.5) {
          cumulative += weight;
          return;
        }
        if (!cdf.length) cdf.push([-3.5, cumulative]);
        if (pos > 3.5 || weight === 0) return;
        cdf.push([pos, cumulative]);
        cumulative = Math.min(1, cumulative + weight);
        cdf.push([pos, cumulative]);
      });
      cdf.push([3.5, cumulative]);
      return [
        {
          title: "原卡片依然只有几种分数",
          why: "相同分数的卡要重复计入权重。一张的平均分是各卡分数之和除以张数，平方的平均减去平均的平方给方差。",
          math: tex`E(X_i)=${mu},\quad \sigma^2=E(X_i^2)-\mu^2=${decimal(variance)}`,
          result: `单抽有 ${box ? 3 : 2} 种得分，平均 ${mu} 分，标准差约 ${decimal(sd)} 分。每组抽 ${n} 张也不会把单张卡变成正态变量。`,
          figure: tiles(
            "一个方格代表一张等可能抽到的卡，重复的零分卡仍各占一格。",
            cards.length,
            cards.map((t) => cell(t, t === 0 ? "gray" : "green")),
          ),
        },
        {
          title: "总分与平均分各有一把尺",
          why: "独立同分布让 n 张卡的方差相加，总分标准差要开平方。平均分是总分除以 n，标准差也除以 n，得到标准误。",
          math: [
            tex`E(S_n)=n\mu,\quad \sigma_{S_n}=\sigma\sqrt n`,
            tex`E(\bar X_n)=\mu,\quad \sigma_{\bar X_n}=\frac{\sigma}{\sqrt n}`,
          ],
          result: `一组总分的标准差约为 ${decimal(totalSD)} 分，平均分的标准误约为 ${decimal(se)} 分。容量变大，总分波动变大，平均分波动变小。`,
          figure: table(
            "一行对应一个量，分子要减本行的中心，分母要用本行的标准差。",
            ["记录", "中心", "标准差"],
            [
              ["单张", mu, decimal(sd)],
              ["总分", decimal(n * mu), decimal(totalSD)],
              ["平均分", mu, cell(decimal(se))],
            ],
          ),
        },
        {
          title: "用同一个标准化界限",
          why: "总分的偏差和它的标准差同时除以 n，正好得到均值的标准化式。要找 Z 不超过 z 的记录，先换回均值界限，再还原为整数总分。",
          math: [
            tex`Z_n=\frac{S_n-n\mu}{\sigma\sqrt n}=\frac{\bar X_n-\mu}{\sigma/\sqrt n}`,
            tex`Z_n\le ${z}\iff S_n\le ${cut}`,
          ],
          result: `界限 ${z} 对应平均分不超过约 ${decimal(a, 5)}，即总分不超过 ${cut}。${cut < 0 ? "卡片没有负分，这一事件不可能。" : "总分只能取整数，上界要向下取整。"}`,
          figure: line(
            "均值数轴上的色带是中心左右各一个标准误，点给出所选界限。",
            mu - 1.6 * se,
            mu + 1.6 * se,
            [row("界限", a, "green", decimal(a, 5))],
            [row("中心", mu, "purple", decimal(mu))],
            [mu - se, mu + se],
          ),
        },
        {
          title: "把所有可能组的概率加起来",
          why: "从总分 0 开始，每多抽一张，就按每张卡的机会把原来的概率分到新总分。相同总分合并，累计到所选界限，得到台阶曲线的高度。",
          math: [tex`P(Z_n\le ${z})\approx ${decimal(prob, 6)}`, tex`\Phi(${z})\approx ${decimal(normal, 6)}`],
          result: `沿竖线读绿色曲线，遇到跳跃取上端。精确分布的累计概率约为 ${decimal(prob, 6)}，与标准正态累计值相差约 ${decimal(Math.abs(prob - normal), 6)}。`,
          figure: {
            kind: "plot",
            caption: "阶梯来自全部可能总分，平滑曲线是标准正态的累计概率。",
            x: "标准化值",
            y: "累计概率",
            xlim: [-3.5, 3.5],
            ylim: [0, 1],
            marks: [row("界限", z, "orange")],
            series: [
              { label: "精确累计", tone: "green", points: cdf },
              { label: "所选累计值", tone: "green", mode: "dots", points: [[z, prob]] },
              { label: "标准正态", tone: "purple", points: curve(-3.5, 3.5, zCDF, 140) },
            ],
          },
        },
        {
          title: "集中和形状回答不同问题",
          why: "大数定律看均值能否落进固定宽度的范围。中心极限定理先按标准误放大偏差，再看分布形状。这里独立同分布，方差有限且大于零。",
          math: [tex`P(|\bar X_n-\mu|<0.1)\to1`, tex`P(Z_n\le z)\to\Phi(z)`],
          result: `每组从 ${n} 张增至 ${4 * n} 张，固定误差仍是 0.1 分，一个标准误却从约 ${decimal(se)} 分缩至约 ${decimal(se / 2)} 分。只多抽几组不会改变任一把尺。`,
          figure: bars("前两条按分数比较一个标准误，末条是大数定律中固定的误差示例。", [
            row(`${n} 张`, se, "green", decimal(se)),
            row(`${4 * n} 张`, se / 2, "blue", decimal(se / 2)),
            row("固定误差", 0.1, "purple"),
          ]),
        },
      ];
    },
    check: {
      question:
        "从偏斜但方差有限且为正的总体独立同分布抽样，想估计均值超过总体均值一个标准误的概率。增大每组容量时用哪条结论？",
      answers: ["大数定律给出概率为零", "单个观测会变成正态", "中心极限定理给出标准正态右尾近似"],
      correct: 2,
      feedback: [
        "一个标准误会随容量缩小，大数定律针对固定正误差。",
        "单个观测仍服从原来的偏斜分布。",
        "均值减去中心再除以标准误，超过一个标准误就对应标准正态在 1 右侧的面积。",
      ],
    },
  },
} satisfies Guides;
