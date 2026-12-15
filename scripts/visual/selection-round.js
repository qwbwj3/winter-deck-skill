// This release check edits only an isolated local copy of the teaching fixture.
const {SPACE,DIR}=CONFIG,space=await taskSpace(SPACE),p=space.page('p1');
const fs=await import('node:fs/promises'),{pathToFileURL}=await import('node:url');
await fs.mkdir(DIR);
await p.cdp('Emulation.setDeviceMetricsOverride',{width:1440,height:810,mobile:false,deviceScaleFactor:1});
await p.cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
const verify=(condition,msg)=>{if(!condition)throw Error(msg)};
const file=name=>DIR+'/'+name;
const download=async(selector,name)=>{
 const event=p.waitForEvent('download',{timeout:10000});
 await p.click(selector);const f=await event;await f.saveAs(file(name));return fs.readFile(file(name),'utf8');
};
const ref=async regex=>{
 const line=String(await p.snapshot()).split('\n').find(s=>s.includes('ref=')&&regex.test(s));
 verify(line,'missing real control '+regex);return '@'+line.match(/ref=(\d+)/)[1];
};
const checkFile=async(name,title,notes,style)=>{
 await p.goto(pathToFileURL(file(name)).href);await p.waitForFunction(()=>!!window.WinterEdition,undefined,{timeout:6000});
 for(const key of ['t','p','Shift+t','Shift+p'])await p.keyboard.press(key);
 const state=await p.evaluate(()=>({title:document.title,notes:WinterEdition.data().notes,style:WinterEdition.direction,step:WinterEdition.index}));
 verify(state.title===title&&state.notes===notes&&state.style===style&&state.step===0,'round-trip data out of sync: '+JSON.stringify(state));
 return state;
};
const results=[];
for(const [style,direct] of [['print',false],['scope',true]]){
 const title='选样验证 '+style,notes='仅供测试，未作收录判断。';
 await p.goto(CONFIG.URL);await p.waitForFunction(()=>document.querySelectorAll('.sheet iframe').length===3);
 await p.click('loc=css:button[data-use="'+style+'"]');
 await p.waitForFunction(()=>!!document.querySelector('#viewer.result iframe'));
 await p.evaluate(()=>new Promise(r=>setTimeout(r,400)));
 await p.click(await ref(/button .*讲稿 与数据/));
 await p.click(await ref(/button .*name="编辑"/));
 await p.fill(await ref(/textbox .*name="title"/),title);await p.fill(await ref(/textbox .*name="notes"/),notes);
 let inner='';
 if(direct)inner=await download(await ref(/button .*应用并另存 HTML/),'direct.html');
 else await p.click(await ref(/button .*应用到当前稿/));
 await p.evaluate(()=>new Promise(r=>setTimeout(r,150)));
 const data=JSON.parse(await download('loc=css:[data-out="json"]',style+'.json'));
 verify(data.title===title&&data.notes===notes&&data.direction===style,'selector exported stale draft');
 const html=await download('loc=css:[data-out="html"]',style+'.html');
 verify(!direct||html===inner,'outer download differs from inner edit-and-save');
 const reopened=await checkFile(style+'.html',title,notes,style);
 await p.click('#more');await p.click('loc=css:[data-tab="edit"]');
 await p.fill('loc=css:textarea[name=title]','单文件改稿 '+style);
 await download('loc=css:button[value=save]',style+'-edited.html');
 const copy=await checkFile(style+'-edited.html','单文件改稿 '+style,notes,style);
 results.push({style,direct,reopened,copy});
 await fs.writeFile(file('results.json'),JSON.stringify(results,null,2));
}
console.log('PASS: both embedded editing paths, HTML/JSON sync, offline saves, fixed direction.');
