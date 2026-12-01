#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {intersection} from '../runtime/three-mask/model.mjs';

const rt=fileURLToPath(new URL('../runtime/three-mask/',import.meta.url));
const usage='node scripts/three-mask.mjs 简报.json --check | --out 新放映稿.html [--force]';
const jsonForPage=value=>JSON.stringify(value).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');

export function buildThreeMask(input,output,{check=false,force=false}={}){
  const stat=fs.statSync(input);
  if(!stat.isFile()||stat.size>512*1024)throw Error('简报须是不超过 512 KiB 的 JSON 文件。');
  const brief=JSON.parse(fs.readFileSync(input,'utf8')), model=intersection(brief);
  const info={format:'winter-three-mask/v1',kind:'3d-camera-component',cameraChoreography:true,countsAs3D:true,stops:3,sizes:model.sizes,all:model.all,near:model.near,focus:brief.focus,missing:model.items.find(x=>x.id===brief.focus).missing};
  if(check)return info;
  if(!output||path.extname(output).toLowerCase()!=='.html'||path.resolve(input)===path.resolve(output))throw Error('须指定与输入不同的 .html 放映文件。');
  const read=name=>fs.readFileSync(path.join(rt,name),'utf8');
  const slots={CSS:read('style.css'),DATA:jsonForPage(brief),JS:'const registerModel=('+intersection.toString()+');\n'+read('register.js')+'\n;\n'+read('player.js')};
  const template=read('page.html'),tokens=[...template.matchAll(/@@(CSS|DATA|JS)@@/g)].map(m=>m[1]);
  if(tokens.length!==3||new Set(tokens).size!==3||/<\/script\s*>/i.test(slots.JS)||/<\/style\s*>/i.test(slots.CSS))throw Error('放映模板不完整。');
  const html=template.replace(/@@(CSS|DATA|JS)@@/g,(_,k)=>slots[k]),target=path.resolve(output);
  fs.mkdirSync(path.dirname(target),{recursive:true});
  if(force){
    // Rename rather than follow an existing symlink or truncate an in-use presentation.
    const tmp=path.join(path.dirname(target),'.three-mask-'+randomUUID()+'.tmp');
    fs.writeFileSync(tmp,html,{encoding:'utf8',flag:'wx'});
    try{fs.renameSync(tmp,target);}finally{fs.rmSync(tmp,{force:true});}
  }else{
    try{fs.writeFileSync(target,html,{encoding:'utf8',flag:'wx'});}
    catch(e){if(e.code==='EEXIST')throw Error('目标已存在；请指定新文件名，原放映稿已保留。');throw e;}
  }
  return {...info,path:target};
}

if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const [input,mode,output,flag,...extra]=process.argv.slice(2);
  try{
    if(input==='--help'&&!mode)console.log(usage);
    else if(input&&mode==='--check'&&output===undefined)console.log(JSON.stringify(buildThreeMask(input,null,{check:true})));
    else if(input&&mode==='--out'&&output&&!extra.length&&(flag===undefined||flag==='--force'))console.log(JSON.stringify(buildThreeMask(input,output,{force:flag==='--force'})));
    else throw Error(usage);
  }catch(error){console.error('三层透孔构建失败：'+error.message);process.exitCode=1;}
}
