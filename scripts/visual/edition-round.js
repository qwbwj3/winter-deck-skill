// Run only in the dedicated task Space. Primary checks cover the book surface;
 // standalone interactions, graphic occlusion and mobile reading are separate reviews.
const task=await taskSpace(SPACE),p=task.page("p1"),fs=await import('node:fs/promises'),{pathToFileURL}=await import('node:url');
const root=pathToFileURL(DIR+'/').href,{checks}=JSON.parse(await fs.readFile(DIR+'/builds.json','utf8'));
const states=[],issues=[],dest=DIR+'/frames';await fs.mkdir(dest);
const photo=async name=>{const {data}=await p.cdp('Page.captureScreenshot',{format:'jpeg',quality:85,fromSurface:true});await fs.writeFile(dest+'/'+name+'.jpg',Buffer.from(data,'base64'))};
const viewports=typeof COMPACT!=='undefined'&&COMPACT?[[320,568]]:[[1440,810],[390,844],[844,390]];
for(const [w,h] of viewports){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<600});
 await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 for(const {file,count,id,dir,pages} of checks){
   await p.goto(root+file);await p.waitForFunction(()=>!!window.WinterEdition,undefined,{timeout:4000});
   for(let step=0;step<count;step++){
     const r=await p.evaluate(async n=>{
       const api=window.WinterEdition;api.go(n,true);await document.fonts.ready;
       for(let i=0;i<42;i++){await new Promise(r=>requestAnimationFrame(r));if(api.ready&&i>0)break}
       const stage=document.querySelector('#stage'),svg=stage.querySelector('svg.plate'),B=stage.getBoundingClientRect();
       const problem=[];
       if(!api.ready||api.index!==n)problem.push('not ready or wrong stop');
       if(stage.scrollWidth>stage.clientWidth+1||stage.scrollHeight>stage.clientHeight+1||document.documentElement.scrollWidth>innerWidth+1)problem.push('page overflow');
       const nodes=stage.querySelectorAll('h1,h2,p,.largeRead,li,button:not([hidden]),.coverFeet,figure,.stub,.citation');
       for(const el of nodes){const a=el.getBoundingClientRect();if(a.x<B.x-2||a.right>B.right+2||a.bottom>B.bottom+2||a.top<B.y-2)problem.push('outside: '+el.tagName+' '+el.innerText?.slice(0,18))}
       const vs=[...stage.querySelectorAll('svg.plate text')].filter(e=>+(e.getAttribute('opacity')??1)>.4);
       for(const [i,t] of vs.entries()){
         const a=t.getBoundingClientRect();
         if(a.left<-1||a.top<0||a.right>innerWidth+1||a.bottom>B.bottom+1)problem.push('clipped: '+t.textContent);
         for(const u of vs.slice(i+1)){const q=u.getBoundingClientRect();if(Math.min(q.right,a.right)-Math.max(q.x,a.x)>2&&Math.min(q.bottom,a.bottom)-Math.max(q.y,a.y)>2.5)problem.push('labels: '+t.textContent+' / '+u.textContent)}
       }
       if(svg&&(svg.getBoundingClientRect().width<120||svg.querySelectorAll('polygon,polyline').length<3))problem.push('empty geometry');
       return {direction:api.direction,pages:api.pages,count:api.count,step:n,current:api.current,cam:svg?.dataset.view,problem,inset:!!stage.querySelector('iframe')};
     },step);
     const record={id,dir,w,h,...r};states.push(record);
     if(count!==r.count||pages!==r.pages||r.direction!==dir||r.problem.length)issues.push(record);
     if((r.problem.length||(!r.inset&&[0,2,3,count-1].includes(step))))await photo([id,dir,w,step].join('-'));
   }
   for(const key of ['t','p','Shift+t','Shift+p'])await p.keyboard.press(key);
   const ok=await p.evaluate(({dir,count})=>WinterEdition.direction===dir&&WinterEdition.index===count-1,{dir,count});
   if(!ok)issues.push({id,w,dir,problem:'quick switch or displaced'});
   await p.keyboard.press('Home');await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowLeft');
   if(!await p.evaluate(()=>WinterEdition.index===0))issues.push({id,w,dir,problem:'reverse'});
   await fs.writeFile(DIR+'/actual.json',JSON.stringify({states,issues},null,2));
 }
}
console.log(JSON.stringify({states:states.length,issues:issues.length,first:issues.slice(0,2)}));if(issues.length)throw Error('Needs review; see actual.json');
