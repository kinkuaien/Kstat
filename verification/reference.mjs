// npm test 使用已固化的 R 数值。npm run test:r -- /path/to/PriBioStatR 会重跑 R 并逐值复核。
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {mean, sampleVariance, variance} from 'simple-statistics'
import {summarize, dataFor} from '../prototype/src/stats.ts'
import pt from '@stdlib/stats-base-dists-t-cdf'
import qt from '@stdlib/stats-base-dists-t-quantile'
import pnorm from '@stdlib/stats-base-dists-normal-cdf'
import qnorm from '@stdlib/stats-base-dists-normal-quantile'
import pf from '@stdlib/stats-base-dists-f-cdf'
import pchisq from '@stdlib/stats-base-dists-chisquare-cdf'
import qchisq from '@stdlib/stats-base-dists-chisquare-quantile'
import dbinom from '@stdlib/stats-base-dists-binomial-pmf'
import gammainc from '@stdlib/math-base-special-gammainc'

const baseline = JSON.parse(readFileSync(new URL('r-baseline.json',import.meta.url),'utf8'))
const match = (key, values) => {
  const expected = baseline.values[key]
  assert.ok(expected, '没有 R 基准 '+key)
  assert.equal(values.length, expected.length, key)
  values.forEach((x,i)=>{
    const r=expected[i]
    // 非零尾概率必须保持相对精度。接近零的概率不能被绝对容差放过。
    const ok=Number.isFinite(x) && (r===0 ? Math.abs(x)<1e-12 : Math.abs((x-r)/r)<=1e-9)
    assert.ok(ok, key+'['+i+'] JS/重算='+x+' R='+r)
  })
}
if(process.argv[2]==='--R') {
  const root=process.argv[3] || process.env.PRIBIOSTAT_HOME
  assert.ok(root,'请设置 PRIBIOSTAT_HOME 或传入经版本核对的 PriBioStatR 源目录')
  const r=spawnSync('Rscript',['--vanilla',fileURLToPath(new URL('./reference.R',import.meta.url)),root],{encoding:'utf8'})
  assert.equal(r.status,0,r.error?.message||r.stderr)
  const [ver,...rows]=r.stdout.trim().split('\n')
  const seen=new Set()
  for (const line of rows) {
    const [k,v]=line.split('\t')
    assert.ok(!seen.has(k))
    seen.add(k)
    match(k,v.split(',').map(Number))
  }
  assert.equal(seen.size,Object.keys(baseline.values).length)
  console.log('R '+ver.split('\t')[1]+' 已重算并匹配 '+seen.size+' 组参考值')
}
for(let i=0;i<=100;i++){
  const s=summarize(dataFor(i))
  match('sample.'+i,[s.avg,s.med,s.s2,s.sd,s.type2[0],s.type2[2],s.type7[0],s.type7[2]])
}
const tests=new Map()
const add=(k,...args)=>tests.set(k,args)
const z=qnorm(.975,0,1)
const norm=x=>pnorm(x,0,1)
const pair=(mu,width)=>[mu-width,mu+width]
const series=(first,last,fn)=>Array.from({length:last-first+1},(_,i)=>fn(first+i))
const total=a=>a.reduce((m,x)=>m+x,0)
const s=summarize(dataFor(100))
add('2.position',s.avg,s.med,s.s2,s.sd,s.ss)
add('2.type2',...s.type2)
add('2.type7',...s.type7)
const dice=series(2,12,x=>(6-Math.abs(7-x))/36)
add('3.2',...dice)
add('3.3',total(dice.slice(0,7)))
const p=.0056, bound=Math.log(.05)/Math.log1p(-p)
add('3.4',1-dbinom(0,100,p)-dbinom(1,100,p),bound,Math.ceil(bound),...([533,534].map(n=>-Math.expm1(n*Math.log1p(-p)))))
add('3.5',1-1.56*Math.exp(-.56),Math.ceil(-Math.log(.05)/p))
const pop=series(0,9,x=>x),v=variance(pop)
add('4.replacement',mean(pop),v,Math.sqrt(v/5),Math.sqrt(v/20))
add('5.1',z,...pair(14.5,z/2))
add('5.2',qt(.975,15),...pair(9.27,qt(.975,15)*.35))
add('5.3',...pair(.04,z*Math.sqrt(.04*.96/1e4)))
add('5.4',...pair(.21,z*Math.sqrt(.21*.79/100)+.005))
const cad=sampleVariance([3.6,4.2,4.7,4.5,4.2,4,3.8,3.7])
add('5.5',cad,7*cad/qchisq(.975,7),7*cad/qchisq(.025,7))
add('6.tea',1/70,1/20,17/70)
const birth=(3.37-3.4)/.068
add('6.2',birth,qnorm(.05,0,1))
add('6.3',norm(birth),norm(-.441))
add('7.1',1.2,2*norm(-1.2))
const cz=11/18*Math.sqrt(10)
add('7.2',cz,norm(-cz))
const h=summarize([1.69,1.77,1.64,1.59,1.63,1.59,1.58,1.68,1.69,1.69])
const t=(h.avg-1.6)*Math.sqrt(10)/h.sd
add('7.4',h.avg,h.sd,t,9,pt(-t,9))
add('7.5',total(series(5,13,k=>dbinom(k,13,.2))))
add('7.8',-.375,norm(.375),total(series(78,100,k=>dbinom(k,100,.8))),norm(.625))
const chi=7*cad/.065
add('7.10',chi,2*gammainc(chi/2,3.5,true,true))
const b=10.6/Math.sqrt(15.64**2/32+12.08**2/48)
add('8.3',b,2*norm(-b))
const se=Math.sqrt((8*8.67+5*2.84)/13*(1/9+1/6))
const tc=2.81/se
add('8.5',se,tc,2*pt(-tc,13))
// 课件表 9.2 按列转置后的五组观测。以原表独立计算各平方和，不读取 R 的拟合量。
const ab=[[81.2,79.8,81.6,81.1,81.9],[75.1,77.3,76.8,75.5,78.1],[82.3,83.7,81.9,82.5,83.2],[79.8,80.5,78.9,81.2,79.4],[75.6,74.9,76.3,75.8,74]]
const all=ab.flat(),gm=mean(all),bt=total(ab.map(row=>row.length*(mean(row)-gm)**2))
const wi=total(ab.map(row=>sampleVariance(row)*(row.length-1))), f=(bt/4)/(wi/20)
add('9.ss',bt,wi,variance(all)*all.length,f,pf(1/f,20,4))
add('9.LSD',...([.975,.995].map(a=>qt(a,20)*Math.sqrt(wi/20*2/5))))
const raw=[1503,99],expected=[1201.5,400.5]
const x2=total(raw.map((v,i)=>(Math.abs(v-expected[i])-.5)**2/expected[i]))
add('13.1',x2,gammainc(x2/2,.5,true,true))
const peas=[315,101,108,32],targets=[9,3,3,1].map(x=>x*556/16)
const xp=total(peas.map((v,i)=>(v-targets[i])**2/targets[i]))
add('13.2',xp,3,1-pchisq(xp,3))
const et=[300*55/500,300*445/500,200*55/500,200*445/500]
const table=delta=>total([50,250,5,195].map((v,i)=>(Math.abs(v-et[i])-delta)**2/et[i]))
add('13.5',...et,...[.5,0].flatMap(delta=>[table(delta),1,gammainc(table(delta)/2,.5,true,true)]))
const signtest=(a,b,n0)=>[a,b,n0,2*total(series(0,Math.min(a,b),k=>dbinom(k,a+b,.5)))]
add('13.11',...signtest(3,7,0))
add('13.12',...signtest(2,12,1))
for (const [k,vals] of tests) match(k,vals)
console.log('样课 101 种输入 × 8 项指标，另有 '+tests.size+' 组计算与 R '+baseline.R+' 一致。')
console.log('例 13.1 右尾 '+tests.get('13.1')[1]+'，直接相减会得到 '+(1-pchisq(x2,1)))
