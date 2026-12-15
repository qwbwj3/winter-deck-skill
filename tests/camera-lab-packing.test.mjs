import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeStudy} from '../skills/winter-deck/runtime/camera-lab/packing.mjs';
const fixture = slug => JSON.parse(readFileSync(new URL('../skills/winter-deck/examples/camera-lab/packing-'+slug+'.json',import.meta.url)));
const render = (model, n) => {
  const calls=[];
  const api=Object.fromEntries(['line','face','label','dot'].map(k=>[k,(...args)=>calls.push([k,...args])]));
  model.draw(api,Math.round(n),n);return calls;
};

test('same builder: speaker has one valid direction; empty pallet fits neither',()=>{
  const a=makeStudy(fixture('a')), b=makeStudy(fixture('b'));
  assert.deepEqual(a.rows,[
    ['宽','355 mm','250 mm','+105','334 mm','+21'],
    ['高','410 mm','390 mm','+20','390 mm','+20'],
    ['深','275 mm','334 mm','−59','250 mm','+25']]);
  assert.equal(a.stops[2].metric.value,'25 mm');
  assert.deepEqual(b.rows.map(x=>[x[3],x[5]]),[['+380','−20'],['+38','+38'],['−230','+170']]);
  assert.equal(b.stops[2].metric.value,'20 mm');assert.match(b.stops[2].title,/仍放不下/);
});
test('select only meaningful briefs; no negative, missing or close-enough dimensions',()=>{
  const a=fixture('a'); const run=(k,v)=>()=>makeStudy({...a,[k]:v});
  for(const v of [[300,0,10],[260,-10,290],[260,300.0001,290],['250',390,334],[250,390],null])assert.throws(run('itemSize',v));
  for(const v of [[200,410,275],[355,385,275],[355,410,334]])assert.throws(run('inside',v));
  assert.throws(run('source',''));assert.throws(run('kind','profiles'));
  const exact=makeStudy({...a,inside:[334,390,250]});
  assert.equal(exact.stops[2].metric.value,'0 mm');assert.match(exact.stops[2].title,/能放下/);
  const narrow=makeStudy({...a,inside:[252,400,105]});
  assert.equal(narrow.stops[2].metric.value,'145 mm');
  const fractional=makeStudy({...a,itemSize:[25.5,39,33.4],inside:[33.4,41,27.5]});
  assert.equal(fractional.stops[1].metric.value,'5.9 mm');
});
test('first two poses preserve identical source geometry; yaw actually uncovers hidden depth',()=>{
  const a=makeStudy(fixture('a')); const faces=n=>render(a,n).filter(x=>x[0]==='face').slice(0,6);
  assert.deepEqual(faces(0),faces(1));
  assert.notDeepEqual(faces(1),faces(2));
  const projectX=(p,angle)=>p[0]*Math.cos(angle*Math.PI/180)-p[2]*Math.sin(angle*Math.PI/180);
  const corners=faces(0)[3][1], back=faces(0)[1][1][0], front=corners[0];
  assert.equal(projectX(front,a.stops[0].camera.yaw),projectX(back,a.stops[0].camera.yaw));
  assert.ok(Math.abs(projectX(front,a.stops[1].camera.yaw)-projectX(back,a.stops[1].camera.yaw))>3);
  for(let i=0;i<=20;i++){
    const calls=render(a,i/10);assert.ok(calls.length>=19);
    for(const [tag,pts] of calls)for(const v of (tag==='line'||tag==='face'?pts:[pts]))assert.ok(v.length===3&&v.every(Number.isFinite));
  }
});
test('changing only external depth changes geometry, actual hatch boundary and conclusion',()=>{
  const a=fixture('a'), m=makeStudy(a);
  const b=makeStudy({...a,itemSize:[250,390,364]});
  const surfaces=n=>render(n,1).filter(x=>x[0]==='face');
  assert.notDeepEqual(surfaces(m)[3][1],surfaces(b)[3][1]);
  assert.match(b.stops[2].title,/仍放不下/);assert.equal(b.stops[2].metric.value,'9 mm');
  const boundary=n=>render(n,1).filter(x=>x[0]==='face'&&x[2]==='#e58772')[0][1];
  const span=n=>Math.max(...boundary(n).map(a=>a[2]))-Math.min(...boundary(n).map(a=>a[2]));
  assert.ok(Math.abs(span(b)/span(m)-89/59)<1e-10);
  const final=m.stops[2];assert.ok(final.camera.pitch>20);assert.ok(final.camera.yaw>20&&final.camera.yaw<70);
});
test('pallet end: width fault owns its true end face; frame behind the solid top stays hidden',()=>{
  const m=makeStudy(fixture('b')), calls=render(m,2), box=calls.filter(x=>x[0]==='face').slice(0,6);
  const cap=calls.find(x=>x[0]==='face'&&x[2]==='#dc8f73');
  const [x0,y0,z0]=box[1][1][0], xs=box[5][1].map(p=>p[0]);
  assert.ok(cap&&cap[1].every(p=>p[0]===Math.max(...xs)));
  const rearFloor=calls.filter(c=>c[0]==='line'&&c[2]==='#8d9b9f'&&c[1].every(p=>Math.abs(p[1]-y0)<1e-8 && Math.abs(p[2]-z0)<1e-8));
  assert.ok(!rearFloor.some(c=>Math.abs(c[1][1][0]-c[1][0][0])>(Math.max(...xs)-x0)*.1),'hidden rear floor edge crossed the pallet');
  assert.ok(calls.find(c=>c[0]==='label'&&c[2]==='超出净宽 20 mm'));
});
