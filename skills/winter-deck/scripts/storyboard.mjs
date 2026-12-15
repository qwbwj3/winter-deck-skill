#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {storyboardData} from './storyboard-art.mjs';
import {contactSheet,edgeSheet} from './storyboard-sheet.mjs';
import {reviewHTML} from './storyboard-view.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const safeKey=k=>/^(?:board\.html|contact\.svg|(?:edges|frames|sets)\/[0-9]{2,3}\.svg)$/.test(k);
const stampName='storyboard-build.json';
const baseLib=fileURLToPath(new URL('../assets/storyboard-motifs.json',import.meta.url));
const parse=f=>JSON.parse(fs.readFileSync(f,'utf8'));
export function loadBoard(file){
  const input=path.resolve(file),data=parse(input);
  const bank=fs.existsSync(baseLib)?parse(baseLib):{motifs:{}};
  return storyboardData({...data,motifs:{...bank.motifs,...data.motifs}},path.dirname(input));
}
function outputs(board){
  const m=new Map(); m.set('board.html',reviewHTML(board));m.set('contact.svg',contactSheet(board));
  for(const p of board.pages)m.set('frames/'+p.num+'.svg',p.frame.svg+'\n');
  for(const c of board.cuts)m.set('edges/'+c.num+'.svg',edgeSheet(c));
  // Keep the scrollable complete contact sheet. On long decks add balanced
  // print parts; don't leave a single miniature on the final sheet.
  const pages=board.pages.length;
  if(pages>12){
    const count=Math.ceil(pages/9);
    for(let i=0;i<count;i++){
     const part=board.pages.slice(Math.floor(i*pages/count),Math.floor((i+1)*pages/count));
     m.set('sets/'+String(i+1).padStart(2,'0')+'.svg',contactSheet({...board,pages:part},pages))
    }
  }
  return m;
}
function ensureSafeDestination(out,rel){
  if(!safeKey(rel)&&rel!==stampName)throw Error('未知写出路径：'+rel);
  let current=out;
  for(const part of rel.split('/')){
    current=path.join(current,part);const st=fs.lstatSync(current,{throwIfNoEntry:false});
    if(st?.isSymbolicLink())throw Error('输出目录或文件不能是符号链接：'+rel);
  }
  return path.join(out,...rel.split('/'));
}
export function buildBoard(input,destination){
  const board=loadBoard(input),out=path.resolve(destination),files=outputs(board);
  fs.mkdirSync(out,{recursive:true});
  if(fs.lstatSync(out).isSymbolicLink())throw Error('请使用实际输出目录，不通过符号链接');
  const stamp=ensureSafeDestination(out,stampName);
  let old={};if(fs.existsSync(stamp)){
    const d=parse(stamp);if(d.format!=='winter-deck-storyboard/v1'||!d.files||typeof d.files!=='object')throw Error('已有构建清单不是分镜板生成的，请换输出目录');old=d.files;
  }
  const wanted=Object.fromEntries([...files].map(([k,s])=>[k,digest(s)]));
  // Never silently overwrite an authored or hand-edited result. Validate every managed
  // path before touching any. Stale pages from larger boards are removed only when
  // their contents still match our previous manifest.
  const keys=[...new Set([...Object.keys(old),...files.keys()])];
  for(const k of keys){
    const file=ensureSafeDestination(out,k);if(!fs.existsSync(file))continue;
    if(!fs.statSync(file).isFile()||!Object.hasOwn(old,k)||digest(fs.readFileSync(file))!==old[k])throw Error('保留现有或已手改的文件：'+k+'；请输出到新目录');
  }
  for(const [k,s] of files){const file=ensureSafeDestination(out,k);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,s);}
  for(const k of Object.keys(old))if(!files.has(k)&&fs.existsSync(ensureSafeDestination(out,k)))fs.unlinkSync(ensureSafeDestination(out,k));
  fs.writeFileSync(stamp,JSON.stringify({format:'winter-deck-storyboard/v1',pages:board.pages.length,cuts:board.cuts.length,files:wanted},null,2)+'\n');
  return {pages:board.pages.length,cuts:board.cuts.length,output:path.join(out,'board.html')};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  try{
    const args=process.argv.slice(2);if(args.includes('--help')||!args.length){console.log('node storyboard.mjs <storyboard.json> --out <new-output-directory>\nnode storyboard.mjs <storyboard.json> --check');process.exit(args.length?0:1);}
    const [input,option,dir,...extra]=args;if(option==='--check'&&!dir){const b=loadBoard(input);console.log('校验通过：'+b.pages.length+' 页，'+b.cuts.length+' 道页界');}
    else if(option==='--out'&&dir&&!extra.length){const b=buildBoard(input,dir);console.log(b.pages+' 个主关键帧，'+b.cuts+' 道页界；离线审阅：'+b.output);}
    else throw Error('参数格式：<board.json> --out <目录> 或 --check');
  }catch(e){console.error('分镜构建未完成：'+e.message);process.exitCode=1;}
}
