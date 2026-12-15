#!/usr/bin/env node
// Real browser audit. Check screen-space geometry of the source pixels and persistent DOM,
// not the name of a transition, a CSS duration or the image's filename.
import {openDeck} from './playback-browser-session.mjs';import fs from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';
const [file,flag,out,...opts]=process.argv.slice(2);
if(!file||file==='--help'){console.log('node objects-check.mjs deck.html --out proofs [--shots]');process.exit(file?0:1);}
if(flag!=='--out'||!out||opts.some(v=>v!=='--shots'))throw Error('Use --out directory [--shots]');
const session=await openDeck(file),p=session.page,ev=s=>p.evaluate(s),delay=ms=>new Promise(r=>setTimeout(r,ms));
await fs.mkdir(out,{recursive:true});const full=await fs.readFile(file,'utf8'),report={fileHash:createHash('sha256').update(full).digest('hex'),codeHash:'',checks:[],issues:[],samples:[]};
function ok(v,n){report.checks.push({name:n,ok:!!v});if(!v)report.issues.push(n);}
const key=async k=>{await p.send('Input.dispatchKeyEvent',{type:'keyDown',key:k,code:k});await p.send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code:k});};
async function snap(n){if(!opts.includes('--shots'))return;const pic=await p.send('Page.captureScreenshot',{format:'jpeg',quality:88});await fs.writeFile(path.join(out,n+'.jpg'),Buffer.from(pic.data,'base64'));}
const prepare=`(()=>{
 const a=WinterObjects,data=JSON.parse(document.querySelector('#objects-data').textContent);window.__objs=data.cards.map(c=>document.querySelector('[data-card-id="'+CSS.escape(c.id)+'"]'));
 const pix=window.__imgs=__objs.map(n=>n.querySelector('image')),maxdiff=(a,b)=>Math.max(...a.map((x,j)=>Math.abs(x-b[j])));
 const rect=e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.right,r.bottom]};
 const dist=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y);
 window.__sample=()=>{const st=a.state(),c=data.cards[st.card],id=c.id,el=(key)=>document.querySelector('[data-'+key+'="'+CSS.escape(id)+'"]'),g=el('card-id'),im=el('image-id'),face=el('card-face'),slot=el('slot-id'),reg=document.querySelector('[data-object-scene]');let row={card:st.card,id,st:st.stage,t:st.position,reused:g===__objs[st.card]&&im===pix[st.card],face:rect(face),slot:rect(slot),exp:Number(reg.dataset.expanded||0),zoom:Number(reg.dataset.zoomProgress||0),cue:Number(reg.dataset.cueProgress||0),homeGap:maxdiff(rect(face),rect(slot))};
 if(im){const M=im.getScreenCTM(),pt=(x,y,m=M)=>new DOMPoint(x,y).matrixTransform(m),iw=im.width.baseVal.value,ih=im.height.baseVal.value,ori=pt(0,0),flat=pt(1,0);row.scale=dist(ori,flat);row.image=rect(im);
 if(c.focus){const [x,y,w,h]=c.focus.rect;const q=pt(x*iw,y*ih),z=pt((x+w)*iw,(y+h)*ih),mark=el('focus-id');const bb=[q.x,q.y,z.x,z.y];row.registerError=maxdiff(bb,rect(mark));const v=el('viewport-id'),clip=document.getElementById(v.getAttribute('clip-path').slice(5,-1)).querySelector('rect'),bx=clip.getBBox(),m=v.getScreenCTM(),aa=pt(bx.x,bx.y,m),zz=pt(bx.x+bx.width,bx.y+bx.height,m);row.inside=bb[0]>=aa.x-1&&bb[1]>=aa.y-1&&bb[2]<=zz.x+1&&bb[3]<=zz.y+1;row.roi=bb;row.aperture=[aa.x,aa.y,zz.x,zz.y];}}
 return row;};return data.cards.map(c=>c.id)})()`;
