const fs=await import('node:fs/promises'),{pathToFileURL}=await import('node:url');
const task=await taskSpace(SPACE),p=task.page('p1'),states=[],issues=[];
const shoot=async name=>{const {data}=await p.cdp('Page.captureScreenshot',{format:'jpeg',quality:90,fromSurface:true});await fs.writeFile(DIR+'/'+name+'.jpg',Buffer.from(data,'base64'))};
for(const [width,height] of [[1440,810],[390,844],[844,390]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
 await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:width===1440?'no-preference':'reduce'}]});
 for(const dir of ['signal-room','object-theatre','field-notes']){
  await p.goto(pathToFileURL(DIR+'/'+dir+'.html').href);await p.waitForFunction(()=>!!window.WinterStudio);
  for(const n of [0,1,2,3,4,5,6,5,3,1,0]){
   const r=await p.evaluate(async n=>{
     const d=__deck;d.go(n);await d.settle();
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
     const numbers=[...document.querySelectorAll('.wd-sort-bin-count')].map(e=>+e.textContent);
     const bad=[];
     for(const el of document.querySelectorAll('.wd-sort-slip,.wd-sort-label,.wd-sort-title,.wd-sort-detail,.wd-sort-bin-count,.wd-sort-dest,.wd-sort-key,.wd-sort-head,.wd-sort-slip-title')){
       const q=el.getBoundingClientRect();if(q.top<-2||q.bottom>innerHeight+2||q.left<-2||q.right>innerWidth+2||el.scrollWidth>el.clientWidth+2)bad.push(el.className);
     }
     return {bad,numbers,item:document.querySelector('.wd-sort-slip')?.dataset.itemIndex,at:WinterStudio.state().at,parked:[...document.querySelectorAll('.wd-sort-parked')].map(e=>Number(e.dataset.itemIndex)).sort()};
   },n);
   const expected=[0,1,2,0,1].slice(0,n);if(n>0&&n<6){
    if([0,1,2].some(i=>r.numbers[i]!==expected.filter(x=>x===i).length))r.bad.push('counts');
    if(+r.item!==n-1||r.parked.length!==n-1||r.parked.some((j,i)=>j!==i))r.bad.push('identity');
   }
   const row={dir,width,n,...r};states.push(row);if(n!==r.at||r.bad.length)issues.push(row);
   if(n===3||n===5||r.bad.length)await shoot([dir,width,n].join('-'));
  }
  await fs.writeFile(DIR+'/report.json',JSON.stringify({issues,states},null,2));
 }
}
console.log({states:states.length,issues:issues.length,first:issues[0]});if(issues.length)throw Error('review dispatch');
