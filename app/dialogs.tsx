import { useState, useEffect, useRef, useMemo, type ReactNode } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Download,
  ExternalLink,
  FileInput,
  FileText,
  Minus,
  NotebookPen,
  Plus,
  Search,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import {
  chapterOf,
  examples,
  labelOf,
  lessonFor,
  pages,
  reading,
  release,
  search,
  targetFor,
  units,
  webAddress,
  type Page,
  type Target,
  type Unit,
} from "./course.ts";
import {
  decode,
  exportProgress,
  getImage,
  hasSource,
  installSource,
  localEdition,
  merge,
  native,
  portable,
  publicOffline,
  removeSource,
  type Progress,
} from "./storage.ts";
import { Seg } from "../labs/ui.tsx";
import type { Offline } from "./offline.ts";
import { PageMark, Rects, marker } from "./emphasis.tsx";

export type WindowName =
  "search" | "library" | "source" | "settings" | "notes" | "guide" | "about" | "emphasis";
export type LibraryTab = "收藏" | "错题" | "笔记" | "例题" | "最近";
export type Modal = { type: WindowName; page?: string; tab?: LibraryTab };
type Go = (n: Target) => void;
export function Dialog({
  children,
  title,
  dismiss,
  style = "",
}: {
  children: ReactNode;
  title: string;
  dismiss: () => void;
  style?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const origin = document.activeElement;
    d.showModal();
    d.querySelector<HTMLInputElement>("[data-focus]")?.focus();
    return () => {
      d.close();
      if (origin instanceof HTMLElement && origin.isConnected) origin.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={style}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
      aria-labelledby="dialog-title"
    >
      <div className="dialog-main">
        <header>
          <h2 id="dialog-title">{title}</h2>
          <button className="icon" aria-label="关闭" onClick={dismiss}>
            <X />
          </button>
        </header>
        <div className="dialog-body">{children}</div>
      </div>
    </dialog>
  );
}
type Props = { close: () => void; go: Go };
export function Finder({ close, go }: Props) {
  const [q, set] = useState(""),
    hits = useMemo(() => search(q), [q]);
  const [limit, more] = useState(50);
  const [i, mark] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  function move(delta: number) {
    const idx = Math.max(0, Math.min(Math.min(hits.length, limit) - 1, i + delta));
    mark(idx);
    ref.current?.querySelectorAll("button")[idx]?.scrollIntoView({ block: "nearest" });
  }
  return (
    <Dialog title="搜索课程" dismiss={close} style="searcher">
      <div className="searchbox">
        <Search size={20} />
        <input
          type="search"
          autoComplete="off"
          aria-label="搜索课程"
          data-focus
          placeholder="输入知识点、公式编号、例题号或原页编号"
          value={q}
          onChange={(e) => {
            set(e.target.value);
            mark(0);
            more(50);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter" && hits[i]) go(hits[i].target);
            if (["ArrowUp", "ArrowDown"].includes(e.key)) {
              e.preventDefault();
              move(e.key === "ArrowUp" ? -1 : 1);
            }
          }}
        />
      </div>
      {q.trim() ? (
        <>
          <p className="subtle" role="status">
            {hits.length
              ? "找到 " + hits.length + " 条内容"
              : "没有匹配的内容。试试更短的关键词，或使用 C02-P026 这样的页码。"}
          </p>
          <div className="matches" ref={ref}>
            {hits.slice(0, limit).map((v, j) => (
              <button
                className={"list-item" + (j === i ? " highlighted" : "")}
                key={j}
                onClick={() => go(v.target)}
              >
                <em>{v.type}</em>
                <span>
                  <b>{v.title}</b>
                  <small>{v.desc}</small>
                </span>
                <ArrowRight size={16} />
              </button>
            ))}
            {limit < hits.length && (
              <button className="text" onClick={() => more(limit + 50)}>
                查看更多
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="subtle">可以从这些内容开始</p>
          <div className="keywords">
            {[
              "中位数",
              "标准误",
              "正态分布",
              "P 值",
              "置信区间",
              "方差分析",
              "例 8.9",
              "C02-P026",
              "cor.test",
            ].map((s) => (
              <button key={s} className="secondary" onClick={() => set(s)}>
                {s}
              </button>
            ))}
          </div>
        </>
      )}
    </Dialog>
  );
}
export function MyStudy({ p, go, close, tab = "收藏" }: Props & { p: Progress; tab?: LibraryTab }) {
  const [mode, change] = useState<LibraryTab>(tab);
  const list: { name: string; desc: string; target: Target }[] = [];
  if (mode === "例题")
    for (const e of examples)
      list.push({
        name: "例 " + e.number + "　" + e.task,
        desc: chapterOf(e.source).title + " · PDF " + e.start,
        target: targetFor(e),
      });
  if (mode === "收藏")
    for (const id of p.saved) list.push({ name: labelOf(id), desc: lessonFor(id).goal, target: { id } });
  if (mode === "笔记")
    for (const [id, t] of Object.entries(p.notes))
      if (t) list.push({ name: labelOf(id), desc: t.slice(0, 120), target: { id, tab: "知识讲解" } });
  if (mode === "最近")
    for (const id of [...p.visited].sort((a, b) => (p.seen[b] ?? 0) - (p.seen[a] ?? 0)))
      list.push({ name: labelOf(id), desc: p.done.includes(id) ? "已学完" : "继续学习", target: { id } });
  if (mode === "错题")
    for (const [k, a] of Object.entries(p.responses).sort(
      (a, b) => Number(a[1].correct) - Number(b[1].correct) || b[1].when - a[1].when,
    )) {
      if (!a.wasWrong) continue;
      const [id, s] = k.split("/q"),
        quiz = Number(s);
      list.push({
        name: lessonFor(id).questions[quiz].prompt,
        desc: (a.correct ? "已订正" : "待订正") + " · " + labelOf(id),
        target: { id, quiz, tab: "随堂练习" },
      });
    }
  return (
    <Dialog title="我的学习" dismiss={close}>
      <Seg<LibraryTab>
        values={["收藏", "错题", "笔记", "例题", "最近"]}
        value={mode}
        set={change}
        label="学习记录"
      />
      {list.length ? (
        <div className="matches">
          {list.map((v, i) => (
            <button key={i} className="list-item" onClick={() => go(v.target)}>
              <span>
                <b>{v.name}</b>
                <small>{v.desc}</small>
              </span>
              <ChevronRight size={18} />
            </button>
          ))}
        </div>
      ) : (
        <p className="empty">
          {mode === "收藏"
            ? "点击标题旁的收藏图标，把想复习的单元放在这里。"
            : mode === "笔记"
              ? "点击笔记图标，记录自己的理解。"
              : "尚无错题。答错后会在这里保留题目和订正状态。"}
        </p>
      )}
    </Dialog>
  );
}
export function NotePad({
  unit,
  close,
  p,
  save,
}: {
  unit: Unit;
  close: () => void;
  p: Progress;
  save: (text: string) => void;
}) {
  const [text, change] = useState(p.notes[unit.id] ?? "");
  const [confirm, ask] = useState(false);
  function finish() {
    const clean = text.trim();
    if (!clean && p.notes[unit.id] && !confirm) {
      ask(true);
      return;
    }
    save(clean);
    close();
  }
  return (
    <Dialog title="单元笔记" dismiss={close}>
      <h3>{labelOf(unit.id)}</h3>
      <textarea
        data-focus
        rows={8}
        maxLength={2000}
        aria-label="我的笔记"
        value={text}
        onChange={(e) => {
          change(e.target.value);
          ask(false);
        }}
        placeholder="写下你对本节的理解、计算步骤或待核对的问题。"
      />
      <div className="walk-actions">
        <button className="primary" onClick={finish}>
          <NotebookPen size={16} />
          {confirm ? "确认移除旧笔记" : "保存笔记"}
        </button>
        <button className="text alt" onClick={close}>
          取消
        </button>
        <small>{text.length} / 2000</small>
      </div>
    </Dialog>
  );
}
function Browse({
  label,
  accept,
  onRead,
  icon,
}: {
  label: string;
  accept: string;
  onRead: (f: File) => void;
  icon: ReactNode;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className="secondary" onClick={() => ref.current?.click()}>
        {icon}
        {label}
      </button>
      <input
        hidden
        type="file"
        ref={ref}
        aria-label={label}
        accept={accept}
        onChange={(e) => {
          const f = e.currentTarget.files?.[0];
          if (f) onRead(f);
          e.currentTarget.value = "";
        }}
      />
    </>
  );
}
export function Reader({ start, close, go }: { start: string } & Props) {
  const [tint, emphasize] = useState(false);
  const [id, set] = useState(start),
    [zoom, scale] = useState(1),
    [version, update] = useState(0);
  const [image, show] = useState(""),
    [note, tell] = useState(""),
    [busy, wait] = useState(false);
  const page = pages.get(id)!,
    c = chapterOf(id);
  const related = lessonFor(page.unitId)
    .blocks.map((block, index) => ({ block, index }))
    .filter(({ block }) => block.pages.includes(page.pdf));
  const cases = examples.filter((e) => e.source === c.id && e.start <= page.pdf && page.pdf <= e.end);
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    show("");
    area.current?.scrollTo(0, 0);
    if (hasSource())
      getImage(id)
        .then((data) => {
          if (live) show(data);
        })
        .catch((e) => {
          if (live) tell(e.message);
        });
    return () => {
      live = false;
    };
  }, [id, version]);
  function turn(n: number) {
    if (c.pages[n - 1]) {
      set(c.pages[n - 1].id);
      tell("");
    }
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement) return;
      if (e.key === "ArrowRight") turn(page.pdf + 1);
      if (e.key === "ArrowLeft") turn(page.pdf - 1);
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  });
  async function load(file: File) {
    try {
      wait(true);
      tell("正在本机核验文件…");
      await installSource(file);
      update((v) => v + 1);
      tell("原页已保存在此浏览器。");
    } catch (e) {
      tell(e instanceof Error ? e.message : "文件未能导入，请检查可用空间。");
    } finally {
      wait(false);
    }
  }
  const pName = (p: Page) =>
    "PDF " + p.pdf + "　" + p.focus + (p.steps > 1 ? " · " + p.step + "/" + p.steps : "");
  return (
    <Dialog title={"原课件 · " + c.title} dismiss={close} style="viewer">
      <div className="reader-controls">
        <button
          className="icon"
          aria-label="上一页"
          disabled={page.pdf === 1}
          onClick={() => turn(page.pdf - 1)}
        >
          <ChevronLeft />
        </button>
        <select aria-label="选择课件原页" value={id} onChange={(e) => set(e.target.value)}>
          {c.pages.map((p) => (
            <option key={p.id} value={p.id}>
              {pName(p)}
            </option>
          ))}
        </select>
        <button
          className="icon"
          aria-label="下一页"
          disabled={page.pdf === c.pdfCount}
          onClick={() => turn(page.pdf + 1)}
        >
          <ChevronRight />
        </button>
        {hasSource() && (
          <div>
            <button
              className="icon"
              aria-label="缩小"
              disabled={zoom <= 1}
              onClick={() => scale((z) => z - 0.25)}
            >
              <Minus size={18} />
            </button>
            <button className="text" onClick={() => scale(1)}>
              {zoom * 100}%
            </button>
            <button
              className="icon"
              aria-label="放大"
              disabled={zoom >= 3}
              onClick={() => scale((z) => z + 0.25)}
            >
              <Plus size={18} />
            </button>
          </div>
        )}
      </div>
      <div className="page-meta">
        <span>
          {c.file} · 第 {page.pdf} / {c.pdfCount} 页
        </span>
        <span>
          {page.printed ? "页脚 " + page.printed + " / " + c.declaredFrames : "此页无印刷页码"}
          {page.steps > 1 && " · 渐进 " + page.step + " / " + page.steps}
        </span>
      </div>
      {hasSource() ? (
        <div className="slide" ref={area}>
          {image && (
            <div className="scan" style={{ width: zoom * 100 + "%", maxWidth: zoom * 133.21 + "cqh" }}>
              <img alt={pName(page)} src={image} onError={() => tell("页面图像载入失败")} />
              {tint && <Rects id={id} />}
            </div>
          )}
        </div>
      ) : (
        <div className="no-slide">
          <div className="pg-flag">
            <FileText size={21} />
            {page.role} · {page.section}
          </div>
          <h2>{page.focus}</h2>
          <p>{page.labels.join("　")}</p>
          {related.length > 0 ? (
            <div className="reader-topics">
              {related.map(({ block, index }) => (
                <button
                  key={index}
                  className="list-item"
                  onClick={() => go({ id: page.unitId, tab: "知识讲解", block: index })}
                >
                  <em>讲解</em>
                  <span>
                    <b>{block.title}</b>
                  </span>
                  <ArrowRight size={16} />
                </button>
              ))}
            </div>
          ) : (
            <p>
              这是课件的{page.role}。本节从「{lessonFor(page.unitId).blocks[0].title}」开始。
            </p>
          )}
          <p>
            {publicOffline
              ? "公开版仅提供页码和对应讲解，不含课件原图。"
              : "如需对照原页，请选择本机含原页的个人版 HTML。公开版不含原图，文件不会上传。"}
          </p>
          {!publicOffline && !busy && (
            <Browse
              label="导入本地原页"
              onRead={load}
              accept=".html,text/html"
              icon={<FileInput size={18} />}
            />
          )}
        </div>
      )}
      {marker(id) && (
        <>
          <PageMark page={page} />
          {hasSource() && (
            <label className="check">
              <input type="checkbox" checked={tint} onChange={() => emphasize((b) => !b)} />
              在原页圈出标色文字
            </label>
          )}
        </>
      )}
      {note && (
        <p className="subtle" role="status">
          {note}
        </p>
      )}
      {(cases.length > 0 || page.r) && (
        <div className="reader-lessons">
          {cases.map((e) => (
            <button key={e.number} className="text" onClick={() => go(targetFor(e))}>
              推演例 {e.number}
              <ArrowRight size={16} />
            </button>
          ))}
          {page.r && (
            <button className="text" onClick={() => go({ id: page.unitId, tab: "R 代码", r: page.id })}>
              查看本页 R 图解
              <ArrowRight size={16} />
            </button>
          )}
        </div>
      )}
      <div className="reader-end">
        <div>
          <b>{page.focus}</b>
          <small>
            {page.id}　{page.labels.join("　")}
          </small>
        </div>
        <button
          className="text"
          onClick={() => {
            const a = lessonFor(page.unitId);
            const i = a.blocks.findIndex((b) => b.pages.includes(page.pdf));
            go({ id: page.unitId, tab: "知识讲解", block: i < 0 ? undefined : i });
          }}
        >
          查看讲解 <ArrowRight size={16} />
        </button>
      </div>
    </Dialog>
  );
}

