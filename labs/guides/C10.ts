import { grass, quartets } from "../data.ts";
import { distribution, mean, normalPDF, oneWay, regression, seq, square, sum, tQuantile } from "../stats.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import type { Figure, Guides, Tone, Trace } from "./types.ts";

type Pair = [number, number];
type Fit = NonNullable<ReturnType<typeof regression>>;
const f = (v: number, digits = 3) => String(Number(v.toFixed(digits)));
const pairs = (x: number[], y: number[]): Pair[] => x.map((v, i) => [v, y[i]]);
const curve = (lo: number, hi: number, fn: (v: number) => number, n = 60): Pair[] =>
  seq(n + 1).map((i) => {
    const v = lo + ((hi - lo) * i) / n;
    return [v, fn(v)];
  });
const trace = (label: string, points: Pair[], tone: Tone = "green", mode: Trace["mode"] = "line"): Trace => ({
  label,
  points,
  tone,
  mode,
});
const plot = (caption: string, x: string, y: string, series: Trace[]): Figure => ({
  kind: "plot",
  caption,
  x,
  y,
  series,
});
const fitLine = (fit: Fit, lo: number, hi: number, label = "拟合线", tone: Tone = "green") =>
  trace(
    label,
    curve(lo, hi, (x) => fit.a + fit.b * x, 1),
    tone,
  );
const signTone = (v: number): Tone => (v > 0 ? "blue" : v < 0 ? "orange" : "gray");
const side = (e: number) => (e > 0 ? "在线上方" : e < 0 ? "在线下方" : "恰好在线上");
const endpoints = (p: { low: number; high: number }, unit = 1, digits = 2) =>
  `[${f(p.low * unit, digits)}，${f(p.high * unit, digits)}]`;

