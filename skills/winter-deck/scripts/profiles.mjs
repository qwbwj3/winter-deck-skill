#!/usr/bin/env node
// Compile one data-authored profile comparison into a self-contained HTML.
import fs from 'node:fs';
import {profileParts,profileDecimal,profileNumber,profileGap,profileViews} from '../runtime/profiles/numbers.mjs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {escapeJsonForScript,readJsonBrief,renderHtmlTemplate} from './offline-html.mjs';
const runtime=fileURLToPath(new URL('../runtime/profiles/',import.meta.url));
const fail=m=>{throw Error(m)};
const dict=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function keys(o,list,n){if(!dict(o))fail(n+' 应为对象');for(const k of Object.keys(o))if(!list.includes(k))fail(n+' 未知字段：'+k)}
function text(v,n,max,multi=false){if(typeof v!=='string'||!v.trim()||v!==v.trim()||[...v].length>max||/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u2028\u2029]/u.test(v)||(!multi&&v.includes('\n'))||(multi&&v.split('\n').length>2))fail(n+' 需要不超过 '+max+' 字的非空文字');return v}
function arr(v,n,min,max){if(!Array.isArray(v)||v.length<min||v.length>max)fail(n+' 需要 '+min+'–'+max+' 项');return v}
function index(v,n,len){if(!Number.isInteger(v)||v<0||v>=len)fail(n+' 索引越界，应为 0–'+(len-1));return v}
function unique(v,n){if(new Set(v).size!==v.length)fail(n+' 不可重复');return v}
function num(v,n){if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>1e12||(v>0&&v<1e-12))fail(n+' 需要 0 或 [1e-12,1e12] 的有限数值：请按需换算单位');return v}
function url(v,n){text(v,n,2048);let u;try{u=new URL(v)}catch{fail(n+' 需要 HTTP(S) 来源网址')}if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!u.hostname)fail(n+' 网址不允许此协议或凭据');return u.href}
export function validateProfiles(b){
 keys(b,['version','title','context','topic','axes','xLabels','groups','focus','views','method','sources','xTicks','dynamic'],'brief');
 if(b.version!==1)fail('version 必须为 1');
 const title=text(b.title,'title',52),context=text(b.context,'context',100,true);
 keys(b.axes,['x','y','group','unit'],'axes');
 const axes=Object.fromEntries(['x','y','group','unit'].map(k=>[k,text(b.axes[k],'axes.'+k,k==='unit'?12:28)]));
 const xLabels=unique(arr(b.xLabels,'xLabels',6,48).map((x,i)=>text(x,'xLabels['+i+']',12)),'xLabels'),X=xLabels.length;
 const groups=arr(b.groups,'groups',3,10).map((g,i)=>{const key='groups['+i+']';keys(g,['name','values','tone','counts','n'],key);
  const r={name:text(g.name,key+'.name',12),values:arr(g.values,key+'.values',X,X).map((v,h)=>num(v,key+'.values['+h+']'))};
  if(g.tone!==undefined){if(!['cool','warm'].includes(g.tone))fail(key+'.tone 选 cool 或 warm');r.tone=g.tone}
  if((g.counts===undefined)!==(g.n===undefined))fail(key+'.counts 与 .n 须成对提供');
  if(g.n!==undefined){if(!Number.isSafeInteger(g.n)||g.n<=0)fail(key+'.n 必须是正整数分母');r.n=g.n;
   r.counts=arr(g.counts,key+'.counts',X,X).map((v,h)=>{if(!Number.isSafeInteger(v)||v<0||Math.abs(v/g.n-r.values[h])>1e-10*Math.max(1e-12,v/g.n))fail(key+'.counts 与 values × n 不符：'+h);return v})}
  return r;
 }); unique(groups.map(g=>g.name),'groups.name');
 keys(b.focus,['a','b','aPoints','bPoints','compare'],'focus');const F=b.focus;
 const [a,bg]=unique([index(F.a,'focus.a',groups.length),index(F.b,'focus.b',groups.length)],'focus.a/b');
 const pair=k=>unique(arr(F[k],k,2,2).map(x=>index(x,k,X)),k);
 const focus={a,b:bg,aPoints:pair('aPoints'),bPoints:pair('bPoints'),compare:index(F.compare,'focus.compare',X)};
 const supplied=b.views!==undefined;
 const views=supplied?arr(b.views,'views',4,4).map((v,i)=>text(v,'views['+i+']',180)):
   ['先看{{a}}和{{b}}。','{{a}}：{{aPeak}}','{{b}}：{{bPeak}}','{{at}}，{{a}} {{aValue}} {{unit}}，{{b}} {{bValue}} {{unit}}，相差 {{gap}} {{unit}}。'];
 const r={version:1,title,context,axes,xLabels,groups,focus,views};
 if(!supplied){r.dynamic=true;if(b.dynamic===false)r.views=profileViews(r)}
 if(b.dynamic!==undefined){
   if(typeof b.dynamic!=='boolean')fail('dynamic 必须为布尔值');
   r.dynamic=b.dynamic;
   if(r.dynamic)for(const line of views){
     const literal=line.replace(/\{\{(at|unit|gap|[ab](?:Peak|Top|Point[12]|Value)?)\}\}/g,'');
     if(/\{\{|\}\}/.test(literal))fail('views 未知读数或占位符不完整');
   }
 }
 if(b.xTicks!==undefined){r.xTicks=arr(b.xTicks,'xTicks',2,7).map(x=>index(x,'xTicks',X));if(r.xTicks.some((x,i)=>i&&x<=r.xTicks[i-1]))fail('xTicks 应依次递增')}
 if(b.topic!==undefined)r.topic=text(b.topic,'topic',44);
 if(b.method!==undefined)r.method=text(b.method,'method',720);
 if(b.sources!==undefined)r.sources=arr(b.sources,'sources',0,6).map((s,i)=>{keys(s,['label','url'],'sources['+i+']');return{label:text(s.label,'sources.label',80),url:url(s.url,'sources.url')}});
 // Fail at the point of construction instead of going blank on the projector.
 if(r.dynamic)profileViews(r);
 return r;
}
const digest=v=>createHash('sha256').update(v).digest('hex');
function noLink(f){if(fs.lstatSync(f,{throwIfNoEntry:false})?.isSymbolicLink())fail('不覆盖符号链接：'+f);}
export function buildProfiles(briefPath,outPath,{check=false}={}){
  const brief=validateProfiles(readJsonBrief(briefPath,512*1024,'简报须为不超过 512 KiB 的 JSON 文件。'));
  const info={format:'winter-profiles/v1',groups:brief.groups.length,samples:brief.xLabels.length,stops:4};
  if(check)return info;
  if(!outPath||path.extname(outPath).toLowerCase()!=='.html')fail('--out 需要一个 HTML 文件名。');
  const out=path.resolve(outPath),stamp=out+'.winter-build.json',stampFmt='winter-profiles-build/v1';
  if(out===path.resolve(briefPath)||stamp===path.resolve(briefPath))fail('不能覆盖输入简报。');
  fs.mkdirSync(path.dirname(out),{recursive:true});noLink(out);noLink(stamp);
  let old;if(fs.existsSync(stamp)){old=JSON.parse(fs.readFileSync(stamp,'utf8'));if(old.format!==stampFmt||!/^([0-9a-f]{64})$/.test(old.sha256))fail('目标旁的构建清单不属于本工具。');}
  if(fs.existsSync(out)&&(!old||digest(fs.readFileSync(out))!==old.sha256))fail('保留已有或已手工更改的 HTML；请换文件名。');
  const read=n=>fs.readFileSync(path.join(runtime,n),'utf8'),slots={DATA:escapeJsonForScript(brief),CSS:read('screen.css'),JS:read('scene.js')+'\n;\n(()=>{\n'+[profileParts,profileDecimal,profileNumber,profileGap,profileViews].map(f=>f.toString()).join('\n')+'\n'+read('player.js')+'\n})();'};
  const html=renderHtmlTemplate(read('shell.html'),slots,{scriptKeys:['JS'],styleKeys:['CSS']});const temp=fs.mkdtempSync(path.join(path.dirname(out),'.profiles-build-'));try{fs.writeFileSync(path.join(temp,'deck'),html);fs.writeFileSync(path.join(temp,'stamp'),JSON.stringify({format:stampFmt,sha256:digest(html)},null,2)+'\n');fs.renameSync(path.join(temp,'deck'),out);fs.renameSync(path.join(temp,'stamp'),stamp);}finally{fs.rmSync(temp,{recursive:true,force:true})}
  return {...info,path:out};
}
const usage='node scripts/profiles.mjs 简报.json --check | --out 放映.html';
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const [input,flag,out,...extra]=process.argv.slice(2);
  try{if(input==='--help')console.log(usage);else{if(!input||extra.length||!(flag==='--check'&&out===undefined||flag==='--out'&&out))fail(usage);console.log(JSON.stringify(buildProfiles(input,out,{check:flag==='--check'})));}}
  catch(e){console.error('分组峰线：'+e.message);process.exitCode=1;}
}
