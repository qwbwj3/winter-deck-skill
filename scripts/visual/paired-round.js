// Compare the preview quotations against each actual player without reaching into a sandbox.
const fs=await import('node:fs/promises'),{pathToFileURL}=await import('node:url');
const task=await taskSpace(SPACE),p=task.page('p1'),rows=[],issues=[],refs=[];
await fs.mkdir(DIR);
const capture=async file=>{const {data}=await p.cdp('Page.captureScreenshot',{format:'jpeg',quality:90,fromSurface:true});await fs.writeFile(DIR+'/'+file+'.jpg',Buffer.from(data,'base64'))};
for(const [width,height] of [[1440,900],[390,844]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
 await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await p.goto(ENTRY);await p.waitForFunction(()=>document.querySelector('iframe')?.dataset.shown==='1.1');
 for(let i=0;i<3;i++){
  await p.click('nav button:nth-child('+(i+1)+')');
  for(const v of [1,0]){
   await p.click(v?'#new':'#old');
   for(const n of [1,2,1,0,1]){
    const current=await p.evaluate(()=>+document.querySelector('#step').textContent[0]-1);
    if(n!==current)await p.click(n>current?'#next':'#prev');
    await p.waitForFunction(n=>document.querySelector('iframe')?.dataset.shown==='1.'+n,n);
    const data=await p.evaluate(()=>{
      const a=document.querySelector('article.chosen'),r=document.querySelector('.box').getBoundingClientRect();
      return {url:document.querySelector('#full').href,heading:a.querySelector('h3').innerText,copy:a.querySelector('p').innerText,overflow:document.documentElement.scrollWidth>innerWidth+1||r.right>innerWidth+1||r.width<200};
    });
    const sample={i,v,n,width,...data};rows.push(sample);
    if(data.overflow)issues.push(sample);
    if(width===1440&&!refs.some(r=>r.url===data.url))refs.push(sample);
   }
   await capture([i,v,width].join('-'));
  }
 }
}
await p.cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:810,deviceScaleFactor:1,mobile:false});
const screens=[];
for(const {i,v,n,url,heading,copy} of refs){
 await p.goto(url);await p.waitForFunction(n=>window.WinterEdition?.current?.step===n&&WinterEdition.current.page===1,n);
 const r=await p.evaluate(()=>{const t=s=>document.querySelector(s).innerText;return {heading:t('.argument h2'),copy:t('.argument p'),reading:t('.largeRead b'),label:t('.largeRead span'),title:t('.study h1'),page:WinterEdition.data().pages[0]}});
 const {page,...screen}=r;const hash=(await import('node:crypto')).createHash('sha256').update(JSON.stringify(page)).digest('hex');
 if(heading!==r.heading||copy!==r.copy)issues.push({i,v,n,heading,copy,screen});
 if(v===0){const rev=screens.find(x=>x.i===i&&x.n===n&&x.v===1);if(!rev||rev.hash!==hash||rev.title!==screen.title||rev.reading!==screen.reading)issues.push({i,n,why:'comparison input or reading changed',rev,screen})}
 screens.push({i,v,n,...screen,hash});if(n===1)await capture(['native',i,v].join('-'));
}
await fs.writeFile(DIR+'/report.json',JSON.stringify({rows,issues,screens},null,2));
console.log({switches:rows.length,isolatedPages:screens.length,issues:issues.length,first:issues[0]});if(issues.length)throw Error('pair comparison failed');
