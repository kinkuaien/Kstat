import {
  binomialPMF,
  choose,
  decision,
  distribution,
  exactBinomial,
  fmt,
  mean,
  normalPDF,
  pct,
  seq,
  square,
  sum,
  zCDF,
} from "../stats.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import type { Figure, Guides, Trace } from "./types.ts";
import type { Tail } from "../stats.ts";

const directions: Tail[] = ["左尾", "双尾", "右尾"];
const questions = ["是否降低", "有无变化", "是否升高"];
const levels = [0.01, 0.05, 0.1];
const alphaChoice = (index = 1) => pick("显著性水平", ["1%", "5%", "10%"], index);
const graphPoints = (lo: number, hi: number, f: (x: number) => number): [number, number][] =>
  seq(181).map((j) => {
    const x = lo + ((hi - lo) * j) / 180;
    return [x, f(x)];
  });
function meanTails(kind: "z" | "t", df: number, i: number, obs: number, caption: string): Figure {
  const law = distribution(kind, df);
  const left = i === 1 ? -Math.abs(obs) : obs,
    right = i === 1 ? Math.abs(obs) : obs;
  const edge = Math.max(4.5, Math.abs(obs) + 1);
  const series: Trace[] = [];
  if (i !== 2)
    series.push({ label: "左侧面积", mode: "area", tone: "blue", points: graphPoints(-edge, left, law.pdf) });
  if (i !== 0)
    series.push({ label: "右侧面积", mode: "area", tone: "orange", points: graphPoints(right, edge, law.pdf) });
  series.push({
    label: kind === "z" ? "标准正态" : `t（${df}）`,
    tone: "purple",
    points: graphPoints(-edge, edge, law.pdf),
  });
  return {
    kind: "plot",
    caption,
    x: kind,
    y: "概率密度",
    xlim: [-edge, edge],
    series,
    marks:
      i === 1 && obs !== 0
        ? [row("左界", left, "blue", fmt(left, 4)), row("右界", right, "orange", fmt(right, 4))]
        : [row("观察值", obs, "purple", fmt(obs, 4))],
  };
}

