import React,{useEffect, useState, useRef} from "react";
import {createRoot} from "react-dom/client";
import {lesson,questions} from "./lesson.ts";
import {dataFor, summarize, isAnswer, ORIGINAL} from "./stats.ts";
import {Location, Quartiles, Spread, show, type Stats} from "./plots.tsx";

const paths={
  arrow:"M4 12h16m-7-7 7 7-7 7", back:"M20 12H4m7-7-7 7 7 7",right:"m9 5 7 7-7 7",
  ref:"M12 6c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14",
  code:"m6 7-5 5 5 5m12-10 5 5-5 5M14 4l-4 16",
  tick:"m4 12 5 5L20 6", refresh:"M3 10a9 9 0 1 1 2 8M3 4v6h6",
  close:"m5 5 14 14M5 19 19 5", download:"M12 3v12m-4-4 4 4 4-4M4 15v5h16v-5",
  menu:"M3 5h18M3 12h18M3 19h18"
};
const Icon=({name}:{name:keyof typeof paths})=><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;

function Logo(){
  return <div className="wordmark"><svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true"><rect x="1" y="1" width="34" height="34" rx="9" fill="#096e61"/><path d="M10 9v18m4-9 10-9m-10 9 10 9" stroke="#fff" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round"/><circle cx="25" cy="18" r="2.6" fill="#f2c688"/></svg>
    Kstat</div>
}

const KEY='kstat:sample:2.3:v1';
type Progress={page:number,x:number,done:boolean[]};
function readProgress():Progress{
  try{
    const p=JSON.parse(localStorage.getItem(KEY)||'null');
    if(p&&Number.isInteger(p.page)&&p.page>=0&&p.page<4&&Array.isArray(p.done)&&p.done.length===questions.length&&p.done.every((n:unknown)=>typeof n==='boolean')){
      dataFor(p.x);
      return {page:p.page,x:p.x,done:p.done};
    }
  }catch{ /* 受限的本地文件模式仍然可以直接学习。 */ }
  return {page:0,x:ORIGINAL,done:questions.map(()=>false)};
}

function RExamples({s,page}:{s:Stats,page:number}){
  const run=page===1?'quantile(x, c(.25, .5, .75), type = 2)\n# '+s.type2.join('   ')+'\nquantile(x, c(.25, .5, .75))\n# '+s.type7.join('   '):
    page===2?'var(x)\n# '+show(s.s2!,6)+'\nsd(x)\n# '+show(s.sd!,6)+'\nmean((x - mean(x))^2)\n# '+show(s.varPop,6):
    'mean(x)\n# '+show(s.avg,5)+'\nmedian(x)\n# '+s.med;
  return <>
    <h3>原课件 · 第二章 PDF 第 26 页</h3>
    <pre><code>{'> mean(c(1, 2, 3, 4, 5, 100))\n[1] 19.16667\n> median(c(1, 2, 3, 4, 5, 100))\n[1] 3.5'}</code></pre>
    <p>c() 把六个数合为一列。mean() 计算算术平均数，median() 取排序后的中间值。[1] 是输出的起始序号。</p>
    <h3>按当前数据改写 · 教学补充</h3>
    <pre><code>{'x <- c('+s.x.join(', ')+')\n'+run}</code></pre>
    <p>{page===1?'第一条命令按课件规则，第二条按 R 默认规则。每行依次给出 Q₁、Q₂、Q₃。':page===2?'var() 与 sd() 以样本为准。最后一行按总体分母计算方差。':'调整第六个数后再来，对比两次计算。'}</p>
    <p className="muted"># 后的结果由浏览器按相同公式重算，已用 R 4.6.2 核对这 101 组输入。此页不运行 R。</p>
  </>;
}

