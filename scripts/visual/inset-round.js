// Public player API + observable nested scene acknowledgments. No sandbox relaxation.
const fs=await import('node:fs/promises'),{pathToFileURL}=await import('node:url');
const {checks}=JSON.parse(await fs.readFile(DIR+'/builds.json','utf8')),states=[],issues=[];
await fs.mkdir(DIR+'/frames');const task=await taskSpace(SPACE),p=task.page('p1');
await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
const shot=async name=>{const {data}=await p.cdp('Page.captureScreenshot',{format:'jpeg',quality:86,fromSurface:true});await fs.writeFile(DIR+'/frames/'+name+'.jpg',Buffer.from(data,'base64'))};
for(const [width,height] of [[1440,810],[390,844],[844,390]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
 for(const {file,dir,beats} of checks){
  await p.goto(pathToFileURL(DIR+'/'+file).href);await p.waitForFunction(()=>!!window.WinterEdition);
  await p.evaluate(()=>{window.ack=[];window.bad=[];addEventListener('message',e=>{if(e.source!==document.querySelector('#inset')?.contentWindow)return;
   if(e.data?.wd==='tick')window.ack.push({...e.data,id:document.querySelector('#stage').dataset.id});
   if(e.data?.wd==='fault')window.bad.push('child fault')})});
  const reverse=[...beats.keys()].slice(0,-1).reverse().filter(n=>!beats[n+1]||beats[n].id!==beats[n+1].id||beats[n].step===0);
  for(const [pass,order] of Object.entries({forward:[...beats.keys()],back:reverse})){
   for(const n of order){
    const expect=beats[n];
    const r=await p.evaluate(async({n,expect,pass})=>{
     const d=WinterEdition;ack.length=0;
     if(n!==d.index){
      if(Math.abs(n-d.index)===1)document.dispatchEvent(new KeyboardEvent('keydown',{key:n>d.index?'ArrowRight':'ArrowLeft',bubbles:true,cancelable:true}));
      else d.go(n,true);
     }
     if((pass==='forward'&&expect.step===1)&&document.querySelector('#inset')){d.go(n+1,true);d.go(n-1,true);d.go(n,true)}
     let done=false;
     for(let k=0;k<110;k++){
       await new Promise(r=>requestAnimationFrame(r));
       if(d.ready&&!d.moving&&(!document.querySelector('#inset')||ack.at(-1)?.index===expect.step&&ack.at(-1)?.id===expect.id)&&d.index===n){done=true;break}
     }
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const el=document.querySelector('#inset');
     return {done,moving:d.moving,index:d.index,ack:ack.at(-1),errors:bad.slice(),title:el?.title,ready:d.ready,sandbox:el?.getAttribute('sandbox'),overflow:document.documentElement.scrollWidth>innerWidth+1};
    },{n,expect,pass});
    const record={width,dir,n,pass,expect,...r};states.push(record);
    const bad=r.moving||!r.done||r.index!==n||r.errors.length||r.overflow||!r.ready||r.sandbox&&r.sandbox!=='allow-scripts';
    if(bad)issues.push(record);
    if(bad||pass==='forward'&&expect.step===1)await shot([dir,width,expect.id,n,pass].join('-'));
    if(issues.length>6){await fs.writeFile(DIR+'/report.json',JSON.stringify({states,issues},null,2));throw Error(JSON.stringify(issues[0]))}
   }
  }
  await fs.writeFile(DIR+'/report.json',JSON.stringify({states,issues},null,2));
 }
}
console.log({states:states.length,issues:issues.length,first:issues[0]});if(issues.length)throw Error('inspect inset receipts');
