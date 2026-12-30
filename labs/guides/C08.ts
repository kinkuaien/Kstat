import { sleep, tooth } from "../data.ts";
import {
  compare,
  decision,
  distribution,
  fmt,
  invZ,
  mean,
  pct,
  sampleVariance,
  square,
  sum,
  zCDF,
} from "../stats.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import type { Guides } from "./types.ts";

// Keep both tails visible even when one is much smaller than a thousandth.
function smallProbability(p: number, digits = 6) {
  if (p >= 0.0001 || p === 0) return fmt(p, digits);
  const [coefficient, exponent] = p.toExponential(3).split("e-");
  const power = Array.from(exponent, (digit) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(digit)]).join("");
  return coefficient + " × 10⁻" + power;
}

const guides: Guides = {
  "C08-U01": {
    block: 1,
    title: "方差比小于一也能检验",
    setup:
      "例 8.1 把三个剂量合在一起，比较橙汁组 OJ 和抗坏血酸组 VC 的牙齿长度波动。试着缩放 OJ 的离差、减少记录或交换分子，看哪一端的概率变小。",
    controls: [
      dial("OJ 离差倍数", 0.5, 1.5, 0.25, 1, "倍"),
      pick("OJ 每个剂量取前几条", ["5 条", "10 条"], 1),
      pick("相除顺序", ["OJ 除 VC", "VC 除 OJ"]),
    ],
    compare: { label: "OJ 样本减半且换序", values: [1, 0, 1] },
    frames: ([scale, full, flip]) => {
      const subset = tooth[0].filter((_, i) => i % 10 < (full ? 10 : 5));
      const center = mean(subset);
      const oj = subset.map((x) => center + (x - center) * scale);
      const samples = flip ? [tooth[1], oj] : [oj, tooth[1]];
      const labels = flip ? ["VC", "OJ"] : ["OJ", "VC"];
      const [s1, s2] = samples.map(sampleVariance);
      const [v1, v2] = samples.map((xs) => xs.length - 1);
      const f = s1 / s2;
      const dist = distribution("F", v1, v2);
      const left = dist.cdf(f),
        right = dist.upper(f);
      const { p, lo, hi, reject } = decision("F", f, 0.05, "双尾", v1, v2);
      const reverse = decision("F", 1 / f, 0.05, "双尾", v2, v1);
      const original = full && scale === 1;
      return [
        {
          title: "先量各组自己有多散",
          why: "每条长度减去本组平均，平方后相加。估计平均用掉一个自由度，所以用条数减一作除数，得到样本方差。",
          math: tex`s_i^2=\frac{\sum_j(x_{ij}-\bar x_i)^2}{n_i-1}`,
          result: `${original ? "两组用例题全部记录" : "现在是改变记录后的演示"}。OJ 均值约 ${fmt(center)}。${scale === 1 ? "当前离差未缩放，试把离差减半再看方差。" : `离差调到原来的 ${scale} 倍，方差就变为原来的 ${square(scale)} 倍。`}`,
          figure: table(
            "按相除顺序列出两组，最后一列比较散布。",
            ["组", "条数", "均值", "自由度", "方差"],
            samples.map((xs, i) => [
              labels[i],
              xs.length,
              fmt(mean(xs)),
              xs.length - 1,
              cell(fmt(sampleVariance(xs), 4), i ? "purple" : "green"),
            ]),
          ),
        },
        {
          title: "用相同的尺度相除",
          why: "假定两组独立、组内独立且各自正态。用各自总体方差标准化后，两组离差平方和服从独立的卡方分布。若总体方差相等，除以自由度再相比，共同尺度就约掉了。",
          math: [tex`H_0\quad \sigma_1^2=\sigma_2^2`, tex`F_c=\frac{s_1^2}{s_2^2}\approx ${fmt(f, 5)}`],
          result: `第一条是分子。${labels[0]} 的方差约为 ${labels[1]} 的 ${fmt(f, 4)} 倍，查 F 分布时自由度依次是 ${v1} 和 ${v2}。`,
          figure: bars("两条都用长度单位的平方，比值没有单位。", [
            row(labels[0] + " 方差", s1),
            row(labels[1] + " 方差", s2, "purple"),
          ]),
        },
        {
          title: "在两端各留出 2.5%",
          why: "总体方差可能向任一方向偏离相等。双尾检验把 5% 平分给两端，用当前两个自由度分别求下限和上限，不能把 1 当成临界值。",
          math: tex`\Pr_{H_0}(L\le F\le U)=0.95`,
          result: `中间范围约为 ［${fmt(lo, 4)}，${fmt(hi, 4)}］。比值 ${fmt(f, 4)} ${f < lo! ? "落入左尾" : f > hi! ? "落入右尾" : "落在中间"}。`,
          figure: line(
            "色带是零假设下中间 95% 的范围，点是本次比值。",
            0,
            Math.max(hi!, f) * 1.15,
            [row("实测比值", f, reject ? "red" : "green")],
            [row("下限", lo!, "orange"), row("上限", hi!, "orange")],
            [lo!, hi!],
          ),
        },
        {
          title: "从观测点向两边算面积",
          why: "G 表示从左端累积到观测点的概率。F 分布一般不对称，等尾双侧 P 值用较小一侧面积的两倍。左右两块全部相加永远是 1。",
          math: tex`P_2=2\min\{G(F_c),1-G(F_c)\}`,
          result: `${left < right ? "左" : "右"}侧较小，面积约 ${smallProbability(Math.min(left, right))}。双尾 P 约 ${smallProbability(p)}，5% 水平${reject ? "拒绝两总体方差相等" : "未检出方差差异，仍不能保证同质"}。`,
          figure: {
            kind: "parts",
            caption: "把整条曲线下面积摊成一条，分界对应观测点。",
            max: 1,
            rows: [
              {
                label: "概率",
                parts: [row("左侧", left, "blue", pct(left, 5)), row("右侧", right, "purple", pct(right, 5))],
              },
            ],
          },
        },
        {
          title: "对调两组再核对",
          why: "取倒数会把小比值变成大比值，原来的分母自由度也要跟到分子。换序只交换左右尾，等尾双侧结论保持不变。",
          math: tex`F\sim F_{${v1},${v2}}\ \Longrightarrow\ 1/F\sim F_{${v2},${v1}}`,
          result: `反向比值约 ${fmt(1 / f, 5)}，两行 P 都约为 ${smallProbability(p)}。合并剂量会混入剂量差异，还要核实正态性，结论只针对当前分组。`,
          figure: table(
            "比值、自由度一起换位，逐行读最后一列。",
            ["分子", "比值", "分子自由度", "分母自由度", "双尾 P"],
            [
              [labels[0], fmt(f, 5), v1, v2, cell(smallProbability(p))],
              [labels[1], fmt(1 / f, 5), v2, v1, cell(smallProbability(reverse.p))],
            ],
          ),
        },
      ];
    },
    check: {
      question: "两个独立正态样本的方差比为 0.4，按原顺序查表得左侧面积 0.018。等尾双侧 5% 检验怎样判断？",
      answers: ["比值小于 1，无法比较", "双尾 P 为 0.036，拒绝方差相等", "双尾 P 为 0.982，未拒绝"],
      correct: 1,
      feedback: [
        "分子方差较小就会得到小于 1 的正比值，左尾也能提供证据。",
        "较小面积 0.018 乘二得 0.036，低于 0.05。",
        "0.982 是观测点右侧的整块面积，漏看了较小的一侧。",
      ],
    },
  },
  "C08-U02": {
    block: 0,
    title: "两个均值的误差怎么合",
    setup:
      "甲乙两批独立抽取的幼苗，株高近似正态，已知总体标准差分别为 6 和 4 厘米。改变甲组平均高度或株数，看同样的高度差能抵几个标准误。",
    controls: [dial("甲组平均高度", 12, 20, 1, 19, "厘米"), dial("甲组株数", 9, 36, 3, 9, "株")],
    compare: { label: "甲组增至 36 株", values: [19, 36] },
    frames: ([x, n]) => {
      const d = x - 16,
        a = 36 / n,
        b = 16 / 16,
        se = Math.sqrt(a + b),
        z = d / se;
      const c = invZ(0.975),
        p = 2 * zCDF(-Math.abs(z));
      return [
        {
          title: "先约好谁减谁",
          why: "用甲组平均减乙组平均，正数表示甲高，负数表示甲低。样本差 d 会随抽样变化，我们要判断两个总体平均数的差是否为零。",
          math: tex`d=\bar x_1-\bar x_2=${x}-16=${d}`,
          result: `样本差为 ${d} 厘米。${d === 0 ? "两组均值点重合。" : `甲组均值在乙组${d > 0 ? "右" : "左"}侧，相距 ${Math.abs(d)} 厘米。`}`,
          figure: line("数轴上的点代表整组平均高度，单位为厘米。", 10, 22, [
            row("甲", x),
            row("乙", 16, "purple"),
          ]),
        },
        {
          title: "每个平均数还会波动",
          why: "把同组 n 株的独立观测相加，方差变成单株的 n 倍。再除以 n 求均值，方差要除以 n²，合起来就剩原方差的 1/n。",
          math: tex`\operatorname{Var}(\bar X_i)=\frac{n_i\sigma_i^2}{n_i^2}=\frac{\sigma_i^2}{n_i}`,
          result: `甲的均值方差约 ${fmt(a, 4)} 平方厘米，乙固定为 1 平方厘米。甲的株数增多只会压低甲的这一项。`,
          figure: table(
            "总体标准差已给定，最后一列分别用平方后除以本组株数。",
            ["组", "株数", "总体标准差", "均值方差"],
            [
              ["甲", n, 6, cell(fmt(a, 4))],
              ["乙", 16, 4, cell(1, "purple")],
            ],
          ),
        },
        {
          title: "差的方差要相加",
          why: "甲偏高或乙偏低都能拉大差距。乙前面的负号平方后是 1，两组独立又使协方差为零。先加方差再开方，标准误才回到厘米。",
          math: [
            tex`\sigma_D^2=\frac{36}{${n}}+\frac{16}{16}`,
            tex`\sigma_D=\sqrt{\sigma_D^2}\approx ${fmt(se, 4)}`,
          ],
          result: `两段合计约 ${fmt(a + b, 4)} 平方厘米，差的标准误约 ${fmt(se, 4)} 厘米。即使甲测得很准，乙仍带来波动。`,
          figure: {
            kind: "parts",
            caption: "长度按方差画，右段始终占一个平方厘米。",
            max: 5,
            rows: [{ label: "差的方差", parts: [row("甲", a), row("乙", b, "purple")] }],
          },
        },
        {
          title: "看离零有几个标准误",
          why: "假定总体均值相等，差的中心是零。除以已知标准误后用标准正态作参照，双尾 5% 检验同时考虑相同大小的正差和负差。",
          math: [tex`z_c=\frac{d-0}{\sigma_D}\approx ${fmt(z, 4)}`, tex`P_2=2\Phi(-|z_c|)`],
          result: `z 约 ${fmt(z, 4)}，点在色带${p < 0.05 ? "外" : "内"}。双尾 P 约 ${fmt(p, 6)}，${p < 0.05 ? "有证据认为两总体均值不同" : "尚无充分证据说明两总体均值不同"}。`,
          figure: line(
            "刻度是标准误的倍数，色带两端约为 −1.96 和 1.96。",
            -3.3,
            3.3,
            [row("观测 z", z)],
            [row("左界", -c, "orange"), row("右界", c, "orange")],
            [-c, c],
          ),
        },
      ];
    },
    check: {
      question: "两台独立仪器的平均读数各有 3 毫米和 4 毫米的已知标准误。两台平均读数之差的标准误是多少？",
      answers: ["1 毫米", "7 毫米", "5 毫米"],
      correct: 2,
      feedback: [
        "读数相减时，独立误差的波动不会按大小相减。",
        "直接相加忽略了两台的独立性，应该先把标准误平方。",
        "两个均值的方差为 9 和 16，和为 25，开方得到 5 毫米。",
      ],
    },
  },
  "C08-U03": {
    block: 1,
    title: "成组比较该不该合并方差",
    setup:
      "甲乙两地各抽不同植株测叶长，假定观测独立、各组近似正态，总体方差未知。选择事先掌握的方差信息，再改甲组散布或乙组株数，看两种 t 算法从哪里分开。",
    controls: [
      pick("已有的总体方差信息", ["允许方差不同", "有同方差依据"]),
      dial("甲组离差倍数", 1, 3, 1, 1, "倍"),
      pick("乙组株数", ["4 株", "8 株"], 1),
    ],
    compare: { label: "同一数据按等方差算", values: [1, 1, 1] },
    frames: ([pool, spread, more]) => {
      const a = [-3, -1, 1, 3].map((dx) => 15 + dx * spread);
      const b = [-2, 1, -1, 2, -1, -2, 2, 1].slice(0, more ? 8 : 4).map((dx) => 12 + dx);
      const n = a.length,
        m = b.length,
        vx = sampleVariance(a),
        vy = sampleVariance(b);
      const w = compare(a, b, "Welch"),
        h = compare(a, b, "合并方差"),
        current = pool ? h : w;
      const u = vx / n,
        v = vy / m,
        ss1 = (n - 1) * vx,
        ss2 = (m - 1) * vy;
      const method = pool ? "合并 t" : "Welch t";
      return [
        {
          title: "先数独立的植株",
          why: "两地没有一株被测两次，也没有事先配成对的植株。两个样本属于独立成组，哪怕株数一样也不能逐行配对。",
          math: tex`d=\bar x_1-\bar x_2=15-12=3`,
          result: `甲 ${n} 株、乙 ${m} 株，合计 ${n + m} 个独立单位。甲平均多 3 厘米，各组内部越分散，同样的均值差就越难辨认。`,
          figure: line(
            "每个点代表一株的叶长，重复值也要保留。",
            5,
            25,
            [...a.map((x) => row("甲", x)), ...b.map((x) => row("乙", x, "purple"))],
            [row("甲均值", 15), row("乙均值", 12, "purple")],
          ),
        },
        {
          title: "让假设决定分母",
          why: "样本方差只描述眼前的散布。若总体方差可能不同，就分别估计。若有共同方差的依据，才把两份组内信息合起来。一次方差检验没显著也不能保证同质。",
          math: tex`s_i^2=\frac{\sum_j(x_{ij}-\bar x_i)^2}{n_i-1}`,
          result: `两组方差约 ${fmt(vx)} 和 ${fmt(vy)} 平方厘米。${pool ? "采用事先约定的合并 t。样本散布相差很大时，需复查同方差依据。" : "没有同质保证，采用 Welch t，保留两份方差。"}`,
          figure: table(
            "各行围绕自己的组均值计算平方和。",
            ["组", "均值", "平方和", "自由度", "方差"],
            [
              ["甲", 15, fmt(ss1), n - 1, cell(fmt(vx))],
              ["乙", 12, fmt(ss2), m - 1, cell(fmt(vy), "purple")],
            ],
          ),
        },
        {
          title: "两组分别估计方差",
          why: "把两组均值方差记为 a、b，独立时两项相加。Welch 还按两项大小和各自自由度估计有效自由度。贡献较大的那组若株数很少，就会限制精度。",
          math: [
            tex`a=\frac{s_1^2}{${n}},\quad b=\frac{s_2^2}{${m}},\quad s_W=\sqrt{a+b}`,
            tex`\nu'=\frac{(a+b)^2}{a^2/${n - 1}+b^2/${m - 1}}`,
          ],
          result: `两段约为 ${fmt(u, 4)} 和 ${fmt(v, 4)} 平方厘米。Welch 标准误约 ${fmt(w.se, 4)} 厘米，自由度约 ${fmt(w.df, 4)}，查概率时保留小数。`,
          figure: {
            kind: "parts",
            caption: "分段表示对均值差方差的贡献，开方前才能这样相加。",
            rows: [{ label: "差的方差", parts: [row("甲的 a", u), row("乙的 b", v, "purple")] }],
          },
        },
        {
          title: "若两组共用一个方差",
          why: "两个样本方差若都在估同一量，就用各自自由度乘回平方和，再按合计自由度平分。仍保留两个组均值，混成一组会把均值差也算成误差。",
          math: [
            tex`s_p^2=\frac{${n - 1}s_1^2+${m - 1}s_2^2}{${n + m - 2}}`,
            tex`s_P=\sqrt{s_p^2(1/${n}+1/${m})}`,
          ],
          result: `两条合计 ${fmt(ss1 + ss2)} 平方厘米，除以 ${h.df} 得合并方差约 ${fmt((ss1 + ss2) / (n + m - 2), 4)}，标准误约 ${fmt(h.se, 4)} 厘米。`,
          figure: bars("两组贡献的组内离差平方和，单位为平方厘米。", [
            row("甲组", ss1),
            row("乙组", ss2, "purple"),
          ]),
        },
        {
          title: "沿选定的一行读到底",
          why: "检验总体均值差为零，把 3 厘米除以选定的标准误，再按同一行自由度查双尾。Welch 用近似 t 分布。要按设计和方差依据选行，不能挑较小的 P 值。",
          math: pool
            ? [tex`t_c=\frac{3}{s_P}\approx ${fmt(h.t, 4)}`, tex`P_2=2\Pr(T_{\nu}\ge |t_c|)`]
            : [tex`t'_c=\frac{3}{s_W}\approx ${fmt(w.t, 4)}`, tex`P_2\approx 2\Pr(T_{\nu'}\ge |t'_c|)`],
          result: `${method} 的 P 约 ${fmt(current.p, 5)}，5% 水平${current.p! < 0.05 ? "检出均值差异" : "未检出均值差异"}。${n === m ? "两组等大，标准误相同，自由度仍可能不同。" : "两组大小不同，标准误和自由度都要按所选模型取。"}`,
          figure: table(
            "突出的是本次选定的方法，另一行仅用于比较。",
            ["方法", "标准误", "自由度", "t", "双尾 P"],
            [w, h].map((r, i) => {
              const name = i ? "合并 t" : "Welch t";
              return [i === pool ? cell(name) : name, fmt(r.se, 4), fmt(r.df, 4), fmt(r.t, 4), fmt(r.p, 5)];
            }),
            { index: 0 },
          ),
        },
      ];
    },
    check: {
      question:
        "从两个果园各随机抽 12 棵不同的树，彼此独立，产量近似正态，总体方差未知且缺少同质依据。比较平均产量宜先选哪种方法？",
      answers: ["Welch 双样本 t", "按产量排名配对 t", "因株数相同用合并 t"],
      correct: 0,
      feedback: [
        "两园独立且允许方差不同，分别估计均值方差，再用 Welch 自由度。",
        "排名不能建立树与树之间的天然对应关系。",
        "株数相同会让两种标准误碰巧一致，不能据此认定总体方差相同。",
      ],
    },
  },
  "C08-U04": {
    block: 1,
    title: "同一个人的两次记录要先相减",
    setup:
      "沿用例 8.9 的十人睡眠增量，每个人在两种条件下各记一次。改动第 9 人在条件二的读数或交换相减方向，看平均差和标准误各怎么变。",
    controls: [dial("9 号条件二增量", 0, 6, 0.2, 4.6, "小时"), pick("相减方向", ["一减二", "二减一"])],
    compare: { label: "9 号两次都为零", values: [0, 0] },
    frames: ([value, flip]) => {
      const second = sleep[1].map((x, i) => (i === 8 ? value : x));
      const [a, b] = flip ? [second, sleep[0]] : [sleep[0], second];
      const d = a.map((x, i) => x - b[i]),
        n = d.length;
      const { d: avg, t, se, df, p } = compare(a, b, "配对");
      const ss = sum(d.map((x) => square(x - avg))),
        sd = Math.sqrt(ss / (n - 1));
      const reversed = compare(a, [...b].reverse(), "配对");
      const c = distribution("t", n - 1).q(0.975);
      const limit = Math.max(Math.abs(t!), c) + 0.75;
      return [
        {
          title: "沿同一人的连线读",
          why: "横轴 1 和 2 代表两种条件，纵轴是睡眠增量。稳定的个人差别会同时影响两个读数，要把同一人的两端连在一起。",
          math: flip ? tex`d_i=x_{i2}-x_{i1}` : tex`d_i=x_{i1}-x_{i2}`,
          result: `${value === 4.6 ? "例题原记录" : "改动后的演示"}中，9 号两端为 0 和 ${fmt(value)} 小时。按${flip ? "二减一" : "一减二"}得 ${fmt(d[8])} 小时。`,
          figure: {
            kind: "plot",
            caption: "一人一线，突出 9 号。水平线表示两次增量相同。",
            x: "条件编号",
            y: "增量（小时）",
            xlim: [0.5, 2.5],
            ylim: [-2, 6.5],
            series: sleep[0].map((x, i) => ({
              label: `${i + 1} 号`,
              points: [
                [1, x],
                [2, second[i]],
              ],
              mode: "both",
              tone: i === 8 ? "orange" : "gray",
            })),
          },
        },
        {
          title: "二十条记录变成十个差",
          why: "每人贡献一个带方向的差。先逐人相减再求和，也可以先按条件求和，再按指定方向相减。零差也代表一位受试者，求平均时要保留。",
          math: tex`\bar d=\frac{\sum_i d_i}{10}=\bar x_{${flip ? 2 : 1}}-\bar x_{${flip ? 1 : 2}}`,
          result: `按编号读十格，差值合计 ${fmt(sum(d))} 小时，平均差 ${fmt(avg)} 小时。5 号的零也在分母里。`,
          figure: tiles(
            "按编号从左到右读，第一排为 1 至 5 号，第二排为 6 至 10 号。",
            5,
            d.map((x, i) => cell(fmt(x), i === 8 ? "orange" : x === 0 ? "gray" : "green")),
          ),
        },
        {
          title: "用差值自身的起伏量误差",
          why: "先看各人离平均差有多远。估计平均差占去一个自由度，余下九个用来估差值方差。不同人的差相互独立，平均差的标准误还要除以根号十。",
          math: [
            tex`s_d^2=\frac{\sum_i(d_i-\bar d)^2}{9}`,
            tex`s_{\bar d}=\frac{s_d}{\sqrt{10}}\approx ${fmt(se, 5)}`,
          ],
          result: `点到均值的距离平方合计 ${fmt(ss, 4)} 小时²。个人差值的标准差约 ${fmt(sd, 4)} 小时，平均差的标准误约 ${fmt(se, 4)} 小时。`,
          figure: line(
            "每个点是一个人的差值，远离平均差的点对平方和影响大。",
            Math.min(0, ...d) - 0.5,
            Math.max(0, ...d) + 0.5,
            d.map((x, i) => row(`${i + 1} 号`, x, i === 8 ? "orange" : "green")),
            [row("平均差", avg, "purple"), row("零差", 0, "gray")],
          ),
        },
        {
          title: "只对这一列做 t 检验",
          why: "假定不同人的差独立且来自同一正态总体。检验总体平均差为零，分母用平均差的标准误，小样本还要留意偏斜和离群差值。",
          math: [tex`t_c=\frac{\bar d-0}{s_{\bar d}}\approx ${fmt(t, 5)}`, tex`P_2=2\Pr(T_{${df}}\ge |t_c|)`],
          result: `自由度 ${df}，双尾 P 约 ${fmt(p, 6)}。观测点在色带${p! < 0.05 ? "外，5% 水平检出平均差异" : "内，5% 水平未检出平均差异"}。样本中条件${avg < 0 ? (flip ? "二" : "一") : flip ? "一" : "二"}较低。`,
          figure: line(
            "色带是零假设下 t 分布中间的 95%，交换方向只把点翻到另一边。",
            -limit,
            limit,
            [row("配对 t", t!)],
            [row("左界", -c, "orange"), row("右界", c, "orange")],
            [-c, c],
          ),
        },
        {
          title: "故意错开编号会怎样",
          why: "把减数一列倒排，两列各自的平均不变，同一个人的两次记录却被分开了。式中 s₁₂ 是样本协方差，衡量两次读数一起起伏的程度，错配会改变它。",
          math: tex`s_d^2=s_1^2+s_2^2-2s_{12}`,
          result: `两行平均差都是 ${fmt(avg)} 小时。错配算出的标准误约 ${fmt(reversed.se, 4)} 小时，只能用来找错。正式分析保留编号，用 ${fmt(se, 4)} 小时。`,
          figure: table(
            "比较第一对就能发现错配，第三列单位为小时。",
            ["对齐方式", "首对编号", "平均差", "标准误"],
            [
              ["按编号", "1 与 1", fmt(avg), cell(fmt(se, 4))],
              ["倒排减数", "1 与 10", fmt(reversed.d), cell(fmt(reversed.se, 4), "red")],
            ],
          ),
        },
      ];
    },
    check: {
      question:
        "同一批 8 枚果实各用两把尺测一次，有两枚的读数完全一致。所有编号都完整，配对 t 应用多少个自由度？",
      answers: ["5", "7", "14"],
      correct: 1,
      feedback: [
        "读数一样会产生零差，仍是有效观测，不能删去这两枚。",
        "8 枚果实给出 8 个差，估计一个平均差后剩 7 个自由度。",
        "14 对应两组各 8 个独立个体，忽略了同一枚果实的两次测量。",
      ],
    },
  },
  "C08-U05": {
    block: 1,
    title: "发芽粒数多，发芽率就高吗",
    setup:
      "两批种子按同一标准记录发芽，假定每粒独立且同一批内发芽概率相同。改变甲批总粒数和两批发芽数，比较按粒数和按比率得出的高低。",
    controls: [
      dial("甲批总粒数", 100, 200, 20, 200, "粒"),
      dial("甲批发芽", 45, 70, 5, 70, "粒"),
      dial("乙批发芽", 45, 70, 5, 50, "粒"),
    ],
    compare: { label: "两批各 100 粒", values: [100, 70, 50] },
    frames: ([n, x, y]) => {
      const a = x / n,
        b = y / 100,
        d = (100 * x - n * y) / (100 * n),
        p0 = (x + y) / (n + 100);
      const se = Math.sqrt(p0 * (1 - p0) * (1 / n + 1 / 100)),
        z = d / se,
        p = 2 * zCDF(-Math.abs(z));
      const minExpected = Math.min(n, 100) * Math.min(p0, 1 - p0);
      const c = invZ(0.975);
      return [
        {
          title: "先给每个分子配上分母",
          why: "发芽越多可能只因播得多。每一粒只分到发芽或未发芽中的一类，两类加在一起才是这批的总粒数。",
          math: tex`\hat p_1=\frac{${x}}{${n}},\quad\hat p_2=\frac{${y}}{100}`,
          result: `甲的 ${n} 粒中有 ${x} 粒发芽，约占 ${pct(a, 2)}。乙的 100 粒中有 ${y} 粒发芽，占 ${pct(b)}。先读整条长度，再看发芽部分所占份额。`,
          figure: {
            kind: "parts",
            caption: "每条对应一批，按实际粒数堆叠。",
            rows: [
              { label: "甲", parts: [row("发芽", x), row("未发芽", n - x, "gray")] },
              { label: "乙", parts: [row("发芽", y), row("未发芽", 100 - y, "gray")] },
            ],
          },
        },
        {
          title: "换成每百粒再相减",
          why: "两个比率都换成百分数，就相当于在同样的总数上比较。用甲减乙得到的百分数之差按百分点读。",
          math: tex`D=\hat p_1-\hat p_2\approx ${fmt(d, 5)}`,
          result: `甲发芽数${x === y ? "与乙一样" : x > y ? "比乙多" : "比乙少"}，发芽率${d === 0 ? "与乙相同" : `比乙${d > 0 ? "高" : "低"}约 ${fmt(Math.abs(d) * 100, 2)} 个百分点`}。`,
          figure: bars(
            "这里每条的满刻度都是 100%，可直接比较发芽率。",
            [row("甲", a, "green", pct(a, 2)), row("乙", b, "purple", pct(b, 2))],
            1,
          ),
        },
        {
          title: "按共同发芽率估计波动",
          why: "先假定两批总体发芽率相同，每粒种子权重相同，用合计发芽数除以合计总数。再用这个共同概率算四个期望数，检查正态近似是否合适。",
          math: [
            tex`\bar p=\frac{${x + y}}{${n + 100}}\approx ${fmt(p0, 5)}`,
            tex`E_i=n_i\bar p,\quad n_i-E_i=n_i(1-\bar p)`,
          ],
          result: `合并发芽率约 ${pct(p0, 2)}。表中最小期望数约 ${fmt(minExpected, 2)}，两类都不稀少，可用未校正的大样本近似。`,
          figure: table(
            "假定两批发芽率相同后预计的粒数，允许出现小数。",
            ["批次", "预计发芽", "预计未发芽"],
            [
              ["甲", fmt(n * p0, 2), fmt(n * (1 - p0), 2)],
              ["乙", fmt(100 * p0, 2), fmt(100 * (1 - p0), 2)],
            ],
          ),
        },
        {
          title: "用零差作双尾比较",
          why: "独立二项样本的比率方差相加，代入共同发芽率再开方，得到零假设下的标准误。差除以标准误后，两端偏离零的情形都要算。",
          math: [tex`s_0=\sqrt{\bar p(1-\bar p)(1/${n}+1/100)}`, tex`z_c=D/s_0,\quad P_2\approx 2\Phi(-|z_c|)`],
          result: `标准误约 ${fmt(se, 5)}，z 约 ${fmt(z, 4)}。双尾 P 约 ${smallProbability(p)}，点在色带${p < 0.05 ? "外，5% 水平检出发芽率差异" : "内，5% 水平未检出发芽率差异"}。`,
          figure: line(
            "色带按标准正态中间 95% 画，横轴是标准误的倍数。",
            -Math.max(3, Math.abs(z) + 0.5),
            Math.max(3, Math.abs(z) + 0.5),
            [row("实测 z", z)],
            [row("左界", -c, "gray"), row("右界", c, "gray")],
            [-c, c],
          ),
        },
      ];
    },
    check: {
      question:
        "两个独立苗圃各调查一批树，甲 60 棵中 18 棵结果，乙 140 棵中 28 棵结果。假定两地结果概率相同，怎样估计共同概率？",
      answers: ["25%", "23%", "相差 10 个百分点"],
      correct: 1,
      feedback: [
        "30% 与 20% 的简单平均给苗圃等权，没有按树的棵数加权。",
        "合计 46 棵结果，共观察 200 棵，46 除以 200 得 23%。",
        "这是两个样本比率之差，合并时应分别相加事件数和总数。",
      ],
    },
  },
  "C08-U06": {
    block: 2,
    title: "用一个区间核对双尾检验",
    setup:
      "从两批果实中各独立抽取 25 个，重量服从正态分布，已知总体标准差分别为 4 克和 3 克。改变甲减乙的样本均值差、假设差和检验水平，看区间与检验怎样相互核对。",
    controls: [
      dial("观察到的均值差", -3, 3, 0.5, 2, "克"),
      dial("假设的总体差", -2, 2, 0.5, 0, "克"),
      pick("双尾显著性水平", ["5%", "1%"]),
    ],
    compare: { label: "假设差也取 2 克", values: [2, 2, 0] },
    frames: ([d, target, strict]) => {
      const alpha = strict ? 0.01 : 0.05,
        c = invZ(1 - alpha / 2);
      const se = Math.sqrt((16 + 9) / 25),
        h = se * c;
      const lo = d - h,
        hi = d + h,
        z = (d - target) / se,
        p = 2 * zCDF(-Math.abs(z));
      const outside = target < lo || target > hi;
      const confidence = pct(1 - alpha);
      return [
        {
          title: "找出一把共同的尺",
          why: "样本差 D 围绕真实差 θ 起伏。两个独立组的均值方差相加，再开方得已知标准误。用它去除偏差，就能查标准正态分布。",
          math: [tex`\sigma_D=\sqrt{4^2/25+3^2/25}=1`, tex`Z=(D-\theta)/\sigma_D\sim N(0,1)`],
          result: `两段合计 1 平方克，标准误是 1 克。这次观测差为 ${d} 克，${confidence} 的中间范围向两侧各取约 ${fmt(c, 4)} 个标准误。`,
          figure: {
            kind: "parts",
            caption: "两组对均值差方差的贡献，单位为平方克。",
            rows: [{ label: "差的方差", parts: [row("甲", 16 / 25), row("乙", 9 / 25, "purple")] }],
          },
        },
        {
          title: "固定样本，反求总体差",
          why: "把标准化的差放在两条临界线之间，乘回正的标准误并解出 θ。置信度描述反复抽样时这种区间覆盖真实差的长期比例。",
          math: [tex`-c\le\frac{d-\theta}{\sigma_D}\le c`, tex`d-c\sigma_D\le\theta\le d+c\sigma_D`],
          result: `以 ${d} 克为中心，半宽约 ${fmt(h, 4)} 克，${confidence} 置信区间约 ［${fmt(lo, 4)}，${fmt(hi, 4)}］克。假设差 ${target} 克在带${outside ? "外" : "内"}。`,
          figure: line(
            "横轴放候选总体差，色带固定在样本差周围。",
            -6.5,
            6.5,
            [row("假设差", target, "orange")],
            [row("样本差", d)],
            [lo, hi],
          ),
        },
        {
          title: "固定假设，反看样本差",
          why: "现在把 θ 固定为假设值。若假设成立，新的样本差应围绕这个值起伏。将上一步不等式改为解 D，就能在同一刻度上检验观测差。",
          math: [tex`D=\theta_0+Z\sigma_D`, tex`z_c=(d-\theta_0)/\sigma_D=${z}`],
          result: `假设成立时，中间 ${confidence} 的样本差约从 ${fmt(target - h, 4)} 到 ${fmt(target + h, 4)} 克。样本差 ${d} 克离假设中心 ${Math.abs(z)} 个标准误。`,
          figure: line(
            "这次横轴放可能出现的样本差，色带移到假设差周围。",
            -6.5,
            6.5,
            [row("样本差", d)],
            [row("假设差", target, "orange")],
            [target - h, target + h],
          ),
        },
        {
          title: "把两次读图对在一起",
          why: "两种问法都在比同一段距离和同一个半宽。只有模型、标准误和双尾水平相配，才能从置信区间直接核对拒绝决定。",
          math: [tex`\theta_0\notin I(d)\iff |d-\theta_0|>c\sigma_D`, tex`P_2=2\Phi(-|z_c|)`],
          result: `双尾 P 约 ${smallProbability(p, 7)}。区间${outside ? "不含" : "包含"} ${target} 克，与 ${pct(alpha)} 水平${outside ? "拒绝" : "未拒绝"}这个假设一致。只换假设差，区间保持原样，P 值可能改变。`,
          figure: bars("两条都以克为单位，实际距离超过半宽才拒绝。", [
            row("实际距离", Math.abs(d - target), "purple"),
            row("区间半宽", h),
          ]),
        },
      ];
    },
    check: {
      question:
        "同一模型下，甲减乙的总体均值差双侧 95% 区间为［1.2，4.8］克。用相配的 5% 双尾检验，假设差为 2 克时怎样判断？",
      answers: ["拒绝，区间不含零", "P 一定为 0.05", "未拒绝，2 在区间内"],
      correct: 2,
      feedback: [
        "零对应另一条假设，这次要找的是 2 克的位置。",
        "5% 是事先给定的水平，观测 P 值还取决于样本差离假设差多远。",
        "2 落在 1.2 与 4.8 之间，当前检验不能排除这个总体差。",
      ],
    },
  },
};

export default guides;
