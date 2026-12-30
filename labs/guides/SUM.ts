import { compare, distribution, fmt, interval, mean, pct, sum, summarize } from "../stats.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import type { Guides } from "./types.ts";
const green = "green" as const,
  purple = "purple" as const;
const show = (v: number) => fmt(v, 3);
const guides: Guides = {
  "SUM-U01": {
    block: 4,
    title: "从一把尺到一次统计判断",
    setup:
      "从同一品种的大田独立随机抽出 6 株。用一个案例串起描述、抽样分布、区间估计和检验。量高前已定好要比较的标准。",
    controls: [dial("第 6 株高度", 72, 92, 1, 86, "cm"), dial("事先约定的标准", 76, 86, 1, 80, "cm")],
    compare: { label: "末株 86，标准改为 76", values: [86, 76] },
    frames: ([last, goal]) => {
      const x = [76, 82, 78, 84, 80, last],
        s = summarize(x),
        ci = interval("未知 σ", s.avg, s.sd!, 6, 0.95),
        t = (s.avg - goal) / ci.se!,
        p = 2 * distribution("t", 5).upper(Math.abs(t)),
        inside = goal >= ci.low && goal <= ci.high;
      return [
        {
          title: "圈定总体，找出独立的观测",
          why: "问题问的是这块田里该品种成熟植株的平均高度。每株只测一次，横轴上一个点对应一株。若把同一株反复量六次，就不能当成六株独立观测。",
          result: `6 株中的最高值为 ${Math.max(...x)} 厘米。竖线表示事先规定的 ${goal} 厘米，目前还没有对总体下结论。`,
          figure: line(
            "看原始点落在哪里，别用某一株代表全田。",
            70,
            94,
            x.map((v, i) => row("株 " + (i + 1), v, i === 5 ? purple : green)),
            [row("标准", goal, "orange")],
          ),
        },
        {
          title: "用均值报位置，用标准差报分散",
          why: "先求 6 株高度的平均值，再量每株到平均值的距离。距离平方相加除以 5，开方得到样本标准差 s。此处说的波动发生在植株之间。",
          math: [
            tex`\bar x=\frac{${s.sum}}6\approx ${show(s.avg)}`,
            tex`s=\sqrt{\frac{\sum(x_i-\bar x)^2}5}\approx ${show(s.sd!)}`,
          ],
          result: `平均高度约 ${show(s.avg)} 厘米，样本标准差约 ${show(s.sd!)} 厘米。`,
          figure: bars(
            "每株比样本均值高或低多少厘米。",
            x.map((v, i) => row("第 " + (i + 1) + " 株", v - s.avg, v < s.avg ? purple : green)),
          ),
        },
        {
          title: "若再抽六株，平均数会变多少",
          why: "独立观测相加，方差相加。再把总和除以 6，方差要除以 6 的平方。合在一起，均值的方差是单株方差的六分之一，开方后用 s 估计就得到标准误。",
          math: [
            tex`\operatorname{Var}(\bar X)=\frac{6\sigma^2}{6^2}=\frac{\sigma^2}{6}`,
            tex`\widehat{\mathrm{SE}}=\frac{s}{\sqrt6}\approx ${show(ci.se!)}`,
          ],
          result: `估计各批样本均值的标准差约为 ${show(ci.se!)} 厘米。它描述换一批植株后平均数的波动。`,
          figure: bars("两种量都用厘米，描述的对象不同。", [
            row("单株的 s", s.sd!),
            row("均值的标准误", ci.se!, purple),
          ]),
        },
        {
          title: "给估计加上不确定范围",
          why: "进一步假设株高来自正态总体，且总体标准差未知。用自由度 5 的 t 分布留下中间 95%，把临界值乘标准误作为两边各留的余量。",
          math: tex`\bar x\pm ${show(ci.critical!)}\frac{s}{\sqrt6}\approx[${show(ci.low)},${show(ci.high)}]`,
          result:
            "若按同样方法反复取样并作区间，长期约有 95% 的区间覆盖真实平均高度。这个区间没有给单株划范围。",
          figure: line(
            "阴影为总体均值的 95% 置信区间，点为样本均值。",
            70,
            94,
            [row("样本均值", s.avg)],
            [row("标准", goal, purple)],
            [ci.low, ci.high],
          ),
        },
        {
          title: "用同一份证据做双侧判断",
          why: "假设总体均值等于事先给的标准。把样本均值与标准之差换成标准误的倍数，再从 t 分布两尾合计同样或更极端的概率。和 5% 比较，核对区间是否包含标准。",
          math: [
            tex`t=\frac{\bar x-${goal}}{s/\sqrt 6}\approx ${show(t)}`,
            tex`P=2\Pr(T_5\ge |t|)\approx ${fmt(p, 5)}`,
          ],
          result: `标准 ${goal} 厘米落在区间${inside ? "内，当前证据不足以认定总体平均高度与标准有差异。也不能据此断言相等。" : "外，在 5% 水平有证据认为总体平均高度与标准有差异。"}`,
          figure: table(
            "左边是计算得到的量，右边是事先固定的比较准则。",
            ["核对途径", "本次结果", "比较准则"],
            [
              ["双侧 P", cell(fmt(p, 5)), 0.05],
              ["均值区间", cell(inside ? "含标准" : "不含标准", purple), goal + " 厘米"],
            ],
          ),
        },
      ];
    },
    check: {
      question:
        "研究的是全田平均株高。独立测了 6 株，每株连续读尺 3 次。估计植株之间的波动时有多少个独立植株？",
      answers: ["18 株", "6 株", "3 株"],
      correct: 1,
      feedback: [
        "18 是读数个数。同一株上的读数共享同一株的特征。",
        "对每株先汇总重复读数，再用 6 株之间的差异研究株间变异。",
        "3 是每株被测的次数，独立植株还要看抽了多少株。",
      ],
    },
  },
  "SUM-U02": {
    block: 3,
    title: "田边和田中各量三株，怎样代表全田",
    setup:
      "为便于验算，假设田里共 100 株。田边和田中分别随机抽 3 株，读数按厘米记。若两处植株总数不同，能直接把 6 个数平均吗？",
    controls: [dial("田边有多少株", 10, 90, 10, 20, "株"), dial("田中样本均值", 74, 90, 2, 84, "cm")],
    compare: { label: "两处各占一半，田中均值 84", values: [50, 84] },
    frames: ([n, m]) => {
      const a = [72, 74, 76],
        b = [m - 2, m, m + 2],
        w = n / 100,
        y = (n * mean(a) + (100 - n) * mean(b)) / 100,
        ordinary = mean([...a, ...b]),
        part1 = mean(a) * w,
        part2 = mean(b) * (1 - w);
      return [
        {
          title: "先看每一株有没有机会入样",
          why: "按位置先把全田分成互不重叠的两层。分别列出各自的植株，再在每层随机抽取三株。两处都抽三株，在较小的那层，每一株反而有更高的入样机会。",
          math: tex`\Pr(A_i)=\frac{3}{${n}},\quad\Pr(B_i)=\frac{3}{${100 - n}}`,
          result: `一株田边小麦入样的机会是 ${pct(3 / n)}，田中一株是 ${pct(3 / (100 - n))}。`,
          figure: {
            kind: "parts",
            caption: "比较总体与样本里的位置占比，长度均按百分数画。",
            rows: [
              {
                label: "全田",
                parts: [row("田边", n, green, n + "%"), row("田中", 100 - n, purple, 100 - n + "%")],
              },
              { label: "抽出", parts: [row("田边", 50, green, "50%"), row("田中", 50, purple, "50%")] },
            ],
          },
        },
        {
          title: "按同一把尺，分别算两层的平均",
          why: "固定成熟期和测量起止点，记清所属位置。各层只在自己的 3 个读数中平分，让这一层的样本均值代表本层。",
          math: [tex`\bar h_A=\frac{${sum(a)}}3=74`, tex`\bar h_B=\frac{${sum(b)}}3=${m}`],
          result: `田边估计为 74 厘米，田中估计为 ${m} 厘米。`,
          figure: table(
            "每一行是一次层内汇总，列号不表示两层之间存在配对。",
            ["位置", "1", "2", "3", "均值"],
            [
              ["田边", ...a, cell(74)],
              ["田中", ...b, cell(m, purple)],
            ],
          ),
        },
        {
          title: "先估两层总高度，再除以全田株数",
          why: "用层内平均值乘这一层所有植株的株数，估计整层总高度。两层的估计总量加起来再按 100 株平分。把分母分到各项，就能读出各层权重。",
          math: [
            tex`\bar h_{\rm st}=\frac{${n}\times74+${100 - n}\times${m}}{100}`,
            tex`=${show(w)}\times74+${show(1 - w)}\times${m}=${show(y)}`,
          ],
          result: `全田的平均高度估计为 ${show(y)} 厘米。权重来自全田各层株数所占的比例。`,
          figure: {
            kind: "parts",
            caption: "把平均高度拆成两份加权贡献，合起来就是全田估计。",
            rows: [{ label: "厘米", parts: [row("田边贡献", part1), row("田中贡献", part2, purple)] }],
          },
        },
        {
          title: "找出简单平均暗中用的权重",
          why: "六个数据直接求平均时，田边和田中各占二分之一。只有当两层株数一样或两层样本均值相同时，本例的两种算法才给出相同数值。",
          math: tex`\bar h_{\rm raw}=\frac{74+${m}}2=${ordinary}`,
          result: `直接平均为 ${ordinary} 厘米，按株数加权为 ${show(y)} 厘米。${y === ordinary ? "这次恰好相同。" : "相差 " + show(Math.abs(ordinary - y)) + " 厘米。"} 估计不确定性时也要按分层设计计算。`,
          figure: line(
            "两端是层内均值，整体估计应靠近占比更大的那一层。",
            70,
            94,
            [row("直接平均", ordinary, "orange"), row("全田估计", y, purple)],
            [row("田边", 74), row("田中", m, purple)],
          ),
        },
      ];
    },
    check: {
      question: "田边有 10% 的植株，抽到的田边观测占样本一半。求全田每株的平均高度，田边层均值该乘多少？",
      answers: ["10%", "50%", "90%"],
      correct: 0,
      feedback: [
        "每株都要在总体平均里占一份，田边占全田 10%，所以用 0.1。",
        "这是本次抽出的样本比例。田边在样本中所占份额比在全田大。",
        "90% 是剩余植株的权重，应给田中层。",
      ],
    },
  },

  "SUM-U03": {
    block: 1,
    title: "六个数字完全不变，能做的检验却变了",
    setup:
      "A 组和 B 组各有三个读数。先看眼前差多少，再补充单位之间的关系。检验方向要在看数据前选好，不能为了减小 P 值临时更改。",
    controls: [
      pick("取数方式", ["题目没说", "两组独立", "按列真实配对"]),
      pick("事先提出的问题", ["A 是否更小", "是否有差异"]),
    ],
    compare: { label: "按列真实配对，问有无差异", values: [2, 1] },
    frames: ([mode, two]) => {
      const x = [1.2, 1.3, 1.4],
        y = [1.3, 1.4, 1.5],
        res = compare(x, y, "合并方差"),
        paired = compare(x, y, "配对"),
        p = two ? res.p! : distribution("t", 4).cdf(res.t!);
      const pair = mode === 2,
        unknown = mode === 0,
        tag = ["无法确定", "两组独立", "三对差值"][mode],
        suffix = two ? "双侧" : "左尾";
      return [
        {
          title: "样本均值小，和每个数都小不同",
          why: "先只对眼前六个读数做描述。分别把每行加起来再除以三。即使 A 的均值更小，A 里最大的数也比 B 里最小的数大。",
          math: [tex`\bar x_A=3.9/3=1.3,\quad\bar x_B=4.2/3=1.4`, tex`\bar x_A-\bar x_B=1.3-1.4=-0.1`],
          result: "样本均值差为 −0.1。比较 A 的 1.4 和 B 的 1.3 就能看出两组有重叠。",
          figure: table(
            "先读每一行。光靠列的位置不能判定配对。",
            ["组别", "第 1 项", "第 2 项", "第 3 项", "平均"],
            [
              ["A", 1.2, 1.3, cell(1.4, purple), 1.3],
              ["B", cell(1.3), 1.4, 1.5, 1.4],
            ],
          ),
        },
        {
          title: "把总体问题翻译成符号",
          why: "设 Δ 表示 A 的总体均值减去 B 的总体均值。若事先只关心 A 更小，证据应到左尾找。若关心任一方向的差异，两个尾部都要算。",
          math: two ? tex`H_0:\Delta=0,\qquad H_1:\Delta\ne0` : tex`H_0:\Delta\ge0,\qquad H_1:\Delta<0`,
          result: `本题先约定 ${suffix}问题。−0.1 指向 A 较小，下一步还要确定它相对于抽样波动有多大。`,
          figure: line(
            "零表示均值相等。阴影标记 A 更小的方向，双侧问题还要看零右边。",
            -0.4,
            0.4,
            [row("样本差", -0.1, purple)],
            [row("相等", 0)],
            two ? undefined : [-0.4, 0],
          ),
        },
        {
          title: "找到真正独立的单位",
          why: unknown
            ? "题目只列了数字，可能来自六个独立对象，也可能每列是同一对象的前后读数。先找记录表的编号，不能自己把两组排序配对。"
            : pair
              ? "编号证实每列是一对，才用 A 减 B，把每对变成一个差。三对之间独立时，研究的就是这三个差值。"
              : "六个读数分属六个独立单位。若两总体正态、方差相等且未知，可用合并方差法。每组的离差都是 −0.1、0、0.1。",
          math: unknown
            ? undefined
            : pair
              ? tex`(d_1,d_2,d_3)=(-0.1,-0.1,-0.1)`
              : tex`s_p^2=\frac{2(0.01)+2(0.01)}{3+3-2}=0.01`,
          result: unknown
            ? "数据关系未说明，标准误没有唯一算法。现在补充取数方式，再看这一步。"
            : pair
              ? "只有 3 个独立差值。它们完全一样，样本方差为零。"
              : "合并方差估计为 0.01，共有 4 个自由度。这些假设需要另外核实。",
          figure: pair
            ? tiles("原始编号对应的三个差。", 3, ["−0.1", "−0.1", "−0.1"])
            : table(
                "方法由取数方式决定。",
                ["依据", "分析单位"],
                [
                  ["两组独立", "各组的观测"],
                  ["真实配对", "每对的差"],
                  ["当前", cell(tag, purple)],
                ],
              ),
        },
        {
          title: "先看分母能否计算，再报 P 值",
          why: unknown
            ? "同一组数据用不同方法会得到不同的标准误。如果缺少单位关系，只报告样本均值差并补问数据来源。"
            : pair
              ? "差值完全一样时，标准差和标准误都是零。非零均值差不能除以零。先查配对和舍入精度。若另问方向，且各对独立、零假设下正负等可能，可以另作符号检验。"
              : "在上述假设下，用合并标准差乘以两个样本量倒数之和的平方根，得到均值差的标准误。再用 t 分布计算相应尾部面积，在 5% 水平判断。",
          math: unknown
            ? undefined
            : pair
              ? [
                  tex`\widehat{\mathrm{SE}}=\frac{0}{\sqrt 3}=0`,
                  two ? tex`P_{\rm sign}=2(1/2)^3=0.25` : tex`P_{\rm sign}=(1/2)^3=0.125`,
                ]
              : [tex`t=\frac{-0.1}{\sqrt{0.01(1/3+1/3)}}\approx${fmt(res.t, 4)}`, tex`P\approx ${fmt(p, 5)}`],
          result: unknown
            ? "信息不足，暂不报告检验结果。分别试试独立和配对两种条件。"
            : pair
              ? `配对 t 检验无法给出有效 P 值。${suffix}符号检验的 P 为 ${two ? 0.25 : 0.125}，它检验方向，不能当成均值差的检验。`
              : `${suffix} P 约为 ${fmt(p, 5)}，大于 0.05。证据不足，不能由此证明两个总体均值相等。`,
          figure: table(
            "只有条件成立且标准误有效时，才给出常规 t 检验的结果。",
            ["取数方式", "标准误", "t 检验的 P"],
            [
              [
                tag,
                unknown ? "待查" : pair ? String(paired.se) : fmt(res.se, 5),
                cell(unknown ? "待查" : pair ? "无法计算" : fmt(p, 5), purple),
              ],
            ],
          ),
        },
      ];
    },
    check: {
      question: "三对真实配对的差都为 −0.1。为什么不能照常用配对 t 检验？",
      answers: ["任何 3 对数据都太少", "三对差值完全相同，标准误为 0", "样本均值只能取正值"],
      correct: 1,
      feedback: [
        "样本小会使前提难以核实。本例还有一个直接的计算障碍，检查差值的分散程度。",
        "差值标准差等于 0，配对 t 式的分母为 0。先核对精度和配对编号。",
        "均值差的正负表示方向，负数完全可以用于计算。",
      ],
    },
  },

  "SUM-U04": {
    block: 1,
    title: "读完一句“明显更好”，还要追问什么",
    setup: "比较两批小区的平均株高。读数相同，改变抽样和分派方式，再判断可以把差异归给谁、结论能推到哪里。",
    controls: [
      dial("观察到的平均差", 0, 8, 1, 4, "cm"),
      pick("分派处理", ["沿地段分派", "随机分派"]),
      pick("小区来源", ["只取近处", "全田随机"]),
    ],
    compare: { label: "全田随机抽取，再随机分派", values: [4, 1, 1] },
    frames: ([diff, assign, sample]) => {
      const one = [78, 80, 82],
        two = one.map((v) => v + diff),
        d = compare(two, one, "合并方差"),
        ci = interval("两均值差", d.d, 2, 3, 0.95);
      return [
        {
          title: "把“更好”换成有单位的差",
          why: "每个数是一个小区的平均株高，每组有三个小区。先说明测了什么，再按试验组减对照组计算。即使一个小区里量了很多株，也不能把每株都算成新的处理重复。",
          math: tex`\bar h_T-\bar h_C=${80 + diff}-80=${diff}\ \mathrm{cm}`,
          result: `这六个小区里，${diff ? "试验组平均高 " + diff + " 厘米" : "两组的平均高度相同"}。这句话只描述观察到的差。`,
          figure: table(
            "每组各有三个独立的小区作为试验单位，单位为厘米。",
            ["组别", "小区 1", "小区 2", "小区 3", "平均"],
            [
              ["对照", ...one, cell(80)],
              ["试验", ...two, cell(80 + diff, purple)],
            ],
          ),
        },
        {
          title: "拿到小区后，谁来决定施用哪种处理",
          why: assign
            ? "在选中的小区之间随机分派处理，使土壤等其他条件不系统地偏向某组。仍要核查执行情况、处理间干扰和偶然不平衡。"
            : "若东段都用新措施，西段都作对照，地段与处理就绑在一起。即使差值很大，也可能有土壤或光照的作用。",
          result: assign
            ? "这种设计在其他条件满足时支持评价处理效应，但一次观察仍有随机误差。"
            : "无法把处理作用与原有地段差异分开。换成随机分派，观察读数不变时结论有何变化。",
          figure: tiles(
            assign ? "示意一次随机分派，每格代表一块小区。" : "示意东西两段各用一种处理，每行代表一段。",
            3,
            (assign ? [1, 0, 1, 0, 1, 0] : [1, 1, 1, 0, 0, 0]).map((t) =>
              cell(t ? "试验" : "对照", t ? purple : green),
            ),
          ),
        },
        {
          title: "观察到的差值有多精确",
          why: "仅演示在小区独立、两组来自等方差正态总体时的均值差区间。每组样本标准差均为 2 厘米，均值差的标准误约为 1.63 厘米。区间反映抽样波动，不能消除混杂。",
          math: [
            tex`\widehat{\mathrm{SE}}=\sqrt{4/3+4/3}\approx ${show(d.se)}`,
            tex`${diff}\pm ${show(ci.critical!)}\times ${show(d.se)}\approx[${fmt(ci.low, 2)},${fmt(ci.high, 2)}]`,
          ],
          result: `95% 区间${ci.low <= 0 ? "包括 0，难以排除没有平均差异的情形。" : "不含 0，仍要结合实际关心的差异大小来判断意义。"}${assign ? "" : " 即使区间不含 0，也不能消除地段和处理的混杂。"}`,
          figure: line(
            "点是组间均值差，阴影为模型下的 95% 区间，竖线是零差异。",
            -6,
            14,
            [row("差值", diff, purple)],
            [row("无差异", 0)],
            [ci.low, ci.high],
          ),
        },
        {
          title: "明确证据适用的范围",
          why: "分派处理关系到能否把差异归给措施，选择小区关系到能否推广。两件事要分别说明。即使设计完善，也不能从株高自动推出产量变高。",
          result: `可报告平均差 ${diff} 厘米，并给出方法和不确定性。${assign ? "随机分派支持评估处理效应。" : "地段混杂，暂不能归因于处理。"}${sample ? "在抽样覆盖且模型合适时，可讨论目标田块。" : "只取近处，不能直接推到全田。"}`,
          figure: table(
            "每项判断都要找到相应的设计依据。",
            ["问题", "本次做法", "提示"],
            [
              [
                "怎样分派",
                assign ? "随机" : "按地段",
                cell(assign ? "可评估作用" : "有混杂", assign ? green : "orange"),
              ],
              [
                "从哪儿抽",
                sample ? "全田随机" : "只取近处",
                cell(sample ? "覆盖全田" : "范围有限", sample ? green : "orange"),
              ],
            ],
          ),
        },
      ];
    },
    check: {
      question: "只抽了近处 6 个小区，再随机分派处理。哪句话最合适？",
      answers: [
        "随机分派就一定能代表全田",
        "扩大每个小区内的测量株数就能代表全田",
        "分派有助于比较处理，全田代表性仍有限",
      ],
      correct: 2,
      feedback: [
        "随机分派发生在已选的小区内，无法给远处小区补上入样机会。",
        "增加同一地点的测量能改善局部精度，无法补齐没有覆盖的区域。",
        "随机分派和随机抽样回答两个问题。这里有前者，缺少覆盖全田的后者。",
      ],
    },
  },
};
export default guides;
