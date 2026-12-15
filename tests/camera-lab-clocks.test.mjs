import assert from 'node:assert/strict';import test from 'node:test';import fs from 'node:fs';
import {makeStudy} from '../skills/winter-deck/runtime/camera-lab/clocks.mjs';
const load=(n='a')=>JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/camera-lab/clocks-'+n+'.json',import.meta.url)));
test('weekly dips align on calendar W5 vs stage 3 of a daily trial; denominator is fixed per cohort',()=>{
 const a=makeStudy(load()),b=makeStudy(load('b'));assert.deepEqual(a.solution.periods,[4,4,4,4]);assert.deepEqual(a.solution.ages,[4,3,2,1]);assert.equal(a.solution.aged,false);
 assert.deepEqual(b.solution.ages,[2,2,2]);assert.ok(b.solution.aged&&!b.solution.dated);assert.deepEqual(b.solution.drops,[25.5,41,44]);
});
test('the exact same biggest-drop markers align under only the correct camera',()=>{
 for(const [n,expected] of [['a',0],['b',2]]){
  const m=makeStudy(load(n)),points=[];
  m.draw({line(){},face(){},label(){},dot(p,col,r){if(r===6.3)points.push(p)}},1,1);assert.ok(points.length>=3);
  for(const i of [0,2]){const yaw=m.stops[i].camera.yaw*Math.PI/180,xs=points.map(([x,y,z])=>x*Math.cos(yaw)-z*Math.sin(yaw));assert.equal(Math.max(...xs)-Math.min(...xs)<1e-8,i===expected)}
 }
});
test('reject missing cells, inconsistent start weeks, impossible numerators, ties',()=>{
 for(const fn of [b=>b.cohorts[1].values.pop(),b=>b.cohorts[0].start='W2',b=>b.cohorts[1].values[1]=105,b=>b.cohorts[0].values=[99,89,79,80,80,80]]){const b=load();fn(b);assert.throws(()=>makeStudy(b))}
});
