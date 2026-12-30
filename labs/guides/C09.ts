import { binding, sleep, weights } from "../data.ts";
import grid from "../../course/teaching-grid.json" with { type: "json" };
import {
  compare,
  distribution,
  fmt,
  invZ,
  mean,
  oneWay,
  pct,
  sampleVariance,
  seq,
  square,
  sum,
  tQuantile,
} from "../stats.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import type { Guides } from "./types.ts";

const tabulated = grid as Record<string, number[]>;
const names = ["A", "B", "C", "D", "E"];
const study = oneWay(binding);

// Use a readable exponent when a tiny right tail would otherwise round to zero.
function probability(p: number) {
  if (p === 0 || p >= 0.0001) return fmt(p, 6);
  const [base, exponent] = p.toExponential(4).split("e");
  return base + " × 10" + Array.from(exponent, (c) => (c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)])).join("");
}

// Fixed size and order for Tables 9.2, 9.4 and 9.9. Sort copies to leave the course data intact.
const order = seq(binding.length).sort((i, j) => study.centers[j] - study.centers[i]);
const sortedMeans = order.map((i) => study.centers[i]);
const sortedNames = order.map((i) => names[i]);
const pairs = order.flatMap((_, i) =>
  seq(order.length - i - 1).map((offset): [number, number] => [i, i + offset + 1]),
);
const pairNames = pairs.map(([i, j]) => sortedNames[i] + " 与 " + sortedNames[j]);
const methods = ["LSD", "Šidák", "Bonferroni"];

const rangeMethods = ["Tukey", "SNK", "Duncan"];
const common = (a: string, b: string) => [...a].filter((c) => b.includes(c)).join("");

// Only for the five ordered means in Table 9.9, at the two tabulated levels.
// Check enclosing ranges before testing a shorter SNK or Duncan range.
// Give each maximal run with no detected separation its own letter.
function rangeForBinding(method: number, alpha: number) {
  const k = sortedMeans.length,
    s = Math.sqrt(study.msE / 5);
  const critical = (r: number) =>
    tabulated[(method === 2 ? "duncan/" : "q/") + alpha][(method === 0 ? k : r) - 2];
  return { critical, letters: bindingLetters((r) => critical(r) * s, method !== 0) };
}

function bindingLetters(limit: (r: number) => number, stepwise = false) {
  const k = sortedMeans.length;
  const split = seq(k).map(() => seq(k).map(() => false));
  const parentsSplit = (i: number, j: number) =>
    (i === 0 || split[i - 1][j]) && (j === k - 1 || split[i][j + 1]);
  for (let r = k; r >= 2; r--)
    for (let i = 0; i + r <= k; i++) {
      const j = i + r - 1;
      split[i][j] = (!stepwise || parentsSplit(i, j)) && sortedMeans[i] - sortedMeans[j] > limit(r);
    }
  let index = 0;
  const letters = seq(k).map(() => "");
  for (let i = 0; i < k; i++)
    for (let j = i; j < k; j++) {
      if (split[i][j] || !parentsSplit(i, j)) continue;
      const tag = "abcde"[index++];
      for (let t = i; t <= j; t++) letters[t] += tag;
    }
  return letters;
}

