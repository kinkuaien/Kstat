import {readFileSync as read,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {lesson} from '../prototype/src/lesson.ts';
const file=name=>read(new URL('../'+name,import.meta.url),'utf8');
const json=name=>JSON.parse(file(name));
const course=json('planning/course-map.json');
const examples=json('planning/examples.json');
const reviews=json('planning/review.json');
const pilot=json('planning/pilot.json');
const ref=json('verification/r-baseline.json');
const pkg=json('package.json');
assert.equal(json('package-lock.json').version,pkg.version);
assert.equal(course.release, 'Kstat v'+pkg.version);
assert.match(file('CHANGELOG.md').split(/^## /m)[1], new RegExp('^'+course.release+' '+course.date));
const pad=(n,k)=>String(n).padStart(k,'0');
const ids=new Map(),units=new Set(),labels=new Set();
let groups=0,declared=0,blank=0,r=0,extra=0,only=0,self=0;
const sourceDir=process.argv[2];
if(sourceDir) {
  const found=readdirSync(sourceDir).filter(f=>!f.startsWith('.')&&/\.(pdf|ppt|pptx|key)$/i.test(f)).sort();
  assert.deepEqual(found,course.sources.map(f=>f.file).sort(),'原始课件目录有新增、移除或改名的文件，需核对范围');
}
assert.deepEqual(course.sources.map(f=>f.chapter),[1,2,3,4,5,6,7,8,9,10,11,13,14,null]);
for(const f of course.sources){
  if(sourceDir){
    const digest=createHash('sha256').update(read(join(sourceDir,f.file))).digest('hex');
    assert.equal(digest,f.sha256,f.file+' 已改变，请重新核对索引');
  }
  assert.equal(f.pages.length,f.pdfCount,f.file);
  declared+=f.declaredFrames;
  let end=0;
  f.units.forEach((u,i)=>{
    assert.equal(u.id,f.id+'-U'+pad(i+1,2));
    assert.ok(!units.has(u.id));
    units.add(u.id);
    assert.equal(u.start,end+1);
    assert.ok(u.end>=u.start&&u.end<=f.pdfCount);
    assert.ok(u.title&&u.interaction&&u.check&&u.feedback);
    end=u.end;
    for(let j=u.start;j<=end;j++) assert.equal(f.pages[j-1].unitId,u.id);
  });
  assert.equal(end,f.pdfCount);
  for(const row of f.sections)assert.ok(row.start>0&&row.end>=row.start&&row.end<=f.pdfCount);
  const printed=new Set();
  f.pages.forEach((p,i)=>{
    assert.equal(p.id,f.id+'-P'+pad(i+1,3));
    assert.equal(p.pdf,i+1);
    assert.ok(!ids.has(p.id)&&p.role&&p.focus&&p.section,p.id);
    ids.set(p.id,p);
    if(p.printed===null){blank++;assert.equal(p.steps,1)}
    else{
      const pages=f.pages.filter(q=>q.printed===p.printed);
      assert.equal(p.steps,pages.length);
      assert.equal(p.step,pages.indexOf(p)+1);
      assert.equal(p.pdf,pages[0].pdf+p.step-1);
      assert.ok(p.printed>=1&&p.printed<=f.declaredFrames);
      printed.add(p.printed);
      if(p.steps>1&&p.step===1){groups++;extra+=p.steps-1}
    }
    if(p.r==='R 命令')r++;
    if(p.role==='仅列提纲'){only++;assert.ok(p.bookSection)}
    if(p.role==='标注自学'){self++;assert.ok(p.bookSection)}
    for(const label of p.labels)if(label.startsWith('例'))labels.add(label.slice(1));
  });
  assert.equal(printed.size+f.pages.filter(p=>p.printed===null).length,f.declaredFrames);
}
assert.deepEqual([ids.size,units.size,groups,declared,blank,r,extra,only,self],[739,134,79,626,17,22,113,11,5]);
assert.equal(course.sources.flatMap(d=>d.sections).length,148);
const labelsByFile=new Set(course.sources.flatMap(d=>d.pages.flatMap(p=>p.labels.map(l=>d.id+'/'+l))));
assert.equal(labelsByFile.size,346);
assert.equal(examples.length,40);
assert.equal(examples.filter(e=>e.evidence==='R 与 JS').length,24);
assert.equal(examples.filter(e=>['R 复算','R 与 JS'].includes(e.evidence)).length,38);
assert.equal(Object.keys(ref.values).length,152);
assert.equal(pilot.length,18);
assert.equal(new Set(pilot.map(row=>row.id)).size,pilot.length);
for(const row of pilot)assert.ok(ids.has(row.page)&&row.id.startsWith(row.page+'-A')&&row.subject&&row.test&&row.target);
const chapter2=course.sources.find(d=>d.id==='C02');
assert.equal(chapter2.file,lesson.source);
function numbers(text){
  return text.split('、').flatMap(term=>{
    const [start,end]=term.split('–').map(Number);
    return end?Array.from({length:end-start+1},(_,i)=>i+start):[start];
  });
}
for(const chapter of lesson.chapters){
  const origin=chapter.origins.flatMap(([pdf,printed])=>{
    const pages=numbers(pdf);
    assert.deepEqual(pages.map(k=>chapter2.pages[k-1].printed),numbers(printed));
    return pages;
  });
  assert.deepEqual(origin,numbers(chapter.pages));
}
assert.equal(reviews.length,16);
assert.deepEqual(new Set(examples.map(e=>e.number)),labels);
for(const e of examples){
  const f=course.sources.find(a=>a.id===e.source);
  assert.ok(f.pages[e.start-1].labels.includes('例'+e.number));
  assert.ok(e.start<=e.end&&e.end<=f.pdfCount&&e.task&&e.method&&e.result&&e.note);
  if(e.key)assert.ok(ref.values[e.key].every(Number.isFinite));
  else assert.equal(e.evidence,'概念题');
}
assert.equal(new Set(reviews.map(d=>d.id)).size,reviews.length);
for(const d of reviews)assert.ok(d.pages.length&&d.pages.every(id=>ids.has(id))&&d.action&&d.evidence);
console.log(course.sources.length+' 份课件，'+ids.size+' 页，'+groups+' 组渐进展示，'+units.size+' 个单元，'+examples.length+' 道编号例题，'+reviews.length+' 条原页核对说明。');
if(sourceDir)console.log('14 份本地 PDF 的文件指纹全部相符。');
