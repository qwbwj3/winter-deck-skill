#!/usr/bin/env node
// One finite round. Preserve the failed evidence; correct the data or implementation before the next round.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const usage='node scripts/review-loop.mjs <新审查目录> [--posters <本轮实播图目录>]';
const [target,flag,poster,...rest]=process.argv.slice(2);
if(target==='--help'){console.log(usage);process.exit()}
if(!target||rest.length||flag&&(!poster||flag!=='--posters'))throw Error(usage);
const root=fileURLToPath(new URL('..',import.meta.url)),out=path.resolve(target),at=name=>path.join(out,name);
if(fs.existsSync(out))throw Error('保留已有轮次；请选择全新的审查目录。');
fs.mkdirSync(out,{recursive:true});
const checks=[];
function run(id,args){
 const result=spawnSync(process.execPath,args,{encoding:'utf8',cwd:root,timeout:240000,maxBuffer:4*1024*1024,env:{...process.env,WINTER_AUDIT_GRID:'1'}});
 const log=(result.stdout||'')+(result.stderr||'')+(result.error?.message||'');
 fs.writeFileSync(at(id+'.log'),log);
 checks.push({id,ok:result.status===0,exit:result.status,log:id+'.log'});
 console.log((result.status===0?'PASS ':'FIX  ')+id);
}
run('unit',['scripts/test-all.mjs']);
run('classic-8',['scripts/classic-proof.mjs','--all','--out',at('classic')]);
run('holdout',['scripts/holdout-case.mjs','--check']);
run('geometry',['scripts/review-camera-lab.mjs','--out',at('geometry.json'),'--build-dir',at('spatial')]);
run('showcase',['scripts/build-review.mjs',at('showcase'),...(poster?['--posters',path.resolve(poster)]:[])]);
run('edition',['scripts/review-edition.mjs','--out',at('qa-decks'),'--index',at('showcase/index.html')]);
const ok=checks.every(x=>x.ok),report={status:ok?'ready-for-live-review':'needs-revision',limit:'仅为本地构建和数值检查。实播、作者复核、收录、安装、发布互相独立。',checks};
fs.writeFileSync(at('round.json'),JSON.stringify(report,null,2)+'\n');
console.log(report.status);if(!ok)process.exitCode=1;
