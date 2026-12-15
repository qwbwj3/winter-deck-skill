const fs=await import('node:fs/promises'),{pathToFileURL}=await import('node:url');
const task=await taskSpace(SPACE),p=task.page('p1'),checks=[];
const cases=[[1,'数据与口径'],[5,'核对名单'],[8,'查看原数'],[11,'查看明细'],[14,'核对数据'],[17,'看明细'],[20,'数据与口径'],[23,'查看出处']];
const ref=async label=>{
 const s=String(await p.snapshot()),line=s.split('\n').find(x=>x.includes('button')&&x.includes('ref=')&&x.includes(label));
 if(!line)throw Error('Control unavailable: '+label+' · '+s.split('\n').filter(x=>x.includes('button')).slice(0,9).join(' ').slice(0,380));
 return '@'+line.match(/ref=(\d+)/)[1];
};
await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
for(const [width,height] of [[1440,810],[390,844]]){
 await p.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
 await p.goto(pathToFileURL(DIR+'/print.html').href);await p.waitForFunction(()=>!!window.WinterEdition);
 for(const [beat,label] of cases){
  await p.evaluate(n=>WinterEdition.go(n,true),beat);await p.waitForFunction(()=>WinterEdition.ready&&!WinterEdition.moving);
  await p.click(await ref(label));
  const up=String(await p.snapshot()).includes('dialog_modal');if(!up)throw Error('No modal: '+label);
  await p.click(await ref('关闭'));
  const down=!String(await p.snapshot()).includes('dialog_modal');
  if(!down)throw Error('Still open: '+label);
  const good=await p.evaluate(n=>WinterEdition.index===n&&document.querySelector('#inset').getAttribute('sandbox')==='allow-scripts',beat);
  if(!good)throw Error('Stopped at a different page '+label);
  await p.keyboard.press('ArrowRight');await p.waitForFunction(n=>WinterEdition.index===n+1&&!WinterEdition.moving,beat);
  checks.push({width,beat,label,up,down,forward:true});
  await fs.writeFile(DIR+'/dialogs.json',JSON.stringify(checks,null,2));
  if(beat===8)await p.screenshot({path:DIR+'/closed-'+width+'.png'});
 }
}
console.log(checks.length+' keyboard and nested dialog paths');
