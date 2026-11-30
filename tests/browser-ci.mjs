import {mkdtempSync,rmSync,cpSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';import path from 'node:path';import os from 'node:os';import {fileURLToPath} from 'node:url';
const skill=fileURLToPath(new URL('../skills/winter-deck/',import.meta.url));
const work=mkdtempSync(path.join(os.tmpdir(),'winter-studio-browser-'));
function run(name,args){const r=spawnSync(process.execPath,[path.join(skill,'scripts',name+'.mjs'),...args],{cwd:work,stdio:'inherit',timeout:180000});if(r.error)throw r.error;if(r.status!==0)throw Error(name+': '+r.status);}
try{cpSync(path.join(skill,'examples'),work,{recursive:true});
for(const [file,dir] of [['studio-register','object-theatre'],['studio-register','field-notes'],['studio-handoff','signal-room']]){
 run('build',[file+'.json','--direction',dir]);run('studio-check',['out/'+file+'__'+dir+'.html']);}
const fixture=fileURLToPath(new URL('./fixtures-camera.json',import.meta.url));
run('build',[fixture]);run('studio-check',['out/fixtures-camera.html']);run('camera-audit',['out/fixtures-camera.html','--out','out/cuts']);
const result=JSON.parse(readFileSync(path.join(work,'out/cuts/camera.json'),'utf8'));
assert(result.edges[0].samples.some(s=>s.active&&s.imprint==='编号：未填'),'stamp must survive the 3D handoff without becoming unrelated caption text');
const tally=result.edges[3];assert.equal(tally.reverse.mode,'tally');
assert(tally.samples.some(s=>s.active&&s.mode==='tally'&&s.units.map(u=>u.name).join(' / ')==='记录二 / 记录三'),'the two source records must enter the bar');
run('storyboard',['storyboard-other.json','--out','out/route-board']);
run('storyboard-proof',['out/route-board','--out','out/route-proofs']);
const proofs=JSON.parse(readFileSync(path.join(work,'out/route-proofs/proof.json'),'utf8'));
assert.equal(proofs.count,6,'Expected contact, three keyframes and two planned cuts');
assert(proofs.images.filter(p=>p.source.startsWith('frames/')).every(p=>p.w===1600&&p.h===900),'proofs preserve the canonical aspect');
run('perform-layouts',['live-quality-brief.json','--out','out/live-quality']);
run('perform-check',['out/live-quality/presentation.html','--out','out/live-quality-check']);
const lc=JSON.parse(readFileSync(path.join(work,'out/live-quality-check/report.json'),'utf8'));
assert(lc.cuts[0].samples.some(s=>s.same && s.linked && s.angles?.length===5),'five actual hinged sections required for this example');
assert(lc.cuts[2].samples.some(s=>s.same && s.ids?.join(',')==='Q02,Q03,Q05' && !s.numberVisible),'three original IDs precede the answer in this different subject');
}finally{rmSync(work,{force:true,recursive:true});}
