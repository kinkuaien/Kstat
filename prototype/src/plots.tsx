import {useState, useRef} from 'react';
import {dataFor, summarize, HIGH, LOW} from './stats.ts';

export type Stats=ReturnType<typeof summarize>;
export type Adjust={s:Stats,change:(value:number)=>void};
export function show(value:number,n=4) {
  return new Intl.NumberFormat('zh-CN',{maximumFractionDigits:n,useGrouping:false}).format(value).replace('-', '−');
}
function dec(value: number) { return show(value,5); }

export function Control({s,change}:Adjust) {
  const x=s.x[5];
  return <div className="control">
    <div className="controlTop">
      <label htmlFor="last">第六个数 <output htmlFor="last">{x}</output></label>
      <div className="presets" aria-label="切换数据">{[0,6,100].map(n=>
        <button key={n} aria-pressed={n===x} onClick={()=>change(n)}>{n===100?'原例 100':n===6?'对照 6':'设为 0'}</button>
      )}</div>
    </div>
    <div className="range"><span>0</span><input type="range" id="last" min={LOW} max={HIGH} step={1} value={x}
      onChange={e=>change(Number(e.target.value))} style={{backgroundSize:x+'% 4px, 100% 4px'}}/><span>100</span></div>
  </div>;
}

export function Ordered({s,active=[2,3]}:{s:Stats,active?:number[]}) {
  return <ol aria-label="从小到大排列" className="ordered">{s.ordered.map(({i,value},pos)=>
    <li key={i} className={(active.includes(pos)?'marked ':'')+(i===5?'moving':'')}><span>{value}</span>
      <small>第 {pos+1} 位</small>
    </li>)}</ol>;
}

const px=(x:number)=>47+x*5.21, py=(v:number)=>218-9.15*v;
const all=Array.from({length:101},(_,i)=>summarize(dataFor(i)));
const curve=(field:'med'|'avg')=>all.map((row,i)=> (i?'L':'M')+px(i)+','+py(row[field])).join(' ');
const line=curve('avg'), middle=curve('med');
function LineChart({s,change}:Adjust) {
  const chart=useRef<SVGSVGElement | null>(null);
  const x=s.x[5], cx=px(x), left=cx>393;
  const move=(event:React.PointerEvent<SVGSVGElement>)=>{
    const svg=chart.current, ctm=svg?.getScreenCTM();
    if(!svg||!ctm)return;
    const pos=svg.createSVGPoint();
    pos.x=event.clientX;
    pos.y=event.clientY;
    change(Math.max(0,Math.min(100,Math.round((pos.matrixTransform(ctm.inverse()).x-47)/5.21))));
  };
  const pointer=(event:React.PointerEvent<SVGSVGElement>)=>{
    if(!event.isPrimary||event.button!==0)return;
    chart.current?.setPointerCapture(event.pointerId);
    move(event);
  };
  return <div className="plot">
    <div className="plotHeader"><b>统计量</b><span className="keys"><span className="key a">均值</span><span className="key b">中位数</span></span></div>
    <svg viewBox="0 0 600 255" ref={chart} role="img" aria-label={'第六个数为 '+x+'。均值 '+dec(s.avg)+'，中位数 '+dec(s.med)+'。可用下方滑块调整。'}
      onPointerDown={pointer} onPointerMove={event=>{if(event.isPrimary&&chart.current?.hasPointerCapture(event.pointerId))move(event)}}>
      <defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stopColor="#0d897c" stopOpacity=".13"/><stop offset="100%" stopColor="#0d897c" stopOpacity=".014"/>
      </linearGradient></defs>
      {[0,5,10,15,20].map(v=><g key={v}><text x="30" y={py(v)+5} textAnchor="end">{v}</text>
        <line className={v===0?'axis':'grid'} x1={px(0)} y1={py(v)} x2={px(100)} y2={py(v)}/></g>)}
      {[0,20,40,60,80,100].map(v=><text key={v} x={px(v)} y={242} textAnchor="middle">{v}</text>)}
      <path d={line+'L568,218 L47,218 Z'} fill="url(#fill)"/>
      <path d={line} fill="none" className="path mean"/>
      <path d={middle} fill="none" className="path median"/>
      <line x1={cx} x2={cx} y1={24} y2={218} stroke="#ac601c" strokeDasharray="4 4" strokeWidth="1.7"/>
      <g transform={'translate('+Math.max(58,Math.min(554,cx))+',15)'}>
        <rect x={-44} y={-14} width={88} height={27} rx="6" fill="#fff0da"/>
        <text x={0} y={5} textAnchor="middle" className="xval">x₆ = {x}</text>
      </g>
      <circle cx={cx} cy={py(s.avg)} r={10} fill="#fff" stroke="#087a70" strokeWidth="3"/>
      <circle cx={cx} cy={py(s.avg)} r={4} fill="#087a70"/>
      <rect x={cx-5} y={py(s.med)-5} width={10} height={10} rx={1} fill="#7044b1" stroke="#fff" strokeWidth="2" transform={'rotate(45 '+cx+' '+py(s.med)+')'}/>
      <text className="av" x={cx+(left?-19:19)} y={py(s.avg)+(x>81?57:left?-15:-42)} textAnchor={left?'end':'start'}>{dec(s.avg)}</text>
      <text className="md" x={cx+(left?-17:17)} y={py(s.med)+19} textAnchor={left?'end':'start'}>{dec(s.med)}</text>
    </svg>
    <div className="axisTitle">第六个数</div>
  </div>
}

