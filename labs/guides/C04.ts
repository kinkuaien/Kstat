import type { Guides, Row, Tone, Trace } from "./types.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import {
  binomialPMF,
  distribution,
  exactBinomial,
  fmt,
  interval,
  invZ,
  mean,
  normalParts,
  normalPDF,
  sampleVariance,
  seq,
  square,
  sum,
  zCDF,
} from "../stats.ts";

const num = (value: number, digits = 4) => {
  const magnitude = Math.abs(value);
  if (magnitude === 0 || magnitude >= 1e-5) return fmt(value, digits);
  if (magnitude >= 1e-9) return value.toFixed(11).replace(/0+$/, "");
  const [factor, exponent] = value.toExponential(3).split("e-");
  return `${factor}×10⁻${Array.from(exponent, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]).join("")}`;
};
const measured = (label: string, value: number, tone: Tone = "green", digits = 4): Row =>
  row(label, value, tone, num(value, digits));
const curve = (lo: number, hi: number, f: (x: number) => number, steps = 160): Trace["points"] =>
  seq(steps + 1).map((i) => {
    const x = i === steps ? hi : lo + (i * (hi - lo)) / steps;
    return [x, f(x)];
  });

export default {
  "C04-U01": {
    block: 4,
    title: "一组数字在均值图里记几次",
    setup:
      "从写有 0 到 9 的十张卡中等机会抽一张，记数后放回混匀。改每组张数并换一条示例记录，看这一组怎样在全部可能样本的均值图里留下一个点。",
    controls: [
      pick("每组张数", ["2", "3", "5"], 2),
      pick("示例记录", ["从 0 起的偶数", "全是 4", "重复抽到 9"]),
    ],
    compare: { label: "五张都抽到 4", values: [2, 1] },
    frames: ([size, example]) => {
      const n = [2, 3, 5][size],
        data = [
          [0, 2, 4, 6, 8],
          [4, 4, 4, 4, 4],
          [9, 9, 2, 3, 7],
        ][example].slice(0, n);
      const total = sum(data),
        avg = mean(data),
        s2 = sampleVariance(data),
        all = 10 ** n;
      // counts[s] is the number of ordered samples with sum s, including repeated cards.
      let counts = [1];
      for (let i = 0; i < n; i++) {
        const next = seq(counts.length + 9).map(() => 0);
        counts.forEach((count, s) => {
          for (let j = 0; j <= 9; j++) next[s + j] += count;
        });
        counts = next;
      }
      return [
        {
          title: "先看总体有哪几张卡",
          why: "这里的总体就是十张不同的卡。每抽完一次都放回并重新混匀，下一次仍有十种等可能结果，同一个数可以再次出现。",
          math: [tex`P(X_i=j)=\frac1{10}\quad(j=0,\ldots,9)`, tex`\mu=\frac{0+1+\cdots+9}{10}=4.5`],
          result: `示例第一张为 ${data[0]}，再抽到 ${data[0]} 的机会仍是 1/10。总体平均数 4.5 本身没有写在卡上。`,
          figure: tiles(
            "一格一张卡，紫色标出示例的第一张，抽完仍会放回。",
            5,
            seq(10).map((j) => cell(j, j === data[0] ? "purple" : "gray")),
          ),
        },
        {
          title: "一组原始值先全部保留",
          why: "一组中每次抽到的数都算一个观察。样本均值是数字之和除以本组张数，重复的卡也要重复计入分子和分母。",
          math: tex`\bar x=\frac{${data.join("+")}}{${n}}=\frac{${total}}{${n}}`,
          result: `这一组的和为 ${total}，均值约为 ${num(avg)}。数轴上共有 ${n} 个原始点，这组只给均值图贡献一个均值。`,
          figure: line(
            "点代表原始数字，参考线是这组数字的平均位置。",
            -0.5,
            9.5,
            data.map((t, i) => row(`第 ${i + 1} 张`, t)),
            [measured("本组均值", avg, "purple")],
          ),
        },
        {
          title: "同一组还可以记录分散程度",
          why: "先减去本组均值，再将偏差平方相加。因为离差和固定为零，估计方差时分母为 n−1，开方得到样本标准差。",
          math: tex`s^2=\frac{\sum_i(x_i-\bar x)^2}{${n - 1}},\quad s=\sqrt{s^2}`,
          result: `这一组给方差图贡献约 ${num(s2)}，给标准差图贡献约 ${num(Math.sqrt(s2))}。${s2 === 0 ? "各张相同，离差全为零。" : "即使均值相同，其他组也可能分得更散。"}`,
          figure: table(
            "每行是一张卡，右列相加才是方差的分子。",
            ["读数", "离差", "离差平方"],
            data.map((t) => [t, num(t - avg), cell(num(square(t - avg)))]),
          ),
        },
        {
          title: "合并均值相同的所有记录",
          why: "每个位置都有十种选择，按顺序共有 10 的 n 次方组等可能记录。均值相同等价于总分相同，统计这些组的数量再除以全部组数。",
          math: tex`P(\bar X=${total}/${n})=\frac{${counts[total]}}{10^{${n}}}`,
          result: `全部 ${all} 组里有 ${counts[total]} 组的总分是 ${total}，对应均值的概率为 ${num(counts[total] / all, 5)}。每个点已合并相同均值的重复记录。`,
          figure: {
            kind: "plot",
            caption: "这是枚举得到的均值抽样分布，竖线对准示例那组的均值。",
            x: "每组均值",
            y: "该均值的概率",
            marks: [measured("示例均值", avg, "purple")],
            series: [
              {
                label: "均值概率",
                tone: "green",
                mode: "dots",
                points: counts.map((v, s) => [s / n, v / all]),
              },
            ],
          },
        },
      ];
    },
    check: {
      question: "独立抽取 12 组叶片，每组 4 片，各组分别计算一次样本方差。用于画方差抽样分布的记录有多少个？",
      answers: ["48 个", "12 个", "4 个"],
      correct: 1,
      feedback: [
        "48 是原始叶片数，每片本身不提供一组方差。",
        "每组只产生一个方差，12 个方差即使相同也要保留。",
        "4 是计算每个方差用到的组内片数。",
      ],
    },
  },
  "C04-U02": {
    block: 0,
    title: "估计平均质量，检验指定值",
    setup:
      "假设果实质量服从正态分布，总体标准差已知为 8 克，独立抽取一组。改变样本均值、样本量和待检验的平均质量，比较 95% 区间与双侧 5% 检验。",
    controls: [
      dial("样本均值", 96, 106, 1, 106, "克"),
      pick("果实个数", ["4", "16", "36"], 1),
      dial("假设均值", 98, 102, 1, 100, "克"),
    ],
    compare: { label: "同样均值只抽 4 个", values: [106, 0, 100] },
    frames: ([avg, size, ref]) => {
      const n = [4, 16, 36][size],
        ci = interval("已知 σ", avg, 8, n, 0.95),
        se = 8 / Math.sqrt(n),
        z = (avg - ref) / se;
      const critical = ci.critical ?? invZ(0.975),
        p = 2 * zCDF(-Math.abs(z)),
        rejected = p < 0.05;
      return [
        {
          title: "先量一组均值的波动",
          why: "单个果实的标准差是 8 克。独立取 n 个做平均，方差缩为原来的 n 分之一，标准差要除以根号 n，这叫均值的标准误。",
          math: tex`\sigma_{\bar X}=\frac{\sigma}{\sqrt n}=\frac8{\sqrt{${n}}}`,
          result: `一组 ${n} 个的平均质量通常围绕总体均值波动，标准误约为 ${num(se)} 克。后面两问都用这个尺度。`,
          figure: bars("两条都以克计，分别对应个体和组均值。", [
            row("单个标准差", 8, "gray"),
            measured("均值标准误", se),
          ]),
        },
        {
          title: "估计时以样本均值为中心",
          why: "均值减总体中心再除以标准误，服从标准正态。取中间 95% 的范围，再把未知均值移到中间，区间就从样本均值向两边各伸约 1.96 个标准误。",
          math: [tex`c=\Phi^{-1}(0.975)\approx1.96`, tex`\bar x\pm c\,\frac{\sigma}{\sqrt n}`],
          result: `点估计为 ${avg} 克，95% 置信区间约为 ${num(ci.low, 3)} 至 ${num(ci.high, 3)} 克。反复按此方法抽样作区间，长期约 95% 的区间会覆盖真均值。`,
          figure: line(
            "色带估计总体均值，点为样本均值，参考线是准备检验的数，单位为克。",
            Math.min(ci.low, ref) - 1,
            Math.max(ci.high, ref) + 1,
            [row("样本均值", avg)],
            [row("假设值", ref, "purple")],
            [ci.low, ci.high],
          ),
        },
        {
          title: "检验时先假定一个中心",
          why: "零假设规定总体均值为给定数。分子改成样本均值减这个数，分母仍是均值的标准误。偏高和偏低都算异常，所以看绝对值。",
          math: [tex`H_0\colon\mu=${ref}`, tex`z=\frac{${avg}-${ref}}{8/\sqrt{${n}}}\approx ${num(z)}`],
          result: `观察差为 ${avg - ref} 克，距假设中心约 ${num(Math.abs(z))} 个标准误。点落在两条界线${rejected ? "外" : "内"}。`,
          figure: line(
            "单位改成标准误，色带覆盖零假设下标准正态中间的 95%。",
            Math.min(-3, z - 0.5),
            Math.max(3, z + 0.5),
            [measured("观测", z)],
            [measured("左界", -critical, "purple"), measured("右界", critical, "purple")],
            [-critical, critical],
          ),
        },
        {
          title: "核对区间与双侧检验",
          why: "假定零假设成立，把至少这么远的两侧概率加起来就是双侧 P 值。它与 5% 比较，对应检查同一个假设值有没有落在 95% 区间内。",
          math: tex`p=2\Phi(-|z|)`,
          result: `双侧 P 值约为 ${num(p, 9)}，${ref} 克在区间${rejected ? "外，按 5% 水平拒绝这个均值假设。" : "内，没有足够证据拒绝，不能因此证明它为真。"}`,
          figure: table(
            "第一行比较假设值与区间，第二行比较观察结果的极端程度与阈值。",
            ["路径", "比较对象", "判读"],
            [
              ["区间", `${ref} 克`, rejected ? cell("区间外", "orange") : cell("区间内")],
              [
                "双侧检验",
                `P ${rejected ? "＜" : "＞"} 0.05`,
                rejected ? cell("拒绝", "orange") : cell("未拒绝"),
              ],
            ],
          ),
        },
      ];
    },
    check: {
      question: "研究者事先要检验平均长度是否等于 12 厘米，得到双侧 P 值 0.08。按 5% 水平应怎样说？",
      answers: ["均值为 12 的概率是 8%", "已经证明均值为 12", "证据不足以拒绝 12"],
      correct: 2,
      feedback: [
        "P 值在给定假设后计算，不能反过来当成假设的概率。",
        "未拒绝仍可能存在其他与记录相容的均值。",
        "0.08 大于预设的 0.05，观察到的偏差尚不足以拒绝该假设。",
      ],
    },
  },
  "C04-U03": {
    block: 1,
    title: "多测几片叶，还是多测几组",
    setup:
      "设叶长服从均值 50 毫米的正态分布，各组都独立抽取 n 片，重复 B 组。改变总体标准差、每组片数或重复组数，看一组均值超过 52 毫米的机会怎样变化。",
    controls: [
      pick("每组片数 n", ["4", "16", "64"]),
      pick("重复组数 B", ["25", "100", "400"], 1),
      pick("总体标准差", ["4 毫米", "8 毫米"]),
    ],
    compare: { label: "每组增至 16 片", values: [1, 1, 0] },
    frames: ([size, repeats, spread]) => {
      const n = [4, 16, 64][size],
        b = [25, 100, 400][repeats],
        sd = [4, 8][spread],
        v = sd * sd;
      const se = sd / Math.sqrt(n),
        z = 2 / se,
        p = zCDF(-z),
        mc = Math.sqrt((p * (1 - p)) / b);
      return [
        {
          title: "先数一组里有几个数",
          why: "均值把本组每个观察按相同权重 1/n 相加。每片叶的期望都是 50 毫米，先相加再除以本组片数，中心仍在 50。",
          math: [tex`\bar X=\frac{X_1+\cdots+X_n}{n}`, tex`E(\bar X)=\frac{${n}\times50}{${n}}=50`],
          result: `一组总长的期望为 ${50 * n} 毫米，除以 ${n} 得 50 毫米。${b} 组一共测 ${n * b} 片，只给均值图留下 ${b} 个数。`,
          figure: table(
            "按行辨认抽样单位，最后一行统计工作量。",
            ["记录", "片数", "均值个数"],
            [
              ["一组", cell(n), 1],
              ["全部组", n * b, cell(b, "purple")],
            ],
          ),
        },
        {
          title: "总长先把方差相加",
          why: "总长的离差是各片叶长离差之和。展开平方后，不同叶片的离差乘积因独立而平均为零，所以只剩 n 份单片方差。",
          math: [
            tex`S=\sum_{i=1}^n X_i`,
            tex`\operatorname{Var}(S)=\sum_i\operatorname{Var}(X_i)=${n}\times ${v}=${n * v}`,
          ],
          result: `单片方差为 ${v} 毫米²，总长方差为 ${n * v} 毫米²，恰好是 ${n} 倍。相加的是方差，标准差要等最后再开方。`,
          figure: bars("都按平方毫米比较。第二条含一整组的波动。", [
            row("单片方差", v, "purple"),
            row("总长方差", n * v),
          ]),
        },
        {
          title: "总长除以 n，方差除以 n²",
          why: "总长换成均值，每次偏离中心的距离也除以 n。方差按平方距离算，分母出现 n²，再与分子里的一个 n 约掉。",
          math: [
            tex`\operatorname{Var}(\bar X)=\frac{\operatorname{Var}(S)}{n^2}=\frac{${n * v}}{${n ** 2}}=${v / n}`,
            tex`\sigma_{\bar X}=\sqrt{\frac{\sigma^2}{n}}=\frac{${sd}}{\sqrt{${n}}}=${se}`,
          ],
          result: `均值方差为 ${v / n} 毫米²，开方得到标准误 ${se} 毫米。两条密度曲线的中心相同，均值曲线更窄。`,
          figure: {
            kind: "plot",
            caption: "紫色看单片叶长，绿色看一组均值，每条曲线的总面积都是 1。",
            x: "长度（毫米）",
            y: "密度（每毫米）",
            marks: [row("中心", 50, "gray")],
            series: [
              {
                label: "单片",
                tone: "purple",
                points: curve(50 - 4 * sd, 50 + 4 * sd, (x) => normalPDF(x, 50, sd), 320),
              },
              {
                label: "组均值",
                tone: "green",
                points: curve(50 - 4 * sd, 50 + 4 * sd, (x) => normalPDF(x, 50, se), 320),
              },
            ],
          },
        },
        {
          title: "问均值超过 52 的概率",
          why: "独立的正态观测取平均仍服从正态分布。分子是界限与总体均值之差，分母要用一组均值的标准误，标准化后取右尾。",
          math: [tex`z=\frac{52-50}{${se}}=${z}`, tex`P(\bar X>52)=1-\Phi(${z})`],
          result: `52 毫米比中心高 ${z} 个标准误，超过它的机会约为 ${num(p * 100, 5)}%。总体非正态时须另外判断正态近似是否合适。`,
          figure: {
            kind: "plot",
            caption: "只给 52 毫米右侧着色，图到中心右侧五个标准误为止，计算包含全部右尾。",
            x: "组均值（毫米）",
            y: "密度（每毫米）",
            marks: [row("界限", 52, "orange")],
            series: [
              {
                label: "超过 52",
                mode: "area",
                tone: "green",
                points: curve(52, 50 + 5 * se, (x) => normalPDF(x, 50, se)),
              },
              {
                label: "组均值",
                tone: "blue",
                points: curve(50 - 5 * se, 50 + 5 * se, (x) => normalPDF(x, 50, se)),
              },
            ],
          },
        },
        {
          title: "多做几组改变了什么",
          why: "每组是否超过 52 只记 0 或 1，它的概率记为 p。独立重复 B 组，超过的组数平均为 B 乘 p，超过的组所占比例另有自己的标准误。",
          math: [
            tex`E(K)=Bp,\quad \sigma_{K/B}=\sqrt{\frac{p(1-p)}{B}}`,
            tex`\sigma_{\bar X}=\frac{\sigma}{\sqrt n}`,
          ],
          result: `做 ${b} 组预计有约 ${num(b * p, 5)} 组超过界限。把组数再乘 4，超过比例的标准误减半，一组均值的标准误仍为 ${se} 毫米。`,
          figure: table(
            "每组片数相同，比较两种重复次数。中列以毫米计，末列按比例计。",
            ["组数", "均值标准误", "比例标准误"],
            [
              [b, se, cell(num(mc, 6))],
              [4 * b, se, cell(num(mc / 2, 6))],
            ],
          ),
        },
      ];
    },
    check: {
      question: "同一林地独立抽样，想把一组平均树高的标准误降到原来的三分之一。每组原取 4 株，现在应取多少株？",
      answers: ["36 株", "12 株", "仍取 4 株，多做三组"],
      correct: 0,
      feedback: [
        "标准误与容量的平方根成反比，容量要乘 9，4 乘 9 得 36。",
        "容量乘 3 只让标准误除以根号 3。",
        "另做几组能帮助认识波动大小，却不会缩小单组均值的标准误。",
      ],
    },
  },
  "C04-U04": {
    block: 1,
    title: "把未知标准差换成样本估计",
    setup:
      "从正态总体独立测量叶宽，总体标准差未知，想看样本均值比假设的 10 毫米高多少。调整片数、均值和样本方差，观察 t 值与上侧 5% 界限。",
    controls: [
      pick("样本片数 n", ["3", "6", "10", "31"], 1),
      dial("平均叶宽", 9, 13, 1, 12, "毫米"),
      pick("样本方差 s²", ["4 毫米²", "6 毫米²", "9 毫米²"], 1),
    ],
    compare: { label: "同样均值，样本更分散", values: [1, 12, 2] },
    frames: ([size, avg, spread]) => {
      const n = [3, 6, 10, 31][size],
        v = [4, 6, 9][spread],
        nu = n - 1,
        s = Math.sqrt(v),
        se = s / Math.sqrt(n);
      const d = avg - 10,
        t = d / se,
        dist = distribution("t", nu),
        tc = dist.q(0.95),
        zc = invZ(0.95),
        tail = dist.upper(t);
      return [
        {
          title: "为什么少一个自由度",
          why: "同组叶宽减去本组平均数后，所有离差相加为零。前 n−1 个离差一旦给定，最后一个只能补足零，所以估计方差有 n−1 个自由度。",
          math: [
            tex`\sum_i(x_i-\bar x)=0,\qquad \nu=${n}-1=${nu}`,
            tex`\sum_i(x_i-\bar x)^2=\nu s^2=${nu * v}`,
          ],
          result: `${n} 片有 ${nu} 个自由度。把给定的样本方差 ${v} 毫米²乘回 ${nu}，就还原出离差平方和 ${nu * v} 毫米²。`,
          figure: {
            kind: "parts",
            caption: "一份约束来自估计中心，剩余部分是可自由变化的离差数。",
            max: n,
            rows: [{ label: "离差个数", parts: [row("自由", nu), row("受约束", 1, "purple")] }],
          },
        },
        {
          title: "分母要估的是均值的波动",
          why: "样本方差先开方才是以毫米计的样本标准差 s。要衡量整组均值，就再除以根号 n，估计原本未知的总体标准误。",
          math: [tex`s=\sqrt{${v}},\quad s_{\bar x}=\frac{s}{\sqrt n}=\sqrt{\frac{${v}}{${n}}}`],
          result: `样本标准差约为 ${num(s)} 毫米，估计的均值标准误约为 ${num(se)} 毫米。重新抽样时这个分母也会改变。`,
          figure: bars("两条都按毫米计，第二条才进入 t 值的分母。", [
            measured("样本标准差", s, "gray"),
            measured("均值标准误", se),
          ]),
        },
        {
          title: "分子保留差距的方向",
          why: "从本组均值减去假设的总体均值 10，得到带正负号的距离。除以刚估计的标准误，把毫米换成没有单位的倍数。",
          math: tex`t=\frac{\bar x-10}{s/\sqrt n}=\frac{${avg}-10}{\sqrt{${v}/${n}}}\approx ${num(t)}`,
          result: `分子为 ${d} 毫米。${d === 0 ? "样本均值和假设中心相同，t 等于零。" : `样本均值比假设中心${d > 0 ? "高" : "低"}约 ${num(Math.abs(t))} 个估计标准误。`}`,
          figure: line(
            "原单位数轴上点与中心线相距多少毫米，色带给出中心左右各一份估计标准误。",
            Math.min(10 - se, avg) - 1,
            Math.max(10 + se, avg) + 1,
            [row("均值", avg)],
            [row("假设中心", 10, "purple")],
            [10 - se, 10 + se],
          ),
        },
        {
          title: "为何换成 t 分布",
          why: "假设成立时，若用真标准差 σ，均值标准化得到 Z。独立正态样本中，样本方差构成的卡方量 U 与 Z 独立。用 U 校正分母，未知的 σ 恰好消去。",
          math: [
            tex`Z=\frac{\bar X-10}{\sigma/\sqrt n},\qquad U=\frac{\nu S^2}{\sigma^2}`,
            tex`\frac{Z}{\sqrt{U/\nu}}=\frac{\bar X-10}{S/\sqrt n}\sim t_{${nu}}`,
          ],
          result: `自由度 ${nu} 的 t 曲线比标准正态尾部厚。以 2 为界，t 的右尾约为 ${num(dist.upper(2), 5)}，标准正态约为 ${num(zCDF(-2), 5)}。`,
          figure: {
            kind: "plot",
            caption: "两条曲线都关于 0 对称，竖线右边的面积可以比较尾部。",
            x: "标准化值",
            y: "密度",
            marks: [row("比较点", 2, "orange")],
            series: [
              { label: `t（${nu}）`, tone: "green", points: curve(-5, 5, dist.pdf) },
              { label: "标准正态", tone: "purple", points: curve(-5, 5, (x) => normalPDF(x, 0, 1)) },
            ],
          },
        },
        {
          title: "同留 5%，各要走多远",
          why: "只关心偏高，临界值右边留 5%，所以查累计 95% 的位置。t 尾部较厚，达到同样尾面积要走得更远，判断时用本组自由度。",
          math: [
            tex`P(T_{${nu}}>t_{0.05,${nu}})=0.05`,
            tex`t_{0.05,${nu}}\approx ${num(tc)} > z_{0.05}\approx ${num(zc)}`,
          ],
          result: `观测 t 约为 ${num(t)}，${t > tc ? "超过" : "未超过"} t 界限，右尾约为 ${num(tail, 8)}。${t > zc && t <= tc ? "误用正态界限会把这次判成超过。" : "即使两种界限给出相同判断，分母来自样本，仍应查 t。"}`,
          figure: table(
            "尾面积固定，比较两种分布给出的右侧界限。",
            ["分布", "上侧 5% 界限", "观测值是否超过"],
            [
              [`t（${nu}）`, cell(num(tc)), t > tc ? "超过" : "未超过"],
              ["标准正态", num(zc), t > zc ? "超过" : "未超过"],
            ],
          ),
        },
      ];
    },
    check: {
      question:
        "从正态总体独立抽 9 片叶，样本标准差为 6 毫米，总体标准差未知。构造单样本均值的 t 值，分母和自由度各是多少？",
      answers: ["6 毫米，自由度 9", "2 毫米，自由度 8", "2 毫米，自由度 9"],
      correct: 1,
      feedback: [
        "6 毫米描述单片的分散，均值要再除以根号 9，且估计了中心。",
        "样本标准差除以 3 得 2 毫米，9 个离差受一条和为零的约束。",
        "分母算对了，但用本组均值计算样本方差会少一个自由度。",
      ],
    },
  },
  "C04-U05": {
    block: 3,
    title: "从达标个数换到达标比率",
    setup:
      "独立抽查一批果实，假设每个果实达标的概率都为 p。调整抽查个数、总体达标率和这次的样本达标率，对照同一结果在两条横轴上的位置。",
    controls: [
      pick("抽查个数 n", ["10", "30", "50"], 1),
      pick("总体达标率 p", ["10%", "30%", "50%"], 1),
      dial("样本达标率", 10, 50, 10, 30, "%"),
    ],
    compare: { label: "总体达标率只有 10%", values: [1, 0, 30] },
    frames: ([size, rate, observed]) => {
      const n = [10, 30, 50][size],
        p = [0.1, 0.3, 0.5][rate],
        k = (n * observed) / 100,
        h = k / n;
      const masses = seq(n + 1).map((i) => binomialPMF(i, n, p)),
        mu = n * p,
        sd = Math.sqrt(n * p * (1 - p)),
        se = sd / n,
        z = (k - mu) / sd;
      const area = (j: number) => normalParts(j - 0.5, j + 0.5, mu, sd).middle;
      return [
        {
          title: "把一批结果压成两个数",
          why: "每个达标果实给 1，未达标给 0。把这一串数相加得到达标数 M，再除以抽查总数 n 就得到样本比率。",
          math: tex`M=\sum_{i=1}^n X_i,\quad \hat p=\frac{M}{n}=\frac{${k}}{${n}}=${h}`,
          result: `这批 ${n} 个里有 ${k} 个达标，另有 ${n - k} 个未达标。记录给出 ${observed}%，模型中的总体达标率为 ${num(p * 100)}%，两者来源不同。`,
          figure: {
            kind: "parts",
            caption: "整条代表本批抽查个数，绿色代表达标个数。",
            max: n,
            rows: [{ label: "本批", parts: [row("达标", k), row("未达标", n - k, "gray")] }],
          },
        },
        {
          title: "先看恰好几个达标",
          why: "次数固定、各个结果独立且达标率相同，达标数服从二项分布。指定 k 个位置有许多种选法，每种排列的概率相同。",
          math: tex`P(M=${k})=\binom{${n}}{${k}}p^{${k}}(1-p)^{${n - k}}`,
          result: `从 0 到 ${n} 共 ${n + 1} 个可能的计数。竖线在 ${k}，这个点的高度约为 ${num(masses[k], 7)}。${masses[k] < 1e-9 ? "负指数表示小数点向左移动的位数。" : ""}`,
          figure: {
            kind: "plot",
            caption: "横轴每次增加一个果实，纵轴是恰好这个数的概率。",
            x: "达标个数",
            y: "点概率",
            xlim: [0, n],
            marks: [row("本批", k, "purple")],
            series: [
              { label: "二项概率", tone: "green", mode: "dots", points: masses.map((mass, i) => [i, mass]) },
            ],
          },
        },
        {
          title: "只把横轴除以抽查总数",
          why: "当 n 固定时，比率等于 k/n 与次数等于 k 指向同一批样本。只需移动横坐标，点高仍是原来的概率。",
          math: tex`P(\hat p=${h})=P(M=${k}),\qquad \Delta\hat p=1/${n}`,
          result: `原来 ${k} 个的位置现在标作 ${h}，仍有 ${n + 1} 个点，高度仍约为 ${num(masses[k], 7)}。相邻比率相差 1/${n}，中间没有别的可能值。`,
          figure: {
            kind: "plot",
            caption: "绿色点与次数图逐一对应，横轴已换成 0 到 1 的比率。",
            x: "达标比率",
            y: "点概率",
            xlim: [0, 1],
            marks: [row("本批", h, "purple")],
            series: [
              {
                label: "比率概率",
                tone: "green",
                mode: "dots",
                points: masses.map((mass, i) => [i / n, mass]),
              },
            ],
          },
        },
        {
          title: "分子分母一起换单位",
          why: "次数的标准差是二项方差开方。换成比率时，观测值、中心和标准差都除以 n，标准化倍数里的 n 就约掉了。",
          math: [
            tex`\sigma_{\hat p}=\frac{\sqrt{np(1-p)}}{n}=\sqrt{\frac{p(1-p)}n}`,
            tex`\frac{M-np}{\sqrt{np(1-p)}}=\frac{\hat p-p}{\sigma_{\hat p}}\approx ${num(z)}`,
          ],
          result: `次数偏差为 ${num(k - mu)} 个，比率偏差为 ${num(observed - p * 100)} 个百分点。按各自的尺度相除，带符号的偏离倍数都约为 ${num(z)}。`,
          figure: table(
            "从第一行到第二行，后三列都除以同一个 n。",
            ["单位", "观测", "中心", "标准差"],
            [
              ["个数", k, num(mu), num(sd)],
              ["比率", h, p, cell(num(se))],
            ],
          ),
        },
        {
          title: "用格子面积检查正态近似",
          why: "比率仍为离散量。用正态近似时，将目标比率左右各拓半格，求连续曲线下的面积，再和对应的二项概率比较。",
          math: [
            tex`Y\sim N\!\left(p,\frac{p(1-p)}n\right),\quad d=\frac{1}{2n}`,
            tex`P(\hat p=${h})\approx P(${h}-d<Y\le ${h}+d)`,
          ],
          result: `比率 ${h} 左右各取半格，近似面积约为 ${num(area(k), 7)}。预期达标 ${num(mu)} 个、未达标 ${num(n - mu)} 个，${Math.min(mu, n - mu) < 5 ? "有一类很少，要特别提防近似误差。" : "即使两类都不少，尾部仍宜用二项值核对。"}`,
          figure: {
            kind: "plot",
            caption: "比较每格的精确概率和近似面积，正态在两端格子以外还可能留有面积。",
            x: "达标比率",
            y: "每格概率",
            marks: [row("本批", h, "orange")],
            series: [
              {
                label: "二项精确",
                mode: "dots",
                tone: "green",
                points: masses.map((mass, i) => [i / n, mass]),
              },
              {
                label: "正态格面积",
                mode: "dots",
                tone: "purple",
                points: masses.map((_, i) => [i / n, area(i)]),
              },
            ],
          },
        },
      ];
    },
    check: {
      question: "独立检查 20 盏灯，已知亮灯个数的标准差为 2 盏。亮灯比率的标准误是多少？",
      answers: ["0.01", "约 0.447", "0.1"],
      correct: 2,
      feedback: [
        "0.01 是比率方差，还需要开平方。",
        "个数已经是 20 次之和，换成比率时整个数要直接除以 20。",
        "把亮灯个数除以 20，标准差也按同一比例缩小，2 除以 20 得 0.1。",
      ],
    },
  },
  "C04-U06": {
    block: 3,
    title: "换一个中心，少一个自由度",
    setup:
      "从正态总体独立抽到一组长度记录，单位为厘米。换一组记录或改变给定的总体均值和标准差，分别绕真均值与样本均值计算平方和。",
    controls: [
      pick("长度记录", ["2、4、6", "1、3、5、7", "4、4、5、6、6"]),
      dial("总体均值 μ", 3, 5, 1, 3, "厘米"),
      dial("总体标准差 σ", 1, 3, 1, 2, "厘米"),
    ],
    compare: { label: "真均值也为 4 厘米", values: [0, 4, 2] },
    frames: ([idx, mu, sd]) => {
      const data = [
          [2, 4, 6],
          [1, 3, 5, 7],
          [4, 4, 5, 6, 6],
        ][idx],
        n = data.length,
        avg = mean(data),
        nu = n - 1;
      const ss0 = sum(data.map((x) => square(x - mu))),
        ss = sum(data.map((x) => square(x - avg))),
        gap = n * square(avg - mu);
      const v = sd ** 2,
        s2 = ss / nu,
        q0 = ss0 / v,
        q = ss / v,
        dist = distribution("χ²", nu),
        known = distribution("χ²", n);
      return [
        {
          title: "按真均值逐项标准化",
          why: "每条记录先减去已知总体均值，再除以单次观察的总体标准差。若模型成立，得到的各个 Z 相互独立，且都服从标准正态。",
          math: tex`Z_i=\frac{X_i-\mu}{\sigma}=\frac{X_i-${mu}}{${sd}}`,
          result: `第一条 ${data[0]} 厘米与中心差 ${data[0] - mu} 厘米，标准化约为 ${num((data[0] - mu) / sd)}。最后一列先逐个平方，免得正负相消。`,
          figure: table(
            "从左到右先减、再除、再平方，显示值经过舍入。",
            ["长度", "减真均值", "标准化", "平方"],
            data.map((t) => [t, t - mu, num((t - mu) / sd), cell(num(square(t - mu) / v))]),
          ),
        },
        {
          title: "逐个累加得到卡方量",
          why: "一个独立标准正态量的平方贡献一个自由度。各项除以同一个标准差再平方，等于把原始离差平方和整体除以总体方差。",
          math: [
            tex`Q_\mu=\sum_i Z_i^2=\frac{\sum_i(X_i-\mu)^2}{\sigma^2}`,
            tex`Q_\mu\sim\chi^2_{${n}},\quad q_\mu=\frac{${ss0}}{${v}}`,
          ],
          result: `分子为 ${ss0} 厘米²，分母为 ${v} 厘米²，末条累加到约 ${num(q0)}。这里真均值事先给定，保留 ${n} 个自由度。`,
          figure: bars(
            "每条累加到对应一项，若这一项离差为零，长度就和上一条一样。",
            data.map((_, i) =>
              measured(
                `前 ${i + 1} 项`,
                sum(data.slice(0, i + 1).map((t) => square(t - mu))) / v,
                i + 1 === n ? "green" : "gray",
              ),
            ),
          ),
        },
        {
          title: "让样本自己决定中心",
          why: "每个原离差可以拆成离样本中心的差，加上两个中心之差。展开平方后，样本离差和为零，交叉项消失，只留两部分。",
          math: [tex`\sum_i (X_i-\bar X)=0`, tex`\sum_i(X_i-\mu)^2=\sum_i(X_i-\bar X)^2+n(\bar X-\mu)^2`],
          result: `样本中心为 ${avg} 厘米。原平方和 ${ss0} 分成组内 ${ss} 和中心偏移 ${gap} 两部分，单位都是厘米²。${gap === 0 ? "两个中心恰好相同，偏移项为零。" : "换成样本中心后只保留组内部分。"}`,
          figure: {
            kind: "parts",
            caption: "上条是绕真均值的平方和，下条只保留绕样本均值的部分。",
            max: ss0,
            rows: [
              { label: "真均值", parts: [row("组内", ss), ...(gap ? [row("中心偏移", gap, "purple")] : [])] },
              { label: "样本均值", parts: [row("组内", ss)] },
            ],
          },
        },
        {
          title: "用自由度还原分子",
          why: "样本离差必须加成零，最后一项由前面的决定。样本方差用组内平方和除以 n−1，构造卡方量时要先乘回来，再除以总体方差。",
          math: [
            tex`s^2=\frac{${ss}}{${nu}},\qquad \nu=${n}-1=${nu}`,
            tex`Q_{\bar X}=\frac{(n-1)S^2}{\sigma^2}\sim\chi^2_{${nu}}`,
          ],
          result: `样本方差约为 ${num(s2)} 厘米²。分子还原为 ${ss}，分母仍是 ${v}，卡方值约为 ${num(q)}，不带单位。`,
          figure: table(
            "按每个中心所在行配齐分子、分母与自由度。",
            ["中心", "平方和", "总体方差", "自由度", "卡方值"],
            [
              ["真均值", ss0, v, n, num(q0)],
              ["样本均值", cell(ss), v, cell(nu), cell(num(q))],
            ],
          ),
        },
        {
          title: "数值相同也要分清曲线",
          why: "在独立正态样本下，估计中心后剩下的波动可以分解为 n−1 个独立标准正态分量的平方和。自由度决定参考分布，不能只凭卡方值选曲线。",
          math: tex`P(Q_{\bar X}\ge q)=P\!\left(\chi^2_{${nu}}\ge\frac{${ss}}{${v}}\right)`,
          result: `按真中心查 ${n} 个自由度，右尾约 ${num(known.upper(q0), 7)}。用样本中心查 ${nu} 个自由度，右尾约 ${num(dist.upper(q), 7)}。${gap === 0 ? "两个卡方值相等，右尾仍然不同。" : "两条都按各自观测值向右求面积。"}`,
          figure: bars(
            "两条表示各自曲线在相应卡方值右侧的概率，按 0 到 1 比较。",
            [measured("真均值", known.upper(q0), "purple", 7), measured("样本均值", dist.upper(q), "green", 7)],
            1,
          ),
        },
      ];
    },
    check: {
      question: "独立正态样本有 5 个数，按样本均值算出的样本方差为 3，总体方差为 2。相应卡方值及自由度是多少？",
      answers: ["值 6，自由度 4", "值 7.5，自由度 5", "值 1.5，自由度 4"],
      correct: 0,
      feedback: [
        "4 乘 3 还原平方和 12，再除以 2 得 6，估计中心后剩 4 个自由度。",
        "按样本均值求离差时已经用掉一个自由度，不能乘 5。",
        "3 除以 2 只是方差比，还漏乘了组内自由度 4。",
      ],
    },
  },
  "C04-U07": {
    block: 2,
    title: "两个均值相减，分母怎样合",
    setup:
      "两组独立正态样本的平均叶长为甲 17、乙 12 毫米，两份方差数值为 20 和 9 平方毫米。换样本量、假设的甲乙均值差和方差条件，看哪些数进入分母。",
    controls: [
      pick("方差条件", ["已知总体方差", "未知且同质", "未知不合并"], 2),
      pick("甲、乙样本量", ["5 和 9", "9 和 5", "9 和 9"]),
      dial("假设均值差 Δ", 0, 6, 1, 0, "毫米"),
    ],
    compare: { label: "改为同质合并", values: [1, 0, 0] },
    frames: ([mode, size, delta]) => {
      const [n, m] = [
          [5, 9],
          [9, 5],
          [9, 9],
        ][size],
        a = n - 1,
        b = m - 1,
        pool = (a * 20 + b * 9) / (a + b);
      const known = mode === 0,
        pooled = mode === 1,
        d = 5 - delta,
        v1 = (pooled ? pool : 20) / n,
        v2 = (pooled ? pool : 9) / m,
        se = Math.sqrt(v1 + v2);
      const df = pooled ? a + b : square(v1 + v2) / ((v1 * v1) / a + (v2 * v2) / b),
        t = d / se;
      const model = known ? "z" : pooled ? "合并 t" : "韦尔奇 t′",
        symbol = known ? "z" : pooled ? "t" : "t'";
      const p = 2 * (known ? zCDF(-Math.abs(t)) : distribution("t", df).upper(Math.abs(t)));
      return [
        {
          title: "先固定甲减乙",
          why: "同一方向写两次。观察差 D 用甲的样本均值减乙的样本均值，假设差 Δ 也按甲减乙写。分子保留观察差偏离假设差的方向。",
          math: [tex`D=17-12=5,\qquad\Delta=\mu_1-\mu_2`, tex`D-\Delta=5-${delta}=${d}`],
          result: `样本中甲的均值比乙高 5 毫米，相对假设差的偏离为 ${d} 毫米。${d < 0 ? "甲仍更长，但比假设的差距小。" : d === 0 ? "两种差距恰好相同。" : "观察到的差距比假设的大。"}`,
          figure: line(
            "在同一条差值数轴上比较观测与假设，单位为毫米。",
            -1,
            7,
            [row("观测差", 5)],
            [row("假设差", delta, "purple")],
          ),
        },
        {
          title: "判断两组各用哪份方差",
          why: known
            ? "已知的是两个总体方差，分别除以各自样本量就得到两个均值的方差。无需再用样本估计波动。"
            : pooled
              ? "把 20 和 9 读作样本方差。若总体方差相同，先乘回各自的组内自由度还原平方和，再除以总自由度，估计共同方差。"
              : "把 20 和 9 读作样本方差。没有同质依据时，各自估计本组的均值方差。每一项只除以本组样本量。",
          math: known
            ? tex`v_1=\frac{\sigma_1^2}{n_1}=\frac{20}{${n}},\quad v_2=\frac{\sigma_2^2}{n_2}=\frac9{${m}}`
            : pooled
              ? [
                  tex`s_p^2=\frac{${a}\cdot20+${b}\cdot9}{${a + b}}\approx ${num(pool)}`,
                  tex`v_1=s_p^2/${n},\quad v_2=s_p^2/${m}`,
                ]
              : tex`v_1=\frac{s_1^2}{n_1}=\frac{20}{${n}},\quad v_2=\frac{s_2^2}{n_2}=\frac9{${m}}`,
          result: `${pooled ? `两组都用合并方差约 ${num(pool)} 毫米²。` : known ? "两份方差由总体给定。" : "两组各用自己的样本方差。"}甲、乙对差值方差的贡献分别约为 ${num(v1)} 和 ${num(v2)} 毫米²。`,
          figure: table(
            "先选对每组所用的方差，再用该组的容量作分母。",
            ["组别", "容量", "采用的方差", "均值方差"],
            [
              ["甲", n, num(pooled ? pool : 20), cell(num(v1))],
              ["乙", m, num(pooled ? pool : 9), cell(num(v2), "purple")],
            ],
          ),
        },
        {
          title: "负号平方，两份波动相加",
          why: "两组相互独立，均值之间没有协方差项。相减时乙组系数是 −1，进入方差后要平方，所以两份贡献相加，再开方得到差的标准误。",
          math: [
            tex`${known ? tex`\sigma` : "s"}_D=\sqrt{v_1+(-1)^2v_2}`,
            tex`${symbol}=\frac{D-\Delta}{\sqrt{v_1+v_2}}\approx ${num(t)}`,
          ],
          result: `两段加起来约为 ${num(v1 + v2)} 毫米²，开方约为 ${num(se)} 毫米。把分子 ${d} 毫米除以它，${model} 值约为 ${num(t)}。`,
          figure: {
            kind: "parts",
            caption: "条长为差值方差的两份贡献，开平方前单位是平方毫米。",
            rows: [{ label: "方差合计", parts: [measured("甲", v1), measured("乙", v2, "purple")] }],
          },
        },
        {
          title: "按分母来源选参考分布",
          why: known
            ? "独立正态总体的均值差仍为正态。两份总体方差已知，分母是确定的标准误，假设成立时标准化量精确服从标准正态。"
            : pooled
              ? "独立正态且总体方差相同，合并方差与均值差独立。两组各估计了一个均值，自由度共少两个，假设成立时用精确 t 分布。"
              : "两份均值方差分别估计，各自带有误差。韦尔奇方法按它们的贡献和各组自由度折算一个近似自由度，可以保留小数。",
          math: known
            ? tex`Z\sim N(0,1)`
            : pooled
              ? tex`\nu=(${n}-1)+(${m}-1)=${a + b},\quad T\sim t_{${a + b}}`
              : [tex`\nu'=\frac{(v_1+v_2)^2}{v_1^2/${a}+v_2^2/${b}}`, tex`\nu'\approx ${num(df)}`],
          result: `${known ? "查标准正态，无需估计自由度" : pooled ? `查自由度为 ${df} 的 t 分布` : `按约 ${num(df)} 个自由度查 t 分布作近似`}，假设差为 ${delta} 毫米时，双侧 P 值约为 ${num(p, 6)}。`,
          figure: table(
            "双侧把与观察一样远及更远的两尾合起来，所用分布由方差条件决定。",
            ["方法", "分子", "分母", "统计量", "双侧 P"],
            [[model, d, num(se), cell(num(t)), num(p, 6)]],
          ),
        },
      ];
    },
    check: {
      question: "独立两组的均值方差分别为 4 和 9 平方毫米。甲减乙的标准误是多少毫米？",
      answers: ["5", "根号 5", "根号 13"],
      correct: 2,
      feedback: [
        "把两个标准差 2 和 3 直接相加，没有按独立方差的规则计算。",
        "观察值相减时方差中的系数要平方，不应把两份方差相减。",
        "两份均值方差已经分别算好，独立时先加成 13，再开平方。",
      ],
    },
  },
  "C04-U08": {
    block: 1,
    title: "两组达标率差几个百分点",
    setup:
      "按教材补充的独立二项样本模型，甲组检查 200 个果实，乙组有 120 个达标。改变甲组达标数、乙组总数或相减顺序，观察比率差和标准误。",
    controls: [
      dial("甲组达标数", 80, 160, 20, 120, "个"),
      pick("乙组总数", ["150", "200", "300"], 2),
      pick("相减顺序", ["甲减乙", "乙减甲"]),
    ],
    compare: { label: "改成乙减甲", values: [120, 2, 1] },
    frames: ([hits, size, reverse]) => {
      const n = [150, 200, 300][size],
        pa = hits / 200,
        pb = 120 / n,
        first = reverse ? "乙" : "甲",
        last = reverse ? "甲" : "乙";
      const a = reverse ? pb : pa,
        b = reverse ? pa : pb,
        d = a - b,
        va = (pa * (1 - pa)) / 200,
        vb = (pb * (1 - pb)) / n,
        se = Math.sqrt(va + vb);
      const pool = (hits + 120) / (200 + n),
        se0 = Math.sqrt(pool * (1 - pool) * (1 / 200 + 1 / n));
      return [
        {
          title: "两组各用本组分母",
          why: "先把各组的达标个数除以该组检查总数。相同个数放在不同大小的样本里，所占比例可以不同。",
          math: tex`\hat p_A=\frac{${hits}}{200}=${pa},\quad\hat p_B=\frac{120}{${n}}=${pb}`,
          result: `甲组达标 ${num(100 * pa)}%，乙组达标 ${num(100 * pb)}%。两条都把本组总数当作 100%，便于直接比较达标比例。`,
          figure: {
            kind: "parts",
            caption: "按各自的总数归一，绿色是达标比例，灰色是未达标比例。",
            max: 1,
            rows: [pa, pb].map((p, i) => ({
              label: i ? "乙组" : "甲组",
              parts: [measured("达标", p), measured("未达标", 1 - p, "gray")],
            })),
          },
        },
        {
          title: "相减前写下组序",
          why: "先写谁在前，再减去另一组的样本比率。比例差乘 100 才是百分点差。交换组序，大小不变，方向相反。",
          math: tex`D=${a}-${b}=${num(d)},\quad -D=${num(-d)}`,
          result: `按${first}减${last}，差为 ${num(100 * d)} 个百分点。${d === 0 ? "两组样本率恰好相等，换序仍为零。" : `${first}组比${last}组${d > 0 ? "高" : "低"} ${num(Math.abs(100 * d))} 个百分点。`}`,
          figure: line(
            "以零为界，正值表示前一组更高。两点给出两种顺序，单位为百分点。",
            -50,
            50,
            [measured(`${first}减${last}`, 100 * d), measured(`${last}减${first}`, -100 * d, "purple")],
            [row("无差异", 0, "gray")],
          ),
        },
        {
          title: "两组各贡献一份方差",
          why: "样本率是零一记录的均值。用各组样本率估计各自的波动，独立时先加两份均值方差，再开方。换序只会交换两项的位置。",
          math: [tex`v_i=\frac{\hat p_i(1-\hat p_i)}{n_i}`, tex`s_D=\sqrt{v_A+v_B}\approx ${num(se, 6)}`],
          result: `差的估计标准误约为 ${num(se * 100, 3)} 个百分点，两个方向都一样。组内某类太少时，不能只凭总人数就认定正态近似足够好。`,
          figure: {
            kind: "parts",
            caption: "两段以比率的平方为单位，相加后再开方。",
            rows: [
              { label: "差的方差", parts: [measured("甲", va, "green", 7), measured("乙", vb, "purple", 7)] },
            ],
          },
        },
        {
          title: "什么时候可以合并计数",
          why: "若另外假定两个总体达标率相等，就可以合并估计共同概率。两组各自的分母仍保留，标准误要按这个共同概率重新计算。",
          math: [tex`\bar p=\frac{${hits}+120}{200+${n}}`, tex`s_{D,0}=\sqrt{\bar p(1-\bar p)(1/200+1/${n})}`],
          result: `共同概率的估计约为 ${num(pool)}，在相等假设下的标准误约 ${num(100 * se0, 3)} 个百分点。合并率没有方向，不能替代${first}减${last}的差。`,
          figure: table(
            "估计差时用两份样本率，只有相等假设下才把两份率换成同一个合并率。",
            ["用途", "甲用率", "乙用率", "标准误"],
            [
              ["估计差", pa, pb, num(se, 5)],
              ["相等假设", num(pool), num(pool), cell(num(se0, 5))],
            ],
          ),
        },
      ];
    },
    check: {
      question: "两组独立抽查，甲 50 张中 20 张合格，乙 100 张中 30 张合格。按甲减乙，合格率差是多少？",
      answers: ["高 10 个百分点", "低 10 个百分点", "两组差 50 个百分点"],
      correct: 0,
      feedback: [
        "甲为 40%，乙为 30%，用甲减乙得正 10 个百分点。",
        "甲的合格张数少，分母也小。先求比例再减，方向才正确。",
        "50 是两组合格张数的总和，不能用它表示比率差。",
      ],
    },
  },
  "C04-U09": {
    block: 1,
    title: "把方差比倒过来读",
    setup:
      "甲乙两组独立正态样本的方差分别为 18 和 6 平方厘米，给定乙总体方差为 4 平方厘米。改变两组容量和假设的总体方差比，核对甲比乙的右尾与倒置后的左尾。",
    controls: [
      dial("甲组容量", 4, 14, 1, 8),
      dial("乙组容量", 5, 15, 1, 12),
      pick("总体方差比甲比乙", ["1 倍", "2 倍", "3 倍", "6 倍"], 1),
    ],
    compare: { label: "两总体方差相等", values: [8, 12, 0] },
    frames: ([n, m, ratio]) => {
      const r = [1, 2, 3, 6][ratio],
        va = 4 * r,
        a = n - 1,
        b = m - 1,
        u = (a * 18) / va,
        v = (b * 6) / 4,
        x = 3 / r,
        y = 1 / x;
      const dist = distribution("F", a, b),
        inverse = distribution("F", b, a),
        right = dist.upper(x),
        left = inverse.cdf(y);
      return [
        {
          title: "为分子、分母各找自由度",
          why: "两组都用本组均值估计中心，各自损失一个自由度。预先约定甲放分子、乙放分母，自由度的顺序也要按甲、乙写。",
          math: tex`a=${n}-1=${a},\quad b=${m}-1=${b}`,
          result: `第一自由度是 ${a}，第二自由度是 ${b}。假设乙的总体方差为 4，甲为乙的 ${r} 倍，即 ${va} 平方厘米。`,
          figure: table(
            "一行对应比值的一侧，末两列都用平方厘米。",
            ["位置", "容量", "自由度", "样本方差", "总体方差"],
            [
              ["甲 分子", n, cell(a), 18, va],
              ["乙 分母", m, cell(b, "purple"), 6, 4],
            ],
          ),
        },
        {
          title: "两组各构造一个卡方量",
          why: "样本方差乘回本组自由度，恢复组内离差平方和。再除以本组总体方差就去掉了单位。两组独立正态，得到的两个卡方量也独立。",
          math: [
            tex`U=\frac{aS_1^2}{\sigma_1^2}\sim\chi^2_{${a}}`,
            tex`V=\frac{bS_2^2}{\sigma_2^2}\sim\chi^2_{${b}}`,
          ],
          result: `甲用 ${a * 18} 除以 ${va}，得到 ${num(u)}。乙用 ${b * 6} 除以 4，得到 ${num(v)}。两个卡方量的期望各等于本组自由度。`,
          figure: table(
            "按每行从左到右检查分子和分母。",
            ["组别", "平方和", "除以", "卡方值"],
            [
              ["甲", a * 18, va, cell(num(u))],
              ["乙", b * 6, 4, cell(num(v), "purple")],
            ],
          ),
        },
        {
          title: "先各除以自由度，再作比",
          why: "把两个卡方量各自除以自己的自由度，两者期望就都变成 1。按原顺序相除，得到 F 量。约去自由度也可直接用样本方差比除以总体方差比。",
          math: [
            tex`F=\frac{U/a}{V/b}=\frac{S_1^2/S_2^2}{\sigma_1^2/\sigma_2^2}`,
            tex`f=\frac{18/6}{${r}}=${x}`,
          ],
          result: `分子为 ${num(u / a)}，分母为 ${num(v / b)}，相除得 ${x}。${r === 1 ? "假设总体方差相等，才可直接用 18 除以 6。" : "直接用样本方差比 3 会漏除假设的总体比。"}`,
          figure: bars("这两条是各自除以自由度后的数，第一条再除以第二条。", [
            measured("甲作分子", u / a),
            measured("乙作分母", v / b, "purple"),
          ]),
        },
        {
          title: "按原顺序找右尾",
          why: "假设的总体方差成立时，原比值服从分子自由度 a、分母自由度 b 的 F 分布。要问比观察值更大的机会，就从这个界限向右积累面积。",
          math: tex`F\sim F(${a},${b}),\quad P(F>${x})\approx ${num(right, 6)}`,
          result: `甲比乙的观测界限是 ${x}，右侧概率约为 ${num(right, 6)}。固定两组方差比只改容量，观测界限不动，参考曲线会变。`,
          figure: {
            kind: "plot",
            caption: "着色从观测值向右，图仅画到 5，概率包含更右边的全部面积。",
            x: "甲比乙的 F 值",
            y: "密度",
            marks: [row("界限", x, "orange")],
            series: [
              { label: "原右尾", mode: "area", tone: "green", points: curve(x, 5, dist.pdf) },
              { label: `F(${a}, ${b})`, tone: "blue", points: curve(0, 5, dist.pdf, 200) },
            ],
          },
        },
        {
          title: "倒置后把自由度和尾区一起换",
          why: "分母变成分子，乙的自由度就排到前面。正数越大，倒数越小，所以原来大于界限的事件，现在恰好落在倒数界限左侧。",
          math: [tex`1/F\sim F(${b},${a})`, tex`P(F>${x})=P(1/F<1/${x})`],
          result: `乙比甲的值约为 ${num(y, 6)}，查自由度为 ${b}、${a} 的左尾约得 ${num(left, 6)}。和上一幅右尾的面积相同，界限与曲线要按新顺序读。`,
          figure: {
            kind: "plot",
            caption: "现在横轴是倒数，紫色左尾对应上一幅的绿色右尾。",
            x: "乙比甲的 F 值",
            y: "密度",
            marks: [measured("倒数界限", y, "orange", 6)],
            series: [
              { label: "倒置左尾", mode: "area", tone: "purple", points: curve(0, y, inverse.pdf) },
              { label: `F(${b}, ${a})`, tone: "blue", points: curve(0, 5, inverse.pdf, 200) },
            ],
          },
        },
      ];
    },
    check: {
      question: "两组独立正态样本容量分别为 6 和 10，按甲比乙算得 F 值 2。改成乙比甲，原来的右尾应怎样读？",
      answers: ["自由度 5、9 的左尾到 0.5", "自由度 9、5 的左尾到 0.5", "自由度 9、5 的右尾从 0.5 起"],
      correct: 1,
      feedback: [
        "乙组已经来到分子，它的 9 个自由度应排在前面。",
        "倒数界限为 0.5，组序互换，原来更大的数变成更小的倒数。",
        "顺序和界限已改对，但倒数会反转不等号，必须改看左尾。",
      ],
    },
  },
  "C04-U10": {
    block: 2,
    title: "精确分布、极限与这次的近似",
    setup:
      "独立检查 n 个零件，每个有相同的划痕概率 p，问有划痕的件数不超过给定界限的机会。改变 n、p 和界限，分别算二项精确值与正态近似值。",
    controls: [
      pick("检查个数 n", ["8", "20", "40", "100"]),
      pick("划痕概率 p", ["10%", "25%", "50%"]),
      dial("均值向下取整后再加", 0, 2, 1, 0, "件"),
    ],
    compare: { label: "检查 100 个且概率为一半", values: [3, 2, 0] },
    frames: ([size, rate, extra]) => {
      const n = [8, 20, 40, 100][size],
        p = [0.1, 0.25, 0.5][rate],
        mu = n * p,
        sd = Math.sqrt(mu * (1 - p));
      const k = Math.floor(mu) + extra,
        exact = exactBinomial(k, n, p, "左尾"),
        z = (k + 0.5 - mu) / sd,
        approx = zCDF(z);
      const error = approx - exact,
        points = seq(n + 1).map((j) => [j, binomialPMF(j, n, p)] as [number, number]);
      return [
        {
          title: "精确分布对当前容量就成立",
          why: "检查次数预先确定、每件只分两类、相互独立且概率相同。计数 M 因而精确服从二项分布，直接把从零到界限的概率相加。",
          math: [
            tex`M\sim B(${n},${p}),\quad k=\lfloor np\rfloor+${extra}=${k}`,
            tex`P(M\le ${k})=\sum_{j=0}^{${k}}\binom{${n}}j p^j(1-p)^{${n}-j}`,
          ],
          result: `预期划痕件数是 ${mu}，以 ${k} 件为上界，二项概率约为 ${num(exact, 7)}。${k === 0 ? "这里只有计数为 0 的一项，要求每件都没有划痕。" : "图中把界限和左边各点的概率全部计入。"}`,
          figure: {
            kind: "plot",
            caption: "绿色点的概率合计给出答案，灰色点在界限以外。",
            x: "有划痕的件数",
            y: "点概率",
            marks: [row("界限", k, "purple")],
            series: [
              { label: "计入", mode: "dots", tone: "green", points: points.slice(0, k + 1) },
              { label: "排除", mode: "dots", tone: "gray", points: points.slice(k + 1) },
            ],
          },
        },
        {
          title: "极限描述容量不断增大时的规律",
          why: "固定成功率 p，把次数减去均值再除以标准差。中心极限定理说这个量的分布随容量增大趋向标准正态，当前的整数计数仍只有有限种结果。",
          math: tex`\frac{M-np}{\sqrt{np(1-p)}}\xrightarrow{d}N(0,1)`,
          result: `当前分子要减 ${mu}，分母约为 ${num(sd)}。预期有划痕 ${mu} 件、无划痕 ${num(n - mu)} 件，${Math.min(mu, n - mu) < 5 ? "其中一类很少，分布容易偏斜。" : "还需用实际误差检查这次近似。"}`,
          figure: bars(
            "两条是模型预期件数，同时看两类，不能只看总数。",
            [measured("有划痕", mu, "orange"), measured("无划痕", n - mu, "green")],
            n,
          ),
        },
        {
          title: "用极限曲线估算眼前的概率",
          why: "把每个整数看成一格，界限 k 这一格也要完整收下，右端取 k 加半格。将这个端点标准化，再用标准正态左侧面积作近似。",
          math: [
            tex`z_c=\frac{${k}+0.5-${mu}}{\sqrt{${num(mu * (1 - p))}}}\approx ${num(z)}`,
            tex`P(M\le ${k})\approx\Phi(z_c)`,
          ],
          result: `右界移到 ${k + 0.5}，标准化后的左侧面积约为 ${num(approx, 7)}。这是拿连续曲线估算有限样本事件的概率。`,
          figure: {
            kind: "plot",
            caption: "取界线左侧的面积，图从 −5 开始，计算覆盖全部左尾。",
            x: "标准化位置",
            y: "标准正态密度",
            marks: [measured("校正界限", z, "purple")],
            series: [
              {
                label: "左侧面积",
                mode: "area",
                tone: "blue",
                points: curve(-5, z, (v) => normalPDF(v, 0, 1)),
              },
              { label: "标准正态", tone: "green", points: curve(-5, 5, (v) => normalPDF(v, 0, 1)) },
            ],
          },
        },
        {
          title: "把近似误差写清楚",
          why: "用近似值减精确值，正数表示高估，负数表示低估。这里是离散计数的近似，若换成已知总体方差的独立正态样本均值，标准化后就精确服从标准正态。",
          math: tex`\Delta=\Phi(z_c)-P(M\le ${k})`,
          result: `这次近似比精确结果${error > 0 ? "高" : "低"}约 ${num(100 * Math.abs(error), 6)} 个百分点。即便显示值相近，题目要求精确概率时仍应报二项结果。`,
          figure: table(
            "同一事件的两种计算依据，末列由未舍入的概率相减。",
            ["方法", "概率", "偏差（百分点）"],
            [
              ["二项精确", cell(num(exact, 7)), 0],
              ["正态近似", num(approx, 7), cell(num(100 * error, 6), "purple")],
            ],
          ),
        },
      ];
    },
    check: {
      question:
        "从正态总体独立抽 6 个观测，总体方差未知且为正。用样本标准差估计均值的标准误后，均值减真均值再除以它，属于哪种结论？",
      answers: ["只能靠大样本近似正态", "精确服从标准正态", "精确服从自由度 5 的 t 分布"],
      correct: 2,
      feedback: [
        "独立正态样本已有小样本下的精确结论，不必等容量增大。",
        "标准差由这组数据估计，分母本身也会变。",
        "正态条件保证均值与样本方差独立，估计中心后剩 5 个自由度。",
      ],
    },
  },
} satisfies Guides;
