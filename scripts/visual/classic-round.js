// Existing Ego Space only. Reuse the product's measurements, not just CSS box checks.
const fs=await import('node:fs/promises'),{pathToFileURL}=await import('node:url');
const {inspectPage,inspectGpu,pngBrightness,stepFindings,pngEdges}=await import(pathToFileURL(CHECKS).href);
const task=await taskSpace(SPACE),p=task.page('p1'),states=[],issues=[],notes=[];
await fs.mkdir(DIR);await fs.mkdir(DIR+'/frames');
await p.cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:810,deviceScaleFactor:1,mobile:false});
await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
const shots=async(clip)=>Buffer.from((await p.cdp('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false,...(clip?{clip}:{})})).data,'base64');
for(const file of (await fs.readdir(SOURCE)).filter(f=>f.endsWith('.html'))){
 await p.goto(pathToFileURL(SOURCE+'/'+file).href);
 await p.waitForFunction(()=>!!window.__deck?.steps);
 const {n,style}=await p.evaluate(async()=>{await document.fonts.ready;return {n:__deck.steps,style:JSON.parse(document.querySelector('#style-presets').textContent)[0].id}});
 const gpu=await p.evaluate('('+inspectGpu.toString()+')()');
 let previous='';
 for(let i=0;i<n;i++){
  if(typeof FAST!=="undefined"&&FAST&&i>4&&i<95)continue;
  const state=await p.evaluate(async ([j,seconds])=>{const d=window.__deck;d.go(j);await d.settle(seconds);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return {layout:document.body.dataset.layout,title:document.querySelector('#title')?.innerText}},[i,typeof SETTLE==="number"?SETTLE:6]);
  const dom=await p.evaluate('('+inspectPage.toString()+')()');
  const png=await shots(),brightness=pngBrightness(png);
  if(!/^board|^cover|^gallery|^reading|^photo|^evidence/.test(state.layout)){
   const rs=dom.elements.filter(e=>['#eyebrow','#title','#body'].includes(e.key)||e.key.includes('.chip')).map(e=>e.rect).filter(x=>x.width>4);
   if(rs.length){
    const x=Math.max(0,Math.floor(Math.min(...rs.map(v=>v.left))-8)),y=Math.max(0,Math.floor(Math.min(...rs.map(v=>v.top))-8));
    const w=Math.min(1440,Math.ceil(Math.max(...rs.map(v=>v.right))+8))-x,h=Math.min(810,Math.ceil(Math.max(...rs.map(v=>v.bottom))+8))-y;
    const old=await p.evaluate(()=>{const el=document.querySelector('.copy');if(!el)return null;const was=el.style.visibility;el.style.visibility='hidden';return was});
    if(old!==null)try{dom.behindCopy=pngEdges(await shots({x,y,width:w,height:h,scale:1}),rs.map(r=>[r.left-x-8,r.top-y-8,r.right-x+8,r.bottom-y+8]))}
     finally{await p.evaluate(v=>document.querySelector('.copy').style.visibility=v,old)}
   }
  }
  const findings=stepFindings(dom,brightness,[],i+1);
  const item={style,i,...state,brightness:brightness.mean,contrast:dom.contrast?.length,behind:dom.behindCopy?.tileMax,findings};
  states.push(item);if(findings.some(f=>f.severity==='失败'))issues.push(item);else if(findings.length)notes.push(item);
  if(findings.length||state.layout!==previous||[1,2,3,96,99,102,105].includes(i)){
    const jpg=await p.cdp('Page.captureScreenshot',{format:'jpeg',quality:86,fromSurface:true});
    await fs.writeFile(DIR+'/frames/'+style+'-'+i+'.jpg',Buffer.from(jpg.data,'base64'));
  }
  previous=state.layout;
  if(i%12===0||i===n-1)await fs.writeFile(DIR+'/report.json',JSON.stringify({gpu,states,issues,notes}));
 }
}
console.log({states:states.length,issues:issues.length,notes:notes.length});if(issues.length)throw Error('review failed frames');
