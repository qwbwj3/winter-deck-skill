import assert from 'node:assert/strict';import test from 'node:test';import fs from 'node:fs';
import {makeStudy} from '../skills/winter-deck/runtime/camera-lab/timefold.mjs';
const load=(n='a')=>JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/camera-lab/timefold-'+n+'.json',import.meta.url)));
test('all processing alone meets the SLA, but four end-to-end records exceed it; exact limit is not late',()=>{
 const x=makeStudy(load());assert.equal(x.solution.firstLate,0);assert.deepEqual(x.solution.hidden,['A07','A04','A02','A10']);assert.deepEqual(x.rows[0],['A07','9','34','43','13']);assert.ok(!x.solution.late.includes('A08'));
 const y=makeStudy(load('b'));assert.equal(y.solution.firstLate,1);assert.equal(y.solution.hidden.length,2);assert.equal(y.solution.late.length,3);
});
test('unchanged second leg vanishes head-on; projected length at 45° is proportional to sum for every record',()=>{
 const s=makeStudy(load());const collect=i=>{const a=[];s.draw({line(){},face(p){a.push(p)},dot(){},label(){}},i,i);return a};
 const c=collect(0);assert.deepEqual(c,collect(2));let ratio;
 for(let i=0;i<c.length;i+=2){const p=c[i][0],end=c[i+1][1];assert.equal(c[i+1][0][0],end[0]);
 const yaw=s.stops[2].camera.yaw*Math.PI/180,val=((end[0]-p[0])*Math.cos(yaw)-(end[2]-p[2])*Math.sin(yaw))/Number(s.rows[s.rows.length-i/2-1][3]);ratio??=val;assert.ok(Math.abs(val-ratio)<1e-8);}
});
test('reject overlap, blank duration, duplicate IDs, no hidden late records',()=>{
 for(const fn of [b=>delete b.overlap,b=>b.records[0].first=null,b=>b.records[0].id=b.records[1].id,b=>b.limit=100]){const x=load();fn(x);assert.throws(()=>makeStudy(x))}
});
test('no vanishing microduration, hidden trailing spaces or ambiguous record identity',()=>{
 const a=load();a.records[0].first=1e-12;assert.throws(()=>makeStudy(a));
 const b=load();b.records[0].id='A01 ';assert.throws(()=>makeStudy(b));
});
