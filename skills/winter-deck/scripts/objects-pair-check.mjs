#!/usr/bin/env node
import {openDeck} from './playback-browser-session.mjs';import fs from 'node:fs/promises';import path from 'node:path';import {createHash}from'node:crypto';
const [file,flag,out,...opt]=process.argv.slice(2);if(!file||file==='--help'){console.log('node objects-pair-check.mjs pair.html --out proofs [--shots]');process.exit(file?0:1);}if(flag!=='--out'||!out||opt.some(v=>v!=='--shots'))throw Error('Invalid arguments');
const s=await openDeck(file),p=s.page,ev=x=>p.evaluate(x),pause=ms=>new Promise(r=>setTimeout(r,ms));await fs.mkdir(out,{recursive:true});
const report={hash:createHash('sha256').update(await fs.readFile(file)).digest('hex'),checks:[],issues:[],motion:[]},ok=(b,n)=>{report.checks.push([n,!!b]);if(!b)report.issues.push(n)};
async function snap(n){if(opt.includes('--shots')){const {data}=await p.send('Page.captureScreenshot',{format:'jpeg',quality:88});await fs.writeFile(path.join(out,n+'.jpg'),Buffer.from(data,'base64'));}}
const key=async k=>{await p.send('Input.dispatchKeyEvent',{type:'keyDown',key:k,code:k});await p.send('Input.dispatchKeyEvent',{type:'keyUp',key:k,code:k})},rest=()=>ev('WinterPair.settle()');
try{
 const hashes=await ev("Array.from(document.querySelectorAll('iframe'),f=>f.contentDocument.getElementById('objects-code').textContent)");report.runtimeHashes=hashes.map(v=>createHash('sha256').update(v).digest('hex'));ok(report.runtimeHashes[0]===report.runtimeHashes[1],'exact same runtime in both compiled briefs');
 await ev('WinterPair.go(0,true)');await snap('pair-0');
 for(let stage=1;stage<=5;stage++){
  await key('ArrowRight');let m=false;for(let j=0;j<60;j++){const a=await ev('WinterPair.state()');if(a.every(q=>q.position>stage-.9&&q.position<stage-.1)){m=a;break;}if(a.every(q=>q.position>=stage))break;await pause(15);}
  ok(m&&Math.abs(m[0].position-m[1].position)<.15,'both actual players advance together '+stage);if(m)report.motion.push(m.map(x=>x.position));await rest();ok(await ev('WinterPair.state().every(q=>q.stage==='+stage+'&&!q.animating)'),'same resting stage '+stage);await snap('pair-'+stage);
 }
 await ev('WinterPair.go(0,true)');await ev('document.querySelector("[data-card-next]").click()');await rest();ok(await ev('WinterPair.state().map(x=>x.stage).join()==="1,0"'),'individual advancement');await ev('WinterPair.go(0,true)');
 const selected=await ev("(()=>{const e=document.querySelector('.local select');const to=(Number(e.value)+1)%e.options.length;e.value=String(to);e.dispatchEvent(new Event('change',{bubbles:true}));return [to,WinterPair.state()[0].card]})()");ok(selected[0]===selected[1],'switch original in its home slot');
 await p.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await pause(90);ok(await ev('document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector("#next").getBoundingClientRect().right<=innerWidth+1'),'portrait pair navigation');await snap('pair-mobile');
 await ev("document.querySelector('[data-zoom]').click()");ok(await ev("document.querySelector('#panes').dataset.only==='0'&&getComputedStyle(document.querySelectorAll('#panes section')[1]).display==='none'"),'inspect one pane');
 ok(!s.errors.length,'no browser error');
}finally{try{await s.close()}finally{await fs.writeFile(path.join(out,'pair.json'),JSON.stringify(report,null,2)+'\n');}}
console.log(report.checks.length+' comparison checks, '+report.issues.length+' issues');if(report.issues.length){console.error(report.issues);process.exitCode=1;}
