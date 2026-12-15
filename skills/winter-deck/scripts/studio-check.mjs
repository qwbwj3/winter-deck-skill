#!/usr/bin/env node
// Runs locally against the exported file; does not upload the deck or modify source.
import {comparisonText} from '../runtime/studio/comparison-text.mjs';
import {openDeck} from './playback-browser-session.mjs';
import {readEmbeddedJson} from './extract.mjs';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
const args=process.argv.slice(2);
if(!args[0] || args[0]==='--help'){
 console.log('node studio-check.mjs <deck.html> [--out dedicated-report-dir] [--shots] — desktop, portrait and low-height projector checks; screenshots optional.');process.exit(args[0]?0:1);
}
let out=path.resolve('out','studio-check',path.basename(args[0],'.html')),shots=false;
for(let i=1;i<args.length;i++){if(args[i]==='--out' && args[i+1])out=path.resolve(args[++i]);else if(args[i]==='--shots')shots=true;else throw Error('Unknown option: '+args[i]);}
const file=path.resolve(args[0]),source=readEmbeddedJson(await readFile(file,'utf8'),'slide-data');
if(!source.direction||!source.scenes)throw Error('This checker requires a Studio export. For Classic use snap.mjs --check.');
await mkdir(out,{recursive:true});
const report={direction:source.direction,views:[],navigation:[],issues:[]};
const session=await openDeck(file),p=session.page;
const verify=(cond,msg)=>{report.navigation.push({name:msg,pass:!!cond});if(!cond)report.issues.push(msg);};
async function key(key){await p.send('Input.dispatchKeyEvent',{type:'keyDown',key});await p.send('Input.dispatchKeyEvent',{type:'keyUp',key});}
try{
 for(const [w,h] of [[1440,900],[390,844],[844,390]]){
  await p.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  await p.evaluate("Promise.all([document.fonts.ready,new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))])");
  const steps=await p.evaluate('__deck.steps');const run={width:w,height:h,steps:[]};report.views.push(run);
  for(let i=0;i<steps;i++){
   await p.evaluate('__deck.go('+i+'); __deck.settle()'); await p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
   const obs=await p.evaluate(`(()=>{
    const s=WinterStudio.state(),st=document.querySelector('#stage'), root=st.querySelector('section'), title=st.querySelector('h1'), issues=[];
    if(!title?.innerText.trim())issues.push('missing title');
    if(document.documentElement.scrollWidth>innerWidth+1)issues.push('viewport horizontally overflowed');
    const sr=st.getBoundingClientRect();
    // Test glyph ink ranges, not the empty areas around freely composed pictures.
    const checks=st.querySelectorAll('h1,h2,.wa-body,.wa-detail,.wc-body,.wc-detail,.wc-label,.wc-val,.wc-focuslabel,.wc-number,.wd-sort-body,.wd-sort-label,.wd-sort-detail,.wd-sort-dest,.wd-sort-key');
    for(const e of checks){
     if(!e.innerText.trim()||!e.getClientRects().length)continue;
     const range=document.createRange();range.selectNodeContents(e);
     const box=range.getBoundingClientRect();
     if(box.width && (box.left<sr.left-2||box.right>sr.right+2||box.top<sr.top-2||box.bottom>sr.bottom+2))issues.push('offstage: '+e.innerText.slice(0,25));
    }
    for(const e of root?.querySelectorAll('img')||[])if(!e.complete||!e.naturalWidth)issues.push('unloaded image');
    if(root?.classList.contains('wd-sort')){
      const deck=JSON.parse(document.querySelector('#slide-data').textContent),scene=deck.scenes[s.index],item=scene.items[s.step];
      const card=root.querySelector('.wd-sort-slip'),tray=root.querySelector('.wd-sort-tray[data-active=true]');
      if(card?.dataset.itemLabel!==item.label||Number(tray?.dataset.bin)!==item.bin)issues.push('wrong physical record or destination');
      root.querySelectorAll('.wd-sort-bin-count').forEach((n,j)=>{if(+n.textContent!==scene.items.slice(0,s.step+1).filter(x=>x.bin===j).length)issues.push('wrong count at bin '+j);});
    }
    if(root?.classList.contains('wc')){
      const deck=JSON.parse(document.querySelector('#slide-data').textContent),items=deck.scenes[s.index].items,max=Math.max(...items.map(i=>i.value));
      const rows=[...st.querySelectorAll('.wc-row')];if(rows.length!==items.length)issues.push('lost data series');
      rows.forEach((r,j)=>{const track=r.querySelector('.wc-track').getBoundingClientRect(),bar=r.querySelector('.wc-bar').getBoundingClientRect();
       const common=rows[0].querySelector('.wc-track').getBoundingClientRect();
       if(Math.abs(track.left-common.left)>1||Math.abs(track.width-common.width)>1)issues.push('unequal scale across labels: '+items[j].label);
       if(Math.abs(bar.width-track.width*(max>0?items[j].value/max:0))>1)issues.push('wrong scaled length: '+items[j].label);});
    }
    const next=document.querySelector('[data-action=next]').getBoundingClientRect();if(next.right>innerWidth+1||next.bottom>innerHeight+1)issues.push('navigation offscreen');
    return {scene:s.index+1,step:s.step+1,at:s.at,title:title?.innerText,issues};
   })()`);
   run.steps.push(obs);if(obs.at!==i||obs.title!==comparisonText(source.scenes[obs.scene-1]).title)report.issues.push('wrong scene/heading at '+i);
   for(const msg of obs.issues)report.issues.push(w+'×'+h+' #'+obs.scene+'.'+obs.step+' '+msg);
   if(shots && (w===1440||obs.step===1)){const {data}=await p.send('Page.captureScreenshot',{format:'jpeg',quality:78});await writeFile(path.join(out,w+'-'+obs.scene+'-'+obs.step+'.jpg'),Buffer.from(data,'base64'));}
  }
 }
 await key('Home');await key('ArrowRight');await key('ArrowRight');await key('ArrowLeft');
 const steps=await p.evaluate('__deck.steps');verify(await p.evaluate('WinterStudio.state().at')===Math.max(0,Math.min(steps-1,2)-1),'rapid forward/back');
 await key('Home');await key('t');verify(await p.evaluate('WinterStudio.state().direction')===source.direction,'direction is fixed');
 if(source.scenes.length>1){
   await p.evaluate("new Promise(resolve=>{if(location.hash==='#2.1')return resolve();window.addEventListener('hashchange',()=>requestAnimationFrame(resolve),{once:true});location.hash='#2.1'})");
   verify(await p.evaluate('WinterStudio.state().index')===1,'deep link goes to scene 2');
   const a=await p.evaluate('WinterStudio.state().at');await p.evaluate("document.querySelector('[data-action=next]').click()");
   verify(await p.evaluate('WinterStudio.state().at')===Math.min(steps-1,a+1),'touch navigation button advances');
   await key('Home');
 }
 verify(await p.evaluate("performance.getEntriesByType('resource').filter(e=>/^https?:/.test(e.name)).length")===0,'file playback has no network resources');
 await key('n');verify(await p.evaluate('document.querySelector("#notes-dialog").open'),'notes open by keyboard');await key('n');
 await key('e');verify(await p.evaluate('document.querySelector("#edit-dialog").open'),'editor open');
 await p.evaluate(`document.querySelector('#edit-form [name=title]').value='现场测试标题';document.querySelector('[data-action=apply]').click()`);
 verify(await p.evaluate("document.querySelector('#stage h1')?.innerText")==='现场测试标题','edit reflected in presentation');
 const saved=await p.evaluate('WinterStudio.serialize()');
 verify(readEmbeddedJson(saved,'slide-data').scenes[0].title==='现场测试标题','saved HTML retains edited data');
 await p.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await key('End');await key('Home');await p.evaluate('new Promise(r=>requestAnimationFrame(r))');verify(await p.evaluate("!document.querySelector('#stage').getAnimations({subtree:true}).some(a=>a.playState==='running'&&a.effect.getComputedTiming().endTime>10)"),'reduced-motion settled');
 if(session.errors.length)report.issues.push(...session.errors.map(e=>'runtime: '+(e.exception?.description||e.text)));
}finally{try{await session.close();}finally{await writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));}}
console.log(report.direction+': '+report.views.map(v=>v.width+'×'+v.height+' / '+v.steps.length+' stops').join('; ')+', '+report.issues.length+' issues — '+path.join(out,'report.json'));
if(report.issues.length){console.error(report.issues.join('\n'));process.exitCode=1;}
