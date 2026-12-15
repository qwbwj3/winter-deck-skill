import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {buildCameraLab,kinds} from '../skills/winter-deck/scripts/camera-lab.mjs';
const src=n=>new URL('../skills/winter-deck/examples/camera-lab/'+n+'.json',import.meta.url);
test('all registered A/B offline players inline only their own geometry, are deterministic, and retain authored input',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'deck-camera-build-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 for(const k of kinds)for(const v of ['a','b']){
  const original=JSON.parse(fs.readFileSync(src(k+'-'+v))),input=path.join(dir,'input.json'),out=path.join(dir,k+v+'.html');
  original.title+=' · A < B';fs.writeFileSync(input,JSON.stringify(original));
  const report=await buildCameraLab(input,null,{check:true});assert.equal(report.shots.length,3);assert.equal(fs.existsSync(out),false);
  await buildCameraLab(input,out);const old=fs.readFileSync(out,'utf8');
  assert.deepEqual(JSON.parse(old.match(/<script type="application\/json" id="brief">([\s\S]*?)<\/script>/)[1]),original);
  assert.doesNotMatch(old,/<script[^>]+\bsrc=|<link[^>]+stylesheet|@@(?:MODEL|DATA|CSS|PLAYER)@@|^export function /m);
  await assert.rejects(buildCameraLab(input,out),/exist/i);fs.writeFileSync(out,'manual edit');await assert.rejects(buildCameraLab(input,out));assert.equal(fs.readFileSync(out,'utf8'),'manual edit');
  await buildCameraLab(input,out,{force:true});assert.equal(fs.readFileSync(out,'utf8'),old);
 }});
