// Provide SPACE, DIR (new output) and SOURCE (review-loop folder).
const fs=await import('node:fs/promises'),{pathToFileURL}=await import('node:url');
const task=await taskSpace(SPACE),p=task.page('p1'),states=[],issues=[],notes=[];
await fs.mkdir(DIR);await fs.mkdir(DIR+'/frames');
const post=async n=>{const {data}=await p.cdp('Page.captureScreenshot',{format:'jpeg',quality:86,fromSurface:true});await fs.writeFile(DIR+'/frames/'+n+'.jpg',Buffer.from(data,'base64'))};
const scenes=['conduit-a','conduit-b','sankey-a','sankey-b','lightbox-a','lightbox-b','three-mask','profiles','rate-center','interval-arcs','objects'];
const studios=['studio-register','studio-handoff'].flatMap(n=>['object-theatre','field-notes','signal-room'].map(d=>n+'__'+d));
const classic=(await fs.readdir(SOURCE+'/classic/out')).filter(x=>x.endsWith('.html')).map(s=>s.slice(0,-5));
const save=()=>fs.writeFile(DIR+'/report.json',JSON.stringify({states,issues,notes},null,2));
await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
for(const [width,height] of [[1440,810],[390,844],[844,390]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
 for(const id of [...scenes,...studios,'red-fold-a','red-fold-b',...classic.slice(0,width===1440?8:1)]){
  const cl=classic.includes(id),sc=scenes.includes(id);
  await p.goto(pathToFileURL(SOURCE+(cl?'/classic/out/':'/showcase/v2-pro/')+id+'.html').href);
  const n=await p.evaluate(async()=>{await document.fonts.ready;return window.WinterScene?.count||window.__deck?.steps});
  if(!n){issues.push({id,width,why:'no player'});await post(id+'-'+width+'-empty');await save();continue}
  for(let j=0;j<n;j++){
   const r=await p.evaluate(async ({j,cl,sc})=>{
    const d=sc?WinterScene:__deck;
    d.go(j,{immediate:true});if(sc&&window.__deck?.settle)await __deck.settle();if(!sc)await d.settle(cl?1.45:undefined);
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const q=s=>document.querySelector(s),txt=document.body.innerText;
    const node=q('#stageWrap')||q('svg#art')||q('main#stage')||q('figure')||q('main')||document.body;
    const rect=node.getBoundingClientRect(),err=[];
    if(document.documentElement.scrollWidth>innerWidth+1)err.push('horizontal overflow');
    if(!txt.trim()||/NaN|Infinity|\bundefined\b/.test(txt))err.push('empty/invalid text');
    if(rect.width<20||rect.height<20)err.push('empty stage');
    const st=sc?d.index:(window.WinterStudio||window.WinterPerformance)?.state().at;
    if(sc&&(__deckSafe()?.moving||__deckSafe()?.animating))err.push('still moving');function __deckSafe(){return window.__deck?.state?.()}
    if(!cl&&st!==j)err.push('wrong beat '+st);
    if(cl&&d.issues().length)err.push(...d.issues().map(x=>JSON.stringify(x).slice(0,96)));
    const outside=[];
    for(const e of document.querySelectorAll('h1,h2,p,.wc-number,.wc-val,footer,#copy,#val,#explain,#headline,#point,.title')){
     const b=e.getBoundingClientRect();if(!b.width||!b.height||getComputedStyle(e).visibility==='hidden')continue;
     if(b.left<-2||b.top<-2||b.right>innerWidth+2||b.bottom>innerHeight+2)outside.push((e.id||e.className||e.tagName)+': '+e.innerText?.slice(0,20));
    }
    return {hash:location.hash,head:txt.slice(0,90),layout:document.body.dataset.layout,canvas:[...document.querySelectorAll('canvas')].map(c=>[c.width,c.height]),renderer:document.documentElement.dataset.renderer||q('#stageWrap')?.dataset.renderer,err,outside};
   },{j,cl,sc});
   const rec={id,width,j,...r};states.push(rec);
   if(r.err.length)issues.push(rec);if(r.outside.length)notes.push(rec);
   if((cl&&(id===classic[0]&&width===1440&&(j===0||states.at(-2).layout!==r.layout)))||sc||r.err.length||(!cl&&(j===0||j===n-1||j===4||j===5))||(r.outside.length&&!cl))await post(id+'-'+width+'-'+j);
  }
  await p.keyboard.press('ArrowLeft');
  const rev=await p.evaluate(()=>window.WinterScene?.index??(window.WinterStudio||window.WinterPerformance)?.state().at);
  if(!cl&&rev!==n-2)issues.push({id,width,why:'reverse '+rev+' expected '+(n-2)});
  await save();
 }
}
console.log({states:states.length,issues:issues.length,notes:notes.length,first:issues[0]});if(issues.length)throw Error('check legacy issues');
