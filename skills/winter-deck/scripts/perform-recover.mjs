#!/usr/bin/env node
// Merge only supported browser edits into the caller's exact source pair. Never execute saved HTML.
import fs from 'node:fs';import path from 'node:path';import{fileURLToPath,pathToFileURL}from'node:url';import{isDeepStrictEqual}from'node:util';
import{preparePerformance}from'./performance-schema.mjs';import{readEmbeddedJson}from'./extract.mjs';
const library=JSON.parse(fs.readFileSync(fileURLToPath(new URL('../assets/storyboard-motifs.json',import.meta.url)),'utf8')).motifs;
export function recoverPerformance(html,boardFile,showFile,out){
 const b=JSON.parse(fs.readFileSync(boardFile,'utf8')),show=JSON.parse(fs.readFileSync(showFile,'utf8')),base=path.dirname(path.resolve(boardFile));
 const saved=readEmbeddedJson(fs.readFileSync(html,'utf8'),'live-data'),orig=preparePerformance(b,show,base,library);
 // A change in vector layout, cuts, steps or ordering makes numeric text slots unsafe to merge.
 const stable=x=>{const c=JSON.parse(JSON.stringify(x));for(const p of c.pages||[]){delete p.edits;delete p.notes;}return c;};
 if(!isDeepStrictEqual(stable(orig),stable(saved)))throw Error('保存副本与给定导演源稿不一致，不能按序号合并。');
 for(let i=0;i<saved.pages.length;i++){
   if(typeof saved.pages[i].notes!=='string')throw Error('讲稿格式有误');
   if(saved.pages[i].notes)show.pages[i].notes=saved.pages[i].notes;else delete show.pages[i].notes;
   if(saved.pages[i].edits)show.pages[i].edits=saved.pages[i].edits;else delete show.pages[i].edits;
 }
 // Validates slot range, locked totals and the full performance schema before touching disk.
 const merged=preparePerformance(b,show,base,library);
 for(const [i,p]of merged.pages.entries())if(p.edits)show.pages[i].edits=p.edits;
 fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(show,null,2)+'\n',{flag:'wx'});return saved.pages.length;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){const [h,b,s,flag,f,...rest]=process.argv.slice(2);
 try{if(h==='--help')console.log('node perform-recover.mjs <saved.html> <board.json> <show.json> --out <new-show.json>');else {if(!h||!b||!s||flag!=='--out'||!f||rest.length)throw Error('请指定副本、原画面、原放映配置和新的输出 JSON');console.log('恢复 '+recoverPerformance(h,b,s,f)+' 页的文字与备注：'+f);}}catch(e){console.error(e.message);process.exitCode=1;}}
