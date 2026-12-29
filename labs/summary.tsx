import { useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { chapterOf, lessonFor, numOf, reading } from "../app/course.ts";
import { Dot, important } from "../app/emphasis.tsx";
import { seq } from "./stats.ts";
import { Insight, Panel, Select } from "./ui.tsx";

const routes = [
  {
    title: "先把问题说清楚",
    id: ["C01", "C14"],
    why: "谁是总体，按什么单位取样，处理分给了谁？先把测量和分配过程交代清楚。",
  },
  {
    title: "看记录怎样变化",
    id: ["C02", "C03", "C04"],
    why: "先观察样本的分布，再考虑单次观察和多次抽样的结果各有多大波动。",
  },
  {
    title: "估计并检验差异",
    id: ["C05", "C06", "C07", "C08", "C09", "C13"],
    why: "先明确要估计的量和比较对象，核对设计、样本量和分布条件，再选择估计或检验方法。",
  },
  {
    title: "解释变量之间的联系",
    id: ["C10", "C11"],
    why: "先画散点，再决定是否有预测方向，最后检查异常点、关系形状和解释范围。",
  },
];
export function Review({ go }: { go: (id: string) => void }) {
  const [stage, S] = useState(0),
    [index, I] = useState(0),
    [only, O] = useState(false);
  const current = routes[stage],
    chapter = chapterOf(current.id[index]);
  const filtered = chapter.units.filter((u) => !only || important(u.id));
  return (
    <Panel
      title="带着问题回到各章"
      caption="从记录到推断，按当前问题挑选复习内容。红色和蓝色都表示重点。"
      chart={
        <>
          <div className="topic-route">
            {routes.map((item, k) => (
              <button
                key={k}
                onClick={() => {
                  S(k);
                  I(0);
                }}
                aria-pressed={stage === k}
              >
                <i>{k + 1}</i>
                {item.title}
              </button>
            ))}
          </div>
          <p>{current.why}</p>
          <div className="review-units">
            {filtered.map((u) => (
              <button key={u.id} onClick={() => go(u.id)}>
                <small>{numOf(u.id)}</small>
                <Dot id={u.id} />
                {u.title}
                <ArrowRight size={15} />
              </button>
            ))}
            {!filtered.length && <p>本章没有总结页单独标色的单元。取消筛选可查看全部内容。</p>}
          </div>
        </>
      }
      controls={
        <>
          <Select
            label="查看章节"
            values={seq(current.id.length)}
            names={current.id.map((id) => {
              const c = chapterOf(id);
              return "第 " + c.chapter + " 章 · " + c.title;
            })}
            value={index}
            set={I}
          />
          <label className="check">
            <input type="checkbox" checked={only} onChange={() => O(!only)} />
            只看总结页红蓝重点
          </label>
          <p>
            {filtered.length
              ? "带着这一问开始复习。" + lessonFor(filtered[0].id).goal
              : "筛选范围为总结页的知识点目录。"}
          </p>
        </>
      }
      footer={
        <Insight>
          总目录还列出
          {reading.map((ref) => `第 ${ref.chapter} 章《${ref.title}》（教材 ${ref.book} 页）`).join("和")}
          ，这两章按教材自学，没有独立章节课件。
        </Insight>
      }
    />
  );
}

const audit = [
  [
    "对象明确",
    "“产量更高”说的是哪个品种、哪片田和哪个季节？",
    "仅在一地一年观察到的差异，不能自动推广到所有产区。",
    "C01-U04",
  ],
  [
    "比较公平",
    "处理有没有随机分派？每组有几个独立的试验单位？",
    "同一块地里的多株读数不能算作多次独立施加处理。",
    "C14-U03",
  ],
  [
    "选法合适",
    "两组数据是独立的，还是同一对象前后配对？",
    "成对记录应保留对象编号。若比较均值，先查看差值的分布。",
    "C08-U04",
  ],
  [
    "大小与精度",
    "提高了多少，计量单位是什么，区间有多宽？",
    "很小的 P 值不能说明提高幅度足够大。还需要报告差值及其不确定性。",
    "C05-U09",
  ],
  [
    "结论有限度",
    "数据能否排除混杂因素？有哪些情况下结论不再适用？",
    "没有合适的研究设计，统计关联本身无法确定因果方向。",
    "C11-U07",
  ],
];
export function Reflection({ go }: { go: (id: string) => void }) {
  const [index, I] = useState(0),
    [checked, C] = useState<number[]>([]),
    [peek, P] = useState(false);
  const [, ask, hint, id] = audit[index],
    passed = checked.includes(index);
  const move = (i: number) => {
    I(i);
    P(false);
  };
  return (
    <Panel
      title="“这个品种明显更好”，证据够吗"
      caption="逐项说出自己想核查的信息，再对照提示。可以把最后的判断写在本节笔记里。"
      reset={() => {
        C([]);
        move(0);
      }}
      chart={
        <>
          <div className="topic-route audit">
            {audit.map(([name], k) => (
              <button key={k} aria-pressed={index === k} onClick={() => move(k)}>
                <i>{checked.includes(k) ? <Check size={15} /> : k + 1}</i>
                {name}
              </button>
            ))}
          </div>
          <h3>{ask}</h3>
          {peek ? (
            <Insight>{hint}</Insight>
          ) : (
            <button className="secondary" onClick={() => P(true)}>
              对照提示
            </button>
          )}
          <button className="text" onClick={() => go(id)}>
            回到 {numOf(id)} 复习 <ArrowRight size={16} />
          </button>
        </>
      }
      controls={
        <>
          <b>本次已核查 {checked.length} / 5 项</b>
          <button
            className="primary"
            onClick={() => {
              C(passed ? checked.filter((k) => k !== index) : [...checked, index]);
              if (!passed)
                move(
                  audit.findIndex((_, k) => k !== index && !checked.includes(k)) < 0
                    ? index
                    : audit.findIndex((_, k) => k !== index && !checked.includes(k)),
                );
            }}
          >
            {passed ? "标记为还需复习" : "已能回答这一问"}
          </button>
          <p>
            {checked.length === 5
              ? "把五条判断合在一起，写下一句能够由证据支持的结论。"
              : "暂时答不出的内容，可以用右上角书签留作复习。"}
          </p>
        </>
      }
      footer={<Insight>先说结果适用于谁，再报告效应大小、精度和支持它的证据。最后补上仍未解决的问题。</Insight>}
    />
  );
}
