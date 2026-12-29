import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dataFor, summarize, courseQuantile, isAnswer} from '../prototype/src/stats.ts';
import {questions} from '../prototype/src/lesson.ts';

test('课件 26 页原始数据、排序和两种算法',()=>{
  const s = summarize(dataFor(100));
  assert.ok(Math.abs(s.avg - 115/6)<1e-12);
  assert.equal(s.med,3.5);
  assert.deepEqual(s.type2,[2,3.5,5]);
  assert.deepEqual(s.type7,[2.25,3.5,4.75]);
  assert.ok(Math.abs(s.s2-1570-1/6)<1e-10);
  assert.ok(Math.abs(s.sd-39.62532860010964)<1e-10);
});
test('从 6 到 100 再回到 0，不丢观测身份',()=>{
  const a = summarize(dataFor(6)), b = summarize(dataFor(100)), c = summarize(dataFor(0));
  assert.equal(a.avg,a.med);
  assert.ok(Math.abs((b.avg-a.avg)-94/6)<1e-12);
  assert.equal(c.med,2.5);
  assert.deepEqual(c.ordered.map(t=>t.i),[5,0,1,2,3,4]);
  assert.deepEqual(c.x,[1,2,3,4,5,0]);
  assert.deepEqual(summarize(dataFor(3)).ordered.map(t=>t.i),[0,1,2,5,3,4]);
});
test('全部拖动状态的均值、样本与总体方差恒等式',()=>{
  for(let i=0;i<=100;i++){
    const s=summarize(dataFor(i));
    assert.ok(Math.abs(s.avg-(i+15)/6)<1e-12);
    assert.equal(s.med, i<=2 ? 2.5 : i===3 ? 3 : 3.5);
    assert.ok(Math.abs(s.s2*5-s.ss)<1e-9);
    assert.ok(Math.abs(s.varPop*6-s.ss)<1e-9);
    assert.ok(Math.abs(s.sdPop**2-s.varPop)<1e-9);
  }
});
test('内部分位、端点、重复值、奇数个数据',()=>{
  const a=[3,2,1,7];
  assert.equal(courseQuantile(a,0),1);
  assert.equal(courseQuantile(a,1),7);
  assert.equal(courseQuantile(a,.25),1.5);
  assert.equal(courseQuantile(a,.5),2.5);
  assert.equal(courseQuantile(a,.75),5);
  assert.equal(courseQuantile([1,1,1,1],.3),1);
  assert.equal(courseQuantile([4,7,1],.5),4);
  assert.deepEqual(a,[3,2,1,7]);
});
test('单值不定义样本方差，常量方差为零',()=>{
  const only=summarize([4]);
  assert.equal(only.s2,null);
  assert.equal(only.sd,null);
  assert.equal(only.varPop,0);
  assert.deepEqual(only.type7,[4,4,4]);
  assert.equal(summarize([2,2,2]).sd,0);
});
test('无效数据、无穷大和越界参数会得到明确错误',()=>{
  for(const x of [[],[NaN],[Infinity,1],[1e308,-1e308]]) assert.throws(()=>summarize(x), RangeError);
  for(const q of [-.1,1.001,NaN,Infinity]) assert.throws(()=>courseQuantile([2],q), RangeError);
  for(const n of [101,-1,6.1,NaN,Infinity]) assert.throws(()=>dataFor(n),RangeError);
});
test('只接受有效十进制输入，允许全角字符和合理容差',()=>{
  for(const answer of ['  ６．０  ','6.0','+6','6.0000000001']) assert.ok(isAnswer(answer,6));
  for(const bad of ['',' ','1e0','0x0','NaN','Infinity', '6厘米','-','.', '0/0']) assert.equal(isAnswer(bad,0),false);
  assert.equal(isAnswer('6.001',6),false);
  assert.equal(isAnswer('0',0),true);
});
test('三道练习的正确选项、数据和错因一致',()=>{
  const [a,b,c]=questions;
  assert.equal(summarize(a.values).med,a.answer);
  assert.equal(summarize(a.values).avg,11);
  assert.equal(summarize(b.values).type2[0],Number(b.choices[b.answer]));
  assert.equal(summarize(c.values).ss,40);
  assert.equal(c.values.length-1,Number(c.choices[c.answer]));
  for(const q of [b,c]) q.choices.forEach((_,i)=>assert.equal(Boolean(q.mistakes[i]),i!==q.answer));
});
