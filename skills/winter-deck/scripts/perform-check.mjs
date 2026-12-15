#!/usr/bin/env node
// Verify the actual clocked native DOM, including source-node identity and delayed count.
// Screenshots show the actual sampled instant; they do not imply an FPS or a visual score.
import {openDeck} from './playback-browser-session.mjs';
import fs from 'node:fs/promises';import path from 'node:path';import {createHash}from'node:crypto';
const args=process.argv.slice(2),help='node perform-check.mjs native.html --out <directory> [--shots]';
if(!args[0]||args[0]==='--help'){console.log(help);process.exit(args[0]?0:1);}
if(args[1]!=='--out'||!args[2]||args.slice(3).some(a=>a!=='--shots'))throw Error(help);
const file=path.resolve(args[0]),out=path.resolve(args[2]),shots=args.includes('--shots'),pause=ms=>new Promise(r=>setTimeout(r,ms));
await fs.mkdir(out,{recursive:true});
const sess=await openDeck(file),p=sess.page,report={sha256:createHash('sha256').update(await fs.readFile(file)).digest('hex'),cuts:[],stops:[],checks:[],issues:[]};
const check=(ok,n)=>{report.checks.push({name:n,ok:!!ok});if(!ok)report.issues.push(n)};
async function key(key){await p.send('Input.dispatchKeyEvent',{type:'keyDown',key,windowsVirtualKeyCode:key==='Escape'?27:0});await p.send('Input.dispatchKeyEvent',{type:'keyUp',key,windowsVirtualKeyCode:key==='Escape'?27:0});}
async function pic(name){if(!shots)return;const {data}=await p.send('Page.captureScreenshot',{format:'jpeg',quality:88});await fs.writeFile(path.join(out,name+'.jpg'),Buffer.from(data,'base64'));}
const ev=s=>p.evaluate(s),go=async n=>{await ev('__deck.go('+n+');__deck.settle()');await ev('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');};
const pre=`((lo)=>{const d=JSON.parse(document.getElementById('live-data').textContent),c=d.cuts[lo],pg=d.pages[lo],src=document.querySelector('[data-page="'+pg.id+'"]'),q=(r,k)=>r?.querySelector('[data-object="'+CSS.escape(k)+'"]'),act=q(src,c.source||''),leaves=[...(act?.querySelectorAll('[data-accordion-leaf]')||[])],ids=(c.records||[]).filter(r=>r.category===c.category).map(r=>r.id),cards=ids.map(id=>src.querySelector('[data-record-id="'+CSS.escape(id)+'"]'));
 const titles=cards.map(n=>n?.querySelector('[data-ticket-part=title]'));const carry=q(src,c.source||''),destRef=q(document.querySelector('[data-page="'+d.pages[lo+1].id+'"]'),c.target||'');
 const tr=window.__liveCheck={reading:true,samples:[],ids,units:leaves.length,initialAngle:Number(leaves[0]?.dataset.hingeAngle),sourceCardCount:cards.filter(Boolean).length};
 function round(n){return Math.round(n*1000)/1000}
 function sample(){
  if(!tr.reading)return;
  const state=WinterPerformance.state(),layer=document.getElementById('shot-layer'),now=performance.now(),result=document.querySelector('[data-page="'+d.pages[lo+1].id+'"] [data-object="'+CSS.escape(c.resultKey||'none')+'"]');
  if(state.phase==='shot' && state.cutType===c.type){const ls=[...layer.querySelectorAll('[data-accordion-leaf]')],cs=[...layer.querySelectorAll('[data-travelling-record]')],tip=layer.querySelector('[data-span-endpoint]'),numStyle=result?getComputedStyle(result):null;
  const item={t:round(state.progress),at:Math.round(now),kind:c.type};
  if(c.type==='unfold'){item.angles=ls.map(n=>round(Number(n.dataset.hingeAngle)));item.same=ls.length===leaves.length&&ls.every((n,i)=>n===leaves[i]);item.tip=tip?[+tip.dataset.x,+tip.dataset.y]:null;item.linked=ls.every((n,i)=>!i||ls[i-1].dataset.hingeEnd===n.dataset.hingeStart);}
  if(c.type==='count'){item.ids=cs.map(n=>n.dataset.travellingRecord);item.same=cs.length===cards.length&&cs.every((n,i)=>n===cards[i]&&n.querySelector('[data-ticket-part=title]')===titles[i]);item.boxes=cs.map(n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(round)});item.numberVisible=!!numStyle&&numStyle.visibility!=='hidden'&&Number(numStyle.opacity)>.02;}
  if(c.type==='carry'){item.same=!!carry&&layer.contains(carry);item.targetSame=!!destRef&&layer.contains(destRef);item.viaPhase=layer.querySelector('[data-live-via]')?.dataset.viaPhase||null;item.middleParts=layer.querySelector('[data-live-mid]')?.querySelectorAll('text,path,line,image').length||0;}
  tr.samples.push(item);}
  requestAnimationFrame(sample);
 }requestAnimationFrame(sample);
})`;
try{
 const d=await ev("JSON.parse(document.querySelector('#live-data').textContent)");report.title=d.title;report.pages=d.pages.length;report.steps=d.pages.reduce((n,x)=>n+x.steps.length,0);
 let base=0;
 for(let i=0;i<d.pages.length;i++){
  const pg=d.pages[i];for(let j=0;j<pg.steps.length;j++){await go(base+j);const actual=await ev(`(()=>{let s=WinterPerformance.state(),g=document.querySelector('[data-page="'+${JSON.stringify(pg.id)}+'"]');return{page:s.index,step:s.step,texts:[...g.querySelectorAll('text')].filter(e=>getComputedStyle(e).visibility!=='hidden').length,images:[...g.querySelectorAll('image')].map(k=>k.getAttribute('href')?.slice(0,10)),bound:document.documentElement.scrollWidth<=innerWidth+2}})()`);
  check(actual.page===i&&actual.step===j&&actual.texts>0&&actual.bound,'native stop '+(i+1)+'.'+(j+1));report.stops.push(actual);
  if(j===pg.steps.length-1)await pic('page-'+String(i+1).padStart(2,'0'));
  }
  base+=pg.steps.length;
 }
 base=0;
 for(let i=0;i<d.cuts.length;i++){
  const pg=d.pages[i],end=base+pg.steps.length-1,c=d.cuts[i];await go(end);await ev(pre+'('+i+')');await pic('cut-'+(i+1)+'-source');
  if(c.type==='count'&&c.sourceResultKeys?.length){
   const keys=JSON.stringify(c.sourceResultKeys),id=JSON.stringify(pg.id);
   check(await ev(`(()=>{const g=document.querySelector('[data-page="'+${id}+'"]');return ${keys}.every(k=>getComputedStyle(g.querySelector('[data-object="'+CSS.escape(k)+'"]')).visibility==='hidden')})()`),'source subtotal withheld before count at '+(i+1));
  }
  const start=Date.now();await key('ArrowRight');const dur=c.durationMs||1000;
  const marks=c.type==='cut'?[]:[.18,.48,.77,.90];const wall=[];
  for(const fraction of marks){await pause(Math.max(0,start+dur*fraction-Date.now()));const s=await ev('WinterPerformance.state()');wall.push({fraction,actual:s.progress});await pic('cut-'+(i+1)+'-'+Math.round(fraction*100));}
  await pause(Math.max(0,start+(c.type==='cut'?0:dur)+180-Date.now()));const settled=await ev('WinterPerformance.state()');await pic('cut-'+(i+1)+'-target');
  const q=await ev("window.__liveCheck.reading=false;window.__liveCheck");const ss=q.samples||[],e={from:i+1,to:i+2,type:c.type,durationMs:dur,samples:ss,wall,issues:[]};
  const test=(ok,label)=>{if(!ok){e.issues.push(label);report.issues.push(e.from+'→'+e.to+' '+label);}};
  test(settled.index===i+1&&settled.step===0&&settled.phase==='rest','land on next first stop');test(await ev('!document.querySelector("#shot-layer").children.length'),'no residual motion');
  if(c.type!=='cut'){test(ss.some(x=>x.t>.07&&x.t<.93),'real intermediate state observed');if(c.type==='carry'&&c.via){
    test(ss.some(x=>x.same&&x.t<.43),'original incoming object');test(ss.some(x=>x.targetSame&&x.t>.55),'original receiving object');
    test(ss.some(x=>x.middleParts>0&&x.viaPhase==='hold'),'native authored middle pose observed');
   }else test(ss.every(x=>x.same),'original shape/text/group retains identity');}
  if(c.type==='unfold'){const a=ss.find(x=>x.t>=.56&&x.t<.86);test(q.units>=2&&!!a&&a.angles.length===q.units,'individual measured leaves');test(ss.every(x=>x.linked),'joints have no gaps');test(!!a&&Math.abs(a.angles[0]-q.initialAngle)>4,'hinge angle changes rather than picture scale');}
  if(c.type==='count'){test(q.ids.length>0&&q.ids.length===q.sourceCardCount,'source IDs present');test(ss.every(x=>JSON.stringify(x.ids)===JSON.stringify(q.ids)),'only original chosen category travels');
   test(ss.some(x=>x.t>.65&&x.t<.82)&&ss.every(x=>x.t>=.82||!x.numberVisible),'numeric answer withheld until arrival');
   const landed=ss.find(x=>x.t>=.86&&x.numberVisible);test(!!landed,'numeral revealed after landing');}
  report.cuts.push(e);
  await key('ArrowLeft');await pause(c.type==='cut'?20:Math.min(200,dur*.15));const rev=await ev('WinterPerformance.state()');
  test(rev.index===i&&(c.type==='cut'||rev.phase==='shot'),'reverse boundary works');
  await key('ArrowRight');await ev('__deck.settle()');test(await ev("WinterPerformance.state().index==="+(i+1)+" && !document.querySelector('#shot-layer').children.length"),'reverse interruption cleans objects');
  base=end+1;
 }
 await go(0);await key('n');check(await ev("document.querySelector('#live-notes')?.open"),'notes');await key('Escape');check(await ev("!document.querySelector('dialog[open]')"),'close a dialog with Escape');
 const material=d.pages.findIndex(pg=>pg.material);
 if(material>=0){await ev('WinterPerformance.go('+material+',0)');await key('h');check(await ev("document.querySelector('#live-material')?.open&&document.querySelector('#material-text').value.length>0"),'offline class material');await key('Escape');}
 await go(0);await key('e');check(await ev("document.querySelector('#live-edit')?.open"),'edit dialog');
 if(await ev("!!document.querySelector('#live-edit')?.open")){
   const apply=await ev(`(()=>{const value=document.getElementById('live-text-value'),notes=document.getElementById('live-notes-value');
   if(!value||!notes)return false;const hasText=!value.disabled; if(hasText){value.value='本机校验副本';value.dispatchEvent(new Event('input',{bubbles:true}));}
   notes.value='讲稿校验 · 不写入源文件';document.querySelector('[data-action=apply]').click();return hasText;})()`);
   const copy=await ev("new DOMParser().parseFromString(WinterPerformance.serialize(),'text/html').querySelector('#live-data').textContent");
   const edited=JSON.parse(copy).pages[0];check(edited.notes==='讲稿校验 · 不写入源文件','serialized speaker note');if(apply)check(Object.values(edited.edits||{}).includes('本机校验副本'),'serialized native text');
 }
 await key('Escape');
 await p.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 const named=d.cuts.findIndex(c=>c.type!=='cut');if(named>=0){await ev('WinterPerformance.go('+named+','+(d.pages[named].steps.length-1)+')');await key('ArrowRight');check(await ev("WinterPerformance.state().phase==='rest'&&!document.querySelector('#shot-layer').children.length"),'reduced-motion goes directly to endpoint');}
 for(const [w,h]of [[390,844],[844,390]]){await p.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await go(0);check(await ev("document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector('[data-action=next]').getBoundingClientRect().right<=innerWidth+1"),'controls at '+w+'×'+h);}
 check(await ev("performance.getEntriesByType('resource').filter(e=>/^https?:/.test(e.name)).length===0"),'offline/no network resources');
 check(!sess.errors.length,'no runtime errors');
}finally{try{await sess.close()}finally{await fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));}}
console.log(report.pages+' pages, '+report.steps+' native stops, '+report.cuts.length+' actual boundaries, '+report.issues.length+' issues. '+out);
if(report.issues.length){console.error(report.issues.join('\n'));process.exitCode=1;}
