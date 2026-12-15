import path from 'node:path';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const [out]=process.argv.slice(2);if(!out||fs.existsSync(out))throw Error('node scripts/bar-counterexample.mjs 新目录');
fs.mkdirSync(out,{recursive:true});
const draft={title:'跨班交接',preset:'isoplan-light',pages:[{
 component:'compare-bars',eyebrow:'周一 · 值班演练 · 虚构数据',unit:'分钟',diffUnit:' 分钟',max:30,better:'down',target:{value:20,label:'上限'},passLabel:'按时',failLabel:'超时',
 items:[{name:'前台',value:0},{name:'库房',value:20},{name:'值班室',value:22.5},{name:'维修组',value:18}],
 steps:[{title:'各班交接要等多久？',body:'按排班记录计时，不超过 {target} 分钟算按时。'},{title:'{pass} 组按时，{fail} 组超时',body:'{focus.name}用时 {focus.value} 分钟，{vsTarget}。',legend:true},{title:'{focus.name}等得最久',body:'{focus.name}用时 {focus.value} 分钟。'}]
}]};
for(const preset of ['isoplan-light','isoplan-dark','journal-light','pinboard-dark','keynote-light']){
 draft.preset=preset;const file=preset+'.json';fs.writeFileSync(path.join(out,file),JSON.stringify({...draft.pages[0],preset},null,2));
 execFileSync(process.execPath,[fileURLToPath(new URL('../skills/winter-deck/scripts/build.mjs',import.meta.url)),file],{cwd:out});
}
