import { grass } from "../data.ts";
import {
  choose,
  distribution,
  fisherInterval,
  invZ,
  kendall,
  mean,
  normalPDF,
  ranks,
  regression,
  seq,
  square,
  sum,
} from "../stats.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import type { Figure, Guides, Tone, Trace } from "./types.ts";

type Pair = [number, number];
const f = (v: number, digits = 4) => String(Number(v.toFixed(digits)));
const dots = (x: number[], y: number[]): Pair[] => x.map((v, i) => [v, y[i]]);
const trace = (label: string, points: Pair[], tone: Tone = "blue", mode: Trace["mode"] = "line"): Trace => ({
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
const signTone = (v: number): Tone => (v > 0 ? "green" : v < 0 ? "orange" : "gray");
const direction = (v: number) => (v > 0 ? "同向" : v < 0 ? "反向" : "相抵");
const central = (x: number[], y: number[]) => {
  const xm = mean(x),
    ym = mean(y);
  const u = x.map((v) => v - xm),
    v = y.map((t) => t - ym);
  const uv = u.map((t, i) => t * v[i]);
  const xx = sum(u.map(square)),
    yy = sum(v.map(square)),
    xy = sum(uv);
  const r = regression(x, y)?.r ?? null;
  return { xm, ym, u, v, uv, xx, yy, xy, r };
};

// Permute row labels, not distinct numeric values. Equal values keep their multiplicity.
function exactTail(values: number[], score: (v: number[]) => number) {
  const permuted = values.slice(),
    observed = Math.abs(score(values));
  let total = 0,
    extreme = 0;
  function visit(i: number) {
    if (i === permuted.length) {
      total++;
      if (Math.abs(score(permuted)) >= observed) extreme++;
      return;
    }
    for (let j = i; j < permuted.length; j++) {
      const before = permuted[i];
      permuted[i] = permuted[j];
      permuted[j] = before;
      visit(i + 1);
      permuted[j] = permuted[i];
      permuted[i] = before;
    }
  }
  visit(0);
  return { extreme, total, p: extreme / total };
}
const rankSlot = (values: number[], index: number) => {
  const first = 1 + values.filter((v) => v < values[index]).length;
  const last = first + values.filter((v) => v === values[index]).length - 1;
  return { first, last, mid: (first + last) / 2 };
};
const sevenPairs: Pair[] = seq(7).flatMap((i) => seq(6 - i).map((j): Pair => [i, i + 1 + j]));

export default {
  "C11-U01": {
    block: 2,
    title: "两条钟形曲线，怎样配成一对",
    setup:
      "把叶长和叶宽都换成距各自均值几个标准差，假设两者服从二元正态分布。改变总体相关和偏离程度，看同样长的叶片配偏宽还是偏窄更常见。",
    controls: [dial("总体相关 ρ", -0.9, 0.9, 0.1, 0.6), dial("偏离大小", 0.5, 1, 0.5, 1, "个标准差")],
    compare: { label: "改成负相关", values: [-0.6, 1] },
    frames: ([raw, d]) => {
      const rho = Number(f(raw, 1)),
        det = 1 - square(rho);
      const Q = (v: number) => square(d) + square(v) - 2 * rho * d * v;
      const C = 1 / (2 * Math.PI * Math.sqrt(det));
      const density = (v: number) => C * Math.exp(-Q(v) / (2 * det));
      const same = density(d),
        opposite = density(-d),
        sdensity = normalPDF(d, 0, 1);
      // Each half of the contour is ordered from left to right.
      const arc = (sign: number): Pair[] =>
        seq(101).map((i) => {
          const a = Math.PI * (1 - i / 100),
            u = 2 * Math.cos(a);
          return [u, rho * u + sign * Math.sqrt(det) * 2 * Math.sin(a)];
        });
      return [
        {
          title: "单看宽度，左右一样常见",
          why: "每列先减去自己的平均数，再除以标准差。单看标准化叶宽，它是以零为中心、标准差为 1 的正态变量，对称位置的密度相同。",
          math: [
            tex`u=\frac{x-\mu_x}{\sigma_x},\quad v=\frac{y-\mu_y}{\sigma_y}`,
            tex`\phi(${d})=\phi(-${d})\approx${f(sdensity)}`,
          ],
          result: `叶宽偏高和偏低 ${d} 个标准差处的密度都约为 ${f(sdensity)}。单看叶宽，无法决定它会和哪种叶长配对。`,
          figure: plot("先只看叶宽。两个点等高，密度表示附近的集中程度。", "标准化叶宽 v", "密度", [
            trace(
              "宽度分布",
              seq(121).map((i) => {
                const v = (i - 60) / 20;
                return [v, normalPDF(v, 0, 1)];
              }),
            ),
            trace(
              "对称位置",
              [
                [-d, sdensity],
                [d, sdensity],
              ],
              "orange",
              "dots",
            ),
          ]),
        },
        {
          title: "加入同一片叶子的长度",
          why: "在二元正态密度中，两个平方项不辨方向。把偏宽换成偏窄，只有乘积 uv 改变符号，乘上总体相关 ρ 后才区分哪种配对更集中。",
          math: [tex`Q=u^2+v^2-2\rho uv`, tex`Q_+=${f(Q(d))},\qquad Q_-=${f(Q(-d))}`],
          result: `叶长固定在 ${d}，两行的平方项合计都是 ${2 * d * d}。${rho === 0 ? "ρ 为零，交叉项两次都为零。" : `ρ 为${rho > 0 ? "正" : "负"}，${rho > 0 ? "同号" : "异号"}一行的 Q 较小。`}`,
          figure: table(
            "下标加、减表示标准化叶宽的正负。横向读出交叉项怎样改变总和。",
            ["u", "v", "uv", "交叉项", "Q"],
            [d, -d].map((v) => [d, v, d * v, cell(f(-2 * rho * d * v), signTone(-rho * v)), f(Q(v))]),
          ),
        },
        {
          title: "把两个位置的密度比一比",
          why: "比较同一个 ρ 下的两个位置，共同因子 C 相同。指数前带负号，所以 Q 越小，周围同样小的一块区域就越容易出现观测。",
          math: [tex`C=\frac1{2\pi\sqrt{1-\rho^2}}`, tex`f(u,v)=C\exp\left(-\frac{Q}{2(1-\rho^2)}\right)`],
          result: `同号配对的密度约 ${f(same, 7)}，异号约 ${f(opposite, 7)}。${rho === 0 ? "两者相等。" : `偏长配偏${rho > 0 ? "宽" : "窄"}的附近更密。`}密度要对区域积分才得到概率。`,
          figure: bars("比较两个位置附近的疏密。条长本身不等于落在一个点上的概率。", [
            row("长且宽", same, "green", f(same, 7)),
            row("长而窄", opposite, "orange", f(opposite, 7)),
          ]),
        },
        {
          title: "连起密度相同的地方",
          why: "将 Q 配成平方。让指数里的量固定，就得到一条等密度线。在 u 为零处把等式解成 v 的正负两个值，两点间距的一半就是半高。",
          math: [
            tex`\frac{Q}{1-\rho^2}=u^2+\frac{(v-\rho u)^2}{1-\rho^2}`,
            tex`u=0,\quad \frac{Q}{1-\rho^2}=4`,
            tex`v=\pm2\sqrt{1-\rho^2}`,
          ],
          result: `在 u 为零处，半高约 ${f(2 * Math.sqrt(det))}。${rho === 0 ? "标准化坐标下是圆。二元正态时零相关还能推出独立。" : `轮廓向右${rho > 0 ? "上" : "下"}方倾斜。若相关达到正负 1，点落到直线上，这个密度式就不能用了。`}`,
          figure: {
            kind: "plot",
            caption:
              "令标准化后的平方距离为 4，两段蓝线合成一条等密度轮廓。绿点和橙点是上一步比较的位置，按两轴刻度读宽窄。",
            x: "标准化叶长 u",
            y: "标准化叶宽 v",
            xlim: [-2.2, 2.2],
            ylim: [-2.2, 2.2],
            series: [
              trace("上半边", arc(1)),
              trace("下半边", arc(-1)),
              trace("同号", [[d, d]], "green", "dots"),
              trace("异号", [[d, -d]], "orange", "dots"),
            ],
          },
        },
      ];
    },
    check: {
      question:
        "两组种子的长和宽分别画直方图时完全一样。一组把较大的长与较大的宽配对，另一组正好相反。相关方向会怎样？",
      answers: ["可能相反", "一定相同", "两组都为零"],
      correct: 0,
      feedback: [
        "同一个体的两个偏离同号还是异号决定乘积方向，重新配对可以把方向翻转。",
        "直方图保留各自的数值和次数，丢掉了它们之间的对应关系。",
        "两列各自都有高低，不说明同一行的离差乘积会相互抵消。",
      ],
    },
  },
  "C11-U02": {
    block: 1,
    title: "一片叶子贡献多少带符号的面积",
    setup:
      "五片叶子各记长度和宽度，长度用厘米。换一种配对或把一列固定，再选一片叶子、换叶宽单位，追踪它对协方差与相关的贡献。",
    controls: [
      pick("五片叶子的读数", ["偏同向", "偏反向", "两头宽", "等宽", "等长"]),
      dial("观察第几片", 1, 5, 1, 2),
      pick("宽度单位", ["厘米", "毫米"]),
    ],
    compare: { label: "换成反向配对", values: [1, 1, 0] },
    frames: ([caseId, leaf, mm]) => {
      const x = caseId === 4 ? [6, 6, 6, 6, 6] : [4, 5, 6, 7, 8];
      const base = [2, 5, 3, 4, 6];
      const y = [base, base.map((v) => 8 - v), [6, 3, 2, 3, 6], [4, 4, 4, 4, 4], base][caseId].map(
        (v) => v * (mm ? 10 : 1),
      );
      const unit = mm ? "毫米" : "厘米",
        areaUnit = mm ? "厘米·毫米" : "平方厘米",
        i = leaf - 1;
      const { xm, ym, u, v, uv, xx, yy, xy, r } = central(x, y);
      const cov = xy / 4,
        scale = Math.sqrt(xx * yy);
      const [a, b] = [Math.min(0, u[i]), Math.max(0, u[i])];
      const P = uv[i],
        flat = xx === 0 ? "叶长" : "叶宽";
      const sdX = Math.sqrt(xx / 4),
        sdY = Math.sqrt(yy / 4);
      return [
        {
          title: "在两个均值处画十字",
          why: "把每片叶长减平均长，宽度减平均宽。长的离差 u 标明在中心左边还是右边，宽的离差 v 标明在中心上方还是下方。",
          math: [tex`u_i=x_i-\bar x,\quad v_i=y_i-\bar y`, tex`(u_{${leaf}},v_{${leaf}})=(${u[i]},${v[i]})`],
          result: `均值交点是（${xm}，${ym}）。第 ${leaf} 片长 ${x[i]} 厘米、宽 ${y[i]} ${unit}，${u[i] === 0 && v[i] === 0 ? "就在交点上。" : u[i] === 0 ? "落在竖均值线上。" : v[i] === 0 ? "落在横均值线上。" : `位于交点的${u[i] > 0 ? "右" : "左"}${v[i] > 0 ? "上" : "下"}方。`}`,
          figure: plot(
            "十字穿过两列平均数，紫点为所选叶片。等长或等宽时有些点可能重合。",
            "叶长（厘米）",
            `叶宽（${unit}）`,
            [
              trace(
                "平均长",
                [
                  [xm, ym * 0.35],
                  [xm, ym * 1.65],
                ],
                "gray",
              ),
              trace(
                "平均宽",
                [
                  [3.5, ym],
                  [8.5, ym],
                ],
                "gray",
              ),
              trace("五片叶", dots(x, y), "blue", "dots"),
              trace("所选", [[x[i], y[i]]], "purple", "dots"),
            ],
          ),
        },
        {
          title: "给矩形面积加上方向",
          why: "把十字交点平移到零点。所选点到两轴的距离是矩形的两条边，面积用绝对值相乘。统计时再按离差同号取正、异号取负，落在轴上就记零。",
          math: [tex`A=|u_i|\,|v_i|=${Math.abs(P)}`, tex`u_iv_i=(${u[i]})\times(${v[i]})=${P}`],
          result:
            P === 0
              ? `第 ${leaf} 片有一边长度为零，面积和带符号的乘积都是零。`
              : `第 ${leaf} 片围出面积 ${Math.abs(P)} ${areaUnit}，离差${P > 0 ? "同" : "异"}号，乘积记 ${P} ${areaUnit}。`,
          figure: {
            kind: "plot",
            caption: "横纵轴分别表示长、宽的离差。着色矩形以零线为底，颜色来自乘积的符号。",
            x: "长的离差 u",
            y: "宽的离差 v",
            xlim: [-2.5, 2.5],
            ylim: [-ym * 0.65, ym * 0.65],
            series: [
              ...(P === 0
                ? []
                : [
                    trace(
                      "矩形",
                      [
                        [a, v[i]],
                        [b, v[i]],
                      ],
                      signTone(P),
                      "area",
                    ),
                  ]),
              trace(
                "横轴",
                [
                  [-2.5, 0],
                  [2.5, 0],
                ],
                "gray",
              ),
              trace(
                "纵轴",
                [
                  [0, -ym * 0.65],
                  [0, ym * 0.65],
                ],
                "gray",
              ),
              trace("所选叶片", [[u[i], v[i]]], "purple", "dots"),
            ],
          },
        },
        {
          title: "把五份贡献变成协方差",
          why: "逐行加带符号的乘积得到 SP。每列离差之和为零，知道前四项就能推回第五项。因此按 4 个自由度来分摊乘积和，得到样本协方差。",
          math: [tex`SP_{xy}=\sum u_i v_i=${xy}`, tex`s_{xy}=\frac{${xy}}{5-1}=${cov}`],
          result: `乘积和为 ${xy}，样本协方差为 ${cov} ${areaUnit}。${xy !== 0 ? `${direction(xy)}的贡献占优。换叶宽单位会改变协方差的数值。` : r === null ? `${flat}没有变化，乘积逐个为零。` : "两边的正负面积刚好抵消，叶宽仍随长度弯曲变化。"}`,
          figure: table(
            "横向核对每行的乘法。再分别加总后三列，保留两列各自的平方和。",
            ["叶", "u", "v", "uv", "u²", "v²"],
            x.map((_, j) => [
              j === i ? cell(j + 1, "purple") : j + 1,
              u[j],
              v[j],
              cell(uv[j], signTone(uv[j])),
              square(u[j]),
              square(v[j]),
            ]),
            { index: 1 },
          ),
        },
        {
          title: "用两列自己的尺度相除",
          why: "把协方差除以长和宽的样本标准差之积，单位就约掉了。两份标准差各含一个根号下的 4，合起来抵消协方差分母的 4。",
          math:
            r === null
              ? [tex`SS_x=${xx},\quad SS_y=${yy}`, tex`\sqrt{SS_x SS_y}=0`]
              : [
                  tex`r=\frac{s_{xy}}{s_xs_y}=\frac{SP_{xy}}{\sqrt{SS_xSS_y}}`,
                  tex`r=\frac{${xy}}{\sqrt{${xx}\times${yy}}}=${f(r)}`,
                ],
          result:
            r === null
              ? `${flat}的标准差为零，分母为零，Pearson 相关未定义。不能把它填成零相关。`
              : `分母${Number.isInteger(scale) ? "为" : "约为"} ${f(scale)}，r 为 ${f(r)}。${r === 0 ? "分母大于零，所以这次的零确实表示没有净直线趋势。" : "宽度改用另一单位，分子分母会同倍缩放，r 不变。"}`,
          figure: table(
            "两列的离均差先平方求和，各除以 4 再开方，得到原单位的标准差。",
            ["列", "平方和", "方差", "标准差"],
            [
              ["长", xx, xx / 4, cell(f(sdX), "blue")],
              ["宽", yy, yy / 4, cell(f(sdY), "purple")],
            ],
          ),
        },
        {
          title: "从回归表能找回正负吗",
          why: "有截距的一元回归把乘积和除以横向平方和得到斜率。解释的比例恰好是 r 的平方，开平方只能找回大小，还要看乘积和的符号。",
          math:
            r === null
              ? xx === 0
                ? tex`SS_x=0`
                : tex`b=\frac{0}{${xx}}=0,\quad SS_y=0`
              : [
                  tex`R^2=\frac{SP_{xy}^2}{SS_xSS_y}=${f(square(r))}`,
                  tex`r=\operatorname{sgn}(SP_{xy})\sqrt{R^2}`,
                ],
          result:
            r === null
              ? xx === 0
                ? "五个横坐标全相同，斜率无法唯一估计，也不能用斜率恢复相关方向。"
                : "直线可以水平，斜率是零。叶宽总变异也是零，解释比例与相关系数都未定义。"
              : `决定系数为 ${f(square(r))}，开方得 ${f(Math.abs(r))}。${r < 0 ? "乘积和为负，要添回负号。" : r === 0 ? "乘积和为零，斜率也为零。" : "乘积和为正，保留正号。"}`,
          figure: table(
            "用长估宽时斜率的分母看叶长列，解释比例的分母看叶宽列。",
            ["斜率", "解释比例", "Pearson r"],
            [
              [
                xx ? f(xy / xx) : "不唯一",
                r === null ? "未定义" : f(square(r)),
                r === null ? "未定义" : cell(f(r), signTone(r)),
              ],
            ],
          ),
        },
      ];
    },
    check: {
      question: "两列读数都有变化，左半边和右半边各行的离差乘积合计分别为 −12 和 12。可以得出什么？",
      answers: ["两列独立", "样本相关为零", "相关未定义"],
      correct: 1,
      feedback: [
        "比如对称的 U 形关系也会让面积抵消，独立性需要更多依据。",
        "乘积和为零且两列的平方和都为正，分子除以正数得零。",
        "只有乘积和为零。两列都有变化，分母仍为正。",
      ],
    },
  },
  "C11-U03": {
    block: 1,
    title: "七对牧草读数能说明什么",
    setup:
      "先用例 11.1 的七对模拟记录，再试调换干重、全部等重或严格共线的假设情形。改变取样方式，看相同的数字能检验哪个总体量。",
    controls: [
      pick("记录情形", ["牧草原值", "首尾干重互换", "干重全相等", "完全共线"]),
      pick("取样设定", ["随机取七对", "预先定氮水平"]),
    ],
    compare: { label: "首尾干重互换", values: [1, 0] },
    frames: ([design, fixed]) => {
      const x = grass.x,
        raw = grass.y;
      const y = [raw, [raw[6], ...raw.slice(1, -1), raw[0]], x.map(() => 6), x.map((v) => 1 + 2 * v)][design];
      const fit = regression(x, y)!,
        { xx, xy, yy, r, r2, b, sse, df, t, seb } = fit;
      const target = fixed ? "零斜率" : "零相关";
      const calcT = r !== null && Math.abs(r) < 1 ? r * Math.sqrt(df / (1 - r * r)) : null;
      const tail = distribution("t", df);
      const p = calcT === null ? null : 2 * tail.upper(Math.abs(calcT));
      const F = sse === 0 ? null : (square(b) * xx) / (sse / df),
        pF = F === null ? null : distribution("F", 1, df).upper(F);
      const blocked =
        r === null ? "干重全相同，相关未定义，且直线的残差均方为零。" : "七点严格共线，残差均方为零。";
      return [
        {
          title: "先问氮水平是怎样来的",
          why: fixed
            ? "事先选定氮水平时，响应是给定氮水平下的干重。要检验平均干重是否随氮水平线性改变，须假定直线模型和独立、零均值、等方差的正态误差。"
            : "若把七行看成来自同一二元正态总体的独立随机对，两列都有正方差，可以检验总体 Pearson 相关 ρ 是否为零。两列各七个数，样本量按行数算。",
          math: fixed
            ? tex`H_0\colon\beta=0,\quad H_1\colon\beta\ne 0`
            : tex`H_0\colon\rho=0,\quad H_1\colon\rho\ne 0`,
          result: `${design ? "当前是改造的假设数据。" : "当前是例中的七对数。"}${fixed ? "按固定设计讨论总体斜率 β。" : "这里额外假设随机取对，讨论总体相关 ρ。"}样本量为 7，双侧都要看。`,
          figure: plot(
            "每点是一块地。先看有没有水平排列、完全贴线或首尾逆转。",
            "氮（克/千克）",
            "干重（百克/平方米）",
            [
              trace(
                "拟合线",
                [
                  [x[0], fit.fitted[0]],
                  [x[6], fit.fitted[6]],
                ],
                "green",
              ),
              trace("七块地", dots(x, y), "blue", "dots"),
            ],
          ),
        },
        {
          title: "先算样本相关，再查分母",
          why: "同一行的氮和干重各减去均值，相乘后加总得 SP。两列离差平方和的乘积开方是分母。只要一列没有变化就不能相除。",
          math:
            r === null
              ? tex`SS_y=0,\quad \sqrt{SS_xSS_y}=0`
              : [tex`r=\frac{SP_{xy}}{\sqrt{SS_x SS_y}}\approx${f(r, 6)}`, tex`1-r^2\approx${f(1 - r * r, 6)}`],
          result:
            r === null
              ? "干重平方和为零，无法计算 Pearson 相关。此时也不能把 0 当成样本相关。"
              : `r 约为 ${f(r, 6)}，样本呈${r > 0 ? "正" : "负"}向联系。${calcT === null ? "绝对值为 1，要先核对记录精度。" : `未被直线解释的比例约为 ${f(1 - r * r, 6)}。`}`,
          figure: table(
            "先核对三个和，再算系数。以下读数显示到小数点后至多六位。",
            ["横向平方和", "纵向平方和", "乘积和", "r"],
            [[f(xx, 6), f(yy, 6), f(xy, 6), r === null ? "未定义" : cell(f(r, 6), signTone(r))]],
          ),
        },
        {
          title: "斜率检验怎样变成相关检验",
          why: "一元带截距回归用掉两个自由度，残差还剩五个。把斜率写成相关乘尺度比，把残差平方和写成未解释的比例乘总量，代入斜率检验，纵横尺度就约掉了。",
          math:
            calcT === null
              ? [tex`s_b=\sqrt{\frac{SS_e}{5SS_x}}=0`, tex`df=7-2=5`]
              : [
                  tex`b=r\sqrt{\frac{SS_y}{SS_x}},\quad SS_e=(1-r^2)SS_y`,
                  tex`t=\frac{b}{s_b}=r\sqrt{\frac{5}{1-r^2}}`,
                ],
          result:
            calcT === null
              ? `${blocked}斜率标准误为零，不能取比。`
              : `b 约为 ${f(b, 6)}，标准误约 ${f(seb, 6)}。从 r 算得 t 约为 ${f(calcT, 6)}，符号与斜率一致。`,
          figure: table(
            "同一批数据分别走两条计算路径。常规 t 公式在零假设下才有这里的分布依据。",
            ["计算路径", "自由度", "t"],
            [
              ["从相关", df, calcT === null ? "不可算" : cell(f(calcT, 6))],
              ["从斜率", df, t === null ? "不可算" : cell(f(t, 6), "purple")],
            ],
          ),
        },
        {
          title: "两侧各留一块尾面积",
          why: "零假设和抽样条件成立时，统计量服从自由度 5 的对称 t 分布。比实测更极端包括两边，故按绝对值查右尾，再把该面积加倍。",
          math: p === null ? tex`SS_e=0` : [tex`P=2\Pr(T_5\ge |t|)`, tex`P\approx ${f(p, 6)}`],
          result:
            p === null
              ? `${blocked}没有可用的 t 统计量，不报告常规 P 值。`
              : `两尾各约 ${f(p / 2, 7)}，合计约 ${f(p, 6)}。在 0.05 水平${p <= 0.05 ? "拒绝" : "未能拒绝"}${target}假设。P 不表示该假设为真的概率。`,
          figure:
            p === null
              ? table("只有自由度还无法确定尾概率。", ["自由度", "残差平方和", "双侧 P"], [[df, 0, "不可算"]])
              : {
                  kind: "parts",
                  max: 1,
                  caption: "两端是超过观测绝对值的概率，中间是其余概率。很小的尾面积要读数字。",
                  rows: [
                    {
                      label: "零假设下",
                      parts: [
                        row("左尾", p / 2, "orange", f(p / 2, 7)),
                        row("中间", 1 - p, "gray", f(1 - p, 6)),
                        row("右尾", p / 2, "orange", f(p / 2, 7)),
                      ],
                    },
                  ],
                },
        },
        {
          title: "用方差分析表反查",
          why: "回归解释了总量的 r²，剩下的比例分给五个残差自由度。用回归均方除以残差均方，总量消去，得到 t 的平方，方向信息随之消失。",
          math:
            F === null
              ? tex`MS_e=\frac{SS_e}{5}=0`
              : [tex`F=\frac{r^2/1}{(1-r^2)/5}=t^2`, tex`F_{1,5}^{\rm obs}\approx${f(F, 6)}`],
          result:
            F === null || pF === null
              ? "F 也要除以残差均方，分母为零就停在这里。完全贴线不能直接填 P 为零。"
              : `未调整的 R² 约 ${f(r2!, 6)}。F 右尾概率约 ${f(pF, 6)}，与双侧 t 相同。两种算法共用七块地，只算一份证据。`,
          figure: table(
            "直接从最小二乘线计算各项均方，与从 r 算出的结果对照。",
            ["来源", "平方和", "自由度", "均方"],
            [
              ["回归", f(square(b) * xx, 6), 1, f(square(b) * xx, 6)],
              ["残差", f(sse, 6), df, f(sse / df, 6)],
            ],
          ),
        },
      ];
    },
    check: {
      question:
        "从二元正态总体独立抽得 12 对，检验总体零相关算出 t 为 −3。同一数据的一元带截距回归应给出哪个结果？",
      answers: ["F 为 −3", "F 为 9，自由度为 1 和 22", "F 为 9，自由度为 1 和 10"],
      correct: 2,
      feedback: [
        "F 是非负均方之比，负号保留在斜率和 t 中。",
        "一对读数共同构成一条观测，不能将 12 对拆成 24 条。",
        "一个斜率占一个自由度，截距和斜率合计扣掉两个。F 是 t 的平方。",
      ],
    },
  },
  "C11-U04": {
    block: 1,
    title: "把相关区间从数轴上换回来",
    setup:
      "从七对牧草记录的样本相关出发，假设各对从同一二元正态总体独立抽取。换样本量、相关或置信水平，观察区间两端如何移动，改过的组合仅作假设。",
    controls: [
      pick("样本相关 r", ["−1", "−0.8", "0", "0.6", "牧草原值", "1"], 4),
      dial("独立观测对数", 3, 53, 1, 7, "对"),
      pick("置信水平", ["90%", "95%", "99%"], 1),
    ],
    compare: { label: "相同相关，28 对", values: [4, 28, 1] },
    frames: ([choice, n, levelIndex]) => {
      const r = [-1, -0.8, 0, 0.6, regression(grass.x, grass.y)!.r!, 1][choice];
      const level = [0.9, 0.95, 0.99][levelIndex],
        levelText = `${Math.round(100 * level)}%`;
      const tc = invZ((1 + level) / 2),
        z = Math.abs(r) < 1 ? Math.atanh(r) : null;
      const interval = fisherInterval(r, n, level),
        se = n > 3 ? 1 / Math.sqrt(n - 3) : null;
      const low = interval ? interval.z - tc * interval.se : null,
        high = interval ? interval.z + tc * interval.se : null;
      const stop = z === null ? "相关恰在端点，无法得到有限的变换中心。" : "只有三对，标准误的分母为零。";
      const limits = (caption: string) =>
        table(
          caption,
          ["条件", "当前值", "是否满足"],
          [
            ["相关在两端内", f(r, 6), cell(z === null ? "否" : "是", z === null ? "orange" : "green")],
            ["超过三对", n, cell(n > 3 ? "是" : "否", n > 3 ? "green" : "orange")],
          ],
        );
      return [
        {
          title: "先换到 Fisher 尺度",
          why: "相关只在 −1 到 1 之间。把 1 加 r 的和除以 1 减 r 的差，再取自然对数的一半，能把开区间摊到整条数轴上。两端附近的细小变化会被拉开。",
          math: z === null ? tex`|r|=1` : [tex`z=\frac12\ln\frac{1+r}{1-r}`, tex`z\approx${f(z, 6)}`],
          result:
            z === null
              ? `r 为 ${r}，${r > 0 ? "分母为零" : "分子为零，不能取零的对数"}。先核实是否严格共线或只因四舍五入到达端点。`
              : `r 约为 ${f(r, 6)}，变换后 z 约为 ${f(z, 6)}。此时数值即使超过 1，也仍然是变换值。`,
          figure: line(
            "先在原来的相关尺度上定位。只有两端之间的点能得到有限的 Fisher 变换值。",
            -1,
            1,
            [row("样本相关", r, "blue", f(r, 6))],
            [row("零", 0, "gray")],
          ),
        },
        {
          title: "先在新尺度估波动",
          why: "二元正态随机样本中，变换后的波动可用只依赖观测对数的近似标准误表示。这里用 n 减 3，和零相关 t 检验里的残差自由度不同。",
          math:
            se === null
              ? tex`n-3=0`
              : z === null
                ? tex`n-3=${n - 3}`
                : tex`SE_z\approx\frac1{\sqrt{${n}-3}}\approx${f(se, 6)}`,
          result: interval
            ? `${n} 对的标准误约为 ${f(interval.se, 6)}。${n < 10 ? "样本小，区间只能作近似解读。" : "在置信水平相同时，增加独立观测对能缩小半宽。"}`
            : `${stop}这一步要求样本量与变换条件同时满足。`,
          figure: interval
            ? bars("保持 r 不变，只改变独立观测对数。条越短，变换值的标准误越小。", [
                row("当前", interval.se, "blue", f(interval.se, 5)),
                row("7 对", 0.5, "gray"),
                row("28 对", 0.2, "gray"),
              ])
            : limits("样本量改变不了端点变换的限制。"),
        },
        {
          title: "向左右各走一个半宽",
          why: "用标准正态近似，区间外的概率由两尾平分。用对应分位数乘上一步的标准误，就得到变换尺度上的半宽，中心两侧走同样远。",
          math: interval
            ? [tex`c=\Phi^{-1}(${f((1 + level) / 2)})\approx${f(tc, 6)}`, tex`z_L=z-cSE_z,\quad z_U=z+cSE_z`]
            : tex`c=\Phi^{-1}(${f((1 + level) / 2)})\approx${f(tc, 6)}`,
          result:
            interval && low !== null && high !== null
              ? `${levelText} 对应的半宽约 ${f(tc * interval.se, 6)}。在 z 轴上先得到 [${f(low, 6)}，${f(high, 6)}]，两端还没换回相关尺度。`
              : `${levelText} 的临界倍数约 ${f(tc, 6)}。${stop}仅有倍数还画不出区间。`,
          figure:
            interval && low !== null && high !== null
              ? line(
                  "这条是变换后的 z 轴。两端到中点距离相同，端点可以越过 ±1。",
                  low - 0.3,
                  high + 0.3,
                  [row("下限", low), row("上限", high)],
                  [row("中心", interval.z, "blue")],
                  [low, high],
                )
              : table(
                  "变换区间需要中心、标准误与临界倍数三个量。",
                  ["中心", "标准误", "倍数"],
                  [[z === null ? "不存在" : f(z, 6), "不可用", f(tc, 6)]],
                ),
        },
        {
          title: "逐端换回总体相关的尺度",
          why: "双曲正切是第一步的逆运算，按原次序把两个端点压回 −1 与 1 之间。长期重复抽样时，置信水平描述这样构造的区间覆盖总体相关 ρ 的比例。",
          math: interval
            ? [tex`g(z)=\frac{e^{2z}-1}{e^{2z}+1}`, tex`[\rho_L,\rho_U]=[g(z_L),g(z_U)]`]
            : tex`n>3,\qquad |r|<1`,
          result: interval
            ? `近似 ${levelText} 区间为 [${f(interval.low, 6)}，${f(interval.high, 6)}]。${r === 0 ? "这里正好左右对称。" : `靠近 ${r > 0 ? "1" : "−1"} 的一侧更短。`}${interval.low <= 0 && interval.high >= 0 ? "区间包含零。" : "区间未覆盖零。"}`
            : `${stop}保留样本相关 ${f(r, 6)}，不能据此给出这套近似区间。`,
          figure: interval
            ? line(
                "底色为总体相关的近似区间，蓝点是样本相关。不能把底色当作个体读数范围。",
                -1,
                1,
                [row("样本相关", r, "blue", f(r, 6))],
                [row("零", 0, "gray")],
                [interval.low, interval.high],
              )
            : limits("缺少有效的变换区间，不能直接在样本相关两侧加减临界倍数。"),
        },
      ];
    },
    check: {
      question: "一份报告在 Fisher 变换尺度上给出区间 [0.4，1.3]。上限超过 1，怎样处理？",
      answers: ["把上限直接截成 1", "两端分别作反变换", "把半宽直接加减到 r 上"],
      correct: 1,
      feedback: [
        "变换后的数轴没有这个上界，截断会更改所求区间。",
        "两个端点分别取双曲正切后才回到相关尺度，结果都会小于 1。",
        "半宽属于变换后的尺度，直接挪给 r 会失去原来的概率含义。",
      ],
    },
  },
  "C11-U05": {
    block: 3,
    title: "并列时怎样分名次",
    setup:
      "甲、乙、丙、丁四盆苗按记录顺序写下培养天数和根重。改动甲的根重或让几盆同龄，看名次如何平分、配对和计算 Spearman 相关。",
    controls: [pick("培养天数", ["各不相同", "甲丙同龄", "四盆同龄"]), dial("甲的根重", 1, 16, 1, 9, "克")],
    compare: { label: "甲丙两列都并列", values: [1, 4] },
    frames: ([structure, weight]) => {
      const x = [
          [30, 10, 20, 40],
          [20, 10, 20, 40],
          [20, 20, 20, 20],
        ][structure],
        y = [weight, 1, 4, 16];
      const names = ["甲", "乙", "丙", "丁"];
      const rx = ranks(x),
        ry = ranks(y),
        raw = central(x, y).r;
      const d = rx.map((v, i) => v - ry[i]),
        S = sum(d.map(square));
      const { xx, yy, xy, r, u } = central(rx, ry);
      const tied = new Set(x).size !== 4 || new Set(y).size !== 4;
      const xs = rankSlot(x, 0),
        ys = rankSlot(y, 0);
      const slot = (s: typeof xs) =>
        s.first === s.last ? `第 ${s.first} 位` : `第 ${s.first} 至 ${s.last} 位`;
      const ordered = (a: number[]) => seq(4).sort((i, j) => a[i] - a[j]);
      const left = ordered(x),
        right = ordered(y);
      const perm = r === null ? null : exactTail(ry, (order) => sum(order.map((v, i) => u[i] * (v - 2.5))));
      return [
        {
          title: "先看原值有没有直线趋势",
          why: "每个点保留同一盆苗的天数和根重。Pearson 相关要用原值离中心的距离，秩相关改问先后次序。间隔拉大时，两种判断可能不同。",
          math: raw === null ? tex`SS_x=0` : tex`r=\frac{SP_{xy}}{\sqrt{SS_xSS_y}}\approx${f(raw, 5)}`,
          result: `甲的坐标是（${x[0]}，${weight}）。${raw === null ? "天数恒定，原值相关无法计算。" : `原值相关约 ${f(raw, 5)}，下面把每列读数换成名次。`}${x.some((v, i) => i > 0 && v === x[0] && y[i] === weight) ? "有重合的点，仍保留四行。" : ""}`,
          figure: plot("紫点代表甲，另三盆保留各自的实际位置。", "培养（天）", "根重（克）", [
            trace("乙丙丁", dots(x.slice(1), y.slice(1)), "blue", "dots"),
            trace("甲", [[x[0], weight]], "purple", "dots"),
          ]),
        },
        {
          title: "每列各排一次，平分位置",
          why: "秩就是从小到大的名次。遇到相同读数，把它们占用的连续位置平均分，首末位置相加再除以 2 就是平均秩。这样同值不分先后，每列的名次总和也不变。",
          math: [
            tex`R_{x,1}=\frac{${xs.first}+${xs.last}}{2}=${xs.mid}`,
            tex`R_{y,1}=\frac{${ys.first}+${ys.last}}{2}=${ys.mid}`,
          ],
          result: `甲的天数占${slot(xs)}，记 ${rx[0]}。根重占${slot(ys)}，记 ${ry[0]}。每列秩和都是 ${sum(rx)}，平均秩为 ${mean(rx)}。`,
          figure: table(
            "左右两边分别按自己那一列排序，同一行可能是不同盆。相同读数共享平均秩。",
            ["位置", "天数", "天数秩", "根重", "根重秩"],
            seq(4).map((j) => {
              const a = left[j],
                b = right[j];
              return [
                j + 1,
                `${names[a]} ${x[a]}`,
                cell(rx[a], a === 0 ? "purple" : "blue"),
                `${names[b]} ${y[b]}`,
                cell(ry[b], b === 0 ? "purple" : "green"),
              ];
            }),
          ),
        },
        {
          title: "按盆名把两个秩送回原行",
          why: "现在才可以拿同一盆的天数秩减去根重秩。两列的秩和相同，直接加差总会抵消。错开一名贡献 1，错开两名贡献 4。",
          math: [tex`d_i=R_{x,i}-R_{y,i}`, tex`\sum d_i=0,\quad S=\sum d_i^2=${S}`],
          result: `甲的秩差为 ${d[0]}，平方为 ${square(d[0])}。四盆秩差平方和是 ${S}。${tied ? "至少一列并列，不能直接套无并列简式。" : "两列各含 1 至 4，下一步可用简式核对。"}`,
          figure: table(
            "按原来的甲乙丙丁排列。同一行的两个秩必须属于同一盆。",
            ["盆", "天数秩", "根重秩", "差", "差²"],
            names.map((name, i) => [name, rx[i], ry[i], cell(d[i], signTone(d[i])), square(d[i])]),
          ),
        },
        {
          title: "量出并列压缩了多少差距",
          why: "把两列秩都减去 2.5，分别记作 u、v。四个不同名次的离差平方和为 5。并列者改取中间位置，会缩小这列离差的平方和。",
          math: [tex`SS_{R_x}=${xx},\qquad SS_{R_y}=${yy}`, tex`SP_R=\sum u_iv_i=${xy}`],
          result: `${tied ? `与无并列相比，两列秩的离差平方和分别减少 ${5 - xx} 和 ${5 - yy}。` : "天数和根重都没有并列。"}${xx === 0 ? "天数都同秩，已无法比较名次高低。" : tied ? "分母应按两列实际平方和重算。" : "两个尺度相同，平方和都可用 5。"}`,
          figure: table(
            "先计算两列秩怎样偏离平均秩，再纵向加总末三列。",
            ["盆", "u", "v", "u²", "v²", "uv"],
            names.map((name, i) => {
              const a = u[i],
                b = ry[i] - 2.5;
              return [name, a, b, square(a), square(b), cell(a * b, signTone(a * b))];
            }),
          ),
        },
        {
          title: "把名次当作新数据",
          why: tied
            ? "Spearman 相关的定义就是两列秩的 Pearson 相关。有并列要用上一步的实际尺度。若一列完全相同，平均秩虽可写出，却没有可标准化的变化。"
            : "无并列时，秩差平方展开后是两份 5 减去两倍乘积和。解出乘积和再除以 5，就得到从 1 中减去错位程度的简式。",
          math:
            r === null
              ? tex`\sqrt{SS_{R_x}SS_{R_y}}=0`
              : tied
                ? [
                    tex`r_s=\frac{SP_R}{\sqrt{SS_{R_x}SS_{R_y}}}`,
                    tex`r_s=\frac{${xy}}{\sqrt{${xx}\times${yy}}}\approx${f(r, 5)}`,
                  ]
                : [tex`S=2\times5-2SP_R`, tex`r_s=1-\frac{${S}}{10}=${f(r)}`],
          result:
            r === null
              ? "四盆的天数秩都是 2.5，分母为零，Spearman 相关未定义。"
              : `原值相关约 ${f(raw!, 5)}，秩相关约 ${f(r, 5)}。${S === 0 ? "每一盆的两个秩都相同，即使原值不在直线上也可完全同序。" : "秩相关按相对次序比较，根重相差多少克已不直接入式。"}`,
          figure: plot("横纵轴都换成秩。灰线上的点在两列名次相同，重合时对照原行表数盆。", "天数秩", "根重秩", [
            trace(
              "同名次",
              [
                [1, 1],
                [4, 4],
              ],
              "gray",
            ),
            trace("四盆", dots(rx, ry), "blue", "dots"),
            trace("甲", [[rx[0], ry[0]]], "purple", "dots"),
          ]),
        },
        {
          title: "把每一种重新配对都数上",
          why: "若各对独立同分布，且零假设是两列相互独立，可固定天数，重排四个根重标签。并列值仍按不同标签计次。重排不改两列尺度，只需比较乘积和的绝对值。",
          math: perm
            ? [
                tex`4!=4\times3\times2\times1=24`,
                tex`P=\frac{${perm.extreme}}{${perm.total}}\approx${f(perm.p, 6)}`,
              ]
            : tex`SS_{R_x}=0`,
          result: perm
            ? `24 种配对中，${perm.extreme} 种的秩相关绝对值至少和观测一样大，双侧 P 约为 ${f(perm.p, 6)}。${S === 0 ? "四盆全同序也未必达到 0.05 水平。" : ""}`
            : "重排根重无法改变所有天数都相同的事实，不能用未定义的秩相关做置换检验。",
          figure: perm
            ? {
                kind: "parts",
                max: 24,
                caption: "每种标签排列都算一次。两盆同重时，交换两盆的标签也保留这次计数。",
                rows: [
                  {
                    label: "全部排列",
                    parts: [
                      row("至少同样极端", perm.extreme, "orange"),
                      row("其余", 24 - perm.extreme, "gray"),
                    ],
                  },
                ],
              }
            : table(
                "每次置换都保留这一列，分母一直为零。",
                ["盆", "天数秩"],
                names.map((v, i) => [v, rx[i]]),
              ),
        },
      ];
    },
    check: {
      question: "三枚果实的重量按原顺序是 8、4、4 克。从小到大编秩，保留原顺序后应怎样写？",
      answers: ["1、2、3", "3、1、2", "3、1.5、1.5"],
      correct: 2,
      feedback: [
        "第一枚最重，应排第三。直接抄位置还会丢掉并列关系。",
        "两个 4 克占第一和第二，不能随意指定谁先谁后。",
        "第一、第二的位置平均为 1.5，两个同值各记 1.5，三个秩合计仍为 6。",
      ],
    },
  },
  "C11-U06": {
    block: 2,
    title: "七块地，两两比较二十一次",
    setup:
      "用七对牧草模拟记录，每次选两块地，比较氮含量和干重的次序。调换第三、四块的干重或设置并列，看看 Kendall 系数的分子、分母各少了什么。",
    controls: [
      dial("两两比较序号", 1, 21, 1, 12),
      pick("数据情形", ["原来七对", "交换干重", "只氮并列", "只干重并列", "两列都并列", "干重全相同"]),
    ],
    compare: { label: "第三、四块两列都并列", values: [12, 4] },
    frames: ([which, scenario]) => {
      const x = grass.x.slice(),
        y = grass.y.slice();
      if (scenario === 1) [y[2], y[3]] = [y[3], y[2]];
      if (scenario === 2 || scenario === 4) x[3] = x[2];
      if (scenario === 3 || scenario === 4) y[3] = y[2];
      if (scenario === 5) y.fill(y[0]);
      const [i, j] = sevenPairs[which - 1],
        dx = x[j] - x[i],
        dy = y[j] - y[i],
        prod = dx * dy;
      const result = kendall(x, y),
        { c, d, both, tau } = result;
      const m = choose(x.length, 2),
        tx = result.tx + both,
        ty = result.ty + both;
      const net = c - d,
        code = (a: number, b: number) => {
          const h = x[b] - x[a],
            k = y[b] - y[a];
          return h * k > 0 ? "+" : h * k < 0 ? "−" : h === 0 ? (k === 0 ? "双" : "氮") : "重";
        };
      const chosen = code(i, j),
        meaning = { "+": "协同", "−": "逆序", 双: "两列都并列", 氮: "仅氮含量并列", 重: "仅干重并列" }[chosen];
      const perm =
        tau === null
          ? null
          : exactTail(y, (order) => {
              let score = 0;
              for (const [a, b] of sevenPairs) score += Math.sign((x[b] - x[a]) * (order[b] - order[a]));
              return score;
            });
      return [
        {
          title: "两列沿同一个方向作差",
          why: "从前一块地看向后一块，两个读数都用后减前。差同号叫协同，异号叫逆序。只要一项为零就有并列，两项相乘也为零。",
          math: [
            tex`D_{${i + 1},${j + 1}}=(x_{${j + 1}}-x_{${i + 1}})(y_{${j + 1}}-y_{${i + 1}})`,
            tex`D_{${i + 1},${j + 1}}=(${f(dx)})\times(${f(dy)})=${f(prod)}`,
          ],
          result: `第 ${which} 次比较第 ${i + 1}、${j + 1} 块，判为${meaning}。${prod === 0 ? "不能记为协同或逆序。" : "两列同时换作前减后，乘积符号仍相同。"}`,
          figure: table(
            "氮含量用克/千克，干重用百克/平方米。着色两行是正在比较的对象。",
            ["地块", "氮", "干重"],
            x.map((v, k) => [k === i || k === j ? cell(k + 1, "purple") : k + 1, v, y[k]]),
          ),
        },
        {
          title: "把所有不重复的组合铺开",
          why: "第一块与后六块各比一次，第二块只跟剩下五块比。依次减少，既不会和自己比较，也不会把两块地反过来再算一次。",
          math: [tex`M=6+5+4+3+2+1=21`, tex`M=\binom72=\frac{7\times6}{2}`],
          result: `共 ${m} 次比较。第 ${which} 格是 ${i + 1} 与 ${j + 1}，标记“${chosen}”。多个比较用到同一块地，独立观测数仍至多为 7。`,
          figure: tiles(
            "按先固定前者、再递增后者排列。紫色为所选格，+ 是协同，− 是逆序，氮、重、双标出并列列别。",
            3,
            sevenPairs.map(([a, b], k) => {
              const s = code(a, b);
              return cell(
                `${a + 1}·${b + 1} ${s}`,
                k === which - 1 ? "purple" : s === "+" ? "green" : s === "−" ? "orange" : "gray",
              );
            }),
          ),
        },
        {
          title: "先数协同，再减逆序",
          why: "协同记一分，逆序扣一分，并列记零分。把净分除以全部比较数得到未校正的 τa。把一对从协同翻成逆序，净分会少两分。",
          math: [tex`N_c-N_d=${c}-${d}=${net}`, tex`\tau_a=\frac{${net}}{21}\approx${f(net / m, 6)}`],
          result: `协同 ${c} 对，逆序 ${d} 对，并列共 ${m - c - d} 对。${m === c + d ? "没有并列，全部比较都能分出次序。" : "并列对虽然没有得分，仍在 τa 的分母中。"}`,
          figure: {
            kind: "parts",
            caption: "五类互不重叠，每一次比较只分到一类。双并列在这里也只占一格。",
            max: m,
            rows: [
              {
                label: "21 次",
                parts: [
                  row("协同", c),
                  row("逆序", d, "orange"),
                  row("仅氮并列", result.tx, "blue"),
                  row("仅重并列", result.ty, "purple"),
                  row("同时并列", both, "gray"),
                ],
              },
            ],
          },
        },
        {
          title: "每列能区分多少对",
          why: "先在氮含量列数并列对，再在干重列数一遍。两列同时相等的比较在两份并列表里各出现一次。用总对数分别减掉它们，才知道每列能排出多少先后。",
          math: [
            tex`T_x=${result.tx}+${both}=${tx},\quad T_y=${result.ty}+${both}=${ty}`,
            tex`M-T_x=${m - tx},\qquad M-T_y=${m - ty}`,
          ],
          result: `同时并列 ${both} 对。按列扣除后，氮含量可分 ${m - tx} 对，干重可分 ${m - ty} 对。${ty === m ? "所有干重都相等，可比较数为零。" : "这两项决定校正分母。"}`,
          figure: table(
            "仅本列并列加上共同并列，得到本列并列总数。",
            ["列", "仅本列", "共同", "并列合计", "可分"],
            [
              ["氮", result.tx, both, tx, cell(m - tx, "blue")],
              ["干重", result.ty, both, ty, cell(m - ty, "purple")],
            ],
          ),
        },
        {
          title: "用两列可分对数校正",
          why: "τb 仍用净协同数作分子。为平等对待两列，分母用两列可分对数的几何平均，也就是先相乘再开方。任一列全相等，就不能作除法。",
          math:
            tau === null
              ? tex`\sqrt{${m - tx}\times${m - ty}}=0`
              : [
                  tex`\tau_b=\frac{N_c-N_d}{\sqrt{(M-T_x)(M-T_y)}}`,
                  tex`\tau_b=\frac{${net}}{\sqrt{${m - tx}\times${m - ty}}}\approx${f(tau, 6)}`,
                ],
          result:
            tau === null
              ? "干重列能分出的对数为零，τb 未定义。τa 的零值不能代替它。"
              : `τa 约 ${f(net / m, 6)}，τb 约 ${f(tau, 6)}。${tx + ty === 0 ? "无并列时两个定义相同。" : both ? "共同并列在两列都被扣掉，其余可分的对全部协同。" : "仅一列有并列，两种分母不同。"}`,
          figure: table(
            "分子不动，对照两种分母。小数只在最后显示时取舍。",
            ["系数", "净分", "分母", "结果"],
            [
              ["τa", net, m, f(net / m, 6)],
              ["τb", net, f(Math.sqrt((m - tx) * (m - ty)), 5), tau === null ? "未定义" : cell(f(tau, 6))],
            ],
          ),
        },
        {
          title: "把七个标签重新排列",
          why: "检验两列相互独立时，假定各对独立同分布。固定氮含量，重排七个干重标签，保留并列次数。校正分母不随排列变化，按净分绝对值数两端就够了。",
          math: perm ? [tex`7!=5040`, tex`P=\frac{${perm.extreme}}{5040}\approx${f(perm.p, 9)}`] : tex`M-T_y=0`,
          result: perm
            ? `5040 种标签排列中有 ${perm.extreme} 种的净分绝对值至少为 ${Math.abs(net)}，双侧 P 约 ${f(perm.p, 9)}。${scenario === 0 ? "只有完全同序和完全逆序达到这个极端程度。" : scenario === 1 ? "正序和逆序各允许再翻转一对相邻次序。" : scenario === 4 ? "这里两种极端排列来自交换两个并列标签，逆序无法同时对齐并列位置。" : "相同的读数仍按标签分别计次。"}`
            : "怎样重排干重都无法产生次序，τb 始终未定义，不能报告它的置换 P 值。",
          figure: perm
            ? table(
                "这里枚举七个对象的所有排列，分母不能用 21 次比较代替。",
                ["至少同样极端", "其余", "总排列数"],
                [[cell(perm.extreme, "orange"), perm.total - perm.extreme, perm.total]],
              )
            : table(
                "相等的干重互换标签后，仍然没有一对能排出先后。",
                ["干重种数", "可分对数", "P"],
                [[new Set(y).size, m - ty, "无法求"]],
              ),
        },
      ];
    },
    check: {
      question:
        "三位观察者给出的两列记录是（1，2）、（1，2）、（3，5）。前两行完全相同，算 τb 时怎样记这一对？",
      answers: ["两列各记一次并列", "只在一列扣一次", "两列一样，记协同"],
      correct: 0,
      feedback: [
        "这一次比较两列都分不出先后，各列可分的对数都由 3 减到 2。",
        "只扣一列会把另一列也相等的事实漏掉，校正分母就偏大。",
        "协同必须是两个差同号且都不为零。这里两个差都为零。",
      ],
    },
  },
  "C11-U07": {
    block: 1,
    title: "一座池塘能把相关拉多远",
    setup:
      "五座池塘各记录平均水深和平均鱼长，再加入第六座池塘的汇总值。改变它的深度和鱼长，对照保留与暂时取下这一个点的结果。",
    controls: [dial("第六塘平均水深", 7, 18, 1, 16, "分米"), dial("第六塘平均鱼长", 8, 24, 1, 24, "厘米")],
    compare: { label: "深塘里鱼更短", values: [16, 8] },
    frames: ([depth, length]) => {
      const x = [2, 3, 4, 5, 6],
        y = [18, 15, 14, 15, 18];
      const five = central(x, y),
        six = central([...x, depth], [...y, length]);
      const r = six.r!,
        delta = r - five.r!;
      const scatter = [
        trace("前五塘", dots(x, y), "blue", "dots"),
        trace("第六塘", [[depth, length]], "orange", "dots"),
      ];
      return [
        {
          title: "先看前五个点怎样弯",
          why: "一个点代表一座池塘，先从左到右读图。两端池塘的平均鱼长都高于中间，同样大小的正负乘积会抵消，直线相关可能看漏这种弯曲。",
          math: [tex`\bar x_5=4,\quad \bar y_5=16`, tex`SP_5=-4+1+0-1+4=0`],
          result: `前五塘的 r 是 0，但中间水深 4 分米时鱼长均值最低。第六塘的水深是 ${depth} 分米，超出原来的 2 到 6 分米范围。`,
          figure: plot(
            "只用蓝点看原来的形状，橙点标出准备加入的池塘。",
            "塘均水深（分米）",
            "塘均鱼长（厘米）",
            scatter,
          ),
        },
        {
          title: "添一行，旧点也要换原点",
          why: "把新点到旧中心的两个差记作 U、V。均值各移动差的六分之一。旧离差和为零，五个旧点合计多出 5 份三十六分之一的 UV，新点贡献其中的 25 份。",
          math: [
            tex`\bar x_6=\frac{20+${depth}}6,\quad\bar y_6=\frac{80+${length}}6`,
            tex`U=${depth}-4,\quad V=${length}-16`,
            tex`SP_6-SP_5=\frac{5+25}{36}UV=\frac56 UV`,
          ],
          result: `新中心约为（${f(six.xm)}，${f(six.ym)}）。前五塘贡献约 ${f(sum(six.uv.slice(0, 5)))}，第六塘贡献约 ${f(six.uv[5])}，合计约 ${f(six.xy)}。`,
          figure: bars(
            "各条是重新定中心后的离差乘积，单位为分米·厘米。看最后一条与前五条的相对大小。",
            six.uv.map((v, i) => row(`第 ${i + 1} 塘`, v, i === 5 ? "orange" : "blue", f(v))),
          ),
        },
        {
          title: "量出系数对单点的敏感性",
          why: "两次都按各自样本的两个平方和来标准化。横向孤立的塘若在纵向也离中心很远，会同时改变分子和分母。暂时取下只为比较，仍应核实真实记录。",
          math: [tex`r_6=\frac{SP_6}{\sqrt{SS_{x,6}SS_{y,6}}}`, tex`r_6-r_5\approx${f(delta, 5)}`],
          result: `五塘为 0，六塘约为 ${f(r, 5)}。${r === 0 ? "新塘的鱼长正好在原中心，乘积和仍为零。" : "直线相关的方向由新增这一座池塘决定。"}应同时展示两次结果。`,
          figure: table(
            "横纵两列的中心和尺度都按该行的池塘数重新计算。",
            ["塘数", "水深平方和", "鱼长平方和", "乘积和", "r"],
            [five, six].map((s, i) => [
              5 + i,
              f(s.xx),
              f(s.yy),
              f(s.xy),
              cell(f(s.r!, 5), i === 1 ? "orange" : "blue"),
            ]),
          ),
        },
        {
          title: "把结论限定在池塘层面",
          why: "池塘均值之间的关系不提供同一池塘里每条鱼的水深与体长。鱼种或饲养条件也可能同时影响两项均值，比较池塘不能直接推断加深水位的效果。",
          math: tex`n_{\rm pond}=6`,
          result: `这六座塘的两个均值${r > 0 ? "呈正向线性关联" : r < 0 ? "呈负向线性关联" : "的线性相关为零"}。第六塘只多提供一对汇总值，不能据此说明深处的每条鱼怎样长。`,
          figure: table(
            "第六塘记录了两个均值，个体配对与干预前后的比较仍然缺失。",
            ["观察对象", "水深", "鱼长"],
            [
              ["第六塘均值", `${depth} 分米`, `${length} 厘米`],
              ["单条鱼", "未记录", "未记录"],
              ["改变水位后", "未观察", "未观察"],
            ],
          ),
        },
      ];
    },
    check: {
      question: "按农场汇总时，人均培训时数越多的农场，平均单产往往越高。可以据此写下哪一句？",
      answers: ["每位参加者都能增产", "这些农场的两个均值正向关联", "扩大农场数就能证明因果"],
      correct: 1,
      feedback: [
        "没有记录到每位参加者的时数与其产量，不能把组间结论套到个人。",
        "保留了农场这个观察单位，也没有把一起变化说成干预的效果。",
        "更多农场能提供更多观测，不能自动排除设备、管理等共同影响。",
      ],
    },
  },
  "C11-U08": {
    block: 1,
    title: "把两条回归线画在同一张图上",
    setup:
      "先看七对牧草读数，再换成反序、两端高或完全贴线的假设数据。切换给定量和氮含量单位，看看两个方向的斜率相乘留下什么。",
    controls: [
      pick("配对情形", ["牧草原值", "干重反序", "两端高", "完全贴线"]),
      pick("给定的量", ["氮含量", "干重"]),
      pick("氮含量单位", ["克/千克", "毫克/千克"]),
    ],
    compare: { label: "干重反序，反向估计", values: [1, 1, 0] },
    frames: ([condition, inverse, mg]) => {
      const baseX = condition === 2 ? [1, 2, 3, 4, 5] : grass.x;
      const y = [grass.y, [...grass.y].reverse(), [6, 3, 2, 3, 6], baseX.map((v) => 1 + 2 * v)][condition];
      const scale = mg ? 1000 : 1,
        unit = mg ? "毫克/千克" : "克/千克";
      const x = baseX.map((v) => v * scale);
      const fwd = regression(x, y)!,
        back = regression(y, x)!;
      const { xm, ym, xx, yy, xy } = fwd,
        r = fwd.r!,
        prod = fwd.b * back.b;
      const minX = Math.min(...x),
        maxX = Math.max(...x),
        minY = Math.min(...y),
        maxY = Math.max(...y);
      const reverse: Pair[] = [minY, maxY]
        .map((v): Pair => [back.a + back.b * v, v])
        .sort((a, b) => a[0] - b[0]);
      const xTitle = `氮（${unit}）`,
        yTitle = "干重（百克/平方米）";
      const both = [
        trace(
          "给氮估干重",
          [
            [minX, fwd.a + fwd.b * minX],
            [maxX, fwd.a + fwd.b * maxX],
          ],
          "green",
        ),
        trace("给干重估氮", reverse, "purple"),
        trace("实测点", dots(x, y), "blue", "dots"),
      ];
      const endpoint: Pair = inverse ? [back.fitted[0], y[0]] : [x[0], fwd.fitted[0]];
      const E = inverse ? back.resid[0] : fwd.resid[0];
      const byX = regression(baseX, y)!,
        byY = regression(y, baseX)!;
      return [
        {
          title: "固定坐标轴，只换预测方向",
          why: "图上横轴始终是氮含量，纵轴始终是干重。给定氮时量竖直残差，给定干重时量水平残差。每条线只让自己方向的一组残差平方和最小。",
          math: inverse
            ? tex`e_{x,1}=x_1-\hat x_1\approx${f(E, 5)}`
            : tex`e_{y,1}=y_1-\hat y_1\approx${f(E, 5)}`,
          result: `第一块地的${inverse ? "水平" : "竖直"}残差约为 ${f(E, 5)} ${inverse ? unit : "百克/平方米"}。${condition === 3 ? "两线重合，误差段缩到一个点。" : `从${inverse ? "紫" : "绿"}线上的拟合位置走向蓝点，就得到这段带符号的差。`}`,
          figure: plot("橙段只核对第一块地。读紫线时沿水平方向找对应的氮含量。", xTitle, yTitle, [
            ...both,
            trace("第一块的差", [endpoint, [x[0], y[0]]], "orange", "both"),
          ]),
        },
        {
          title: "同一个乘积和，两个分母",
          why: "两次拟合用同一批点，逐行把两个离差相乘，顺序对调也不改变和。已知谁，就用谁的离均差平方和作分母。竖线后的字母指给定量。",
          math: [
            tex`b_{y|x}=\frac{SP_{xy}}{SS_x}\approx${f(fwd.b, 7)}`,
            tex`b_{x|y}=\frac{SP_{xy}}{SS_y}\approx${f(back.b, 6)}`,
          ],
          result: `乘积和为 ${f(xy, 5)}。${inverse ? `给定干重，每多 1 百克/平方米，拟合氮含量改变约 ${f(back.b, 6)} ${unit}。` : `给定氮含量，每多 1 ${unit}，拟合干重改变约 ${f(fwd.b, 7)} 百克/平方米。`}`,
          figure: table(
            "两个方向都用当前的一批点。着色行是所选估计方向。",
            ["已知", "估计", "乘积和", "分母", "斜率"],
            [
              [cell("氮", inverse ? "gray" : "green"), "干重", f(xy), f(xx), f(fwd.b, 7)],
              [cell("干重", inverse ? "purple" : "gray"), "氮", f(xy), f(yy, 6), f(back.b, 6)],
            ],
            { index: 1 },
          ),
        },
        {
          title: "两条线都穿过中心",
          why: "含截距的最小二乘线经过两个均值组成的点。紫线用 y 的变化来估 x，要在原坐标中画它，就先选 y，再算对应的横坐标，避免把反向斜率当成图上的竖向斜率。",
          math: [tex`\hat y-\bar y=b_{y|x}(x-\bar x)`, tex`\hat x-\bar x=b_{x|y}(y-\bar y)`],
          result: `两线都过（${f(xm)}，${f(ym, 5)}）。${r === 0 ? "两种预测都只报各自响应的均值，绿线水平，紫线竖直。" : condition === 3 ? "所有点严格共线，两条线在观测范围内重合。" : "离开均值点，两条线给出的对应位置通常不同。"}`,
          figure: plot("橙点为共同的均值点。两线都用各自给定量的观测范围作图。", xTitle, yTitle, [
            ...both,
            trace("均值点", [[xm, ym]], "orange", "dots"),
          ]),
        },
        {
          title: "相乘消掉单位，开方找回方向",
          why: "两条斜率的单位互相抵消。分子变成乘积和的平方，分母是两列平方和的乘积，正好是 Pearson 相关的平方。斜率非零时两者同号，开方后按任一斜率补回方向。",
          math: [
            tex`b_{y|x}b_{x|y}=\frac{SP_{xy}^2}{SS_xSS_y}=r^2`,
            tex`r=\operatorname{sgn}(b_{y|x})\sqrt{r^2}`,
          ],
          result: `斜率乘积约 ${f(prod, 6)}，r 约 ${f(r, 6)}。${r === 0 ? "两个斜率都是零，不能取倒数。" : condition === 3 ? "乘积为 1，这时两个斜率才互为倒数。" : "乘积小于 1，不能用一条线移项代替反向拟合。"}`,
          figure: table(
            "先用未舍入的斜率相乘。还原符号时不能用秩相关替代原值相关。",
            ["斜率乘积", "平方根", "带符号的 r"],
            [[f(prod, 6), f(Math.sqrt(prod), 6), cell(f(r, 6), signTone(r))]],
          ),
        },
        {
          title: "把克换成毫克再核对",
          why: "氮读数乘 1000，乘积和只放大 1000 倍，氮的平方和放大一百万倍。给氮估干重的斜率缩小为千分之一，反向斜率放大千倍。",
          math: [tex`x'=1000x`, tex`b_{y|x'}=\frac{b_{y|x}}{1000},\quad b_{x'|y}=1000b_{x|y}`],
          result: `目前氮含量用${unit}，两条斜率约 ${f(fwd.b, 7)} 和 ${f(back.b, 6)}。换单位前后 r 都约为 ${f(r, 6)}，相关强度与方向没有变化。`,
          figure: table(
            "两行表示同一批数据，读第二列看每单位氮的变化，第三列看反向变化。",
            ["氮单位", "给氮估干重", "给干重估氮", "r"],
            [1, 1000].map((c) => [
              cell(c === 1 ? "克/千克" : "毫克/千克", c === scale ? "green" : "gray"),
              f(byX.b / c, 7),
              f(byY.b * c, 6),
              f(byX.r!, 6),
            ]),
            { index: 2 },
          ),
        },
      ];
    },
    check: {
      question: "一批种子的双向带截距回归斜率分别为 −2 和 −0.125。两列均有变化，原值 Pearson 相关是多少？",
      answers: ["−0.25", "0.5", "−0.5"],
      correct: 2,
      feedback: [
        "两条斜率相乘得到的是相关的平方 0.25，还需开平方才得到大小。",
        "开方得到 0.5 是绝对值。两条斜率都为负，相关也应为负。",
        "乘积是 0.25，开方得到 0.5，再由负斜率恢复负号。",
      ],
    },
  },
} satisfies Guides;
