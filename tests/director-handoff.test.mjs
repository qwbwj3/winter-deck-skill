import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import{spawnSync}from'node:child_process';import{fileURLToPath}from'node:url';
const skill=fileURLToPath(new URL('../skills/winter-deck/',import.meta.url)),script=path.join(skill,'scripts/storyboard-handoff.mjs'),board=path.join(skill,'examples/storyboard-other.json');
test('handoff preserves source order/claims and never implies animation or approval',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'story-handoff-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const d=JSON.parse(fs.readFileSync(board)),src=path.join(dir,'deck.json'),out=path.join(dir,'handoff.json');
 const write=n=>fs.writeFileSync(src,JSON.stringify({title:'工具演练',scenes:Array.from({length:n},(_,i)=>({kind:'journey',title:'源场'+i}))}));const go=()=>spawnSync(process.execPath,[script,src,board,'--out',out],{encoding:'utf8'});
 write(d.pages.length-1);assert.notEqual(go().status,0);assert(!fs.existsSync(out));write(d.pages.length);const r=go();assert.equal(r.status,0,r.stderr);
 const a=JSON.parse(fs.readFileSync(out));assert.equal(a.approval,'not recorded');assert.equal(a.scenes.at(-1).next,null);assert.equal(a.scenes[0].sourceTitle,'源场0');assert.equal(a.scenes[0].next.fromMark,d.cuts[0].fromMark);assert.equal(a.scenes.at(-2).next.middle,'none');assert.notEqual(go().status,0);
});
