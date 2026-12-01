#!/usr/bin/env node
// Build the interactive, fixed-axis rate-center layout from a brief, without network or application dependencies.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {amounts} from '../runtime/rate-center/model.mjs';

const rt=fileURLToPath(new URL('../runtime/rate-center/',import.meta.url));
const usage='node scripts/rate-center.mjs 简报.json --check | --out 新放映稿.html';
const jsonForPage=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');

export function buildRateCenter(input,output,{check=false}={}){
  const file=fs.statSync(input);
  if(!file.isFile()||file.size>256*1024)throw Error('输入必须是不超过 256 KiB 的 JSON 文件。');
  const brief=JSON.parse(fs.readFileSync(input,'utf8')), m=amounts(brief);
  const info={format:'winter-rate-center/v1',kind:'interactive-data-layout',stops:3,total:m.total,part:m.part,rate:m.rate,naive:m.naive,weights:m.weights};
  if(check)return info;
  if(!output||path.extname(output).toLowerCase()!=='.html'||path.resolve(output)===path.resolve(input))throw Error('需要与输入不同的新 .html 文件名。');
  const read=name=>fs.readFileSync(path.join(rt,name),'utf8');
  const slots={CSS:read('style.css'),DATA:jsonForPage(brief),JS:'const measureParts=('+amounts.toString()+');\n'+read('centroid.js')+'\n;\n'+read('player.js')};
  if(/<\/script\s*>/i.test(slots.JS)||/<\/style\s*>/i.test(slots.CSS))throw Error('模板内的脚本或样式含无效结束标记。');
  const template=read('page.html'),tokens=[...template.matchAll(/@@(CSS|DATA|JS)@@/g)].map(m=>m[1]);
  if(tokens.length!==3||new Set(tokens).size!==3)throw Error('模板插槽不完整。');
  const html=template.replace(/@@(CSS|DATA|JS)@@/g,(_,k)=>slots[k]);
  const target=path.resolve(output);fs.mkdirSync(path.dirname(target),{recursive:true});
  try{fs.writeFileSync(target,html,{encoding:'utf8',flag:'wx'});}
  catch(e){if(e.code==='EEXIST')throw Error('目标已存在；为保留原稿，请使用新的文件名。');throw e;}
  return {...info,path:target};
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const [input,mode,output,...extra]=process.argv.slice(2);
  try{
    if(input==='--help'&&!mode)console.log(usage);
    else if(input&&!extra.length&&((mode==='--check'&&!output)||(mode==='--out'&&output)))console.log(JSON.stringify(buildRateCenter(input,output,{check:mode==='--check'})));
    else throw Error(usage);
  }catch(e){console.error('比率重心构建失败：'+e.message);process.exitCode=1;}
}