function Sources({page}:{page:number}){
  const entry=lesson.chapters[page];
  return <><h3>{lesson.chapter}</h3><p className="file">{lesson.source}</p>
    <table><thead><tr><th>PDF 页</th><th>页脚号</th><th>原课件内容</th></tr></thead>
      <tbody>{entry.origins.map(row=><tr key={row[0]}>{row.map(str=><td key={str}>{str}</td>)}</tr>)}</tbody></table>
    <h3>样课补充</h3><p>{entry.extra}</p>
    <p className="muted">以 PDF 阅读器显示的页序为准，页脚号供回看原课件时对照。本次只展示第二章的部分内容。</p>
  </>;
}

function Practice({done,mark,go}:{done:boolean[],mark:(n:number)=>void,go:(n:number)=>void}){
  const [idx,select]=useState(()=>Math.max(0,done.indexOf(false)));
  const [input,set]=useState('');
  const [state,report]=useState<'idle'|'empty'|'correct'|'miss'|'solution'>('idle');
  const q=questions[idx];
  function open(i:number){select(i);set('');report('idle')}
  function submit(event:React.FormEvent){
    event.preventDefault();
    if(input.trim()===''||(!q.choices&&!isAnswer(input,Number(input.normalize("NFKC")))))return report("empty");
    const ok=isAnswer(input,q.answer);
    report(ok?'correct':'miss');
    if(ok)mark(idx);
  }
  const solved=state==='correct',revealed=state==='solution';
  return <div className="quiz">
    <div className="quizTabs" aria-label="练习题目">{questions.map((item,i)=><button key={i} aria-pressed={idx===i} onClick={()=>open(i)}>
      第 {i+1} 题{done[i]&&<Icon name="tick"/>}</button>)}</div>
    <form onSubmit={submit}>
      <h2>{q.prompt}</h2>
      <p className="data">{q.values.map(value=><span key={value}>{value}</span>)}</p>
      {q.choices?<fieldset><legend>选择一个答案</legend>{q.choices.map((v,i)=>
        <label key={v}><input type="radio" name="choice" checked={input===String(i)} onChange={()=>{set(String(i));report('idle')}}/>{v}</label>)}</fieldset>:
        <label className="numeric">中位数<input autoComplete="off" aria-label="中位数，单位厘米" inputMode="decimal" placeholder="输入答案" value={input} onChange={e=>{set(e.target.value);report('idle')}}/>厘米</label>}
      <div className="formActions">
        {!solved&&!revealed&&<button className="primary" type="submit">提交答案</button>}
        {state==='miss'&&<button type="button" className="minor" onClick={()=>report('solution')}>查看完整解法</button>}
        {revealed&&<button type="button" className="primary" onClick={()=>open(idx)}>重新作答</button>}
        {solved&&(done.every(Boolean)?<button type="button" className="primary" onClick={()=>go(0)}>回到图形</button>:
          <button type="button" className="primary" onClick={()=>open(done.indexOf(false))}>下一道未答对的题 <Icon name="arrow"/></button>)}
        <button type="button" className="minor" onClick={()=>go(idx)}>回看{lesson.chapters[idx].label}</button>
      </div>
      <div aria-live="polite">{state!=='idle'&&<div className={'note feedback '+(solved?'':'again')}>
        <b>{solved?(done.every(Boolean)?'三题都答对了。':'答对了。'):revealed?'解法':state==='empty'?'还需要一个答案。':'再想一想。'}</b>
        <span>{state==='empty'?(q.choices?'先选一个数。':'用数字填写，例如 3.5。'):revealed?q.solution:solved?q.correct:q.mistakes[String(Number(input.normalize('NFKC')))]??q.hint}</span>
      </div>}</div>
    </form>
  </div>
}

