import { Activity, Component, useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  Bookmark,
  ChartSpline,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleHelp,
  CloudCheck,
  CloudOff,
  CodeXml,
  Files,
  Library,
  ListOrdered,
  ListChecks,
  Menu,
  NotebookPen,
  PanelLeft,
  PanelLeftClose,
  PencilLine,
  Search,
  Settings2,
  SquareCheckBig,
  X,
} from "lucide-react";
import {
  address,
  chapterOf,
  chapters,
  getUnit,
  guided,
  home,
  indexOf,
  keyFor,
  lessonFor,
  lessonTabs,
  locationFor,
  mapUnit,
  numOf,
  ordinal,
  pageId,
  rFor,
  sourceRange,
  units,
  type Tab,
  type Target,
  type Unit,
} from "./course.ts";
import {
  answeredAll,
  initial,
  persist,
  readProgress,
  recentPosition,
  remember,
  resume,
  type Progress,
} from "./storage.ts";
import { connect, type Offline } from "./offline.ts";
import { Article, Cases, Quiz, RStudy, Recall } from "./learn.tsx";
import { Finder } from "./finder.tsx";
import { About, Dialog, Guide, MyStudy, NotePad, Preferences, Reader, type Modal } from "./dialogs.tsx";
import { Dot, Priorities, UnitFlag, important, mainList } from "./emphasis.tsx";
import { Highlighter } from "lucide-react";
import { Interactive } from "../labs/index.tsx";
import { Practice, type PracticeOpen } from "./review.tsx";
import { finished, currentIndex } from "./practice.ts";
import icon from "./icon.svg";
import { Guided, ActivityView } from "./guided.tsx";
import { guides } from "../labs/guides/index.ts";