export default {
  "C07-U01": {
    block: 1,
    title: "已知总体波动，先选尾再算 z",
    setup:
      "按两道胆固醇例题给出的基准、已知总体标准差和样本量做比较，假设独立取样且均值可用正态模型描述。先选研究问题，再调整样本均值，看看同一个 z 怎样得到不同的尾面积。",
    controls: [
      pick("比较对象", ["居民样本", "儿童样本"]),
      pick("预设问题", questions, 1),
      dial("均值比原例增减", -14, 4, 1, 0, "mg/dL"),
    ],
    compare: { label: "儿童样本问是否升高", values: [1, 2, 0] },
    frames: ([group, i, change]) => {
      const [ref, sd, n, base] = group ? [175, 18, 10, 186] : [190, 25, 100, 193],
        x = base + change,
        e = sd / Math.sqrt(n),
        d = x - ref,
        z = d / e;
      const tail = directions[i],
        { p, lo, hi } = decision("z", z, 0.05, tail),
        t = decision("t", z, 0.05, tail, n - 1),
        reject = p < 0.05;
      const h0 = [tex`\ge`, "=", tex`\le`][i],
        h1 = ["<", tex`\ne`, ">"][i];
      const formula = [tex`\Phi(z)`, tex`2\Phi(-|z|)`, tex`1-\Phi(z)`][i];
      const limit = i === 1 ? `±${fmt(hi!, 4)}` : fmt((lo ?? hi)!, 4);
      return [
        {
          title: "把总体和问题一起选定",
          why: "μ 指所选人群的总体均值，基准按固定数处理。是否变化要留两端，降低或升高只留事先指定的一端。单尾检验按零假设等号边界计算。",
          math: tex`H_0:\mu${h0}${ref},\qquad H_1:\mu${h1}${ref}`,
          result: `以 ${ref} mg/dL 为基准，问${questions[i]}，选${tail}。${group ? "只有 10 人，尤其要核对总体近似正态和标准差适用的前提。" : "沿用历史标准差，前提是它仍适用于所研究的人群。"}`,
          figure: table(
            "基准与标准差的单位都是 mg/dL，两者作用不同。",
            ["人群", "基准", "已知 σ", "样本量"],
            [[group ? "儿童" : "居民", ref, cell(sd, "blue"), n]],
          ),
        },
        {
          title: "把个体标准差换成均值标准差",
          why: "独立使总和的方差为个体方差的 n 倍。取平均又让方差除以 n²，最后开方才是均值的标准误。这里的 σ 事先已知。",
          math: [
            tex`\operatorname{Var}(\bar X)=\sigma^2/n`,
            tex`e=\frac{${sd}}{\sqrt{${n}}}\approx ${fmt(e, 6)}`,
          ],
          result: `个体标准差 ${sd} mg/dL，${n} 人均值的标准误约 ${fmt(e, 5)} mg/dL。后一个数才用来衡量平均数的偏离。`,
          figure: bars("上面量个体分散，下面量多次抽样所得均值的分散。", [
            row("个体标准差", sd, "blue"),
            row("均值标准误", e, "green", fmt(e, 5)),
          ]),
        },
        {
          title: "观察点离基准几个标准误",
          why: "样本均值减假设值保留方向，再除以正的标准误。基准成立时，若总体正态，这个差服从标准正态。若总体明显偏斜，要先判断样本量是否足以支持近似。",
          math: tex`z=\frac{${x}-${ref}}{${sd}/\sqrt{${n}}}\approx ${fmt(z, 6)}`,
          result: `样本平均 ${x} mg/dL，减基准得 ${d} mg/dL。观察点 z 约 ${fmt(z, 5)}，${reject ? "已越过" : "未越过"}${tail} 5% 临界位置 ${limit}。`,
          figure: line(
            "紫点由样本给出，门槛由预定的 5% 和尾向给出。",
            -4.9,
            4.9,
            [row("观察 z", z, "purple", fmt(z, 5))],
            [
              ...(lo === null ? [] : [row("左门槛", lo, "blue", fmt(lo, 4))]),
              ...(hi === null ? [] : [row("右门槛", hi, "orange", fmt(hi, 4))]),
            ],
          ),
        },
        {
          title: "按预定方向计算 P 值",
          why:
            i === 1
              ? "双尾把离零点至少同样远的两端都算上。标准正态曲线左右对称，所以把负的绝对值以左的面积乘二。"
              : "Φ 是从标准正态曲线最左端开始量的面积。左尾直接读它，右尾用一减去它。即使观察方向相反，也不能临时改选较小的尾。",
          math: tex`P=${formula}\approx ${fmt(p, 7)}`,
          result: `在均值为 ${ref} 的前提下，得到这样或更极端结果的概率约 ${fmt(p, 7)}。按 5% 水平${reject ? "拒绝" : "未拒绝"} H₀，${reject ? "样本支持" : "证据不足以支持"}该总体均值${["降低", "发生变化", "升高"][i]}。`,
          figure: meanTails("z", n - 1, i, z, "阴影表示观察到的 P 值，按事先约定的方向一直延伸到尾部。"),
        },
        {
          title: "如果标准差也来自样本",
          why: "换个前提，若同一个数只是样本标准差，分母也随抽样变动。独立正态条件下应按自由度 n−1 的 t 分布查尾，不能仅凭样本大就声称 σ 已知。",
          math: [
            tex`T=\frac{\bar X-\mu_0}{S/\sqrt n}\sim t_{${n - 1}}\quad(\mu=\mu_0)`,
            tex`P_z\approx ${fmt(p, 7)},\quad P_t\approx ${fmt(t.p, 7)}`,
          ],
          result: `两种前提下算出的标准化差数值相同。若只知道样本标准差，P 约 ${fmt(t.p, 7)}，按 5% 水平${t.p < 0.05 ? "拒绝" : "未拒绝"} H₀。本题已知的是总体标准差，应读 z 行。`,
          figure: table(
            "只换标准差的来源，保留观察差、数值和尾向。",
            ["条件", "参照分布", "P 约值", "决定"],
            [
              ["总体已知", cell("z"), fmt(p, 7), reject ? "拒绝" : "未拒绝"],
              ["样本估计", `t（${n - 1}）`, fmt(t.p, 7), t.p < 0.05 ? "拒绝" : "未拒绝"],
            ],
          ),
        },
      ];
    },
    check: {
      question: "独立从正态总体取 12 个观察，已知总体标准差为 5。事先问总体平均数与基准有无变化，选什么检验？",
      answers: ["右尾 z", "双尾 z", "双尾 t"],
      correct: 1,
      feedback: [
        "有无变化包含两个方向，右尾会漏掉降低。",
        "正态模型且总体标准差已知，双尾 z 同时考虑升高和降低。",
        "样本少不会自动要求 t，这里不需要从样本估计总体标准差。",
      ],
    },
  },
  "C07-U02": {
    block: 2,
    title: "用十株苗高做右尾 t 检验",
    setup:
      "十株苗独立取自正态总体，总体标准差未知，原题问平均苗高能否超过 1.60 米。修改第二株的读数或预定水平，看看一株变高时，支持平均数升高的证据是否一定更强。",
    controls: [dial("第二株苗高", 1.5, 1.9, 0.01, 1.77, "米"), alphaChoice(0)],
    compare: { label: "第二株增高到 1.86 米", values: [1.86, 0] },
    frames: ([height, j]) => {
      const data = [1.69, height, 1.64, 1.59, 1.63, 1.59, 1.58, 1.68, 1.69, 1.69],
        x = mean(data),
        A = sum(data.map((v) => square(v - x))),
        s2 = A / 9,
        s = Math.sqrt(s2),
        e = s / Math.sqrt(10),
        t = (x - 1.6) / e;
      const alpha = levels[j],
        { p, hi } = decision("t", t, alpha, "右尾", 9),
        below = data.filter((v) => v < 1.6).length,
        reject = p < alpha;
      return [
        {
          title: "逐项相加，先核对均值",
          why: "十株都是独立观察，重复出现的 1.69 也要逐株计入。合计再除以十得到样本均值，后面每一个离差都要用它。",
          math: tex`\bar x=\frac{${fmt(sum(data), 2)}}{10}=${fmt(x, 3)}`,
          result: `十个数合计 ${fmt(sum(data), 2)} 米，平均 ${fmt(x, 3)} 米。${height === 1.77 ? "原页文字的 1.665 米与合计不符，下方算式采用的 1.655 米可以复算。" : "当前已改变第二株，均值和离差都要跟着重算。"}`,
          figure: tiles(
            "按行依次是第 1 至第 10 株，紫色格可以调整，单位为米。",
            5,
            data.map((v, k) => cell(v.toFixed(2), k === 1 ? "purple" : "gray")),
          ),
        },
        {
          title: "先有平方单位，再开根号",
          why: "各株减去刚算出的均值，离差和为零，只剩九个自由度。离差平方和除以九得到方差，开平方才得到与苗高同单位的标准差。",
          math: [
            tex`s^2=\frac{\sum_i(x_i-\bar x)^2}{9}\approx ${fmt(s2, 8)}`,
            tex`s=\sqrt{s^2}\approx ${fmt(s, 8)}`,
          ],
          result: `平方和为 ${fmt(A, 6)} 平方米。样本标准差约 ${fmt(s, 6)} 米。第二株贡献约 ${fmt(square(height - x), 6)} 平方米。单株离中心很远时，也要留意小样本对异常值的敏感性。`,
          figure: bars(
            "一条代表一株对离差平方和的贡献，单位为平方米。",
            data.map((v, k) =>
              row(`第 ${k + 1} 株`, square(v - x), k === 1 ? "purple" : "gray", fmt(square(v - x), 6)),
            ),
          ),
        },
        {
          title: "把平均高度的差换成 t",
          why: "标准差量单株波动，除以 √10 才是均值的估计标准误。用样本平均数减去零假设边界 1.60 米，再用这个会随样本变化的标准误相除。",
          math: [
            tex`e=s/\sqrt{10}\approx ${fmt(e, 8)}`,
            tex`t=\frac{${fmt(x, 3)}-1.60}{e}\approx ${fmt(t, 6)}`,
          ],
          result: `平均高出 ${fmt(x - 1.6, 3)} 米，相当于约 ${fmt(t, 5)} 个估计标准误。均值升高的同时，若标准误增得更快，t 反而会变小。`,
          figure: table(
            "分子和分母都用米，相除后 t 没有单位。",
            ["均值差", "估计标准误", "观察 t"],
            [[fmt(x - 1.6, 3), fmt(e, 8), cell(fmt(t, 6), "purple")]],
          ),
        },
        {
          title: "在自由度为 9 的 t 曲线上读右尾",
          why: "预先检验总体均值是否超过 1.60 米，等号放入零假设。假定边界成立，独立正态样本给出自由度九的 t 分布，P 从观察点向右累计。",
          math: [tex`H_0:\mu\le 1.60,\quad H_1:\mu>1.60`, tex`P=\Pr(T_9\ge t)\approx ${fmt(p, 7)}`],
          result: `右尾面积约 ${fmt(p, 7)}。用 t 曲线查得 ${pct(alpha)} 门槛约 ${fmt(hi!, 5)}，观察 t ${reject ? "超过" : "没有超过"}这条线。`,
          figure: meanTails("t", 9, 2, t, "阴影从观察 t 开始。调整显著性水平不改变这块面积。"),
        },
        {
          title: "把平均达标和逐株达标分开",
          why: "检验的主语是总体平均数。单株是否达到 1.60 米可以直接数，不能由平均数的检验代替，也不能用单株达标率去回答均值问题。",
          math: tex`P\ ${reject ? "<" : ">"}\ ${alpha}`,
          result: `在 ${pct(alpha)} 水平${reject ? "拒绝" : "未拒绝"} H₀，${reject ? "有" : "没有"}足够证据支持平均苗高超过 1.60 米。实测十株中仍有 ${below} 株低于标准。`,
          figure: line(
            "点是单株高度，低于标准的点标橙色，重复读数各记一次。",
            1.45,
            1.95,
            data.map((v, k) => row(`第 ${k + 1} 株`, v, v < 1.6 ? "orange" : "green", fmt(v, 2))),
            [row("标准", 1.6, "gray", "1.60"), row("样本均值", x, "purple", fmt(x, 3))],
          ),
        },
      ];
    },
    check: {
      question:
        "独立测量六根枝条，假设长度正态且总体方差未知。单样本 t 检验支持总体平均超过 20 厘米，能断定什么？",
      answers: ["六根都超过 20 厘米", "所有枝条都超过 20 厘米", "证据针对总体平均长度"],
      correct: 2,
      feedback: [
        "样本中是否每根都超过标准需要逐个核对原始读数。",
        "平均数超过门槛时，个体仍可能低于门槛。",
        "检验比较的是 μ 与 20，个体达标概率是另一个问题。",
      ],
    },
  },
  "C07-U03": {
    block: 2,
    title: "从第几根概率柱开始加",
    setup:
      "在相同条件下独立观察 13 粒种子是否发芽，和 20% 的基准发芽率比较。改变发芽粒数和事先选定的尾向，检查少算观察到的那一项会怎样。",
    controls: [dial("发芽粒数", 0, 13, 1, 5, "粒"), pick("预定问题", ["是否更高", "是否更低"]), alphaChoice(0)],
    compare: { label: "同样 5 粒，水平取 5%", values: [5, 0, 1] },
    frames: ([x, left, i]) => {
      const n = 13,
        p0 = 0.2,
        alpha = levels[i],
        mass = binomialPMF(x, n, p0),
        prob = seq(n + 1).map((k) => binomialPMF(k, n, p0)),
        included = (k: number) => (left ? k <= x : k >= x);
      const p = exactBinomial(x, n, p0, left ? "左尾" : "右尾"),
        beyond = sum(prob.filter((_, k) => included(k) && k !== x).concat(0)),
        reject = p < alpha;
      // All possible probabilities here have a terminating decimal expansion with at most 13 places.
      const exact = (v: number) => v.toFixed(13).replace(/\.?0+$/, "");
      const event = left ? tex`X\le ${x}` : tex`X\ge ${x}`,
        complement = left ? tex`X\ge ${x + 1}` : tex`X\le ${x - 1}`;
      return [
        {
          title: "先锁定分母和基准概率",
          why: "每粒种子只有发芽和未发芽两种结果，假定独立且成功率相同。用全部 13 粒作分母估计样本比率，检验分布则按零假设边界 0.2 计算。",
          math: [tex`\hat p=${x}/13\approx ${fmt(x / 13, 5)}`, tex`X\sim\mathrm{Bin}(13,0.2)\quad(p=p_0)`],
          result: `观察到 ${x} 粒发芽，样本比率约 ${pct(x / 13, 2)}。基准下期望只有 2.6 粒，直接算二项概率可以避开小计数的正态近似误差。`,
          figure: {
            kind: "parts",
            max: 13,
            caption: "第一条分实际粒数，第二条给基准下多次试验的平均粒数。",
            rows: [
              {
                label: "这一次",
                parts: [row("发芽", x, "green"), row("未发芽", 13 - x, "gray")].filter((r) => r.value > 0),
              },
              { label: "基准期望", parts: [row("发芽", 2.6, "blue"), row("未发芽", 10.4, "gray")] },
            ],
          },
        },
        {
          title: "先求恰好这一个次数",
          why: "固定哪几粒发芽后，按独立性把各粒的概率相乘。还要数出选哪些位置能发芽，所有这样的结果互斥，所以再乘组合数。",
          math: tex`\Pr_{0.2}(X=${x})=\binom{13}{${x}}0.2^{${x}}0.8^{${13 - x}}`,
          result: `从 13 粒中选 ${x} 粒共有 ${choose(n, x)} 种位置组合。恰好 ${x} 粒的概率为 ${exact(mass)}，只对应观察到的这一项。`,
          figure: table(
            "改变发芽种子的位置，不会改变两类因子的个数。",
            ["发芽因子数", "未发芽因子数", "组合数"],
            [[cell(x, "green"), 13 - x, cell(choose(n, x), "purple")]],
          ),
        },
        {
          title: "连同观察柱一起涂满尾部",
          why: left
            ? "事先问发芽率是否更低，次数越小越支持备择。把零到观察次数全部计入，补事件从下一个整数才开始。"
            : "事先问发芽率是否更高，次数越大越支持备择。把观察次数到十三都计入，补事件在观察次数前一个整数结束。",
          math: [tex`P=\Pr_{0.2}(${event})`, tex`P=1-\Pr_{0.2}(${complement})`],
          result: `求${left ? "至多" : "至少"} ${x} 粒的概率，包含 ${left ? x + 1 : 14 - x} 项。${p === 1 ? "尾部已经包含全部可能次数。" : `也可从 1 中扣掉${left ? `至少 ${x + 1} 粒` : `至多 ${x - 1} 粒`}的部分。`}`,
          figure: bars(
            "从紫色的观察柱开始累加，有橙色柱就一起加，灰色柱排除。",
            prob.map((v, k) =>
              row(
                `${k} 粒`,
                v,
                k === x ? "purple" : included(k) ? "orange" : "gray",
                v < 0.000001 ? exact(v) : fmt(v, 6),
              ),
            ),
          ),
        },
        {
          title: "查出少加一根柱的代价",
          why: "P 值把本次一样极端的情况也算进去。对离散次数，恰好一个数有正的概率，遗漏观察柱甚至可能改变是否拒绝的判断。",
          math: tex`P=\sum_{k=${left ? 0 : x}}^{${left ? x : n}}\Pr_{0.2}(X=k)=${exact(p)}`,
          result: `只加严格更极端的项得 ${exact(beyond)}，补上观察柱后得 ${exact(p)}。按 ${pct(alpha)} 水平，${reject ? "有" : "没有"}足够证据支持发芽率${left ? "低于" : "高于"} 20%。${beyond < alpha !== reject ? "漏算这根柱会反转决定。" : ""}`,
          figure: table(
            "两部分相加得到完整 P 值，比较时用完整精度。",
            ["部分", "概率"],
            [
              ["恰好", cell(exact(mass), "purple")],
              ["更极端", cell(exact(beyond), "orange")],
              ["合计", cell(exact(p))],
            ],
          ),
        },
      ];
    },
    check: {
      question: "固定试验次数，事先只问次品率是否更低。本次发现 3 个次品，哪一项是所需的精确左尾概率？",
      answers: ["至多 2 个", "恰好 3 个", "至多 3 个"],
      correct: 2,
      feedback: [
        "这样会遗漏本次恰好 3 个次品的概率。",
        "这只数了一个取值，遗漏了更少的 0、1、2 个。",
        "从 0 到 3 都要加上，等价于一减去至少 4 个的概率。",
      ],
    },
  },
  "C07-U04": {
    block: 2,
    title: "从哪边切，才能保留一整格",
    setup:
      "100 枚种蛋独立孵化，假定每枚孵化率相同，基准为 80%。先定检验方向，再改孵化数，用精确二项概率核对半格应向哪边移。",
    controls: [pick("事先要问", ["是否高于 80%", "是否低于 80%"]), dial("孵出枚数", 70, 90, 1, 78, "枚")],
    compare: { label: "87 枚时比较两种判断", values: [0, 87] },
    frames: ([left, x]) => {
      const tail = left ? "左尾" : "右尾",
        edge = left ? x + 0.5 : x - 0.5,
        wrong = left ? x - 0.5 : x + 0.5,
        sign = left ? 1 : -1;
      const z = (edge - 80) / 4,
        p = zCDF(sign * z),
        other = zCDF((sign * (wrong - 80)) / 4),
        exact = exactBinomial(x, 100, 0.8, tail),
        event = left ? tex`X\le ${x}` : tex`X\ge ${x}`;
      const binned: [number, number][] = [];
      for (let k = 61; k <= 100; k++) {
        const mass = binomialPMF(k, 100, 0.8);
        binned.push([k - 0.5, mass], [k + 0.5, mass]);
      }
      const approxReject = p < 0.05,
        exactReject = exact < 0.05;
      return [
        {
          title: "先看两类期望数",
          why: "检验按零假设边界 0.8 计算。每枚孵化与否记成一和零，孵出总数服从二项分布。两类期望数都大于 5，较小的不到 30，按课件用带校正的正态近似。",
          math: [tex`E_0(X)=100\times0.8=80`, tex`\sigma_X=\sqrt{100\times0.8\times0.2}=4`],
          result: `基准下期望孵出 80 枚、未孵出 20 枚。观察到 ${x} 枚，实测数减期望得 ${x - 80} 枚。次数标准差为 4 枚，比率标准误为 0.04。`,
          figure: {
            kind: "parts",
            max: 100,
            caption: "基准期望决定近似的尺度，不能改用观察比例算检验标准误。",
            rows: [
              { label: "基准期望", parts: [row("孵出", 80, "blue"), row("未孵出", 20, "gray")] },
              { label: "观察", parts: [row("孵出", x, "green"), row("未孵出", 100 - x, "gray")] },
            ],
          },
        },
        {
          title: "把这一个整数铺成一格",
          why: "离散的一个整数有自己的概率。让它占据左右各半格，整格宽度是一，阶梯的高度就是这一格的概率。正态近似用曲线下同宽的面积代替它。",
          math: [tex`Y\sim N(80,4^2)`, tex`\Pr(X=${x})\approx\Pr(${x - 0.5}<Y<${x + 0.5})`],
          result: `${x} 这一格横跨 ${x - 0.5} 至 ${x + 0.5}，恰好孵出 ${x} 枚的概率约 ${fmt(binomialPMF(x, 100, 0.8), 6)}。带内的整格必须保留。`,
          figure: {
            kind: "plot",
            x: "孵出枚数",
            y: "单位宽度的概率",
            xlim: [60.5, 100.5],
            band: [x - 0.5, x + 0.5],
            caption: "局部放大二项概率阶梯和同均值、同方差的正态曲线 Y。带宽正好一枚。",
            series: [
              { label: "二项阶梯", points: binned, tone: "blue" },
              {
                label: "正态近似",
                points: graphPoints(60.5, 100.5, (t) => normalPDF(t, 80, 4)),
                tone: "purple",
              },
            ],
            marks: [row("观察数", x, "orange")],
          },
        },
        {
          title: "根据事件选切口",
          why: left
            ? "至多包含观察次数及所有更小的整数。最右一格要完整留住，所以切口在观察数右边半格。"
            : "至少包含观察次数及所有更大的整数。最左一格要完整留住，所以切口在观察数左边半格。",
          math: [
            left ? tex`\Pr(${event})\approx\Pr(Y\le ${edge})` : tex`\Pr(${event})\approx\Pr(Y\ge ${edge})`,
            tex`z=\frac{${edge}-80}{4}=${fmt(z, 3)}`,
          ],
          result: `所求是${left ? "至多" : "至少"} ${x} 枚，切口在 ${edge}。换成比率要${left ? "加" : "减"} 0.005。哪怕观察数在期望的另一侧，也要按预定事件选符号。`,
          figure: line(
            "色带沿要保留的方向延伸，观察点两旁的短距离各是半格。",
            x - 2,
            x + 2,
            [row("观察数", x, "purple")],
            [row("切口", edge, "green"), row("另一边", wrong, "orange")],
            left ? [x - 2, edge] : [edge, x + 2],
          ),
        },
        {
          title: "反向移半格，会少算什么",
          why: "Φ 表示标准正态的左侧累计面积。把切口挪到观察格的另一边再取同方向的尾，会漏掉这一整格。切口选错和正态近似本身的误差要分开看。",
          math: left
            ? tex`P_L\approx\Phi(${fmt(z, 3)})\approx ${fmt(p, 6)}`
            : tex`P_R\approx1-\Phi(${fmt(z, 3)})\approx ${fmt(p, 6)}`,
          result: `${x === 78 && !left ? "原页从 78.5 向右量，对应 z 为 −0.375，跳过了第 78 格。" : `若从 ${wrong} 取${tail}，会漏掉 ${x} 这一格。`}正确的半格近似约 ${fmt(p, 6)}，漏格后约 ${fmt(other, 6)}。`,
          figure: table(
            "同一条正态曲线，换切口会改变所近似的整数事件。",
            ["保留事件", "切口", "尾面积约值"],
            [
              [`${left ? "至多" : "至少"} ${x}`, edge, cell(fmt(p, 6))],
              [`${left ? "至多" : "至少"} ${left ? x - 1 : x + 1}`, wrong, cell(fmt(other, 6), "orange")],
            ],
          ),
        },
        {
          title: "用同一事件的精确概率复核",
          why: "直接把二项分布在指定整数上的概率相加，既不需要铺格，也没有正态近似误差。两种方法都按预定的 5% 水平判断，尤其留意靠近门槛的结果。",
          math: tex`P_{\rm exact}=\Pr_{0.8}(${event})\approx ${fmt(exact, 7)}`,
          result: `校正近似${approxReject ? "拒绝" : "未拒绝"} H₀，精确检验${exactReject ? "拒绝" : "未拒绝"} H₀。${approxReject !== exactReject ? "两者跨在 5% 的两边。" : ""}按精确检验，${exactReject ? "有" : "没有"}足够证据支持孵化率${left ? "低于" : "高于"} 80%。${exactReject ? "" : "未拒绝不能证明反方向成立。"}`,
          figure: bars("上两条沿同一尾向计算，第三条给出判断门槛。", [
            row("半格近似", p, "blue", fmt(p, 7)),
            row("精确二项", exact, "green", fmt(exact, 7)),
            row("显著性水平", 0.05, "orange", "0.05"),
          ]),
        },
      ];
    },
    check: {
      question:
        "设 X 是次品数，事前只问次品率会不会升高。观察到 9 个，基准期望为 12 个。近似右尾 X ≥ 9 应从哪儿开始？",
      answers: ["8.5", "9.5", "12"],
      correct: 0,
      feedback: [
        "要保留第 9 格的全部面积，右尾必须从左边界 8.5 开始。",
        "9.5 会跳过第 9 格。观察低于期望不改变预先指定的事件。",
        "12 决定曲线中心，尾部起点取决于这次观察到了多少。",
      ],
    },
  },
  "C07-U05": {
    block: 3,
    title: "方差变了吗，区间和两尾一起看",
    setup:
      "用同一组八个水稻镉含量读数检验总体方差有没有变化，假定独立且来自正态总体。移动假设方差或改变显著性水平，核对卡方临界值、两尾概率和方差区间。",
    controls: [dial("假设方差", 0.04, 0.8, 0.005, 0.065, "（微克/克）²"), alphaChoice()],
    compare: { label: "假设方差增至 0.65", values: [0.65, 1] },
    frames: ([v, j]) => {
      const data = [3.6, 4.2, 4.7, 4.5, 4.2, 4, 3.8, 3.7],
        x = mean(data),
        A = sum(data.map((a) => square(a - x))),
        s2 = A / 7,
        q = A / v,
        alpha = levels[j];
      const law = distribution("χ²", 7),
        a = law.q(alpha / 2),
        b = law.q(1 - alpha / 2),
        left = law.cdf(q),
        right = law.upper(q),
        p = 2 * Math.min(left, right);
      const L = A / b,
        U = A / a,
        range = Math.max(25, q + 3),
        reject = p < alpha,
        inside = v >= L && v <= U;
      return [
        {
          title: "先从八个读数找平方和",
          why: "要比较的是波动大小。每项先减样本均值再平方，正负偏离都能计入。估计中心用去一个自由度，八个离差里只有七个可独立变化。",
          math: [tex`\bar x=32.7/8=4.0875`, tex`A=\sum_{i=1}^8(x_i-\bar x)^2=1.04875`],
          result: `样本方差为平方和除以 7，约 ${fmt(s2, 8)}（微克/克）²。它${s2 > v ? "大于" : "小于"}假设方差 ${fmt(v, 3)}，但方向还不能说明差异显著。`,
          figure: line(
            "每点一个含量读数，单位为微克/克。点离均值越远，对平方和的贡献越大。",
            3.4,
            4.9,
            data.map((a, i) => row(`第 ${i + 1} 项`, a, "green", fmt(a, 1))),
            [row("样本均值", x, "purple", fmt(x, 4))],
          ),
        },
        {
          title: "用假设方差消去单位",
          why: "正态模型下，离差平方和除以真实方差，相当于七个独立标准正态变量的平方和。假定总体方差为给定值，就可用自由度七的卡方分布衡量这个比值。",
          math: [
            tex`H_0:\sigma^2=${fmt(v, 3)},\quad H_1:\sigma^2\ne ${fmt(v, 3)}`,
            tex`q=\frac{7s^2}{\sigma_0^2}=\frac{1.04875}{${fmt(v, 3)}}\approx ${fmt(q, 6)}`,
          ],
          result: `直接除得约 ${fmt(q, 6)}。若先把方差取成 0.150 再乘回 7，结果会变成约 ${fmt((7 * 0.15) / v, 6)}。后续保留原始平方和。`,
          figure: table(
            "比较两种代入，先舍入会改变还原出的平方和。",
            ["采用的数", "平方和", "卡方量约值"],
            [
              ["完整读数", "1.04875", cell(fmt(q, 6))],
              ["先取三位", "1.05000", cell(fmt((7 * 0.15) / v, 6), "orange")],
            ],
          ),
        },
        {
          title: "给左右各留一半风险",
          why: "既要检出方差偏小也要检出方差偏大。卡方量不可能为负，曲线偏斜，须分别查左侧和右侧临界点 a 与 b，不能用一个点的正负号代替两点。",
          math: [tex`\Pr(Q<a)=\Pr(Q>b)=${alpha / 2}`, tex`a\approx ${fmt(a, 6)},\quad b\approx ${fmt(b, 6)}`],
          result: `两尾各占 ${pct(alpha / 2, 2)}。观察点约 ${fmt(q, 5)}，${q < a ? "进入左尾，样本方差偏小" : q > b ? "进入右尾，样本方差偏大" : "处在两道临界线之间"}。`,
          figure: {
            kind: "plot",
            x: "卡方量 Q",
            y: "概率密度",
            xlim: [0, range],
            caption: "两块阴影面积相等，横轴上的临界点无需对称。紫线是本次卡方量。",
            series: [
              { label: "左侧拒绝域", mode: "area", tone: "blue", points: graphPoints(0, a, law.pdf) },
              { label: "右侧拒绝域", mode: "area", tone: "orange", points: graphPoints(b, range, law.pdf) },
              { label: "卡方密度", tone: "gray", points: graphPoints(0, range, law.pdf) },
            ],
            marks: [
              row("小界", a, "blue", fmt(a, 4)),
              row("大界", b, "orange", fmt(b, 4)),
              row("观察", q, "purple", fmt(q, 4)),
            ],
          },
        },
        {
          title: "从观察点找较小的尾面积",
          why: "F₇ 表示自由度七的卡方累计分布。等尾双侧检验比较左右两边哪一侧更小，再配上另一端同样大小的面积。这里配对的是概率，不能把横坐标取相反数。",
          math: [tex`P_2=2\min\{F_7(q),1-F_7(q)\}`, tex`P_2\approx ${fmt(p, 7)}`],
          result: `观察点左侧约 ${fmt(left, 7)}，右侧约 ${fmt(right, 7)}。取${left < right ? "左" : "右"}侧的两倍，双尾 P 约 ${fmt(p, 7)}，按 ${pct(alpha)} 水平${reject ? "拒绝" : "未拒绝"} H₀。`,
          figure: {
            kind: "parts",
            max: 1,
            caption: "两段在观察点处分开。只把较短的一段加倍，不能把整条当成 P 值。",
            rows: [
              {
                label: "观察点两侧",
                parts: [row("左侧", left, "blue", fmt(left, 7)), row("右侧", right, "orange", fmt(right, 7))],
              },
            ],
          },
        },
        {
          title: "解回总体方差，再核对一次",
          why: "把未拒绝条件中的比值分开解。右侧乘回正方差再除以 b，给出下限。左侧同理除以 a，给出上限。分母增大时，商反而变小。",
          math: [tex`a\le\frac{A}{\sigma_0^2}\le b`, tex`\frac{A}{b}\le\sigma_0^2\le\frac{A}{a}`],
          result: `匹配的 ${pct(1 - alpha)} 区间约 [${fmt(L, 6)}, ${fmt(U, 6)}]（微克/克）²。假设值 ${fmt(v, 3)} 在区间${inside ? "内" : "外"}，与双尾检验${inside ? "未拒绝" : "拒绝"}的结果一致。`,
          figure: line(
            "横轴换回方差。数值很接近时，以未舍入的端点判断是否包含假设值。",
            0,
            1.12 * Math.max(U, v),
            [row("假设方差", v, "purple", fmt(v, 3))],
            [row("下限", L, "blue", fmt(L, 6)), row("上限", U, "orange", fmt(U, 6))],
            [L, U],
          ),
        },
      ];
    },
    check: {
      question: "一项等尾双侧方差检验中，观察卡方量左侧面积为 0.018，右侧为 0.982。双尾 P 值是多少？",
      answers: ["0.018", "0.036", "0.982"],
      correct: 1,
      feedback: [
        "只取左侧面积对应寻找方差偏小的单尾问题。",
        "取较小的 0.018，再配上右端同样大的面积，合计 0.036。",
        "右侧大面积包含大量普通结果，用它无法量出两端的极端程度。",
      ],
    },
  },
} satisfies Guides;