const diff=(a,b)=>Math.max(...a.map((n,i)=>Math.abs(n-b[i]))),state=()=>ev('WinterObjects.state()'),sm=()=>ev('__sample()'),rest=()=>ev('WinterObjects.settle()');
try{
 const ids=await ev(prepare),initial=await state(),stops=initial.stages,first=stops[0],last=stops.at(-1);report.mode=initial.mode;report.cards=ids;report.stops=stops;
 report.codeHash=createHash('sha256').update(await ev("document.getElementById('objects-code').textContent")).digest('hex');
 for(let order=0;order<ids.length;order++){
  const i=(initial.card+order)%ids.length;await ev('WinterObjects.select('+i+');WinterObjects.go('+first+',{immediate:true})');const before=await sm(),end={};
  for(let j=0;j<stops.length;j++){
   const k=stops[j];if(j>0){if(!order){const prev=stops[j-1];await key('ArrowRight');let mid=false;
    for(let t=0;t<70;t++){const x=await sm();if(x.t>prev+(k-prev)*.1&&x.t<k-(k-prev)*.1){mid=x;break;}if(x.t>=k)break;await delay(15)}
    ok(mid&&mid.reused,'observable original object in motion '+prev+'→'+k);if(mid){report.samples.push({...mid,transition:true});await snap('edge-'+prev+'-'+k);}await rest();}
    else await ev('WinterObjects.go('+k+',{immediate:true})');}
   const a=end[k]=await sm();report.samples.push(a);ok(a.id===ids[i]&&a.st===k&&a.reused,ids[i]+' is the original at '+k);if(!order)await snap('stage-'+k);
  }
  if(initial.mode!=='document'){ok(before.homeGap<1&&end[last].homeGap<1&&diff(before.face,end[last].face)<1,'same numbered home slot and geometry: '+ids[i]);ok(end[1].homeGap>12&&diff(before.face,end[1].face)>12,'physical departure: '+ids[i]);}
  if(initial.mode!=='cardset'){ok(end[3].registerError<1.2&&end[3].inside,'normalized original ROI measured on screen: '+ids[i]);ok(end[3].scale>=end[2].scale-.001,'detail never zooms out: '+ids[i]);ok(diff(end[2].image,end[4].image)<1&&end[4].cue<.01,'original whole image restored: '+ids[i]);}
  else ok(Object.values(end).every(x=>x.exp===0&&x.zoom===0),'no document invented for cardset');
 }
 if(initial.mode==='combined'){
  await ev('WinterObjects.go(2,{immediate:true});WinterObjects.go(3)');let inFlight;for(let i=0;i<45;i++){inFlight=await sm();if(inFlight.t>2.20)break;await delay(20);}
  await key('ArrowLeft');const rev=await sm();await rest();const back=await sm();
  ok(inFlight.t>2&&inFlight.t<3&&Math.abs(inFlight.t-rev.t)<.25&&back.t===2&&rev.reused,'interrupt zoom and reverse from current pose');
  // Sample the cue before the camera moves and again during enlargement.
  await ev('WinterObjects.go(2,{immediate:true});WinterObjects.go(3)');let marked=false,moved=false;
  for(let j=0;j<140;j++){const x=await sm();marked ||= x.cue>.12&&x.zoom<.01;moved ||= x.zoom>.3&&x.zoom<1&&x.registerError<1.2;if(x.t===3)break;await delay(14);}
  ok(marked&&moved,'source registration visible before its continuous camera zoom');
 }
 await p.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await ev('WinterObjects.go('+first+',{immediate:true})');await key('ArrowRight');ok(!((await state()).animating)&&(await state()).stage===stops[1],'reduced motion and one-step navigation');
 for(const [w,h]of [[390,844],[844,390]]){await p.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await ev('WinterObjects.go('+stops[Math.floor(stops.length/2)]+',{immediate:true})');await delay(150);ok(await ev('(()=>{let b=document.querySelector("#next").getBoundingClientRect();return b.width>0&&b.x>=-1&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1})()'),'controls at '+w+'×'+h);await snap('mobile-'+w);}
 ok(!await ev("performance.getEntriesByType('resource').some(e=>/^https?:/.test(e.name))"),'standalone issues no network requests');ok(!session.errors.length,'no runtime errors');
}finally{try{await session.close()}finally{await fs.writeFile(path.join(out,'objects.json'),JSON.stringify(report,null,2)+'\n');}}
console.log(report.mode,report.cards.length+' cards, '+report.checks.length+' checks, '+report.issues.length+' issues.');if(report.issues.length){console.error(report.issues);process.exitCode=1;}
