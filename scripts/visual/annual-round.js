const fs=await import('node:fs/promises'),{pathToFileURL}=await import('node:url');
const {checks}=JSON.parse(await fs.readFile(DIR+'/builds.json','utf8')),stats=[],issues=[];
await fs.mkdir(DIR+'/screens');
const task=await taskSpace(SPACE),p=task.page('p1');
await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
for(const [width,height] of [[1440,810],[390,844],[844,390],[1024,768],[320,568]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
 for(const c of checks){
  await p.goto(pathToFileURL(DIR+'/'+c.file).href);await p.waitForFunction(()=>!!window.WinterEdition);
  for(let j=0;j<c.count;j++){
   const r=await p.evaluate(async j=>{
    const api=WinterEdition;api.go(j,true);await document.fonts.ready;
    const q=s=>document.querySelector(s),stage=q('#stage'),B=stage.getBoundingClientRect();
    const warn=[],seen=[],rect=e=>e.getBoundingClientRect();
    if(stage.scrollHeight>stage.clientHeight+1||stage.scrollWidth>stage.clientWidth+1)warn.push('overflow '+(stage.scrollHeight-stage.clientHeight));
    if(api.index!==j)warn.push('step');
    for(const el of stage.querySelectorAll('h1,p,.groupHead,.quantity,aside,.noteLeaf,.splitFoot,.folio,.strip,.workPair section>span,.coverFeet')){
     if(getComputedStyle(el).visibility==='hidden')continue;
     const b=rect(el),name=el.className?.baseVal||el.className||el.tagName;
     if(!b.width||!b.height||b.x<B.x-2||b.right>B.right+2||b.bottom>B.bottom+2||b.top<B.y-2)warn.push('outside '+name);
     if(el.matches('.strip')&&b.height<25)warn.push('small bar');
     if(el.matches('.quantity')&&el.scrollWidth>el.clientWidth+3)warn.push('number too wide');
     if(el.matches('.strip,.quantity,.groupHead,h1,aside,.folio,p,.splitFoot,.coverFeet,.workPair section>span')){
      for(const [other,n] of seen){const overlap=Math.min(b.bottom,other.bottom)-Math.max(b.top,other.top)>2&&Math.min(b.right,other.right)-Math.max(b.x,other.x)>2;if(overlap)warn.push('collision '+name+' / '+n)}
      seen.push([b,name]);
     }
    }
    return {current:api.current,dir:api.direction,kind:stage.className,warn};
   },j);
   const item={file:c.file,width,height,j,...r};stats.push(item);
   if(r.warn.length||c.dir!==r.dir)issues.push(item);
   if(r.warn.length||(['extreme','stack'].includes(c.id)&&[320,1440].includes(width))||((c.id==='support'&&c.venue==='review'||c.id==='design'&&c.venue==='stage')&&[1440,390].includes(width))){
    const {data}=await p.cdp('Page.captureScreenshot',{format:'jpeg',quality:84,fromSurface:true});
    await fs.writeFile(DIR+'/screens/'+[c.file.slice(0,-5),width,j].join('-')+'.jpg',Buffer.from(data,'base64'));
   }
  }
  await fs.writeFile(DIR+'/report.json',JSON.stringify({stats,issues},null,2));
 }
}
console.log(JSON.stringify({states:stats.length,issues:issues.length,first:issues[0]}));if(issues.length)throw Error('Inspect annual evidence.');