const names: Record<Tab, typeof ChartSpline> = {
  跟着学: ListOrdered,
  互动演示: ChartSpline,
  知识讲解: BookOpen,
  例题推演: PencilLine,
  随堂练习: SquareCheckBig,
  "R 代码": CodeXml,
};
const chapterName = (n: number | null) => (n ? "第 " + n + " 章" : "综合");
function Sidebar({
  go,
  unit,
  p,
  open,
  cache,
  status,
  onClose,
  visible,
}: {
  visible: boolean;
  go: (t: Target) => void;
  unit: Unit;
  p: Progress;
  open: (m: Modal) => void;
  cache: Offline;
  status: string;
  onClose: () => void;
}) {
  const c = chapterOf(unit.id);
  const [expanded, set] = useState(c.id);
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    set(c.id);
  }, [unit.id]);
  useEffect(() => {
    if (!visible || expanded !== c.id) return;
    const f = requestAnimationFrame(() => {
      const el = menu.current?.querySelector<HTMLElement>('[aria-current="page"]');
      if (el && menu.current) {
        const b = el.getBoundingClientRect(),
          a = menu.current.getBoundingClientRect();
        if (b.top < a.top || b.bottom > a.bottom) menu.current.scrollTop += b.top - (a.top + a.height * 0.35);
      }
    });
    return () => cancelAnimationFrame(f);
  }, [unit.id, expanded, visible]);
  const percent = Math.round((p.done.length * 100) / units.length);
  return (
    <>
      <div className="brand">
        <img src={icon} width="37" height="37" alt="" />
        <strong>Kstat</strong>
        <span>生物统计学</span>
        <button className="icon on-mobile" onClick={onClose} aria-label="收起目录">
          <X size={20} />
        </button>
      </div>
      <div className="side-tools">
        <button
          className="search-launch"
          aria-keyshortcuts="Meta+k Control+k"
          onClick={() => open({ type: "search" })}
        >
          <Search size={17} />
          搜索课程 <kbd aria-hidden="true">⌘ K</kbd>
        </button>
        <div className="side-pair">
          <button className="side-library" onClick={() => open({ type: "library" })}>
            <Library size={17} />
            我的学习
          </button>
          <button className="side-library" onClick={() => open({ type: "emphasis" })}>
            <Highlighter size={17} />
            重点复习
          </button>
        </div>
        {p.round && (
          <button className="side-round" onClick={() => open({ type: "practice" })}>
            <ListChecks size={16} />
            {finished(p.round) ? "查看本轮结果" : "继续练习"}
            <span>
              {finished(p.round) ? p.round.keys.length : currentIndex(p.round) + 1} / {p.round.keys.length}
            </span>
            <ChevronRight size={15} />
          </button>
        )}
      </div>
      <div className="outline-title">
        <span>课程目录</span>
        <button onClick={() => open({ type: "guide" })} aria-label="课程说明" title="课程说明">
          <CircleHelp size={16} />
        </button>
      </div>
      <nav ref={menu} className="outline" aria-label="章节">
        {chapters.map((a) => {
          const active = a.id === c.id,
            show = expanded === a.id;
          return (
            <div key={a.id} className={"chapter" + (active ? " current" : "")}>
              <button
                className="chapter-name"
                aria-expanded={show}
                aria-controls={"units-" + a.id}
                onClick={() => set(show ? "" : a.id)}
              >
                <span className="ordinal">{ordinal(a)}</span>
                <span>{a.title}</span>
                {a.units.every((v) => p.done.includes(v.id)) ? (
                  <CircleCheck size={16} color="#087965" />
                ) : show ? (
                  <ChevronDown size={16} />
                ) : (
                  <ChevronRight size={16} />
                )}
              </button>
              <div className="chapter-parts" hidden={!show} id={"units-" + a.id}>
                {a.units.map((u, i) => (
                  <button
                    key={u.id}
                    aria-current={unit.id === u.id ? "page" : undefined}
                    onClick={() => {
                      set(a.id);
                      go(unit.id === u.id ? guided(u.id) : resume(p, u.id));
                    }}
                  >
                    <span className="ordinal">
                      {a.chapter ? String(a.chapter) + "." : ""}
                      {i + 1}
                    </span>
                    <span>{u.title}</span>
                    <Dot id={u.id} />
                    {p.done.includes(u.id) && <Check size={14} aria-label="已学完" />}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <button className="self-link" onClick={() => open({ type: "guide" })}>
          第 12、15 章 · 自学说明
        </button>
      </nav>
      <div className="side-end">
        <button className="progress" onClick={() => open({ type: "library", tab: "总览" })}>
          <span>
            <b>学习进度</b>
            <small>
              {p.done.length} / {units.length} 节
            </small>
          </span>
          <span className="track" aria-label={"进度 " + percent + "%"}>
            <i style={{ width: percent + "%" }} />
          </span>
        </button>
        <div className="side-status">
          <button className="offline-state" onClick={() => open({ type: "settings" })}>
            {cache === "离线未就绪" ? <CloudOff size={16} /> : <CloudCheck size={16} />}
            {status.includes("未能") ? "未能保存" : cache}
          </button>
          <button
            className="icon"
            title="学习设置"
            onClick={() => open({ type: "settings" })}
            aria-label="学习设置"
          >
            <Settings2 size={19} />
          </button>
        </div>
      </div>
    </>
  );
}
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="notice">
        <h3>这页暂时无法显示</h3>
        <p>可以回到目录，或者重新打开本节。原有学习记录会保留。</p>
        <button className="secondary" onClick={() => this.setState({ failed: false })}>
          重新打开
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
// Keep only the current unit's lab alive. Hidden Activity pauses timers and
// effects, so a running simulation cannot advance while the learner reads.
function LabPane({
  id,
  active,
  go,
  preset,
}: {
  id: string;
  preset?: Target["preset"];
  active: boolean;
  go: (t: Target) => void;
}) {
  const [visited, show] = useState(active);
  if (active && !visited) show(true);
  if (!visited && !active) return null;
  return (
    <div className={active ? "learning" : "lab-cache"} hidden={!active}>
      <Activity mode={active ? "visible" : "hidden"}>
        <ErrorBoundary>
          <Interactive preset={preset} id={id} n={indexOf(id)} go={(to) => go({ id: to })} />
          <Recall unit={getUnit(id)} go={go} />
        </ErrorBoundary>
      </Activity>
    </div>
  );
}

function clean(n: Target): Target {
  if (!mapUnit.has(n.id)) return home;
  return { ...n, tab: !n.tab || (n.tab === "R 代码" && !rFor(getUnit(n.id)).length) ? lessonTabs[0] : n.tab };
}

function App({ loaded, start, protectedFile }: { loaded: Progress; start: Target; protectedFile: boolean }) {
  const [p, setP] = useState(loaded),
    ref = useRef(p);
  const [nav, navigate] = useState(clean(start));
  const [modal, dialog] = useState<Modal | null>(null);
  const [small, layout] = useState(matchMedia("(max-width: 959px)").matches);
  const [sidebar, toggle] = useState(!small);
  const [status, report] = useState(protectedFile ? "未能载入记录，当前更改只保留在本页" : "已保存到本机");
  const [cache, offline] = useState<Offline>("校验中");
  const scroll = useRef<HTMLDivElement>(null),
    drawer = useRef<HTMLElement>(null);
  const unit = getUnit(nav.id),
    ch = chapterOf(unit.id),
    pos = units.indexOf(unit),
    a = lessonFor(unit.id);
  const tab = nav.tab ?? lessonTabs[0],
    hasR = rFor(unit).length > 0;
  const [demoKey, restartDemo] = useState(0);
  const preset = (tab === "互动演示" ? nav : resume(p, unit.id, "互动演示")).preset;
  const bookmarked = p.saved.includes(unit.id),
    done = p.done.includes(unit.id);
  const prev = units[pos - 1],
    next = units[pos + 1];
  function write(data: Progress) {
    const latest = { ...data, updated: Math.max(Date.now(), ref.current.updated + 1) };
    ref.current = latest;
    setP(latest);
    if (protectedFile) return;
    const current = latest.updated;
    persist(latest)
      .then(() => {
        if (ref.current.updated === current) report("已保存到本机");
      })
      .catch((e) => report("未能保存。" + (e instanceof Error ? e.message : "请先导出备份。")));
  }
  function unfold(key: string, level: number) {
    const current = ref.current;
    write({
      ...current,
      unfolded: {
        ...current.unfolded,
        [key]: { level, when: Math.max(Date.now(), current.updated + 1) },
      },
    });
  }
  function visit(to: Target, skip = false, retry = false) {
    const t = clean(to);
    if (!skip) {
      const h = address(t);
      if (h !== location.hash) {
        try {
          history.pushState({}, "", h);
        } catch {
          location.hash = h;
        }
      }
    }
    navigate(t);
    if (small) toggle(false);
    dialog(t.page ? { type: "source", page: t.page } : null);
    scroll.current?.scrollTo(0, 0);
    const current = ref.current;
    const next = remember(current, t, Math.max(Date.now(), current.updated + 1));
    if (t.step != null && t.tab === "跟着学") {
      const prev = current.paths[t.id];
      next.paths = {
        ...current.paths,
        [t.id]: {
          values: prev?.values ?? guides[t.id].controls.map((c) => c.initial),
          choice: prev?.choice,
          step: t.step,
          when: next.seen[t.id],
        },
      };
    }
    if (retry && t.quiz != null) {
      const k = keyFor(t.id, t.quiz);
      next.working = { ...next.working, [k]: next.working[k] ?? { input: "", when: Date.now() } };
    }
    write(next);
  }
  // Replace the current entry when reading. Scroll progress must not add
  // history entries or remount a derivation that the reader has expanded.
  function readingAt(block?: number) {
    const current = ref.current;
    const t: Target = { id: unit.id, tab: "知识讲解", block };
    const hash = address(t);
    if (current.position === hash || !location.hash.startsWith("#/" + unit.id + "/1")) return;
    try {
      history.replaceState({}, "", hash);
    } catch {}
    write(remember(current, t, Math.max(Date.now(), current.updated + 1)));
  }
  function mark(advance: boolean) {
    const cur = ref.current;
    if (!cur.done.includes(unit.id)) write({ ...cur, done: [...cur.done, unit.id] });
    if (advance) {
      if (next) visit(guided(next.id));
      else dialog({ type: "library", tab: "最近" });
    }
  }
  const practice: PracticeOpen = (selection) => dialog({ type: "practice", selection });
  useEffect(() => {
    const m = matchMedia("(max-width: 959px)");
    const change = () => {
      layout(m.matches);
      toggle(!m.matches);
    };
    m.addEventListener("change", change);
    connect(offline);
    if (address(start) !== location.hash)
      try {
        history.replaceState({}, "", address(start));
      } catch {}
    visit(start, true);
    return () => m.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    const back = () => {
      const t = locationFor(location.hash);
      if (t && location.hash !== ref.current.position) visit(t, true);
    };
    const keys = (e: KeyboardEvent) => {
      if (!modal && e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        dialog({ type: "search" });
        return;
      }
      if (!modal && e.key === "Escape" && small) toggle(false);
    };
    window.addEventListener("hashchange", back);
    document.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("hashchange", back);
      document.removeEventListener("keydown", keys);
    };
  });
  useEffect(() => {
    document.title = unit.title + " · Kstat";
  }, [unit.id]);
  useEffect(() => {
    if (small && sidebar) {
      drawer.current?.querySelector("button")?.focus();
    }
  }, [sidebar, small]);
  useEffect(() => {
    const el = scroll.current?.querySelector<HTMLElement>(".lesson-tabs [aria-current=page]");
    if (el && el.parentElement) {
      const host = el.parentElement;
      const x = el.getBoundingClientRect(),
        v = host.getBoundingClientRect();
      if (x.left < v.left || x.right > v.right) host.scrollLeft += x.left - v.left - (v.width - x.width) / 2;
    }
  }, [unit.id, tab, small, sidebar]);
  const close = () => dialog(null),
    onOpen = (s: string) => dialog({ type: "source", page: s });
  const props = { unit, nav, go: visit, openSource: onOpen };
  const SourceIcon = Files;
  return (
    <div
      className={"shell" + (sidebar ? " with-nav" : "")}
      style={{ "--font-factor": p.size } as React.CSSProperties}
    >
      {!(small && sidebar) && (
        <button className="skip-course" onClick={() => scroll.current?.focus()}>
          跳到本节内容
        </button>
      )}
      {small && sidebar && (
        <button className="dimmer" aria-label="关闭课程目录" onClick={() => toggle(false)} />
      )}
      <aside className="sidebar" hidden={!sidebar} ref={drawer}>
        <Sidebar
          visible={sidebar}
          go={visit}
          unit={unit}
          p={p}
          open={dialog}
          cache={cache}
          status={status}
          onClose={() => toggle(false)}
        />
      </aside>
      <div className="workspace" inert={small && sidebar}>
        <header className="topbar">
          <button
            className="icon"
            title="课程目录"
            aria-label="课程目录"
            aria-expanded={sidebar}
            onClick={() => toggle(!sidebar)}
          >
            {small ? <Menu size={22} /> : sidebar ? <PanelLeftClose size={20} /> : <PanelLeft size={20} />}
          </button>
          <button
            className="crumb"
            onClick={() => {
              toggle(true);
              drawer.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
            }}
          >
            <span>{chapterName(ch.chapter)}</span>
            <ChevronRight size={14} />
            <strong>{ch.title}</strong>
          </button>
          <div className="top-actions">
            {(small || !sidebar) && (
              <button className="icon" aria-label="搜索课程" onClick={() => dialog({ type: "search" })}>
                <Search size={19} />
              </button>
            )}
            <button
              className="source-trigger"
              onClick={() => onOpen(pageId(unit.id, unit.start))}
              title="查看课件页码与讲解"
              aria-label={"原课件 " + sourceRange(unit.start, unit.end) + " 页"}
            >
              <SourceIcon size={17} />
              <span>原课件</span>
              <small>{sourceRange(unit.start, unit.end)} 页</small>
            </button>
            <i />
            <button
              title="单元笔记"
              aria-label="单元笔记"
              className={"icon" + (p.notes[unit.id] ? " is-noted" : "")}
              onClick={() => dialog({ type: "notes" })}
            >
              <NotebookPen size={19} />
            </button>
            <button
              className="icon"
              title={bookmarked ? "取消收藏" : "收藏本节"}
              aria-label="收藏本节"
              aria-pressed={bookmarked}
              onClick={() =>
                write({
                  ...p,
                  saved: bookmarked ? p.saved.filter((x) => x !== unit.id) : [unit.id, ...p.saved],
                })
              }
            >
              <Bookmark size={20} fill={bookmarked ? "currentColor" : "none"} />
            </button>
          </div>
        </header>
        <div
          className={"scroll" + (tab === "知识讲解" ? " is-reading" : "")}
          role="main"
          ref={scroll}
          tabIndex={-1}
        >
          <div className="lesson">
            {status.includes("未能") && (
              <button className="save-error" onClick={() => dialog({ type: "settings" })}>
                {status} · 备份
              </button>
            )}
            {cache === "新版已下载" && (
              <button className="update" onClick={() => location.reload()}>
                课程更新已下载，点击载入
              </button>
            )}
            <div className="headline">
              <div className="title-with-mark">
                <h1>
                  <span>{numOf(unit.id)}</span>
                  {unit.title}
                </h1>
                <UnitFlag id={unit.id} open={onOpen} />
              </div>
              <div className="pager" aria-label="单元导航">
                <button
                  className="icon"
                  disabled={!prev}
                  aria-label="上一节"
                  onClick={() => visit(guided(prev.id))}
                >
                  <ArrowLeft size={18} />
                </button>
                <span>
                  {indexOf(unit.id)} / {ch.units.length}
                </span>
                <button
                  className="icon"
                  disabled={!next}
                  aria-label="下一节"
                  onClick={() => visit(guided(next.id))}
                >
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
            <p className="goal">{tab === "跟着学" ? (guides[unit.id]?.setup ?? a.goal) : a.goal}</p>
            <div className="lesson-tabs" role="navigation" aria-label="学习方式">
              {[lessonTabs[5], ...lessonTabs.slice(0, 5)]
                .filter((t) => t !== "R 代码" || hasR)
                .map((t) => {
                  const Icon = names[t];
                  return (
                    <button
                      key={t}
                      aria-current={t === tab ? "page" : undefined}
                      onClick={() =>
                        visit(
                          t === "跟着学"
                            ? guided(unit.id)
                            : t === tab && t === "知识讲解"
                              ? { id: unit.id, tab: t }
                              : resume(p, unit.id, t),
                        )
                      }
                    >
                      <Icon size={18} />
                      {t}
                      {t === "随堂练习" && answeredAll(p, unit.id) && <Check size={15} />}
                    </button>
                  );
                })}
            </div>
            {unit.bookSection && (
              <div className="supplement">
                {unit.scope === "提纲待补" ? "原页仅列提纲 · 教材补充" : "含指定自学内容"}　教材{" "}
                {unit.bookSection}
              </div>
            )}
            <LabPane
              key={unit.id + "/" + (preset ?? "") + "/" + demoKey}
              id={unit.id}
              preset={preset}
              active={tab === "互动演示"}
              go={visit}
            />
            {tab !== "互动演示" && (
              <div className="learning" key={address(nav)}>
                <ErrorBoundary>
                  {tab === "跟着学" && nav.activity ? (
                    <ActivityView
                      unit={unit}
                      go={visit}
                      verified={p.verified[unit.id]}
                      onSolved={(value) => {
                        const current = ref.current;
                        write({
                          ...current,
                          verified: {
                            ...current.verified,
                            [unit.id]: { value, when: Math.max(Date.now(), current.updated + 1) },
                          },
                        });
                      }}
                    />
                  ) : tab === "跟着学" ? (
                    <Guided
                      openProof={nav.proof && p.position === address(nav)}
                      proofLevel={p.unfolded[unit.id + "/why"]?.level ?? 1}
                      unfoldProof={(n) => unfold(unit.id + "/why", n)}
                      verified={!!p.verified[unit.id]}
                      unit={unit}
                      go={visit}
                      data={p.paths[unit.id]}
                      save={(entry) => {
                        const current = ref.current;
                        const when = Math.max(Date.now(), current.updated + 1);
                        let next = current;
                        if (entry.step !== (current.paths[unit.id]?.step ?? 0)) {
                          // Share the displayed step without logging every point dragged.
                          const index = entry.step < a.guide!.headings.length ? entry.step : undefined;
                          next = remember(current, guided(unit.id, index), when);
                          try {
                            history.replaceState({}, "", next.position);
                          } catch {}
                        }
                        write({
                          ...next,
                          paths: { ...current.paths, [unit.id]: { ...entry, when } },
                        });
                      }}
                    />
                  ) : tab === "知识讲解" ? (
                    <Article
                      {...props}
                      readingAt={readingAt}
                      step={p.paths[unit.id]?.step}
                      expanded={p.unfolded}
                      unfold={unfold}
                      go={(t) => visit(t, false, t.quiz != null)}
                    />
                  ) : tab === "例题推演" ? (
                    <Cases
                      {...props}
                      p={p}
                      write={write}
                      go={(t) => {
                        if (t.preset) restartDemo((n) => n + 1);
                        visit(t);
                      }}
                    />
                  ) : tab === "R 代码" ? (
                    <RStudy {...props} />
                  ) : (
                    <Quiz
                      {...props}
                      p={p}
                      write={write}
                      practice={() => practice({ chapter: ch.id })}
                      next={() => mark(true)}
                    />
                  )}
                </ErrorBoundary>
              </div>
            )}
            {important(unit.id) && (
              <div className="next-priority">
                <button className="text" onClick={() => dialog({ type: "emphasis" })}>
                  <Highlighter size={16} />
                  重点复习
                </button>
                <button
                  className="text"
                  onClick={() => {
                    const j = mainList.findIndex((u) => u.id === unit.id);
                    if (j === mainList.length - 1) dialog({ type: "emphasis" });
                    else visit({ id: mainList[j + 1].id, tab: tab === "跟着学" ? "跟着学" : "知识讲解" });
                  }}
                >
                  {unit.id === mainList.at(-1)?.id ? "回到重点目录" : "下一个重点"}
                  <ArrowRight size={16} />
                </button>
              </div>
            )}
            <footer className="unit-end">
              <button className="text alt" disabled={!prev} onClick={() => visit(guided(prev.id))}>
                <ArrowLeft size={17} />
                上一节
              </button>
              <button
                className={"text" + (done ? " finished" : "")}
                onClick={() =>
                  done ? write({ ...p, done: p.done.filter((v) => v !== unit.id) }) : mark(false)
                }
              >
                {done ? <CircleCheck size={18} /> : <BookOpenCheck size={18} />}
                {done ? "已学完" : "标为已学完"}
              </button>
              <button
                className="text"
                onClick={() => (next ? visit(guided(next.id)) : dialog({ type: "library", tab: "错题" }))}
              >
                {next ? "下一节" : "查看错题"}
                {next && <span> · {next.title}</span>} <ArrowRight size={17} />
              </button>
            </footer>
          </div>
        </div>
      </div>
      {modal?.type === "search" && (
        <Dialog title="搜索课程" dismiss={close} style="searcher">
          <Finder go={(t) => visit(t, false, t.quiz != null)} />
        </Dialog>
      )}
      {modal?.type === "source" && (
        <Reader start={modal.page ?? pageId(unit.id, unit.start)} close={close} go={visit} />
      )}
      {modal?.type === "practice" && (
        <Dialog title="专项练习" dismiss={close} style="practice-dialog">
          {status.includes("未能") && (
            <p className="save-error" role="alert">
              {status}
            </p>
          )}
          <Practice p={p} go={visit} write={write} close={close} selection={modal.selection} />
        </Dialog>
      )}
      {modal?.type === "library" && (
        <MyStudy
          practice={practice}
          retry={(t) => visit(t, false, true)}
          edit={(id) => {
            visit(resume(p, id));
            dialog({ type: "notes" });
          }}
          p={p}
          close={close}
          go={visit}
          tab={modal.tab}
        />
      )}
      {modal?.type === "settings" && (
        <Preferences p={p} write={write} close={close} status={status} cache={cache} open={dialog} />
      )}
      {modal?.type === "guide" && <Guide close={close} go={visit} />}
      {modal?.type === "about" && <About close={close} />}
      {modal?.type === "emphasis" && (
        <Dialog title="重点复习" dismiss={close} style="emphasis">
          <Priorities go={visit} done={p.done} verified={p.verified} practice={practice} />
        </Dialog>
      )}
      {modal?.type === "notes" && (
        <NotePad
          p={p}
          unit={unit}
          close={close}
          save={(text) => {
            const notes = { ...p.notes };
            if (text) notes[unit.id] = text;
            else delete notes[unit.id];
            write({ ...p, notes });
          }}
        />
      )}
    </div>
  );
}
async function run() {
  let p = initial(),
    protectedFile = false;
  try {
    p = await readProgress();
  } catch {
    protectedFile = true;
  }
  const start = locationFor(location.hash) ?? recentPosition(p);
  createRoot(document.getElementById("app")!).render(
    <ErrorBoundary>
      <App loaded={p} start={start} protectedFile={protectedFile} />
    </ErrorBoundary>,
  );
}
run();
