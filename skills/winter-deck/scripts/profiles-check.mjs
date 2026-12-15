#!/usr/bin/env node
import {openDeck} from './playback-browser-session.mjs';import fs from 'node:fs/promises';import path from 'node:path';import{createHash}from'node:crypto';
const [file,flag,dir,...extra]=process.argv.slice(2);if(!file||file==='--help'){console.log('node profiles-check.mjs offline.html --out proofs [--shots]');process.exit(file?0:1);}
if(flag!=='--out'||!dir||extra.some(s=>s!=='--shots'))throw Error('Use --out report-dir [--shots]');
const s=await openDeck(file),p=s.page,ev=t=>p.evaluate(t),sleep=t=>new Promise(r=>setTimeout(r,t));await fs.mkdir(dir,{recursive:true});
const report={sha256:createHash('sha256').update(await fs.readFile(file)).digest('hex'),checks:[],issues:[],overlay:{}},ok=(v,n)=>{report.checks.push([n,!!v]);if(!v)report.issues.push(n);};
const key=async k=>{await p.send('Input.dispatchKeyEvent',{type:'keyDown',key:k,code:k});await p.send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code:k});};
const snap=async n=>{if(extra.includes('--shots')){let {data}=await p.send('Page.captureScreenshot',{format:'jpeg',quality:88});await fs.writeFile(path.join(dir,n+'.jpg'),Buffer.from(data,'base64'));}};
const sample=()=>ev(`window.__profileNodes.map((n,i)=>({same:n===document.querySelector('[data-ridge-group="'+i+'"]'),xy:(n.getAttribute('d').match(/[-+]?(?:\\d*\\.)?\\d+(?:e[-+]?\\d+)?/gi)||[]).map(Number)}))`);
function fit(vals,screen){const x=vals.reduce((a,b)=>a+b)/vals.length,y=screen.reduce((a,b)=>a+b)/screen.length;const num=vals.reduce((a,b,i)=>a+(b-x)*(screen[i]-y),0),den=vals.reduce((a,b)=>a+(b-x)**2,0);let k=den?num/den:0;return{k,res:Math.max(...vals.map((v,i)=>Math.abs(screen[i]-(y+(v-x)*k))))};}
try{
 const d=await ev("JSON.parse(document.getElementById('profiles-data').textContent)"),N=d.xLabels.length,G=d.groups.length;
 await ev("window.__profileNodes=JSON.parse(document.getElementById('profiles-data').textContent).groups.map((g,i)=>document.querySelector('[data-ridge-group=\"'+i+'\"]'))");
 ok(await ev('__profileNodes.every(Boolean)'),'one native ridge per input group');
 let initial;
 for(let k=0;k<4;k++){
  if(k>0){await key('ArrowRight');let mid=false;for(let n=0;n<70;n++){const st=await ev('WinterProfiles.state()');if(st.position>k-.90&&st.position<k-.10){mid=true;break}if(st.position>=k)break;await sleep(15)}ok(mid,'observed continuous intermediate '+k);await ev('WinterProfiles.settle()');}
  const st=await ev('WinterProfiles.state()'),s0=await sample();ok(st.stop===k&&!st.moving&&s0.every(q=>q.same&&q.xy.length===2*N),'retains '+G+' × '+N+' plotted vertices at '+k);if(!k)initial=s0;await snap('stage-'+k);
 }
 const last=await sample(),a=last[d.focus.a].xy,b=last[d.focus.b].xy;
 const dx=Math.max(...Array.from({length:N},(_,i)=>Math.abs(a[i*2]-b[i*2]))),values=[...d.groups[d.focus.a].values,...d.groups[d.focus.b].values],yy=[...a.filter((_,i)=>i%2),...b.filter((_,i)=>i%2)],reg=fit(values,yy);
 report.overlay={maxXGap:dx,commonYResidual:reg.res,pxPerUnit:reg.k};ok(dx<.15&&reg.res<.15&&(new Set(values).size<=1||reg.k<0),'orthographic comparison uses the same x coordinates and y scale');
 ok(initial.some((q,i)=>q.xy.some((v,j)=>Math.abs(v-last[i].xy[j])>4)),'rotating reveals a different projection');
 await ev('WinterProfiles.go(0,{immediate:true});WinterProfiles.go(1)');await sleep(220);const pos=await ev('WinterProfiles.state().position');await key('ArrowLeft');const rev=await ev('WinterProfiles.state().position');await ev('WinterProfiles.settle()');ok(pos>0&&pos<1&&Math.abs(pos-rev)<.25&&await ev('WinterProfiles.state().stop===0'),'interrupt and reverse');
 await p.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await key('ArrowRight');ok(await ev('WinterProfiles.state().stop===1&&!WinterProfiles.state().moving'),'reduced motion');
 await p.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await sleep(150);ok(await ev('document.documentElement.scrollWidth<=innerWidth+1'),'portrait layout');await snap('portrait');
 ok(!await ev("performance.getEntriesByType('resource').some(e=>/^https?:/.test(e.name))")&&!s.errors.length,'offline without runtime errors');
}finally{try{await s.close()}finally{await fs.writeFile(path.join(dir,'profiles.json'),JSON.stringify(report,null,2)+'\n')}}
console.log(report.checks.length+' checks, '+report.issues.length+' issues');if(report.issues.length){console.error(report.issues);process.exitCode=1}
