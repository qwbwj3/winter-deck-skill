const fs=await import('node:fs/promises'),{pathToFileURL}=await import('node:url');
const task=await taskSpace(SPACE),p=task.page('p1'),states=[],issues=[];
await p.cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:810,deviceScaleFactor:1,mobile:false});
await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
for(const f of (await fs.readdir(DIR+'/out')).filter(n=>n.endsWith('.html'))){
 await p.goto(pathToFileURL(DIR+'/out/'+f).href);await p.waitForFunction(()=>!!window.__deck);
 for(const j of [0,1,2,1,0]){
   const r=await p.evaluate(async j=>{
    await document.fonts.ready;__deck.go(j);await __deck.settle(6);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const vals=[...document.querySelectorAll('.val')].filter(e=>e.dataset.status!==undefined);
    const geom=[];window.__dbg.scene.traverse(o=>{if(o.userData?.actualException!==undefined)geom.push([o.visible,o.userData.actualException,o.scale.y])});
    return {title:document.querySelector('#title').innerText,copy:document.querySelector('#body').innerText,vals:vals.map(x=>[x.innerText,x.dataset.status,x.dataset.result]),geom,problems:__deck.issues()};
   },j);
   if(j===1){
    if(!r.title.includes('3 组按时')||!r.copy.includes('值班室')||!r.copy.includes('2.5 分钟'))r.problems.push('wrong displayed direction');
    if(r.vals.map(t=>t[1]).join()!=='ok,ok,bad,ok'||r.vals[2][2]!=='超时')r.problems.push('equality or sign');
    if(r.geom.length!==4||r.geom[0][0]||r.geom.filter(e=>e[1]).length!==1||!r.geom[2][1])r.problems.push('wrong geometry');
   }
   if(j===2&&!r.title.includes('值班室'))r.problems.push('wrong focus');
   const row={f,j,...r};states.push(row);if(row.problems.length)issues.push(row);
   if(j===1||j===2)await p.screenshot({path:DIR+'/'+f.slice(0,-5)+'-'+j+'.png'});
 }
 await fs.writeFile(DIR+'/report.json',JSON.stringify({states,issues},null,2));
}
console.log({states:states.length,issues:issues.length,first:issues[0]});if(issues.length)throw Error('check chart');