export function Preferences({
  p,
  write,
  close,
  status,
  cache,
  open,
}: {
  p: Progress;
  write: (p: Progress) => void;
  close: () => void;
  status: string;
  cache: Offline;
  open: (m: Modal) => void;
}) {
  const [note, tell] = useState(""),
    [pending, offer] = useState<Progress | null>(null),
    [confirm, ask] = useState(false);
  async function backup() {
    try {
      await exportProgress(p);
      tell(native ? "已打开系统分享菜单。" : "已准备学习记录文件。");
    } catch {
      tell("导出未完成。请检查浏览器的下载权限。");
    }
  }
  async function load(f: File) {
    offer(null);
    try {
      if (f.size > 3_000_000) throw Error();
      const t = decode(await f.text());
      offer(t);
      tell("");
    } catch {
      tell("记录无效或版本不同，当前学习记录保持不变。");
    }
  }
  async function drop() {
    if (!confirm) {
      ask(true);
      return;
    }
    try {
      await removeSource();
      tell("已移除此浏览器内的原页副本，学习进度保留。");
      ask(false);
    } catch {
      tell("没有完成移除。");
    }
  }
  return (
    <Dialog title="学习设置" dismiss={close} style="settings">
      <div className="settings-row">
        <h3>
          <Settings2 size={18} />
          正文字号
        </h3>
        <Seg
          values={[1, 1.1, 1.2]}
          names={["标准", "较大", "大号"]}
          value={p.size}
          set={(size) => write({ ...p, size })}
          label="正文字号"
        />
      </div>
      <section>
        <h3>
          <Download size={18} />
          进度与备份
        </h3>
        <p>
          本机已学完 {p.done.length} / {units.length} 节。{status}。网页和 iPad
          分开保存。换设备、清理浏览器或重新安装前请先导出。
        </p>
        <div className="walk-actions">
          <button className="secondary" onClick={backup}>
            <Download size={16} />
            导出记录
          </button>
          <Browse
            label="导入记录"
            icon={<FileInput size={16} />}
            accept=".json,application/json"
            onRead={load}
          />
        </div>
        {pending && (
          <div className="notice">
            <p>
              文件包含 {pending.done.length} 个已完成单元、{Object.keys(pending.responses).length}{" "}
              条练习记录。合并时保留两边的笔记和收藏，答题以最近一次为准。
            </p>
            <div className="walk-actions">
              <button
                className="primary"
                onClick={() => {
                  try {
                    write(merge(p, pending));
                    tell("已合并学习记录。");
                    offer(null);
                  } catch (e) {
                    tell(String(e));
                  }
                }}
              >
                确认合并
              </button>
              <button className="text" onClick={() => offer(null)}>
                取消
              </button>
            </div>
          </div>
        )}
        {note && <p role="status">{note}</p>}
      </section>
      <section>
        <h3>
          <CloudOff size={19} />
          离线学习 · {cache}
        </h3>
        <p>
          {publicOffline
            ? "课程和练习已保存在本机，可断网使用。公开版不含课件原图。"
            : native
              ? "本版在 iPad 内保存了课程、交互组件和全部原页，首次启动也可以断网使用。"
              : portable
                ? "当前是含原页的单文件版本。保留此文件即可在电脑上离线打开。"
                : "联网打开并等到显示「可离线学习」再断网。iPad 可从 Safari 的分享菜单添加到主屏幕。浏览器清理网站数据时可能移除缓存。"}
        </p>
        {!localEdition && hasSource() && (
          <button className="text" onClick={drop}>
            <Trash2 size={16} />
            {confirm ? "确认仅移除 739 张本机原页" : "移除已导入的原页"}
          </button>
        )}
        {!localEdition && !hasSource() && (
          <button className="text" onClick={() => open({ type: "source" })}>
            <FileText size={16} />
            管理原页
          </button>
        )}
        {cache === "新版已下载" && (
          <button className="secondary" onClick={() => location.reload()}>
            载入新版
          </button>
        )}
      </section>
      <section className="settings-row">
        <span>{release}</span>
        <button className="text" onClick={() => open({ type: "guide" })}>
          课程说明
        </button>
        <button className="text" onClick={() => open({ type: "about" })}>
          来源与许可
        </button>
      </section>
    </Dialog>
  );
}
export function Guide({ close, go }: Props) {
  return (
    <Dialog title="课程范围与自学顺序" dismiss={close} style="settings">
      <p>
        课程按 13 章独立课件及课程总结编排，共 134
        个学习单元。每节先操作图表，再阅读讲解、推演例题，最后独立完成练习。遇到 R 命令时可切换到「R 代码」。
      </p>
      <p>
        课件提供的 739
        个物理页中，有些是同一页的不同推导步骤。点击「原课件」即可按老师的顺序查看。点开原页编号还能查看对应的正文讲解。
      </p>
      <p>
        原课件只列提纲或指定自学的地方，补充解释会明确标记。原页与复算结果不一致的地方，保留两者和所用条件。公开版保留页码索引，不附原始图像。
      </p>
      <h3>课程目录中的两项自学内容</h3>
      <p>课程总结第 2 页列出以下两章，现有文件没有独立课件。这里仅给出学习起点，未计入已学章节。</p>
      {reading.map((r) => (
        <section key={r.chapter}>
          <h3>
            第 {r.chapter} 章　{r.title}
          </h3>
          <small>教材第 {r.book} 页</small>
          {r.chapter === 12 ? (
            <>
              <p>
                两组植株起初的高度不同，末次高度差混合了起点和后续差异。把初始株高作为协变量，比较相同起点下的两条拟合线。如果两条回归线平行，在同一个起点上它们的垂直距离就是模型给出的调整差。先检查两组观测范围是否重叠以及斜率是否可共用。
              </p>
              <button className="text" onClick={() => go({ id: "C10-U11" })}>
                复习回归与方差分析 <ArrowRight size={16} />
              </button>
            </>
          ) : (
            <>
              <p>
                在 R 中用 c 函数把多个数存入向量。下面的 x 是一组观测，mean 返回算术平均数，sd 使用 n−1
                作分母计算样本标准差。井号后为注释。
              </p>
              <pre className="output">{"x <- c(2, 4, 6)\nmean(x)  # 4\nsd(x)    # 2"}</pre>
              <button className="text" onClick={() => go({ id: "C02-U05", tab: "R 代码" })}>
                读均值与中位数的 R 输出 <ArrowRight size={16} />
              </button>
            </>
          )}
        </section>
      ))}
    </Dialog>
  );
}
export function About({ close }: { close: () => void }) {
  const tpl = document.querySelector<HTMLTemplateElement>("#ks-licenses");
  return (
    <Dialog title="来源与许可" dismiss={close} style="settings">
      <p>
        <b>{release}</b> · 生物统计学互动教材
      </p>
      <p>
        课程依据本地提供的 14
        份教学课件整理。原页用于个人学习核对，未发布到公开站点。教材中的取样、分组和拖动数据为教学示例，涉及原题的部分标有题号和页码。
      </p>
      <p>
        计算以 R 复核，使用 R 自带 datasets 数据及《生物统计学原理》配套数据的题目记录与统计摘要。配套包为
        PriBioStatR 0.1，GPL 3 或更新版本。
      </p>
      <p>
        <a href="https://gitee.com/mselab/PriBioStatR" rel="noreferrer" target={native ? "_self" : "_blank"}>
          配套数据与说明 <ExternalLink size={14} />
        </a>
      </p>
      <p>
        图表使用 SVG 和 React 绘制，数学排版由 KaTeX 提供。统计计算调用 simple-statistics 和
        stdlib。课程数据和学习记录在本地处理。
      </p>
      {tpl ? (
        <details>
          <summary>开源软件许可</summary>
          <pre className="output">{tpl.content.textContent}</pre>
        </details>
      ) : (
        <a href="./licenses.txt" target="_blank" rel="noreferrer">
          开源软件许可 <ExternalLink size={14} />
        </a>
      )}
      {localEdition && (
        <p>
          <a href={webAddress} rel="noreferrer" target={native ? "_self" : "_blank"}>
            打开网页版 <ExternalLink size={14} />
          </a>
        </p>
      )}
    </Dialog>
  );
}
