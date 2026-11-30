#!/usr/bin/env node
import fs from 'node:fs';import path from 'node:path';import{fileURLToPath,pathToFileURL}from'node:url';import{createHash}from'node:crypto';
import{preparePerformance}from'./performance-schema.mjs';
const skill=fileURLToPath(new URL('..',import.meta.url)),runtime=path.join(skill,'runtime/performance');
const read=f=>fs.readFileSync(f,'utf8'),json=f=>JSON.parse(read(f)),safeJSON=v=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const sha=s=>createHash('sha256').update(s).digest('hex');
function bundles(dir){const files=(fs.existsSync(dir)?fs.readdirSync(dir,{withFileTypes:true}):[]).filter(e=>e.isFile()&&/^[a-z0-9-]+\.js$/.test(e.name)).map(e=>e.name).sort();return {names:files.map(n=>n.slice(0,-3)),body:files.map(n=>read(path.join(dir,n))).join('\n;\n')};}
export function buildPerformance(boardFile,showFile,target,{check=false}={}){
 const prepared=preparePerformance(json(boardFile),json(showFile),path.dirname(path.resolve(boardFile)),json(path.join(skill,'assets/storyboard-motifs.json')).motifs);
 const shots=bundles(path.join(runtime,'shots')),layouts=bundles(path.join(runtime,'layouts'));
 // One JS file may register both a specialized layout and a shot. Registry existence is
 // checked by the actual player too. Only code from the installed skill enters the bundle.
 const pluginCode=layouts.body+'\n;\n'+shots.body;
 for(const kind of new Set(prepared.cuts.map(c=>c.type).filter(t=>t!=='cut'))){
   if(!([...shots.names,...layouts.names].includes(kind)||pluginCode.includes('WinterLiveShots.'+kind)))throw Error('未安装镜头模块：'+kind);
 }
 for(const kind of new Set(prepared.pages.flatMap(p=>p.layouts.map(l=>l.type)))){
   const moduleFor={'ticket-bank':'count','accordion':'unfold'}[kind];
   if(!layouts.names.includes(kind)&&!shots.names.includes(moduleFor))throw Error('未安装版式模块：'+kind);
 }
 const note={pages:prepared.pages.length,steps:prepared.pages.reduce((n,p)=>n+p.steps.length,0),cuts:prepared.cuts.length};
 if(check)return note;
 if(!target)throw Error('需要 --out 目标.html');target=path.resolve(target);if(path.extname(target).toLowerCase()!=='.html')throw Error('--out 需为 .html 文件');
 const stamp=target+'.winter-build.json',noLink=f=>{if(fs.lstatSync(f,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('不写符号链接：'+f)};
 fs.mkdirSync(path.dirname(target),{recursive:true});noLink(target);noLink(stamp);
 if(fs.existsSync(stamp)){const meta=json(stamp);if(meta.format!=='winter-perform-build/v1')throw Error('不是本工具的构建清单');}
 if(fs.existsSync(target)&&(!fs.existsSync(stamp)||sha(fs.readFileSync(target))!==json(stamp).sha256))throw Error('保留已有或手工修改过的 HTML，请换输出文件名。');
 const source={'DATA':safeJSON(prepared),'CSS':read(path.join(runtime,'screen.css')),'JS':'window.WinterLiveShots=Object.create(null);window.WinterLiveLayouts=Object.create(null);\n'+pluginCode+'\n;\n'+read(path.join(runtime,'player.js'))};
 if(/<\/script\s*>/i.test(source.JS)||/<\/style\s*>/i.test(source.CSS))throw Error('安装包包含不安全的闭合标记');
 const result=read(path.join(runtime,'shell.html')).replace(/@@(DATA|CSS|JS)@@/g,(_,k)=>source[k]);
 fs.writeFileSync(target,result);fs.writeFileSync(stamp,JSON.stringify({format:'winter-perform-build/v1',sha256:sha(result),...note},null,2)+'\n');
 return {...note,path:target};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 let [a,b,flag,out,...extra]=process.argv.slice(2);const use='node perform.mjs board.json show.json --out presentation.html | --check';
 try{if(a==='--help'){console.log(use)}else if(!a||!b||extra.length||!(flag==='--check'&&!out||flag==='--out'&&out))throw Error(use);else console.log(JSON.stringify(buildPerformance(a,b,out,{check:flag==='--check'})));}catch(e){console.error('导演放映构建失败：'+e.message);process.exitCode=1;}
}
