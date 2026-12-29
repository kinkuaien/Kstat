// 可选的本地验收。传入已安装 Playwright 的包目录可复用本机浏览器，不向学习端添加依赖。
import assert from 'node:assert/strict';
import path from 'node:path';
import {readFileSync, mkdirSync} from 'node:fs';
import {pathToFileURL,fileURLToPath} from 'node:url';
const {chromium,webkit}=await import(process.argv[2]?pathToFileURL(path.resolve(process.argv[2],'index.mjs')).href:'playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const title='Kstat v0.1.0';
const url=pathToFileURL(path.join(root,'outputs',title,title+'.html')).href;
const dest=process.env.KSTAT_SCREENSHOTS;
if(dest)mkdirSync(dest,{recursive:true});
const configs=[
  [webkit,1024,768,true,'tablet'],
  [webkit,1194,834,true,'wide'],
  [chromium,1440,900,false,'desktop'],
  [chromium,390,844,true,'narrow']
];
for(const [engine,width,height,touch,name] of configs){
  const browser=await engine.launch(engine===chromium?{headless:true,channel:'chrome'}:{headless:true});
  const errors=[],network=[];
  try{
    const ctx=await browser.newContext({offline:true,viewport:{width,height},hasTouch:touch,reducedMotion:'reduce'});
    const p=await ctx.newPage();
    p.setDefaultTimeout(4500);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
    const byButton=n=>p.getByRole('button',{name:n,exact:true});
    const activate=async locator=>touch?await locator.tap():await locator.click();
    const press=async n=>activate(byButton(n));
    const verify=async (css,text)=>assert.equal((await p.locator(css).first().textContent()).trim(),text,css+' in '+name);
    async function capture(id){
      const dims=await p.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth]);
      assert.ok(dims[0]<=dims[1]+1, name+' '+id+' viewport '+dims.join('/'));
      if(dest)await p.screenshot({path:path.join(dest,name+'-'+id+'.png'),fullPage:true});
    }
    async function go(n){
      if(width<=960)await press('打开目录');
      const sel=width<=960?'dialog nav button':'aside nav button';
      await activate(p.locator(sel).nth(n));
    }
    await p.goto(url);
    await verify('#mean','19.16667');
    await verify('#median','3.5');
    await capture('location');
    await press(width>740?'课件来源':'来源');
    assert.match(await p.locator('dialog').textContent(),/chp2\.slides/);
    await press('关闭');
    await press('对照 6');
    await verify('#mean','3.5');
    await activate(p.locator('summary'));
    assert.match(await p.locator('details').textContent(),/15 \+ 6 = 21/);
    await activate(p.locator('summary'));
    await press('设为 0');
    await verify('#median','2.5');
    await capture('lower');
    await p.locator('#last').press('ArrowRight');
    await verify('output','1');
    await p.locator('.plot>svg').evaluate(el=>el.scrollIntoView({block:'center'}));
    const pt=await p.locator('.plot>svg').evaluate(svg=>{
      const calc=x=>{const a=svg.createSVGPoint();a.x=47+5.21*x;a.y=75;const r=a.matrixTransform(svg.getScreenCTM());return [r.x,r.y]};
      return [calc(25),calc(76)];
    });
    if(touch)await p.touchscreen.tap(...pt[1]);
    else{
      await p.mouse.move(...pt[0]);await p.mouse.down();
      await p.mouse.move(...pt[1],{steps:12});await p.mouse.up();
    }
    await p.waitForFunction(()=>document.querySelector('output')?.textContent==='76');
    await verify('output','76');
    await press('R 对照');
    assert.match(await p.locator('dialog').textContent(),/5, 76\)/);
    await capture('rcode');
    await press('关闭');
    await press('原例 100');
    await go(1);await verify('#type2','2');await verify('#type7','2.25');
    await press('Q₂');await verify('#type2','3.5');await verify('#type7','3.5');
    await press('Q₃');await verify('#type2','5');await verify('#type7','4.75');
    await capture('quantiles');
    await go(2);await verify('#variance','1570.1667');
    await press('整个总体');await verify('#variance','1308.4722');
    await press('对照 6');await press('抽取的样本');
    await verify('#variance','3.5');
    await activate(p.locator('.bars button').first());
    assert.match(await p.locator('.term').textContent(),/6\.25/);
    await capture('spread');
    await go(3);
    await press('提交答案');await verify('.feedback b','还需要一个答案。');
    await p.locator('.numeric input').fill('11');
    await press('提交答案');
    assert.match(await p.locator('.feedback').textContent(),/全部六个数/);
    await press('查看完整解法');await press('重新作答');
    await p.locator('.numeric input').fill('６．０');await press('提交答案');
    await press('下一道未答对的题');
    await activate(p.getByRole('radio',{name:'5',exact:true}));await press('提交答案');
    assert.match(await p.locator('.feedback').textContent(),/默认插值/);
    await activate(p.getByRole('radio',{name:'4',exact:true}));await press('提交答案');
    await press('下一道未答对的题');
    await activate(p.getByRole('radio',{name:'4',exact:true}));await press('提交答案');
    await verify('.feedback b','三题都答对了。');
    await capture('exercise');
    await p.reload();
    const local=await p.locator('aside .progress small').textContent();
    if(!local.includes('本次')){
      await verify('aside .progress b','3 / 3');
      await go(0);await verify('output','6');
    }
    if(width<=960)await press('打开目录');
    await press('重置样课');
    await press('确认重置');
    await verify('aside .progress b','0 / 3');
    await verify('output','100');
    assert.deepEqual(errors,[]);
    assert.deepEqual(network,[]);
    console.log(engine.name(),browser.version(),width+'×'+height,local,'通过，无 HTTP 请求。');
  }finally{await browser.close()}
}
