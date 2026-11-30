import {mkdtempSync,rmSync,cpSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';import os from 'node:os';import {fileURLToPath} from 'node:url';
const skill=fileURLToPath(new URL('../skills/winter-deck/',import.meta.url));
const work=mkdtempSync(path.join(os.tmpdir(),'winter-studio-browser-'));
function run(name,args){const r=spawnSync(process.execPath,[path.join(skill,'scripts',name+'.mjs'),...args],{cwd:work,stdio:'inherit',timeout:180000});if(r.error)throw r.error;if(r.status!==0)throw Error(name+': '+r.status);}
try{cpSync(path.join(skill,'examples'),work,{recursive:true});
for(const [file,dir] of [['studio-register','object-theatre'],['studio-register','field-notes'],['studio-handoff','signal-room']]){
 run('build',[file+'.json','--direction',dir]);run('studio-check',['out/'+file+'__'+dir+'.html']);}
}finally{rmSync(work,{force:true,recursive:true});}
