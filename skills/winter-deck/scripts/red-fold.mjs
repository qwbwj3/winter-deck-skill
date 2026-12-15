#!/usr/bin/env node
// Red Fold's public authoring contract. Reuse the native performance compiler/player.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {studioImage} from './studio-schema.mjs';
import {buildPerformance} from './perform.mjs';
import {makeLead} from '../runtime/red-fold-11/lead.mjs';
import {makeTail} from '../runtime/red-fold-11/tail.mjs';
const must=(x,m)=>{if(!x)throw Error(m)},json=(path0,obj)=>fs.writeFileSync(path0,JSON.stringify(obj,null,2)+'\n'),isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
function validateRoot(b){
 must(isObj(b)&&b.version===1,'需要红折尺简报 version: 1');for(const k of Object.keys(b))must(['version','title','series','lead','tail'].includes(k),'未知顶层字段：'+k);
 for(const [k,lim]of [['title',65],['series',22]])must(typeof b[k]==='string'&&b[k].trim()&&[...b[k]].length<=lim&&!/[\x00-\x1f\x7f]/.test(b[k]),k+' 须为不超过 '+lim+' 字的单行文本');
 must(isObj(b.lead)&&isObj(b.tail),'缺少 lead 或 tail');
}
export function makeRedFold(b){
 validateRoot(b);const shared={title:b.title,series:b.series},parts=[makeLead(b.lead,shared),makeTail(b.tail,shared)];
 const flat=key=>parts.flatMap(part=>part[key]),board={title:b.title,subtitle:b.series,pages:flat('pages'),cuts:flat('boardCuts')},show={version:1,title:b.title,pages:flat('shows'),cuts:flat('cuts')};
 // The storyboard is a review surface in its own right. Arrive at
 // the first visible stop, not at the finished exercise or the grand
 // total. Keep transient questions in the stage art but off the print.
 for(const [i,p]of board.pages.entries()){
   const steps=show.pages[i].steps,previous=show.cuts[i-1],outgoing=show.cuts[i];
   const skip=new Set(outgoing?.sourceResultKeys||[]);
   function visit(nodes,entry,hidden){
    const keep=[];
    for(const n of nodes){
     if(entry&&(hidden.has(n.key)||skip.has(n.key)))continue;
     const k=entry?{...n,attrs:{...n.attrs}}:n;
     if(entry)delete k.liveOnly;
     else if(skip.has(k.key))k.liveOnly=true;
     if(n.children)k.children=visit(n.children,entry,hidden);
     keep.push(k)
    }
    return keep
   }
   if(steps.length>1&&previous){
    const first=steps[0],hidden=new Set([...steps.flatMap(s=>s.show||[]),...(first.hide||[])]);
    for(const x of first.show||[])hidden.delete(x);
    p.entry={nodes:visit(p.frame.nodes,true,hidden)}
   }
   if(skip.size)visit(p.frame.nodes,false,skip)
 }
 const seq=['unfold','carry','carry','carry','count','cut','carry','cut','carry','carry'];
 must(board.pages.length===11&&show.pages.length===11&&show.cuts.length===10&&board.cuts.length===10,'模板须包含完整11页和10道页界');
 must(show.pages.reduce((n,p)=>n+p.steps.length,0)===22&&seq.every((v,i)=>show.cuts[i].type===v),'模板的22个停点和镜头顺序不完整');
 return{board,show};
}
function stageInputs(board,b,base,stage){
 const inputs=path.join(stage,'inputs');fs.mkdirSync(inputs);const known=new Map();let bytes=0;
 function visit(obj){if(!isObj(obj))return;
  if(obj.tag==='image'){
   const ref=obj.attrs?.href;must(typeof ref==='string','素材槽需要文件名');if(!known.has(ref)){
    // Inspect size and real location before reading; reject non-project references.
    must(!/[\\\0]/.test(ref)&&!ref.split('/').some(c=>!c||c==='..'||c==='.')&&!/^[a-z][a-z\d+.\-]*:/i.test(ref),'素材须在简报目录下');const full=fs.realpathSync(path.resolve(base,ref)),rel=path.relative(fs.realpathSync(base),full);
    must(rel&&!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep),'素材越出简报目录');const st=fs.statSync(full);must(st.isFile()&&st.size<=8*1024*1024&&bytes+st.size<=24*1024*1024,'素材过大：单张≤8 MiB，合计≤24 MiB');
    const {data}=studioImage(ref,base);bytes+=data.length;const dest=path.join(inputs,ref);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,data);known.set(ref,'inputs/'+ref);
   }obj.attrs.href=known.get(ref);
  }
  for(const v of Object.values(obj))if(Array.isArray(v))v.forEach(visit);else if(isObj(v))visit(v);
 }
 visit(board);json(path.join(inputs,'brief.json'),b);return known.size;
}
export function buildRedFold(source,target,{check=false}={}){
 const st=fs.statSync(source);must(st.isFile()&&st.size<=256*1024,'简报须为不超过256 KiB的 JSON 文件');const b=JSON.parse(fs.readFileSync(source,'utf8')),{board,show}=makeRedFold(b);
 const out=check?null:path.resolve(target||'.');if(out){must(!fs.lstatSync(out,{throwIfNoEntry:false}),'输出目录已存在，为保护手工修改请使用新目录');fs.mkdirSync(path.dirname(out),{recursive:true});}
 const tmp=fs.mkdtempSync(path.join(out?path.dirname(out):os.tmpdir(),'.winter-red11-'));let keep=false;
 try{const count=stageInputs(board,b,path.dirname(path.resolve(source)),tmp),boardF=path.join(tmp,'board.json'),showF=path.join(tmp,'show.json');json(boardF,board);json(showF,show);
  const result=buildPerformance(boardF,showF,check?undefined:path.join(tmp,'presentation.html'),{check});
  if(out){must(!fs.lstatSync(out,{throwIfNoEntry:false}),'输出目录已被占用');fs.renameSync(tmp,out);keep=true;}
  return{format:'winter-red-fold-11/v1',pages:result.pages,steps:result.steps,cuts:result.cuts,images:count,...(out?{path:path.join(out,'presentation.html')}:{})};
 }finally{if(!keep)fs.rmSync(tmp,{recursive:true,force:true})}
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const [src,flag,out,...rest]=process.argv.slice(2),use='node red-fold.mjs brief.json --out NEW_DIRECTORY | --check';
 try{if(src==='--help')console.log(use);else{must(src&&!rest.length&&((flag==='--out'&&out)||(flag==='--check'&&!out)),use);console.log(JSON.stringify(buildRedFold(src,out,{check:flag==='--check'})));}}catch(e){console.error('红折尺构建失败：'+e.message);process.exitCode=1;}
}
