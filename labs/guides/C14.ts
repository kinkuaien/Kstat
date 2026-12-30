import type { Guides, Tone } from "./types.ts";
import { bars, cell, dial, line, pick, row, table, tex, tiles } from "./types.ts";
import { fmt, mean, pct, seq, sigma, sum } from "../stats.ts";
import { randomStream } from "../simulation.ts";
import {
  aliases,
  checkArrangement,
  checkOrthogonal,
  complete,
  countLevels,
  factors,
  headings,
  incomplete,
  l8,
  l9,
  latin,
  shuffled,
  splitA,
  splitB,
  swapCells,
  transpose,
} from "../design.ts";

const palette: Tone[] = ["green", "purple", "blue", "orange", "red", "gray"];
const tint = (i: number) => palette[i - 1];
const levels = (n: number) => seq(n).map((i) => i + 1);
const count = (values: number[], key: number) => values.filter((x) => x === key).length;
const signed = (x: number, digits = 2) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${fmt(Math.abs(x), digits)}`;
// Recreate each draw from the controls. Re-rendering a step must never redraw the field.
const draw = (round: number) => randomStream(86371 * round + 39019);

export default {
  "C14-U01": {
    block: 0,
    title: "走进同一片园，能回答什么",
    setup:
      "用十二块试验田的一季记录练习，指标是每块地的平均株高。切换取数方式和覆盖范围，看看什么时候能描述全园，什么时候能研究灌溉的作用。",
    controls: [
      pick("取数方式", ["查本季档案", "到田里量", "先随机派灌溉"]),
      pick("覆盖范围", ["抽六块", "全十二块"]),
      dial("抽签轮次", 1, 8, 1, 1),
    ],
    compare: { label: "六块地预先分派灌溉", values: [2, 0, 1] },
    frames: ([method, all, round]) => {
      const n = all ? 12 : 6,
        trial = method === 2;
      const ids = shuffled(seq(12), draw(round)).slice(0, n);
      const heights = [84, 82, 83, 86, 81, 80, 72, 76, 71, 75, 73, 74];
      const data = ids.map((i, k) => {
        const irrigated = trial ? k < n / 2 : i < 6;
        return { id: i + 1, wet: irrigated, y: trial ? heights[i] + (irrigated ? 3 : 0) : heights[i] };
      });
      const avg = mean(data.map((v) => v.y));
      const wet = data.filter((v) => v.wet),
        dry = data.filter((v) => !v.wet);
      const source = trial ? "随机分派试验" : method ? "现场调查" : "档案调查";
      return [
        {
          title: "先圈定要研究的田",
          why: "目标园里有十二块地，每块只占一个位置。先把田号打乱，再按计划取相应数量。覆盖范围按不同田号计算，同一田多测几株也只占一个位置。",
          math: tex`N=12,\quad n=${n},\qquad \frac nN=${n / 12}`,
          result: `这次涉及 ${n} 块，占全园 ${pct(n / 12)}。${trial ? "这些田随后还要接受研究者分派的灌溉。" : all ? "每块地都在调查中，属于普查。" : "另外六块没量到，属于抽样调查。"}`,
          figure: tiles(
            "按实际田号排四列，绿色表示本轮纳入。田号和抽签次序分开记录。",
            4,
            seq(12).map((i) => cell(`田${i + 1}`, ids.includes(i) ? "green" : "gray")),
          ),
        },
        {
          title: "看谁决定灌溉",
          why: trial
            ? "抽出的田按签序平分，前半分到补灌、后半分到常规，每块田独立接受一种处理。这里另用一组模拟结果表示分派后的株高。"
            : method
              ? "调查员到田里按统一口径重新测量，保留各田原有的管理方式。得到新读数仍属于观察。"
              : "按田号核对同一季、同一生长期和同一单位，排除重复登记。档案上的灌溉方式早已确定。",
          math: tex`n_1+n_2=${wet.length}+${dry.length}=${n}`,
          result: `签序第 1 位是 ${data[0].id} 号田，${trial ? "分到" : "原来采用"}${data[0].wet ? "补灌" : "常规"}。补灌 ${wet.length} 块，常规 ${dry.length} 块，属于${source}。`,
          figure: table(
            "按抽签次序读表，关联田号、管理方式和田均株高。",
            ["签序", "田号", trial ? "所派处理" : "原有方式", "厘米"],
            data.map((v, i) => [i + 1, v.id, cell(v.wet ? "补灌" : "常规", v.wet ? "blue" : "orange"), v.y]),
          ),
        },
        trial
          ? {
              title: "比较两种处理的田均值",
              why: "试验改变了田里接受的安排。先各按田求均值，再做补灌减常规。在其他管理可比、田间互不影响时，预先随机分派能为估计处理作用提供依据。",
              math: tex`\widehat\Delta=\bar y_1-\bar y_2`,
              result: `这批田的补灌减常规约为 ${signed(mean(wet.map((v) => v.y)) - mean(dry.map((v) => v.y)))} 厘米。单次差还受田间波动影响，不能直接当作真实作用。`,
              figure: bars(
                "每个处理内一块田一份权重。柱长表示处理组的平均株高（厘米）。",
                [wet, dry].map((g, i) =>
                  row(
                    i ? "常规" : "补灌",
                    mean(g.map((v) => v.y)),
                    i ? "orange" : "blue",
                    fmt(mean(g.map((v) => v.y)), 2),
                  ),
                ),
              ),
            }
          : {
              title: "算清描述的范围",
              why: "目标是十二块田各占一份的平均株高，先把纳入的田均值相加再除以田数。图中额外展示全园底数，便于核对一次抽样可能偏多少。",
              math: tex`\bar y=\frac{\sum y_i}{n}=\frac{${sum(data.map((v) => v.y))}}{${n}}`,
              result: `本次均值约 ${fmt(avg, 2)} 厘米，${all ? "覆盖全部地块，仍可能有测量误差。" : `与全园均值相差约 ${fmt(Math.abs(avg - mean(heights)), 2)} 厘米。`}原来的灌溉由田主选择，仅凭记录不能断定因果。`,
              figure: line(
                "横轴为田均株高（厘米）。圆点是纳入的各田，两条参考线可重合。",
                68,
                89,
                data.map((v) => row(`田${v.id}`, v.y, v.wet ? "blue" : "orange")),
                [row("本次均值", avg), row("全园均值", mean(heights), "gray")],
              ),
            },
      ];
    },
    check: {
      question: "园丁调出园内每棵树本季的浇水记录和收果量，园丁从未分派浇水量。这次整理能直接回答什么？",
      answers: ["本季每棵树平均收果多少", "多浇一升水必增产多少", "明年全市果树的平均收成"],
      correct: 0,
      feedback: [
        "本园、本季、逐树记录都吻合，核实完整后可以直接求这个总体的均值。",
        "已有浇水量可能与树势有关，原记录无法排除这类影响。",
        "其他园和明年都未被本次资料覆盖，推断范围过大。",
      ],
    },
  },
  "C14-U02": {
    block: 2,
    title: "同样抽四株，脚印落在哪里",
    setup:
      "一块麦田排成四行四列，最左列临路，可能长得较矮。改取样办法、抽签结果和路边差距，比一比哪种办法容易把整条边都抽中。",
    controls: [
      pick("抽样办法", ["简单随机", "分层随机", "整群", "顺序等距", "典型"], 3),
      dial("签号或等距起点", 1, 4, 1, 1),
      dial("路边少长", 0, 16, 1, 10, "厘米"),
    ],
    compare: { label: "等距起点移到第二列", values: [3, 2, 10] },
    frames: ([mode, start, loss]) => {
      const r = draw(start),
        ids = seq(16),
        rowIds = seq(4);
      const heights = ids.map(
        (i) => 80 + 3 * Math.floor(i / 4) + [0, 1, -1, 0][i % 4] - (i % 4 === 0 ? loss : 0),
      );
      const ways = [
        shuffled(ids, r).slice(0, 4),
        rowIds.map((i) => 4 * i + shuffled(rowIds, r)[0]),
        rowIds.map((j) => 4 * (start - 1) + j),
        rowIds.map((i) => start - 1 + 4 * i),
        [5, 6, 9, 10],
      ];
      const sample = ways[mode],
        avg = (s: number[]) => mean(s.map((i) => heights[i]));
      const pop = mean(heights),
        edges = sample.filter((i) => i % 4 === 0).length;
      const methods = ["简单随机", "分层随机", "整群", "等距", "典型"];
      const description = [
        "从全部十六个编号中不放回地随机抽四个，每种四株组合机会相同。相邻的两个号可以同时被抽中。",
        "四横行是四个等大的层。每行单独抽一株，行行都有代表。每层占全田四分之一，合并时给各层相同权重。",
        "把每一横行当一群，先等机会抽一行，再量这行全部四株。一次只抽到一个群，四株共享行内环境。",
        "按行编号，先在 1 到 4 之间等机会选起点，再每隔四号取一株。第一个号码一旦给定，后面三株就跟着确定。",
        "凭经验指定中间四株作典型，签号不参与选取。这个局部可以细看，不能把全田其他位置当成也有机会入样。",
      ];
      const formulas = [
        tex`\pi_i=\frac{4}{16}=\frac14`,
        tex`\bar x_{\rm st}=\sum_{h=1}^4\frac{4}{16}\bar x_h`,
        tex`\pi_{\rm row}=\frac14,\quad n_{\rm row}=1`,
        tex`i_j=${start}+(j-1)\times4`,
        tex`n_{\rm center}=4,\quad n_{\rm edge}=0`,
      ];
      return [
        {
          title: "把名册铺成位置图",
          why: "从左到右、逐行编号。完整名册包含每一株，即使路边难量也不能漏掉。观察左列与内侧差多少，再决定选点规则。",
          math: tex`N=4\times4=16,\qquad n=4`,
          result: `最左列四株平均 ${fmt(avg([0, 4, 8, 12]))} 厘米，其余十二株平均 ${fmt(avg(ids.filter((i) => i % 4 !== 0)))} 厘米。每隔四个编号又回到同一列。`,
          figure: tiles(
            "格内是实际株高（厘米），橙色一列临路。左上为 1 号，右下为 16 号。",
            4,
            heights.map((v, i) => cell(v, i % 4 === 0 ? "orange" : "gray")),
          ),
        },
        {
          title: "照着规则走四个点",
          why: description[mode],
          math: formulas[mode],
          result: `${methods[mode]}选出 ${sample.map((i) => i + 1).join("、")} 号，覆盖 ${new Set(sample.map((i) => Math.floor(i / 4))).size} 行，临路 ${edges} 株。${mode === 3 ? "同列的四株会一起入样。" : ""}`,
          figure: tiles(
            "格内改写田间编号。绿色为选中的内侧植株，橙色为选中的临路植株，灰色未选。",
            4,
            ids.map((i) => cell(i + 1, sample.includes(i) ? (i % 4 === 0 ? "orange" : "green") : "gray")),
          ),
        },
        {
          title: "从田号取回株高",
          why: "按入样编号找回原来四个读数。等大分层每层抽一株时，四株均值恰好等于分层加权均值。典型抽样的均值只描述选中的位置。",
          math: tex`\bar x=\frac{${sample.map((i) => heights[i]).join("+")}}{4}=${avg(sample)}`,
          result: `这四株平均 ${avg(sample)} 厘米。拿已知的全田均值 ${pop} 厘米核对，本次差为 ${signed(avg(sample) - pop)} 厘米。`,
          figure: table(
            "逐条复查位置。整群是整行入样，分层是每行都有一株。",
            ["编号", "行", "列", "厘米"],
            sample.map((i) => [i + 1, Math.floor(i / 4) + 1, (i % 4) + 1, heights[i]]),
          ),
        },
        {
          title: "看一次抽样能偏多远",
          why: "给五种办法同一片地，分别用四株均值减去全田均值。零点右边偏高，左边偏低。一次恰好接近零，不能说明这个办法总能代表全田。",
          math: tex`e=\bar x-\bar X=${avg(sample) - pop}`,
          result: `起点为 ${start} 的等距样本${start === 1 ? "全在路边" : "完全避开路边"}，本轮差为 ${signed(avg(ways[3]) - pop)} 厘米。随机起点给各株机会，却不能让四个落点互相独立。`,
          figure: bars(
            "每根柱是一次取样与已知全田均值的差（厘米），橙色为当前办法。",
            ways.map((s, i) => row(methods[i], avg(s) - pop, i === mode ? "orange" : "blue")),
          ),
        },
      ];
    },
    check: {
      question: "苗床每行有 6 盆，按行编号，每隔 6 号抽一盆，起点在第一行随机选。一次抽到的盆会怎样分布？",
      answers: ["全在同一行", "每次都均匀覆盖六列", "全在同一列"],
      correct: 2,
      feedback: [
        "每加 6 就进入下一行，横向位置不变。",
        "各列都有成为起点的机会，但同一次抽样的落点由起点一起决定。",
        "间隔与行长相同，若某列光照特殊，一次样本就可能明显偏高或偏低。",
      ],
    },
  },
  "C14-U03": {
    block: 1,
    title: "整区挂牌，区内量几株",
    setup:
      "甲、乙两品种各配几种管理方式，抽签把每个组合发到不同小区，成熟时量株高。改变管理档数、小区重复数或区内株数，追踪一条记录到底属于哪次分派。",
    controls: [
      dial("管理档数", 2, 3, 1, 2, "档"),
      dial("每组合小区", 2, 4, 1, 2, "区"),
      dial("每小区量", 1, 5, 1, 3, "株"),
    ],
    compare: { label: "每区多量两株", values: [2, 2, 5] },
    frames: ([b, r, m]) => {
      const k = 2 * b,
        N = r * k;
      const labels = ["甲", "乙"].flatMap((g) => levels(b).map((v) => g + v));
      const lots = shuffled(
        levels(k).flatMap((v) => Array<number>(r).fill(v)),
        draw(31),
      );
      const sites = lots.map((v, i) => {
        const level = (v - 1) % b,
          baseline = v <= b ? 73 + level * 3 : 76 + level;
        const values = seq(m).map((j) => baseline + (((i * 5 + 1) % 7) - 3) + [0, 2, -1, 1, -2][j]);
        return { id: i + 1, group: v, values, avg: mean(values) };
      });
      const target = sites.filter((s) => s.group === 1);
      const means = levels(k).map((v) => mean(sites.filter((s) => s.group === v).map((s) => s.avg)));
      const delta = means[0] - means[b];
      return [
        {
          title: "列出所有要发的标签",
          why: "品种和管理是两个因素。品种有两种选择，每种都配齐所有管理档，才叫全部搭配。每张不同的标签代表一种处理，复制标签只是增加重复。",
          math: tex`k=2\times ${b}=${k}`,
          result: `共 ${k} 种处理。甲1 表示甲品种配管理第 1 档，甲和乙都能在同一档内比较。`,
          figure: tiles(
            "两行对应品种，列从左到右代表管理档。每格是一种组合。",
            b,
            labels.map((s, i) => cell(s, tint(i + 1))),
          ),
        },
        {
          title: "把标签发给小区",
          why: "每个组合复制同样多份，混匀后每个小区拿一张。处理只在整区之间改变，能独立接受标签的最小单位就是小区。",
          math: tex`N_{\rm plot}=kr=${k}\times ${r}=${N}`,
          result: `全场 ${N} 个小区。找甲1 的标签，落在 ${target.map((s) => s.id).join("、")} 号小区，共 ${r} 个独立重复。`,
          figure: tiles(
            "格内左边是实际小区号，右边是抽到的处理。按编号找同一个小区。",
            r,
            sites.map((s) => cell(`${s.id} · ${labels[s.group - 1]}`, tint(s.group))),
          ),
        },
        {
          title: "把株高交还给所属小区",
          why: "同一小区的单株共享一次处理和同一片土壤。先把该区的读数平均，作为一个小区的结果。区内多量几株能改进这个平均数，却没有多发一张处理标签。",
          math: [
            tex`N_{\rm plant}=${N}\times ${m}=${N * m}`,
            tex`\bar y_{${target[0].id}}=\frac{${sum(target[0].values)}}{${m}}`,
          ],
          result: `全场记 ${N * m} 条株高。仅甲1 就有 ${r * m} 条，归成 ${r} 个小区均值。${target[0].id} 号区平均约 ${fmt(target[0].avg, 2)} 厘米。`,
          figure: table(
            "只展开甲1。中间一列保留各单株读数，最后一列每区只交一个数。",
            ["区号", "各株厘米", "区均厘米"],
            target.map((s) => [s.id, s.values.join("、"), cell(fmt(s.avg, 2))]),
          ),
        },
        {
          title: "比较相同管理下的两个品种",
          why: "先以小区为单位求各组合的平均株高，再在同一档做甲减乙。两条线的间距若随档位变化，提示可以进一步研究管理是否改变品种差距。",
          math: [
            tex`\bar y_g=\frac{1}{${r}}\sum_i\bar y_{gi}`,
            tex`\widehat{\Delta}_1=\bar y_{A1}-\bar y_{B1}`,
          ],
          result: `管理第 1 档下，甲约 ${fmt(means[0], 2)} 厘米，乙约 ${fmt(means[b], 2)} 厘米，甲减乙约 ${signed(delta)} 厘米。图中每点汇总 ${r} 个小区，折线只帮助对照。`,
          figure: {
            kind: "plot",
            caption: "同一横坐标上下比较品种。纵轴为小区均值再平均后的株高。",
            x: "管理档",
            y: "株高（厘米）",
            xlim: [0.8, b + 0.2],
            ylim: [68, 85],
            series: ["甲", "乙"].map((g, i) => ({
              label: `品种${g}`,
              tone: palette[i],
              mode: "both" as const,
              points: levels(b).map((j): [number, number] => [j, means[i * b + j - 1]]),
            })),
          },
        },
      ];
    },
    check: {
      question:
        "把遮阳网整棚随机分配给 8 座大棚，每棚测 10 株，每株又量两次。比较遮阳网的效果时，有多少个试验单位？",
      answers: ["80 株", "8 座棚", "160 次读数"],
      correct: 1,
      feedback: [
        "同棚十株共用一张网，无法给它们分别抽签换网。",
        "棚是能够单独改变遮阳安排的最小单位，分配共落在八座棚上。",
        "重复读数可帮助检查测量波动，没有增加独立分派的次数。",
      ],
    },
  },
  "C14-U04": {
    block: 3,
    title: "地力、读尺和重复各影响多少",
    setup:
      "在一块北边肥、南边瘦的地里比较甲乙，练习数据设定甲的真实作用比乙多 3 厘米。换分派方法、读尺规则和独立地块数，拆开看到的差距。",
    controls: [
      pick("怎样分派", ["甲占北带", "全场抽签", "带内各抽签"], 1),
      pick("读尺规则", ["统一校准", "甲多报 2 厘米", "两组都多报 2 厘米"]),
      pick("每处理独立地块", ["2 块", "4 块", "8 块"], 1),
    ],
    compare: { label: "各带分别随机分派", values: [2, 0, 1] },
    frames: ([plan, meter, repeat]) => {
      const n = [2, 4, 8][repeat],
        rng = draw(43);
      const even = seq(n).map((i) => (i < n / 2 ? 1 : 2));
      const tickets = seq(2 * n).map((i) => (i < n ? 1 : 2));
      const groups =
        plan === 0
          ? tickets
          : plan === 1
            ? shuffled(tickets, rng)
            : [...shuffled(even, rng), ...shuffled(even, rng)];
      const soil = seq(2 * n).map((i) => (i < n ? 4 : -4));
      const data = groups.map((g, i) => {
        const bias = meter === 2 || (meter === 1 && g === 1) ? 2 : 0;
        const noise = [-1, 1, 2, -2, 1, 0, -1, 0][i % n] * (i < n ? 1 : -1);
        return { g, soil: soil[i], noise, bias, y: 80 + (g === 1 ? 3 : 0) + soil[i] + noise + bias };
      });
      const [a, b] = [1, 2].map((g) => data.filter((s) => s.g === g));
      const diff = (key: "soil" | "noise" | "bias" | "y") =>
        mean(a.map((x) => x[key])) - mean(b.map((x) => x[key]));
      const north = count(groups.slice(0, n), 1);
      const se = 4 / Math.sqrt(n);
      return [
        {
          title: "先看地块，再发处理签",
          why: "先让苗的起始大小接近。场地还有南北差异，北带使株高多 4 厘米，南带少 4 厘米。地块接受处理，横向同带的地块背景更相似。",
          math: tex`N=2n=2\times${n}=${2 * n}`,
          result: `北带与南带各 ${n} 块，共有 ${2 * n} 个可独立接受处理的位置。两带背景相差 8 厘米，比设定的处理差还大。`,
          figure: tiles(
            "按从北到南排列，先列完北带再列南带。格内是地力带来的高度变化（厘米）。",
            Math.min(n, 4),
            soil.map((v) => cell(v > 0 ? "北 +4" : "南 −4", v > 0 ? "green" : "purple")),
          ),
        },
        {
          title: "查甲乙在两带各有几块",
          why: [
            "把北带全给甲，南带全给乙，地力和处理同步变化。即便各有许多块，也无法靠这次布置把两个来源分开。",
            "把两种签混在一起随机抽可减少主观选择。全场各一半，并不保证每条带里也恰好各一半。",
            "两带各自备齐等量甲乙签，在每条带里独立随机分给地块。先按地力分组、再在组内比较，就是局部控制。",
          ][plan],
          math: tex`n_{A,N}=${north},\quad n_{B,N}=${n - north}`,
          result: `甲在北带 ${north} 块、南带 ${n - north} 块，乙在北带 ${n - north} 块、南带 ${north} 块。仅地力对甲减乙的贡献为 ${signed(diff("soil"))} 厘米。`,
          figure: tiles(
            "地块位置不变。先读带名，再数各带的甲签和乙签。",
            Math.min(n, 4),
            groups.map((g, i) =>
              cell(`${i < n ? "北" : "南"} · ${g === 1 ? "甲" : "乙"}`, g === 1 ? "blue" : "orange"),
            ),
          ),
        },
        {
          title: "查尺子有没有固定偏移",
          why: "对同一根 80 厘米的标准杆读数，就能单独查出尺子的偏差。两组一同偏高会抬高各自均值，只有一边偏高还会改变甲乙差。",
          math: tex`b_A-b_B=${a[0].bias}-${b[0].bias}=${diff("bias")}`,
          result: `甲尺偏差为 ${signed(a[0].bias)} 厘米，乙尺为 ${signed(b[0].bias)} 厘米。${meter ? "再读十遍也不会自动消除固定偏差，先校准再量。" : "校准后两组都从同一起点读尺，仍须统一测量时点。"}`,
          figure: table(
            "同一标准杆用于检查操作。末列是仪器读数减去标准值。",
            ["尺子", "标准值", "读数", "偏差"],
            [a, b].map((g, i) => [
              i ? "乙尺" : "甲尺",
              80,
              80 + g[0].bias,
              cell(signed(g[0].bias), g[0].bias ? "orange" : "green"),
            ]),
          ),
        },
        {
          title: "拆开这一回看到的差",
          why: "为了看清来源，练习中把小区读数写成基础高度、处理、地力、读尺偏移和偶然起伏之和。甲乙均值相减，共同的基础高度抵消，各项差保留下来。",
          math: [tex`\bar y_A-\bar y_B=\Delta+d_s+d_b+d_e`, tex`\widehat\Delta=${diff("y")}`],
          result: `处理差 3 厘米，地力差 ${signed(diff("soil"))}，读尺差 ${signed(diff("bias"))}，偶然差 ${signed(diff("noise"))}。合起来甲减乙为 ${signed(diff("y"))} 厘米。真实研究通常看不到每个分量。`,
          figure: bars("前四根是有方向的分量，最后一根是合计，单位均为厘米。", [
            row("处理", 3),
            row("地力", diff("soil"), "purple"),
            row("尺子", diff("bias"), "orange"),
            row("偶然", diff("noise"), "gray"),
            row("合计", diff("y"), "blue"),
          ]),
        },
        {
          title: "哪些误差能靠多分几块来减小",
          why: "另看一个精度假设。扣除可控背景后，若每块的独立随机误差标准差为 4 厘米，均值的方差除以重复数，标准误就除以重复数的平方根。",
          math: tex`\operatorname{SE}(\bar Y)=\frac{4}{\sqrt{${n}}}`,
          result: `每种处理独立分给 ${n} 块时，单组均值标准误约 ${fmt(se, 3)} 厘米。由两块增至八块才能减半，多读同一块地不会多出独立地块。`,
          figure: bars(
            "同一假设下比较单组均值标准误（厘米）。这张图不包含地力混杂或固定读尺偏移。",
            [2, 4, 8].map((v) =>
              row(`${v} 块`, 4 / Math.sqrt(v), v === n ? "orange" : "blue", fmt(4 / Math.sqrt(v), 3)),
            ),
          ),
        },
      ];
    },
    check: {
      question:
        "两种处理在每个地带都已随机分派。事后发现甲组的秤总多报 5 克，乙组准确。哪项能直接解决这个问题？",
      answers: ["只扩大甲组样本", "只把原样再称三次", "核实校准并按统一标准重测"],
      correct: 2,
      feedback: [
        "样本增加有助于稳定均值，甲组的固定偏移仍在。",
        "同一把未校准的秤会把偏移重复带入每个读数。",
        "先用标准物确认偏移并校准，再统一重测，才能针对操作偏差。",
      ],
    },
  },
  "C14-U05": {
    block: 2,
    title: "两列一样长，能逐行相减吗",
    setup:
      "比较几种不损伤果实的称重方法，假定同一批次内的果实重量相近。改变分派规则、签序和批次差距，看一张方法签分到谁、哪两条读数有资格相减。",
    controls: [
      pick("分派规则", ["三法完全随机", "两法成组", "同批两果配对", "同果测两次"], 1),
      dial("签序", 1, 8, 1, 3),
      dial("相邻批次差", 0, 12, 2, 8, "克"),
    ],
    compare: { label: "同批两果各用一法", values: [2, 3, 8] },
    frames: ([mode, round, step]) => {
      const paired = mode >= 2,
        self = mode === 3,
        rng = draw(round),
        methods = mode === 0 ? 3 : 2;
      const labels = ["甲", "乙", "丙"];
      const lots = paired
        ? seq(4).flatMap(() => shuffled([1, 2], rng))
        : shuffled(mode === 0 ? [1, 1, 1, 2, 2, 2, 3, 3] : [1, 1, 1, 1, 2, 2, 2, 2], rng);
      const records = lots.map((g, i) => {
        const batch = Math.floor(i / 2),
          fruit = self ? batch + 1 : i + 1;
        const base = 90 + batch * step + (self ? 0 : i % 2);
        return { g, batch: batch + 1, fruit, y: base + [2, 0, -1][g - 1] + [0, 1, 0, -1, 1, -1, 1, 0][i] };
      });
      const groups = levels(methods).map((g) => records.filter((v) => v.g === g));
      const [a, b] = groups,
        means = groups.map((g) => mean(g.map((v) => v.y)));
      const diffs = paired ? a.map((v, i) => v.y - b[i].y) : [];
      const gap = means[0] - means[1];
      const se = paired
        ? sigma(diffs) / 2
        : Math.sqrt(sigma(a.map((v) => v.y)) ** 2 / a.length + sigma(b.map((v) => v.y)) ** 2 / b.length);
      return [
        {
          title: "先确定在哪个范围抽签",
          why: self
            ? "每批取一颗果，每颗都用甲乙两法。只在同一颗果的两个测量次序间随机决定谁先谁后，还要留意先测是否影响后测。"
            : paired
              ? "每批先选两颗相近的果，批号就是事先约定的对号。只在这一对内随机决定哪颗用甲、哪颗用乙。"
              : "先定每种方法要用几颗果，再把全部八张签一起洗匀。每颗果各抽一张，抽签不受批号限制，批号也不自动成为配对编号。",
          math: paired ? tex`m=4,\quad N_{\rm read}=2m=8` : tex`N=${groups.map((g) => g.length).join("+")}=8`,
          result: self
            ? "四颗果各测两次，共八条读数。可随机改变的是每颗果的方法次序，独立比较来自四颗果。"
            : paired
              ? "八颗果各接受一种方法，分成四对，每对甲乙各一颗。"
              : `八颗果各接受一种方法，分成 ${methods} 组。${methods === 2 ? "这就是课文所说的成组设计。" : "完全随机允许各组重复数不一样。"}`,
          figure: tiles(
            self
              ? "每行同一果号，左边先测，右边后测。"
              : paired
                ? "每行同一批次的两颗果。先配成一对，才在行内派签。"
                : "按果号画全部八颗果。颜色为方法签，画在相邻位置没有配对含义。",
            paired ? 2 : 4,
            records.map((v) => cell(`果${v.fruit} · ${labels[v.g - 1]}`, tint(v.g))),
          ),
        },
        {
          title: "给每条读数留下来路",
          why: "先保留果号、批号和实际方法，再核对每种方法的读数数目。同一果号出现两次意味着两条记录有共同来源，不能多算一颗果。",
          math: tex`n_A=${a.length},\quad n_B=${b.length}${methods === 3 ? tex`,\quad n_C=2` : ""}`,
          result: `第 1 批用到${records
            .slice(0, 2)
            .map((v) => labels[v.g - 1])
            .join(
              "、",
            )}，读数为 ${records[0].y} 和 ${records[1].y} 克。共 ${new Set(records.map((v) => v.fruit)).size} 个果号，${paired ? "每批可给出一对。" : "按全场的组别收集读数。"}`,
          figure: table(
            "行次保留原记录顺序，末列是模拟的称重结果。",
            ["批号", "果号", "方法", "克"],
            records.map((v) => [v.batch, v.fruit, cell(labels[v.g - 1], tint(v.g)), v.y]),
          ),
        },
        paired
          ? {
              title: "在同一对内减去背景",
              why: `用${self ? "同一果号" : "事先确定的批号"}把两条记录对齐。无论甲签原先落在左边还是右边，都按甲减乙。这样该对共有的批次重量在差值里抵消。`,
              math: [tex`d_i=x_{i,A}-x_{i,B}`, tex`\bar d=\frac{${sum(diffs)}}4=${mean(diffs)}`],
              result: `第 1 对用 ${a[0].y} 减 ${b[0].y}，得 ${signed(diffs[0])} 克。四个对内差平均为 ${signed(mean(diffs))} 克。`,
              figure: table(
                "按对号找回两法，最后一列才是用来做配对分析的四个观测。",
                ["对号", "甲（克）", "乙（克）", "差（克）"],
                diffs.map((v, i) => [i + 1, a[i].y, b[i].y, cell(signed(v), v < 0 ? "purple" : "green")]),
              ),
            }
          : {
              title: "按方法分别算均值",
              why: "所有果实在一个范围内抽签，没有预先规定甲组哪一颗要和乙组哪一颗比较。各组只用自己的记录求均值。这里先示范甲、乙这一项指定比较。",
              math: [tex`\bar x_g=\frac{\sum_i x_{gi}}{n_g}`, tex`\widehat\Delta=\bar x_A-\bar x_B`],
              result: `甲约 ${fmt(means[0], 2)} 克，乙约 ${fmt(means[1], 2)} 克，甲减乙约 ${signed(gap)} 克。把两列按大小排齐不会产生配对。`,
              figure: bars(
                "方法各占一行，柱长表示该方法的平均读数（克）。",
                means.map((x, i) => row(labels[i], x, tint(i + 1), fmt(x, 2))),
              ),
            },
        {
          title: "按真实的比较单位估计起伏",
          why: paired
            ? "四对彼此独立时，先算这四个差的样本标准差，再除以对数的平方根。相减消掉了共同背景，不能把八个读数都当独立的差。"
            : "在各果读数可看作独立的简化模型下，两组均值差的方差由各自均值的方差相加。批次差距会进入组内波动，批内若相关还须另作处理。",
          math: paired
            ? tex`\widehat{\rm SE}(\bar d)=s_d/\sqrt 4`
            : tex`\widehat{\rm SE}(\widehat\Delta)=\sqrt{s_A^2/n_A+s_B^2/n_B}`,
          result: `甲减乙约 ${signed(gap)} 克，按${paired ? "四个配对差" : "两个独立组的假设"}估得标准误约 ${fmt(se, 3)} 克。${paired ? "同一批次的共同增重在对内相减时消失。" : "等长的两组也不能随意使用配对标准误。"}`,
          figure: paired
            ? line(
                "每个点是一对的差（克）。相同差值也分别保留，参考线为平均差。",
                -4,
                8,
                diffs.map((d, i) => row(`对${i + 1}`, d)),
                [row("平均差", mean(diffs), "orange")],
              )
            : line(
                "横轴为克，点表示本次比较用到的果实。按颜色对照两组各自的分散程度。",
                85,
                133,
                [...a, ...b].map((v) => row(`果${v.fruit}`, v.y, tint(v.g))),
                [row("甲均值", means[0]), row("乙均值", means[1], "purple")],
              ),
        },
      ];
    },
    check: {
      question:
        "先把同枝的两片叶组成一对，再在枝内抽签决定哪片用甲、哪片用乙。记录表打乱后，凭哪一项恢复比较关系？",
      answers: ["抽签前的枝号", "测量结果的名次", "两种处理各自的行号"],
      correct: 0,
      feedback: [
        "同枝条件提供事先约定的配对依据，按枝号可以恢复每一对。",
        "名次受处理和随机波动影响，按结果重配会改变差值分布。",
        "行号会随排序变化，不能保证两行原本在同一枝上。",
      ],
    },
  },
  "C14-U06": {
    block: 1,
    title: "沿地力梯度划组，再验每行",
    setup:
      "把图 14.3 的六种处理排进十八块地，另给场地加上一个由北到南的模拟地力梯度。换划组方向、重排处理或故意跨组换错两张签，检查每组还能否公平比较。",
    controls: [
      pick("区组方向", ["沿东西横带", "跨南北竖带"]),
      pick("处理顺序", ["图中排列", "逐组另抽签", "跨组错换两签"]),
      dial("相邻带相差", 0, 10, 1, 6, "厘米"),
    ],
    compare: { label: "总数不变，组内缺号", values: [0, 2, 6] },
    frames: ([vertical, mode, step]) => {
      const rng = draw(52);
      const groupIds = seq(3).map((i) =>
        seq(6).map((j) => (vertical ? Math.floor(j / 2) * 6 + 2 * i + (j % 2) : 6 * i + j)),
      );
      const order =
        mode === 2 ? swapCells(complete, 3, 11) : mode === 1 ? complete.map((g) => shuffled(g, rng)) : complete;
      const layout = seq(18).map((id) => {
        const g = groupIds.findIndex((ids) => ids.includes(id)),
          pos = groupIds[g].indexOf(id);
        const tr = order[g][pos],
          soil = (1 - Math.floor(id / 6)) * step;
        return { id, g, tr, soil, y: 70 + soil + [3, 0, 2, 4, -1, 1][tr - 1] };
      });
      const blocks = groupIds.map((ids) => ids.map((id) => layout[id]));
      const checks = checkArrangement("complete", order);
      const needed = levels(6);
      const values = blocks.map((b) => {
        const a = b.filter((v) => v.tr === 1),
          c = b.filter((v) => v.tr === 2);
        return a.length === 1 && c.length === 1 ? { a: a[0], b: c[0], diff: a[0].y - c[0].y } : null;
      });
      const span = Math.max(...blocks[0].map((v) => v.soil)) - Math.min(...blocks[0].map((v) => v.soil));
      const comparisons = values.flatMap((v) => (v ? [v.diff] : []));
      const missing = order.map((g) => needed.filter((t) => !g.includes(t)));
      const repeated = order.map((g) => needed.filter((t) => count(g, t) > 1));
      return [
        {
          title: "先把背景相近的地放在一起",
          why: "模拟田里北边地力较好，南边较差。一个区组想装下六块背景相近的地。同色格是同组小区。用 s 表示地力对株高的影响，先找第一组的最大值和最小值。",
          math: [tex`N=bk=3\times6=18`, tex`\max(s)-\min(s)=${span}`],
          result: `区组 1 的背景跨度为 ${span} 厘米。${!step ? "当前没有地力梯度，两种方向在这一点上相同。" : vertical ? "竖带从北跨到南，组内仍有明显落差。" : "横带顺着相近地力展开，组内的这个背景量相同。"}`,
          figure: tiles(
            "上北下南，每行六块地。格内先写组号，再写地力带来的厘米数。",
            6,
            layout.map((v) => cell(`组${v.g + 1} ${signed(v.soil)}`, tint(v.g + 1))),
          ),
        },
        {
          title: "在每个区组里分别抽签",
          why: "一个区组准备 T1 到 T6 各一张，单独洗匀再发给这个区组的六个小区。小区接受处理，区组规定在哪些小区之间抽签。相同位置偶然抽到同号并不违规。",
          math: tex`n_i=\sum_{j=1}^3 n_{ij}`,
          result: `跟踪 T1，实际在 ${layout
            .filter((v) => v.tr === 1)
            .map((v) => v.id + 1)
            .join("、")} 号地。全场 T1 到 T6 的次数依次为 ${checks.counts.join("、")}，还要逐组检查。`,
          figure: tiles(
            "每格保留组色，文字为处理号。实际地号从左上到右下按行数，橙色标记组内重复的处理。",
            6,
            layout.map((v) => cell(`T${v.tr}`, repeated[v.g].includes(v.tr) ? "orange" : tint(v.g + 1))),
          ),
        },
        {
          title: "给每个区组查缺补漏",
          why: "一行只查一个区组，把六种处理逐个计数。先竖读 T1 一列，依次记下三个区组里它出现的次数。六格全为 1 才是这里要求的完全区组。跨组调换两张签可能保住全场合计，却使两行同时出问题。",
          math: tex`(n_{11},n_{12},n_{13})=(${order.map((g) => count(g, 1)).join(",")})`,
          result: checks.valid
            ? "三个区组各含全部六种处理，每处理各有三个小区，逐组检查通过。"
            : missing
                .flatMap((list, i) =>
                  list.length ? [`第 ${i + 1} 组缺 T${list[0]}、重复 T${repeated[i][0]}`] : [],
                )
                .join("。") + "。请在测量前恢复各组的全套标签。",
          figure: table(
            "从上到下依次是第 1、2、3 组，横向查 T1 到 T6。橙格需要复查。",
            needed.map((i) => `T${i}`),
            order.map((g) => needed.map((i) => cell(count(g, i), count(g, i) === 1 ? "green" : "orange"))),
          ),
        },
        {
          title: "同组相减，查背景能否消去",
          why: "为看清原理，模拟中 T1 比 T2 本来高 3 厘米，暂不加随机误差。两块地背景若相同，相减就只剩 3。缺号或重号时不能硬凑成一对。",
          math: [tex`Y_1-Y_2=3+(s_1-s_2)`, tex`b_{\rm valid}=${comparisons.length}`],
          result: checks.valid
            ? `三个组内差依次为 ${comparisons.join("、")} 厘米，平均 ${fmt(mean(comparisons), 2)} 厘米。${span ? "同组的地力仍可能不同，逐行查背景差。" : "每组共同的背景都已抵消，实际还要估计剩余误差。"}`
            : `只有 ${comparisons.length} 组能按原规则比较。保留缺漏记录，不把它当成三组完整试验求平均。`,
          figure: table(
            "模拟株高单位为厘米，背景差也按 T1 所在地减 T2 所在地。缺漏行不计算。",
            ["组号", "T1", "T2", "背景差", "株高差"],
            values.map((v, i) =>
              v
                ? [
                    i + 1,
                    v.a.y,
                    v.b.y,
                    signed(v.a.soil - v.b.soil),
                    cell(signed(v.diff), v.a.soil === v.b.soil ? "green" : "orange"),
                  ]
                : [i + 1, "待核", "待核", "—", "—"],
            ),
          ),
        },
      ];
    },
    check: {
      question: "温室从东到西光照渐弱，南北位置差别很小。每个区组要容下全部四种处理，怎样安排更容易控制光照？",
      answers: ["东西长带内按顺序发签", "南北长带内分别随机发签", "每条带只放一种处理"],
      correct: 1,
      feedback: [
        "东西向跨过明暗梯度，固定发签还可能让某处理总在亮处。",
        "同一南北带光照接近，带内随机分给小区，使每种处理都遇到各个光照带。",
        "整带同一种处理会让带间差异与处理差异混在一起。",
      ],
    },
  },
  "C14-U07": {
    block: 2,
    title: "每组只放三种，谁常和谁碰面",
    setup:
      "把图 14.4 的十个区组转成十行，每行只有三个小区。选一个处理和它的同伴，比较整组换位与跨组交换单张标签对同组次数的影响。",
    controls: [
      pick("调整位置", ["图中分组", "组内和整组重排", "跨组误换两签"]),
      dial("追踪处理号", 1, 6, 1, 1),
      dial("其余处理中的第几位", 1, 5, 1, 1),
    ],
    compare: { label: "跨组交换后查 T2 与 T3", values: [2, 2, 2] },
    frames: ([mode, t, slot]) => {
      const rng = draw(92);
      const groups =
        mode === 0
          ? incomplete
          : mode === 1
            ? shuffled(
                incomplete.map((g) => shuffled(g, rng)),
                rng,
              )
            : swapCells(incomplete, 0, 3);
      const checked = checkArrangement("incomplete", groups);
      const peers = levels(6).filter((v) => v !== t),
        u = peers[slot - 1];
      const appearances = groups.flatMap((g, i) => (g.includes(t) ? [i + 1] : []));
      const meetings = appearances.filter((i) => groups[i - 1].includes(u));
      const pairs = checked.pairs,
        failed = pairs.filter((v) => v.times !== 2);
      const repeated = pairs.filter((v) => v.times > 2);
      return [
        {
          title: "定好组员，再把签发给小区",
          why: "六种处理每组只能放三种。先列出哪些处理必须在同一组，再把三张签随机分给组内三个小区，整组也可在可互换的位置间抽签。跨组调一张签会改变同伴。",
          math: tex`A=\frac{nk}{a}=\frac{5\times6}{3}=10`,
          result: `T${t} 在第 ${appearances.join("、")} 组。可选同伴按 ${peers.join("、")} 号排列，第 ${slot} 位是 T${u}。${mode === 2 ? "这次把原第 1、2 组的第一张签对调了。" : ""}`,
          figure: table(
            "每行是一个区组，绿色追踪主选处理，紫色追踪同伴。两色同一行才算相遇。",
            ["组号", "小区一", "小区二", "小区三"],
            groups.map((g, i) => [
              i + 1,
              ...g.map((v) => cell(`T${v}`, v === t ? "green" : v === u ? "purple" : "gray")),
            ]),
          ),
        },
        {
          title: "先验每种处理出现几次",
          why: "一边按区组数小区，另一边按处理数小区，两边合计要相同。还要逐个检查六种签的数量，如果一组里同一种签出现两次，也要退回去重排。",
          math: tex`Aa=10\times3=30=6\times5=nk`,
          result: `每个处理各有 ${checked.counts[t - 1]} 次，${checked.byRow.filter(Boolean).length} 个区组都含三个不同处理。这个检查只能保证单个处理的机会相同。`,
          figure: bars(
            "按处理数它占了几个小区，橙色是正在追踪的处理。",
            checked.counts.map((v, i) => row(`T${i + 1}`, v, i + 1 === t ? "orange" : "blue")),
            6,
          ),
        },
        {
          title: "沿一个处理查遍同伴",
          why: "一个处理出现五次，每次有两个同伴，共十次相遇。若这十次平分给其余五种处理，每对就应同组两次。这个目标值记作 λ。",
          math: tex`\lambda=\frac{n(a-1)}{k-1}=\frac{5(3-1)}{6-1}=2`,
          result: `T${t} 与 T${u} ${meetings.length ? `在第 ${meetings.join("、")} 组相遇，共 ${meetings.length} 次` : "没有同组机会"}，${meetings.length === 2 ? "这一对符合目标，还要查其余各对。" : "这一对已暴露不平衡。"}`,
          figure: tiles(
            `每格写一位同伴和遇到的次数，橙色标出当前追踪的 T${u}。`,
            5,
            peers.map((v) =>
              cell(
                `T${v} · ${appearances.filter((i) => groups[i - 1].includes(v)).length}`,
                v === u ? "orange" : "blue",
              ),
            ),
          ),
        },
        {
          title: "用十五对作最后检查",
          why: "每组三种处理可组成三对，一共三十次相遇。六种处理共有十五种不同的两两搭配。即使总数对得上，仍要逐格核对是否每一对都恰好两次。",
          math: tex`10\binom32=30,\qquad \binom62=15`,
          result: checked.valid
            ? "十五对的同组次数都是 2，满足平衡条件。保留每组成员，随机换位也能保持这种关系。"
            : `有 ${failed.length} 对偏离目标，其中 ${repeated.length} 对见面过多。虽然全场各处理仍出现五次，这个分组已失去平衡。`,
          figure: tiles(
            "每格前两位是处理号，后面是同组次数。橙格次数偏多或偏少。",
            5,
            pairs.map((p) => cell(`${p.v}${p.w} · ${p.times}`, p.times === 2 ? "green" : "orange")),
          ),
        },
      ];
    },
    check: {
      question:
        "四种处理每组只容两种。把 12、12、34、34 各作为一个区组，每种处理都出现两次。哪项检查能揭示问题？",
      answers: ["总小区数是否为 8", "每个区组是否有两格", "比较 1 和 2、1 和 3 的相遇次数"],
      correct: 2,
      feedback: [
        "确有八个小区，但总数没有说明同伴是谁。",
        "四组容量都是二，仍可能让少数处理反复相遇。",
        "1 和 2 同组两次，1 和 3 从未同组，处理对的比较机会不均等。",
      ],
    },
  },
  "C14-U08": {
    block: 3,
    title: "五头牛，五个时期，怎样换饲料",
    setup:
      "从例 14.1 的标准拉丁方出发，整行整列移动，再统一把字母换成饲料号。试试只交换第一行里的两格，观察牛和时期这两个方向哪里先出错。",
    controls: [
      pick("行列顺序", ["图中两步", "只换行", "只换列", "标准方"]),
      pick("饲料映射", ["图中映射", "照字母编号", "另抽一组"]),
      pick("再换两个位置", ["保持安排", "仅换首行前两格", "整列交换前两列"]),
    ],
    compare: { label: "只换第一行的两格", values: [0, 0, 1] },
    frames: ([order, key, swap]) => {
      const ids = levels(5),
        letters = "ABCDE";
      const rows = order === 0 || order === 1 ? [5, 3, 1, 4, 2] : ids;
      const cols = order === 0 || order === 2 ? [4, 2, 5, 1, 3] : ids;
      const feeds = [[5, 4, 2, 1, 3], ids, shuffled(ids, draw(77))][key];
      const moved = rows.map((i) => cols.map((j) => latin[i - 1][j - 1]));
      const assigned = moved.map((g) => g.map((i) => feeds[i - 1]));
      const final =
        swap === 1
          ? swapCells(assigned, 0, 1)
          : swap === 2
            ? assigned.map(([a, b, ...rest]) => [b, a, ...rest])
            : assigned;
      const checked = checkArrangement("latin", final);
      const bad = ids.filter((i) => !checked.byCol[i - 1]);
      const columns = transpose(final);
      const problems = bad.map((i) => {
        const values = columns[i - 1];
        return `时期 ${i} 缺 F${ids.find((v) => !values.includes(v))}，重复 F${ids.find((v) => count(values, v) > 1)}`;
      });
      const first = final[0][0],
        old = moved[0][0];
      return [
        {
          title: "先辨认两个方向的区组",
          why: "固定一行看同一头牛的五个时期，固定一列看同一时期的五头牛。希望每个方向都收齐五种饲料各一次，先用字母排出这样的方阵。",
          math: tex`k=5,\quad N=k^2=25`,
          result: `标准方有 25 个牛与时期的组合。此次置换要把原第 ${rows[0]} 行、第 ${cols[0]} 列的 ${letters[old - 1]} 移到左上角。`,
          figure: tiles(
            "标准方的首行和首列都是 ABCDE。橙色标出下一步左上角的来源。",
            5,
            latin.flatMap((g, i) =>
              g.map((v, j) => cell(letters[v - 1], i === rows[0] - 1 && j === cols[0] - 1 ? "orange" : "gray")),
            ),
          ),
        },
        {
          title: "移动整个处理方阵",
          why: "先按抽出的旧行号重排行，再对所有行使用同一套列顺序。实际牛号与时期位置固定，r 和 c 中的旧行号、旧列号只用来追踪字母。这样能同时保留两方向的成员。",
          math: [tex`r=(${rows.join(",")})`, tex`c=(${cols.join(",")})`],
          result: `旧第 ${rows[0]} 行原为 ${latin[rows[0] - 1].map((v) => letters[v - 1]).join("")}，按列顺序取出后，新首行为 ${moved[0].map((v) => letters[v - 1]).join("")}。`,
          figure: table(
            "行列边上是固定的实际位置。每格的字母来自相应旧行、旧列。",
            ["牛号", ...ids.map((i) => `期${i}`)],
            moved.map((g, i) => [i + 1, ...g.map((v) => cell(letters[v - 1], tint(v)))]),
          ),
        },
        {
          title: "全方只用一张换名表",
          why: "给五个字母各分一种饲料，整张方阵照同一个对应关系替换。各格安排的是某头牛在某个时期的饲料，不能把二十五格当作二十五头独立的牛分别抽签。",
          math: tex`(A,B,C,D,E)\mapsto(${feeds.join(",")})`,
          result: `新左上角的 ${letters[old - 1]} 对应 F${assigned[0][0]}。本轮统一换名后第一行是 ${assigned[0].map((v) => `F${v}`).join("、")}，接下来再做所选换位。`,
          figure: table(
            "纵向读同一列，字母、饲料和出现次数一一对应。",
            [...letters],
            [
              feeds.map((v) => cell(`F${v}`, v === 5 ? "gray" : tint(v))),
              feeds.map((v) => `${count(assigned.flat(), v)} 次`),
            ],
          ),
        },
        {
          title: "先沿牛号，再沿时期找重复",
          why: "整列交换只改变时间位置。在一行内单独换两格，这头牛仍然吃齐五种饲料，另外两列的成员却变了。逐列核查才能抓住这种错误。",
          math: tex`n_{\rm row}=${checked.byRow.filter(Boolean).length},\qquad n_{\rm col}=${checked.byCol.filter(Boolean).length}`,
          result: `换位后左上是 F${first}，合格行 ${checked.byRow.filter(Boolean).length} 条，合格列 ${checked.byCol.filter(Boolean).length} 条。${checked.valid ? "每头牛和每个时期都齐全。" : problems.join("。") + "。"}`,
          figure: table(
            "按最终安排检查。红色标出在同一时期重复出现的饲料，其余格按饲料编号着色。",
            ["牛号", ...ids.map((i) => `期${i}`)],
            final.map((g, i) => [
              i + 1,
              ...g.map((v, j) => cell(`F${v}`, count(columns[j], v) > 1 ? "red" : v === 5 ? "gray" : tint(v))),
            ]),
          ),
        },
        {
          title: "跟着一种饲料走完五期",
          why: "每种饲料总共出现五次只是第一道检查。跟踪当前左上格的饲料，按时期重新计数，才能发现总数背后是否藏着空缺。跨期试验还须考虑上期饲料的延续影响。",
          math: tex`\sum_{j=1}^5 n_{${first},j}=${checked.counts[first - 1]}`,
          result: `F${first} 共出现 ${checked.counts[first - 1]} 次。${checked.valid ? "五期各一次，符合拉丁方要求。" : "总次数没变，有的时期却分到了两次，需撤回局部交换。"}`,
          figure: bars(
            `每根柱数该期有几头牛用 F${first}，合格时每根柱都应为 1。`,
            columns.map((g, i) =>
              row(`时期 ${i + 1}`, count(g, first), count(g, first) === 1 ? "green" : "orange"),
            ),
            2,
          ),
        },
      ];
    },
    check: {
      question:
        "三位评委在三个轮次各评一种果汁，三行依次是 ABC、BCA、CAB。若只在评委 1 的第一、二轮互换 A 和 B，哪里会冲突？",
      answers: ["三位评委的行都冲突", "第一、二轮的列冲突", "每种果汁的总次数都改变"],
      correct: 1,
      feedback: [
        "每行仍各有三种果汁，评委 1 只是换了两次评尝的先后。",
        "第一轮变成 B、B、C，第二轮变成 A、C、A，分别重复一种并漏掉一种。",
        "互换格子保留了每种果汁的总次数，变化出在具体轮次。",
      ],
    },
  },
  "C14-U09": {
    block: 1,
    title: "先定整块的水，再定小块的品种",
    setup:
      "借图 14.7 的排列，把 A 想成只能整块调节的灌水档，B 想成区内可换的品种。分别重抽两层签或增减重复与品种数，找出每一次随机分派发生在哪里。",
    controls: [
      pick("重抽哪层", ["保留原顺序", "只重抽主区", "只重抽副区", "两层都重抽"]),
      dial("重复区组", 2, 4, 1, 3, "组"),
      dial("每主区品种", 2, 4, 1, 4, "种"),
    ],
    compare: { label: "仍三次重复，改种两品种", values: [0, 3, 2] },
    frames: ([mode, r, b]) => {
      const a = 3,
        nMain = r * a,
        nSub = nMain * b;
      // Separate streams preserve the other layer when one set of tickets is redrawn.
      const mainRng = draw(62),
        subRng = draw(91);
      const main = seq(r).map((i) =>
        mode === 1 || mode === 3 || i >= splitA.length ? shuffled(levels(a), mainRng) : splitA[i],
      );
      const units = main.flatMap((g, i) =>
        g.map((v, j) => {
          const id = i * a + j;
          const varieties =
            mode >= 2 || id >= splitB.length ? shuffled(levels(b), subRng) : splitB[id].filter((x) => x <= b);
          const base = 60 + 4 * i + j + 2 * v,
            change = 2 * v + ((i + j) % 3) - 1;
          const heights = varieties.map((k) => (k === 1 ? base : k === 2 ? base + change : base + k - 1));
          return {
            id: id + 1,
            block: i + 1,
            water: v,
            varieties,
            heights,
            first: heights[varieties.indexOf(1)],
            second: heights[varieties.indexOf(2)],
          };
        }),
      );
      const focus = units.filter((u) => u.water === 3);
      const gaps = levels(a).map((w) =>
        mean(units.filter((u) => u.water === w).map((u) => u.second - u.first)),
      );
      const example = focus[0];
      return [
        {
          title: "每个重复先发三张灌水签",
          why: "一个重复就是一组相近的地。先在这组里划三块能单独调水的大区，再把 A1、A2、A3 三张签在组内随机分给这些主区。此时还没有给品种抽签。",
          math: tex`N_{\rm main}=ra=${r}\times3=${nMain}`,
          result: `每行一个重复，第一行从左到右是 ${main[0].map((v) => `A${v}`).join("、")}。A3 在全场只分给了 ${focus.map((v) => v.id).join("、")} 号主区。`,
          figure: tiles(
            "每个大格是一块可独立调水的主区。行内从左到右编号，颜色只跟灌水档走。",
            3,
            units.map((u) => cell(`区${u.id} · A${u.water}`, tint(u.water))),
          ),
        },
        {
          title: "锁住主区边界，在里面另抽品种",
          why: "一块主区里的水已经定好。把它切成小块，备齐各品种签，在每个主区内分别打乱，一块副区分到一张。只重抽副区时，左边的主区和水档都应原地不动。",
          math: tex`N_{\rm sub}=N_{\rm main}b=${nMain}\times${b}=${nSub}`,
          result: `第 1 个重复中 A3 在 ${example.id} 号主区，里面从第一小块起是 ${example.varieties.map((v) => `B${v}`).join("、")}。B2 在第 ${example.varieties.indexOf(2) + 1} 小块。`,
          figure: table(
            "把原图每个主区内自上而下的顺序横放成一行。每行左边是主区号和水档，橙格是 B2。",
            ["主区", "水档", ...levels(b).map((v) => `块${v}`)],
            units.map((u) => [
              u.id,
              cell(`A${u.water}`, tint(u.water)),
              ...u.varieties.map((v) => cell(`B${v}`, v === 2 ? "orange" : "gray")),
            ]),
          ),
        },
        {
          title: "围住 A3，再数 B2",
          why: "每个重复只给一个主区分配 A3，该主区下的所有小块共享这一次水档分派。B2 在每个主区都有一次机会，若又指定 A3，则每个重复只剩一个符合条件的小块。",
          math: [tex`n_{A_3}=${r},\quad n_{B_2}=${nMain}`, tex`n_{A_3 B_2}=${r},\quad rb=${r * b}`],
          result: `A3 下面虽有 ${r * b} 条副区记录，独立得到 A3 的主区仅 ${r} 个。A3 与 B2 合用的 ${r} 个副区分别来自不同重复。`,
          figure: bars("前两行数同一批地的不同层次。后两行先找全部 B2，再加上水档限制。", [
            row("A3 主区", r, "blue"),
            row("A3 下副区", r * b, "gray"),
            row("B2 副区", nMain, "orange"),
            row("A3 配 B2", r, "purple"),
          ]),
        },
        {
          title: "同主区内，按品种号作差",
          why: "模拟一组株高。相邻两主区可能整体高低不同，比较品种时先在同一主区找 B2 与 B1，不能按物理位置直接拿第二块减第一块。相减可去掉共同的主区背景。",
          math: [
            tex`d_i=Y_{i,B_2}-Y_{i,B_1}`,
            tex`d_{${example.id}}=${example.second}-${example.first}=${example.second - example.first}`,
          ],
          result: `在 ${example.id} 号主区，B2 比 B1 高 ${example.second - example.first} 厘米。每块主区都能给出一次这样的比较，一共 ${nMain} 个差。`,
          figure: table(
            "按标签找回两个品种的模拟株高（厘米）。每行是同一个主区内的小块，末列为差。",
            ["主区", "水档", "B1", "B2", "差"],
            units.map((u) => [u.id, cell(`A${u.water}`, tint(u.water)), u.first, u.second, u.second - u.first]),
          ),
        },
        {
          title: "按要回答的问题选择误差层",
          why: "灌水签发给整块地，比较 A 要用主区间的误差。B 在主区内变化，比较 B 以及品种差会不会随水档改变，在经典平衡裂区模型中都用副区误差。",
          math: tex`\bar d_{A_i}=\frac{1}{${r}}\sum_{h=1}^{${r}}d_{hi}`,
          result: `三个水档下 B2 减 B1 的平均差约为 ${gaps.map((x) => fmt(x, 2)).join("、")} 厘米。A3 与 A1 的差再相减约 ${fmt(gaps[2] - gaps[0], 2)} 厘米，这是互作的一个比较，还不能单靠柱高判显著。`,
          figure: bars(
            "分水档汇总上一步的品种差，每柱用各重复中同一水档的主区内差值，单位为厘米。",
            gaps.map((v, i) => row(`A${i + 1} 内差`, v, tint(i + 1), fmt(v, 2))),
          ),
        },
      ];
    },
    check: {
      question:
        "三间独立调温室各设一种温度，每室内再把五种土壤随机分给五个花盆。能把每温度的五盆当成五次独立温度重复吗？",
      answers: ["能，每盆都量一次", "不能，每个温度只分给一间室", "能，土壤已随机分配"],
      correct: 1,
      feedback: [
        "有五条读数只能说明量了五盆，它们共享一间室的温度安排。",
        "温度只能在整间室改变。每个温度只占一间室，室间差异和温度作用还分不开。",
        "室内给花盆分派土壤提供土壤比较，不能增加独立调温的房间。",
      ],
    },
  },
  "C14-U10": {
    block: 2,
    title: "九次安排能铺满哪一张格子图",
    setup:
      "把表 14.1 的四个三水平因素想成四个调节钮。选两列、固定一档，再试着交换整行、整列或只换两个数字，观察哪里会缺一对或多一对。",
    controls: [
      pick("追踪两列", ["A 与 B", "A 与 C", "A 与 D", "B 与 C", "B 与 D", "C 与 D"]),
      pick("调整操作", ["原表", "交换整行", "交换整列", "整列换档号", "局部换两格"]),
      dial("所选首列固定档", 1, 3, 1, 1),
    ],
    compare: { label: "B 列只换两个数", values: [0, 4, 1] },
    frames: ([pair, op, level]) => {
      const letters = factors.slice(0, 4);
      const [a, b] = [
        [0, 1],
        [0, 2],
        [0, 3],
        [1, 2],
        [1, 3],
        [2, 3],
      ][pair];
      const aName = letters[a],
        bName = letters[b];
      const first = l9.findIndex((r) => r[a] === level),
        other = l9.findIndex((r) => r[a] !== level && r[b] !== l9[first][b]);
      const data = l9.map((r) => [...r]);
      if (op === 1) [data[0], data[7]] = [data[7], data[0]];
      if (op === 2) for (const r of data) [r[a], r[b]] = [r[b], r[a]];
      if (op === 3) for (const r of data) r[b] = 4 - r[b];
      if (op === 4) [data[first][b], data[other][b]] = [data[other][b], data[first][b]];
      const edit = [
        "按原表从第一行读到第九行。",
        "把第 1 行和第 8 行整体换位，完整组合一起走。",
        `整列对换 ${aName} 与 ${bName} 的数字，按新表头读水平。`,
        `将 ${bName} 列所有的 1 和 3 互换，2 保持原样。`,
        `只交换 ${bName} 列第 ${first + 1}、${other + 1} 行，其他数字原地不动。`,
      ][op];
      const freqs = countLevels(data, a, b),
        test = checkOrthogonal(data, 3);
      const single = transpose(data).map((g) => levels(3).map((v) => count(g, v)));
      const focus = seq(9).filter((i) => data[i][a] === level);
      const matching = focus.map((i) => data[i][b]);
      const missing = levels(3).filter((x) => !matching.includes(x)),
        double = levels(3).filter((x) => count(matching, x) > 1);
      const ok = test.pairs.filter((p) => p.valid).length;
      const points = data.map(([A, B, C, D]) => 50 + 2 * A + 3 * B + C + 2 * D);
      return [
        {
          title: "横读一次试验，竖读一个因素",
          why: "四个调节钮每个有三档，全部搭配需要连乘四次。正交表只选九行，每行给一个试验单位一整套设置。表名下标给出行数，括号内说明每列档数和列数。",
          math: [tex`N_{\rm full}=3^4=81`, tex`L_9(3^4),\qquad N=9`],
          result: `${edit}现在第 4 行读作 ${data[3].map((x, i) => letters[i] + x).join("、")}。把两列着色的数按同一行配成一对。`,
          figure: table(
            "每行先看行号，再横读 A、B、C、D 四个水平。所选两列用两种颜色标出。",
            ["行", ...letters],
            data.map((g, i) => [
              i + 1,
              ...g.map((v, j) => cell(v, j === a ? "green" : j === b ? "purple" : "gray")),
            ]),
          ),
        },
        {
          title: "单看一列，每档分到几行",
          why: "九行若均分给三档，每档应出现三次。把每列的三个档位分别计数，先查这个必要条件。仅在同一列内部换位置，三个计数都会保持不变。",
          math: tex`n_{\ell}=9/3=3`,
          result: `${aName} 列的三档依次出现 ${single[a].join("、")} 次，${bName} 列也依次为 ${single[b].join("、")} 次。还要查看它们是否总和同一档搭配。`,
          figure: {
            kind: "parts",
            caption: "四条带各代表一列。三段从左到右数第 1、2、3 档，每条共九次。",
            max: 9,
            rows: single.map((g, i) => ({
              label: letters[i],
              parts: g.map((v, j) => row(`档${j + 1}`, v, palette[j])),
            })),
          },
        },
        {
          title: "让每一行落到一个交叉格",
          why: `以 ${aName} 的档号定行、${bName} 的档号定列。一条试验记录只给一个格子加一。九种搭配若恰好铺满九格，每格就该都是 1。`,
          math: tex`n_{ij}^{*}=\frac{9}{3\times3}=1`,
          result: `固定 ${aName}${level}，对应三行的 ${bName} 档号依次为 ${matching.join("、")}。${missing.length ? `缺 ${bName}${missing[0]}，${bName}${double[0]} 却出现两次。` : "三档各一次，这一行分布均衡。"}`,
          figure: table(
            "格内写出现次数。蓝色行名标出固定档，橙格表示有遗漏或重复。",
            [aName + " / " + bName, ...levels(3).map((i) => bName + i)],
            freqs.map((g, i) => [
              cell(aName + (i + 1), i + 1 === level ? "blue" : "gray"),
              ...g.map((v) => cell(v, v === 1 ? "green" : "orange")),
            ]),
            { index: 2 },
          ),
        },
        {
          title: "再检查另外五对列",
          why: "四列中任取两列，共有六对。每一对都应通过九格检查。整行、整列或整列统一换水平号会重排格子，局部改数则可能破坏原有搭配。",
          math: tex`\binom42=\frac{4\times3}{2}=6`,
          result: `单列等频的有 ${test.singles.filter(Boolean).length} 列，两列配对合格的有 ${ok} 对。${test.valid ? "全表通过两两正交检查。" : "即使单列等频，当前表也不满足两两正交。"}`,
          figure: tiles(
            "每格是一对列。绿色表示九格全为 1，橙色表示至少一个位置计数有误。",
            3,
            test.pairs.map((p) =>
              cell(`${letters[p.i]}${letters[p.j]} · ${p.valid ? "齐" : "缺"}`, p.valid ? "green" : "orange"),
            ),
          ),
        },
        {
          title: "回到固定档的三次结果",
          why: "给每个组合一条模拟读数，先选同一档的三行再算平均。其余各列都各走过三档时，在效应相加的模型中，它们对不同档均值的贡献相同。有互作仍需另查。",
          math: tex`\bar y_{${aName}${level}}=\frac{${focus.map((i) => points[i]).join("+")}}3`,
          result: `${aName}${level} 对应第 ${focus.map((i) => i + 1).join("、")} 行，读数平均约 ${fmt(mean(focus.map((i) => points[i])), 2)}。${missing.length ? `其中 ${bName} 的搭配已失衡，直接比较档均值会掺入其他影响。` : "这三行只有所选档相同，不能算作同一完整组合的三次重复。"}`,
          figure: table(
            "只展开筛中的三行。看其他三列的各个档是否都出现一次。",
            ["行", ...letters, "读数"],
            focus.map((i) => [
              i + 1,
              ...data[i].map((v, j) => cell(v, j === a ? "green" : j === b ? "purple" : "gray")),
              points[i],
            ]),
          ),
        },
      ];
    },
    check: {
      question: "四次试验里，甲列依次为 1、1、2、2，乙列也为 1、1、2、2。两列单看都均衡，合看怎样？",
      answers: ["只出现两种搭配", "四种搭配各一次", "交换两整行就能补齐"],
      correct: 0,
      feedback: [
        "只见 11 与 22，各两次。12 和 21 没出现，分不开两个因素各自的影响。",
        "把同一行的两数配在一起，才能发现两种缺少的交叉搭配。",
        "交换整行保留了所有原有数对，不会产生缺少的搭配。",
      ],
    },
  },
  "C14-U11": {
    block: 3,
    title: "八行正交表，哪一列给谁",
    setup:
      "用表 14.2 的八行安排试验，每个因素只有两档，每行分给一个单位。改表头、选择必须分开的互作，再读出指定行真正要调的几个因素。",
    controls: [
      pick("主效应列号", ["三因素 124", "四因素 1247", "四因素 1246", "五因素 12467"]),
      pick("要估计的互作", ["AB", "AC", "BC", "AB 和 AC", "AB、AC、BC"], 4),
      dial("试验行号", 1, 8, 1, 3),
    ],
    compare: { label: "把 D 放在 BC 的第 6 列", values: [2, 2, 3] },
    frames: ([scheme, request, trial]) => {
      const cols = headings[scheme],
        main = factors.slice(0, cols.length),
        all = aliases(cols);
      const interactions = [["AB"], ["AC"], ["BC"], ["AB", "AC"], ["AB", "AC", "BC"]][request];
      const needed = main.concat(interactions),
        budget = 1 + needed.length;
      const target = all.map((list) => list.filter((v) => needed.includes(v)));
      const conflicts = target.filter((list) => list.length > 1);
      const atRisk = all.filter((names, j) => names.length > 1 && target[j].length > 0);
      const pair = interactions[0],
        p = cols[main.indexOf(pair[0])],
        q = cols[main.indexOf(pair[1])];
      const idx = all.findIndex((v) => v.includes(pair));
      const data = l8[trial - 1],
        actual = cols.map((k) => data[k - 1]);
      const sign = (v: number) => (v === 1 ? 1 : -1);
      const lot = shuffled(levels(8), draw(107));
      const report =
        budget > 8
          ? "八行连平均数和全部目标效应都容不下。"
          : conflicts.length
            ? `${conflicts.map((g) => g.join(" 与 ")).join("、")} 占同一列，目标效应分不开。`
            : budget === 8
              ? "目标各占不同列，却没留下估计误差的自由度。"
              : "目标各有自己的列，尚有余量。能否把剩余变异当误差还要核查。";
      return [
        {
          title: "先给目标效应算需要的行数",
          why: "二水平因素只需做一次档间比较。两因素的互作比较一个因素的档间差是否随另一个改变，也占一个自由度。总平均先占一份，才轮到主效应和互作。",
          math: [
            tex`d_i=2-1=1,\quad d_{ij}=1\times1=1`,
            tex`N\ge 1+${main.length}+${interactions.length}=${budget}`,
          ],
          result: `${main.length} 个主效应和 ${interactions.length} 个互作使理论下限为 ${budget} 行。${budget > 8 ? "已超过八行，需扩充方案。" : budget === 8 ? "正好用满八行，未给误差留位置。" : `八行按数量还剩 ${8 - budget} 个自由度，接着查占列。`}两个三水平因素的完整互作则需四个自由度。`,
          figure: {
            kind: "parts",
            caption: "上条按目标数位置，下条是候选表容量。上条即使较短，也还没检查同列冲突。",
            max: Math.max(8, budget),
            rows: [
              {
                label: "需要",
                parts: [
                  row("均值", 1, "gray"),
                  row("主效应", main.length),
                  row("互作", interactions.length, "orange"),
                ],
              },
              { label: "八行表", parts: [row("均值", 1, "gray"), row("可用列", 7, "blue")] },
            ],
          },
        },
        {
          title: "把因素贴到指定列",
          why: "按给定表头，把 A、B、C 等实际因素依次放到相应列号。其余列可能用来表示互作。没有因素名的列，仍要先查它和其他列的关系。",
          math: tex`(${main.join(",")})\mapsto(${cols.join(",")})`,
          result: `A 在第 1 列，B 在第 2 列，C 在第 4 列。${main.length > 3 ? `D 在第 ${cols[3]} 列。` : "第 3 列并没有分给 C。"}这次要单独估计 ${interactions.join("、")}。`,
          figure: tiles(
            "从第 1 列排到第 7 列。彩色是已经指定的因素，灰色暂未放主效应。",
            4,
            levels(7).map((c) => {
              const i = cols.indexOf(c);
              return cell(`列${c} · ${i < 0 ? "空" : main[i]}`, i < 0 ? "gray" : palette[i]);
            }),
          ),
        },
        {
          title: "逐行相乘，找出互作列",
          why: `先查 ${pair}。水平 1 写成正一，水平 2 写成负一。每一行把第 ${p} 与第 ${q} 列相乘，同号得正、异号得负。八个乘积与同一列逐行相符，才能认定它是互作列。`,
          math: [
            tex`z_{${p}}z_{${q}}=z_{${idx + 1}}`,
            tex`(${sign(data[p - 1])})\times(${sign(data[q - 1])})=${sign(data[idx])}`,
          ],
          result: `第 ${trial} 行的乘积是 ${signed(sign(data[idx]))}，对应水平码 ${data[idx]}。逐行核对后，${pair} 确实占第 ${idx + 1} 列。`,
          figure: table(
            "列内均为符号编码。所选行用橙色标号，最后两列应逐行相同。",
            ["行", `列${p}`, `列${q}`, "乘积", `列${idx + 1}`],
            l8.map((r, i) => [
              cell(i + 1, i + 1 === trial ? "orange" : "gray"),
              signed(sign(r[p - 1])),
              signed(sign(r[q - 1])),
              signed(sign(r[p - 1]) * sign(r[q - 1])),
              cell(signed(sign(r[idx])), "green"),
            ]),
            { index: 2 },
          ),
        },
        {
          title: "同一列能分清几个效应",
          why: "把二因素互作也排到对应列。对照目标实际占的列数和需要的列数。共用同一串符号的两项只能看到合在一起的变化，想只研究一项须说明为何能忽略另一项。",
          math: tex`m_{\rm used}=${target.filter((v) => v.length).length},\qquad m_{\rm need}=${needed.length}`,
          result: `${report}${atRisk.length ? `涉及目标的列中，有 ${atRisk.length} 列还要留意同列效应。` : "本表头下主效应与所列的二因素互作互不重叠。"}`,
          figure: table(
            "逐列对照全部可能项和本次要估计的项。橙色表示至少两项目标挤在同一列。",
            ["列", "主效应和二阶互作", "本次目标"],
            all.map((list, j) => [
              j + 1,
              list.join("、") || "—",
              cell(
                target[j].join("、") || "—",
                target[j].length > 1 ? "orange" : target[j].length ? "green" : "gray",
              ),
            ]),
          ),
        },
        {
          title: "照主效应列写出操作单",
          why: "每一行只给实际因素调档，互作是从现有搭配算出的比较，无需另调一个旋钮。若表头合用，再把八行组合随机分给八个单位，同时留下行号和单位号。",
          math: tex`(${main.join(",")})=(${actual.join(",")})`,
          result: `第 ${trial} 行读作 ${main.map((v, i) => v + actual[i]).join("、")}。${budget >= 8 || conflicts.length ? "这里只练习读行，要分开所有目标并留出误差还需改方案。" : `若其余互作可忽略，示例签序将它分给 ${lot[trial - 1]} 号单位。`}`,
          figure: table(
            "按因素名取档位。第一列保留原行号，橙色指向当前行，表里没有单独的互作旋钮。",
            ["行", ...main],
            l8.map((r, i) => [cell(i + 1, i + 1 === trial ? "orange" : "gray"), ...cols.map((c) => r[c - 1])]),
            { index: 2 },
          ),
        },
      ];
    },
    check: {
      question:
        "研究两个三水平因素，要完整估计各自主效应和两者互作。九个组合各做一次，扣除总均值后还剩多少误差自由度？",
      answers: ["4 个", "2 个", "0 个"],
      correct: 2,
      feedback: [
        "四个自由度正好是完整互作要用的，还不能留作误差。",
        "每个主效应需要两个自由度，两个主效应加起来已经用了四个。",
        "九次减一个总均值、四个主效应自由度和四个互作自由度，余零。还需考虑独立重复。",
      ],
    },
  },
} satisfies Guides;
