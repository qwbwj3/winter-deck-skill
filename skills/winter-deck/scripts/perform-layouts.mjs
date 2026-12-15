#!/usr/bin/env node
// Four data-authored layouts; every caller uses the same accordion and ticket-bank as a bespoke director board.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL}from'node:url';import {buildPerformance} from './perform.mjs';
import {compact} from '../runtime/performance/short-scenes.mjs';
const assert=(v,m)=>{if(!v)throw Error(m)};
const str=(v,p,max=90)=>{assert(typeof v==='string'&&v.trim()&&![...v].some(c=>c.charCodeAt(0)<32)&&[...v].length<=max,p+' 需要 1–'+max+' 个字符');return v;};
export function fromBrief(d){
 str(d.title,'title',48);const s=d.span,f=d.field,b=d.selection;
 assert(s&&f&&b,'需要 span/field/selection');assert(Number.isInteger(s.units)&&s.units>=2&&s.units<=16,'单位数为 2–16');
 assert(Array.isArray(s.labels)&&s.labels.length===s.units&&s.labels.every(x=>typeof x==='string'&&x.trim()&&x.length<=7),'每个单位需要一个短标签');
 for(const [o,keys]of [[s,['title','caption','unit','spanLabel','unknownLabel']],[f,['title','name','value','knownLabel','knownValue','caption']],[b,['title','category','caption','unit']]])for(const k of keys)str(o[k],k,['name','value','knownValue','knownLabel','category'].includes(k)?12:k==='unit'?4:k==='title'?16:44);
 const rec=b.records;assert(Array.isArray(rec)&&rec.length>=1&&rec.length<=6,'1–6 个真实独立项目');
 for(const r of rec){assert(/^[A-Za-z0-9_-]{1,16}$/.test(r.id),'使用简短唯一的项目 id');str(r.category,'category',10);str(r.title,'title',12);str(r.detail,'detail',17);}
 assert(new Set(rec.map(r=>r.id)).size===rec.length,'项目 id 不可重用');
 const selected=rec.filter(r=>r.category===b.category);assert(selected.length,'选中类别没有记录');
 const colors={ink:'#1C2625',paper:'#F3F0E7',accent:'#386B68',light:'#F4E9CD',...d.palette};assert(Object.values(colors).every(c=>/^#[\da-f]{6}$/i.test(c)),'只接受六位色值');
 if(d.series!==undefined)str(d.series,'series',40);
 return compact(d,colors);
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const [brief,flag,dest]=process.argv.slice(2);const usage='node perform-layouts.mjs <brief.json> --out <new-directory>';
 try{if(brief==='--help'){console.log(usage)}else{if(!brief||flag!=='--out'||!dest)throw Error(usage);const {board,show}=fromBrief(JSON.parse(fs.readFileSync(brief,'utf8')));
 const dir=path.resolve(dest);if(fs.existsSync(dir)&&fs.readdirSync(dir).length)throw Error('请提供新的空目录，保留已有作品');fs.mkdirSync(dir,{recursive:true});
 for(const [n,o]of Object.entries({board,show}))fs.writeFileSync(path.join(dir,n+'.json'),JSON.stringify(o,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(buildPerformance(path.join(dir,'board.json'),path.join(dir,'show.json'),path.join(dir,'presentation.html'))));}}
 catch(e){console.error(e.message);process.exitCode=1;}
}