export default {
  "C10-U01": {
    block: 0,
    title: "一组孩子的中间身高",
    setup:
      "仿照高尔顿的读图方法，假设两代都以 170 厘米为中心，每组有五个孩子。换一组父母，再拉开孩子间的身高差，看谁更靠近中心。",
    controls: [
      dial("双亲平均身高", 161, 179, 3, 176, "厘米"),
      dial("组内最矮者低于中位数", 2, 6, 1, 4, "厘米"),
    ],
    compare: { label: "父母偏矮 6 厘米", values: [164, 5] },
    frames: ([h, s]) => {
      const d = h - 170,
        k = (d * 2) / 3,
        m = 170 + k;
      const heights = [m - s, m - 1, m, m + 1, m + s + 1];
      return [
        {
          title: "把共同中心当作零点",
          why: "高尔顿按双亲平均身高分组。先用这一组的横坐标减去参照身高，差的正负区分偏高和偏矮。",
          math: tex`d_p=${h}-170=${d}`,
          result:
            d === 0
              ? "横坐标在 170 厘米处，父母组正好在中心。"
              : `父母组在中心${d > 0 ? "右" : "左"}侧，相差 ${Math.abs(d)} 厘米。`,
          figure: line(
            "数轴是身高，点到参照线的距离才是偏离的大小。",
            158,
            182,
            [row("双亲", h, "blue")],
            [row("中心", 170, "gray")],
          ),
        },
        {
          title: "把偏离缩到三分之二",
          why: "历史图中子代中位数的偏离约为父母偏离的三分之二。这里按这个比例造例子，先缩小差，再加回共同中心。",
          math: [tex`d_c=\tfrac23\times(${d})=${k}`, tex`m=170+(${k})=${m}`],
          result: `子代中位数为 ${m} 厘米。${d === 0 ? "两条线在中心相交。" : `它与中心相差 ${Math.abs(k)} 厘米，比父母组少偏了 ${Math.abs(d - k)} 厘米。`}`,
          figure: plot(
            "灰线保留全部偏离，绿线按历史图的近似比例作图。标点代表选中组的中位数。",
            "双亲均高（厘米）",
            "子代中位数（厘米）",
            [
              trace(
                "等幅",
                [
                  [161, 161],
                  [179, 179],
                ],
                "gray",
              ),
              trace("组中位数", [
                [161, 164],
                [179, 176],
              ]),
              trace("这一组", [[h, m]], "orange", "dots"),
            ],
          ),
        },
        {
          title: "找出排在第三的孩子",
          why: "把五个身高从低到高排好，中间位置两边各有两人。只移动两端，第三个数不变，个别孩子与中心的距离却会变。",
          math: tex`j=\frac{5+1}{2}=3,\quad y_{(3)}=${m}`,
          result: `这一组从 ${m - s} 到 ${m + s + 1} 厘米，中位数为 ${m} 厘米。${heights.filter((y) => Math.abs(y - 170) > Math.abs(d)).length} 人比父母组偏离得更远。`,
          figure: line(
            "五个点都是个体。对照双亲组和共同中心，区分一组的趋势与个人的身高。",
            156,
            184,
            heights.map((v, i) => row(`第${i + 1}人`, v, i === 2 ? "orange" : "green")),
            [row("中心", 170, "gray"), ...(d ? [row("双亲组", h, "blue")] : [])],
          ),
        },
      ];
    },
    check: {
      question: "一批种子的亲本均重比参照值低 8 毫克。若子代组中位数只保留一半偏离，参照值为 30 毫克，怎样读？",
      answers: ["每粒都重 26 毫克", "中位数为 26 毫克", "中位数为 11 毫克"],
      correct: 1,
      feedback: [
        "中位数只给出中央位置，同组各粒仍有轻重之分。",
        "偏离为负，减半后低 4 毫克，30 减 4 得 26。",
        "11 来自把亲本的总重量减半。要减半的是相对 30 的差。",
      ],
    },
  },
  "C10-U02": {
    block: 1,
    title: "用哪一列预测另一列",
    setup: "四片叶子各量长和宽，单位都是厘米。改变末片的宽度，交换已知量，看看第三片的预测差沿哪个方向量。",
    controls: [pick("手里已知", ["叶长", "叶宽"]), dial("第四片叶宽", 2, 6, 1, 5, "厘米")],
    compare: { label: "改用叶宽估叶长", values: [1, 5] },
    frames: ([reverse, last]) => {
      const lengths = [4, 6, 8, 10],
        widths = [2, 4, 3, last];
      const [x, y] = reverse ? [widths, lengths] : [lengths, widths];
      const [given, target] = reverse ? ["宽", "长"] : ["长", "宽"];
      const fit = regression(x, y)!,
        other = regression(y, x)!;
      const e = fit.resid[2],
        r = fit.r!;
      return [
        {
          title: "先把同一片叶子的数配好",
          why: "知道哪一项，就把它放在横轴 x。要估计的量放在纵轴 y。换问题时整列交换，每一行仍要属于同一片叶子。",
          math: tex`(x_3,y_3)=(${x[2]},${y[2]})`,
          result: `第三片已知叶${given} ${x[2]} 厘米，要用它估计平均叶${target}。用实测的 ${y[2]} 厘米检查误差。`,
          figure: table(
            "每行保留一片叶子的两次读数，着色的是待检查的一行。",
            ["叶片", `已知${given}`, `实测${target}`],
            x.map((v, i) => [i + 1, i === 2 ? cell(v) : v, i === 2 ? cell(y[i], "orange") : y[i]]),
          ),
        },
        {
          title: "在给定位置竖直量差",
          why: "把竖直差的平方和最小的直线叫最小二乘线。在第三片的横坐标读线高，它估计这个 x 下的平均 y。实测减线高就是残差。",
          math: [tex`\hat y_3=\bar y+b(x_3-\bar x)`, tex`e_3=y_3-\hat y_3`],
          result: `线高约 ${f(fit.fitted[2])} 厘米，残差约 ${f(e)} 厘米，第三片${side(e)}。这次量的是叶${target}方向的差。`,
          figure: plot(
            "竖段的两端是同一横坐标处的拟合值与实测值。",
            `叶${given}（厘米）`,
            `叶${target}（厘米）`,
            [
              fitLine(fit, Math.min(...x), Math.max(...x)),
              trace(
                "第三片的差",
                [
                  [x[2], fit.fitted[2]],
                  [x[2], y[2]],
                ],
                "orange",
              ),
              trace("四片叶子", pairs(x, y), "blue", "dots"),
            ],
          ),
        },
        {
          title: "交换后重新求斜率",
          why: "两列各减去自己的平均数，逐行相乘再求和得 SP。除以已知列的离均差平方和 SS，才是让新方向上残差平方和最小的斜率。",
          math: [tex`b_{y|x}=\frac{SP}{SS_x}`, tex`b_{x|y}=\frac{SP}{SS_y}`],
          result: `共用的 SP 为 ${f(fit.xy)}。当前每多 1 厘米叶${given}，拟合平均叶${target}改变约 ${f(fit.b)} 厘米。反向斜率约 ${f(other.b)}，不能直接取倒数。`,
          figure: table(
            "竖线后的变量决定分母。两个方向各做一次带截距拟合。",
            ["已知", "分母", "斜率"],
            [
              [given, f(fit.xx), cell(f(fit.b))],
              [target, f(fit.yy), cell(f(other.b), "purple")],
            ],
          ),
        },
        {
          title: "只问一起变化有多紧",
          why: "Pearson 相关 r 用两列的尺度共同除乘积和。交换两列时乘积顺序变了，数值不变。r 没有长度单位，不能直接拿来报叶宽。",
          math: tex`r=\frac{SP}{\sqrt{SS_x SS_y}}\approx ${f(r)}`,
          result: `两个方向的 r 都约为 ${f(r)}。${r > 0 ? "样本有正向直线趋势。" : r < 0 ? "样本有反向直线趋势。" : "正负乘积抵消，仍可有别的联系。"}叶龄可能同时影响两项读数。`,
          figure: {
            kind: "bars",
            caption: "两条横条共用 −1 到 1 的相关尺度。",
            rows: [
              row(`${given}与${target}`, r, "blue", f(r)),
              row(`${target}与${given}`, other.r!, "purple", f(other.r!)),
            ],
            min: -1,
            max: 1,
          },
        },
      ];
    },
    check: {
      question: "收购员已知每个果实的直径，要估计同一直径下的平均重量。该怎样处理历史记录？",
      answers: ["用重量估直径再移项", "直接把相关当成克数", "让重量方向的残差平方和最小"],
      correct: 2,
      feedback: [
        "反向拟合追求直径误差小，移项通常得不到目标直线。",
        "相关没有克这个单位，只能概括直线联系。",
        "以直径为给定条件，拟合高度和误差都用重量的单位读。",
      ],
    },
  },
  "C10-U03": {
    block: 1,
    title: "平均线与一株苗的高度",
    setup:
      "假设四批同种幼苗在第 0 至 3 天分别取一株测高，已知第 0 天的总体均高为 12 厘米。调平均日增量、末株的偏离和各天的散布，分清误差与残差。",
    controls: [
      dial("平均日增量", -1.5, 1.5, 0.5, 1, "厘米"),
      dial("末株偏离总体均高", -2, 2, 1, -1, "厘米"),
      pick("各天的标准差", ["相同", "逐日增大"]),
    ],
    compare: { label: "均高下降且散布变宽", values: [-1, 2, 1] },
    frames: ([beta, eps, fan]) => {
      const x = [0, 1, 2, 3],
        mu = (day: number) => 12 + beta * day;
      const sd = (day: number) => 1 + (fan * day) / 3;
      const y = x.map((v, i) => mu(v) + [1, -1, 1, eps][i]);
      const fit = regression(x, y)!;
      const pop = trace("总体均高", [
        [0, 12],
        [3, mu(3)],
      ]);
      return [
        {
          title: "从第零天走到第三天",
          why: "截距 α 是第 0 天的均高。每天平均改变量相同，走三天就累加三次 β。相减时起点被抵消，除以天数可以反求斜率。",
          math: [tex`\mu(x)=12+\beta x`, tex`\beta=\frac{${mu(3)}-12}{3}=${beta}`],
          result: `总体均高从 12 到 ${mu(3)} 厘米，三天共改变 ${3 * beta} 厘米。${beta === 0 ? "平均线水平。" : beta > 0 ? "向右读时线在上升。" : "向右读时线在下降。"}`,
          figure: plot("先横走 3 天，再看均高要上下移多少。水平线时上下移动为零。", "天数", "均高（厘米）", [
            trace(
              "水平与竖直步长",
              [
                [0, 12],
                [3, 12],
                [3, mu(3)],
              ],
              "orange",
            ),
            pop,
            trace("各日均高", pairs(x, x.map(mu)), "green", "dots"),
          ]),
        },
        {
          title: "在同一天加上个体误差",
          why: "同一天每株的高度围绕总体均高波动。把实测值减去这条已知总体线的高度，差叫真误差 ε。误差在该天的平均为零，单株仍可高或低。",
          math: [tex`Y_i=\alpha+\beta x_i+\varepsilon_i`, tex`\varepsilon_4=${y[3]}-${mu(3)}=${eps}`],
          result: `第 3 天实测 ${y[3]} 厘米，${eps === 0 ? "恰等于总体均高。" : `比均高${eps > 0 ? "高" : "低"} ${Math.abs(eps)} 厘米。`}对照其余三株，四次误差不必平均为零。`,
          figure: table(
            "每一行来自不同的植株，最后一列用实测减去同一行的均高。",
            ["天", "均高", "实测", "误差"],
            x.map((v, i) => [v, mu(v), y[i], cell(y[i] - mu(v), signTone(y[i] - mu(v)))]),
          ),
        },
        {
          title: "换成样本线再量一遍",
          why: "真实研究中通常不知道总体线，只能用四个点拟合样本线。实测值减样本线高得到残差 e。样本线也受这株影响，两种差的参照可能不同。",
          math: [tex`\hat y_i=a+bx_i`, tex`e_4=${y[3]}-${f(fit.fitted[3])}=${f(fit.resid[3])}`],
          result: `末株的真误差为 ${eps} 厘米，残差为 ${f(fit.resid[3])} 厘米。${Math.abs(eps - fit.resid[3]) < 1e-10 ? "两条线在这天碰巧同高。" : "看第 3 天的两个线高就能解释差别。"}`,
          figure: plot("横坐标不变。看末株与总体均高、样本拟合值之间的两段竖直差。", "天数", "株高（厘米）", [
            pop,
            fitLine(fit, 0, 3, "样本线", "purple"),
            trace("四株实测", pairs(x, y), "blue", "dots"),
          ]),
        },
        {
          title: "比较同一天内的散布",
          why: "假定每一天的误差都服从均值为零的正态分布。加上当天的均高只会平移分布。标准差 σ 决定钟形宽窄，平方才是方差。",
          math: [tex`Y\mid x\sim N(\mu(x),\sigma_x^2)`, tex`\sigma_0^2=1,\quad \sigma_3^2=${square(sd(3))}`],
          result: `第 0 天和第 3 天的标准差为 1 和 ${sd(3)} 厘米。${fan ? "后一天的曲线更宽，等方差假定不成立。" : beta === 0 ? "两条曲线重合，均高和散布都相同。" : "两条曲线一样宽，中心随天数平移。"}`,
          figure: plot(
            "横轴改为株高。每条曲线代表同一天大量植株的假设分布，峰顶对应均高。",
            "株高（厘米）",
            "概率密度",
            [0, 3].map((day) =>
              trace(
                `第 ${day} 天`,
                curve(mu(day) - 4 * sd(day), mu(day) + 4 * sd(day), (v) => normalPDF(v, mu(day), sd(day)), 96),
                day ? "purple" : "green",
              ),
            ),
          ),
        },
        {
          title: "哪些条件要另查",
          why: "每个日龄只有一株，不能从一个点估出当天的散布。这里可以对照模型设定。现实中还要核对是否独立取样、日龄记录是否可靠。",
          math: tex`E(\varepsilon\mid x)=0,\quad \operatorname{Var}(\varepsilon\mid x)=\sigma_x^2`,
          result: `四天的设定方差${fan ? "从 1 增到 4 平方厘米，照搬等方差标准误有风险。" : "均为 1 平方厘米，符合等方差设定。"}若连续复测同一株，还要考虑前后相关。`,
          figure: bars(
            "条长取自假设的误差分布，不能从当天唯一的实测点读出。",
            x.map((v) => row(`第 ${v} 天`, square(sd(v)), "purple", f(square(sd(v))))),
          ),
        },
      ];
    },
    check: {
      question: "某日总体均高为 20 厘米，样本拟合均高为 19 厘米。实测 18 厘米的植株，其样本残差是多少？",
      answers: ["−1 厘米", "−2 厘米", "1 厘米"],
      correct: 0,
      feedback: [
        "参照样本线，18 减 19 得 −1，点在拟合线下方。",
        "18 减总体均高 20 得到真误差，参照线换了。",
        "19 减 18 颠倒了相减次序，漏掉了点在下方的信息。",
      ],
    },
  },

  "C10-U04": {
    block: 3,
    title: "把残差画成正方形",
    setup:
      "三株苗的高度为 4、7、7 厘米，先试一条直线。移动截距和斜率，看怎样让三块面积之和最小，再把测量日改成同一天。",
    controls: [
      dial("试选截距", 2, 4, 0.5, 2, "厘米"),
      dial("试选斜率", 1, 2, 0.5, 1, "厘米/天"),
      pick("测量日", ["第 1、2、3 天", "都在第 2 天"]),
    ],
    compare: { label: "分三天的最优线", values: [3, 1.5, 0] },
    frames: ([a, b, same]) => {
      const x = same ? [2, 2, 2] : [1, 2, 3],
        y = [4, 7, 7];
      const fit = regression(x, y);
      const predicted = x.map((v) => a + b * v),
        e = y.map((v, i) => v - predicted[i]),
        q = sum(e.map(square));
      const k = 2 * Math.abs(e[1]),
        fixedA = mean(y) - b * mean(x),
        gap = 3 * square(a - fixedA);
      const dx = x.map((v) => v - mean(x)),
        dy = y.map((v) => v - mean(y));
      const cross = dx.map((v, i) => v * dy[i]),
        sp = sum(cross),
        xx = sum(dx.map(square));
      const minQ = fit?.sse ?? sum(dy.map(square));
      const bestB = fit?.b ?? b,
        bestA = fit?.a ?? fixedA;
      const bestE = fit?.resid ?? dy;
      return [
        {
          title: "先量一段竖直差",
          why: "把测量日 x 代入试选直线得到线高 ŷ。因为要估计株高，只沿同一个 x 上下量，实测减线高就是带方向的残差。",
          math: [tex`\hat y_2=${a}+${b}\times2=${predicted[1]}`, tex`e_2=7-${predicted[1]}=${e[1]}`],
          result: `第二株${side(e[1])}，竖直距离为 ${Math.abs(e[1])} 厘米。${same ? "第二、三株在同一位置重合，都要计入。" : "不要沿着垂直于斜线的方向量。"}`,
          figure: plot(
            "蓝点是实测值，橙段从试选线到第二株。两端重合时长度为零。",
            "日龄（天）",
            "株高（厘米）",
            [
              trace("试选线", [
                [1, a + b],
                [3, a + 3 * b],
              ]),
              trace(
                "第二株",
                [
                  [2, predicted[1]],
                  [2, 7],
                ],
                "orange",
                "both",
              ),
              trace("三株", pairs(x, y), "blue", "dots"),
            ],
          ),
        },
        {
          title: "距离乘自己得到面积",
          why: "用残差的绝对值作正方形边长。每小格边长半厘米，面积是四分之一平方厘米。数橙色格子就能核对残差平方，原来的正负号不影响面积。",
          math: [
            tex`|e_2|=${Math.abs(e[1])},\quad e_2^2=(${e[1]})^2=${square(e[1])}`,
            tex`${k}\times ${k}\times 0.25=${square(e[1])}`,
          ],
          result: k
            ? `每边 ${k} 格，橙色区域共 ${k * k} 格，第二株贡献 ${square(e[1])} 平方厘米。`
            : "第二株恰在线上，边长和面积都是零，没有橙色格子。",
          figure: tiles(
            "只数橙色格，灰格是背景。边长翻倍，格数会变成四倍。",
            6,
            seq(36).map((i) => (Math.floor(i / 6) < k && i % 6 < k ? cell("¼", "orange") : cell("", "gray"))),
          ),
        },
        {
          title: "先平移，消掉平均残差",
          why: "三块面积相加得 Q。固定斜率，平移使每个残差都减去同一个平均残差。新残差的和为零，展开平方后交叉项抵消，原来多出的三份平方就能省下。",
          math: [
            tex`Q=${square(e[0])}+${square(e[1])}+${square(e[2])}=${q}`,
            tex`\bar e=\bar y-a-b\bar x=${fixedA - a}`,
            tex`Q=\sum(e_i-\bar e)^2+3\bar e^2`,
            tex`a_*=\bar y-b\bar x=6-2\times${b}=${fixedA}`,
          ],
          result: `平均残差为 ${fixedA - a} 厘米。把截距调到 ${fixedA}，线经过均值点（2，6），Q 从 ${q} 变为 ${q - gap}，减少 ${gap} 平方厘米。`,
          figure: table(
            "每株先平方再合计。末列只改截距，斜率仍用试选值。",
            ["株", "残差", "原面积", "平移后面积"],
            e.map((v, i) => [i + 1, cell(v, signTone(v)), square(v), cell(square(v - (fixedA - a)))]),
          ),
        },
        {
          title: "看哪几株能决定倾斜",
          why: "线过均值点时，拟合高度离开平均数的量是斜率 b 乘横向离差 u。实际高度离差记作 v。逐行展开残差平方，三项分别来自 v²、uv 和 u²。",
          math: [
            tex`u_i=x_i-2,\quad v_i=y_i-6`,
            tex`Q(b)=\sum(v_i-bu_i)^2`,
            tex`Q(b)=6-2b\cdot${sp}+b^2\cdot${xx}`,
          ],
          result: `各行的 uv 相加得 ${sp}，横向平方和为 ${xx}。${same ? "每个 u 都是零，转动直线不会改变这三株的拟合高度。" : "第二株正好在横向中心，转动直线时它的拟合高度不动。"}`,
          figure: table(
            "用每行最后两列分别求和。前者衡量共同变化，后者量横向散布。",
            ["株", "u", "v", "uv", "u²"],
            x.map((_, i) => [i + 1, dx[i], dy[i], cell(cross[i]), cell(square(dx[i]), "purple")]),
          ),
        },
        {
          title: fit ? "配成平方找最低点" : "横坐标全相同会怎样",
          why: fit
            ? "要把含 b 的两项写成一个平方，先猜最低点在 h。展开后一次项为负 4hb，必须和负 6b 相同，所以 h 为 1.5。再扣掉多补的常数 4.5。"
            : "同一天没有横向差，斜率公式的分母为零。只要截距随斜率调整，使第 2 天的线高等于组平均 6，面积和就一样小。",
          math: fit
            ? [
                tex`Q(b)=6-6b+2b^2`,
                tex`2(b-h)^2=2b^2-4hb+2h^2`,
                tex`Q(b)=1.5+2(b-1.5)^2`,
                tex`b_*=\frac{\sum u_iv_i}{\sum u_i^2}=\frac32`,
              ]
            : [tex`\sum u_i^2=0,\quad Q(b)=6`, tex`a+2b=6`],
          result: fit
            ? `平方项为零时 Q 最小。斜率为每天 ${bestB} 厘米，截距为 ${bestA} 厘米。${b === bestB ? "平移后的试选线已经最优。" : `平移后还可再减少 ${q - gap - minQ} 平方厘米。`}`
            : `曲线水平，最小面积和为 ${minQ} 平方厘米。斜率 ${b} 配截距 ${fixedA} 只是其中一组解。`,
          figure: plot(
            "每个斜率都先配上使直线经过均值点的截距，再画面积和。",
            "试选斜率",
            "面积和（平方厘米）",
            [
              trace(
                "平移后面积",
                curve(0, 3, (t) => sum(dy.map((v, i) => square(v - t * dx[i])))),
              ),
              ...(fit ? [trace("最低点", [[bestB, minQ]], "purple", "dots")] : []),
              trace("当前斜率", [[b, q - gap]], "orange", "dots"),
            ],
          ),
        },
        {
          title: "把最优线放回三株数据",
          why: "重新算出每株线高，再检验两个和。残差和为零说明不必再平移，残差乘横坐标的和为零说明转动也不能再减小面积。",
          math: [tex`\hat y=${bestA}+${bestB}x`, tex`\sum e_i=0,\qquad \sum x_i e_i=0`],
          result: `最优残差依次为 ${bestE.join("、")} 厘米，面积和为 ${minQ}，比原试选线少 ${q - minQ} 平方厘米。${same ? "这里展示的是一条可行线，不能读出唯一的日增量。" : "两个和都为零且测量日不同，解唯一。"}`,
          figure: table(
            "最后两列应分别加到零。表里用最优线重新计算。",
            ["日龄", "实测", "线高", "残差", "x 乘残差"],
            x.map((v, i) => [v, y[i], bestA + bestB * v, cell(bestE[i], "blue"), cell(v * bestE[i], "purple")]),
          ),
        },
      ];
    },
    check: {
      question: "三株苗在同一天测高。某条水平线的残差是 −2、1、1 厘米，且通过组均值。能唯一确定日增量吗？",
      answers: ["能，残差和为零", "不能，缺少不同日龄", "能，面积和等于零"],
      correct: 1,
      feedback: [
        "残差和为零说明高度对齐了均值，绕均值点转动仍可对齐。",
        "三株的横向离差都为零，许多斜率给出相同的最小面积和。",
        "负号在平方后消失，面积和为 4 加 1 加 1，即 6 平方厘米。",
      ],
    },
  },
  "C10-U05": {
    block: 4,
    title: "一条斜线，两种检验",
    setup:
      "五块样地各取一个光照时长，按一条平均线加上成对起伏，造出五个干重读数。调斜率和起伏，看双侧 t 与右尾 F 怎样判断平均线是否水平。",
    controls: [dial("每小时平均改变量", -2, 2, 0.5, -1.5, "克"), dial("上下起伏", 0, 3, 1, 1, "克")],
    compare: { label: "起伏增至 3 克", values: [-1.5, 3] },
    frames: ([s, w]) => {
      const x = [1, 2, 3, 4, 5],
        y = x.map((v, i) => 12 + s * (v - 3) + [w, -w, 0, -w, w][i]);
      const fit = regression(x, y)!,
        { b, xx, xy, yy, fitted, resid, sse, mse, seb, t, p } = fit;
      const sr = square(b) * xx,
        d = fitted[0] - 12,
        products = resid.map((v, i) => v * (fitted[i] - 12));
      const dist = distribution("t", 3),
        cutoff = Math.abs(t ?? 0);
      const F = mse > 0 ? sr / mse : null;
      const pF = F === null ? null : distribution("F", 1, 3).upper(F);
      return [
        {
          title: "从五个点估计斜率",
          why: "先用平均光照 3 小时、平均干重 12 克作原点。每个点的两个离差相乘再加总，除以横向平方和，得到最小二乘斜率 b。",
          math: [tex`b=\frac{SP_{xy}}{SS_x}=\frac{${xy}}{${xx}}=${b}`, tex`H_0:\beta=0,\quad H_1:\beta\ne 0`],
          result: `每多 1 小时，拟合平均干重改变 ${b} 克。要判断总体斜率 β 是否为零，还得量出点在这条线周围的起伏。`,
          figure: plot(
            "灰线只报平均值，绿线还用上了光照时长。斜率为零时两线重合。",
            "光照（小时）",
            "干重（克）",
            [
              trace(
                "只用均值",
                [
                  [1, 12],
                  [5, 12],
                ],
                "gray",
              ),
              fitLine(fit, 1, 5),
              trace("五块地", pairs(x, y), "blue", "dots"),
            ],
          ),
        },
        {
          title: "一个点的高低拆成两段",
          why: "从总平均走到线高，这段叫拟合离差 u。再从线高走到实测值，这段叫残差 e。两段相加得到总离差，但平方时会多出两倍的乘积。",
          math: [
            tex`y_i-\bar y=\underbrace{\hat y_i-\bar y}_{u_i}+\underbrace{y_i-\hat y_i}_{e_i}`,
            tex`(u_i+e_i)^2=u_i^2+2u_ie_i+e_i^2`,
          ],
          result: `第一块从 12 走到 ${fitted[0]} 再到 ${y[0]} 克，两个改变量为 ${d} 和 ${resid[0]} 克。看末列，五个乘积之和为 ${sum(products)}。`,
          figure: table(
            "残差与横向离差的乘积和为零，乘上共同的斜率，末列之和仍为零。",
            ["小时", "总离差", "u", "e", "u × e"],
            x.map((v, i) => [v, y[i] - 12, fitted[i] - 12, resid[i], cell(products[i], signTone(products[i]))]),
          ),
        },
        {
          title: "把五个点的平方合起来",
          why: "含截距的最小二乘线使交叉项加总后消失。每个拟合离差都是斜率乘横向离差，所以它们的平方和等于斜率平方乘横向平方和。",
          math: [tex`SS_r=b^2SS_x=(${b})^2\times10=${sr}`, tex`SS_y=SS_r+SS_e=${sr}+${sse}=${yy}`],
          result: `只报均值的平方和为 ${yy} 平方克。加上斜率减少 ${sr}，剩下 ${sse}。${yy === 0 ? "五个数全相同，没有变异可分。" : "两部分相加正好还原总量。"}`,
          figure:
            yy > 0
              ? {
                  kind: "parts",
                  caption: "上条为总量，下条把同一总量拆成斜率解释的部分和残差。",
                  rows: [
                    { label: "总离差平方和", parts: [row("总量", yy, "gray")] },
                    { label: "拟合后", parts: [row("回归", sr), row("残差", sse, "orange")] },
                  ],
                }
              : table("没有可分的变异时直接列出三个平方和。", ["总量", "回归", "残差"], [[yy, sr, sse]]),
        },
        {
          title: "斜率距零有几个标准误",
          why: "估完截距和斜率剩 3 个自由度。斜率中各误差的权重为横向离差除以 10，权重平方和为十分之一。把残差均方乘这个数再开方就是斜率标准误。",
          math: [
            tex`\sum\left(\frac{x_i-3}{10}\right)^2=\frac{10}{100}`,
            tex`s_e^2=\frac{${sse}}{3},\quad s_b=\sqrt{\frac{s_e^2}{10}}`,
            t === null ? tex`s_b=0` : tex`t=\frac{b-0}{s_b}\approx ${f(t, 4)}`,
          ],
          result:
            t === null
              ? "五个点都在线上，残差方差和斜率标准误为零，通常的 t 比值无法计算。"
              : `斜率标准误约 ${f(seb, 4)} 克/小时。样本斜率离零约 ${f(cutoff, 4)} 个标准误，t ${t === 0 ? "等于零" : t > 0 ? "为正" : "为负"}。`,
          figure: table(
            "先在干重尺度上估波动，再换到每小时改变量的尺度。",
            ["残差自由度", "残差均方", "斜率标准误", "t"],
            [[3, f(mse, 4), cell(f(seb, 4)), t === null ? "无定义" : f(t, 4)]],
          ),
        },
        {
          title: "把两端的面积都算上",
          why: "若直线模型的误差独立、正态、均值为零且同方差，在零斜率假设下查自由度 3 的 t 曲线。两个方向都算，取距零至少和观测值一样远的两端。",
          math: p === null ? tex`SS_e=0` : tex`P=2\Pr(T_3\ge |t|)\approx ${f(p, 6)}`,
          result:
            p === null
              ? "标准误为零，没有可供查表的 t 值，不能把 P 报成零。"
              : `每尾概率约 ${f(p / 2, 7)}，合计约 ${f(p, 6)}。按 0.05 水平，${p <= 0.05 ? "拒绝零斜率假设。" : "还没有足够证据拒绝零斜率假设。"}`,
          figure:
            p === null
              ? table(
                  "完全贴线时先核对数据的精度、来源和重复记录。",
                  ["残差平方和", "标准误", "P"],
                  [[sse, seb, "无法求"]],
                )
              : plot("着色从正负 |t| 向两侧延伸，图只画到 ±8，计算包含更远的尾部。", "t", "概率密度", [
                  trace("左尾", curve(-8, -cutoff, dist.pdf, 96), "orange", "area"),
                  trace("右尾", curve(cutoff, 8, dist.pdf, 96), "orange", "area"),
                  trace("零假设", curve(-8, 8, dist.pdf, 192), "blue"),
                ]),
        },
        {
          title: "用两个均方核对",
          why: "斜率只占一个自由度，回归平方和除以 1 后与残差均方相比得到 F。把上面的 t 平方，分子正好变成回归平方和，方向信息也随之消失。",
          math: [
            tex`F=\frac{SS_r/1}{SS_e/3}`,
            F === null ? tex`SS_e/3=0` : tex`t^2=\frac{b^2SS_x}{s_e^2}=F\approx ${f(F, 4)}`,
          ],
          result:
            F === null || pF === null
              ? "残差均方为零，F 同样没有可用的分母。不能从完全贴线推断检验概率。"
              : `F 约为 ${f(F, 4)}，自由度为 1 和 3，右尾 P 约为 ${f(pF, 6)}。与双侧 t 一致，方向仍看斜率 ${b}。`,
          figure: table(
            "每行平方和除以本行自由度。取第一行均方除以第二行均方。",
            ["来源", "平方和", "自由度", "均方"],
            [
              ["回归", sr, 1, cell(sr)],
              ["残差", sse, 3, cell(f(mse, 4), "orange")],
            ],
          ),
        },
      ];
    },
    check: {
      question:
        "一元带截距回归中，回归平方和为 12，残差平方和为 8，残差自由度为 6，斜率向下。检验零斜率时 t 为多少？",
      answers: ["3", "−9", "−3"],
      correct: 2,
      feedback: [
        "平方根的大小对了，但向下的斜率给出负的 t。",
        "12 除以残差均方得到 9，这是 F 的值，还需开方再取符号。",
        "残差均方为 8 除以 6，F 为 9。双侧检验中 t² 等于 F，斜率向下所以取 −3。",
      ],
    },
  },
  "C10-U06": {
    block: 2,
    title: "同一天，估平均还是估一株",
    setup:
      "五株独立幼苗各在不同日龄测一次，得到 7、7、10、11、15 厘米。改变要估计的日龄和置信水平，把同日平均株高与另一株新苗的区间放在一起读。",
    controls: [dial("估计第几天", 1, 5, 0.5, 3, "天"), pick("区间水平", ["90%", "95%", "99%"], 1)],
    compare: { label: "移到第 5 天", values: [5, 1] },
    frames: ([x0, choice]) => {
      const x = [1, 2, 3, 4, 5],
        y = [7, 7, 10, 11, 15];
      const fit = regression(x, y)!,
        level = [0.9, 0.95, 0.99][choice],
        levelText = `${Math.round(level * 100)}%`;
      const avg = fit.predict(x0, level),
        single = fit.predict(x0, level, true);
      const leverage = square(x0 - fit.xm) / fit.xx,
        h = 1 / 5 + leverage,
        tc = tQuantile((1 + level) / 2, fit.df);
      const se = Math.sqrt(fit.mse);
      return [
        {
          title: "同一个位置先读线高",
          why: "假定均高随日龄成直线，误差独立、正态、均值为零且方差相同。含截距的最小二乘线过均值点，从平均日龄 3 天走到指定日龄，每天加 2 厘米。",
          math: [tex`b=\frac{20}{10}=2`, tex`\hat y_0=10+2(${x0}-3)=${avg.mid}`],
          result: `第 ${x0} 天的线高是 ${avg.mid} 厘米。两种区间都以它为中心，蓝点与直线的竖直差用来估计误差。`,
          figure: plot("橙点是选中日龄的平均株高估计，蓝点是建模时的实测值。", "日龄（天）", "株高（厘米）", [
            fitLine(fit, 1, 5),
            trace("实测", pairs(x, y), "blue", "dots"),
            trace("估计中心", [[x0, avg.mid]], "orange", "dots"),
          ]),
        },
        {
          title: "线高的不确定性从哪里来",
          why: "平均株高估得不准，整条线会上下移动。斜率估得不准，离中心越远偏得越多。以平均日龄为原点后两项误差不相关，方差相加得到倍数 h。",
          math: [
            tex`h=\frac15+\frac{(${x0}-3)^2}{10}=${f(h, 4)}`,
            tex`s_e=\sqrt{\frac{4}{5-2}}\approx ${f(se, 4)}`,
          ],
          result: `五个残差为 1、−1、0、−1、1 厘米，平方和为 4。均值估计的方差取误差方差的 ${f(h, 4)} 倍，${leverage === 0 ? "这里最窄。" : `其中 ${f(leverage, 4)} 来自斜率。`}`,
          figure: {
            kind: "parts",
            caption: "按误差方差的倍数画条带，中心处只有平均数本身的抽样波动。",
            max: 0.6,
            rows: [
              { label: "平均日龄", parts: [row("平均数", 0.2, "blue")] },
              {
                label: `第 ${x0} 天`,
                parts: [row("平均数", 0.2, "blue"), row("斜率", leverage, "purple", f(leverage, 4))],
              },
            ],
          },
        },
        {
          title: "给当天均高留出余量",
          why: "方差倍数 h 开方后乘残差标准差，就是均高的标准误。两端各留一半尾概率，用 3 个残差自由度查 t 分位数，乘标准误得到区间半宽。",
          math: [tex`t_*=t_{${f((1 + level) / 2)},3}\approx ${f(tc, 4)}`, tex`\hat y_0\pm t_*s_e\sqrt h`],
          result: `均高标准误约 ${f(avg.se)} 厘米，半宽约 ${f(avg.high - avg.mid)} 厘米，逐点 ${levelText} 置信区间约为 ${endpoints(avg)} 厘米。`,
          figure: plot(
            "上下两条曲线连接各日龄的逐点限值。竖段只对应选定日龄，不能保证同时覆盖整条真线。",
            "日龄（天）",
            "均高（厘米）",
            [
              trace(
                "下限",
                curve(1, 5, (v) => fit.predict(v, level).low),
                "blue",
              ),
              fitLine(fit, 1, 5),
              trace(
                "上限",
                curve(1, 5, (v) => fit.predict(v, level).high),
                "purple",
              ),
              trace(
                "所选区间",
                [
                  [x0, avg.low],
                  [x0, avg.high],
                ],
                "orange",
                "both",
              ),
            ],
          ),
        },
        {
          title: "另一株还会自己上下波动",
          why: "新苗独立于原来的五株。预测误差除了上一步的均值估计误差，还要加上新苗自身的一份误差方差，所以根号内多 1，中心与 t 倍数保持不变。",
          math: [tex`s_{\rm new}=s_e\sqrt{1+h}`, tex`\hat y_0\pm t_*s_{\rm new}`],
          result: `单株标准误约 ${f(single.se)} 厘米，${levelText} 预测区间约为 ${endpoints(single)} 厘米。每侧比均高区间多留约 ${f(single.high - avg.high)} 厘米。${single.low < 0 ? "负下限说明模型未限制株高必须为正。" : ""}`,
          figure: line(
            "底色覆盖单株预测区间，两个绿点夹出均高的置信区间。",
            Math.floor(single.low) - 1,
            Math.ceil(single.high) + 1,
            [row("均高下限", avg.low), row("均高上限", avg.high)],
            [row("共同中心", avg.mid, "purple")],
            [single.low, single.high],
          ),
        },
      ];
    },
    check: {
      question: "在平均日龄处，样本从 9 株增到 36 株，离回归标准误仍为 3 厘米。平均株高的标准误变成多少？",
      answers: ["0.5 厘米", "1 厘米", "3 厘米"],
      correct: 0,
      feedback: [
        "在中心处没有斜率误差的贡献，3 除以 36 的平方根等于 0.5。",
        "3 除以 9 的平方根为 1，这是原样本的标准误。",
        "3 厘米描述个体围绕均值的散布。多株取平均减少了均值的不确定性。",
      ],
    },
  },
  "C10-U07": {
    block: 0,
    title: "一条线省下多少平方误差",
    setup:
      "四片叶子的受光时间各差一小时，宽度围绕一条直线起伏。改变趋势和起伏，再把厘米换成毫米，看解释比例和误差尺度各自怎样变。",
    controls: [
      dial("每小时平均增宽", -2, 2, 1, 2, "厘米"),
      dial("上下偏离", 0, 2, 1, 1, "厘米"),
      pick("叶宽单位", ["厘米", "毫米"]),
    ],
    compare: { label: "四片叶子等宽", values: [0, 0, 0] },
    frames: ([m, w, millimetres]) => {
      const factor = millimetres ? 10 : 1,
        unit = millimetres ? "毫米" : "厘米";
      const x = [1, 2, 3, 4],
        y = x.map((v, i) => factor * (7 + m * (v - 2.5) + w * [1, -1, -1, 1][i]));
      const fit = regression(x, y)!,
        { yy, sse, r2, ym, mse } = fit;
      const sr = yy - sse,
        se = Math.sqrt(mse);
      return [
        {
          title: "只报均值会差多少",
          why: "先不管每片叶子的受光时间，都报同一个平均宽度。把实测值减去平均数再平方，合计得到总离均差平方和，作为比较起点。",
          math: [tex`\bar y=\frac{\sum y_i}{4}=${ym}`, tex`SS_y=\sum(y_i-\bar y)^2=${yy}`],
          result: `给所有叶片都报 ${ym} ${unit}，总共留下 ${yy} 平方${unit}的误差。${yy === 0 ? "仅用均值就能完全贴合。" : "接下来让受光时间也参与估计。"}`,
          figure: table(
            "最后一列合计，就是水平线的平方误差。",
            ["小时", "叶宽", "离均差", "离差平方"],
            x.map((v, i) => [v, y[i], cell(y[i] - ym, signTone(y[i] - ym)), square(y[i] - ym)]),
          ),
        },
        {
          title: "改用直线逐片预测",
          why: "含截距的最小二乘线可以选择水平，也可以倾斜。它按每片的受光时间报线高，所有竖直残差的平方和不会超过只报均值时的平方和。",
          math: [tex`\hat y_i=${ym}+(${fit.b})(x_i-2.5)`, tex`SS_e=\sum(y_i-\hat y_i)^2=${sse}`],
          result: `拟合后还剩 ${sse} 平方${unit}，减少 ${sr} 平方${unit}。${m === 0 ? "两条线重合，受光时长没有带来直线改进。" : m < 0 ? "线向右下方走。" : "线向右上方走。"}`,
          figure: plot("按同一纵轴比较灰色均值线和绿色最小二乘线。", "受光（小时）", `叶宽（${unit}）`, [
            trace(
              "均值",
              [
                [1, ym],
                [4, ym],
              ],
              "gray",
            ),
            fitLine(fit, 1, 4),
            trace("叶片", pairs(x, y), "blue", "dots"),
          ]),
        },
        {
          title: "减少量占原来多少",
          why: "总量为正时，用减少量除以总量得到决定系数 R²。两者都按平方单位计，换单位时同倍放大，比例不变。平方也抹掉了斜率的正负。",
          math:
            r2 === null
              ? tex`SS_y=SS_e=0`
              : [tex`R^2=1-\frac{SS_e}{SS_y}`, tex`R^2=\frac{${sr}}{${yy}}\approx ${f(r2, 4)}`],
          result:
            r2 === null
              ? "四个宽度完全相同，总变异为零。不能把零除以零解释成 0% 或 100%，R² 未定义。"
              : `样本变异约有 ${f(100 * r2, 2)}% 由直线解释，约 ${f(100 * (1 - r2), 2)}% 留在残差里。比例没有说明因果。`,
          figure:
            r2 === null
              ? table(
                  "分子和分母同时为零时，保留原量，停止算比例。",
                  ["总量", "减少量", "R²"],
                  [[yy, sr, "未定义"]],
                )
              : {
                  kind: "parts",
                  caption: "绿色为相对平均线减少的面积，橙色为剩下的面积。整条对应总平方和。",
                  max: yy,
                  rows: [{ label: "样本变异", parts: [row("减少", sr), row("残差", sse, "orange")] }],
                },
        },
        {
          title: "换回实际长度单位",
          why: "估了截距和斜率，四个点剩两个残差自由度。用剩余平方和除以 2 再开方，得到离回归标准误，表示线周围的波动尺度，单点仍可能偏得更远。",
          math: tex`s_e=\sqrt{\frac{${sse}}{4-2}}\approx ${f(se, 4)}`,
          result: `离回归标准误约为 ${f(se, 4)} ${unit}。厘米换成毫米，平方和乘 100，开平方后尺度只乘 10。`,
          figure: table(
            "同样的四片叶子换用两套单位。最后一列与叶宽同单位。",
            ["单位", "总平方和", "残差平方和", "标准误"],
            [1, 10].map((c) => [
              cell(c === 1 ? "厘米" : "毫米", c === factor ? "green" : "gray"),
              f(yy * square(c / factor)),
              f(sse * square(c / factor)),
              f((se * c) / factor, 4),
            ]),
            { index: 2 },
          ),
        },
      ];
    },
    check: {
      question:
        "同一组有高低变化的株高数据，带截距直线把平方误差从 50 降到 10 平方厘米。若把株高改记成毫米，R² 是多少？",
      answers: ["0.2", "0.8", "8"],
      correct: 1,
      feedback: [
        "10 除以 50 是剩余比例，还要用 1 减去它。",
        "减少了 40，除以 50 得 0.8。换单位后分子分母同乘 100。",
        "把长度放大十倍会改变标准误，决定系数没有长度单位。",
      ],
    },
  },
  "C10-U08": {
    block: 1,
    title: "从七块试验田读出每平方米干重",
    setup:
      "用例 10.1 的七对牧草模拟记录，先选一块地检查残差。再指定氮含量，估计同类地块的平均干重和新地块的干重范围。",
    controls: [dial("核对第几块地", 1, 7, 1, 5), dial("待估氮含量", 0.5, 8, 0.1, 3.5, "克/千克")],
    compare: { label: "看最高氮水平", values: [7, 8] },
    frames: ([which, x0]) => {
      const { x, y } = grass,
        fit = regression(x, y)!,
        i = which - 1;
      const dx = x[i] - fit.xm,
        dy = y[i] - fit.ym;
      const obs = trace("七块地", pairs(x, y), "blue", "dots");
      const avg = fit.predict(x0),
        single = fit.predict(x0, 0.95, true);
      const h = 1 / 7 + square(x0 - fit.xm) / fit.xx;
      const horizontal = "氮（克/千克）",
        vertical = "干重（百克/平方米）";
      return [
        {
          title: "把一行记录放回散点图",
          why: "氮含量作横坐标，干重作纵坐标。每个纵轴单位代表每平方米 100 克，换回克时只乘纵坐标。两项必须取自同一块地。",
          math: [tex`(x_{${which}},y_{${which}})=(${x[i]},${y[i]})`, tex`100\times${y[i]}=${f(100 * y[i])}`],
          result: `第 ${which} 块地氮含量为 ${x[i]} 克/千克，干重为每平方米 ${f(100 * y[i])} 克。横向间隔随实测值变化。`,
          figure: plot("橙点标出选中地块，横轴从 0.5 到 8 有记录。", horizontal, vertical, [
            obs,
            trace("选中地块", [[x[i], y[i]]], "orange", "dots"),
          ]),
        },
        {
          title: "把七块地合成一条线",
          why: "每块地的氮和干重各减去列平均，得到 u 和 v。把所有 uv 加起来除以所有 u² 的和得到斜率，再让线经过两个平均数组成的点求截距。",
          math: [
            tex`b=\frac{54.55}{40.70}\approx ${f(fit.b, 6)}`,
            tex`a=\frac{47.4}{7}-3.5b\approx ${f(fit.a, 6)}`,
          ],
          result: `第 ${which} 块给乘积和贡献约 ${f(dx * dy, 4)}。在观测范围内，氮每多 1 克/千克，拟合平均干重约多 ${f(100 * fit.b, 2)} 克/平方米。`,
          figure: table(
            "逐列求和时用未舍入的离差。着色行对应所选地块。",
            ["地块", "u", "v", "uv", "u²"],
            x.map((v, j) => {
              const u = v - fit.xm,
                w = y[j] - fit.ym;
              return [i === j ? cell(j + 1, "orange") : j + 1, f(u), f(w), f(u * w, 4), f(u * u)];
            }),
            { index: 0 },
          ),
        },
        {
          title: "核对选中地块的残差",
          why: "把这块地的氮含量代回直线，读出同一横坐标的线高。实测和拟合先用相同单位相减，再把结果乘 100 还原成每平方米的克数。",
          math: [
            tex`\hat y_{${which}}=a+b\times${x[i]}\approx${f(fit.fitted[i], 5)}`,
            tex`100e_{${which}}=100(y_{${which}}-\hat y_{${which}})`,
          ],
          result: `拟合平均干重约为 ${f(100 * fit.fitted[i], 2)} 克/平方米，残差约为 ${f(100 * fit.resid[i], 2)} 克/平方米。第 ${which} 块地的点${side(fit.resid[i])}。`,
          figure: plot("竖段量的是纵轴原单位下的残差大小。方向取从线到点。", horizontal, vertical, [
            fitLine(fit, 0.5, 8),
            obs,
            trace(
              "选中地块的差",
              [
                [x[i], fit.fitted[i]],
                [x[i], y[i]],
              ],
              "orange",
              "both",
            ),
          ]),
        },
        {
          title: "沿指定氮含量读区间",
          why: "若误差独立、正态、均值为零且同方差，七块地拟合直线后有 5 个残差自由度。氮水平离平均值越远，均值估计越不稳。独立新地块还要多算一份误差方差。",
          math: [
            tex`s_e=\sqrt{SS_e/5}\approx ${f(Math.sqrt(fit.mse), 4)}`,
            tex`h=\frac17+\frac{(${f(x0, 1)}-3.5)^2}{40.7}\approx${f(h, 4)}`,
            tex`\hat y_0\pm t_{0.975,5}s_e\sqrt h`,
            tex`\hat y_0\pm t_{0.975,5}s_e\sqrt{1+h}`,
          ],
          result: `氮为 ${f(x0, 1)} 克/千克时，拟合均值约 ${f(100 * avg.mid, 2)} 克/平方米。按图上单位，均值区间约 ${endpoints(avg)}，单块预测区间约 ${endpoints(single)}。${single.low < 0 ? "负下限提示直线正态模型有局限。" : ""}`,
          figure: plot(
            "逐点 95% 区间用自由度 5 的 t 临界值约 2.5706。长段预测新地块，短段估均值，纵轴每格单位为百克/平方米。",
            horizontal,
            vertical,
            [
              fitLine(fit, 0.5, 8),
              obs,
              trace(
                "新地块",
                [
                  [x0, single.low],
                  [x0, single.high],
                ],
                "purple",
                "both",
              ),
              trace(
                "平均干重",
                [
                  [x0, avg.low],
                  [x0, avg.high],
                ],
                "orange",
                "both",
              ),
            ],
          ),
        },
      ];
    },
    check: {
      question: "一张果园图把产量记成每亩 50 千克。某园实测纵坐标 8，线高 8.6，残差换算为每亩多少千克？",
      answers: ["−0.6 千克", "30 千克", "−30 千克"],
      correct: 2,
      feedback: [
        "−0.6 仍按图中单位计，要再乘每单位代表的 50 千克。",
        "实测在拟合线下方，从线到点的方向向下，残差应为负。",
        "实测减线高为 −0.6 个纵轴单位，乘 50 得 −30 千克。",
      ],
    },
  },
  "C10-U09": {
    block: 2,
    title: "最高的点能左右斜率吗",
    setup:
      "对照 Anscombe 四组数据，选一组，暂时取下其中纵坐标最高的点。比较散点、残差和斜率，再判断指定位置有没有数据支持。",
    controls: [
      pick("观察组别", ["第一组", "第二组", "第三组", "第四组"], 2),
      pick("最高点", ["保留", "暂时取下"]),
      dial("想预测的 x", 4, 20, 1, 12),
    ],
    compare: { label: "取下第四组最高点", values: [3, 1, 12] },
    frames: ([g, omit, x0]) => {
      const data = quartets[g],
        i = data.y.indexOf(Math.max(...data.y)),
        xi = data.x[i],
        yi = data.y[i];
      const all = quartets.map((q) => regression(q.x, q.y)!),
        full = all[g];
      const subX = data.x.filter((_, j) => j !== i),
        subY = data.y.filter((_, j) => j !== i);
      const removed = regression(subX, subY);
      const x = omit ? subX : data.x,
        y = omit ? subY : data.y,
        fit = omit ? removed : full;
      const lo = Math.min(...x),
        hi = Math.max(...x),
        span = lo <= x0 && x0 <= hi;
      const resid = fit?.resid ?? y.map((v) => v - mean(y));
      const names = ["第一组", "第二组", "第三组", "第四组"];
      const findings = [
        "点在零线上下都有，未见第二组那样连贯的弯曲。",
        "两端多为负，中间多为正，直线系统地估高两端。",
        omit ? "余下十点的残差都很小，核对纵轴刻度再作比较。" : "最高点明显偏在线上方，留意它对斜率的影响。",
        omit ? "只剩同一个横坐标，竖向差只能围绕组平均看。" : "最右点的残差为零，却是唯一远离 x 等于 8 的点。",
      ];
      return [
        {
          title: "先读完整四组的系数表",
          why: "每组用自己的 11 对读数求一次带截距拟合。四组的横向平方和恰好都是 110，斜率都由本组乘积和除以 110 得到。",
          math: tex`b_{${g + 1}}=\frac{${f(full.xy, 2)}}{110}\approx${f(full.b, 6)}`,
          result: `${names[g]}原斜率约为 ${f(full.b, 6)}，决定系数约为 ${f(full.r2!, 4)}。四行数字接近，单凭表格看不出点的排列。`,
          figure: table(
            "本步保留所有点。着色行对应接下来要检查的一组。",
            ["组", "截距", "斜率", "R²"],
            all.map((m, j) => [j === g ? cell(names[j]) : names[j], f(m.a, 4), f(m.b, 5), f(m.r2!, 4)]),
            { index: 0 },
          ),
        },
        {
          title: "找出最高点的横向位置",
          why: "竖直离线很远的点可能改变斜率。横向孤立的点即使贴线也能决定斜率，叫高杠杆点。先用完整样本量出它到横向中心的距离和原残差。",
          math: [tex`x_i-\bar x=${xi}-9=${xi - 9}`, tex`e_i=y_i-\hat y_i\approx${f(full.resid[i], 4)}`],
          result: `最高点（${xi}，${yi}）的原残差约为 ${f(full.resid[i], 4)}。${omit ? "已暂时取下，只标出它原来的位置。" : "目前参与拟合。"}${fit ? "绿线按当前点重算。" : "余下的点排成一列，没有唯一的拟合线。"}`,
          figure: plot("蓝点为其余十点。橙色表示最高点参与拟合，灰色只标原位置。", "x", "y", [
            ...(fit ? [fitLine(fit, lo, hi)] : []),
            trace("其余十点", pairs(subX, subY), "blue", "dots"),
            trace(omit ? "暂时取下" : "保留", [[xi, yi]], omit ? "gray" : "orange", "dots"),
          ]),
        },
        {
          title: "沿横轴找残差的规律",
          why: "按同一个 x 用实测减当前线高，把原来的斜线拉平为零线。连续多点在同一侧，提示直线在这一段反复估高或估低。",
          math: fit ? tex`e_i=y_i-(a+bx_i)` : tex`e_i=y_i-\bar y,\quad \bar y=${f(mean(y), 3)}`,
          result: `${names[g]}现在有 ${x.length} 个点。${findings[g]}`,
          figure: plot("上方为正残差，下方为负残差。切换组别时注意纵轴数值。", "x", "残差", [
            trace(
              "零线",
              [
                [lo - 1, 0],
                [hi + 1, 0],
              ],
              "gray",
            ),
            trace("当前残差", pairs(x, resid), "blue", "dots"),
          ]),
        },
        {
          title: "对照有它和没它的斜率",
          why: "取下一个点后必须重算两列均值、乘积和与横向平方和。若剩下的 x 全部相同，任何通过那一列均值的线都同样好，不能把斜率填成零。",
          math: removed
            ? tex`b_{-i}=\frac{SP_{-i}}{SS_{x,-i}}\approx${f(removed.b, 5)}`
            : tex`SS_{x,-i}=0,\qquad a+8b=${f(mean(subY))}`,
          result: removed
            ? `取下后斜率改变约 ${f(removed.b - full.b, 5)}。先核实记录，再解释差异，不能仅凭影响大小删点。`
            : "取下后只能确定 x 为 8 时的拟合高度是 7.001。原残差等于零，仍然可能有决定性影响。",
          figure: table(
            "下标 −i 表示暂时取下最高点。着色行是当前选择。",
            ["状态", "点数", "横向平方和", "斜率"],
            [
              [cell("保留", omit ? "gray" : "green"), 11, f(full.xx), f(full.b, 5)],
              [
                cell("取下", omit ? "green" : "gray"),
                10,
                removed ? f(removed.xx) : 0,
                removed ? f(removed.b, 5) : "无法确定",
              ],
            ],
            { index: 1 },
          ),
        },
        {
          title: "最后检查是否越界",
          why: "把想预测的位置与实际横坐标的最小、最大值比较。超出范围叫外推，即使在范围内，中间没有观测也应谨慎。",
          math: fit
            ? tex`\hat y(${x0})=a+b\times${x0}\approx${f(fit.a + fit.b * x0, 4)}`
            : tex`\hat y(8)=${f(mean(y))}`,
          result: fit
            ? `x 为 ${x0} 时，代入得约 ${f(fit.a + fit.b * x0, 4)}。${!span ? "已经外推，需另查范围外的关系。" : g === 3 && x0 !== 8 && x0 !== 19 ? "位置虽在两端之间，中间却没有实测点。" : "在样本范围内，仍要看直线形状是否合适。"}`
            : x0 === 8
              ? "这里只能估计 x 为 8 处的均值 7.001。"
              : "只观察了 x 等于 8 的位置，无法唯一预测其他位置。",
          figure: line(
            "每个点代表一个横坐标，重叠值保留。底色是现有跨度，标线是待估位置。",
            3,
            21,
            x.map((v, j) => row(`记录 ${j + 1}`, v, "blue")),
            [row("待估", x0, "orange")],
            lo < hi ? [lo, hi] : undefined,
          ),
        },
      ];
    },
    check: {
      question:
        "样地海拔大多在 300 米附近，只有一块在 1800 米，且它的树高恰好落在回归线上。应怎样检查它的影响？",
      answers: ["对照保留和暂时取下时的斜率", "残差为零就跳过检查", "直接剔除这块地"],
      correct: 0,
      feedback: [
        "横向孤立的点可能固定直线方向，两次拟合能显示这种影响。",
        "零残差只说竖直差为零，无法说明这块地对斜率的作用。",
        "应先核对记录和取样范围，海拔高本身不足以说明记录有误。",
      ],
    },
  },
  "C10-U10": {
    block: 1,
    title: "增量变小时试一条饱和曲线",
    setup:
      "每次多给一小时光照，模拟记录中的增重幅度逐渐变小。调节假设的上限和达到一半上限的时长，最后用未参与拟合的第六个记录检验预测。",
    controls: [dial("增重上限 A", 8, 16, 2, 10, "克"), dial("达到一半的时长 K", 1, 4, 1, 1, "小时")],
    compare: { label: "上限 12 克，半量 2 小时", values: [12, 2] },
    frames: ([A, K]) => {
      const x = [0, 1, 2, 3, 4],
        y = [0, 4, 6, 7.2, 8],
        fit = regression(x, y)!;
      const model = (v: number) => (A * v) / (K + v);
      const e = y.map((v, i) => v - model(x[i])),
        q = sum(e.map(square));
      const held = 9,
        linear = fit.a + 6 * fit.b,
        curved = model(6);
      return [
        {
          title: "先按一小时一段看",
          why: "直线每走同样的横向距离，纵向改变量都等于斜率乘步长。把相邻读数相减，可以先看这种固定增量是否合适。",
          math: [tex`\Delta y_i=y_{i+1}-y_i`, tex`\hat y(x+1)-\hat y(x)=b=${f(fit.b)}`],
          result: `实测增量从 4 降到 0.8 克，拟合直线每段都增 ${f(fit.b)} 克。当前曲线最后一段增约 ${f(model(4) - model(3))} 克。`,
          figure: table(
            "每行相隔一小时，比较同一段的三种增量。",
            ["小时段", "实测", "直线", "试选曲线"],
            seq(4).map((i) => [
              `${i} 到 ${i + 1}`,
              f(y[i + 1] - y[i]),
              f(fit.b),
              cell(f(model(i + 1) - model(i))),
            ]),
          ),
        },
        {
          title: "用半量位置固定弯曲程度",
          why: "先让时长 x 除以它与 K 的和，再乘上限 A。当 x 等于 K，比例就是一半。待估的 K 在分母中，不能直接套直线斜率公式。",
          math: [tex`m(x)=\frac{${A}x}{${K}+x}`, tex`m(${K})=\frac{${A}}2=${A / 2}`],
          result: `曲线在 ${K} 小时达到 ${A / 2} 克。横轴继续增大，模型趋近 ${A} 克，五个点本身还不能证明真有这个上限。`,
          figure: plot(
            "灰线为假设的上限，紫点给出半量位置。绿色曲线由当前参数决定。",
            "光照（小时）",
            "增重（克）",
            [
              trace(
                "上限",
                [
                  [0, A],
                  [4, A],
                ],
                "gray",
              ),
              trace("曲线", curve(0, 4, model)),
              trace("五次测量", pairs(x, y), "blue", "dots"),
              trace("一半上限", [[K, A / 2]], "purple", "dots"),
            ],
          ),
        },
        {
          title: "比较两种模型的残差",
          why: "每次都用实测减同一时长下的模型值。直线若在两端估高、中间估低，残差会先负后正再负。把每个差平方相加，另可比较总偏离。",
          math: [
            tex`Q=\sum_{i=1}^{5}[y_i-m(x_i)]^2`,
            tex`Q_{\rm line}\approx${f(fit.sse, 4)},\quad Q_{\rm curve}\approx${f(q, 4)}`,
          ],
          result: `直线两端的残差为 ${f(fit.resid[0])} 和 ${f(fit.resid[4])} 克。${q < 1e-12 ? "试选曲线恰好通过全部五点。" : q < fit.sse ? "这组参数的面积和更小。" : q > fit.sse ? "这组参数的面积和较大，弯曲不保证贴合。" : "两者面积和相同。"}`,
          figure: plot(
            "零线上方是模型估低的点。只在五个实际测量位置比较两种残差。",
            "光照（小时）",
            "残差（克）",
            [
              trace(
                "零线",
                [
                  [0, 0],
                  [4, 0],
                ],
                "gray",
              ),
              trace("直线残差", pairs(x, fit.resid), "orange", "both"),
              trace("曲线残差", pairs(x, e), "green", "both"),
            ],
          ),
        },
        {
          title: "再看一条没用过的记录",
          why: "只用前五次选参数，拿留出的 6 小时数据核对预测。这里已超出 0 到 4 小时的范围，属于外推。若用新点反复调参，还得另留验证数据。",
          math: [
            tex`m(6)=\frac{${A}\times 6}{${K}+6}\approx${f(curved)}`,
            tex`|y_6-m(6)|\approx${f(Math.abs(held - curved))}`,
          ],
          result: `留出的实测增重是 ${held} 克。直线预测 ${f(linear)} 克，曲线预测约 ${f(curved)} 克。${Math.abs(curved - held) < Math.abs(linear - held) ? "本次曲线较近。" : Math.abs(curved - held) > Math.abs(linear - held) ? "本次直线较近。" : "本次两者一样近。"}一次比较还不够定论。`,
          figure: bars("条长是 6 小时处预测偏差的绝对值，单位为克。越短越接近实测。", [
            row("直线", Math.abs(held - linear), "orange", f(Math.abs(held - linear))),
            row("曲线", Math.abs(held - curved), "green", f(Math.abs(held - curved))),
          ]),
        },
      ];
    },
    check: {
      question: "用已知的温度 x 和温度平方预测均重，三个待估系数分别乘 1、x、x² 再相加。按参数怎样分类？",
      answers: ["只要有弯曲就属参数非线性", "属于参数线性模型"],
      correct: 1,
      feedback: [
        "弯曲说明对温度的变化率不恒定，不能据此判断系数怎样进入模型。",
        "温度和温度平方都已知，待估系数只作一次乘法并相加。",
      ],
    },
  },
  "C10-U11": {
    block: 2,
    title: "品种编号能代替组别吗",
    setup:
      "甲、乙、丙三个品种各量两株，甲的平均高度固定为 4 厘米。调乙、丙的均高和组内差距，比较按品种估计与强行按编号拟合直线的结果。",
    controls: [
      dial("乙组均高", 2, 10, 1, 9, "厘米"),
      dial("丙组均高", 2, 10, 1, 4, "厘米"),
      dial("每株离组均值", 0, 2, 1, 1, "厘米"),
    ],
    compare: { label: "三组均高等步长上升", values: [6, 8, 1] },
    frames: ([B, C, w]) => {
      const mu = [4, B, C],
        names = ["甲", "乙", "丙"],
        groups = mu.map((v) => [v - w, v + w]);
      const anova = oneWay(groups),
        x = [1, 1, 2, 2, 3, 3],
        y = groups.flat(),
        fit = regression(x, y)!;
      const sr = square(fit.b) * fit.xx,
        extra = fit.sse - anova.ssE;
      const F = fit.sse > 1e-12 ? sr / fit.mse : null,
        equal = B - 4 === C - B;
      const showF = (v: number | null) => (v === null ? "无定义" : f(v, 4));
      return [
        {
          title: "每组先找自己的中心",
          why: "若每组只报一个高度，组内平方误差最小的报法是取本组平均数。三组各有两株，所以把三个组均值再平均也能得到六株的总平均。",
          math: [tex`\bar y_i=\frac{y_{i1}+y_{i2}}2`, tex`\bar y=\frac{4+${B}+${C}}3\approx${f(anova.grand)}`],
          result: `三组均高依次为 4、${B}、${C} 厘米。各株离本组均值 ${w} 厘米，六个残差平方总共 ${anova.ssE} 平方厘米。`,
          figure: table(
            "按品种分别读取，两株在组平均两侧等距。",
            ["品种", "第一株", "第二株", "组均高", "组内平方和"],
            groups.map((v, i) => [names[i], ...v, cell(mean(v)), 2 * square(w)]),
          ),
        },
        {
          title: "把品种名称变成两个开关",
          why: "以甲为参照。乙列仅遇到乙才填 1，丙列同理。两列都关时只剩甲组均值，打开一列就增加该组相对甲的高度差。",
          math: [tex`\hat y=a+b_B D_B+b_C D_C`, tex`a=4,\quad b_B=${B - 4},\quad b_C=${C - 4}`],
          result: `平均高度用乙减甲得 ${B - 4} 厘米，丙减甲得 ${C - 4} 厘米。逐行代入即可还原三个组均值，残差平方和仍为 ${anova.ssE}。`,
          figure: table(
            "0 表示不用这一项，1 表示加上对应的差。截距对三行都生效。",
            ["品种", "乙列", "丙列", "拟合均高"],
            mu.map((v, i) => [
              names[i],
              cell(+(i === 1), i === 1 ? "blue" : "gray"),
              cell(+(i === 2), i === 2 ? "purple" : "gray"),
              v,
            ]),
          ),
        },
        {
          title: "只用编号，哪里会偏",
          why: "把甲乙丙写成 1、2、3 后，直线要求每走一步的平均改变量相等。编号的中心是 2，乙组在乘积和中贡献零。两端组等大，斜率只由丙与甲的差决定。",
          math: [tex`b=\frac{2(${C}-4)}{2+2}=${fit.b}`, tex`\hat y(2)=\bar y\approx${f(fit.ym)}`],
          result: `实际两段的高度变化为 ${B - 4} 和 ${C - B} 厘米。${equal ? "恰好相等，两种拟合在三组给出相同高度。" : `乙的组均值比编号线${B > fit.ym ? "高" : "低"}约 ${f(Math.abs(B - fit.ym))} 厘米，直线遗漏了组间差异。`}`,
          figure: plot(
            "三个点对应甲、乙、丙。只有把编号当成等距刻度时，才要求它们排成直线。",
            "品种编号",
            "平均株高（厘米）",
            [fitLine(fit, 1, 3, "编号线", "orange"), trace("组均值", pairs([1, 2, 3], mu), "blue", "dots")],
          ),
        },
        {
          title: "同一个总量，两种分法",
          why: "两个模型都用六株相对总平均的平方和作基准。每个品种有两株，所以各组均值到总平均的差平方要算两次。编号线只解释直线趋势。",
          math: [tex`SS_t=2\sum_{i=1}^3(\bar y_i-\bar y)^2`, tex`SS_r=b^2SS_x=4b^2=${sr}`],
          result: `总平方和约 ${f(anova.ssT)}。按品种剩 ${anova.ssE}，按编号剩约 ${f(fit.sse)} 平方厘米。${equal ? "本次相等来自组均值恰好共线。" : `编号线多留下约 ${f(extra)} 平方厘米。`}`,
          figure:
            anova.ssT > 0
              ? {
                  kind: "parts",
                  caption: "每条都从同一个总平方和分出解释部分和残差部分。",
                  max: anova.ssT,
                  rows: [
                    {
                      label: "按品种",
                      parts: [row("组间", anova.ssA, "blue", f(anova.ssA)), row("组内", anova.ssE, "gray")],
                    },
                    {
                      label: "按编号",
                      parts: [row("回归", sr, "orange"), row("残差", fit.sse, "gray", f(fit.sse))],
                    },
                  ],
                }
              : table(
                  "六个读数都相同，两种拟合都没有可分的变异。",
                  ["模型", "解释", "残差"],
                  [
                    ["品种", 0, 0],
                    ["编号", 0, 0],
                  ],
                ),
        },
        {
          title: "各自的 F 在问什么",
          why: "在各自模型成立且误差独立、正态、均值为零、方差相同的前提下，用解释均方除以残差均方。分类多估两个组差，编号只多估一个斜率，所以分配给两部分的自由度不同。",
          math: [tex`F_G=\frac{SS_t/2}{SS_{e,G}/3}`, tex`F_L=\frac{SS_r/1}{SS_{e,L}/4}`],
          result: `分组 F ${anova.f === null ? "无定义" : `约为 ${showF(anova.f)}`}，编号 F ${F === null ? "无定义" : `约为 ${showF(F)}`}。${w === 0 ? "组内波动为零，不能照常作组间 F 检验。" : C === 4 && B !== 4 ? "编号斜率为零，仍漏掉了乙组与另两组的差别。" : "无序品种宜检验三组均值是否全相等，编号斜率只问等距趋势。"}`,
          figure: table(
            "自由度先列分子再列分母。指示变量回归与单因素方差分析同用第一行。",
            ["模型", "自由度", "解释均方", "残差均方", "F"],
            [
              ["品种", "2，3", f(anova.msA), f(anova.msE), cell(showF(anova.f), "blue")],
              ["编号", "1，4", f(sr), f(fit.mse), cell(showF(F), "orange")],
            ],
          ),
        },
      ];
    },
    check: {
      question:
        "三个无序品种各有相同株数，平均产量依次为 8、3、8 克。用编号 1、2、3 得斜率零，能否说三组样本均值相等？",
      answers: ["能，斜率为零就够了", "能，三个编号等距", "不能，编号线漏掉中间的低谷"],
      correct: 2,
      feedback: [
        "零斜率只代表整体线性趋势为零，不能比较任意一对均值。",
        "编号等距是人为设定，品种之间没有必须相等的产量差。",
        "两端样本均值相同使方向抵消，中间组仍少了 5 克。可用两列指示变量表示。",
      ],
    },
  },
} satisfies Guides;
