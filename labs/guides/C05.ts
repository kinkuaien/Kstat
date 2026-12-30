import { binomialPMF, distribution, fmt, invZ, mean, pct, seq, square, sum, tQuantile } from "../stats.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import { normalDraw, randomStream } from "../simulation.ts";
import type { Figure, Guides } from "./types.ts";

const levels = [90, 95, 99];
const levelChoice = () =>
  pick(
    "置信水平",
    levels.map((l) => `${l}%`),
    1,
  );
const axis = (
  caption: string,
  x: string,
  lo: number,
  hi: number,
  a: number,
  b: number,
  pdf: (x: number) => number,
): Figure => ({
  kind: "plot",
  caption,
  x,
  y: "概率密度",
  xlim: [lo, hi],
  band: [a, b],
  marks: [row("左界", a, "blue", fmt(a, 4)), row("右界", b, "orange", fmt(b, 4))],
  series: [
    {
      label: "密度曲线",
      tone: "purple",
      points: seq(181).map((i) => {
        const v = lo + ((hi - lo) * i) / 180;
        return [v, pdf(v)];
      }),
    },
  ],
});
const seedlings = [6, 8, 9, 11, 12, 14];
const draws = seedlings.flatMap((a, i) =>
  seedlings.slice(i + 1).flatMap((b, j) => seedlings.slice(i + j + 2).map((c) => [a, b, c])),
);
const signed = (x: number) => `${x > 0 ? "+" : ""}${fmt(x)}`;

