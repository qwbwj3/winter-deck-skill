import assert from 'node:assert/strict';import test from 'node:test';import fs from 'node:fs';
import {makeStudy} from '../skills/winter-deck/runtime/camera-lab/helix.mjs';
const load=(n='a')=>JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/camera-lab/helix-'+n+'.json',import.meta.url)));
test('returning to August is not the same as staying in August, and the record can occur in the middle',()=>{
 const b=load();b.cycles.forEach((c,i)=>{c.values.fill(10);c.values[i===1?5:7]=i===1?200:99});
 const s=makeStudy(b);assert.equal(s.solution.stable,false);assert.equal(s.solution.sameEnds,true);
 assert.deepEqual(s.solution.winners,['2024 年']);assert.match(s.stops[2].title,/回到/);assert.match(s.stops[2].copy,/6月/);assert.equal(s.solution.deltaAtTarget,0);
});
test('joint peaks do not imply movement; falling values retain their sign; missing dates fail closed',()=>{
 const b=load();b.cycles[2].values.fill(5);const s=makeStudy(b);assert.ok(s.solution.ties);assert.equal(s.solution.phaseShift,null);assert.ok(s.solution.deltaAtTarget<0);
 b.cycles[2].values.pop();assert.throws(()=>makeStudy(b),/长度/);
});
test('weekend to Thursday is two days earlier; final camera, not a new model, collapses repeated angles',()=>{
 const s=makeStudy(load('b'));assert.equal(s.solution.phaseShift,-2);assert.equal(s.solution.deltaAtTarget,48);assert.equal(s.stops[2].camera.pitch,90);
 const capture=step=>{const a=[];s.draw({face:p=>a.push(p),dot(){},line(){},label(){}},step);return a};
 const x=capture(0);assert.deepEqual(x,capture(2));const pts=x.flat().filter(v=>Math.abs(v[0])<1e-7&&v[2]<0);
 assert.ok(new Set(pts.map(v=>v[1])).size>=4);
});
test('smaller units never report 0 or +0 when the measured values differ',()=>{
 const b=load();b.cycles.forEach(c=>{c.values=c.values.map(v=>v/1e5)});
 const m=makeStudy(b);assert.equal(m.stops[0].metric.value,'0.0015 GW');assert.equal(m.stops[2].metric.value,'+0.000314 GW');
 b.cycles[0].values[0]=1e-9;assert.throws(()=>makeStudy(b),/换单位/);
});

test('The handout answers which day, not a count of different weekdays or a later cycle by default',()=>{
 const data=JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/edition/thursday.json',import.meta.url))).pages[0].data;
 const model=makeStudy(data);
 assert.deepEqual(model.stops[0].metric,{value:'136 件',label:'第四周 · 周四'});
 assert.equal(model.stops[1].metric.value,'周四');
 assert.match(model.stops[1].metric.label,/第四周.*136 件/);
 assert.match(model.stops[1].copy,/周六、周五、周五、周四/);
 assert.match(model.stops[2].title,/首尾/);
 data.cycles[1].values[1]=155;
 const mid=makeStudy(data);
 assert.equal(mid.stops[1].metric.value,'周二');
 assert.match(mid.stops[1].metric.label,/第二周.*155 件/);
 data.cycles[0].values[4]=155;
 const parallel=makeStudy(data);
 assert.equal(parallel.stops[1].metric.value,'并列最高');
 assert.match(parallel.stops[0].copy,/第一周、第二周/);
 data.cycles[0].values[2]=155;
 assert.equal(makeStudy(data).stops[1].metric.value,'有并列');
});
