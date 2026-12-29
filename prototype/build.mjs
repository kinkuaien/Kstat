import { build } from 'esbuild';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('../', import.meta.url));
const read=file=>readFile(path.join(root,file),'utf8');
// A rebuild of the original lesson must never replace the full course.
const release='Kstat v0.1.0';
const directory=path.join(root,'.local','prototype',release);
const license=await Promise.all(['react','react-dom','scheduler','simple-statistics'].map(async name=>{
  const here='node_modules/'+name+'/';
  const version=JSON.parse(await read(here+'package.json')).version;
  return name+' '+version+'\n'+(await read(here+'LICENSE')).replaceAll('-->','-- >');
}));
const output=await build({entryPoints:[path.join(root,'prototype/src/main.tsx')],bundle:true,format:'iife',jsx:'automatic',minify:true,charset:'utf8',target:['safari16','chrome105'],write:false,legalComments:'none',define:{'process.env.NODE_ENV':'"production"'}});
const js=output.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html='<!doctype html>\n<html lang="zh-CN">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="theme-color" content="#f2f6f4">\n<title>'+release+' · 描述性统计样课</title>\n<style>'+await read('prototype/src/lesson.css')+'</style></head>\n<body><div id="root"></div><noscript>请在启用 JavaScript 的浏览器中打开样课。</noscript><script>'+js+'</script>\n<!--\n'+license.join('\n')+'\n--></body></html>\n';
await mkdir(directory,{recursive:true});
await writeFile(path.join(directory,release+'.html'),html);
console.log(release+' 已构建，单文件 '+Math.ceil(Buffer.byteLength(html)/1024)+' KiB。');