function fraction(a:string,b:string) {
  return <span className="frac"><span>{a}</span><span>{b}</span></span>;
}
export function Location({s,change}:Adjust){
  const x=s.x[5],a=s.ordered[2].value,b=s.ordered[3].value;
  return <>
    <div className="split">
      <div className="figure"><LineChart s={s} change={change}/><Control s={s} change={change}/></div>
      <div className="reading">
        <section>
          <h2><span className="key a">均值</span><strong className="num av" id="mean">{dec(s.avg)}</strong></h2>
          <p>把所有观测值加起来，再除以个数。</p>
          <div className="equation">x̄ = {fraction('1 + 2 + 3 + 4 + 5 + '+x,'6')} = {fraction(String(s.sum),'6')}</div>
        </section>
        <section>
          <h2><span className="key b">中位数</span><strong className="num md" id="median">{dec(s.med)}</strong></h2>
          <p>从小到大排好，取中间两个数的平均。</p>
          <Ordered s={s}/>
          <div className="equation">M<sub>d</sub> = {fraction(a+' + '+b,'2')} = {dec(s.med)}</div>
        </section>
      </div>
    </div>
    <div className="note" role="status"><b>{x===100?'为什么均值变大了？':x===6?'此时，两者相等。':x>=4?'中位数保持在 3.5。':'中间两个数变了。'}</b>
      <span>{x===100?'从 6 改到 100，总和增加 94，均值就增加 94 ÷ 6 ≈ 15.67。中间仍是 3 和 4，所以中位数没动。':x===6?'总和为 21，均值和中位数都是 3.5。现在选“原例 100”，试着解释两条线为什么分开。':
      x>=4?'只要第六个数不小于 4，中间两位的值就是 3 和 4。每把第六个数增大 1，均值就增加 1/6。':
      '第六个数重新排进了前面。现在中间是 '+a+' 和 '+b+'，中位数也跟着变了。它对极端值不敏感，但也会随排序变化。'}</span>
    </div>
    <details><summary>分步看公式与符号</summary>
      <ol><li>xᵢ 表示第 i 个观测，n 表示观测总数。这里 n = 6，x₆ = {x}。</li>
        <li>求和符号 Σ 把各项相加。前五个数的和为 15，所以 Σxᵢ = 15 + {x} = {s.sum}。</li>
        <li>均值 x̄ = Σxᵢ / n = {s.sum} / 6 {s.sum%3===0?'=':'≈'} {dec(s.avg)}。计算全程保留精度，显示时最多保留五位小数。</li>
        <li>中位数 M<sub>d</sub> 由位置决定。偶数个取排序后中间两项的平均，奇数个直接取中间一项。</li></ol>
    </details>
  </>;
}

