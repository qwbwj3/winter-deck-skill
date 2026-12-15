import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {intersection} from '../skills/winter-deck/runtime/three-mask/model.mjs';

const example=new URL('../skills/winter-deck/examples/three-mask-fixture.json',import.meta.url);
const script=fileURLToPath(new URL('../skills/winter-deck/scripts/three-mask.mjs',import.meta.url));
const fixture=()=>JSON.parse(fs.readFileSync(example,'utf8'));
test('registered identities are joined across lists, not by row position',()=>{
  const d=fixture();
  d.sets.forEach(s=>s.members.reverse());
  const m=intersection(d);
  assert.deepEqual(m.sizes,[7,6,5]);
  assert.deepEqual(m.all,['subgrid','has','colormix']);
  assert.deepEqual(m.items.find(q=>q.id==='balance').missing,['safari']);
  d.sets[2].members.push('balance'); d.focus='sizeadjust';
  const changed=intersection(d);
  assert.deepEqual(changed.sizes,[7,6,6]);
  assert.deepEqual(changed.all,['subgrid','has','balance','colormix']);
  assert.ok(!changed.near.includes('balance'));
});
test('ambiguous, degenerate, and unknown memberships cannot silently produce a picture',()=>{
  for(const change of [
    d=>d.sets[0].members.push('unknown'),
    d=>d.sets[0].members.push(d.sets[0].members[0]),
    d=>d.items[1].id=d.items[0].id,
    d=>d.sets[0].id=d.sets[1].id,
    d=>d.sets.pop(),
    d=>d.sets.forEach(s=>s.members=d.items.map(x=>x.id)),
    d=>d.sets[0].members=[],
    d=>d.focus='subgrid',
  ]){
    const d=fixture();change(d);assert.throws(()=>intersection(d),change.toString());
  }
});
test('offline authoring validates without writing; explicit force is required to replace edits',t=>{
  const work=fs.mkdtempSync(path.join(os.tmpdir(),'winter-three-mask-'));
  t.after(()=>fs.rmSync(work,{recursive:true,force:true}));
  const input=path.join(work,'source.json'),out=path.join(work,'show.html'),d=fixture();
  d.title='输入 </script> 与新行\u2028';
  const cli=(...args)=>{const p=spawnSync(process.execPath,[script,input,...args],{cwd:work,encoding:'utf8'});if(p.error)throw p.error;return p;};
  fs.writeFileSync(input,JSON.stringify(d));
  const check=cli('--check');assert.equal(check.status,0,check.stderr);assert.deepEqual(fs.readdirSync(work),['source.json']);
  const info=JSON.parse(check.stdout);assert.equal(info.stops,3);assert.equal(info.cameraChoreography,true);assert.equal(info.countsAs3D,true);
  assert.deepEqual(info.missing,['safari']);
  const build=cli('--out',out);assert.equal(build.status,0,build.stderr);
  const html=fs.readFileSync(out,'utf8');
  assert.ok(!html.includes(d.title));assert.deepEqual(JSON.parse(html.match(/<script\b[^>]*id="brief"[^>]*>([\s\S]*?)<\/script>/)[1]),d);
  fs.writeFileSync(out,'preserve these presenter edits');
  assert.notEqual(cli('--out',out).status,0);assert.equal(fs.readFileSync(out,'utf8'),'preserve these presenter edits');
  assert.equal(cli('--out',out,'--force').status,0);assert.equal(fs.readFileSync(out,'utf8'),html);
  d.sets[1].members.push('missing-id');fs.writeFileSync(input,JSON.stringify(d));
  assert.notEqual(cli('--out',out,'--force').status,0);assert.equal(fs.readFileSync(out,'utf8'),html);
});

test('an internal inspection register is a named record, not a fabricated external link',()=>{
 const shop=JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/three-mask-store.json',import.meta.url)));
 const m=intersection(shop);assert.deepEqual(m.sizes,[7,5,7]);assert.equal(m.near.length,4);
 assert.deepEqual(m.all,['v1','v4','v7']);assert.deepEqual(m.items[2].missing,['r3']);
 const change=fn=>{const b=structuredClone(shop);fn(b);return ()=>intersection(b)};
 assert.throws(change(b=>delete b.sources[0].record),/来源/);
 assert.throws(change(b=>b.sources[0].url='https://example.org'),/来源/);
 assert.throws(change(b=>b.sets[2].label=b.sets[0].label),/名称/);
 assert.throws(change(b=>b.passLabel=b.failLabel),/区分/);
});
