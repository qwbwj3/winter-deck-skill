#!/usr/bin/env node
// Real-clock cuts only: sample every real boundary (last stop → first stop).
// This is navigation/visual evidence, not an automatic aesthetic score.
import {openDeck} from './playback-browser-session.mjs';
import {readEmbeddedJson} from './extract.mjs';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
const args=process.argv.slice(2),usage='node camera-audit.mjs deck.html --out directory [--shots] [--width 1280 --height 720]';
if(!args[0]||args[0]==='--help'){console.log(usage);process.exit(args[0]?0:1);}
const file=path.resolve(args[0]);let out,w=1280,h=720,shots=false;
for(let i=1;i<args.length;i++){if(args[i]==='--shots')shots=true;else if(args[i]==='--out')out=path.resolve(args[++i]);else if(args[i]==='--width')w=+args[++i];else if(args[i]==='--height')h=+args[++i];else throw Error(usage);}
if(!out||![w,h].every(n=>Number.isInteger(n)&&n>=240&&n<=4096))throw Error(usage);
const html=await readFile(file,'utf8'),deck=readEmbeddedJson(html,'slide-data');if(!deck.scenes)throw Error('Studio decks only.');
await mkdir(out,{recursive:true});
const report={title:deck.title,sha256:createHash('sha256').update(html).digest('hex'),width:w,height:h,edges:[],issues:[]};
const session=await openDeck(file),p=session.page;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function key(key){await p.send('Input.dispatchKeyEvent',{type:'keyDown',key});await p.send('Input.dispatchKeyEvent',{type:'keyUp',key});}
async function snap(name){if(!shots)return;const{data}=await p.send('Page.captureScreenshot',{format:'jpeg',quality:78});await writeFile(path.join(out,name+'.jpg'),Buffer.from(data,'base64'));}
const probe=`(()=>{const s=WinterStudio.state(),cam=window.WinterCamera?.state?.(),f=document.querySelector('[data-camera-flight]'),r=f?.getBoundingClientRect();
return {index:s.index,step:s.step,mode:cam?.mode||'baseline',active:!!cam?.active,reason:cam?.reason||'',identity:cam?.id||null,anchorFrom:cam?.sourceAnchor||null,anchorTo:cam?.targetAnchor||null,faces:f?[...f.querySelectorAll('[data-capture]')].map(n=>n.dataset.capture):[],rect:r?[r.x,r.y,r.width,r.height].map(Math.round):null,
shot:cam?.shot||null,imprint:document.querySelector('[data-printed-field]')?.dataset.printedField||null,units:[...document.querySelectorAll('[data-count-unit]')].map(u=>({name:u.dataset.itemLabel,index:u.dataset.itemIndex,endX:+u.dataset.endX,endWidth:+u.dataset.endWidth}))};})()`;
try{
 await p.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
 await p.evaluate("Promise.all([document.fonts.ready,new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))])");
 report.hasCamera=await p.evaluate("!!window.WinterCamera");
 let start=0;
 for(let j=0;j<deck.scenes.length-1;j++){
  const a=deck.scenes[j],b=deck.scenes[j+1],end=start+(a.items?.length||1)-1,src=a.continuity?.exit||a.continuity,dst=b.continuity;
  const expected=src?.id&&src.id===dst?.id?src.id:null;
  const e={from:j+1,to:j+2,kinds:[a.kind,b.kind],titles:[a.title,b.title],expected,samples:[]};report.edges.push(e);
  await p.evaluate('__deck.go('+end+');__deck.settle()');
  await p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  await snap((j+1)+'-before');
  const now=Date.now();await key('ArrowRight');
  for(const ms of [140,410,680,1120]){
   const delay=now+ms-Date.now();if(delay>0)await pause(delay);
   const data=await p.evaluate(probe);
   e.samples.push({elapsed:Date.now()-now,...data});if(ms===410||ms===1120){await snap((j+1)+(ms===410?'-during':'-after'));if(shots)e.samples.at(-1).captureReturnedAt=Date.now()-now;}
  }
  const early=e.samples.slice(0,3),late=e.samples.at(-1);
  if(late.index!==j+1||late.step!==0||late.active)report.issues.push('Bad landing: '+(j+1));
  if(report.hasCamera && expected && !early.some(s=>s.active&&s.identity===expected&&s.rect&&s.faces.length>=2))report.issues.push('Missing authored handoff: '+(j+1)+' '+expected);
  if(early.some(s=>s.active&&s.mode==='tally')){
   const unit=early.find(s=>s.units.length)?.units||[];
   if(!unit.length||new Set(unit.map(u=>u.index)).size!==unit.length)report.issues.push('Tally lost or duplicated physical records: '+(j+1));
  }
  if(!expected && early.some(s=>s.active))report.issues.push('False handoff: '+(j+1));
  await key('ArrowLeft');const back=await p.evaluate(probe);e.reverse={index:back.index,step:back.step,mode:back.mode,active:back.active,identity:back.identity};
  if(back.index!==j||back.step!==(a.items?.length||1)-1)report.issues.push('Bad reverse: '+(j+1));
  if(report.hasCamera&&expected&&(!back.active||back.identity!==expected))report.issues.push('Missing reverse handoff: '+(j+1));
  await p.evaluate('__deck.settle()');start=end+1;
 }
 if(report.hasCamera){
  const j=report.edges.findIndex(e=>e.expected);if(j>=0){
   const end=deck.scenes.slice(0,j+1).reduce((a,s)=>a+(s.items?.length||1),0)-1;
   await p.evaluate('__deck.go('+end+');__deck.settle()');await key('ArrowRight');await pause(60);await key('ArrowLeft');await pause(1100);
   const clean=await p.evaluate("({at:WinterStudio.state().at,left:document.querySelectorAll('.wd-camera,.wd-camera-masked,.wd-count-unit').length})");
   if(clean.at!==end||clean.left!==0)report.issues.push('Interrupted reverse left stale elements');
   await p.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
   await key('ArrowRight');const noMotion=await p.evaluate(probe);
   if(noMotion.active||noMotion.index!==j+1)report.issues.push('Reduced motion did not cut to correct destination');
   const anchor='#'+(j+1)+'.1';await p.evaluate("new Promise(resolve=>{if(location.hash==="+JSON.stringify(anchor)+")return resolve();addEventListener('hashchange',()=>requestAnimationFrame(resolve),{once:true});location.hash="+JSON.stringify(anchor)+"})");
   if(await p.evaluate("WinterStudio.state().index!=="+j+" || !!document.querySelector('.wd-camera')"))report.issues.push('Deep link did not settle at requested scene');
   report.controls={rapidReverse:clean,reduced:{index:noMotion.index,active:noMotion.active},hash:anchor};
  }
 }
 if(session.errors.length)report.issues.push(...session.errors.map(e=>e.text||'runtime error'));
}finally{try{await session.close();}finally{await writeFile(path.join(out,'camera.json'),JSON.stringify(report,null,2));}}
if(shots){
 const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let body='<h1>'+esc(deck.title)+'</h1><p>逐切实测：前页最后一步 → 约 410ms → 后页第一步。中间帧是实时采样，不代表整个动作。</p>';
 for(const e of report.edges){body+='<section><h2>'+e.from+' → '+e.to+'　'+esc(e.titles[1])+'</h2><p>'+e.kinds.join(' → ')+'　'+esc(e.samples[1].mode)+'　'+esc(e.samples[1].identity||'无共享物体')+'</p><div>'+['before','during','after'].map(k=>'<img loading="lazy" alt="'+k+'" src="'+e.from+'-'+k+'.jpg">').join('')+'</div></section>';}
 await writeFile(path.join(out,'index.html'),'<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name=viewport content="width=device-width, initial-scale=1"><title>逐切取样</title><style>body{background:#f2f0e9;color:#232a27;margin:5vw;font:16px/1.5 system-ui}h1{font-size:2.4em}section{border-top:1px solid #bbb;padding:1em 0}h2{margin:0}section div{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}img{width:100%}@media(max-width:650px){section div{grid-template-columns:1fr}}</style>'+body+'</html>');
}
console.log(report.edges.length+' boundaries, '+report.edges.filter(e=>e.samples.some(s=>s.active)).length+' observed camera handoffs, '+report.issues.length+' issues. '+path.join(out,'camera.json'));
if(report.issues.length){console.error(report.issues.join('\n'));process.exitCode=1;}