function App(){
  const [{page,x,done},set]=useState(readProgress);
  const [local,saveMode]=useState(true);
  const [modal,setModal]=useState<'R'|'source'|'reset'|'nav'>('source');
  const dialog=useRef<HTMLDialogElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  const s=summarize(dataFor(x)),entry=lesson.chapters[page];
  useEffect(()=>{try{localStorage.setItem(KEY,JSON.stringify({page,x,done}))}catch{saveMode(false)}},[page,x,done]);
  const go=(n:number)=>{
    dialog.current?.close();
    set(old=>({...old,page:n}));
    window.scrollTo(0,0);
    requestAnimationFrame(()=>heading.current?.focus({preventScroll:true}));
  };
  const change=(n:number)=>set(old=>({...old,x:n}));
  const mark=(i:number)=>set(old=>({...old,done:old.done.map((b,j)=>b||i===j)}));
  const showDialog=(m:typeof modal)=>{setModal(m);dialog.current?.showModal()};
  const completed=done.filter(Boolean).length;
  const nav=<nav aria-label="本节目录">{lesson.chapters.map(({label},i)=>
    <button onClick={()=>go(i)} key={label} aria-current={i===page?'step':undefined}><span className="order">{'0'+(i+1)}</span>{label}</button>)}</nav>;
  const progress=<div className="progress"><div><span>练习已答对</span><b>{completed} / 3</b></div>
    <progress max={3} value={completed} aria-label="答对题数"/><small>{local?'进度保存在此浏览器':'仅在本次打开时保留进度'}</small></div>;
  return <div className="app">
    <aside>
      <Logo/><div className="sideMain"><p className="subtle">生物统计学</p>
        <h2>描述性统计</h2><p className="sectionNumber">2.3　{lesson.title}</p>
        {nav}
      </div>
      <div className="sideFoot">{progress}<button className="ghost" onClick={()=>showDialog('reset')}><Icon name="refresh"/>重置样课</button></div>
    </aside>
    <div className="content">
      <header><button aria-label="打开目录" className="openNav" onClick={()=>showDialog('nav')}><Icon name="menu"/></button>
        <div className="crumb"><span>第 2 章</span><Icon name="right"/><b>{entry.label}</b></div>
        <div className="tools"><button className="ghost" onClick={()=>showDialog('source')}><Icon name="ref"/><span className="desktop">课件来源</span><span className="mobile">来源</span></button>
          {page!==3&&<button className="outline" onClick={()=>showDialog('R')}><Icon name="code"/>R 对照</button>}</div>
      </header>
      <main key={page}>
        <h1 ref={heading} tabIndex={-1}>{entry.heading}</h1>
        <p className="intro">{entry.intro}</p>
        {page===0?<Location s={s} change={change}/>:page===1?<Quartiles s={s} change={change}/>:page===2?<Spread s={s} change={change}/>:<Practice done={done} mark={mark} go={go}/>}
        <footer>
          {page>0?<button className="ghost" onClick={()=>go(page-1)}><Icon name="back"/>上一节</button>:<button className="source" onClick={()=>showDialog('source')}>第二章 · PDF 第 {entry.pages} 页</button>}
          {page<3?<button className="primary" onClick={()=>go(page+1)}>{lesson.chapters[page+1].label}<Icon name="arrow"/></button>:
            <span>本节已答对 {completed} / 3 题</span>}
        </footer>
      </main>
    </div>
    <dialog ref={dialog} aria-labelledby="dialogTitle" onClick={event=>{if(event.target===dialog.current)dialog.current.close()}}>
      <div className="dialogBody">
        <div className="dialogTitle"><h2 id="dialogTitle">{modal==='R'?'R 代码与输出':modal==='nav'?'Kstat · 本节目录':modal==='reset'?'重置这节样课？':'课件来源'}</h2>
          <button className="ghost" onClick={()=>dialog.current?.close()} aria-label="关闭"><Icon name="close"/></button></div>
        {modal==='R'?<RExamples page={page} s={s}/>:modal==='source'?<Sources page={page}/>:modal==='nav'?<>
          {nav}{progress}<button className="ghost" onClick={()=>setModal('reset')}><Icon name="refresh"/>重置样课</button></>:
          <><p>这会将第六个数恢复为 100，清除这三道题的答对记录，并回到第一节。</p>
            <div className="formActions"><button className="outline" onClick={()=>dialog.current?.close()}>保留进度</button>
              <button className="primary" onClick={()=>{set({page:0,x:ORIGINAL,done:questions.map(()=>false)});go(0)}}>确认重置</button></div></>}
      </div></dialog>
  </div>
}
createRoot(document.getElementById('root')!).render(<App/>);
