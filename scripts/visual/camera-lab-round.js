// Execute inside the isolated Ego task Space. Config supplied by caller (URL, OUT, SPACE, MOBILE).
const task=await taskSpace(SPACE);const page=task.page("p1"),fs=await import('node:fs/promises');
const fixtures=['clearance-a','clearance-b','packing-a','packing-b','globe-a','globe-b','frontier-a','frontier-b','helix-a','helix-b','timefold-a','timefold-b','clocks-a','clocks-b','window-a','window-b','pareto-a','pareto-b'].filter(s=>!ONLY||s.startsWith(ONLY+'-'));
const metric={'clearance-a':'180 mm','clearance-b':'-0.4 mm','packing-a':'25 mm','packing-b':'20 mm','globe-a':'13.0°','globe-b':'28.1°','frontier-a':'46 点','frontier-b':'34 点','helix-a':'+31.4 GW','helix-b':'+48 万次','timefold-a':'4 / 10','timefold-b':'3 / 8','clocks-a':'1 / 4','clocks-b':'3 / 3','window-a':'16 个','window-b':'0 个','pareto-a':'4 / 5','pareto-b':'4 / 5'};
const reports=[],fail=[],size=SIZE==='compact'?[320,568]:SIZE==='phone'?[390,844]:SIZE==='landscape'?[844,390]:[1440,900],MOBILE=SIZE!=='desktop';await fs.mkdir(OUT,{recursive:true});
const check=(ok,msg)=>{if(!ok)fail.push(msg)};
await page.cdp('Emulation.setDeviceMetricsOverride',{width:size[0],height:size[1],deviceScaleFactor:1,mobile:MOBILE});
await page.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:MOBILE?'reduce':'no-preference'}]});
async function obs(){return page.evaluate(()=>{const art=document.querySelector('#art'),mat=art.getScreenCTM(),rect=art.getBoundingClientRect(),foot=document.querySelector('footer').getBoundingClientRect();const labels=[...document.querySelectorAll('#scene text')].filter(el=>+(el.getAttribute('opacity')??1)>.1).map(el=>{const x=el.getBoundingClientRect();return{s:el.textContent,box:[x.left,x.top,x.right,x.bottom].map(Math.round),cropped:x.left<rect.left-1||x.right>rect.right+1||x.top<rect.top-1||x.bottom>rect.bottom+1}});return{pos:art.dataset.t,view:art.dataset.view,moving:art.dataset.moving==='true',title:document.title,point:document.querySelector('#point').textContent,metric:document.querySelector('#value').textContent,art:[rect.width,rect.height].map(Math.round),geom:document.querySelector('#scene').childElementCount,labels,overflow:document.documentElement.scrollWidth>innerWidth+1,footerBottom:Math.ceil(foot.bottom),size:[innerWidth,innerHeight]}})}
const settled=step=>page.waitForFunction(s=>document.querySelector('#art')?.dataset.t===s.toFixed(4)&&document.querySelector('#art').dataset.moving==='false',step,{timeout:6500});
async function snap(name){const r=await page.cdp('Page.captureScreenshot',{format:'jpeg',quality:86,fromSurface:true});await fs.writeFile(OUT+'/'+name+'.jpg',Buffer.from(r.data,'base64'))}
for(const id of fixtures){
 await page.goto(BASE+'/'+id+'.html?gallery=1');await settled(0);
 const r={id,views:[],mid:[],keyboard:false,register:false};
 for(let i=0;i<3;i++){
  if(i){
   // Record the first live interior view, independent of any static preview image.
   if(!MOBILE)await page.evaluate(()=>{window.__probe=[];const a=document.querySelector('#art');let prev=a.dataset.t;const f=()=>{if(a.dataset.t!==prev){window.__probe.push([+a.dataset.t,a.dataset.view]);prev=a.dataset.t}if(window.__probe.length<30 && (a.dataset.moving==='true'||!window.__probe.length))requestAnimationFrame(f)};requestAnimationFrame(f)});
   if(i===1)await page.click('#next');else await page.keyboard.press('ArrowRight');await settled(i);
   if(!MOBILE){const mid=await page.evaluate(()=>window.__probe);r.mid.push(mid);check(mid.some(x=>x[0]>i-1+.03&&x[0]<i-.03),id+' no mid-camera '+i)}
  }
  const state=await obs();r.views.push(state);
  if(SIZE==='compact')check(state.footerBottom<=state.size[1]+1,id+'/'+i+' controls below fold '+state.footerBottom);
  check(state.geom>10&&!state.overflow,id+'/'+i+' empty or page overflow');check(state.labels.every(s=>!s.cropped),id+'/'+i+' clipped annotation: '+state.labels.filter(s=>s.cropped).map(l=>l.s).join('/'));
  await snap(id+'-'+i);
 }
 check(r.views[2].metric===metric[id],id+' last value '+r.views[2].metric);
 await page.keyboard.press('ArrowLeft');await settled(1);await page.click('#steps button:first-child');await settled(0);r.keyboard=(await obs()).view===r.views[0].view;check(r.keyboard,id+' reverse');
 await page.click('#data');r.register=await page.evaluate(()=>document.querySelector('dialog').open&&document.querySelectorAll('tbody tr').length>=2&&document.querySelector('#source').textContent.length>16);check(r.register,id+' register');
 await page.keyboard.press('Escape');check(await page.evaluate(()=>!document.querySelector('dialog').open),id+' escape');
 reports.push(r);await fs.writeFile(OUT+'/report.json',JSON.stringify({size,reports,fail},null,2));
}
console.log(JSON.stringify({size,fixtures:reports.length,fail}));if(fail.length)throw Error(fail.join('; '));
