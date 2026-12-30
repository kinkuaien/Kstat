import { fmt, mean, seq, sum } from "../stats.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import type { Guides } from "./types.ts";

const field = [76, 84, 78, 82, 86, 74, 80, 80];
const short = (v: number) => fmt(v, 2);
const add = (v: number[]) => v.join("+");
const guides: Guides = {
  "C01-U01": {
    block: 1,
    title: "四条记录能回答什么问题",
    setup:
      "同一天，在一小块麦地量四株小麦。改变第 4 株的读数，或者把没有量到的那一格留空，看看能说出怎样的结论。",
    controls: [dial("第 4 株的读数", 70, 94, 1, 86, "cm"), pick("记录情况", ["量了四株", "第 2 株没量"])],
    compare: { label: "第 4 株高 94，缺一条记录", values: [94, 1] },
    frames: ([last, skip]) => {
      const x = [78, 82, 74, last],
        obs = x.filter((_, i) => !(skip && i === 1)),
        total = sum(obs),
        av = mean(obs);
      return [
        {
          title: "谁被量了",
          why: "一株就是一个被观察的对象。从地面量到穗顶，给每株记下编号和高度，单位统一为厘米。第 2 株若没量到，填成 0 就凭空多出一株零厘米的小麦。",
          result: `四株中有 ${obs.length} 株留下了读数。${skip ? "第 2 株的高度仍然未知。" : "每株都只量了一次。"}`,
          figure: {
            kind: "plants",
            caption: "第 4 株可上下拖动。缺测时保留植株编号，没有高度读数。",
            heights: x.map((v, i) => (i === 1 && skip ? null : v)),
            track: { index: 0 },
          },
        },
        {
          title: "把总高度平分",
          why: "把所有实际读数加起来再平分。读数总和和参与分配的株数，必须来自同一批记录。上方的短横线表示平均。",
          math: tex`\bar x=\frac{${add(obs)}}{${obs.length}}=\frac{${total}}{${obs.length}}`,
          result:
            `总高度 ${total} 厘米，平均每株约 ${short(av)} 厘米。` +
            (skip ? "若误把缺测当成 0，分母变成 4，均值就会降到 " + short(total / 4) + " 厘米。" : ""),
          figure: bars(
            "条长代表株高。改变最后一株，观察平均值随之移动。",
            [
              ...x.flatMap((v, i) =>
                i === 1 && skip ? [] : [row("第 " + (i + 1) + " 株", v, i === 3 ? "purple" : "green")],
              ),
              row("平均", av, "orange", short(av)),
              ...(skip ? [row("误填零时", total / 4, "red")] : []),
            ],
            100,
          ),
        },
        {
          title: "用一句话报告",
          why: "写清楚时间、对象、指标和单位。这里没有说明这几株是怎样从整块地选出的，所以还不能把结果推广到全田。",
          result: `这一天，量到的 ${obs.length} 株小麦平均高约 ${short(av)} 厘米。这个平均数没有告诉我们每株都一样高。`,
          figure: line(
            "每个圆点是一株。竖线是平均位置，不一定有植株恰好落在那里。",
            68,
            96,
            obs.map((v, i) => row("读数 " + (i + 1), v, i === obs.length - 1 ? "purple" : "green")),
            [row("平均", av, "orange")],
          ),
        },
      ];
    },
    check: {
      question: "记录了 5 株，其中两株的高度缺失。已量到的总高度是 240 厘米，怎样描述最准确？",
      answers: ["这 5 株平均高 48 厘米", "已量到的 3 株平均高 80 厘米", "全田平均高 80 厘米"],
      correct: 1,
      feedback: [
        "除以 5 等于把两个缺失值都当成了 0。",
        "只有 3 株进入总和，240 除以 3 等于 80。",
        "这 3 株的读数不能直接替全田作答。",
      ],
    },
  },
  "C01-U02": {
    block: 3,
    title: "从数清眼前的记录到估计全体",
    setup: "林场共有 20 棵树，观察其中 5 棵有没有挂果。试着改变挂果棵数，再比较两种选树方式。",
    controls: [dial("观察到的挂果数", 0, 5, 1, 3, "棵"), pick("怎样选树", ["全场抽签", "只看路边"])],
    compare: { label: "改看路边", values: [3, 1] },
    frames: ([k, edge]) => {
      const rate = k * 20;
      return [
        {
          title: "记录事实",
          why: "逐棵记录有没有挂果。这里特意把 5 条记录放在最前面便于数数，其余 15 个问号说明我们还没看到那些树。",
          result: `已观察的 5 棵里，${k} 棵挂果，${5 - k} 棵没挂果。`,
          figure: tiles(
            "每格一棵树。问号不能当作没挂果。",
            5,
            seq(20).map((i) => (i >= 5 ? cell("?", "gray") : i < k ? cell("果") : cell("无", "orange"))),
          ),
        },
        {
          title: "描述手里的五棵",
          why: "要描述这 5 棵，分母就是实际观察的 5。分子只数有果的树，两者相除才是比例。",
          math: tex`\hat p=\frac{${k}}{5}=${rate}\%`,
          result: `样本挂果率是 ${rate}%。这个结果可以直接从表里核对。`,
          figure: {
            kind: "parts",
            caption: "整条长带表示这 5 棵树，标出的两部分加起来是 5。",
            rows: [{ label: "观察组", parts: [row("挂果", k), row("无果", 5 - k, "orange")] }],
          },
        },
        {
          title: "推断要交代取样方法",
          why: "用这 5 棵的比例估全场，已经把话说到了没看的树上。抽签能给每棵树相同的入样机会，却不能保证这一次的比例恰好等于真值。",
          math: tex`\frac{${k}}{20}\le p\le\frac{${k + 15}}{20}`,
          result: edge
            ? `路边可能光照更足。${rate}% 只描述这 5 棵，不宜直接用来代表全场。`
            : `抽签得到的 ${rate}% 可作全场比例的估计，仍有抽样误差。`,
          figure: line(
            "假设其余 15 棵全没果或全挂果，便得到真实比例可能的两端。这是逻辑界限，并非置信区间。",
            0,
            100,
            [row("样本 %", rate, "purple")],
            [row("最低", k * 5), row("最高", (k + 15) * 5)],
            [k * 5, (k + 15) * 5],
          ),
        },
      ];
    },
    check: {
      question: "在 12 块抽中的小区里有 3 块倒伏。哪句话已经从描述走到了推断？",
      answers: ["估计整片农场约四分之一的小区倒伏", "已查的 12 块中有 3 块倒伏"],
      correct: 0,
      feedback: [
        "结论涵盖没查的小区。还要交代怎样抽样、估计有多不稳。",
        "这只复述已查小区的记录，还没说到没查的小区。",
      ],
    },
  },
  "C01-U03": {
    block: 1,
    title: "同样差一厘米，看起来一样明显吗",
    setup: "比较两个品种的幼苗。让每组的平均高度一直相差 1 厘米，只改变同一组内的起伏和独立小区数。",
    controls: [
      dial("离平均最远的距离", 0.25, 3, 0.25, 0.5, "cm"),
      pick("每组独立小区数", ["3 个", "6 个", "12 个"]),
    ],
    compare: { label: "把组内起伏放大", values: [2, 0] },
    frames: ([spread, size]) => {
      const n = 3 * 2 ** size,
        groups = [10, 11].map((x) => seq(n).map((i) => x + ((i % 3) - 1) * spread)),
        [a, b] = groups;
      const points = groups.flatMap((xs, j) =>
        xs.map((v, i) => row((j ? "乙" : "甲") + (i + 1), v, j ? "purple" : "green")),
      );
      return [
        {
          title: "先比较两组的中心",
          why: "每个小区报一个平均株高，组内分别求平均。小区记录在组均值两侧对称，所以无论拉得多开，中心仍留在原地。",
          math: tex`\bar x_B-\bar x_A=${mean(b)}-${mean(a)}=1`,
          result: "乙组的平均株高比甲组高 1 厘米。",
          figure: table(
            "每组有相同数量的低、中、高读数，单位是厘米。",
            ["组别", "低", "中", "高", "小区数"],
            groups.map((xs, j) => [j ? "乙" : "甲", xs[0], cell(xs[1], j ? "purple" : "green"), xs[2], n]),
          ),
        },
        {
          title: "把每个小区都画出来",
          why: "平均数藏起了同组内的起伏。看甲的最高值和乙的最低值，就能判断眼前两组的范围是否重叠。重叠本身不能代替检验。",
          result: `甲最高 ${a[2]} 厘米，乙最低 ${b[0]} 厘米。${a[2] < b[0] ? "两组分开。" : a[2] === b[0] ? "两组恰好在端点相遇。" : "两组范围有重叠。"}`,
          figure: line("每个点代表一个独立小区，数值相同的点叠起来排。横轴是厘米。", 6, 15, points, [
            row("甲均值", 10),
            row("乙均值", 11, "purple"),
          ]),
        },
        {
          title: "判断证据还缺什么",
          why: "两组都独立随机取样时，组内波动越大，样本均值通常越不稳定。增加独立小区能让均值更稳定。在同一小区反复量同一株，不能增加独立小区数。",
          result: `这里每组有 ${n} 个独立小区，组内从最低到最高相差 ${spread * 2} 厘米。差 1 厘米在生产上是否重要，还需实际标准。`,
          figure: bars(
            "两个量都用厘米表示。只用它们辨认起伏，不据此判显著。",
            [row("两均值差", 1, "purple"), row("甲组跨度", 2 * spread), row("乙组跨度", 2 * spread)],
            6,
          ),
        },
      ];
    },
    check: {
      question: "听说两组均值相差 1 厘米，还应优先问哪两项？",
      answers: ["结果保留了几位小数、谁录入的", "每组独立单位数、各组内的波动"],
      correct: 1,
      feedback: [
        "增加小数位不会让一次取样更有代表性。",
        "要衡量 1 厘米相对于随机起伏有多大，先看独立样本数和组内散布。",
      ],
    },
  },
  "C01-U04": {
    block: 2,
    title: "换一批小麦，谁的平均值会变",
    setup:
      "用 8 株小麦组成一块可以全部量完的小田。改变起点和株数，按编号循环取相邻几株，区分全田的固定值和样本算出的值。",
    controls: [dial("从第几株开始", 1, 8, 1, 1), dial("取几株", 2, 8, 1, 3, "株")],
    compare: { label: "改从第 5 株开始", values: [5, 3] },
    frames: ([start, n]) => {
      const taken = seq(n).map((i) => (start - 1 + i) % 8),
        x = taken.map((j) => field[j]),
        mu = mean(field),
        avg = mean(x),
        err = avg - mu;
      return [
        {
          title: "先划定总体",
          why: "研究的范围是这 8 株。一株是一个个体，8 株合在一起是总体。把全体的读数相加除以总株数 N，得到总体均值 μ，读作缪。",
          math: tex`\mu=\frac{\sum_{i=1}^{8}X_i}{8}=\frac{${sum(field)}}8=${mu}`,
          result: "总体均值固定为 80 厘米。它描述全田，叫作参数。",
          figure: tiles(
            "按编号从左到右，格中是每株的高度，单位为厘米。",
            4,
            field.map((v) => cell(v, "gray")),
          ),
        },
        {
          title: "从总体里取出一部分",
          why: "用 n 表示实际抽到的株数。这里按编号取相邻植株以便逐个对照，也可以把株数调到 8，观察普查时会发生什么。",
          result: `取到了第 ${taken.map((i) => i + 1).join("、")} 株，共 ${n} 株。${n === 8 ? "现在没有遗漏。" : "其余 " + (8 - n) + " 株不参加这次样本计算。"}`,
          figure: tiles(
            "带 ✓ 的格子进入样本。编号到末尾后从第 1 株继续。",
            4,
            field.map((v, i) => (taken.includes(i) ? cell("✓ " + v) : cell(v, "gray"))),
          ),
        },
        {
          title: "只平均入样的高度",
          why: "x 上面的一横表示样本平均。求和号 Σ 是把入样读数逐个相加的简写。每株占一份，所以用样本株数 n 去除。",
          math: [
            tex`\bar x=\frac{1}{n}\sum_{i=1}^{n}x_i`,
            tex`\bar x=\frac{${sum(x)}}{${n}}\approx ${fmt(avg)}`,
          ],
          result: `入样总高度 ${sum(x)} 厘米，样本平均约 ${fmt(avg)} 厘米。它只用到样本，叫作统计量。`,
          figure: line(
            "每个圆点是一株入样小麦。紫线是这次抽到的样本平均。",
            72,
            88,
            x.map((v, i) => row("第 " + (1 + taken[i]) + " 株", v)),
            [row("样本", avg, "purple")],
          ),
        },
        {
          title: "把统计量和参数放在一起",
          why: "用样本平均减去总体平均，就能看出这一次估计偏高还是偏低。换样后可能改变的是统计量。现实中总体平均通常未知，这个差也就无法直接算出。",
          math: tex`\bar x-\mu=\frac{${sum(x)}-${n}\times80}{${n}}\approx ${fmt(err)}`,
          result: `${err === 0 ? (n === 8 ? "量完了全体，两个均值必然相同。" : "这次刚好相同，换一批就未必了。") : "这次样本均值比全田" + (err > 0 ? "高" : "低") + "约 " + fmt(Math.abs(err)) + " 厘米。"} 相邻取样方便演示，但不保证样本有代表性。`,
          figure: line(
            "两点重合时会上下排开。横向距离才是两者的差。",
            72,
            88,
            [row("总体", mu), row("样本", avg, "purple")],
            [],
            [Math.min(avg, mu), Math.max(avg, mu)],
          ),
        },
      ];
    },
    check: {
      question:
        "一片林有 200 棵树。今天随机抽取 20 棵量树高，明天只换一份样本，所有树的高度保持不变。什么可能变？",
      answers: ["林中树的总数", "200 棵树的平均高度", "抽中 20 棵树的平均高度"],
      correct: 2,
      feedback: [
        "换样不增减林中的树，仍为 200 棵。",
        "所有树没有变，全林的平均值是固定参数。",
        "两份样本里可能包含不同的高树和矮树，统计量会随之波动。",
      ],
    },
  },

  "C01-U05": {
    block: 1,
    title: "从表格里读出完整的一句话",
    setup: "给 4 株小麦登记株高、分蘖数和叶色。换一个列名，再选一行，看同一行里不同的格子各在回答什么。",
    controls: [dial("第几株", 1, 4, 1, 2), pick("要观察的特征", ["株高", "分蘖数", "叶色"])],
    compare: { label: "改看第 3 株叶色", values: [3, 2] },
    frames: ([pos, col]) => {
      const names = ["株高", "分蘖数", "叶色"],
        units = [" 厘米", " 个", ""],
        data = [
          [76, 3, "深绿"],
          [84, 5, "浅绿"],
          [78, 2, "深绿"],
          [82, 4, "浅绿"],
        ];
      const value = String(data[pos - 1][col]) + units[col],
        name = names[col];
      return [
        {
          title: "一行认出一个个体",
          why: "从左边读编号。第几株只是标识，换成甲乙丙丁也行。把编号做平均，没有植株高度的含义。",
          result: `现在读第 ${pos} 株，一行里有 3 个特征。`,
          figure: table(
            "找到带编号的一行，再沿行向右读。",
            ["编号", "株高 cm", "分蘖数", "叶色"],
            data.map((r, i) => [i + 1, ...r].map((v) => (i + 1 === pos ? cell(v) : v))),
            { index: 0 },
          ),
        },
        {
          title: "一列问同一个问题",
          why: "不同个体都可以回答同一项观察，这个特征叫变量。用尺量到的是高度，逐个数出的是个数，叶色只区分类别。",
          result: `变量是${name}。${["换用毫米要把整列数值同时乘 10。", "分蘖逐个计数，单株这次记录应是整数。", "颜色可以统计各类的株数，不能直接相加。"][col]}`,
          figure: table(
            "列名是问题，同一列的每个格子都是一次回答。",
            ["编号", ...names],
            data.map((r, i) => [i + 1, ...r.map((v, j) => (j === col ? cell(v, "purple") : v))]),
            { index: 0 },
          ),
        },
        {
          title: "行和列的交点才是观测值",
          why: "一条完整记录说出哪个个体、哪一项特征和实际读数。数值型的读数还要带单位，避免把厘米当作毫米。",
          result: `第 ${pos} 株的${name}是${value}。`,
          figure: table(
            "把选中的格子连同行名、列名一起读。",
            ["个体", "变量", "观测值"],
            [[`第 ${pos} 株`, name, cell(value)]],
          ),
        },
      ];
    },
    check: {
      question: "第 6 株的株高是 81 厘米。变量是什么？",
      answers: ["第 6 株", "株高", "81 厘米"],
      correct: 1,
      feedback: [
        "这是被观察的个体。",
        "每株都能回答有多高，株高是这一列的变量。",
        "这是第 6 株给出的具体观测值。",
      ],
    },
  },
  "C01-U06": {
    block: 2,
    title: "从两个因素排出试验小区",
    setup: "让每个品种都接受每个施肥水平。每种组合分到独立小区，一个小区里再量几株，比较两种计数。",
    controls: [
      dial("品种数", 2, 3, 1, 2),
      dial("施肥水平数", 2, 4, 1, 2),
      dial("每种组合的小区数", 1, 4, 1, 3),
    ],
    compare: { label: "增加一个施肥水平", values: [2, 3, 3] },
    frames: ([a, b, r]) => {
      const k = a * b,
        n = k * r,
        names = ["甲", "乙", "丙"],
        treatments = seq(a).flatMap((i) => seq(b).map((j) => names[i] + (j + 1)));
      return [
        {
          title: "把每个品种和每种肥量配一次",
          why: "品种和施肥量是两个因素，各自的取值叫水平。一个品种配一种肥量形成一个处理。每行有 b 个格子，共 a 行，所以用乘法。",
          math: tex`k=a\times b=${a}\times${b}=${k}`,
          result: `两个因素不变，水平数决定了 ${k} 种处理组合。`,
          figure: table(
            "列名是肥量编号，格中写品种和肥量的组合。",
            ["品种", ...seq(b).map((i) => "肥 " + (i + 1))],
            seq(a).map((i) => [
              names[i],
              ...seq(b).map((j) => cell(treatments[i * b + j], i === 1 ? "purple" : "green")),
            ]),
          ),
        },
        {
          title: "按独立的小区数重复",
          why: "用 r 表示每个组合分到的独立小区数。各小区单独接受处理。给 k 个组合各分 r 个小区，总数就乘 r。",
          math: tex`N=kr=${k}\times${r}=${n}`,
          result: `共要 ${n} 个小区。${r === 1 ? "每个组合只出现一次，没有独立重复来估计组内波动。" : "每种组合的独立重复数都是 " + r + "。"}`,
          figure: tiles(
            "一格一个小区，按组合列出所需数量。真正下田前还要按设计随机分配。",
            r,
            treatments.flatMap((t, i) => seq(r).map(() => cell(t, i % 2 ? "purple" : "green"))),
          ),
        },
        {
          title: "每区量三株，重复数会变吗",
          why: "同区 3 株一起接受处理，不能分别决定施肥量。它们能帮助估计这个小区的平均表现，但不能算成 3 个独立小区。",
          math: tex`3N=3\times ${n}=${3 * n}`,
          result: `一共 ${3 * n} 株记录，每种组合仍只有 ${r} 个独立小区。`,
          figure: bars("把独立接受处理的单位与原始记录分开数。", [
            row("处理组合", k),
            row("小区总数", n, "purple"),
            row("株高记录", 3 * n, "orange"),
          ]),
        },
      ];
    },
    check: {
      question: "两个品种各有 4 个独立花盆，每盆量 5 株。处理按盆分配，每个品种重复几次？",
      answers: ["4 次", "5 次", "20 次"],
      correct: 0,
      feedback: [
        "每盆独立接受处理，4 盆就是 4 次独立重复。",
        "5 是盆内观察数，同盆植株接受同一处理。",
        "20 是观察株数，包含了共享花盆的记录。",
      ],
    },
  },
  "C01-U07": {
    block: 2,
    title: "读数很集中，为什么仍然量不准",
    setup: "用同一把尺重复测量 5 次。参照物真长 20 厘米，试着改变尺的零点偏移和每次读数的起伏。",
    controls: [dial("零点偏移", -3, 3, 0.5, 2, "cm"), dial("波动幅度", 0, 2, 0.25, 0.25, "cm")],
    compare: { label: "调准零点，增大波动", values: [0, 1.5] },
    frames: ([offset, jitter]) => {
      const a = 20 + offset,
        y = [-1, 0, 1, -0.5, 0.5].map((v) => a + v * jitter),
        err = y.map((v) => v - 20);
      const dots = y.map((v, i) => row("第 " + (i + 1) + " 次", v)),
        ref = row("真值", 20, "orange"),
        mid = row("均值", a, "purple");
      return [
        {
          title: "先给每个读数找参照",
          why: "用测量值 x 减去参照真值 T，得到带方向的误差 e。正号表示读大，负号表示读小。先算第 1 次，注意顺序。",
          math: tex`e_1=x_1-T=${y[0]}-20=${err[0]}`,
          result: `第 1 次量得 ${y[0]} 厘米，${err[0] === 0 ? "与参照相同" : (err[0] > 0 ? "偏大 " : "偏小 ") + Math.abs(err[0]) + " 厘米"}。`,
          figure: line(
            "紫点是第 1 次读数。阴影宽度表示它和真值相距多远。",
            14,
            26,
            [row("第 1 次", y[0], "purple")],
            [ref],
            [Math.min(20, y[0]), Math.max(20, y[0])],
          ),
        },
        {
          title: "看五次读数彼此有多近",
          why: "把最小值和最大值之间的距离当作分散程度的直观读数。反复测同一对象时，读数越集中，精确性越好。判断集中程度不需要预先知道真值。",
          math: tex`R=${a + jitter}-${a - jitter}=${2 * jitter}`,
          result: `读数跨度是 ${2 * jitter} 厘米。只改变零点偏移，这段宽度保持不变。`,
          figure: line(
            "每点一次读数。波动调到零，点会在同一位置竖着排列。",
            14,
            26,
            dots,
            [],
            [a - jitter, a + jitter],
          ),
        },
        {
          title: "再看平均读数离真值多远",
          why: "五次都减去同一个真值，先相加再除以 5 就等于平均读数减去真值。这组示意数据的随机偏差成对抵消，固定偏移仍留下来。",
          math: [tex`\bar e=\frac{\sum_{i=1}^5(x_i-T)}{5}=\bar x-T`, tex`\bar e=${a}-20=${offset}`],
          result: `平均读数 ${a} 厘米，平均误差 ${offset} 厘米。${offset === 0 ? "均值对准了真值，一次读数仍可能有波动。" : "即使每次都读成相同数值，零点偏移还在。"}`,
          figure: line("对照均值线和真值线。两线重合时，本次平均误差为零。", 14, 26, dots, [ref, mid]),
        },
        {
          title: "如果事先知道偏移，如何校正",
          why: "对已用标准尺查明的固定偏移，每次测量都减去同一项。点群整体平移，内部距离不变。真实测量还需要用更多重复检查随机波动。",
          math: tex`\bar x_{\rm adj}=${a}-(${offset})=20`,
          result: `校正后的平均读数为 20 厘米，读数跨度仍是 ${2 * jitter} 厘米。发现抄录错误则要回查原始记录。`,
          figure: table(
            "比较校正前后，同一行只扣除固定偏移，单位为厘米。",
            ["次序", "实测", "误差", "校正后"],
            y.map((v, i) => [i + 1, v, cell(err[i], "orange"), cell(v - offset)]),
          ),
        },
      ];
    },
    check: {
      question: "测量 10 克标准砝码，三次都是 10.8 克。最应先怀疑什么？",
      answers: ["读数太分散", "一定有人抄错了", "秤有稳定的偏移"],
      correct: 2,
      feedback: [
        "三个读数相同，重复间的分散很小。",
        "没有原始记录证据，不能断定是抄错。",
        "每次都比参照重 0.8 克，应先用标准砝码核查校准。",
      ],
    },
  },
  "C01-U08": {
    block: 1,
    title: "多出来的高度是肥料带来的吗",
    setup:
      "4 个向阳小区、4 个背阴小区，一半施肥。模型中向阳本身多长 4 厘米，试着改变分配办法和肥料的真实作用。",
    controls: [
      pick("处理分配", ["只给向阳区施肥", "两处各随机施一半"]),
      dial("肥料增加的高度", 0, 4, 1, 0, "cm"),
    ],
    compare: { label: "两处各随机施一半", values: [1, 0] },
    frames: ([balanced, gain]) => {
      const sunny = seq(8).map((i) => i < 4),
        treated = seq(8).map((i) => (balanced ? [0, 3, 5, 6].includes(i) : sunny[i])),
        y = seq(8).map((i) => 10 + 4 * Number(sunny[i]) + gain * Number(treated[i])),
        a = mean(y.filter((_, i) => treated[i])),
        b = mean(y.filter((_, i) => !treated[i]));
      return [
        {
          title: "先安排谁接受处理",
          why: "若所有向阳区都施肥，就无法看到同样向阳但未施肥的小区。分别在两种光照环境内随机分一半，可以给两组相同的光照构成。",
          result: balanced
            ? "施肥组与对照组各有 2 个向阳区、2 个背阴区。"
            : "光照和肥料一起变，两种作用混在了一起。",
          figure: tiles(
            "上排向阳，下排背阴。格中标出每块地的处理。",
            4,
            treated.map((v) => (v ? cell("施肥") : cell("对照", "purple"))),
          ),
        },
        {
          title: "再把观察到的均值作差",
          why: "对施肥和未施肥小区分别算均值，统一用施肥减对照。回答的是这 8 块地实际差了多少，原因还要回到分配方法去找。",
          math: tex`\bar x_{\rm F}-\bar x_{\rm C}=${a}-${b}=${a - b}`,
          result: `施肥组平均 ${a} 厘米，对照组平均 ${b} 厘米，相差 ${a - b} 厘米。`,
          figure: bars("比较两组平均株高，单位是厘米。", [row("施肥", a), row("对照", b, "purple")], 18),
        },
        {
          title: "拆开差值的来源",
          why: "在这个简化模型里，两类作用直接相加，暂时忽略随机波动。两组光照构成相同，光照对两组平均的贡献就能相消。",
          math: tex`${a - b}=${gain}+${balanced ? 0 : 4}`,
          result: balanced
            ? `现在组间差正好等于肥料效应 ${gain} 厘米。现实中还要考虑随机起伏。`
            : `观察差中有 4 厘米来自光照。把肥料作用调成 0，就能看见这部分偏差。`,
          figure: bars(
            "用设定好的真实作用核对观察差。真实研究没有现成的真值。",
            [
              row("观察差", a - b),
              row("肥料作用", gain, "purple"),
              row("光照造成的差", balanced ? 0 : 4, "orange"),
            ],
            8,
          ),
        },
      ];
    },
    check: {
      question: "新品种全种在肥沃地，老品种全种在贫瘠地。怎样更可靠地比较品种？",
      answers: ["只增加每块地测量的株数", "在每种地力内都随机分配两品种"],
      correct: 1,
      feedback: ["量得更细仍然分不清品种与地力的作用。", "同种地力下有对照，地力变化就不再与品种绑在一起。"],
    },
  },
};
export default guides;