const guides: Guides = {
  "C09-U01": {
    block: 1,
    title: "多添一组，会多出几次比较",
    setup:
      "选几种规格的花盆，每种各取四盆，每盆种一株苗并记录株高。改变规格数和组内散布，看逐对比较的次数和总体判断如何变化。",
    controls: [dial("规格数", 3, 5, 1, 5, "组"), dial("组内偏离幅度", 1, 4, 1, 1, "厘米")],
    compare: { label: "五组内部更分散", values: [5, 4] },
    frames: ([k, s]) => {
      const groups = seq(k).map((i) => [-s, 0, 0, s].map((e) => 12 + i + e));
      const a = oneWay(groups),
        pairs = (k * (k - 1)) / 2;
      const risk = 1 - 0.95 ** pairs;
      return [
        {
          title: "问全部，还是只问一对",
          why: "每组四株的样本平均用来估计该规格的总体平均。总体检验问所有总体平均数能否看成相同，指定两组的比较只约束其中两个。",
          math: [tex`H_0\quad \mu_1=\cdots=\mu_{${k}}`, tex`H_{0,12}\quad \mu_1=\mu_2`],
          result: `首尾两组平均相差 ${k - 1} 厘米。各组最矮和最高相距 ${2 * s} 厘米，单看均值排序还无法判断差异是否显著。`,
          figure: table(
            "同一行是同规格的四株，最后一列是样本平均高度。",
            ["规格", "株一", "株二", "株三", "株四", "均值"],
            groups.map((xs, i) => [i + 1, ...xs, cell(a.centers[i])]),
          ),
        },
        {
          title: "只数对角线上方的格",
          why: "一组能和其余各组比较。若从每一组都数一遍，甲与乙和乙与甲就被算了两次，因此要除以二。",
          math: tex`C=\frac{k(k-1)}{2}=\frac{${k}\times${k - 1}}{2}=${pairs}`,
          result: `第一行 ${k - 1} 对，第二行新添 ${k - 2} 对，共 ${pairs} 对。若再添一个规格，光它就要和已有的 ${k} 组各比一次。`,
          figure: tiles(
            "横纵都按规格编号排列。写有两组编号的格子各算一次。",
            k,
            seq(k).flatMap((i) =>
              seq(k).map((j) => (j > i ? cell(`${i + 1}与${j + 1}`) : cell(i === j ? "自身" : "已计", "gray"))),
            ),
          ),
        },
        {
          title: "逐次 5% 并不控制整批",
          why: "先用互相独立、零假设都成立的检验作对照。每次不误报的机会是 95%，相乘得到全部不误报的概率，再用 1 减去它。",
          math: tex`\Pr(V\ge1)=1-0.95^{${pairs}}`,
          result: `若 ${pairs} 次检验相互独立，至少误报一次的概率约 ${pct(risk, 2)}。实际组对会共用同一组苗，不能把这个数直接当成本例的误报率。`,
          figure: {
            kind: "parts",
            caption: "只画独立检验的对照情形，V 表示误报次数。",
            max: 1,
            rows: [
              {
                label: "整批结果",
                parts: [
                  row("零次", 1 - risk, "green", pct(1 - risk, 2)),
                  row("至少一次", risk, "orange", pct(risk, 2)),
                ],
              },
            ],
          },
        },
        {
          title: "用所有组一起估计误差",
          why: "若各组误差独立、正态且方差相同，每组可贡献三个自由度估计共同波动。组间与组内平方和各除以本项自由度得到均方，再用它们的比值 F 作总体检验。",
          math: [tex`df_e=${k}(4-1)=${a.dfE}`, tex`F_c=\frac{MS_t}{MS_e}\approx ${fmt(a.f, 4)}`],
          result: `汇集 ${k} 组有 ${a.dfE} 个误差自由度，只看两组有 6 个。右尾 P 约 ${fmt(a.p, 7)}，5% 水平${a.p! < 0.05 ? "支持至少一对总体均值不同，还要另查具体组对" : "不足以认定总体均值有差异"}。`,
          figure: bars("两条是组间和组内均方，单位为平方厘米。后一条越长，同样的组间差距越难辨认。", [
            row("组间", a.msA),
            row("组内", a.msE, "purple"),
          ]),
        },
      ];
    },
    check: {
      question: "一个试验原有四个独立处理，后来增加第五个。若要做全部两两比较，需在原有基础上增加几对？",
      answers: ["4 对", "5 对", "10 对"],
      correct: 0,
      feedback: [
        "新组与原先每一组各形成一对，原先组对不必再计。",
        "新增组无需同自己比较。",
        "10 是增加后合计的组对数，原来已有 6 对。",
      ],
    },
  },
  "C09-U02": {
    block: 3,
    title: "把一株苗的高度拆成三项",
    setup:
      "三个地点各量三株苗，看看乙地的一株为何高于或低于全体平均。选一株，再将乙地整组平移，比较地点差异和株间差异。",
    controls: [
      pick("乙地第几株", ["第一株", "第二株", "第三株"]),
      dial("乙地全体增减", -6, 6, 3, 0, "厘米"),
      pick("研究的地点", ["只看指定三地", "从多地随机抽取"]),
    ],
    compare: { label: "乙地每株增高 3 厘米", values: [0, 3, 0] },
    frames: ([j, shift, random]) => {
      const sites = ["甲", "乙", "丙"],
        groups = [
          [10, 12, 14],
          [14 + shift, 16 + shift, 18 + shift],
          [13, 14, 15],
        ];
      const { grand, centers } = oneWay(groups);
      const x = groups[1][j],
        m = centers[1],
        effect = m - grand,
        e = x - m;
      return [
        {
          title: "先认出这株属于哪一组",
          why: "一个下标标记地点，另一个标记组内植株。三个地点样本量相同，合并九株求平均，等同于给三个地点的均值各三分之一的权重。",
          math: tex`\bar x=\frac{${centers[0]}+${m}+${centers[2]}}3=${grand}`,
          result: `乙地第 ${j + 1} 株高 ${x} 厘米，整组平均 ${m} 厘米，全体平均 ${grand} 厘米。这三个数都能从表里核对。`,
          figure: table(
            "每行为一个地点，突出选中的植株和所在组均值。",
            ["地点", "株一", "株二", "株三", "平均"],
            groups.map((xs, i) => [
              sites[i],
              ...xs.map((v, t) => (i === 1 && j === t ? cell(v, "orange") : v)),
              i === 1 ? cell(m) : centers[i],
            ]),
          ),
        },
        {
          title: "先从全体走到组平均",
          why: "组平均减总平均，得到样本中的地点效应 a。同一地点的每株都分到相同的一项，它只反映这个组的中心偏了多少。",
          math: tex`a_2=\bar x_{2\cdot}-\bar x=${m}-${grand}=${effect}`,
          result: `乙地的偏移为 ${effect} 厘米，${effect === 0 ? "均值恰等于总平均" : effect > 0 ? "表示高于总平均" : "表示低于总平均"}。${shift === 0 ? "把乙地三株各调高 3 厘米，总平均只会升高 1 厘米。" : `乙地整体改变 ${shift} 厘米时，总平均跟着改变 ${shift / 3} 厘米。`}`,
          figure: bars(
            "三组相对总平均的偏差，等重复时三项之和为零。",
            centers.map((v, i) => row(sites[i] + "地", v - grand, i === 1 ? "green" : "gray")),
          ),
        },
        {
          title: "再从组平均走到这一株",
          why: "把乙地平均当作组均值模型给每株的拟合值。实测值减去拟合值叫残差，既可能来自个体起伏，也可能来自测量波动。",
          math: tex`e_{2,${j + 1}}=x_{2,${j + 1}}-\bar x_{2\cdot}=${x}-${m}=${e}`,
          result: `选中株的残差为 ${e} 厘米。整组增减时点和组均值线一起移动，三个残差始终是 −2、0、2 厘米。`,
          figure: line(
            "横轴是株高，突出选中株。它与乙地均值线的有向距离就是残差。",
            6,
            26,
            groups[1].map((v, t) => row(`第${t + 1}株`, v, t === j ? "orange" : "gray")),
            [row("乙地均值", m)],
          ),
        },
        {
          title: "沿原路把三项加回来",
          why: "把地点效应估计和残差展开，中间的组平均加一次、减一次正好消掉。再加回总平均就还原这株的高度，正负号都要留下。",
          math: [tex`x_{ij}=\bar x+a_i+e_{ij}`, tex`${grand}+(${effect})+(${e})=${x}`],
          result: `总平均加上地点偏移得到 ${m} 厘米，再加残差到实测 ${x} 厘米。这株相对全体的总离差为 ${x - grand} 厘米。`,
          figure: {
            kind: "plot",
            caption: "横轴 1 为全体平均，2 为组平均，3 为实测高度。上坡表示增加，下坡表示减少。",
            x: "位置编号",
            y: "高度（厘米）",
            ylim: [6, 26],
            series: [
              {
                label: "逐项还原",
                mode: "both",
                points: [
                  [1, grand],
                  [2, m],
                  [3, x],
                ],
              },
            ],
          },
        },
        {
          title: "分清样本和总体",
          why: "样本三项可以精确相加。总体模型里的 μ 是基准，α 是地点效应，ε 是看不见的个体误差。地点怎样选、想推广到哪里，决定把效应视作常量还是随机变量。",
          math: [
            tex`X_{ij}=\mu+\alpha_i+\varepsilon_{ij}`,
            random
              ? tex`E(\alpha_i)=0,\quad\operatorname{Var}(\alpha_i)=\sigma_\alpha^2`
              : tex`\alpha_1+\alpha_2+\alpha_3=0`,
          ],
          result: random
            ? `三地是随机抽到的，关心地点间方差。表中 ${effect} 厘米是乙地的样本偏差，不能当成已知的随机效应。`
            : `只问这三个指定地点，比较固定效应。乙地的样本偏差 ${effect} 厘米估计其总体均值偏离三地共同基准的程度。`,
          figure: table(
            "样本行能直接读数，总体行列出需估计或推断的来源。",
            ["层次", "基准", "地点", "个体"],
            [
              ["样本", grand, effect, e],
              ["总体", "总体均值", cell(random ? "随机效应" : "固定效应"), "真实误差"],
            ],
          ),
        },
      ];
    },
    check: {
      question: "甲班平均得分 82，全校平均 78，甲班一名学生得 79 分。按班级均值拟合，这名学生的残差是多少？",
      answers: ["1 分", "4 分", "−3 分"],
      correct: 2,
      feedback: [
        "79 减 78 得到相对全校的总离差，还包含班级差异。",
        "82 减 78 衡量甲班均值相对全校的偏移。",
        "实际 79 分减去本班拟合值 82 分得 −3 分，加上班级偏移 4 分正好是总离差 1 分。",
      ],
    },
  },
  "C09-U03": {
    block: 1,
    title: "交叉项在哪里抵消",
    setup:
      "从表 9.2 的五组结合率中选一个观测，逐个查看该组的五个残差。改动选中读数，看平方和与自由度两道加法是否仍能对上。",
    controls: [
      pick("处理", names),
      dial("组内第几次", 1, 5, 1, 1),
      dial("选中读数增减", -1, 1, 0.5, 0, "个百分点"),
    ],
    compare: { label: "A 组第二次降低一点", values: [0, 2, -1] },
    frames: ([g, j, move]) => {
      const groups = binding.map((xs, i) => xs.map((x, r) => x + (g === i && j === r + 1 ? move : 0)));
      const a = oneWay(groups),
        xs = groups[g],
        x = xs[j - 1],
        m = a.centers[g],
        u = m - a.grand;
      const residuals = xs.map((v) => v - m),
        e = residuals[j - 1],
        cross = residuals.map((v) => 2 * u * v);
      const inside = groups.map((ys, i) => sum(ys.map((v) => square(v - a.centers[i]))));
      const between = a.centers.map((v) => 5 * square(v - a.grand));
      const direct = sum(groups.flat().map((v) => square(v - a.grand)));
      return [
        {
          title: "给总离差找一个中间点",
          why: "总离差从全体平均量到观测点。途中经过组平均，就分成该组共有的偏移 a 和这一次独有的残差 e，两段都要带方向。",
          math: [
            tex`x_{ij}-\bar x=(\bar x_{i\cdot}-\bar x)+(x_{ij}-\bar x_{i\cdot})`,
            tex`${fmt(x - a.grand)}=(${fmt(u)})+(${fmt(e)})`,
          ],
          result: `${move ? "改动后" : "原表中"}，${names[g]} 组第 ${j} 次为 ${fmt(x)}%，组平均 ${fmt(m)}%，总平均 ${fmt(a.grand)}%。总离差是 ${fmt(x - a.grand)} 个百分点。`,
          figure: line(
            "只画所选组的五次读数，突出选中点。两条参考线分别是全体和本组的平均结合率。",
            72,
            86,
            xs.map((v, i) => row(`第${i + 1}次`, v, i === j - 1 ? "orange" : "gray")),
            [row("总平均", a.grand, "purple"), row("组平均", m)],
          ),
        },
        {
          title: "单个离差平方还有第三项",
          why: "两段之和乘以自身，会出现两次 a 乘 e。两者方向相同时交叉项为正，方向相反时为负，不能对一个观测就把它删掉。",
          math: tex`(a+e)^2=a^2+e^2+2ae`,
          result: `选中点的交叉项为 ${fmt(cross[j - 1], 6)}。三项相加得到 ${fmt(square(x - a.grand), 6)}，正是总离差的平方。`,
          figure: bars("前两条为各段的平方，第三条保留正负号。单位是百分点的平方。", [
            row("组间偏移²", square(u)),
            row("残差²", square(e), "purple"),
            row("交叉项", cross[j - 1], "orange"),
          ]),
        },
        {
          title: "把同一组五项凑齐",
          why: "组均值乘五就是本组总和，所以减去五次均值后残差和为零。这组的 a 是常数，可以把 2a 提到求和号前面。",
          math: [
            tex`\sum_{j=1}^5 e_{ij}=\sum_jx_{ij}-5\bar x_{i\cdot}=0`,
            tex`\sum_j 2a_i e_{ij}=2a_i\sum_j e_{ij}=0`,
          ],
          result: `${names[g]} 组的五个残差相加为零，五个交叉项也相消。换到其他组仍然成立，只用到了平均数的定义。`,
          figure: table(
            "逐列往下加，突出的是上一步算过的读数。",
            ["次序", "残差 e", "组偏移 a", "交叉项"],
            [
              ...residuals.map((v, i) => [
                i === j - 1 ? cell(i + 1, "orange") : i + 1,
                fmt(v),
                fmt(u),
                fmt(cross[i], 6),
              ]),
              ["合计", cell(0), "—", cell(0)],
            ],
            { index: 1 },
          ),
        },
        {
          title: "留下的两份平方和",
          why: "组内把五个不同的残差逐一平方再相加。组间的偏移在这五个观测上相同，平方后要计五次。每组都这样处理再汇总。",
          math: [tex`SS_e=\sum_{i,j}e_{ij}^2`, tex`SS_t=\sum_i5a_i^2`],
          result: `${names[g]} 组贡献组内 ${fmt(inside[g], 5)}、组间 ${fmt(between[g], 5)}。五组合计分别为 ${fmt(a.ssE, 5)} 和 ${fmt(a.ssA, 5)}，单位为百分点的平方。`,
          figure: {
            kind: "parts",
            caption: "每一条代表一组。先看同一颜色的五段怎样合成一项平方和。",
            rows: names.map((label, i) => ({
              label,
              parts: [row("组内", inside[i], "purple"), row("组间", between[i])],
            })),
          },
        },
        {
          title: "分开核对两道加法",
          why: "全部 25 个数估计一个总平均，剩 24 个自由度。组内每组各估一个平均，组间五个偏移的和又被限制为零。均方各有自己的除数，不能直接相加。",
          math: [tex`SS=SS_t+SS_e=${fmt(direct, 5)}`, tex`25-1=(5-1)+5(5-1)`],
          result: `所有观测直接减总平均再平方求和为 ${fmt(direct, 5)}，与两行平方和的合计一致。自由度也对上了，4 加 20 得 24。`,
          figure: table(
            "前两行各自横着相除，纵向只能合计平方和与自由度。",
            ["来源", "平方和", "自由度", "均方"],
            [
              ["组间", fmt(a.ssA, 5), 4, fmt(a.msA, 5)],
              ["组内", fmt(a.ssE, 5), 20, fmt(a.msE, 5)],
              ["合计", cell(fmt(direct, 5)), cell(24), "—"],
            ],
          ),
        },
      ];
    },
    check: {
      question: "三组各四株苗，组间和组内平方和分别为 18、27 平方厘米。总样本方差是多少平方厘米？",
      answers: ["12", "45 除以 11", "45 除以 12"],
      correct: 1,
      feedback: [
        "组间均方 9 与组内均方 3 使用不同自由度，不能直接相加。",
        "平方和合计 45，十二株估计一个总平均，除以剩下的 11 个自由度。",
        "全体平均已由样本估计，总离差必须加成零，需扣去一个自由度。",
      ],
    },
  },
  "C09-U04": {
    block: 1,
    title: "反复试验时，两个均方各有多大",
    setup:
      "设三处苗圃的株高误差相互独立，组内误差方差都是 4 平方厘米。调整每处株数和地点差异，观察重复做同样的研究时，两个均方的长期平均。",
    controls: [
      dial("每处独立株数", 2, 8, 1, 4, "株"),
      dial("地点差异尺度", 0, 3, 1, 2, "厘米"),
      pick("地点来源", ["指定三处", "随机抽三处"]),
    ],
    compare: { label: "地点没有差异", values: [4, 0, 0] },
    frames: ([n, d, random]) => {
      const v = square(d),
        extra = n * v,
        df = 3 * (n - 1);
      return [
        {
          title: "先说明差异来自哪里",
          why: random
            ? "设各地的效应独立抽自同一总体，长期平均为零。这里把旋钮读成地点效应的总体标准差，平方后衡量不同地点间的变异。"
            : "指定三处的真实平均高度分别比共同基准低 d、相同、高 d。先平方再相加，按三个地点减一得到的自由度平均，避免正负效应抵消。",
          math: random
            ? tex`\sigma_\alpha^2=${d}^2=${v}`
            : tex`\eta_\alpha^2=\frac{(${-d})^2+0^2+${d}^2}{3-1}=${v}`,
          result: random
            ? `地点间方差设为 ${v} 平方厘米。即使抽三处，也不用限定这三处的效应和为零。`
            : `指定效应的平方和为 ${2 * v}，平均到两个自由度是 ${v} 平方厘米。`,
          figure: random
            ? table(
                "表中给出抽取地点的总体设定，单次抽到的效应未知。",
                ["来源", "期望", "标准差", "方差"],
                [
                  ["地点效应", 0, d, v],
                  ["株间误差", 0, 2, 4],
                ],
              )
            : tiles("从左到右依次是三个固定地点的效应，单位为厘米。", 3, [
                cell(-d, "purple"),
                cell(0, "gray"),
                cell(d),
              ]),
        },
        {
          title: "组内相减会消去地点",
          why: "每株都减掉本地平均，同组共有的地点效应消失。每处用掉一个自由度估平均，其余每个自由度平均贡献一份误差方差。E 表示反复抽样的平均。",
          math: [tex`E(SS_e)=3(${n}-1)\times4=${4 * df}`, tex`E(MS_e)=${4 * df}/${df}=4`],
          result: `每处贡献 ${n - 1} 个误差自由度，三处合计 ${df} 个。组内平方和的期望为 ${4 * df}，除以 ${df} 后只留下 4 平方厘米。`,
          figure: {
            kind: "parts",
            caption: "三段是各地对组内平方和期望的贡献，段长随株数增长。",
            rows: [
              {
                label: "组内合计",
                parts: [
                  row("甲地", 4 * (n - 1)),
                  row("乙地", 4 * (n - 1), "purple"),
                  row("丙地", 4 * (n - 1), "orange"),
                ],
              },
            ],
          },
        },
        {
          title: "组平均也带有误差",
          why: "每处的平均误差方差是单株方差除以株数。组间计算把每个地点平均的偏离计 n 次，又把这一项乘回来。误差均值为零且独立于效应，交叉项的长期平均为零。",
          math: [
            tex`\operatorname{Var}(\bar\varepsilon_{i\cdot})=4/${n}`,
            random ? tex`E(MS_t)=4+n\sigma_\alpha^2=${4 + extra}` : tex`E(MS_t)=4+n\eta_\alpha^2=${4 + extra}`,
          ],
          result: `两行共有 4 平方厘米。组间还要加上 ${n} 乘 ${v} 得到的 ${extra}，所以其均方期望为 ${4 + extra} 平方厘米。`,
          figure: {
            kind: "parts",
            caption: "两行从同一份误差起算，组间可能多出地点差异。",
            rows: [
              { label: "组内均方", parts: [row("误差", 4, "purple")] },
              { label: "组间均方", parts: [row("误差", 4, "purple"), row("地点", extra)] },
            ],
          },
        },
        {
          title: "看增加独立重复的作用",
          why: "误差均方的期望不随重复数变。地点有差异时，组间均方期望多出的那一项随重复数增长。两条线描述长期平均，单次观测的均方仍会波动。",
          math: tex`E(MS_t)-E(MS_e)=n\times ${v}`,
          result: v
            ? `在每处 ${n} 株时，两条线相距 ${extra} 平方厘米。每处再多一株，这段距离还会增加 ${v} 平方厘米。`
            : "地点效应没有变异，两条线重合在 4。即使如此，一次试验算出的两个均方也不必相等。",
          figure: {
            kind: "plot",
            caption: "同一株数处竖着比较两个期望，标记为当前每处株数。",
            x: "每处株数",
            y: "均方期望（平方厘米）",
            marks: [row("当前", n, "orange")],
            xlim: [2, 8],
            ylim: [0, Math.max(6, 5 + 8 * v)],
            series: [
              { label: "组间", points: seq(7).map((i) => [i + 2, 4 + (i + 2) * v]), mode: "both" },
              {
                label: "组内",
                points: [
                  [2, 4],
                  [8, 4],
                ],
                tone: "purple",
              },
            ],
          },
        },
      ];
    },
    check: {
      question: "随机抽取若干地点，每处独立测 5 株，地点间方差为 3，株间误差方差为 2。组间均方的期望是多少？",
      answers: ["17", "15", "5"],
      correct: 0,
      feedback: [
        "均值本身带有抽样误差，先留一份 2，再加 5 倍地点方差 3。",
        "15 只是由地点差异多出来的部分，还漏掉了误差方差。",
        "每个地点均值代表五株，地点方差的贡献要乘五。",
      ],
    },
  },
  "C09-U05": {
    block: 1,
    title: "拉开组均值，或让组内更分散",
    setup:
      "以表 9.2 的五组结合率为起点，每组五个观测。分别改变组均值到总平均的距离和组内各点到组平均的距离，看总体 F 检验怎样响应。",
    controls: [
      dial("组间距离倍数", 0, 1.5, 0.25, 1, "倍"),
      dial("组内距离倍数", 0, 3, 0.5, 1, "倍"),
      pick("预定水平", ["5%", "1%"]),
    ],
    compare: { label: "组间减半，组内翻倍", values: [0.5, 2, 0] },
    frames: ([gap, noise, strict]) => {
      const alpha = strict ? 0.01 : 0.05;
      const centers = study.centers.map((v) => study.grand + gap * (v - study.grand));
      const groups = binding.map((xs, i) => xs.map((v) => centers[i] + noise * (v - study.centers[i])));
      // Scale the two sums of squares separately to preserve exact zeros.
      const st = study.ssA * square(gap),
        se = study.ssE * square(noise);
      const mt = st / study.dfA,
        me = se / study.dfE;
      const f = me === 0 ? null : mt / me,
        dist = distribution("F", 4, 20),
        critical = dist.q(1 - alpha);
      const p = f === null ? null : dist.upper(f);
      return [
        {
          title: "先看哪些距离在变",
          why: "每个点由总平均、该组相对全体的偏移 a 和个体残差 e 相加得到。前一个倍数只移动各组中心，后一个只伸缩组内偏离。总体检验问五个真实均值能否看作全相等。",
          math: tex`x'_{ij}=\bar x+${gap}a_i+${noise}e_{ij}`,
          result: `${gap === 1 && noise === 1 ? "原表中" : "变换后"}五组平均的最大差是 ${fmt(Math.max(...centers) - Math.min(...centers))} 个百分点。${noise ? "观察同一列点的上下散布。" : "同组的五个点完全重合。"}`,
          figure: {
            kind: "plot",
            caption: "1 至 5 对应 A 至 E，实测点围绕各组的平均值分布。",
            x: "处理编号",
            y: "结合率（%）",
            xlim: [0.5, 5.5],
            ylim: [67, 90],
            series: [
              {
                label: "各次结合率",
                mode: "dots",
                tone: "gray",
                points: groups.flatMap((xs, i) => xs.map((v): [number, number] => [i + 1, v])),
              },
              { label: "组均值", mode: "dots", tone: "orange", points: centers.map((v, i) => [i + 1, v]) },
            ],
          },
        },
        {
          title: "各按自己的自由度平均",
          why: "距离变为原来的几倍，平方和就变成这个倍数的平方倍。组间比较五个均值，组内每组先估一个均值，除数分别是 4 和 20。",
          math: [tex`MS_t=SS_t/4,\quad MS_e=SS_e/20`, tex`SS=SS_t+SS_e`],
          result: `组间 ${fmt(st, 5)} 除以 4 得约 ${fmt(mt, 5)}，组内 ${fmt(se, 5)} 除以 20 得约 ${fmt(me, 5)}。合计行只用来核对。`,
          figure: table(
            "按表 9.3 的顺序读。平方和和均方都用百分点的平方。",
            ["来源", "平方和", "自由度", "均方"],
            [
              ["处理间", fmt(st, 5), 4, cell(fmt(mt, 5))],
              ["处理内", fmt(se, 5), 20, cell(fmt(me, 5), "purple")],
              ["合计", fmt(st + se, 5), 24, "—"],
            ],
          ),
        },
        {
          title: "用组内波动衡量组间差异",
          why: "总体均值相等时，两个均方都估计共同误差方差。若处理确实影响平均水平，组间均方的期望还包含处理差异，所以拿它作分子。",
          math: f === null ? tex`MS_e=0` : tex`F_c=\frac{MS_t}{MS_e}\approx ${fmt(f, 5)}`,
          result:
            f === null
              ? "组内均方为零，无法作除法。先核查读数精度和独立重复，不能把比值当作普通 F 值。"
              : `组间均方约为组内的 ${fmt(f, 5)} 倍。${gap === 0 ? "样本组平均完全重合，所以分子为零。" : "固定第一条，第二条变长时比值会减小。"}`,
          figure:
            f === null
              ? table(
                  "检查分母是否有可用的误差估计。",
                  ["组间均方", "组内均方", "比值"],
                  [[fmt(mt, 5), cell(0, "red"), "无法计算"]],
                )
              : bars("第一条是分子，第二条是分母，单位相同才能直接相除。", [
                  row("组间均方", mt),
                  row("组内均方", me, "purple"),
                ]),
        },
        {
          title: "在右尾找临界位置",
          why: "零假设下，独立、正态、同方差且误差方差为正时，两项平方和按共同方差标准化后是独立卡方量。它们各自除以自由度再相比，服从 F 分布。",
          math: [tex`F_c\sim F_{4,20}\quad(H_0)`, tex`\Pr(F_{4,20}>c)=${alpha}`],
          result: `先查分子 4、分母 20，右尾 ${pct(alpha)} 临界值约 ${fmt(critical, 4)}。${f === null ? "这里只能标出理论门槛，当前没有可定位的比值。" : `观测点在临界线${f > critical ? "右" : "左"}侧。`}`,
          figure: line(
            "临界线右侧拒绝均值全相等。横轴给出比值，线段长度不表示概率。",
            0,
            Math.max(critical * 1.65, (f ?? 0) * 1.12),
            f === null ? [] : [row("观测 F", f)],
            [row("临界值", critical, "orange")],
          ),
        },
        {
          title: "只下总体结论",
          why: "在均值全相等的假设下，P 值是 F 至少达到观测比值的概率。这个上尾已经包含了各种方向的组均值差异，无需乘二。",
          math: p === null ? tex`MS_e>0\quad\Rightarrow\quad F_c=MS_t/MS_e` : tex`P=\Pr_{H_0}(F_{4,20}\ge F_c)`,
          result:
            p === null
              ? "没有可用的 F 值，P 值和显著性判断都暂停。把组内距离设为正数再比较。"
              : `右尾 P 约 ${probability(p)}。按 ${pct(alpha)} 水平，${p < alpha ? "有证据认为至少一对总体均值不同。要点名哪一对，还须另作比较。" : "没有充分证据否定均值全相等，也不能由此证明各组相同。"}`,
          figure: table(
            "分清事先选定的水平和从本次数据算出的概率。",
            ["右尾门槛", "观测 F", "水平", "右尾 P"],
            [
              [
                fmt(critical, 4),
                fmt(f, 5),
                pct(alpha),
                p === null ? "不可用" : cell(probability(p), p < alpha ? "orange" : "gray"),
              ],
            ],
          ),
        },
      ];
    },
    check: {
      question: "四个配方的处理均方为 15，误差均方为 3。对应右尾临界值为 4，且模型条件满足。能得出什么结论？",
      answers: ["每一对都显著", "F 为 0.2，证据不足", "至少一对总体均值有差异"],
      correct: 2,
      feedback: [
        "一次总体检验没有逐对定位，不能推出所有组对都不同。",
        "次序颠倒了，误差均方在分母，处理均方在分子。",
        "15 除以 3 得 5，大于临界值 4，足以拒绝四个总体均值全相等。",
      ],
    },
  },
  "C09-U06": {
    block: 0,
    title: "同样的差异能检出几次",
    setup:
      "三种指定花盆的真实平均苗高依次为 10−Δ、10、10＋Δ 厘米，误差独立正态，标准差为 1 厘米。改变相邻差、每组独立株数或检验水平，看重复试验时检出的机会。",
    controls: [
      dial("相邻真实差 Δ", 0.25, 1, 0.25, 0.5, "厘米"),
      dial("每组株数", 2, 20, 1, 6, "株"),
      pick("显著性水平", ["5%", "1%"]),
    ],
    compare: { label: "每组增至 18 株", values: [0.5, 18, 0] },
    frames: ([d, n, strict]) => {
      const alpha = strict ? 0.01 : 0.05,
        df = 3 * (n - 1),
        c = distribution("F", 2, df).q(1 - alpha);
      const at = (count: number) => tabulated[`power/${alpha}/${count}`][Math.round(20 * d)];
      const power = at(n),
        beta = 1 - power,
        target = seq(19)
          .map((i) => i + 2)
          .find((i) => at(i) >= 0.8);
      return [
        {
          title: "指定想检出的真实差",
          why: "功效要针对一个具体备择情形来算。三个总体中心相对 10 厘米各偏移多少，决定要辨认的差异有多大。这里的中心是设计假定值。",
          math: tex`(\mu_1,\mu_2,\mu_3)=(${10 - d},10,${10 + d})`,
          result: `最高与最低相距 ${2 * d} 厘米。每组 ${n} 株，整次试验用 ${3 * n} 株来辨认这组差异。`,
          figure: line("每个点是一种花盆的假定总体平均高度，横轴为厘米。", 8.5, 11.5, [
            row("一", 10 - d),
            row("二", 10, "purple"),
            row("三", 10 + d, "orange"),
          ]),
        },
        {
          title: "先在无差异时定界",
          why: "即使均值全相等，抽样也能造成组间差。先选一个临界值 c，使这种情形下 F 超过它的机会正好是预定的误报概率 α。",
          math: [tex`df_t=2,\quad df_e=3(${n}-1)=${df}`, tex`\Pr(F_{2,${df}}>c\mid H_0)=${alpha}`],
          result: `每组 ${n} 株时，右尾 ${pct(alpha)} 的门槛约为 ${fmt(c, 4)}。在相同株数下，把误报上限压低会提高门槛。`,
          figure: table(
            "同一组自由度下比较两个门槛，突出当前设定。",
            ["误报上限", "F 临界值"],
            [0.05, 0.01].map((v) => [
              v === alpha ? cell(pct(v)) : pct(v),
              fmt(distribution("F", 2, df).q(1 - v), 4),
            ]),
          ),
        },
        {
          title: "再到有差异时数检出",
          why: "现在按指定的三个真实均值反复试验，沿用刚才的门槛。超过门槛算检出，其余算漏检。漏检概率记作 β，用 1 减去它就得到功效。",
          math: [tex`\beta=\Pr(F_c\le c\mid H_1^*)`, tex`\mathrm{Power}=\Pr(F_c>c\mid H_1^*)=1-\beta`],
          result: `检出机会约 ${pct(power, 3)}，漏检机会约 ${pct(beta, 3)}。这两个比例都以真实差异存在为前提，一次观测的 P 值不能替代它们。`,
          figure: {
            kind: "parts",
            caption: "按指定设计查离线 R 功效表，两段合计为全部重复试验的概率 1。",
            max: 1,
            rows: [
              {
                label: "有差异时",
                parts: [row("检出", power, "green", pct(power, 3)), row("漏检", beta, "orange", pct(beta, 3))],
              },
            ],
          },
        },
        {
          title: "找达到八成把握的株数",
          why: "在真实差异、组内波动和误报水平都固定时，每组增加独立观测会让组均值更稳定。逐个比较各个整数株数对应的功效，才能定位首次达到目标的位置。",
          math: tex`\operatorname{Var}(\bar X_i)=1/n`,
          result: `每组 ${n} 株的功效约 ${pct(power, 2)}。${target ? `图内首次达到 80% 要每组 ${target} 株。` : "图内每组增到 20 株仍未达到 80%。"}这是总体检验的功效。`,
          figure: {
            kind: "plot",
            caption: "横轴看每组株数，纵轴读检出概率。横线是 0.8，竖线是当前株数。",
            x: "每组株数",
            y: "功效",
            xlim: [2, 20],
            ylim: [0, 1],
            marks: [row("当前", n, "purple")],
            series: [
              { label: "功效", mode: "both", points: seq(19).map((i) => [i + 2, at(i + 2)]) },
              {
                label: "目标",
                points: [
                  [2, 0.8],
                  [20, 0.8],
                ],
                tone: "orange",
              },
            ],
          },
        },
      ];
    },
    check: {
      question:
        "假设三组真实均值确有指定差异，做 500 次独立模拟，其中 120 次没有拒绝均值全相等。估计的功效是多少？",
      answers: ["24%", "76%", "95%"],
      correct: 1,
      feedback: [
        "120 除以 500 得到漏检的比例。",
        "另外 380 次检出了真实差异，380 除以 500 得 76%。",
        "即使取 5% 的显著性水平，95% 也只描述零假设成立时不误报的机会。",
      ],
    },
  },
  "C09-U07": {
    block: 1,
    title: "同一对均值，换个门槛会怎样",
    setup:
      "表 9.2 的五组结合率已做总体检验，接下来要比较全部十对。选一对，改变显著性水平或校正方法，看同一段差距是否跨过门槛。",
    controls: [pick("查看组对", pairNames), pick("门槛算法", methods), pick("显著性水平", ["5%", "1%"])],
    compare: { label: "十对用 Bonferroni", values: [0, 2, 0] },
    frames: ([pair, rule, strict]) => {
      const [i, j] = pairs[pair],
        d = sortedMeans[i] - sortedMeans[j],
        name = pairNames[pair];
      const alpha = strict ? 0.01 : 0.05,
        levels = [alpha, 1 - (1 - alpha) ** (1 / 10), alpha / 10];
      const each = levels[rule],
        se = Math.sqrt((2 * study.msE) / 5);
      const t = levels.map((a) => tQuantile(1 - a / 2, study.dfE)),
        limits = t.map((v) => v * se);
      const bound = limits[rule],
        pass = d > bound;
      return [
        {
          title: "从总体转到这一对",
          why: "总体 F 检验显著只说明均值不全相同。现在单问所选两组的总体均值是否相等，取样本差的绝对值，两种方向都算。",
          math: [tex`H_{0,ij}\quad\mu_i=\mu_j`, tex`D=|\bar x_i-\bar x_j|=${fmt(d, 2)}`],
          result: `五组总体检验的右尾 P 约 ${probability(study.p!)}。${name} 的样本均值相差 ${fmt(d, 2)} 个百分点，尚需与这对的门槛比较。`,
          figure: line(
            "按平均结合率定位五组，突出所选两组，横轴单位为百分数。",
            74,
            84,
            sortedMeans.map((m, k) => row(sortedNames[k], m, i === k || j === k ? "orange" : "gray")),
          ),
        },
        {
          title: "取五组共同的误差均方",
          why: "假定各组误差独立、正态且同方差。每组均值方差由共同误差均方除以五来估计。两组作差时方差相加，开方后才是均值差标准误。",
          math: [tex`MS_e=17.388/20=0.8694`, tex`s_D=\sqrt{MS_e(1/5+1/5)}\approx ${fmt(se, 6)}`],
          result: `两段各 ${fmt(study.msE / 5, 5)}，合起来开方约 ${fmt(se, 6)} 个百分点。误差均方汇集了五组数据，查 t 时仍用 20 个自由度。`,
          figure: {
            kind: "parts",
            caption: "按百分点的平方分段，每组对差的方差贡献一份。",
            rows: [
              {
                label: "差的方差",
                parts: [row(sortedNames[i], study.msE / 5), row(sortedNames[j], study.msE / 5, "purple")],
              },
            ],
          },
        },
        {
          title: "把水平分给十次比较",
          why:
            rule === 0
              ? "未校正 LSD 把给定水平直接用于每一对。只限制单次误报，即使总体 F 已显著，也没有自动保证整批十对的误报上限。"
              : rule === 1
                ? "Šidák 从独立检验都不误报的乘积反解单次水平。这里十对共用资料，不能把独立情形的乘积当成实际整批概率。"
                : "Bonferroni 用各次误报概率之和给整批误报率设上界。把整批水平平分给预定的十对，不要求这些检验相互独立。",
          math: [
            tex`C=\binom52=10`,
            [tex`\alpha'=\alpha`, tex`\alpha'=1-(1-\alpha)^{1/10}`, tex`\alpha'=\alpha/10`][rule],
          ],
          result: `按 ${methods[rule]}，给定水平 ${pct(alpha)}${rule ? "按整批设定" : "用在每一对上"}。这一对双尾合用约 ${fmt(each, 7)}，每尾约 ${fmt(each / 2, 7)}。`,
          figure: table(
            "同一给定水平下，每对可用的双尾面积与单尾面积。",
            ["方法", "每对", "每尾"],
            methods.map((m, k) => [rule === k ? cell(m) : m, fmt(levels[k], 7), fmt(levels[k] / 2, 7)]),
            { index: 1 },
          ),
        },
        {
          title: "把 t 临界值换回百分点",
          why: "均值相等时，t 的绝对值就是样本差的绝对值除以标准误。把正的标准误乘回临界值，就能直接用百分点比较。D 必须超过门槛。",
          math: [
            tex`|t_c|=D/s_D${pass ? ">" : "\\le"} t_{\alpha'/2,20}`,
            tex`L=t_{\alpha'/2,20}s_D\approx ${fmt(bound, 6)}`,
          ],
          result: `临界 t 约 ${fmt(t[rule], 6)}。${name} 相差 ${fmt(d, 2)} 个百分点，${pass ? "超过" : "没有超过"} ${fmt(bound, 6)} 的门槛，按本法${pass ? "检出差异" : "未检出差异"}。`,
          figure: bars("实际差和门槛都用百分点，第一条更长才算显著。", [
            row("绝对差", d),
            row("门槛", bound, "purple"),
          ]),
        },
        {
          title: "并排核对三种判定",
          why: "三种算法共用相同的样本差和标准误，变化的是每次检验能使用的尾面积。每对的水平压得越低，需要的差距越大。方法和比较范围应事先确定。",
          math: tex`D>L\ \Longleftrightarrow\ |t_c|>t_{\alpha'/2,20}`,
          result: `对 ${name}，${limits.every((v) => d > v) ? "三种方法都检出差异" : limits.every((v) => d <= v) ? "三种方法都未检出差异" : "不同门槛给出了不同判断"}。高亮行是选定的 ${methods[rule]}。`,
          figure: table(
            "逐行用同一实际差与该行门槛比较，再读判定。",
            ["方法", "实际差", "门槛", "判定"],
            methods.map((m, k) => [
              rule === k ? cell(m) : m,
              fmt(d, 2),
              fmt(limits[k], 6),
              d > limits[k] ? "显著" : "未显著",
            ]),
            { index: 1 },
          ),
        },
      ];
    },
    check: {
      question: "计划做 4 个双尾比较，Bonferroni 将整批误报率控制在 0.04。查 t 临界值时右尾留多少？",
      answers: ["0.005", "0.01", "0.02"],
      correct: 0,
      feedback: [
        "给每对 0.04 除以 4 得 0.01，双尾再各取一半。",
        "这是每对双尾合计的面积，还要分给两端。",
        "只把整批水平分成了两尾，尚未给四次比较分配份额。",
      ],
    },
  },
  "C09-U08": {
    block: 4,
    title: "为什么中间一组能同时标 ab",
    setup:
      "看表 9.9 中按平均结合率从高到低排好的五组，换一对或换比较方法。先算最小显著极差，再核对同列字母能说明什么。",
    controls: [pick("查看组对", pairNames), pick("极差法", rangeMethods), pick("显著性水平", ["5%", "1%"])],
    compare: { label: "同一对改用 SNK", values: [0, 1, 0] },
    frames: ([pair, rule, strict]) => {
      const [i, j] = pairs[pair],
        span = j - i + 1;
      const alpha = strict ? 0.01 : 0.05,
        s = Math.sqrt(study.msE / 5);
      const d = sortedMeans[i] - sortedMeans[j],
        name = pairNames[pair];
      const all = rangeMethods.map((_, m) => rangeForBinding(m, alpha));
      const [lsd, bonferroni] = [1, pairs.length].map((count) => {
        const cutoff = tQuantile(1 - alpha / (2 * count), study.dfE) * Math.SQRT2 * s;
        return bindingLetters(() => cutoff);
      });
      const current = all[rule],
        letters = current.letters;
      const q = current.critical(span),
        limit = q * s,
        shared = common(letters[i], letters[j]);
      const width = rule === 0 ? 5 : span;
      const a = rule === 2 ? 1 - (1 - alpha) ** (span - 1) : alpha;
      const summary = [
        [0, 1],
        [1, 2],
        [0, 2],
      ].map(([l, r]) => [
        sortedNames[l] + " 与 " + sortedNames[r],
        letters[l],
        letters[r],
        common(letters[l], letters[r]) || "无",
        common(letters[l], letters[r]) ? "未显著" : "显著",
      ]);
      return [
        {
          title: "排序后连两端一起数",
          why: "先用五次观测求每组均值，再按大小排列。两个端点之间的名次差只数了间隔，加一才是含两端的跨度 r。",
          math: [tex`r=j-i+1=${j + 1}-${i + 1}+1=${span}`, tex`R_{ij}=\bar x_{(i)}-\bar x_{(j)}=${fmt(d, 2)}`],
          result: `${name} 从第 ${i + 1} 名数到第 ${j + 1} 名，覆盖 ${span} 个均值，相差 ${fmt(d, 2)} 个百分点。E 组按原始五次读数重算为 75.32%。`,
          figure: table(
            "突出区间两端，夹在中间的组也要计入跨度。",
            ["名次", "处理", "均值（%）", "位置"],
            sortedNames.map((v, k) => [
              k + 1,
              i === k || j === k ? cell(v) : v,
              fmt(sortedMeans[k], 2),
              i === k || j === k ? "端点" : i < k && k < j ? "中间" : "范围外",
            ]),
          ),
        },
        {
          title: "用单个均值的标准误作尺",
          why: "各组等大，按独立正态同方差模型，误差均方除以每组五次再开方，估计一个均值的标准误。学生化极差用这把尺，LSD 用两均值差的标准误。",
          math: [
            tex`s_{\bar x}=\sqrt{0.8694/5}\approx ${fmt(s, 6)}`,
            tex`q_{\rm obs}=R_{ij}/s_{\bar x}\approx ${fmt(d / s, 4)}`,
          ],
          result: `选中两端相距约 ${fmt(d / s, 4)} 个单组标准误。图中第二条多乘了根号二，不能再拿它乘极差临界值。`,
          figure: bars("两种尺都以百分点计，极差法只用第一条。", [
            row("单组均值", s),
            row("两均值差", s * Math.SQRT2, "gray"),
          ]),
        },
        {
          title: "选对查表的组数和尾面积",
          why:
            rule === 0
              ? "Tukey 同时照顾五组所有组对。即使只在查看相邻两组，查学生化极差临界值仍用总组数五和共同误差自由度二十。"
              : rule === 1
                ? "SNK 先查较大跨度，能继续比较时按当前跨度查极差临界值。本表所有跨度至少为三的差距都过了相应门槛。"
                : "Duncan 也从大跨度往下比较。它随跨度改变右尾面积，相邻两组跨度为二，才恰好用原来的显著性水平。",
          math: [
            rule === 2 ? tex`\alpha_r=1-(1-\alpha)^{r-1}` : tex`\alpha'=\alpha=${alpha}`,
            tex`L=q_{${fmt(a, 8)},${width},20}\,s_{\bar x}\approx ${fmt(limit, 6)}`,
          ],
          result: `${rangeMethods[rule]} 查 ${width} 个均值，右尾面积约 ${fmt(a, 7)}，临界 q 约 ${fmt(q, 6)}。乘回单组标准误得门槛约 ${fmt(limit, 6)} 个百分点。`,
          figure: table(
            "每行均按所选组对和水平计算。临界值取自离线 R 学生化极差表。",
            ["方法", "查表组数", "临界 q", "门槛"],
            all.map((m, k) => [
              k === rule ? cell(rangeMethods[k]) : rangeMethods[k],
              k === 0 ? 5 : span,
              fmt(m.critical(span), 5),
              fmt(m.critical(span) * s, 5),
            ]),
          ),
        },
        {
          title: "用这一对核对字母",
          why: "在同一方法、同一水平的完整分组中，两组只要有一个共同字母就表示本法未检出差异。没有共有字母才表示差异显著。换列后要重新读。",
          math: tex`R_{ij}${shared ? "\\le" : ">"} L`,
          result: `差 ${fmt(d, 2)} ${shared ? "未超过" : "超过"}门槛 ${fmt(limit, 6)}。${name} 标为 ${letters[i]} 和 ${letters[j]}，${shared ? `共有 ${shared}，未检出差异，不能据此认定相等。` : "没有共同字母，差异显著。"}`,
          figure: table(
            `在 ${pct(alpha)} 水平逐列读，突出所选极差法下的两组字母。前两列方法沿用上一节的 t 门槛。`,
            ["处理", "LSD", "Bonferroni", ...rangeMethods],
            sortedNames.map((v, k) => [
              v,
              lsd[k],
              bonferroni[k],
              ...all.map((m, t) =>
                t === rule && (k === i || k === j) ? cell(m.letters[k], "orange") : m.letters[k],
              ),
            ]),
          ),
        },
        {
          title: "共享字母能传到两端吗",
          why: "分组字母只编码成对判断。相邻的两段差都可能短于门槛，合在一起却超过它。要判断两端，必须直接核对它们有没有共同字母。",
          math: tex`82.72-79.96=1.60+1.16=2.76`,
          result: `看当前列前三组，C、A、D 依次为 ${letters.slice(0, 3).join("、")}。${common(letters[0], letters[1]) ? "A 同时与两侧共享字母，C 与 D 却不共享。" : "此时只有 A 与 D 共享字母。切到 5% Tukey 可看到 A 同时带两个字母。"}`,
          figure: table(
            `按 ${rangeMethods[rule]} 的 ${pct(alpha)} 水平逐对查，C 与 D 相差 2.76 个百分点。`,
            ["组对", "左组", "右组", "共有", "结论"],
            summary,
          ),
        },
      ];
    },
    check: {
      question: "同一列中甲标 a、乙标 ab、丙标 bc。按该列的比较方法，哪一对检出了显著差异？",
      answers: ["甲与乙", "乙与丙", "甲与丙"],
      correct: 2,
      feedback: [
        "甲和乙共享 a，不能因为乙多带一个字母就判显著。",
        "两者都有 b，表示这次未检出差异，仍不能断言总体均值相等。",
        "甲的 a 没有出现在丙的 bc 中。乙与两侧各共享字母不妨碍两端显著。",
      ],
    },
  },
  "C09-U09": {
    block: 4,
    title: "三项检验分别在问什么",
    setup:
      "例 9.1 的五个父系各有八头牛犊，先只比较这五个父系。选一组看残差，再平移各组使均值靠拢或分开，看哪一项 P 值会跟着变。",
    controls: [
      pick("查看父系", ["1", "2", "3", "4", "5"], 2),
      dial("组均值间距倍数", 0, 1.5, 0.25, 1, "倍"),
      pick("检验水平", ["5%", "1%"]),
    ],
    compare: { label: "各组均值重合", values: [2, 0, 0] },
    frames: ([g, gap, strict]) => {
      const alpha = strict ? 0.01 : 0.05;
      const base = oneWay(weights);
      const means = base.centers.map((v) => base.grand + gap * (v - base.grand));
      // Translation preserves each group's residual vector. The diagnostic values
      // are valid only for these residuals (verification/reference.R, example 9.1).
      const errors = weights.map((xs, i) => xs.map((x) => x - base.centers[i]));
      const values = errors[g].map((e) => e + means[g]);
      const vars = errors.map(sampleVariance);
      const correction = 1 + (5 / 7 - 1 / 35) / (3 * 4);
      const statistic = (35 * Math.log(base.msE) - sum(vars.map((v) => 7 * Math.log(v)))) / correction;
      const bartlett = distribution("χ²", 4).upper(statistic);
      const w = 0.97839418314018,
        normal = 0.6300774831380742;
      const sorted = errors.flat().sort((a, b) => a - b);
      const qq = sorted.map((e, i): [number, number] => [invZ((i + 0.5) / 40) * Math.sqrt(base.msE), e]);
      const mt = base.msA * square(gap),
        f = mt / base.msE,
        p = distribution("F", 4, 35).upper(f);
      return [
        {
          title: "确认一行是一头牛犊",
          why: "父系是分组标签，每头来自不同母畜的牛犊只计一次。误差独立要靠取样和饲养记录核查，同一头牛称八遍不能当成八头。模型把父系影响和个体误差相加。",
          math: [tex`X_{ij}=\mu+\alpha_i+\varepsilon_{ij}`, tex`N=5\times8=40,\quad df_e=40-5=35`],
          result: `${gap === 1 ? "原记录" : "平移后的演示"}中，父系 ${g + 1} 的八头平均为 ${fmt(means[g], 5)}，全部 40 头平均为 ${base.grand}。表中沿用原始体重单位。`,
          figure: table(
            "一行汇总一个父系。只平移中心，留住原来的组内偏离。",
            ["父系", "头数", "组均值", "组内自由度"],
            means.map((v, i) => [g === i ? cell(i + 1) : i + 1, 8, fmt(v, 5), 7]),
            { index: 0 },
          ),
        },
        {
          title: "先扣掉父系平均",
          why: "拟合就是给同一父系的牛犊都报本组平均。实测减拟合得到残差，才能把父系均值的高低和同组个体的偏离分开。",
          math: tex`\hat x_{ij}=\bar x_{i\cdot},\quad e_{ij}=x_{ij}-\hat x_{ij}`,
          result: `父系 ${g + 1} 第一头的读数 ${fmt(values[0], 5)} 减去拟合值 ${fmt(means[g], 5)}，残差为 ${fmt(errors[g][0], 4)}。组内平移不改变这八个残差。`,
          figure: line(
            "横轴是残差，零点代表本父系的拟合值。突出第一头。",
            -50,
            50,
            errors[g].map((e, i) => row(`第${i + 1}头`, e, i ? "gray" : "orange")),
            [row("零残差", 0)],
          ),
        },
        {
          title: "Bartlett 看各组方差",
          why: "同方差指各组真实误差的波动大小相同。Bartlett 把各组样本方差与合并方差相比较，用五组减一得到四个自由度。它对偏离正态较敏感。",
          math: [
            tex`H_0\quad \sigma_1^2=\cdots=\sigma_5^2`,
            tex`K^2\approx ${fmt(statistic, 5)},\quad P\approx ${fmt(bartlett, 6)}`,
          ],
          result: `父系 ${g + 1} 的样本方差约 ${fmt(vars[g], 3)}。条长虽不同，P 大于 ${alpha}，尚未检出总体方差不齐，仍要结合残差形状判断。`,
          figure: bars(
            "样本方差以体重原单位的平方计。改动均值间距不会改变条长。",
            vars.map((v, i) => row(`父系 ${i + 1}`, v, i === g ? "orange" : "purple")),
          ),
        },
        {
          title: "Shapiro–Wilk 看误差形状",
          why: "把残差从小到大排好，与正态参考分位数逐一配对。点若系统弯离直线，尤其要看两端。混在一起的原始体重还带有组间差异，不能代替残差。",
          math: tex`W\approx ${fmt(w, 5)},\quad P\approx ${fmt(normal, 6)}`,
          result: `40 个残差未随平移改变，可沿用原例的 R 检验结果。P 大于 ${alpha}，未发现明显偏离正态的证据。残差受组内和为零的约束，这只是诊断。`,
          figure: {
            kind: "plot",
            caption: "用误差均方的平方根给正态分位数配上体重单位，斜线表示两轴读数相同。",
            x: "正态参考分位数",
            y: "排序后的残差",
            series: [
              {
                label: "同值线",
                points: [
                  [-55, -55],
                  [55, 55],
                ],
                tone: "gray",
              },
              { label: "残差", mode: "dots", points: qq, tone: "purple" },
            ],
          },
        },
        {
          title: "最后一行才比较总体均值",
          why: "在独立正态同方差模型下，父系均方除以误差均方，用自由度 4 和 35 查右尾。只移动组中心，组间平方和按间距倍数的平方改变，误差行保持不动。",
          math: [
            tex`MS_e=16232.75/35\approx ${fmt(base.msE, 5)}`,
            tex`F_c=\frac{MS_t}{MS_e}\approx ${fmt(f, 6)}`,
          ],
          result: `父系均方约 ${fmt(mt, 5)}，右尾 P 约 ${probability(p)}。在 ${pct(alpha)} 水平${p < alpha ? "支持五个父系的总体均值不全相同" : "尚无充分证据认定五个父系的总体均值不同"}。前两行都不能回答这个问题。`,
          figure: table(
            "从中间一列辨认零假设，再读各自的 P 值。",
            ["检验", "零假设", "P 值"],
            [
              ["Bartlett", "方差相等", fmt(bartlett, 6)],
              ["Shapiro–Wilk", "误差正态", fmt(normal, 6)],
              ["父系 F", "均值相等", cell(probability(p))],
            ],
          ),
        },
      ];
    },
    check: {
      question:
        "四个苗圃的方差齐性检验 P 为 0.18，残差正态性检验 P 为 0.42，总体 F 检验 P 为 0.03。已核实独立取样，按 5% 水平应怎样读？",
      answers: ["三个 P 中两个大，均值无差异", "总体均值不全相同", "两项诊断证明条件完全满足"],
      correct: 1,
      feedback: [
        "三个检验的零假设不同，不能按多数表决。",
        "均值问题看总体 F 的 0.03。两项诊断没发现明显问题，仍应结合取样设计和残差图。",
        "诊断未显著仅表示没有查出明显违背，不能证明模型条件完全成立。",
      ],
    },
  },
  "C09-U10": {
    block: 0,
    title: "多出来的几株该算几份",
    setup:
      "甲地三株苗高 7、8、9 厘米，乙地的苗围绕本地平均高度成对分布，奇数株时中间再留一株。改变乙地株数或平均高度，比较每株等权与每地等权的结果。",
    controls: [dial("乙地株数", 1, 6, 1, 6, "株"), dial("乙地均高", 10, 16, 1, 14, "厘米")],
    compare: { label: "两地各三株", values: [3, 14] },
    frames: ([n, m]) => {
      const groups = [[7, 8, 9], seq(n).map((i) => m + 2 * i - (n - 1))];
      const totals = groups.map((xs) => sum(xs));
      const a = oneWay(groups),
        equal = mean(a.centers);
      const parts = groups.map((xs, i) => xs.length * square(a.centers[i] - a.grand));
      const inner = groups.map((xs, i) => sum(xs.map((x) => square(x - a.centers[i]))));
      return [
        {
          title: "先把各地均值还原成总高",
          why: "甲地平均高度背后是三株，乙地平均背后是实际的乙地株数。平均数乘回株数，才能把每株的高度都还原到总和里。",
          math: tex`T_i=n_i\bar x_{i\cdot},\quad N=3+${n}=${a.n}`,
          result: `甲地总计 ${totals[0]} 厘米，乙地总计 ${totals[1]} 厘米。两地共有 ${a.n} 株，合计 ${sum(totals)} 厘米。`,
          figure: table(
            "最后一列是各地观测值之和，单位为厘米。",
            ["地点", "株高记录", "均值", "株数", "总高"],
            groups.map((xs, i) => [i ? "乙" : "甲", xs.join("、"), a.centers[i], xs.length, cell(totals[i])]),
          ),
        },
        {
          title: "把两种平均放在一根轴上",
          why: "若每株都占一份，用总高除以总株数。若每地都占一半，直接平均两个组均值。回答的是不同问题，组间变异按全体个体的平均来算。",
          math: [
            tex`\bar x=\frac{3\times8+${n}\times${m}}{${a.n}}`,
            tex`\bar x_{\rm groups}=(8+${m})/2=${equal}`,
          ],
          result: `每株等权时约 ${fmt(a.grand, 4)} 厘米，每地等权时为 ${equal} 厘米。${n === 3 ? "两地一样大，两个点重合。" : `全体平均更靠近株数较多的${n > 3 ? "乙" : "甲"}地。`}`,
          figure: line(
            "两条参考线是各地均值。点的位置取决于给每地多少权重。",
            7,
            17,
            [row("每株等权", a.grand), row("每地等权", equal, "purple")],
            [row("甲均值", 8, "gray"), row("乙均值", m, "gray")],
          ),
        },
        {
          title: "重复几次就计几次偏移",
          why: "每株都有一段从总平均到本地均值的偏移。平方后，同一地点有几株就要计几份。组内则逐株减去自己的组均值，每组残差和仍是零。",
          math: [tex`SS_t=3(8-\bar x)^2+${n}(${m}-\bar x)^2`, tex`SS_e=\sum_{i,j}(x_{ij}-\bar x_{i\cdot})^2`],
          result: `两地对组间平方和各贡献约 ${fmt(parts[0], 4)} 和 ${fmt(parts[1], 4)}，合计约 ${fmt(a.ssA, 4)}。组内合计 ${fmt(a.ssE)} 平方厘米。`,
          figure: {
            kind: "parts",
            caption: "上行按本地株数重复计算组间偏移平方，下行汇总组内残差平方。",
            rows: [
              { label: "组间", parts: [row("甲", parts[0]), row("乙", parts[1], "purple")] },
              { label: "组内", parts: [row("甲", inner[0]), row("乙", inner[1], "purple")] },
            ],
          },
        },
        {
          title: "各组自由度也逐份计",
          why: "各地各估一个均值，所以本组留下的自由度为本组株数减一。两组合计就是全体株数减二。若要进一步做普通 F 检验，还需独立、正态和同方差等条件。",
          math: [tex`df_e=(3-1)+(${n}-1)=${a.dfE}`, tex`df_t+df_e=1+${a.dfE}=${a.n - 1}`],
          result: `乙地给组内贡献 ${n - 1} 个自由度。${n === 1 ? "只有一株，残差必为零，无法单独估计乙地的方差。" : `总平方和约 ${fmt(a.ssT, 4)}，总自由度 ${a.n - 1}。`}`,
          figure: table(
            "合计行可由上面两行分别相加核对。",
            ["来源", "平方和", "自由度"],
            [
              ["组间", fmt(a.ssA, 4), 1],
              ["组内", fmt(a.ssE), a.dfE],
              ["合计", cell(fmt(a.ssT, 4)), cell(a.n - 1)],
            ],
          ),
        },
      ];
    },
    check: {
      question:
        "甲班 10 名同学的平均分为 80，乙班 30 名同学的平均分为 60。把两个班的同学放在一起，每人的平均分是多少？",
      answers: ["70 分", "75 分", "65 分"],
      correct: 2,
      feedback: [
        "两个班均值直接平均让每班占一半，学生人数却不同。",
        "这样给了高分小班更大的权重，实际人数较多的是乙班。",
        "两班总分分别为 800 和 1800，合计 2600 除以 40 人得 65。",
      ],
    },
  },
  "C09-U11": {
    block: 3,
    title: "同一个差为什么得到 F 等于 t²",
    setup:
      "沿用例 9.3 的睡眠增量，先按例题假设两组来自不同人，再按实际编号核对配对结果。交换减法方向、改变第二组人数或平移它的读数，观察哪两个 P 值始终相同。",
    controls: [
      pick("相减顺序", ["一减二", "二减一"]),
      pick("条件二保留", ["前 8 人", "全部 10 人"], 1),
      dial("条件二统一增减", -2, 1, 0.5, 0, "小时"),
    ],
    compare: { label: "改为二减一", values: [1, 1, 0] },
    frames: ([flip, full, delta]) => {
      const x = sleep[0],
        y = sleep[1].slice(0, full ? 10 : 8).map((v) => v + delta);
      const groups = flip ? [y, x] : [x, y],
        labels = flip ? ["二", "一"] : ["一", "二"];
      const a = oneWay(groups),
        t = compare(groups[0], groups[1], "合并方差");
      const n = groups[0].length,
        m = groups[1].length;
      const paired = compare(groups[0].slice(0, y.length), groups[1].slice(0, y.length), "配对");
      const margin = tQuantile(0.975, a.dfE) * t.se;
      const critical = tQuantile(0.975, a.dfE);
      const span = Math.max(Math.abs(t.t!), critical) + 0.65;
      const ss = groups.map((xs, i) => xs.length * square(a.centers[i] - a.grand));
      return [
        {
          title: "先约定成组模型和方向",
          why: "这一步只演示两独立组的等方差模型，假定误差独立正态。检验两总体均值相等时，两组只形成一个差，交换先后会改变它的正负号。",
          math: tex`d=\bar x_{${flip ? 2 : 1}}-\bar x_{${flip ? 1 : 2}}=${fmt(t.d, 5)}`,
          result: `${full && delta === 0 ? "例题读数" : "调整后的演示"}按条件${labels[0]}减条件${labels[1]}，差为 ${fmt(t.d, 5)} 小时。用表中第一行的均值减第二行的均值。实际分析还要按人配对。`,
          figure: table(
            "按相减方向排列，平方和只算偏离各自均值的部分。",
            ["条件", "人数", "均值", "组内平方和"],
            groups.map((xs, i) => [
              labels[i],
              xs.length,
              fmt(a.centers[i], 5),
              fmt((xs.length - 1) * sampleVariance(xs), 6),
            ]),
          ),
        },
        {
          title: "用同一份误差求 t",
          why: "两组各估一个均值，合并组内平方和后用总人数减二去除。这个合并方差正是单因素分析的误差均方。按独立组均值差求标准误，再保留方向相除。",
          math: [tex`s_p^2=MS_e=\frac{SS_e}{${a.dfE}}`, tex`s_d=\sqrt{s_p^2(1/${n}+1/${m})},\quad t_c=d/s_d`],
          result: `合并方差约 ${fmt(a.msE, 6)} 小时²，差的标准误约 ${fmt(t.se, 6)} 小时，t 约 ${fmt(t.t, 6)}。对应的 95% 差值区间${Math.abs(t.d) <= margin ? "含" : "不含"}零。`,
          figure: line(
            `色带为同一成组模型的 95% 区间，约［${fmt(t.d - margin, 4)}，${fmt(t.d + margin, 4)}］小时。`,
            Math.min(t.d - margin, 0) - 0.6,
            Math.max(t.d + margin, 0) + 0.6,
            [row("样本差", t.d)],
            [row("零差", 0, "gray")],
            [t.d - margin, t.d + margin],
          ),
        },
        {
          title: "把组间平方和写成差的平方",
          why: "总平均按人数加权。第一行均值的偏移是 d 乘第二行人数占比，第二行的偏移是负 d 乘第一行人数占比。各自平方乘本组人数，合并后只剩 d² 和两组人数。",
          math: [
            tex`\bar x_{${flip ? 2 : 1}}-\bar x=\frac{${m}}{${a.n}}d,\quad \bar x_{${flip ? 1 : 2}}-\bar x=-\frac{${n}}{${a.n}}d`,
            tex`SS_t=\frac{${n}\times${m}}{${a.n}}d^2=\frac{d^2}{1/${n}+1/${m}}`,
          ],
          result: `两段合计约 ${fmt(a.ssA, 6)} 小时²。只有两组，处理自由度为 1，组间均方仍是这个数。即使两组人数不同，也只需一个差。`,
          figure: {
            kind: "parts",
            caption: "按表中先后给两段分别标上条件。平方消掉了差的正负号。",
            rows: [
              {
                label: "组间平方和",
                parts: [row("条件" + labels[0], ss[0]), row("条件" + labels[1], ss[1], "purple")],
              },
            ],
          },
        },
        {
          title: "双侧 t 的两端汇到 F 右尾",
          why: "用上一步的组间均方除以共同误差均方，分母正好是差的标准误的平方。t 平方后，正负同样远的值都落到同一个 F 上，开根号只能找回 t 的绝对值。",
          math: [
            tex`F_c=\frac{d^2}{s_p^2(1/${n}+1/${m})}=t_c^2`,
            tex`\Pr(F_{1,${a.dfE}}\ge t_c^2)=\Pr(|T_{${a.dfE}}|\ge |t_c|)`,
          ],
          result: `t 约 ${fmt(t.t, 6)}，右尾检验的 F 和未舍入的 t² 都约 ${fmt(a.f, 6)}。两种 P 都约 ${probability(a.p!)}，5% 水平${a.p! < 0.05 ? "均拒绝" : "均未拒绝"}均值相等。`,
          figure: line(
            "两个点代表正负同样远的 t，越过色带任一端都等价于 F 越过右尾临界值。",
            -span,
            span,
            [row("观测 t", t.t!), row("对称点", -t.t!, "purple")],
            [row("左界", -critical, "gray"), row("右界", critical, "gray")],
            [-critical, critical],
          ),
        },
        {
          title: "有同一人的编号就要换分母",
          why: "实际两条件来自同一批人，每个完整编号只能提供一个独立差值。用这些差的标准差除以配对数的平方根，误差项已经改变。配对 t 或 Welch t 都不能直接核对这里的普通 F。",
          math: [
            tex`t_{\rm pair}=\frac{\bar D}{s_D/\sqrt{${y.length}}}`,
            tex`df_{\rm pair}=${y.length}-1=${paired.df}`,
          ],
          result: `${full ? "十对都完整，配对平均差与两组均值差相同。" : "只用前八个完整编号，条件一的后两条不凑对。"}配对差均值 ${fmt(paired.d, 5)} 小时，配对 t 约 ${fmt(paired.t, 5)}。设计决定读哪一行。`,
          figure: table(
            "前两行用相同的假设成组模型，第三行保留真实编号。自由度先写分子再写分母。",
            ["模型", "统计量", "自由度", "P 值"],
            [
              ["成组 t", fmt(t.t, 6), a.dfE, cell(probability(t.p!))],
              ["成组 F", fmt(a.f, 6), `1，${a.dfE}`, cell(probability(a.p!))],
              ["配对 t", fmt(paired.t, 6), paired.df!, cell(probability(paired.p!), "purple")],
            ],
          ),
        },
      ];
    },
    check: {
      question:
        "同一批两独立组数据满足等方差模型。普通单因素分析得到 F 为 6.25，甲组均值低于乙组。按甲减乙算出的合并 t 是多少？",
      answers: ["−2.5", "2.5", "−6.25"],
      correct: 0,
      feedback: [
        "F 开方得到 t 的绝对值 2.5，甲均值较低，差和 t 都取负号。",
        "正根只能给出大小，方向要回到甲减乙的实际差。",
        "F 是 t 的平方，恢复大小要先开平方，再根据均值差定正负。",
      ],
    },
  },
  "C09-U12": {
    block: 1,
    title: "品种差会随地点改变吗",
    setup:
      "两个品种（A）在两地（B）试种，假设误差独立、正态且同方差，甲地品种二比一高 4 厘米。改变乙地的品种差、重复数和效应模型，观察互作及三个 F 检验的分母。",
    controls: [
      dial("乙地二减一", -4, 6, 1, 1, "厘米"),
      dial("每格独立重复", 1, 4, 1, 3, "株"),
      pick("效应模型", ["两者固定", "两者随机", "A 固定 B 随机"]),
    ],
    compare: { label: "两地都相差 4 厘米", values: [4, 3, 0] },
    frames: ([d, n, model]) => {
      const cells = [
        [10, 12],
        [14, 12 + d],
      ];
      const rows = cells.map((v) => mean(v)),
        cols = [12, 12 + d / 2],
        grand = mean(rows);
      const offsets = seq(n).map((i) => i - (n - 1) / 2);
      const ax = rows[0] - grand,
        bx = cols[0] - grand,
        inter = 10 - rows[0] - cols[0] + grand;
      const ssA = 2 * n * sum(rows.map((v) => square(v - grand))),
        ssB = 2 * n * sum(cols.map((v) => square(v - grand)));
      const ssAB = n * sum(cells.flatMap((xs, i) => xs.map((v, j) => square(v - rows[i] - cols[j] + grand))));
      const dfE = 4 * (n - 1),
        ssE = 4 * sum(offsets.map(square)),
        me = dfE ? ssE / dfE : null;
      const tests = [ssA, ssB, ssAB].map((numerator, i) => {
        const useAB = i === 0 ? model !== 0 : i === 1 && model === 1;
        const denom = useAB ? ssAB : me,
          df = useAB ? 1 : dfE;
        const f = dfE && denom !== null && denom > 0 ? numerator / denom : null;
        return {
          denominator: useAB ? "互作" : "误差",
          df,
          f,
          p: f === null ? null : distribution("F", 1, df).upper(f),
        };
      });
      const effectNames = ["A 品种", "B 地点", "AB 互作"];
      return [
        {
          title: "先看每个组合有几株",
          why: "一个品种遇到一个地点就是一格。每格要先估计本格平均，剩下的 n−1 个自由度才可单独估计格内误差。表中先给出格平均。",
          math: [tex`N=2\times2\times ${n}=${4 * n}`, tex`df_e=4(${n}-1)=${dfE}`],
          result:
            n === 1
              ? "每格只有一株，四个数就是四个格均值。没有格内自由度，不能分开估计互作和纯误差。"
              : `每格 ${n} 株，实际读数是在格均值上分别加 ${offsets.join("、")} 厘米。四格合计 ${dfE} 个误差自由度。`,
          figure: table(
            "按行看品种均值，按列看地点均值，右下角是全体平均高度。",
            ["品种", "甲地", "乙地", "行均值"],
            [
              ["一", 10, 12, cell(rows[0])],
              ["二", 14, 12 + d, cell(rows[1])],
              ["列均值", cell(cols[0], "purple"), cell(cols[1], "purple"), grand],
            ],
          ),
        },
        {
          title: "先比品种，再比两地的差",
          why: "每条线连接同一品种在两地的平均高度。若两条线平行，品种差没有随地点变。用甲地的品种差减去乙地的品种差，就量出样本中这种变化。",
          math: tex`(14-10)-[${12 + d}-12]=${4 - d}`,
          result: `甲地二减一为 4 厘米，乙地为 ${d} 厘米，差中之差为 ${4 - d} 厘米。${d === 4 ? "两条线平行。" : d < 0 ? "两地的品种高低次序反转。" : "两条线不平行，是否显著还要看误差。"}`,
          figure: {
            kind: "plot",
            caption: "横轴 1 是甲地，2 是乙地。比较同一地点两条线的竖直间距和方向。",
            x: "地点编号",
            y: "平均株高（厘米）",
            xlim: [0.5, 2.5],
            ylim: [6, 20],
            series: [
              {
                label: "品种一",
                points: [
                  [1, 10],
                  [2, 12],
                ],
                mode: "both",
              },
              {
                label: "品种二",
                points: [
                  [1, 14],
                  [2, 12 + d],
                ],
                mode: "both",
                tone: "purple",
              },
            ],
          },
        },
        {
          title: "把第一株拆成五项",
          why: "先用总平均加行偏移与列偏移预测甲地品种一的格均值。行偏移和列偏移都从相应均值减去总平均。格均值减去预测就是样本互作，最后加上单株的格内偏离。",
          math: [
            tex`h_{11}=\bar x_{11}-\bar x_{1\cdot}-\bar x_{\cdot1}+\bar x`,
            tex`x_{111}=\bar x+a_1+b_1+h_{11}+e_{111}`,
          ],
          result: `格均值 10 厘米，扣掉主效应给出的 ${grand + ax + bx} 厘米，互作项为 ${inter} 厘米。五项带符号相加还原第一株的 ${10 + offsets[0]} 厘米。${n === 1 ? "此时零残差只因每格一株。" : ""}`,
          figure: table(
            "样本等权分解，从左向右依次相加，单位都是厘米。",
            ["总平均", "品种", "地点", "互作", "格内偏离"],
            [[grand, cell(ax), cell(bx, "purple"), cell(inter, "orange"), offsets[0]]],
          ),
        },
        {
          title: "从四种来源算各自均方",
          why: "品种或地点各有两个水平，每个平均代表两格，偏移平方要计 2n 次。互作是每格独有的部分，每项计 n 次。格内则对单株偏离逐一平方。",
          math: [tex`SS_{AB}=n\sum_{i,j}h_{ij}^2`, tex`4n-1=1+1+1+4(n-1)`],
          result: `两个主效应和互作各有一个自由度，互作均方为 ${ssAB} 平方厘米。${me === null ? "误差平方和虽为零，自由度也为零，均方无法估计。" : `格内平方和 ${ssE} 除以 ${dfE}，误差均方约 ${fmt(me, 5)} 平方厘米。`}`,
          figure: table(
            "平方和除以同一行自由度。误差行只有在格内有独立重复时才给出均方。",
            ["来源", "平方和", "自由度", "均方"],
            [
              ["A 品种", ssA, 1, ssA],
              ["B 地点", ssB, 1, ssB],
              ["AB 互作", ssAB, 1, ssAB],
              ["误差", ssE, dfE, fmt(me, 5)],
            ],
          ),
        },
        {
          title: "按模型选择分母",
          why:
            model === 0
              ? "两因素都固定，去掉被检验的固定效应，各均方的期望都只剩误差方差。按表 9.10 的独立正态平衡模型，三项都以误差均方作参照。"
              : model === 1
                ? "两因素都随机时，检验任一主效应方差为零，它的均方期望仍含误差和互作两份来源，恰与互作均方匹配。检验互作再与格内误差相比。"
                : "沿用表 9.10 的混合模型约束，同一地点内互作在品种间相加为零。去掉 A 的贡献还剩互作，去掉 B 的贡献只剩误差，两项要用不同分母。",
          math: [
            model === 0 ? tex`F_A=MS_A/MS_e` : tex`F_A=MS_A/MS_{AB}`,
            model === 1 ? tex`F_B=MS_B/MS_{AB}` : tex`F_B=MS_B/MS_e`,
            tex`F_{AB}=MS_{AB}/MS_e`,
          ],
          result: !dfE
            ? "每格无独立重复，本演示暂停含互作模型的检验。表中只保留有重复时应查的分母来源。"
            : `A 的分母用${tests[0].denominator}均方，B 的分母用${tests[1].denominator}均方。${tests[0].f === null ? "互作均方为零，需用它作分母的检验无法计算。" : ""}互作右尾 P 约 ${probability(tests[2].p!)}，${tests[2].p! < 0.05 ? "5% 水平显著，应分地点解释品种差。" : "5% 水平未检出互作。"}`,
          figure: table(
            "三项分子自由度均为 1。分母自由度跟随所用均方，横线表示无法检验。",
            ["目标", "分母", "分母自由度", "F", "右尾 P"],
            tests.map((v, i) => [
              effectNames[i],
              cell(v.denominator, v.denominator === "误差" ? "purple" : "orange"),
              dfE ? v.df : "—",
              fmt(v.f, 5),
              v.p === null ? "—" : probability(v.p),
            ]),
          ),
        },
      ];
    },
    check: {
      question:
        "两个指定品种在随机抽取的地点都有独立重复。按表 9.10 的混合模型，品种、地点、互作、误差均方依次为 24、8、6、2。品种 F 是多少？",
      answers: ["12", "4", "3"],
      correct: 1,
      feedback: [
        "24 除以 2 忽略了品种差随随机地点而变的那部分波动。",
        "品种均方在零假设下还含地点与品种的互作变异，用 24 除以 6 得 4。",
        "6 除以 2 得到互作检验的比值，题目问的是品种主效应。",
      ],
    },
  },
};

export default guides;
