import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {makeStudy,solveFrontier} from '../skills/winter-deck/runtime/camera-lab/frontier.mjs';
const load=n=>JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/camera-lab/frontier-'+n+'.json',import.meta.url)));
test('production polygons obey both resources, not just the nearest single capacity',()=>{
 const P=solveFrontier(load('a'));assert.deepEqual(P.ranked.map(q=>[q.x,q.y,q.value]),[[4,6,46],[8,2,42],[0,8,40],[8,0,32],[0,0,0]]);
 assert.deepEqual(P.ranked[0].active,['工位上限','电力额度']);});
test('independent Google continuous LP case; changing gain changes chosen vertex',()=>{
 let b=load('b');assert.deepEqual(solveFrontier(b).ranked.map(v=>[v.x,v.y,v.value]),[[6,4,34],[2,6,30],[2,0,6],[0,0,0]]);
 b=load('a');b.gain=[9,1];assert.deepEqual(solveFrontier(b).ranked.slice(0,1).map(v=>[v.x,v.y,v.value]),[[8,2,74]]);});
test('last two orthographic views: one roof with area in the oblique view, every roof vertex collinear in final view',()=>{
 for(const n of ['a','b']){const m=makeStudy(load(n));const chart=cam=>{
  const ya=cam.yaw*Math.PI/180,pi=cam.pitch*Math.PI/180;let roof;
  const p=([x,y,z])=>[x*Math.cos(ya)-z*Math.sin(ya),y*Math.cos(pi)-(x*Math.sin(ya)+z*Math.cos(ya))*Math.sin(pi)];
  m.draw({line(){},dot(){},label(){},face(poly,fill){if(fill==='#8db19b')roof=poly.map(p)}},2,2);
  return Math.abs(roof.reduce((s,[x,y],i)=>{const [u,v]=roof[(i+1)%roof.length];return s+x*v-y*u},0)/2)};
  assert.ok(chart(m.stops[1].camera)>2);assert.ok(chart(m.stops[2].camera)<1e-7);
 }});
test('reject infinite, impossible, tied and invalid problems rather than returning a fake best',()=>{
 let b=load('a');b.constraints=[{label:'a',coef:[1,-1],limit:2},{label:'b',coef:[0,-1],limit:0}];assert.throws(()=>solveFrontier(b),/封闭/);
 b=load('a');b.constraints.push({label:'x≤−1',coef:[1,0],limit:-1});assert.throws(()=>solveFrontier(b),/可行域/);
 b=load('a');b.gain=[1,1];assert.throws(()=>solveFrontier(b),/不唯一/);b.gain=[NaN,1];assert.throws(()=>solveFrontier(b),/系数/);
});
