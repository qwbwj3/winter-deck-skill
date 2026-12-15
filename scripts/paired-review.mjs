// Manual QA only: import from a trusted, local snapshot. Report which baseline was used.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import * as current from '../skills/winter-deck/scripts/edition.mjs';
import * as core from '../skills/winter-deck/runtime/edition/core.mjs';
const [base,out]=process.argv.slice(2);
if(!base||!out||fs.existsSync(out))throw Error('node scripts/paired-review.mjs <trusted annual.6 or RC2 repo> <new directory>');
const from=rel=>path.join(base,'skills','winter-deck',rel);
const prior=JSON.parse(fs.readFileSync(path.join(base,'package.json'))).version;
const names={'2.0.0-rc.2':'RC2','2.0.0-rc.2-annual.6':'annual.6'};
if(!Object.hasOwn(names,prior))throw Error('Expected the annual.6 or original RC2 snapshot');
const currentVersion=JSON.parse(fs.readFileSync(new URL('../package.json',import.meta.url))).version;
const source=await import(pathToFileURL(from('scripts/edition.mjs')));
const classic=await import(pathToFileURL(from('runtime/edition/core.mjs')));
fs.mkdirSync(path.join(out,'repair'),{recursive:true});
const items=[];
for(const [story,number,name,prompt,why] of [
 ['meeting',0,'会议排期','09:50 开 45 分钟的会，来得及吗？','客服 10:05 就有别的安排。先解释为什么只有 15 分钟，再看够开 45 分钟的时间。'],
 ['ocean',0,'球面航路','东京到洛杉矶，哪条路更短？','用同一对城市的两段里程回答问题；如何对准大圆平面，留在「依据」里。'],
 ['thursday',1,'工单复盘','这张单，顾客一共等了多久？','只看处理时间会漏掉排队。上台说出记录编号和两段时长，听众不需要认识投影轴。']
]){
 const original=JSON.parse(fs.readFileSync(from('examples/edition/'+story+'.json'))),page=original.pages[number];
 const brief={...original,pages:[page]};delete brief.cover;
 const entry={story,name,prompt,why,inputHash:createHash('sha256').update(JSON.stringify(brief)).digest('hex'),versions:[]};
 for(const [kitlib,player,tag] of [[source,classic,prior==='2.0.0-rc.2'?'rc2':'annual6'],[current,core,'annual']]){
   const {kit,makers}=await kitlib.makeKit([page.data.kind],['print']);
   const book=await kitlib.prepareBook(brief,makers),model=player.planEdition(brief,makers).models.get(page.id);
   const html=player.composeEdition(kit,book,'print'),file='repair/'+story+'-'+tag+'.html';
   const recovered=kitlib.extractEdition(html);
   if(JSON.stringify(recovered.pages)!==JSON.stringify(brief.pages))throw Error('source changed');
   entry.versions.push({file,version:player===core?currentVersion:prior,stops:model.stops.map(s=>({heading:s.title,copy:s.copy,metric:s.metric.value}))});
   fs.writeFileSync(path.join(out,file),html,{flag:'wx'});
 }
 items.push(entry);
}
const template=fs.readFileSync(new URL('./visual/pair.html',import.meta.url),'utf8');
fs.writeFileSync(path.join(out,'before-after.html'),template.replaceAll('BASE_VERSION',names[prior]).replaceAll('NEXT_VERSION',currentVersion.match(/annual\.\d+$/)?.[0]||'修订候选').replace('/*BOOKS*/',()=>JSON.stringify(items).replace(/</g,'\\u003c')),{flag:'wx'});
console.log(items.map(x=>[x.story,x.versions.map(v=>v.stops[1].copy)]));