export function Quartiles({s,change}:Adjust) {
  const [which,setWhich]=useState(0);
  const p=[.25,.5,.75][which],np=p*6,h=1+5*p;
  const lo=Math.floor(h),a=s.ordered[lo-1].value,b=s.ordered[lo].value,
        chosen=Math.floor(np),val=s.type2[which],inter=s.type7[which];
  const indices=Number.isInteger(np)?[chosen-1,chosen]:[chosen];
  const q=['Q₁','Q₂','Q₃'];
  return <>
    <div className="split">
      <div className="figure quartile">
        <div className="plotHeader"><b>排序后的数据</b><div className="switch">{q.map((v,i)=>
          <button onClick={()=>setWhich(i)} key={v} aria-pressed={which===i}>{v}</button>)}</div></div>
        <Ordered s={s} active={indices}/>
        <div className="positions">
          <div><b>课件规则</b><span>取第 {indices.map(i=>i+1).join('、')} 位{indices.length>1?'的平均':''}</span></div>
          <div className="rankLine">{s.ordered.map((v,i)=><i className={indices.includes(i)?'lit':''} key={i}/>)}</div>
          <div><b>R 默认规则</b><span>在第 {lo} 与第 {lo+1} 位之间插值</span></div>
          <div className="rankLine alt">{s.ordered.map((v,i)=><i key={i}/>)}<i className="pos" style={{left:((h-1)/5*100)+'%'}}/></div>
        </div>
        <Control s={s} change={change}/>
      </div>
      <div className="reading">
        <section>
          <h2><span>课件式（2.8）</span><strong className="num av" id="type2">{val}</strong></h2>
          <p>p 表示分位比例。先算 n × p。</p>
          <div className="equation">6 × {p} = {np}</div>
          <p>{Number.isInteger(np)?'结果为整数，取第 '+chosen+'、'+(chosen+1)+' 个数的平均。':'结果不是整数，向下取整再加 1，取第 '+(chosen+1)+' 个数。'}</p>
        </section>
        <section>
          <h2><span>R 默认插值</span><strong className="num md" id="type7">{inter}</strong></h2>
          <p>先算位置 h = 1 + (n − 1) × p = {h}。从第 {lo} 位向右走两点间距的 {show((h-lo)*100)}%。</p>
          <div className="equation">{a} + {show(h-lo)} × ({b} − {a}) = {inter}</div>
        </section>
      </div>
    </div>
    <div className="note" role="status"><b>{val===inter?'这一次，两种方法一致。':'差异来自取值规则。'}</b>
      <span>{which===1?'六个数据的正中间在第 3 和第 4 个数之间。两种方法都取它们的平均。':'按课件做题时使用式（2.8）。查看 R 输出前先看 type 参数，type = 2 在本例复现课件规则，默认值是 7。'}</span></div>
    <details><summary>怎样理解四分位数？</summary><p>Q₁、Q₂、Q₃ 分别对应 25%、50%、75% 的分位位置。Q₂ 就是中位数。小样本里位置常落在两个观测之间，所以题目需要明确计算规则。图中各点按序号等距排列，间距不代表数值差。</p></details>
  </>;
}

export function Spread({s,change}:Adjust){
  const [sample,setSample]=useState(true);
  const [sel,setSel]=useState(5);
  const pieces=s.x.map(x=>(x-s.avg)**2),max=Math.max(...pieces);
  const v=(sample?s.s2!:s.varPop),sd=Math.sqrt(v),denom=sample?5:6;
  return <>
    <div className="split">
      <div className="figure spread">
        <div className="plotHeader"><b>各观测的离差平方</b><span>均值 {dec(s.avg)}</span></div>
        <div className="bars">{s.x.map((x,i)=>
          <button key={i} onClick={()=>setSel(i)} aria-label={'第 '+(i+1)+' 个观测 '+x+'，离差平方 '+show(pieces[i])} aria-pressed={sel===i}>
            <b>{x}</b><span><i style={{width:(pieces[i]/max*100)+'%'}}/></span><strong>{show(pieces[i])}</strong>
          </button>)}</div>
        <div className="term">第 {sel+1} 项　({s.x[sel]} − {dec(s.avg)})² ≈ {show(pieces[sel])}</div>
        <Control s={s} change={change}/>
      </div>
      <div className="reading variance">
        <div className="switch" aria-label="切换数据含义"><button aria-pressed={sample} onClick={()=>setSample(true)}>抽取的样本</button>
          <button aria-pressed={!sample} onClick={()=>setSample(false)}>整个总体</button></div>
        <section><h2><span>离差平方和</span><strong>{show(s.ss)}</strong></h2>
          <p>把六个离差平方相加，记为 SS。计算时使用未舍入的均值。</p></section>
        <section><h2><span>{sample?'样本':'总体'}方差</span><strong className="av" id="variance">{show(v)}</strong></h2>
          <div className="equation">{sample?'s²':'σ²'} = {fraction('SS',sample?'n − 1':'N')} ≈ {fraction(show(s.ss),String(denom))}</div></section>
        <section><h2><span>标准差</span><strong className="md" id="sd">{show(sd)}</strong></h2>
          <p>{sample?'s':'σ'} = √{sample?'s²':'σ²'} ≈ {show(sd)}。开平方，回到观测值的单位。</p></section>
      </div>
    </div>
    <div className="note" role="status"><b>{sample?'为什么除以 5？':'为什么除以 6？'}</b>
      <span>{sample?'用同一批样本算出均值后，六个离差的和必须为零。已知前五个，最后一个就确定了。用样本估计总体方差时，除以 n − 1。':'现在这六个数就是要描述的整个总体。总体方差是六个离差平方的平均数，分母是总体大小 N。'}</span></div>
    <details><summary>逐项核对计算</summary><table><thead><tr><th>序号</th><th>观测</th><th>离差</th><th>离差平方</th></tr></thead>
      <tbody>{s.x.map((x,i)=><tr key={i}><td>{i+1}</td><td>{x}</td><td>{show(x-s.avg)}</td><td>{show(pieces[i])}</td></tr>)}</tbody>
      <tfoot><tr><th>合计</th><td>{s.sum}</td><td>0</td><td>{show(s.ss)}</td></tr></tfoot></table></details>
  </>;
}
