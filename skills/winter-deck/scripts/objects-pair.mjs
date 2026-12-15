#!/usr/bin/env node
// Compile both from their briefs: never execute or embed arbitrary provided HTML.
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';
import {buildObjects} from './objects.mjs';
const file=n=>fileURLToPath(new URL('../runtime/objects/'+n,import.meta.url)),sha=v=>createHash('sha256').update(v).digest('hex');
const safe=v=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
export function buildObjectPair(left,right,out){
 if(!out||path.extname(out).toLowerCase()!=='.html')throw Error('需要 --out 放映.html');
 const target=path.resolve(out),stamp=target+'.winter-build.json',fmt='winter-object-pair/v1';
 for(const f of [target,stamp])if(fs.lstatSync(f,{throwIfNoEntry:false})?.isSymbolicLink())throw Error('不写入符号链接');
 let old=null;if(fs.existsSync(stamp)){old=JSON.parse(fs.readFileSync(stamp));if(old.format!==fmt)throw Error('无法识别的构建标记');}
 if(fs.existsSync(target)&&(!old||old.sha256!==sha(fs.readFileSync(target))))throw Error('保留已有或经手改的文件，请换输出名。');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'winter-object-pair-'));
 try{
  const arms=[left,right].map((brief,i)=>{
    const src=JSON.parse(fs.readFileSync(brief,'utf8')),f=path.join(tmp,i+'.html');if((src.mode||'combined')!=='combined')throw Error('完整动作对照需要两份 combined 样章。');
    buildObjects(brief,f);return {title:src.title,context:src.context,defaultCard:src.defaultCard??src.cards[0].id,cards:src.cards.map(c=>({id:c.id,title:c.title,source:c.source})),doc:fs.readFileSync(f,'utf8')};
  });
  const slots={DATA:safe(arms),CSS:fs.readFileSync(file('pair.css'),'utf8'),JS:fs.readFileSync(file('pair.js'),'utf8')};
  const html=fs.readFileSync(file('pair.html'),'utf8').replace(/@@(DATA|CSS|JS)@@/g,(_,k)=>slots[k]);
  fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,html);fs.writeFileSync(stamp,JSON.stringify({format:fmt,sha256:sha(html)},null,2)+'\n');
  return{path:target,samples:arms.length,bytes:Buffer.byteLength(html)};
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const [a,b,m,out,...extra]=process.argv.slice(2);const use='node objects-pair.mjs left.json right.json --out pair.html';
 try{if(a==='--help')console.log(use);else if(!a||!b||m!=='--out'||!out||extra.length)throw Error(use);else console.log(JSON.stringify(buildObjectPair(a,b,out)));}catch(e){console.error(e.message);process.exitCode=1;}
}
