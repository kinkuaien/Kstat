import { courseQuantile, fmt, mean, pct, seq, square, sum, summarize } from "../stats.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import type { Guides, Tone } from "./types.ts";
const purple = "purple" as const,
  green = "green" as const;
const f = (x: number) => fmt(x, 3);
const points = (xs: number[], selected = -1) =>
  xs.map((x, i) => row(`第 ${i + 1} 个`, x, i === selected ? purple : green));
const ordered = (xs: number[]) => [...xs].sort((a, b) => a - b);
const highlight = (xs: number[], places: number[]) =>
  tiles(
    "从小到大排好。带圈的位次用于取分位数。",
    xs.length <= 8 ? xs.length : 5,
    xs.map((v, i) => (places.includes(i + 1) ? cell("◎ " + v, purple) : v)),
  );
const ranges = (a: number, b: number): [number, number] => [Math.min(a, b), Math.max(a, b)];
const guides: Guides = {
  "C02-U01": {
    block: 2,
    title: "同一个数字，能不能做减法",
    setup: "给 6 株花做记录。换一种特征，或者改变给花色编的号码，观察哪些结论仍然成立。",
    controls: [
      pick("记录内容", ["花色", "叶片数", "株高", "长势等级"]),
      pick("编码（只影响花色）", ["红 1 白 2", "红 5 白 1"]),
    ],
    compare: { label: "给花色重新编号", values: [0, 1] },
    frames: ([col, code]) => {
      const names = ["花色", "叶片数", "株高（厘米）", "长势等级"];
      const colors = ["红", "白", "红", "白", "红", "红"];
      const values = [
        colors.map((c) => (code ? (c === "红" ? 5 : 1) : c === "红" ? 1 : 2)),
        [2, 4, 3, 3, 4, 2],
        [9.2, 11.3, 10.1, 8.9, 11.4, 10.3],
        [1, 2, 2, 3, 1, 1],
      ][col];
      const count = col === 0 ? colors.map((c, i) => c + " " + values[i]) : values;
      const type = ["分类", "计数", "测量", "有序分级"][col];
      const meaningful = col === 1 || col === 2;
      return [
        {
          title: "先认记录的来源",
          why: [
            "红和白是类别。为录入方便给它们编号，数字只代替颜色名字。",
            "叶片一片一片地数。相差 2 表示多了两片叶。",
            "尺上的刻度有实际长度，能量到小数，结果要带单位。",
            "用 1、2、3 代表弱、中、强。等级有顺序，却没有规定每一级相差多大。",
          ][col],
          result: `这一列表示${names[col]}，来自${type}。`,
          figure: tiles(
            "每格一株，依次是第 1 到第 6 株。",
            3,
            count.map((v, i) => cell(v, i === 1 ? purple : green)),
          ),
        },
        {
          title: "拿两条记录试减一次",
          why: meaningful
            ? "两项用了同一单位，差值能说出第二株比第一株多多少。"
            : col === 0
              ? "把白花的编号减去红花编号。改一次号码，差值就变了，花本身却根本没变。"
              : "数字差 1 只说明相邻一级。它不能说明株高多长了几厘米。",
          math: tex`${values[1]}-${values[0]}=${f(values[1] - values[0])}`,
          result: meaningful
            ? `第二株多 ${f(values[1] - values[0])} ${col === 1 ? "片叶" : "厘米"}。`
            : col === 0
              ? "这个差不表示花色有多大距离。"
              : "第二株比第一株高一级，只能说顺序。",
          figure: table(
            "在同一列中比较两个个体。",
            ["植株", names[col]],
            [
              [1, cell(count[0])],
              [2, cell(count[1], purple)],
            ],
          ),
        },
        {
          title: "按信息选择概括方法",
          why: meaningful
            ? "这些数同量纲，可以把总和按株数平分。平均叶片数即使有小数也合理，它是对一组植株的概括。"
            : "按类别或等级数一数有几株，既保留原意，也不会把编码错当成生物测量值。",
          result:
            col === 0
              ? "红花 4 株、白花 2 株，换编码不改变这个结果。"
              : col === 3
                ? "弱、中、强分别为 3、2、1 株。"
                : `这 6 株平均为 ${f(mean(values))} ${col === 1 ? "片叶" : "厘米"}。`,
          figure: bars(
            meaningful ? "用同一把尺比较每株的读数。" : "条长表示株数，标签保留原来的类别。",
            col === 0
              ? [row("红花", 4, "red"), row("白花", 2, "gray")]
              : col === 3
                ? [row("弱", 3), row("中", 2, purple), row("强", 1, "orange")]
                : points(values, 1),
          ),
        },
      ];
    },
    check: {
      question: "用 1、2、3 表示白花、黄花和红花，想概括哪种最多，该做什么？",
      answers: ["先求编码平均数", "分花色计数，找频数最大的类别"],
      correct: 1,
      feedback: ["号码可以任意重排，编码平均数会变，花色分布不变。", "统计每种颜色的株数，保留了分类信息。"],
    },
  },
  "C02-U02": {
    block: 0,
    title: "正好落在组限，记到哪一组",
    setup: "将八个计数分到三个相邻区间。改变最后一条记录和端点规则，跟踪这一条记录怎样改变频数与累积频率。",
    controls: [dial("第 8 条计数", 1, 11, 1, 4), pick("区间规则", ["左闭右开", "左开右闭"])],
    compare: { label: "把 4 归到左边一组", values: [4, 1] },
    frames: ([last, right]) => {
      const xs = [1, 2, 3, 5, 6, 9, 10, last],
        index = (x: number) => (right ? Math.ceil(x / 4) - 1 : Math.floor(x / 4)),
        k = index(last),
        tones: Tone[] = [green, purple, "orange"];
      const tags = seq(3).map((i) => (right ? `(${i * 4},${i * 4 + 4}]` : `[${i * 4},${i * 4 + 4})`));
      const counts = seq(3).map((i) => xs.filter((x) => index(x) === i).length),
        cum = counts[0] + counts[1];
      return [
        {
          title: "端点只认一边",
          why: "方括号一侧算在本组，圆括号一侧不算。两组挨在一起时，边界只能算进一个组，避免重复和遗漏。",
          result: `${last} 落入 ${tags[k]}，所以给第 ${k + 1} 组增加 1。`,
          figure: tiles(
            "末格带星号。每个格子用组别对应的底色。",
            4,
            xs.map((x, i) => cell((i === 7 ? "★ " : "") + x, tones[index(x)])),
          ),
        },
        {
          title: "数记录，再算占比",
          why: "每组有几条叫频数。把频数除以全部记录数才得到频率。换边界规则只会移动记录，不会增加总条数。",
          math: [
            tex`n=${counts.join("+")}=8`,
            tex`f_{${k + 1}}=\frac{${counts[k]}}{8}=${fmt(counts[k] / 8, 3)}`,
          ],
          result: `第 ${k + 1} 组占全部的 ${pct(counts[k] / 8)}。`,
          figure: table(
            "频率的分母都是 8。",
            ["组限", "频数", "频率"],
            tags.map((t, i) => [cell(t, tones[i]), counts[i], pct(counts[i] / 8)]),
          ),
        },
        {
          title: "累计到第二组",
          why: "累积频率把当前组和它左边各组一起算。要先把它们的频数加起来，再除以总数，避免逐组舍入造成误差。",
          math: tex`F_2=\frac{${counts[0]}+${counts[1]}}{8}=${fmt(cum / 8)}`,
          result: `${right ? "不超过" : "小于"} 8 的共有 ${cum} 条，占 ${pct(cum / 8)}。到最后一组一定累计到 100%。`,
          figure: {
            kind: "parts",
            caption: "前两段合起来就是累计到第二组的比例。",
            max: 8,
            rows: [{ label: "8 条记录", parts: counts.map((v, i) => row(tags[i], v, tones[i])) }],
          },
        },
      ];
    },
    check: {
      question: "规定每组左闭右开，某穗恰好有 45 粒，应记在哪里？",
      answers: ["[45, 50)", "[40, 45)", "两组都记"],
      correct: 0,
      feedback: [
        "45 是这组的左端点，左闭表示包含它。",
        "右端的圆括号排除了 45。",
        "同一穗记两次会让总频数大于样本量。",
      ],
    },
  },
  "C02-U03": {
    block: 1,
    title: "直方图的高和面积各表示什么",
    setup: "测量 20 株幼苗的高度。把前一组的株数或两组分界点改一改，比较两根柱子所占的面积。",
    controls: [dial("第一组株数", 2, 18, 1, 8, "株"), dial("两组分界", 2, 8, 1, 4, "cm")],
    compare: { label: "两组各 10 株，宽度不同", values: [10, 3] },
    frames: ([k, b]) => {
      const ns = [k, 20 - k],
        w = [b, 10 - b],
        dens = ns.map((n, i) => n / 20 / w[i]),
        tags = [`[0, ${b})`, `[${b}, 10)`],
        p = k / 20;
      return [
        {
          title: "频率是这一组占的份额",
          why: "左右两组加起来是全部 20 株。先不看组距，只看每组分到全部的几分之几。",
          math: tex`f_1=\frac{${k}}{20}=${f(p)},\quad f_2=1-f_1=${f(1 - p)}`,
          result: `左边 ${pct(p)}，右边 ${pct(1 - p)}，合计 100%。`,
          figure: {
            kind: "parts",
            caption: "整条带代表全部，面积份额要与这里的比例一致。",
            max: 20,
            rows: [{ label: "样本构成", parts: [row(tags[0], k), row(tags[1], 20 - k, purple)] }],
          },
        },
        {
          title: "让每根柱子的面积等于频率",
          why: "矩形面积等于宽乘高。把这个等式里的面积换成频率 f，宽换成组距 h，两边除以 h，就求出了频率密度 d。",
          math: [
            tex`d_i h_i=f_i\quad\Rightarrow\quad d_i=\frac{f_i}{h_i}`,
            tex`d_1=\frac{${f(p)}}{${b}}\approx ${fmt(dens[0], 4)}`,
          ],
          result: "同样的频率摊在更宽的区间里，柱子就更矮。密度的单位是每厘米。",
          figure: {
            kind: "plot",
            caption: "横轴按真实组距画。两根柱子相接，各自覆盖一个区间。",
            x: "株高（厘米）",
            y: "频率密度（每厘米）",
            xlim: [0, 10],
            ylim: [0, Math.max(...dens) * 1.15],
            series: dens.map((v, i) => ({
              label: tags[i],
              tone: i ? purple : green,
              mode: "area",
              points: [
                [i ? b : 0, 0],
                [i ? b : 0, v],
                [i ? 10 : b, v],
                [i ? 10 : b, 0],
              ],
            })),
          },
        },
        {
          title: "累积相减，取回第二组",
          why: "小于 10 厘米的比例包含两组。减去小于分界值的那部分，就只剩第二组，恰好等于右边柱子的面积。",
          math: tex`F_{<}(10)-F_{<}(${b})=1-${f(p)}=${f(1 - p)}`,
          result: `第二组 ${20 - k} 株，占 ${pct(1 - p)}。${Math.abs(dens[0] - dens[1]) < 1e-9 ? "两柱一样高，宽的一组面积更大。" : "组距不同时要比较面积，不能只比柱高。"}`,
          figure: table(
            "密度仅用于显示时取近似值，面积用未舍入的数计算。",
            ["范围", "组距", "密度", "面积"],
            tags.map((tag, i) => [tag, w[i], fmt(dens[i], 4), cell(pct(ns[i] / 20), i ? purple : green)]),
          ),
        },
      ];
    },
    check: {
      question: "一组占样本的 30%，组距为 6 厘米。频率密度直方图上这根柱子应多高？",
      answers: ["0.3", "1.8", "0.05/厘米"],
      correct: 2,
      feedback: [
        "0.3 是面积，只有宽为 1 时才与高度数值相同。",
        "求高度要用面积除以宽度。",
        "0.3 除以 6 等于 0.05，乘回 6 就得到原来的份额。",
      ],
    },
  },

  "C02-U04": {
    block: 3,
    title: "为什么平均数最靠近这组数据",
    setup: "四株幼苗高度分别为 2、2、4 和一个可变值。选一个试探中心 a，看看每株到中心的距离平方加起来有多大。",
    controls: [dial("第 4 株的高度", 4, 12, 1, 8, "cm"), dial("试探中心 a", 1, 9, 0.25, 4, "cm")],
    compare: { label: "株高取 8，中心取 6", values: [8, 6] },
    frames: ([v, a]) => {
      const x = [2, 2, 4, v],
        avg = mean(x),
        d = x.map((t) => t - avg),
        ss = sum(d.map(square)),
        penalty = 4 * square(avg - a);
      const deviation = (c: number) =>
        x.map((t, i) => row("第 " + (i + 1) + " 株", t - c, t < c ? purple : green));
      return [
        {
          title: "总高度平分给四株",
          why: "把四个数加起来，想象每株分到同样多，而且分完不剩。若每份是 x̄，四份相加就应等于原来的总和。",
          math: [tex`4\bar x=2+2+4+${v}=${sum(x)}`, tex`\bar x=\frac{${sum(x)}}{4}=${avg}`],
          result: `每份 ${avg} 厘米。两株都是 2 厘米，所以 2 在和中必须出现两次。`,
          figure: line(
            "同样高的两株竖着排，绿色竖线标出平均高度。",
            0,
            13,
            points(x, 3),
            [row("均值", avg)],
            undefined,
            { index: 0 },
          ),
        },
        {
          title: "离均差为什么总和为零",
          why: "把每个数减去同一个平均数。四个差相加，相当于从总高度中扣除四份平均高度，恰好扣完。负号表示落在平均数左边。",
          math: tex`\sum_i d_i=${sum(x)}-4\times ${avg}=0`,
          result: `差值依次是 ${d.join("、")} 厘米。正负抵消了，不能用它们的和来量分散。`,
          figure: bars("向左表示低于平均，向右表示高于平均，单位是厘米。", deviation(avg)),
        },
        {
          title: "把距离平方再相加",
          why: "平方把两个方向的偏离都变成非负数。每个差先平方，再把平方数相加。这个总和记作 SS，单位从厘米变成平方厘米。",
          math: tex`SS=${d.map(square).join("+")}=${ss}`,
          result: `用均值当中心，平方和是 ${ss} 平方厘米。`,
          figure: table(
            "先按行减去均值，再按行平方。",
            ["高度", "离均差", "差的平方"],
            x.map((t, i) => [t, d[i], cell(square(d[i]))]),
          ),
        },
        {
          title: "把中心换成 a 后多了哪一项",
          why: "先从每株走到均值，再从均值走到 a。把两段带符号的差相加再平方。展开后，交叉项里的离均差相加为零，只多出四份相同的平方。",
          math: [
            tex`x_i-a=d_i+(\bar x-a)`,
            tex`\sum_i(x_i-a)^2=SS+4(\bar x-a)^2`,
            tex`=${ss}+4(${avg}-${a})^2=${ss + penalty}`,
          ],
          result: `当前多出 ${penalty} 平方厘米。${penalty === 0 ? "中心与均值相同，平方和达到最小。" : "把 a 调到 " + avg + "，多出的部分会消失。"}`,
          figure: {
            kind: "parts",
            caption: "紫段只来自移动中心，永远不会小于零。",
            rows: [
              { label: "平均数作中心", parts: [row("原平方和", ss)] },
              { label: "试探中心 a", parts: [row("原平方和", ss), row("多出的量", penalty, purple)] },
            ],
          },
        },
        {
          title: "重复记录可以合并计数",
          why: "相同的数出现几次，就在总和里占几份。把相同的项合并成数值乘频数，再除以全部株数，平分的结果不变。",
          math: tex`\bar x=\frac{${[...new Set(x)].map((t) => t + "\\times " + x.filter((j) => j === t).length).join("+")}}4=${avg}`,
          result: "频数是重复次数。只把不同数值各算一次，会把各自的权重改掉。",
          figure: table(
            "每种高度只写一行，频数列相加仍为 4。",
            ["高度", "频数", "总高度贡献"],
            [...new Set(x)].map((t) => {
              const k = x.filter((z) => z === t).length;
              return [t, k, cell(t * k)];
            }),
          ),
        },
      ];
    },
    check: {
      question: "3 个数的平均数是 6。把中心从 6 换到 8，距离平方和比原来多多少？",
      answers: ["2", "6", "12"],
      correct: 2,
      feedback: [
        "这是中心移动的距离，尚未平方并计入所有观测。",
        "中心位移需要先平方，不能只乘个数。",
        "增加量是 3×(8−6)²，即 12，不必知道这三个数各是多少。",
      ],
    },
  },
  "C02-U05": {
    block: 1,
    title: "把一个数拉远，中间的位置会动吗",
    setup: "保留 1、2、3、4、5，再移动第 6 个数。切换奇偶个数，用同一批读数比较中位数和平均数。",
    controls: [dial("第 6 个数", 0, 100, 1, 6), pick("样本个数", ["6 个", "再添一个 4"])],
    compare: { label: "把 6 拉到 100", values: [100, 0] },
    frames: ([v, extra]) => {
      const x = [1, 2, 3, 4, 5, v, ...(extra ? [4] : [])],
        z = ordered(x),
        n = z.length,
        avg = mean(x),
        mid = courseQuantile(x, 0.5),
        pos = extra ? [4] : [3, 4];
      return [
        {
          title: "把大小排好，不丢掉重复值",
          why: "中位数问的是排队后谁站在中间。先把每个数当作独立的一张纸条，同样的数字也要占各自的位置。",
          result: `一共 ${n} 张，按从小到大排列得到 ${z.join("、")}。`,
          figure: tiles(
            "这是未排序的输入，带星号的是可移动的记录。",
            n,
            x.map((t, i) => (i === 5 ? cell("★ " + t, purple) : t)),
          ),
        },
        {
          title: extra ? "奇数找中间一位" : "偶数找中间两位",
          why: extra
            ? "7 可以拆成 3+1+3。左右各划掉三个，中间只剩第 4 位。"
            : "6 可以平分成两排各 3 个。分界的左邻是第 3 位，右邻是第 4 位。",
          math: extra ? tex`7=2\times3+1,\quad r+1=4` : tex`6=2\times3,\quad r=3,\quad r+1=4`,
          result: `取第 ${pos.join(" 与第 ")} 位，对应的数是 ${pos.map((i) => z[i - 1]).join(" 和 ")}。`,
          figure: highlight(z, pos),
        },
        {
          title: "从位次读出中位数",
          why: extra
            ? "有一个正中的数，直接取它。下标带括号表示从排好序的列表中读数。"
            : "有两个中间数，取它们的算术平均。就算两个中间值完全一样，两个位置也都要数。",
          math: extra ? tex`M_d=x_{(4)}=${mid}` : tex`M_d=\frac{${z[2]}+${z[3]}}{2}=${mid}`,
          result: `中位数为 ${mid}。只有中间所取的值改变，它才可能改变。`,
          figure: line(
            "放大中间几个数，标出中位数的位置。",
            0,
            6,
            z.filter((t) => t <= 6).map((t, i) => row("第 " + (i + 1) + " 位", t)),
            [row("中位数", mid, purple)],
          ),
        },
        {
          title: "换成均值再比较",
          why: "均值需要所有数字的总和。第 6 条记录增加 1，总和也增加 1，均值就增加 1 除以记录数。中位数关心的是居中的位次。",
          math: tex`\bar x=\frac{${sum(x)}}{${n}}\approx ${fmt(avg, 5)}`,
          result: `均值约 ${fmt(avg, 5)}，中位数 ${mid}。把第 6 个数从 6 拉到 100，两者的变化幅度大不相同。`,
          figure: line("使用同一把数尺，比较中心和远端点。", 0, Math.max(8, v + 1), points(x, 5), [
            row("均值", avg, "orange"),
            row("中位数", mid, purple),
          ]),
        },
      ];
    },
    check: {
      question: "已排好的 2、4、6、8、20 中，把 20 改成 200，哪个量不变？",
      answers: ["中位数", "均值"],
      correct: 0,
      feedback: ["排序后第 3 个仍是 6，正中位置没换。", "总和增加了 180，均值会增加 180 除以 5，即 36。"],
    },
  },
  "C02-U06": {
    block: 1,
    title: "四分之一的位置落在两个数之间怎么办",
    setup: "从一组排好序的测量值找百分位数。改变样本数和百分比，比较课件式（2.8）与 R 默认方法的取法。",
    controls: [dial("样本个数 n", 5, 8, 1, 6), dial("百分位", 0, 100, 5, 25, "%")],
    compare: { label: "改成 8 个数取下四分位", values: [8, 25] },
    frames: ([n, percent]) => {
      const x = [1, 3, 4, 7, 9, 12, 18, 21].slice(0, n),
        p = percent / 100,
        t = (n * percent) / 100,
        k = Math.floor(t),
        end = p === 0 || p === 1,
        whole = t === k;
      const places = end ? [p ? n : 1] : whole ? [k, k + 1] : [k + 1],
        q = courseQuantile(x, p),
        h = 1 + ((n - 1) * percent) / 100,
        j = Math.floor(h),
        g = (h * 100 - Math.round(j * 100)) / 100,
        r = (1 - g) * x[j - 1] + g * x[Math.min(n - 1, j)];
      return [
        {
          title: "先把百分比变成比例",
          why: "第 25 百分位也就是下四分位，25% 写成 0.25。p 表示要找的位置比例。每个排好序的观测占一份，编号从 1 开始。",
          math: tex`p=\frac{${percent}}{100}=${p}`,
          result: `这次求第 ${percent} 百分位，共有 ${n} 个位置。`,
          figure: tiles("从左到右按位次排列，格子里的数字是观测值。", n, x),
        },
        {
          title: "按课件先算位置 np",
          why: end
            ? "端点不再套内部规则。第 0 百分位取最小值，第 100 百分位取最大值。"
            : whole
              ? "乘积恰是整数，分界落在这一位与下一位之间。课件规定用两侧观测的平均值。"
              : "乘积有小数，前面的完整位置还没有达到目标比例。舍去小数，再向后取一个位置。",
          math: tex`np=${n}\times ${p}=${t}`,
          result: `点亮第 ${places.join("、")} 位。先确定位次，下一步才取对应的数。`,
          figure: highlight(x, places),
        },
        {
          title: "从排好序的数据中取值",
          why: "带圆括号的下标代表位次，位次本身不一定等于读数。只用刚才点亮的格子求出课件指定的分位数。",
          math:
            places.length === 2
              ? tex`m_p=\frac{${x[k - 1]}+${x[k]}}{2}=${q}`
              : tex`m_p=x_{(${places[0]})}=${q}`,
          result: `按式（2.8）及端点约定得到 ${q}。在 R 中可用 quantile 的 type = 2 核对。`,
          figure: line(
            "横轴是数据值。点的间距不再相等。",
            0,
            x[n - 1] + 2,
            x.map((t, i) => row("第 " + (i + 1) + " 位", t, places.includes(i + 1) ? purple : green)),
            [row("课件", q, purple)],
          ),
        },
        {
          title: "换一种位置约定再核对",
          why: "R 默认的第 7 型把两端定在第 1 和第 n 位，所以中间只有 n−1 段。在相邻的两个观测间，按新位置 h 的小数部分插入。",
          math: [
            tex`h=1+(${n}-1)\times ${p}=${f(h)}`,
            g === 0
              ? tex`q_p=x_{(${j})}=${x[j - 1]}`
              : tex`q_p=${f(1 - g)}\times ${x[j - 1]}+${f(g)}\times ${x[j]}=${f(r)}`,
          ],
          result: `课件为 ${q}，R 默认方法为 ${f(r)}。${Math.abs(r - q) < 1e-8 ? "这次相同，换一个百分位再看。" : "先统一算法再比较答案。"}`,
          figure: line(
            "两种方法用同一批数据，变化的是位置约定。",
            0,
            x[n - 1] + 2,
            [row("课件", q, purple), row("R 默认", r)],
            [],
            ranges(q, r),
          ),
        },
      ];
    },
    check: {
      question: "排好的 2、6、10、14 求第 25 百分位，按课件式（2.8）取多少？",
      answers: ["2", "4", "5"],
      correct: 1,
      feedback: [
        "np 正好等于 1，不能只取第 1 位。",
        "把第 1 位和第 2 位平均，(2+6)/2 等于 4。",
        "5 是在第 1.75 位插值得到的结果，使用的是另一套约定。",
      ],
    },
  },

  "C02-U07": {
    block: 1,
    title: "该平均速度，还是平均增长倍数",
    setup: "把同一对正数用在三种情境。先问需要保持的是次数、连乘后的总倍数，还是走完全程的总时间。",
    controls: [
      dial("第一个数 a", 1, 5, 1, 2),
      dial("第二个数 b", 6, 12, 1, 8),
      dial("a 在记录中出现几次", 1, 4, 1, 3, "次"),
    ],
    compare: { label: "让两种记录出现一样多", values: [2, 8, 2] },
    frames: ([a, b, count]) => {
      const g = Math.sqrt(a * b),
        h = (2 * a * b) / (a + b),
        t1 = 12 / a,
        t2 = 12 / b;
      return [
        {
          title: "最常出现的数看频数",
          why: "先把一批记录按取值计数。众数是出现次数最多的取值，不是出现次数本身。这一步只研究记录表，后两种情境各使用一次 a 和 b。",
          result:
            count === 2
              ? "两个值并列，没有唯一最常见的取值。"
              : `${count > 2 ? a : b} 出现 ${Math.max(count, 2)} 次，是众数。`,
          figure: bars(
            "条的长度是次数，左侧是被统计的取值。",
            [row(`取值 ${a}`, count), row(`取值 ${b}`, 2, purple)],
            4,
          ),
        },
        {
          title: "两期连续增长要保留乘积",
          why: "假设第一期末是起点的 a 倍，第二期末是第一期末的 b 倍。用同一个倍数 G 连续替换两期，就需要 G 的平方等于原来的乘积。增长倍数取正值。",
          math: [tex`G^2=${a}\times ${b}=${a * b}`, tex`G=\sqrt{${a * b}}\approx ${f(g)}`],
          result: `等效的每期倍数约为 ${f(g)}，等效增长率约为 ${pct(g - 1)}。倍数减 1 才是增长率。`,
          figure: table(
            "起点都按 1 计。中间可以不同，终点必须相同。",
            ["变化方式", "开始", "一期后", "两期后"],
            [
              ["原来", 1, a, cell(a * b)],
              ["等倍增长", 1, f(g), cell(a * b)],
            ],
          ),
        },
        {
          title: "两段等路程要先求时间",
          why: "假设两段各走 12 千米，a、b 是各段每小时走的千米数。时间等于路程除以速度。较慢的一段花得更久，两个速度不能各占一半时间来平均。",
          math: tex`t=\frac{12}{${a}}+\frac{12}{${b}}\approx ${f(t1 + t2)}`,
          result: `总路程为 24 千米，合计用时约 ${f(t1 + t2)} 小时。`,
          figure: {
            kind: "parts",
            caption: "长带按总时间分段，两段路程一样长。",
            rows: [{ label: "用时（小时）", parts: [row("第一段", t1), row("第二段", t2, purple)] }],
          },
        },
        {
          title: "用总路程除以总时间",
          why: "分子分母同除以 12，把共同路程约去。剩下的就是两个正数的调和平均 H。如果两段是等时间而非等路程，才应直接平均速度。",
          math: [
            tex`H=\frac{24}{12/a+12/b}=\frac{2}{1/a+1/b}`,
            tex`H=\frac{${2 * a * b}}{${a + b}}\approx ${f(h)}`,
          ],
          result: `平均速度约 ${f(h)} 千米/小时，乘回总时间可核对全程为 24 千米。`,
          figure: bars("用两种平均速度走完全程，核对所需时间（小时）。", [
            row("实际总用时", t1 + t2),
            row("调和平均", 24 / h),
            row("算术平均", 48 / (a + b), purple),
          ]),
        },
      ];
    },
    check: {
      question: "第一年数量变成 2 倍，第二年变成上一年的一半。等效的每年增长率是多少？",
      answers: ["25%", "0%", "100%"],
      correct: 1,
      feedback: [
        "这是把两个倍数做了算术平均再减 1，无法保持两期乘积。",
        "2 乘 0.5 等于 1。两年回到起点，每年等效倍数为 1，增长率为 0。",
        "每年增长 100% 意味着每年翻一倍，两年将变成 4 倍。",
      ],
    },
  },
  "C02-U08": {
    block: 2,
    title: "最远的点变了，中间一半会变吗",
    setup: "给 8 个已排序的长度读数拉开右端，也可以挪动第 7 个数。比较极差和四分位距各用了哪些位置。",
    controls: [dial("第 8 个读数", 12, 40, 1, 12, "cm"), dial("第 7 个读数", 9, 12, 1, 10, "cm")],
    compare: { label: "第 7 位取 10，末位取 40", values: [40, 10] },
    frames: ([v, b]) => {
      const x = [2, 4, 5, 6, 7, 8, b, v],
        q1 = courseQuantile(x, 0.25),
        q3 = courseQuantile(x, 0.75),
        iqr = q3 - q1,
        R = v - 2;
      const top = 42;
      return [
        {
          title: "看全体，量两端的距离",
          why: "数据已从小到大排好。最大值减最小值得到所有观测覆盖的宽度，叫极差 R。其余各项不直接参加这次相减。",
          math: tex`R=x_{(8)}-x_{(1)}=${v}-2=${R}`,
          result: `从 2 到 ${v} 厘米，极差为 ${R} 厘米。`,
          figure: line("阴影横跨所有点，最左和最右决定宽度。", 0, top, points(x, 7), [], [2, v], { index: 0 }),
        },
        {
          title: "下四分位用第 2、3 位",
          why: "按课件规则，8 乘四分之一恰好为 2。这个分界左右两边各取一个数，取它们的平均。",
          math: tex`Q_1=\frac{x_{(2)}+x_{(3)}}2=\frac{4+5}2=4.5`,
          result: "下四分位为 4.5 厘米。拉动末尾的数字不会换掉这两项。",
          figure: highlight(x, [2, 3]),
        },
        {
          title: "上四分位用第 6、7 位",
          why: "8 乘四分之三等于 6，按同一规则平均第 6 和第 7 位。移动第 7 位会影响这个边界，但仍排在最后的数不参与。",
          math: tex`Q_3=\frac{8+${b}}2=${q3}`,
          result: `上四分位为 ${q3} 厘米。把第 7 个读数增大 1，边界会向右移动 0.5。`,
          figure: highlight(x, [6, 7]),
        },
        {
          title: "只量两个分位点之间的距离",
          why: "上四分位减下四分位，得到四分位距 IQR。它描述中间约一半数据的跨度。课件把它称作半极差，这里不把极差除以二。",
          math: tex`\mathrm{IQR}=${q3}-${q1}=${iqr}\le ${R}`,
          result: `极差 ${R} 厘米，四分位距 ${iqr} 厘米。试试只挪动第 8 个读数，再只移动第 7 个。`,
          figure: line(
            "两根竖线定出中间的范围，远端点可以在范围外。",
            0,
            top,
            points(x, 7),
            [row("Q₁", q1), row("Q₃", q3, purple)],
            [q1, q3],
            { index: 0 },
          ),
        },
      ];
    },
    check: {
      question: "最小值 1，最大值 21，两个四分位点为 5 和 12。四分位距是多少？",
      answers: ["7", "10", "20"],
      correct: 0,
      feedback: [
        "上四分位减下四分位，12−5=7。",
        "极差的一半在这里没有参与计算。",
        "这是由最大值减最小值得到的全距。",
      ],
    },
  },
  "C02-U09": {
    block: 0,
    title: "从每株偏离多少，推到为什么除以 n−1",
    setup: "同一天量了四株幼苗。拖动最后一株的高度，比较把这四株当作样本和当作整个总体时的计算。",
    controls: [
      dial("第 4 株的高度", 2, 16, 1, 8, "cm"),
      { ...pick("这 4 株是", ["抽出的样本", "全部植株"]), steps: [1, 2, 3, 4, 5, 8] },
      {
        ...pick(
          "先后抽到",
          Array.from(
            { length: 16 },
            (_, i) => "第 " + (1 + Math.floor(i / 4)) + " 株、第 " + ((i % 4) + 1) + " 株",
          ),
          3,
        ),
        embedded: true,
        steps: [6],
      },
      { ...dial("每次有放回抽取", 2, 20, 1, 2, "株"), steps: [7] },
    ],
    compare: { label: "按全部 4 株描述", values: [8, 1, 3, 2] },
    frames: ([last, pop, pair, draws]) => {
      const x = [2, 4, 6, last],
        s = summarize(x),
        m = s.avg,
        d = x.map((v) => v - m),
        sq = d.map(square),
        total = s.ss,
        df = pop ? 4 : 3,
        variance = total / df,
        sd = Math.sqrt(variance),
        sym = pop ? "\\mu" : "\\bar x",
        name = pop ? "\\sigma" : "s";
      const pairs = x.map((a) => x.map((b) => square(a - b) / 2)),
        expected = draws === 2 ? mean(pairs.flat()) : s.varPop,
        shortMean = ((draws - 1) * expected) / draws,
        first = Math.floor(pair / 4),
        second = pair % 4,
        a = x[first],
        b = x[second];
      return [
        {
          title: "把平均高度当作参照",
          why: "把所有高度加在一起再除以株数，就得到让各株平分总高度的位置。方差要回答的，是各株围绕这个位置散开了多少。",
          math: tex`${sym}=\frac{${x.join("+")}}4=${m}`,
          result: `${pop ? "这就是总体均值 μ" : "样本均值 x̄"}，等于 ${m} 厘米。`,
          figure: line(
            "每点一株，竖线是这一组的平均高度。",
            0,
            17,
            points(x, 3),
            [row("平均", m, "orange")],
            undefined,
            { index: 0 },
          ),
        },
        {
          title: "每株的偏离可以相互抵消",
          why: "离差等于本株高度减去平均高度。低于平均是负，高于平均是正。总和里正好扣掉了四份平均值，所以所有离差之和必为零。",
          math: [tex`d_4=${last}-${m}=${d[3]}`, tex`\sum d_i=${s.sum}-4\times ${m}=0`],
          result: `即使有很高的植株，离差直接相加还是 0。必须想办法让正负两边都算进分散程度。`,
          figure: bars(
            "以 0 为界，左边比平均矮，右边比平均高。",
            d.map((v, i) => row("第 " + (i + 1) + " 株", v, v < 0 ? purple : green)),
          ),
        },
        {
          title: "每个离差先平方再相加",
          why: "平方后，负的离差也贡献正值。离得越远，平方后的贡献增长越快。把四份贡献相加，得到离差平方和 SS。",
          math: tex`SS=\sum d_i^2=${total}`,
          result: `平方和为 ${total} 平方厘米。例如第 4 株贡献了 ${sq[3]} 平方厘米。`,
          figure: table(
            "对照每一行，最后一列才用来求和。",
            ["株高", "离差", "离差²"],
            x.map((v, i) => [v, d[i], cell(sq[i], i === 3 ? purple : green)]),
          ),
        },
        {
          title: "为什么只剩三个自由度",
          why: "若知道前三个离差，最后一个必须补足到零。四个离差里只有三个可以自由指定。这是用这批数据估计中心后留下的限制。",
          math: [tex`d_4=-(d_1+d_2+d_3)`, tex`=-\left(${sum(d.slice(0, 3))}\right)=${d[3]}`],
          result: `前三个离差合计 ${sum(d.slice(0, 3))} 厘米，最后一个只可能是 ${d[3]} 厘米。`,
          figure: tiles(
            "前三格可以用来推出紫色的最后一格。移动第 4 株，注意平均数和前三个离差也会变。",
            4,
            d.map((v, i) => cell(v, i === 3 ? purple : green)),
          ),
        },
        {
          title: pop ? "描述所有植株，每株都占一份" : "估计总体方差，修正中心带来的低估",
          why: pop
            ? "这四株就是要描述的全体。总体方差的定义是每株到总体均值的平方距离的平均，按四株平分，不需要用它们猜更大的总体。"
            : "样本均值是对这批数据最合适的中心，会让平方和偏小。独立同分布抽样下，平方和的长期平均只有总体方差的 n−1 倍，除以 n−1 才能在长期平均意义下估准。",
          math: [
            tex`${name}^2=\frac{SS}{${pop ? "N" : "n-1"}}=\frac{${total}}{${df}}\approx ${fmt(variance, 4)}`,
          ],
          result: `当前分母是 ${df}，方差约 ${fmt(variance, 4)} 平方厘米。切换同一批数据的身份，只会改分母。`,
          figure: bars("同一个平方和按两种口径计算，紫色为当前口径。", [
            row("样本方差", total / 3, pop ? green : purple),
            row("总体方差", total / 4, pop ? purple : green),
          ]),
        },
        {
          title: "换个小实验，列尽每一种抽法",
          why: "暂把这四株当作小总体。每次等可能地选一株，放回后再选一次，共有 16 种等可能的有序结果。两个读数 a、b 离中点各差半个间距，所以一对的离差平方和等于间距平方的一半。",
          math: [
            tex`\bar x_{2}=\frac{a+b}{2}=\frac{${a}+${b}}2=${(a + b) / 2}`,
            tex`SS_2=2\left(\frac{a-b}{2}\right)^2=\frac{(${a}-${b})^2}2=${pairs[first][second]}`,
          ],
          result: `先抽第 ${first + 1} 株，再抽第 ${second + 1} 株。${first === second ? "放回后可以再次抽到同一株。" : a === b ? "两株同高，编号仍然不同。" : ""}这格的平方和为 ${pairs[first][second]} 平方厘米。${first !== second ? "调换先后次序，平方和不变。" : ""}`,
          figure: table(
            "行是第一抽，列是第二抽。每格是这对读数的离差平方和。",
            ["株号", "1", "2", "3", "4"],
            pairs.map((r, i) => [i + 1, ...r]),
            { index: 2, matrix: true },
          ),
        },
        {
          title: "检验两种分母，平均起来谁能估准",
          why:
            draws === 2
              ? "每次抽两株，n−1 就是 1。把上一张表的 16 格加起来再除以 16，就得到用 1 作分母的平均估计。若每对都除以 2，平均估计也会减半。再改变每次抽取的株数。"
              : `每次独立抽取 ${draws} 株，每抽一株都放回，允许重复。四株仍是小总体，n 指每次抽取的次数。这次用下方推导的期望公式计算所有样本的平均结果。`,
          math: [
            tex`\sigma^2=\frac{${total}}4=${s.varPop}`,
            draws === 2
              ? tex`\frac{\sum SS_2}{16}=\frac{${sum(pairs.flat())}}{16}=${expected}`
              : tex`E(SS)=(n-1)\sigma^2=${draws - 1}\times${expected}=${(draws - 1) * expected}`,
            tex`E\!\left(\frac{SS}{n}\right)=\frac{${draws - 1}}{${draws}}\times${expected}\approx ${fmt(shortMean, 4)}`,
          ],
          result: `用 n−1 平均估得 ${expected}，恰好等于小总体的方差。除以 n 平均约得 ${fmt(shortMean, 4)}，低估了约 ${fmt(100 / draws, 2)}%。无偏指重复抽样的平均表现，单次结果可能偏大或偏小。`,
          figure: bars(`小总体有四株。每次有放回抽 ${draws} 株，比较长期平均和目标（平方厘米）。`, [
            row("真实方差", s.varPop),
            row(`除以 ${draws - 1}`, expected, purple),
            row(`除以 ${draws}`, shortMean, "orange"),
          ]),
        },
        {
          title: "回到四株，开平方把单位换回来",
          why: "方差的单位是平方厘米，不能直接拿它和株高比较。取非负平方根得到标准差，描述典型的散布大小，单位回到厘米。",
          math: tex`${name}=\sqrt{\frac{${total}}{${df}}}\approx ${fmt(sd, 4)}`,
          result: `标准差约 ${fmt(sd, 4)} 厘米。图中阴影为平均数上下各一个标准差，不能仅凭这四株就断定其中应有固定比例。`,
          figure: line(
            "一个标准差和株高已使用同一把尺。",
            Math.min(0, m - sd - 1),
            Math.max(17, m + sd + 1),
            points(x, 3),
            [row("平均", m, "orange")],
            [m - sd, m + sd],
          ),
        },
      ];
    },
    check: {
      question: "从一个大总体独立抽到 5 个观测，样本离差平方和为 36 平方厘米。样本标准差是多少？",
      answers: ["9 厘米", "3 厘米", "约 2.68 厘米"],
      correct: 1,
      feedback: [
        "36÷4=9 得到的是方差，还差一次开平方。",
        "先用 5−1 个自由度把 36 分成四份，再对 9 开方，单位回到厘米。",
        "这个数来自用 5 作分母。题目给的是抽出的样本。",
      ],
    },
  },

  "C02-U10": {
    block: 0,
    title: "同样相差 6 厘米，算很分散吗",
    setup: "三株苗的高度以中间一株为中心，左右各差 6 厘米。让三株一起长高，再试试把厘米换成毫米。",
    controls: [dial("中间一株高度", 10, 100, 5, 50, "cm"), pick("展示单位", ["厘米", "毫米"])],
    compare: { label: "中间一株 50 厘米，换成毫米", values: [50, 1] },
    frames: ([base, mm]) => {
      const c = mm ? 10 : 1,
        u = mm ? "毫米" : "厘米",
        x = [base - 6, base, base + 6],
        y = x.map((v) => v * c),
        s = summarize(y),
        sd = s.sd!,
        cv = sd / s.avg;
      return [
        {
          title: "先看绝对距离",
          why: "把三个高度相加再平分。两端离中间一样远、方向相反，平均值恰好等于中间一株。三株一起长高时，每株离平均值的距离都不变。",
          math: tex`\bar x=\frac{${y.join("+")}}{3}=${s.avg}`,
          result: `均值是 ${s.avg} ${u}。两端各离平均高度 ${sd} ${u}。`,
          figure: line(
            `横轴单位为${u}。三点一起移动，间距保持不变。`,
            0,
            110 * c,
            points(y),
            [row("平均", s.avg, purple)],
            [y[0], y[2]],
          ),
        },
        {
          title: "用样本标准差概括距离",
          why: "每株离差平方后相加，除以 3−1，再开平方。样本标准差 s 与高度的单位相同。切换到毫米，所有高度都乘以 10，标准差也乘以 10。",
          math: tex`s=\sqrt{\frac{(-${sd})^2+0^2+${sd}^2}{3-1}}=${sd}`,
          result: `这组数据的标准差为 ${sd} ${u}。试着移动中间高度，观察标准差会不会变。`,
          figure: table(
            "先把同一行的单位统一，才可以比较两列。",
            ["单位", "均值", "标准差"],
            [
              ["厘米", base, 6],
              ["毫米", base * 10, 60],
            ],
            { index: 1 },
          ),
        },
        {
          title: "把均值当作一整份",
          why: "让平均高度对应 100%，问标准差占多少。标准差除以正的均值，分子分母的长度单位正好约掉。这个比值叫变异系数 CV。",
          math: [
            tex`\mathrm{CV}=\frac{s}{\bar x}=\frac{${sd}}{${s.avg}}\approx ${fmt(cv, 4)}`,
            tex`${fmt(cv, 4)}\times100\%\approx ${fmt(cv * 100, 2)}\%`,
          ],
          result: `标准差约占均值的 ${pct(cv, 2)}。只换单位，这个百分数不会变。`,
          figure: bars(`同一把尺，比较平均高度和标准差（${u}）。`, [
            row("平均高度", s.avg),
            row("标准差", sd, purple),
          ]),
        },
        {
          title: "分清换单位和真正长高",
          why: "换单位时，分子分母乘同一个数。三株各长高相同的长度时，只有分母变大。这种相对比较还要求零有实际意义，均值靠近零时比值会很不稳定。",
          math: tex`\frac{${c}\times6}{${c}\times ${base}}=\frac{6}{${base}}`,
          result: `把中间高度从 50 厘米调到 100 厘米，标准差仍是 6 厘米，CV 从 12% 降到 6%。当前为 ${pct(cv, 2)}。`,
          figure: bars("各条均为变异系数，以百分数计。", [
            row("50 厘米组", 12, green, "12%"),
            row("当前组", cv * 100, purple, pct(cv, 2)),
            row("100 厘米组", 6, "blue", "6%"),
          ]),
        },
      ];
    },
    check: {
      question: "把株高由米全部换成厘米，标准差与变异系数分别怎么变？",
      answers: ["都放大 100 倍", "标准差放大 100 倍，CV 不变", "都不变"],
      correct: 1,
      feedback: [
        "标准差和均值都乘了 100，做比值时会把相同的倍数约掉。",
        "标准差带长度单位，CV 中的单位已抵消。",
        "同一段长度用厘米表示，数值会放大 100 倍，标准差也一样。",
      ],
    },
  },

  "C02-U11": {
    block: 2,
    title: "中心和标准差相同，为什么形状不同",
    setup:
      "从两组 9 个读数出发，比较远点的作用。再把一端拉长，看三次方与四次方分别保留了什么信息。这里沿用教材补充中的定义。",
    controls: [pick("原来的点", ["甲组", "乙组"]), dial("末端偏移（负数向左拉左端）", -3, 3, 1, 0)],
    compare: { label: "看乙组，暂不拉动", values: [1, 0] },
    frames: ([b, delta]) => {
      const a = [1, 1, 1, 1, 2, 3, 3, 3, 3],
        tail = [0, 2, 2, 2, 2, 2, 2, 2, 4],
        x = [...(b ? tail : a)],
        i = delta < 0 ? 0 : 8;
      x[i] += delta;
      const s = summarize(x),
        z = x.map((v) => (v - s.avg) / s.sd!),
        mom = (k: number) => z.map((v) => v ** k),
        cubes = mom(3),
        fourth = mom(4),
        sk = sum(cubes) / 8,
        ku = sum(fourth) / 8 - 3;
      const counts = (v: number[]) =>
        Array.from(new Set(v)).map((r) =>
          row("取值 " + r, v.filter((y) => y === r).length, r === x[i] && delta !== 0 ? purple : green),
        );
      const side = (p: number[]) => [sum(p.slice(0, 4)), p[4], sum(p.slice(5))];
      return [
        {
          title: "先把九个点放在同一把尺上",
          why: "原来的甲组把很多点放在中心两旁，乙组把大多数点堆在中心，只留下两个远点。两组起初的离差平方和都是 8，样本标准差都是 1。",
          math: tex`\bar x=\frac{${s.sum}}9\approx ${f(s.avg)},\qquad s=\sqrt{\frac{${f(s.ss)}}8}\approx ${f(s.sd!)}`,
          result: `当前均值约 ${f(s.avg)}，标准差约 ${f(s.sd!)}。试试先把偏移设为 0，只切换组别。`,
          figure: line("重叠的读数向上叠放，横坐标才是原始读数。", -4, 8, points(x, i), [
            row("平均", s.avg, "orange"),
          ]),
        },
        {
          title: "把偏离换成标准差的倍数",
          why: "一个点减去平均值就有了方向。再除以本组标准差，得到不带单位的 z。比如 z 等于 −2 表示在均值左边两个标准差处。",
          math: tex`z_{${i + 1}}=\frac{${x[i]}-\bar x}{s}\approx ${f(z[i])}`,
          result: `第 ${i + 1} 个点的标准化读数约为 ${f(z[i])}。这一步先统一尺度，便于比较不同分散程度的数据。`,
          figure: bars("按原始读数计数，条的长度表示有多少个点。", counts(x), 9),
        },
        {
          title: "三次方把方向留下来",
          why: "正数的三次方仍为正，负数的三次方仍为负。把 9 个标准化值的三次方加起来，按教材除以 n−1。左右各项若成对抵消，偏度就是 0。",
          math: tex`S_k=\frac{\sum z_i^3}{9-1}\approx\frac{${f(sum(cubes))}}8\approx ${f(sk)}`,
          result:
            Math.abs(sk) < 1e-10
              ? "本例两端对称，偏度为 0。反过来，单凭偏度为 0 还不能断定任意一组数据都对称。"
              : `${sk > 0 ? "右" : "左"}侧的远点贡献占优，偏度约 ${f(sk)}。`,
          figure: bars(
            "按原位次分三段，比较每段三次方的和。",
            side(cubes).map((t, k) => row(["前 4 个", "第 5 个", "后 4 个"][k], t, t < 0 ? purple : green)),
          ),
        },
        {
          title: "四次方让两边的远点都显眼",
          why: "无论方向，距离为两个标准差的点贡献 16，距离为一个的点只贡献 1。四次方和除以 n−1 后再减 3，得到教材采用的超额峰度。",
          math: tex`K_u=\frac{\sum z_i^4}8-3\approx\frac{${f(sum(fourth))}}8-3\approx ${f(ku)}`,
          result: `当前约 ${f(ku)}。原甲组为 −2，原乙组为 1。峰度反映远点的分量，不能只看最高一根柱。`,
          figure: bars("比较超额峰度。以正态总体的 0 为参照，样本结果有波动。", [
            row("原甲组", -2),
            row("当前组", ku, purple),
            row("原乙组", 1),
          ]),
        },
      ];
    },
    check: {
      question: "两个点的 z 值分别为 −2 和 2。对三次方和、四次方和各贡献多少？",
      answers: ["0 和 32", "16 和 0", "0 和 16"],
      correct: 0,
      feedback: [
        "−8 和 8 相抵，四次方则是 16 加 16。",
        "奇数次方保留符号，偶数次方才会使两项都为正。",
        "16 只算了一个点，另一个点的四次方也是 16。",
      ],
    },
  },

  "C02-U12": {
    block: 1,
    title: "最后一个点很远，是否应该删除",
    setup:
      "12 株幼苗中有一条待核对的读数。先完整保留数据，再比较箱线图围栏和拉依达界限，最后根据原始记录作决定。",
    controls: [
      dial("第 12 株高度", 13, 45, 1, 21, "cm"),
      pick("核查记录", ["还没核实", "确为实测值", "原记录为 13"]),
    ],
    compare: { label: "读数 40，已确认实测", values: [40, 1] },
    frames: ([last, proof]) => {
      const x = [7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 13, last],
        s = summarize(x),
        [q1, med, q3] = s.type2,
        gap = q3 - q1,
        low = q1 - 1.5 * gap,
        high = q3 + 1.5 * gap,
        a = s.avg - 3 * s.sd!,
        b = s.avg + 3 * s.sd!,
        outside = last > high,
        far = last > b;
      const max = Math.max(last, high, b) + 2,
        min = Math.min(0, low, a) - 1,
        fix = proof === 2 && last !== 13,
        after = fix ? mean([...x.slice(0, -1), 13]) : s.avg;
      return [
        {
          title: "先量中间一半的跨度",
          why: "把全部 12 个读数排好，包含最右端待查的那一条。按课件分位数规则，用第 3、4 位取平均得到下四分位数，用第 9、10 位取平均得到上四分位数。",
          math: tex`\mathrm{IQR}=Q_3-Q_1=${q3}-${q1}=${gap}`,
          result: `中位数为 ${med} 厘米，箱体从 ${q1} 到 ${q3} 厘米。`,
          figure: line(
            "阴影表示箱体，中间的线是中位数。",
            min,
            max,
            points(x, 11),
            [row("中位数", med)],
            [q1, q3],
          ),
        },
        {
          title: "画出围栏，再找须的端点",
          why: "从箱体两端各向外量 1.5 个四分位距。严格跨过围栏才标记。须只画到界内最远的实测点，所以须端可以不在围栏上。",
          math: [tex`L=${q1}-1.5\times ${gap}=${low}`, tex`U=${q3}+1.5\times ${gap}=${high}`],
          result: `右须到 ${outside ? 13 : last} 厘米。第 12 株${outside ? "超出上围栏，需要查证" : "仍在围栏内"}。`,
          figure: line(
            "两根线表示围栏，阴影表示两端须覆盖的范围。",
            min,
            max,
            points(x, 11),
            [row("下围栏", low), row("上围栏", high, purple)],
            [7, outside ? 13 : last],
          ),
        },
        {
          title: "再用均值加减三个标准差筛查",
          why: "若误差只有随机成分且服从正态分布，课件允许 n 大于 10 时用 3s。本例有 12 株，先演示算法。极端读数也参与求均值和标准差，可能把界限推远。",
          math: [
            tex`\bar x\approx ${f(s.avg)},\qquad s\approx ${f(s.sd!)}`,
            tex`[\bar x-3s,\bar x+3s]\approx[${f(a)},${f(b)}]`,
          ],
          result: `最右端${far ? "越过" : "没有越过"} 3s 界限。${far === outside ? "两种筛查这次一致。" : "两种筛查给出不同提示，先核对方法前提。"} 界限若为负值，也不表示植株可以有负高度。`,
          figure: line(
            "阴影由样本均值和标准差决定。试着拉远最后一株。",
            min,
            max,
            points(x, 11),
            [row("均值", s.avg, "orange")],
            [a, b],
          ),
        },
        {
          title: "把筛查提示与核查证据分开",
          why: "读数少见并不意味着记录错误。先核对单位、原始记录与测量条件。确认录入错误才据实更正并保留变更记录，不能只为了让数据整齐就删除观测。",
          math: fix
            ? tex`\bar x_{\rm new}=\frac{${s.sum}-${last}+13}{12}\approx ${f(after)}`
            : tex`\bar x=\frac{${s.sum}}{12}\approx ${f(s.avg)}`,
          result:
            proof === 0
              ? "尚未核实。标记待查并保留原始值。现在切换核查记录，观察平均高度。"
              : fix
                ? `按记录将 ${last} 更正为 13，保留 12 株，平均高度变为约 ${f(after)} 厘米。`
                : "读数与原始记录相符，保留并如实说明。若担心它对结论的影响，可另做敏感性分析。",
          figure: table(
            "原始数据一直保留。第二行只模拟核查后的处理。",
            ["阶段", "株数", "末条", "平均高度"],
            [
              ["筛查时", 12, last, f(s.avg)],
              ["核查后", 12, cell(fix ? 13 : last, purple), f(after)],
            ],
          ),
        },
      ];
    },
    check: {
      question: "一条记录恰好等于箱线图上围栏，按课件要怎样处理？",
      answers: ["直接删除", "仅凭此项不标为越界", "一定是记录错误"],
      correct: 1,
      feedback: [
        "筛查不能直接决定删点，即使越界也应核查。",
        "课件用严格大于上围栏，刚好等于仍属界内。",
        "界限来自本组数据，记录是否准确需要另外核实。",
      ],
    },
  },
};
export default guides;