export default {
  "C05-U01": {
    block: 2,
    title: "换三株苗，换掉了什么",
    setup:
      "苗圃只有六株苗，先量完全部，再假装只看随机抽出的三株。切换抽样名单，看看用同一规则算出的平均高度差多少。",
    controls: [dial("抽样名单", 1, draws.length, 1, 5)],
    compare: { label: "换成最高三株", values: [20] },
    frames: ([sample]) => {
      const selected = draws[sample - 1],
        mu = mean(seedlings),
        estimate = mean(selected),
        gap = estimate - mu;
      return [
        {
          title: "先认清要估的数",
          why: "总体指这六株苗。把全部高度相加再除以六，得到固定的总体均值 μ，稍后用它核对抽样误差。",
          math: tex`\mu=\frac{${sum(seedlings)}}{6}=${mu}`,
          result: `全圃平均高 ${mu} 厘米。标出的三株是第 ${sample} 份名单，换名单不改变这六个高度。`,
          figure: tiles(
            "每格代表一株，数字为厘米，绿色是抽中者。",
            3,
            seedlings.map((x) => cell(x, selected.includes(x) ? "green" : "gray")),
          ),
        },
        {
          title: "对入样的三株取平均",
          why: "只用抽中的数。大写 X 代表抽到前还不知道的高度，求三数平均这条规则叫估计量。填进具体高度就得到估计值。",
          math: [
            tex`\hat\mu=\bar X=\frac{X_1+X_2+X_3}{3}`,
            tex`\bar x=\frac{${selected.join("+")}}{3}\approx ${fmt(estimate)}`,
          ],
          result: `三株合计 ${sum(selected)} 厘米，这次估得约 ${fmt(estimate)} 厘米。样本均值标在三点的平衡位置。`,
          figure: line(
            "三个点是入样高度，参考线为本次平均高度。",
            5,
            15,
            selected.map((v, i) => row(`第${i + 1}株`, v)),
            [row("样本均值", estimate, "purple", fmt(estimate))],
          ),
        },
        {
          title: "把一次结果放回所有名单",
          why: "六株里任选三株，不放回且不计次序，共有二十份等可能的名单。每份都算一次平均，再用本次估计值减真值衡量偏离。",
          math: tex`\bar x-\mu=\frac{${sum(selected)}}3-${mu}\approx ${fmt(gap)}`,
          result: `本次${gap === 0 ? "恰好命中真值" : `比真值${gap > 0 ? "高" : "低"}约 ${fmt(Math.abs(gap))} 厘米`}。二十个平均值的中心是 ${fmt(mean(draws.map((d) => mean(d))))} 厘米。`,
          figure: line(
            "一个点对应一份名单，重叠处保留每次估计。紫色点是本次。",
            5,
            15,
            draws.map((d, i) =>
              row(`名单${i + 1}`, mean(d), i === sample - 1 ? "purple" : "gray", fmt(mean(d))),
            ),
            [row("总体均值", mu, "blue")],
          ),
        },
      ];
    },
    check: {
      question: "从一批果实抽五枚，用五枚的平均质量估计整批均值，算得 82 克。这里的估计量是哪一项？",
      answers: ["整批平均质量", "五枚质量取平均的规则", "82 克"],
      correct: 1,
      feedback: [
        "整批均值是想知道的参数。",
        "换一组数据还可以照做，这个样本函数就是估计量。",
        "82 克是代入这五枚数据后得到的估计值。",
      ],
    },
  },
  "C05-U02": {
    block: 4,
    title: "第三枚果实的质量由谁决定",
    setup:
      "三枚果实平均重 5 克，改变前两枚的质量，让第三枚补足总重。看同一个离差平方和为何能算出两种方差估计。",
    controls: [dial("第一枚", 3, 7, 1, 3, "克"), dial("第二枚", 3, 7, 1, 4, "克")],
    compare: { label: "三枚一样重", values: [5, 5] },
    frames: ([x, y]) => {
      const data = [x, y, 15 - x - y],
        d = data.map((v) => v - 5),
        ss = sum(d.map(square)),
        raw = sum(data.map(square));
      return [
        {
          title: "用平均数补齐缺项",
          why: "均值乘个数就是总和。三数之和锁在 15 克，选好两个就用尽了两个自由度，最后一个只能补差。",
          math: tex`x_3=3\bar x-x_1-x_2=15-${x}-${y}=${data[2]}`,
          result: `前两枚共 ${x + y} 克，第三枚必须是 ${data[2]} 克。三点的平均位置始终是 5 克。`,
          figure: line(
            "每点是一枚果实的质量，第三枚随前两枚移动。",
            0,
            10,
            data.map((v, i) => row(`第${i + 1}枚`, v, i === 2 ? "purple" : "green")),
            [row("均值", 5, "blue")],
          ),
        },
        {
          title: "先平方还是先平均",
          why: "总体中 X 和 X² 的平均叫一阶、二阶原点矩。矩法用样本中相应的平均去估计它们，第二个量还没扣掉中心。",
          math: [
            tex`a_1=\frac{15}{3}=5`,
            tex`a_2=\frac{${data.map(square).join("+")}}{3}\approx ${fmt(raw / 3)}`,
          ],
          result: `平方列合计 ${raw} 平方克。先平方再平均约为 ${fmt(raw / 3)} 平方克，先平均再平方始终为 25 平方克。`,
          figure: table(
            "每行一枚果实，两列分别求和再除以三。",
            ["果实", "质量", "质量平方"],
            data.map((v, i) => [i + 1, v, cell(v * v, "blue")]),
          ),
        },
        {
          title: "换到均值这个原点",
          why: "每枚减去 5 得离差，离差和为零。把离差平方展开后，交叉项取平均得到负两倍均值平方，合并常数项只剩减一次。",
          math: [
            tex`m_2=\frac{\sum_i(x_i-5)^2}{3}=\frac{${ss}}{3}`,
            tex`a_2-a_1^2=\frac{${raw}}3-25\approx ${fmt(ss / 3)}`,
          ],
          result: `三个离差依次为 ${d.map(signed).join("、")} 克，平方和 ${ss} 平方克。两种算法都算得二阶中心矩约 ${fmt(ss / 3)} 平方克。`,
          figure: table(
            "离差有正负，平方后各项都不小于零。",
            ["质量", "离差", "离差平方"],
            data.map((v, i) => [v, signed(d[i]), cell(square(d[i]), "purple")]),
          ),
        },
        {
          title: "为何长期平均会偏小",
          why: "现在放开固定均值的演示，想象独立同分布地反复抽三枚。均值也会波动，它的平方取期望时比总体均值的平方多出 σ²/3。",
          math: [
            tex`E(a_2)=\sigma^2+\mu^2`,
            tex`E(\bar X^2)=\sigma^2/3+\mu^2`,
            tex`E(m_2)=E(a_2)-E(\bar X^2)=\tfrac23\sigma^2`,
          ],
          result: `这组三枚算得约 ${fmt(ss / 3)} 平方克。长期看，除以 3 的规则平均只得到总体方差的三分之二，单次不一定偏小。`,
          figure: {
            kind: "parts",
            caption: "以总体方差为一整条，橙色是长期平均少掉的一份。",
            rows: [
              {
                label: "总体方差",
                parts: [row("保留", 2 / 3, "green", "2/3"), row("少算", 1 / 3, "orange", "1/3")],
              },
            ],
            max: 1,
          },
        },
        {
          title: "把少掉的一份补回来",
          why: "把原来的中心矩乘 3/2，期望里的 2/3 就被抵消。这样平方和改除以自由度 2，得到无偏样本方差。",
          math: tex`s^2=\frac32m_2=\frac{${ss}}{3-1}=${ss / 2}`,
          result: `除以 3 得约 ${fmt(ss / 3)}，除以 2 得 ${ss / 2} 平方克。${ss === 0 ? "三枚一样重，两个结果都为零。" : "后一个数是前一个的 1.5 倍。"}`,
          figure: bars(
            "两条用同一个平方和，单位均为平方克。",
            [row("矩估计", ss / 3, "blue", fmt(ss / 3)), row("无偏估计", ss / 2, "green")],
            Math.max(1, ss / 2),
          ),
        },
      ];
    },
    check: {
      question: "独立测四片叶，用这四个数的均值算出离差平方和为 18 平方厘米。无偏样本方差是多少？",
      answers: ["4.5 平方厘米", "18 平方厘米", "6 平方厘米"],
      correct: 2,
      feedback: [
        "除以 4 得到二阶样本中心矩，平均会偏小。",
        "18 还没有分摊到各个自由度上。",
        "离差和固定为零，四个离差中只有三个可自由变化，所以用 18 除以 3。",
      ],
    },
  },
  "C05-U03": {
    block: 2,
    title: "哪种发芽率更能解释这串记录",
    setup:
      "六粒种子独立发芽，假设每粒发芽率相同。改变发芽粒数，再让一个候选发芽率和 50% 比一比，找出似然最高的位置。",
    controls: [dial("发芽粒数", 0, 6, 1, 4, "粒"), dial("候选发芽率", 10, 90, 10, 70, "%")],
    compare: { label: "六粒全发芽", values: [6, 90] },
    frames: ([k, rate]) => {
      const p = rate / 100,
        best = k / 6,
        L = (v: number) => v ** k * (1 - v) ** (6 - k),
        ratio = L(p) / L(0.5);
      return [
        {
          title: "固定一串看得到的结果",
          why: "按编号记下每粒发芽与否。发芽贡献一个 p，未发芽贡献一个 1−p，独立使整串结果的概率可以相乘。",
          math: k === 0 ? tex`L(p)=(1-p)^6` : k === 6 ? tex`L(p)=p^6` : tex`L(p)=p^{${k}}(1-p)^{${6 - k}}`,
          result: `有 ${k} 个发芽因子、${6 - k} 个未发芽因子。${k === 0 || k === 6 ? "没出现的那一类不参与连乘。" : "换个先后次序，因子个数不变。"}`,
          figure: tiles(
            "这是一种固定顺序，比较候选值时保持不动。",
            3,
            seq(6).map((i) => (i < k ? cell("发芽") : cell("未发芽", "gray"))),
          ),
        },
        {
          title: "让两个候选值解释同一串数据",
          why: "把同一个结果的概率看作 p 的函数，就叫似然。用候选值的似然除以基准似然，可以比较两种解释对这份记录的支持程度。",
          math: tex`\frac{L(${p})}{L(0.5)}\approx ${fmt(ratio, 5)}`,
          result: `${rate}% 的似然约为 50% 的 ${fmt(ratio, 5)} 倍，${Math.abs(ratio - 1) < 1e-10 ? "两者一样高" : ratio > 1 ? "候选值更高" : "基准值更高"}。这个倍数不能当作参数为真的概率。`,
          figure: bars("条长表示出现整串记录的概率。", [
            row("基准 50%", L(0.5), "gray", fmt(L(0.5), 6)),
            row(`候选 ${rate}%`, L(p), "blue", fmt(L(p), 6)),
          ]),
        },
        {
          title: "沿着所有可能的发芽率找峰顶",
          why:
            k === 0 || k === 6
              ? "记录只有一种结果，似然随发芽率单调变化，最大值在边界。只找曲线内部斜率为零的位置会漏掉它。"
              : "取对数不改变峰顶位置，还把连乘变成相加。对数似然的斜率与 k−6p 同号，从正变负的交界就是峰顶，k 是发芽数。",
          math:
            k === 0 || k === 6
              ? tex`L(p)=${k === 6 ? "p^6" : "(1-p)^6"},\quad\hat p=${best}`
              : [tex`\ell'(p)=\frac{k-6p}{p(1-p)}`, tex`\hat p=\frac{${k}}6\approx ${fmt(best, 4)}`],
          result: `最高点对应发芽率约 ${pct(best, 2)}。若只数发芽粒数，似然要乘以排列这些结果的方式数。这个倍数不随发芽率变化，峰顶位置不动。`,
          figure: {
            kind: "plot",
            caption: "横轴从零到一表示不同发芽率，点标出这条曲线的最大值。",
            x: "发芽率 p",
            y: "似然",
            xlim: [0, 1],
            ylim: [0, L(best) * 1.12],
            series: [
              { label: "固定记录", tone: "blue", points: seq(121).map((i) => [i / 120, L(i / 120)]) },
              { label: "峰顶", mode: "dots", points: [[best, L(best)]], tone: "orange" },
            ],
            marks: [row("候选", p, "purple", pct(p))],
          },
        },
      ];
    },
    check: {
      question: "五次独立投掷中看到四次正面，要比较正面率 0.6 和 0.8 的似然。该固定什么？",
      answers: ["这五次投掷记录", "正面率为 0.6", "似然值相等"],
      correct: 0,
      feedback: [
        "两种正面率要解释同一份记录，才有可比性。",
        "固定正面率后再看不同记录，考察的是抽样分布。",
        "似然是代入数据和参数后算出的量，两个候选值未必相等。",
      ],
    },
  },
  "C05-U04": {
    block: 2,
    title: "只看第一株，还是全取平均",
    setup:
      "假设每株苗独立地有一半机会开零朵花，另一半机会开两朵。改变株数和允许误差，比较只看第一株与取全部平均的表现。",
    controls: [
      pick("样本株数", ["4 株", "8 株", "16 株", "32 株"], 1),
      dial("允许误差", 0.25, 0.75, 0.25, 0.5, "朵"),
    ],
    compare: { label: "多量到 32 株", values: [3, 0.5] },
    frames: ([size, eps]) => {
      const n = [4, 8, 16, 32][size],
        points = seq(n + 1).map((k): [number, number] => [(2 * k) / n, binomialPMF(k, n, 0.5)]),
        hit = sum(points.filter(([x]) => Math.abs(x - 1) <= eps).map(([, p]) => p));
      return [
        {
          title: "先比长期中心",
          why: "零朵和两朵机会相等，总体平均一朵。每株的期望都是一，先加再除以株数，均值的期望也为一，两个规则都无偏。",
          math: tex`E(X_1)=1,\quad E(\bar X)=\frac{${n}\times1}{${n}}=1`,
          result: `只看第一株只能报 0 或 2。全取平均时，若有 ${n / 2} 株开两朵，就能正好报 1 朵。`,
          figure: line(
            "两点代表第一株的两种结果，竖线标出共同的长期中心。",
            -0.2,
            2.2,
            [row("不开花", 0, "orange"), row("开花", 2, "orange")],
            [row("真值", 1, "blue")],
          ),
        },
        {
          title: "再比较围绕真值的波动",
          why: "第一株离真值总差一朵，方差为一。独立使总数的方差相加，平均时再除以株数的平方，均值的方差就缩小为原来的 1/n。",
          math: tex`\operatorname{Var}(\bar X)=\frac{${n}}{${n}^2}=${1 / n}`,
          result: `用同样的 ${n} 株，均值的方差是只看第一株的 1/${n}。两者都无偏，方差更小的均值更有效。`,
          figure: bars(
            "条越短，估计围绕真值的平均平方偏离越小。",
            [row("第一株", 1, "orange"), row("全部平均", 1 / n, "green", String(1 / n))],
            1,
          ),
        },
        {
          title: "数出落在容许范围内的机会",
          why: "开两朵的株数 K 服从二项分布，平均数只能取 2K/n。把带内各点的概率相加，就得到这次设计达到精度的机会。",
          math: [
            tex`\bar X=2K/${n},\quad K\sim\mathrm{Bin}(${n},0.5)`,
            tex`\Pr(|\bar X-1|\le ${eps})\approx ${fmt(hit, 6)}`,
          ],
          result: `在 ${1 - eps} 到 ${1 + eps} 朵内，均值命中机会约 ${pct(hit, 4)}，只看第一株为 0。对任意固定正误差，大数定律保证均值命中概率趋近 1，这叫相合。`,
          figure: {
            kind: "plot",
            caption: "点高是该结果的概率。带内的点连同边界一起计入。",
            x: "估计值（朵）",
            y: "概率",
            xlim: [-0.1, 2.1],
            ylim: [0, 0.55],
            band: [1 - eps, 1 + eps],
            series: [
              { label: "全部平均", mode: "dots", points, tone: "green" },
              {
                label: "第一株",
                mode: "dots",
                points: [
                  [0, 0.5],
                  [2, 0.5],
                ],
                tone: "orange",
              },
            ],
          },
        },
      ];
    },
    check: {
      question: "某规则每次只取第一枚硬币的正反结果来估计正面率。若真值为一半，增加投掷次数能让它相合吗？",
      answers: ["能，长期平均无偏", "不能，第一枚仍只取 0 或 1"],
      correct: 1,
      feedback: [
        "无偏只保证期望在真值上，单次偏离仍可能很大。",
        "误差始终是 0.5。新增投掷没有进入估计，结果不会集中到 0.5。",
      ],
    },
  },
  "C05-U05": {
    block: 2,
    title: "从两条界线反推平均含量",
    setup:
      "小麦蛋白质含量按独立正态样本处理，保持样本均值 14.5% 和已知总体标准差 2.5 个百分点。改变份数或置信水平，沿着不等式找出总体均值的两个端点。",
    controls: [dial("取样份数", 5, 100, 5, 25, "份"), levelChoice()],
    compare: { label: "容量增至 100", values: [100, 1] },
    frames: ([n, i]) => {
      const level = levels[i],
        a = (100 - level) / 200,
        c = invZ(1 - a),
        e = 2.5 / Math.sqrt(n),
        h = c * e,
        L = 14.5 - h,
        U = 14.5 + h;
      return [
        {
          title: "把平均值的波动换成标准误",
          why: "独立观测相加时方差相加，除以 n 取平均又让方差除以 n²。开方后得到均值的标准误 e，量纲和原来的含量相同。",
          math: [
            tex`\operatorname{Var}(\bar X)=\frac{n\sigma^2}{n^2}`,
            tex`e=\frac{2.5}{\sqrt{${n}}}\approx ${fmt(e, 5)}`,
          ],
          result: `一份的标准差为 2.5 个百分点，${n} 份平均值的标准误约 ${fmt(e, 5)} 个百分点。增加份数时，第二条会缩短。`,
          figure: bars("两条都用百分点，分别量单份和一组平均值的波动。", [
            row("单份", 2.5, "gray"),
            row("样本均值", e, "green", fmt(e, 5)),
          ]),
        },
        {
          title: "先在标准正态曲线上留两尾",
          why: "均值减去真值 μ 再除以 e，得到分布与 μ 无关的枢轴量 Z。用 c 表示右尾面积为 α/2 的位置，左界由对称性得到。",
          math: [
            tex`Z=\frac{\bar X-\mu}{e}\sim N(0,1)`,
            tex`\Pr(-c\le Z\le c)=${level / 100},\quad c\approx ${fmt(c, 5)}`,
          ],
          result: `中央保留 ${level}%，左右各余 ${pct(a, 2)}。两条线画在约 −${fmt(c, 4)} 和 ${fmt(c, 4)} 个标准误处。`,
          figure: axis(
            "带内曲线下的面积等于置信水平，左右留出的面积相同。",
            "Z",
            -4,
            4,
            -c,
            c,
            distribution("z").pdf,
          ),
        },
        {
          title: "乘回正的标准误",
          why: "把 Z 换回分式，三个位置同时乘正数 e，不等号方向不变。两侧从标准误的倍数换回百分点，记单侧距离为 h。",
          math: [tex`-c\le\frac{\bar X-\mu}{e}\le c`, tex`-ce\le\bar X-\mu\le ce,\quad h=ce`],
          result: `样本均值与真值的差必须在约 −${fmt(h, 5)} 到 ${fmt(h, 5)} 个百分点之间，才属于刚才选定的中央事件。`,
          figure: line(
            "横轴是均值减真值的差，零表示二者相同。",
            -3.2,
            3.2,
            [row("无偏离", 0, "gray")],
            [row("负半宽", -h, "orange", fmt(-h, 4)), row("正半宽", h, "blue", fmt(h, 4))],
            [-h, h],
          ),
        },
        {
          title: "解开含 μ 的两条限制",
          why: "先把样本均值移到另一边。剩下的是负 μ，乘以负一时不等号要反向，所以右边的约束给出下限，左边的约束给出上限。",
          math: [
            tex`\bar x-\mu\le h\iff-\mu\le h-\bar x`,
            tex`-\mu\le h-\bar x\iff\mu\ge\bar x-h`,
            tex`-h\le\bar x-\mu\iff\mu\le\bar x+h`,
          ],
          result: `从 14.5 减去半宽，得到下限约 ${fmt(L, 5)}%。加上半宽，得到上限约 ${fmt(U, 5)}%。区间内的候选均值同时满足两条限制。`,
          figure: table(
            "把每个限制分别解一次，再读最后一列。",
            ["从哪边解", "对均值的限制", "端点约值"],
            [
              ["右边", "不能更低", cell(fmt(L, 5) + "%", "blue")],
              ["左边", "不能更高", cell(fmt(U, 5) + "%", "orange")],
            ],
          ),
        },
        {
          title: "在含量轴上合并两条限制",
          why: "把两条限制共同允许的数画成一段。全宽是两个半宽之和。固定总体标准差和置信水平，宽度与份数的平方根成反比。",
          math: [tex`L=\bar x-h,\quad U=\bar x+h`, tex`U-L=2c\frac{2.5}{\sqrt{${n}}}\approx ${fmt(2 * h, 5)}`],
          result: `总体平均含量的 ${level}% 置信区间约为 [${fmt(L, 5)}%, ${fmt(U, 5)}%]，宽 ${fmt(2 * h, 5)} 个百分点。它估计总体平均含量，不能用来圈出单份含量。`,
          figure: line(
            "横轴已换回百分数，样本均值固定在区间中点。",
            11,
            18,
            [row("样本均值", 14.5, "green", "14.5%")],
            [row("下限", L, "blue", fmt(L, 4) + "%"), row("上限", U, "orange", fmt(U, 4) + "%")],
            [L, U],
          ),
        },
      ];
    },
    check: {
      question: "某均值区间的半宽是 3 克，样本均值为 50 克。仅由「50 减去 μ 不超过 3」能推出什么？",
      answers: ["μ 不超过 47 克", "μ 不低于 47 克", "μ 不超过 53 克"],
      correct: 1,
      feedback: [
        "移项后得到负 μ 不超过负 47，变号时要翻转不等号。",
        "两边先加 μ 再减 3，就得到 47 不超过 μ。",
        "这个上限来自另一侧的约束，即 50 减去 μ 不低于负 3。",
      ],
    },
  },
  "C05-U06": {
    block: 1,
    title: "同是 1.4 米，该查哪条曲线",
    setup:
      "一批杨树的样本均高固定为 9.27 米，假定独立抽自正态总体。切换 1.4 米是样本测得还是总体已知，再改变株数，比较两个 95% 区间。",
    controls: [pick("标准差来源", ["样本测得", "总体已知"]), dial("样本株数", 4, 64, 1, 16, "株")],
    compare: { label: "改为已知总体标准差", values: [1, 16] },
    frames: ([source, n]) => {
      const known = source === 1,
        v = n - 1,
        e = 1.4 / Math.sqrt(n),
        ct = tQuantile(0.975, v),
        cz = invZ(0.975),
        c = known ? cz : ct,
        h = c * e,
        L = 9.27 - h,
        U = 9.27 + h;
      const symbol = known ? "Z" : "T",
        sd = known ? tex`\sigma` : "S";
      return [
        {
          title: "追问标准差从哪里来",
          why: known
            ? "假定 1.4 是目标总体已知的标准差 σ。它在重复抽样时不变，可以直接算出真实标准误。"
            : "1.4 是这批树的样本标准差 s。把样本方差开方才得到 s，求平均树高的估计标准误还要除以株数的平方根。",
          math: [
            known ? tex`\sigma=1.4` : tex`S^2=\frac{\sum_i(X_i-\bar X)^2}{n-1}`,
            tex`e=\frac{1.4}{\sqrt{${n}}}\approx ${fmt(e, 5)}`,
          ],
          result: `${n} 株的${known ? "标准误" : "估计标准误"}约为 ${fmt(e, 5)} 米。${known ? "分母已知，查标准正态表。" : "分母由样本估计，用 t 分布查表。"}`,
          figure: table(
            "两条路径数值相同，标出的行符合当前条件。",
            ["来源", "除以", "参照分布"],
            [
              ["总体 σ", `√${n}`, cell("标准正态", known ? "green" : "gray")],
              ["样本 s", `√${n}`, cell(`t，自由度 ${v}`, known ? "gray" : "green")],
            ],
            { index: 0, order: [1, 0] },
          ),
        },
        {
          title: "估计标准差会怎样改变尾部",
          why: "正态样本中，样本均值和样本方差独立。离差和为零让样本方差只剩 n−1 个自由度。用随机的 S 代替 σ 后，偏小的 S 会放大标准化差，t 曲线尾部更厚。",
          math: tex`${symbol}=\frac{\bar X-\mu}{${sd}/\sqrt n}\sim ${known ? "N(0,1)" : tex`t_{${v}}`}`,
          result: `当前要用${known ? "标准正态" : "自由度 " + v + " 的 t "}分布。看横坐标 3 附近，${v} 个自由度的 t 曲线比标准正态曲线高。`,
          figure: {
            kind: "plot",
            x: "标准化差",
            y: "密度",
            caption: "两条曲线都关于零对称。改变株数只改变 t 曲线的形状。",
            xlim: [-4, 4],
            series: (["z", "t"] as const).map((f) => {
              const curve = distribution(f, v);
              return {
                label: f === "t" ? `t（${v}）` : "标准正态",
                tone: f === "t" ? "purple" : "blue",
                points: seq(161).map((j) => {
                  const x = (j - 80) / 20;
                  return [x, curve.pdf(x)];
                }),
              };
            }),
          },
        },
        {
          title: "让两边各留 2.5%",
          why: "单侧留 2.5% 才能让两尾合计 5%。t 曲线两尾较厚，为截下同样小的尾面积，正临界值要向右移得更远。",
          math: [
            tex`\Pr(-c\le ${symbol}\le c)=0.95`,
            known ? tex`c=z_{0.025}\approx ${fmt(c, 5)}` : tex`c=t_{0.025,${v}}\approx ${fmt(c, 5)}`,
          ],
          result: `选用的临界值约 ${fmt(c, 5)}。相同标准误下，t 区间的半宽比 z 区间多约 ${fmt((ct - cz) * e, 5)} 米。`,
          figure: bars("按相同的单尾面积查正临界值，两条的单位都是标准误的倍数。", [
            row("标准正态", cz, "blue", fmt(cz, 5)),
            row(`t（${v}）`, ct, "purple", fmt(ct, 5)),
          ]),
        },
        {
          title: "从枢轴量解回树高",
          why: "三个位置乘上这次为正的标准误 e。右边给出 μ 的下限，左边给出上限。虽然分布不同，移项时对负 μ 变号的规则相同。",
          math: [tex`-ce\le\bar x-\mu\le ce`, tex`\bar x-ce\le\mu\le\bar x+ce`],
          result: `按 ${known ? "z" : "t"} 计算，9.27 米左右各留约 ${fmt(h, 5)} 米，95% 区间约为 [${fmt(L, 5)}, ${fmt(U, 5)}] 米。${known ? "总体已知是这里额外假定的条件。" : "不能把样本的 1.4 米当成已知的 σ。"}`,
          figure: line(
            "色带表示当前方法的平均树高区间，横轴单位为米。",
            6.8,
            11.8,
            [row("样本均高", 9.27)],
            [row("下限", L, "blue", fmt(L, 5)), row("上限", U, "orange", fmt(U, 5))],
            [L, U],
          ),
        },
      ];
    },
    check: {
      question: "九片叶独立取自正态总体，只给出样本标准差 3 毫米。求平均叶长的双侧 95% 区间该怎么做？",
      answers: ["查自由度 8 的 t，标准误用 1", "查标准正态，标准误用 1", "查自由度 9 的 t，标准误用 3"],
      correct: 0,
      feedback: [
        "先用 3 除以 √9 得 1 毫米，再用 9 减 1 得到查表自由度。",
        "样本标准差也有抽样波动，这里总体标准差未知。",
        "离差和受一个约束，且 3 毫米量的是单片叶的波动。",
      ],
    },
  },
  "C05-U07": {
    block: 2,
    title: "比率区间向外补多少",
    setup:
      "独立调查同一类玉米，记录受害株数，估计这类玉米的受害率。切换调查规模和计数，试着把区间两端各向外推半格，先看这种近似能不能用。",
    controls: [
      pick("受害株数与总数", ["21/100", "400/10000", "4/100", "30/100", "8/20"]),
      dial("受害数增减", -3, 3, 1, 0, "株"),
      pick("半格处理", ["按课件判断", "不校正", "向外校正"]),
    ],
    compare: { label: "大样本 400 株受害", values: [1, 0, 0] },
    frames: ([which, change, mode]) => {
      const [base, n] = [
          [21, 100],
          [400, 10000],
          [4, 100],
          [30, 100],
          [8, 20],
        ][which],
        m = base + change,
        other = n - m,
        small = Math.min(m, other),
        ok = small >= 5;
      const p = m / n,
        e = Math.sqrt((p * (1 - p)) / n),
        c = n < 30 ? tQuantile(0.975, n - 1) : invZ(0.975),
        d = 0.5 / n;
      const corrected = mode === 2 || (mode === 0 && ok && small < 30),
        h = c * e + (corrected ? d : 0),
        L = p - h,
        U = p + h;
      const advice = !ok
        ? "小于 5，停用正态近似"
        : small < 30
          ? "在 5 至 29 之间，课件建议校正"
          : small === 30
            ? "恰为 30，原页未划分，这里默认不校正"
            : "大于 30，可不校正";
      return [
        {
          title: "把每株记成零或一",
          why: "每株受害记一，未受害记零。假定各株独立且受害概率相同，受害总数是这些记录的和，除以总株数得到样本比率。",
          math: tex`\hat p=\frac{m}{n}=\frac{${m}}{${n}}\approx ${fmt(p, 6)}`,
          result: `受害 ${m} 株，未受害 ${other} 株，受害率 ${pct(p, 3)}。两段合在一起才是这次调查的分母。`,
          figure: {
            kind: "parts",
            max: n,
            caption: "按实际株数分段，条的全长表示全部被调查者。",
            rows: [{ label: "调查株数", parts: [row("受害", m, "orange"), row("未受害", other, "green")] }],
          },
        },
        {
          title: "先看数量较少的一类",
          why: "二项次数只能逐个跳动，某一类太少时，连续曲线很难贴合。总体比率未知，按课件用两类实测数初筛，不能只看总数。",
          math: tex`\min(m,n-m)=\min(${m},${other})=${small}`,
          result: `较少的一类有 ${small} 株，${advice}。${ok ? (n < 30 ? "总数不到 30，这里按教材试用 t 近似。" : "总数至少 30，这里取 z 临界值。") : "半格修补也不能消除计数过少的问题。"}`,
          figure: table(
            "较小计数决定是否进入近似步骤。",
            ["较小计数", "课件处理"],
            [
              ["不到 5", cell("停用近似", !ok ? "red" : "gray")],
              ["5 至 29", cell("加半格", ok && small < 30 ? "green" : "gray")],
              ["等于 30", cell("需说明约定", small === 30 ? "orange" : "gray")],
              ["超过 30", cell("可不加", small > 30 ? "green" : "gray")],
            ],
          ),
        },
        {
          title: "把波动和计数格分开",
          why: "单株零一记录的方差为 p 乘以 1−p。独立取 n 株的平均，方差缩为单株的 1/n。用样本比率代替 p 再开方，得到估计标准误。",
          math: [
            tex`s_{\hat p}=\sqrt{\frac{\hat p(1-\hat p)}n}\approx ${fmt(e, 7)}`,
            tex`d=\frac{0.5}{${n}}=${fmt(d, 6)}`,
          ],
          result: `估计标准误约 ${fmt(e, 7)}，半格为 ${fmt(d, 6)}。${ok ? "若选择校正，两端各多留这半格。" : "这里仍能算出这两个数，但用它们构造的近似区间不可靠。"}`,
          figure: line(
            "放大一个计数格。相邻两条线之间恰好对应一株的变化。",
            Math.max(0, p - 1.5 / n),
            p + 1.5 / n,
            [row("样本比率", p, "green", fmt(p, 6))],
            [row("左半格", p - d, "blue", fmt(p - d, 6)), row("右半格", p + d, "orange", fmt(p + d, 6))],
            [p - d, p + d],
          ),
        },
        {
          title: ok ? "决定两端是否向外移" : "停在近似条件这一步",
          why: ok
            ? `95% 的双侧半宽先用临界值乘估计标准误。${n < 30 ? "此处用教材的 t 近似，二项比率并不精确服从 t 分布。" : "此处用正态近似。"}校正时下限减半格，上限加半格。`
            : "观察数不足时，公式给出的窄区间可能严重失真。应改用适合小计数的二项方法，这里保留样本比率和条件检查。",
          math: ok
            ? [
                tex`h=${n < 30 ? "t_{0.025,19}" : "z_{0.025}"}s_{\hat p}${corrected ? "+d" : ""}\approx ${fmt(h, 8)}`,
                tex`[L,U]=[\hat p-h,\hat p+h]`,
              ]
            : tex`${small}<5,\quad \hat p=${p}`,
          result: ok
            ? `${mode === 0 ? "按上述判断" : "按手动选择"}${corrected ? "加" : "不加"}半格，95% 近似区间约为 [${fmt(L, 7)}, ${fmt(U, 7)}]。${corrected ? `全宽比未校正时多 ${fmt(1 / n, 6)}。` : "全宽等于两倍未校正半宽。"}`
            : `较少的一类只有 ${small} 株，离 5 株还差 ${5 - small} 株。${mode === 2 ? "已选校正，仍" : "当前设置下"}不报告近似区间。`,
          figure: ok
            ? line(
                "比率左右各留一个半宽，色带表示近似区间。",
                Math.max(0, p - 1.4 * h),
                Math.min(1, p + 1.4 * h),
                [row("样本比率", p, "green", fmt(p, 5))],
                [row("下限", L, "blue", fmt(L, 6)), row("上限", U, "orange", fmt(U, 6))],
                [L, U],
              )
            : bars("比较少数类的实际株数与课件初筛门槛。", [
                row("实际", small, "orange"),
                row("门槛", 5, "gray"),
              ]),
        },
      ];
    },
    check: {
      question: "独立抽查 200 枚果实，有 18 枚带斑点。按课件给双侧比率区间作半格校正，每端怎样移动？",
      answers: ["各向内移 0.0025", "各向外移 0.005", "各向外移 0.0025"],
      correct: 2,
      feedback: [
        "校正要把两端向外推，向内会缩小范围。",
        "1 除以 200 是一整格，每端只补一半。",
        "两类计数均至少 5 且有一类不到 30，每端向外移 0.5 除以 200。",
      ],
    },
  },
  "C05-U08": {
    block: 1,
    title: "大分母为什么给出下限",
    setup:
      "用八个水稻镉含量读数估计总体方差，假设独立且服从正态分布。改变第三个读数或置信水平，跟着两个卡方分位点解出区间。",
    controls: [dial("第三个读数", 4, 5.4, 0.1, 4.7, "微克/克"), levelChoice()],
    compare: { label: "第三个读数增至 5.4", values: [5.4, 1] },
    frames: ([x, i]) => {
      const data = [3.6, 4.2, x, 4.5, 4.2, 4, 3.8, 3.7],
        avg = mean(data),
        A = sum(data.map((v) => square(v - avg))),
        s2 = A / 7,
        level = levels[i],
        tail = (100 - level) / 200,
        dist = distribution("χ²", 7),
        a = dist.q(tail),
        b = dist.q(1 - tail),
        L = A / b,
        U = A / a;
      return [
        {
          title: "找出八个点离中心有多远",
          why: "先减去样本均值再逐项平方，避免正负偏差抵消。八个离差的和一定是零，独立变化的方向只剩七个。",
          math: [tex`A=\sum_{i=1}^8(x_i-\bar x)^2\approx ${fmt(A, 6)}`, tex`s^2=A/7\approx ${fmt(s2, 8)}`],
          result: `平均读数为 ${fmt(avg, 5)} 微克/克，平方和为 ${fmt(A, 6)}，样本方差约 ${fmt(s2, 8)}，后两者的单位都是（微克/克）²。`,
          figure: line(
            "竖线是均值，紫色点是第三个读数。离线越远，对平方和贡献越大。",
            3.4,
            5.6,
            data.map((v, j) => row(`第${j + 1}项`, v, j === 2 ? "purple" : "green", fmt(v))),
            [row("均值", avg, "blue", fmt(avg, 5))],
          ),
        },
        {
          title: "给没有单位的比值定两道界",
          why: "正态样本的离差平方和除以正的总体方差，得到自由度 7 的卡方枢轴量。它不对称，左右尾要各查一次，用 a 记小界，b 记大界。",
          math: [tex`Q=A/\sigma^2\sim\chi^2_7`, tex`\Pr(a\le Q\le b)=${level / 100}`],
          result: `左右各留 ${pct(tail, 2)}，小界 a 约 ${fmt(a, 6)}，大界 b 约 ${fmt(b, 6)}。改动读数会改变平方和，不改变自由度和这两道界。`,
          figure: axis("阴影横跨 a 到 b，左右曲线下的尾面积相等。", "卡方量", 0, 25, a, b, dist.pdf),
        },
        {
          title: "从右边解出方差的下限",
          why: "先看比值不能超过 b。两侧乘正的总体方差，再同除以正的 b。每一步不等号都保持方向，方差出现在较大的一边。",
          math: [
            tex`\frac{A}{\sigma^2}\le b\iff A\le b\sigma^2`,
            tex`\sigma^2\ge\frac{A}{b}\approx ${fmt(L, 6)}`,
          ],
          result: `大分母约 ${fmt(b, 6)} 给出下限约 ${fmt(L, 6)}。若只取下限的一半，算出的比值约 ${fmt(2 * b, 4)}，已经越过右界。`,
          figure: table(
            "试着把方差再缩小，分母越小，比值越大。",
            ["试取方差", "卡方量约值", "右侧条件"],
            [
              ["下限的一半", fmt(2 * b, 4), cell("越过 b", "red")],
              ["下限", fmt(b, 4), cell("等于 b", "green")],
            ],
          ),
        },
        {
          title: "从左边解出方差的上限",
          why: "还要让比值至少为 a。乘回正的方差后，含方差的一项在较小的一边，再除以 a 就给出上限。",
          math: [
            tex`a\le\frac{A}{\sigma^2}\iff a\sigma^2\le A`,
            tex`\sigma^2\le\frac{A}{a}\approx ${fmt(U, 6)}`,
          ],
          result: `小分母约 ${fmt(a, 6)} 给出上限约 ${fmt(U, 6)}。再把方差放大到两倍上限，比值约 ${fmt(a / 2, 4)}，会落到左界以外。`,
          figure: bars("横条表示试算的卡方量。第二条只有门槛的一半。", [
            row("取上限", a, "blue", fmt(a, 5)),
            row("两倍上限", a / 2, "orange", fmt(a / 2, 5)),
          ]),
        },
        {
          title: "合并为一个方差区间",
          why: "同时满足两个条件，方差就得在大分母所得的商和小分母所得的商之间。对于偏斜的卡方分布，样本方差通常不在区间中点。",
          math: tex`\frac{A}{b}\le\sigma^2\le\frac{A}{a}`,
          result: `总体方差的 ${level}% 置信区间约为 [${fmt(L, 6)}, ${fmt(U, 6)}]（微克/克）²。样本方差距左端约 ${fmt(s2 - L, 5)}，距右端约 ${fmt(U - s2, 5)}。`,
          figure: line(
            "横轴已换成方差，注意两边离样本方差的距离。",
            0,
            U * 1.15,
            [row("样本方差", s2, "green", fmt(s2, 5))],
            [row("下限", L, "blue", fmt(L, 5)), row("上限", U, "orange", fmt(U, 5))],
            [L, U],
          ),
        },
      ];
    },
    check: {
      question: "设 v 是正的总体方差，已得到 2 ≤ 24/v ≤ 12。哪一段 v 满足两个条件？",
      answers: ["2 到 12", "1/12 到 1/2", "48 到 288"],
      correct: 0,
      feedback: [
        "右侧要求 v 至少为 24 除以 12，左侧要求 v 至多为 24 除以 2。",
        "取倒数后还要乘回分子 24。",
        "方差原来在分母里，解出来应以 24 除以边界值。",
      ],
    },
  },
  "C05-U09": {
    block: 2,
    title: "两组对调后，区间怎样翻转",
    setup:
      "沿用两组各 30 只豚鼠的牙齿长度汇总值，比较橙汁组和抗坏血酸组。对调相减顺序或改变等方差假设，看均值差区间的端点和方向。",
    controls: [
      pick("相减顺序", ["橙汁减抗坏血酸", "抗坏血酸减橙汁"]),
      pick("总体方差", ["假设相等", "不假设相等"]),
    ],
    compare: { label: "交换两组", values: [1, 0] },
    frames: ([reverse, welch]) => {
      const [g1, g2] = reverse ? ["VC", "OJ"] : ["OJ", "VC"],
        [m1, m2] = reverse ? [16.96333, 20.66333] : [20.66333, 16.96333],
        [s1, s2] = reverse ? [68.32723, 43.63344] : [43.63344, 68.32723],
        D = m1 - m2,
        v1 = s1 / 30,
        v2 = s2 / 30,
        sp = (s1 + s2) / 2,
        e = Math.sqrt(welch ? v1 + v2 : (sp * 2) / 30),
        welchDf = square(v1 + v2) / (square(v1) / 29 + square(v2) / 29),
        df = welch ? welchDf : 58,
        c = tQuantile(0.975, df),
        h = c * e,
        L = D - h,
        U = D + h;
      return [
        {
          title: "先写谁减谁",
          why: "橙汁组记 OJ，抗坏血酸组记 VC。沿用合并剂量后的两组汇总值。用第一组样本均值减第二组，估计同样次序的总体均值差。",
          math: tex`D=${m1}-${m2}=${fmt(D, 2)}`,
          result: `${g1} 减 ${g2} 得 ${signed(D)}。这表示第一组平均长度比第二组${D > 0 ? "长" : "短"}约 3.7 个长度单位。`,
          figure: table(
            "首行减次行，均值和样本方差一起换位。",
            ["组别", "只数", "均值", "样本方差"],
            [
              [cell(g1), 30, m1, s1],
              [g2, 30, m2, s2],
            ],
          ),
        },
        {
          title: "均值相减，方差为何相加",
          why: welch
            ? "两组独立，协方差为零，相减时负号平方后变正。若不假定总体方差相等，就用各组样本方差分别除以本组容量再相加。"
            : "两组独立正态且假定总体方差相等。先按自由度合并样本方差，两组各有 29 个自由度。独立均值相减时，两个方差贡献相加。",
          math: welch
            ? [tex`v_i=s_i^2/30`, tex`e=\sqrt{v_1+v_2}\approx ${fmt(e, 6)}`]
            : [tex`s_p^2=\frac{29s_1^2+29s_2^2}{58}`, tex`e=s_p\sqrt{2/30}\approx ${fmt(e, 6)}`],
          result: `差的估计标准误约 ${fmt(e, 6)}。两组一样大，两种算法恰好给出相同的标准误，查表的自由度仍可不同。`,
          figure: {
            kind: "parts",
            caption: "先合计均值差的方差贡献，再开方得到标准误。",
            rows: [
              {
                label: "估计方差",
                parts: [
                  row(g1, welch ? v1 : sp / 30, "green", fmt(welch ? v1 : sp / 30, 5)),
                  row(g2, welch ? v2 : sp / 30, "purple", fmt(welch ? v2 : sp / 30, 5)),
                ],
              },
            ],
          },
        },
        {
          title: "用模型确定半宽",
          why: welch
            ? "在两组独立正态的条件下，韦尔奇方法用两项方差贡献估算自由度。这里保留小数查 t 分位点，得到近似区间。"
            : "同方差正态模型中，两组各估计了一个均值，总自由度是总只数减二。双侧 95% 的临界值在右尾留 2.5%。",
          math: [
            welch ? tex`\nu'=\frac{(v_1+v_2)^2}{v_1^2/29+v_2^2/29}` : tex`\nu=30+30-2=58`,
            tex`h=ce\approx ${fmt(h, 6)}`,
          ],
          result: `自由度约 ${fmt(df, 3)}，正临界值约 ${fmt(c, 5)}。把差值向两边各延伸约 ${fmt(h, 5)} 个长度单位。`,
          figure: table(
            "两条路径共用这些数据，绿色标出所选路径。",
            ["方法", "自由度", "半宽约值"],
            [
              ["合并", 58, cell(fmt(tQuantile(0.975, 58) * e, 5), welch ? "gray" : "green")],
              ["韦尔奇", fmt(welchDf), cell(fmt(tQuantile(0.975, welchDf) * e, 5), welch ? "green" : "gray")],
            ],
            { index: 1 },
          ),
        },
        {
          title: "让整个区间一起换向",
          why: "差值取相反数时，所有候选值一起变号。较大的数变号后排在前面，原上限变新下限，原下限变新上限。",
          math: tex`[D-h,D+h]\ \longmapsto\ [-U,-L]`,
          result: `${g1} 减 ${g2} 的 95% 区间约为 [${fmt(L, 5)}, ${fmt(U, 5)}]。换向后约为 [${fmt(-U, 5)}, ${fmt(-L, 5)}]。两段都包含 0，不能据此认定两个总体均值相同。`,
          figure: line(
            "色带代表所选次序。零表示两总体平均长度相同。",
            -8.5,
            8.5,
            [row("样本均值差", D, "purple", fmt(D))],
            [row("无差异", 0, "gray"), row("下限", L, "blue", fmt(L, 4)), row("上限", U, "orange", fmt(U, 4))],
            [L, U],
          ),
        },
      ];
    },
    check: {
      question: "两个独立品种的平均株高差按甲减乙估得区间为 [−2, 5] 厘米。模型不变，改成乙减甲会怎样？",
      answers: ["仍是 [−2, 5]", "变为 [−5, 2]", "变为 [2, 5]"],
      correct: 1,
      feedback: [
        "固定相减顺序才能保留原来的端点。",
        "变号后原来的 5 变成最小值 −5，原来的 −2 变成最大值 2。",
        "只取绝对值会丢失方向，也会丢掉区间原本包含的零。",
      ],
    },
  },
  "C05-U10": {
    block: 2,
    title: "哪些区间覆盖了真值",
    setup:
      "在正态模型里固定平均叶长 10 厘米，已知标准差 2 厘米，每次独立抽 16 片。改变模拟批次、组号或置信水平，看前 20 个区间是否包含真值，再把抽样次数增到 2000。",
    controls: [dial("观察第几组", 1, 20, 1, 1, "组"), levelChoice(), dial("模拟批次", 1, 12, 1, 1)],
    compare: { label: "看第 13 组漏掉真值", values: [13, 1, 1] },
    frames: ([k, i, batch]) => {
      // Sample the exact distribution of the mean. A batch stays fixed when only the level changes.
      const rng = randomStream(680023 + batch * 7103);
      const simulated = seq(2000).map(() => 10 + 0.5 * normalDraw(rng));
      const centers = simulated.slice(0, 20);
      const level = levels[i],
        c = invZ(0.5 + level / 200),
        h = 0.5 * c,
        x = centers[k - 1],
        z = (x - 10) / 0.5,
        covered = centers.map((v) => Math.abs(v - 10) <= h),
        hits = covered.filter(Boolean).length;
      const counts = [20, 200, 2000].map((n) => ({
        n,
        hit: simulated.slice(0, n).filter((v) => Math.abs(v - 10) <= h).length,
      }));
      return [
        {
          title: "先在已知分布上选范围",
          why: "均值的标准误是 2 除以 4，可以直接按均值的正态分布模拟抽样。减去真值再除以标准误，得到分布与真值无关的枢轴量 Z。",
          math: [tex`Z=\frac{\bar X-\mu}{0.5}\sim N(0,1)`, tex`\Pr(-c\le Z\le c)=${level / 100}`],
          result: `第 ${k} 组平均约 ${fmt(x, 4)} 厘米，对应 Z 约 ${fmt(z, 4)}。它${covered[k - 1] ? "落在" : "没有落在"}约 ±${fmt(c, 4)} 的两条界线之间。`,
          figure: line(
            "每个点是一组均值离真值的标准误倍数，紫色是当前组。",
            -3,
            3,
            centers.map((v, j) =>
              row(`第${j + 1}组`, (v - 10) / 0.5, j === k - 1 ? "purple" : "gray", fmt((v - 10) / 0.5)),
            ),
            [row("左界", -c, "blue", fmt(-c)), row("右界", c, "orange", fmt(c))],
            [-c, c],
          ),
        },
        {
          title: "把同一件事改写到叶长轴上",
          why: "把中央不等式乘回 0.5，再把两端分别移项。均值离真值不超过半宽，等价于以这个均值为中心的区间包含真值。",
          math: [tex`-0.5c\le\bar X-\mu\le0.5c`, tex`\bar X-0.5c\le\mu\le\bar X+0.5c`],
          result: `第 ${k} 组的区间约为 [${fmt(x - h, 4)}, ${fmt(x + h, 4)}] 厘米，${covered[k - 1] ? "覆盖" : "漏掉"} 10 厘米。给定这两个端点，覆盖与否已经确定。`,
          figure: line(
            "色带和均值一起移动，真值线固定。",
            7,
            13,
            [row("这组均值", x, "purple", fmt(x, 4))],
            [
              row("真值", 10, "orange"),
              row("下限", x - h, "blue", fmt(x - h, 3)),
              row("上限", x + h, "blue", fmt(x + h, 3)),
            ],
            [x - h, x + h],
          ),
        },
        {
          title: "数一数前二十组",
          why: "每次覆盖记一，漏掉记零，平均后是这批区间的覆盖比例。只数前二十组，每多覆盖一组，比例就增加五个百分点。",
          math: tex`\widehat C=\frac1{20}\sum_{j=1}^{20}C_j=\frac{${hits}}{20}=${hits / 20}`,
          result: `前 20 组有 ${hits} 组覆盖、${20 - hits} 组漏掉，覆盖比例为 ${pct(hits / 20)}。${level}% 描述按模型反复取样时的方法表现，不能给第 ${k} 组的固定区间再分配这个概率。`,
          figure: tiles(
            "每格一组，按行读。绿色覆盖，橙色漏掉，括号标出当前组。",
            5,
            covered.map((ok, j) => cell(j === k - 1 ? `（${j + 1}）` : j + 1, ok ? "green" : "orange")),
          ),
        },
        {
          title: "再把抽样次数增到两千",
          why: "同一批次按相同规则继续模拟，B 表示抽样次数。大数定律说明覆盖比例会趋近理论覆盖率，不保证每次增加 B 都更接近。",
          math: tex`\widehat C_B=\frac1B\sum_{j=1}^B C_j\xrightarrow{P}${level / 100}`,
          result: `第 ${batch} 批的 2000 个区间中有 ${counts[2].hit} 个覆盖真值，占 ${pct(counts[2].hit / 2000, 2)}。换批次会改变实测比例，理论覆盖率仍为 ${level}%。`,
          figure: table(
            "三行取同一批模拟的前若干次，单次样本量仍为 16 片。",
            ["重复次数", "覆盖数", "漏掉数", "覆盖比例"],
            counts.map(({ n, hit }) => [n, hit, n - hit, cell(pct(hit / n, 2))]),
          ),
        },
      ];
    },
    check: {
      question: "按同一种精确 95% 区间法独立抽样十次，有八个区间覆盖固定真值。该如何解释？",
      answers: ["方法的覆盖率改成了 80%", "每个已算出的区间有 80% 概率覆盖", "这十次的覆盖比例是 80%"],
      correct: 2,
      feedback: [
        "次数有限，观察到的比例可以偏离理论覆盖率。",
        "给定端点和真值，覆盖与否已定。",
        "八除以十描述这批结果。模型下长期覆盖率仍是 95%。",
      ],
    },
  },
} satisfies Guides;
