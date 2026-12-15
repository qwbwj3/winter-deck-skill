import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeStudy} from '../skills/winter-deck/runtime/camera-lab/clearance.mjs';
const input=id=>JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/camera-lab/clearance-'+id+'.json',import.meta.url)));
const eq=(v,w)=>assert.ok(Math.abs(v-w)<1e-7, v+' ≠ '+w);
const rendered=(s,k,t=k)=>{
  const a={line:[],face:[],dot:[],label:[]};
  const api=Object.fromEntries(Object.keys(a).map(name=>[name,(...args)=>a[name].push(args)]));
  s.draw(api,k,t);
  for(const [fn,cmds] of Object.entries(a)) for(const args of cmds){
    const points=['line','face'].includes(fn)?args[0]:[args[0]];
    for(const pt of points){assert.equal(pt.length,3);assert.ok(pt.every(Number.isFinite));}
  }
  return a;
};
test('A: 2660 − 2480 = 180 mm; gives 30 mm beyond requirement, not the 380 mm centre difference',()=>{
  const s=makeStudy(input('a')); assert.deepEqual(s.solution.crossing,[0,0]);
  eq(s.solution.angle,90);eq(s.solution.gap,180);eq(s.solution.margin,30);
  assert.match(s.stops[2].title,/满足/);assert.equal(s.stops[1].metric.value,'380 mm');
  assert.equal(s.stops[2].metric.value,'180 mm');assert.equal(s.rows.length,2);assert.equal(s.rows[0].length,s.columns.length);
});
test('B: 7.0 − 7.4 = −0.4 mm actual clash; needs 1.0 mm to reach 0.6',()=>{
  const s=makeStudy(input('b'));
  eq(s.solution.angle,Math.atan2(17,16)*180/Math.PI);eq(s.solution.gap,-.4);eq(s.solution.margin,-1);eq(s.solution.overlap,.4);
  assert.equal(s.stops[2].metric.value,'-0.4 mm');assert.match(s.stops[2].title,/相交/);
});
test('Thickness produces different physical surfaces at identical plan crossing; distinguish contact, sub-threshold and exact pass',()=>{
  const d=input('a'), orig=makeStudy(d);
  d.runs[1].depth+=100; const s=makeStudy(d);eq(s.solution.gap,130);assert.match(s.stops[2].title,/不足/);
  assert.notDeepEqual(rendered(s,1).face,rendered(orig,1).face);
  assert.deepEqual(s.solution.crossing,orig.solution.crossing);d.required=130;assert.match(makeStudy(d).stops[2].title,/刚好/);
  d.runs[1].height-=130;d.required=0;
  const touching=makeStudy(d);eq(touching.solution.gap,0);assert.match(touching.stops[2].title,/接触/);
  d.runs[1].height=d.runs[0].height;const nested=makeStudy(d);eq(nested.solution.overlap,160);assert.match(nested.stops[1].title,/等高/);
});
test('arbitrary world origin, non-midpoint crossing, reversed input order and reversed endpoints keep the physical reading',()=>{
  const d=input('a');
  d.runs.forEach(r=>{[r.start,r.end]=[r.end,r.start].map(([x,z])=>[x+583,z-270]);r.height+=1732;});
  d.runs.reverse();const q=makeStudy(d).solution;assert.deepEqual(q.crossing,[583,-270]);eq(q.gap,180);assert.equal(q.high,'桁架下弦');
});
test('no infinite-line extrapolation, missing heights, zero widths, near-parallel routes or invented negative clearance requirements',()=>{
  for(const mutate of [d=>d.runs[0].end=[-100,0],d=>delete d.runs[0].height,d=>d.runs[0].width=0,d=>d.runs[1].end=[2200,-1100],d=>d.required=-1]){
    const d=input('a');mutate(d);assert.throws(()=>makeStudy(d),/交叉净距/);
  }
});
test('three finite, reversible projections: plan locates P; orbit sees centres; physical cut actually removes foreground; only final view draws gap',()=>{
  for(const id of ['a','b']){
    const s=makeStudy(input(id)), draw=[0,1,2].map(k=>rendered(s,k));
    assert.deepEqual(s.stops.map(v=>v.camera.pitch),[90,24,0]);assert.notEqual(s.stops[1].camera.yaw,0);
    assert(draw[0].label.some(l=>l[1]==='交点 P'));assert(draw[1].dot.length>=2);
    assert(draw[2].label.some(l=>l[1]===s.stops[2].metric.value));assert(!draw[0].label.some(l=>l[1]===s.stops[2].metric.value));
    assert(Math.max(...draw[0].face.flatMap(f=>f[0].map(p=>p[2])))>1);
    assert(Math.max(...draw[2].face.flatMap(f=>f[0].map(p=>p[2])))<.01);
    for(const t of [.25,.75,1.1,1.5,1.85])rendered(s,Math.round(t),t);
    assert.deepEqual(rendered(s,0),draw[0]);
  }
});

test('orbit label anchors on its own top surface rather than the other run',()=>{
  const ss=makeStudy(input('a')),out=rendered(ss,1);
  for(const [label,paint] of [['桁架下弦','#d15738'],['屏架顶梁','#6c8990']]){
    const [p,,opts]=out.label.find(l=>l[1]===label);assert.equal(opts.anchor,'middle');
    assert.equal(opts.dx??0,0);assert.ok(Math.abs(opts.dy)<=5);
    const inside=(poly,q)=>poly.every((v,i)=>{const w=poly[(i+1)%poly.length];return (w[0]-v[0])*(q[2]-v[2])-(w[2]-v[2])*(q[0]-v[0])<1e-6;});
    assert.ok(out.face.some(([poly,color])=>color===paint&&Math.abs(poly[0][1]-p[1])<1e-8&&inside(poly,p)),label+' not on its actual face');
  }
});
