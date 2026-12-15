import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeStudy,solvePareto } from '../skills/winter-deck/runtime/camera-lab/pareto.mjs';

const load=s=>JSON.parse(readFileSync(new URL('../skills/winter-deck/examples/camera-lab/pareto-'+s+'.json',import.meta.url),'utf8'));
const find=(m,id)=>m.options.find(o=>o.id===id);
const near=(x,y,eps=1e-8)=>assert.ok(Math.abs(x-y)<eps,x+' ≠ '+y);
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const cameraAt=(m,t)=>{
  const k=t<1?0:1,a=m.stops[k].camera,b=m.stops[k+1].camera;
  return Object.fromEntries(['yaw','pitch','zoom'].map(key=>[key,a[key]*(1-(t-k))+b[key]*(t-k)]));
};
const project=([x,y,z],cam)=>{
  const a=cam.yaw*Math.PI/180,b=cam.pitch*Math.PI/180;
  return [480+79*cam.zoom*(x*Math.cos(a)-z*Math.sin(a)),280-79*cam.zoom*(y*Math.cos(b)-(x*Math.sin(a)+z*Math.cos(a))*Math.sin(b))];
};
function capture(m,t){
  const camera=cameraAt(m,t);
  const ops={face:[],line:[],dot:[],label:[]};
  const api=Object.fromEntries(Object.keys(ops).map(k=>[k,(...args)=>ops[k].push(args)]));
  m.draw({...api,camera,project:p=>project(p,camera)},Math.round(t),t);
  const ruler=ops.line.find(([,color,w])=>color==='#bd421e'&&w===3)[0];
  return {...ops,camera,ruler};
}

test('配送与灯具：第三项方向相反，读原值和真实差额，不求总分',()=>{
  const a=makeStudy(load('a')),b=makeStudy(load('b'));
  assert.deepEqual(a.stops.map(k=>k.metric.value),['2 / 2','7 个百分点','4 / 5']);
  assert.deepEqual(b.stops.map(k=>k.metric.value),['2 / 2','8 W','4 / 5']);
  assert.deepEqual(a.solution.dominated,['combined']);
  assert.deepEqual(b.solution.dominated,['spare']);
  assert.deepEqual(find(a.solution,'steady').frontDominators,['morning']);
  assert.deepEqual(find(b.solution,'portable').frontDominators,['rich','booth']);
  assert.deepEqual(find(a.solution,'combined').dominators.sort(),['economy','morning','steady']);
  assert.deepEqual(a.rows[1].slice(0,4),['稳达','12','36','98']);
  assert.deepEqual(b.rows[3].slice(0,4),['便携灯','1180','90','11']);
  assert.match(b.stops[2].copy,/功率.*最低/);
  assert.match(a.stops[2].copy,/平邮虽在框里，但运费比晨达低/);
  assert.match(b.stops[2].copy,/强光灯虽在框里，但光通量比展厅灯高/);
});

test('不能拼出一个虚构的全能对手：每次必须由同一方案在三项都不差且至少一项严格领先',()=>{
  // Independently inspect each ordered pair using signed differences, not drawing coordinates.
  let seed=521,random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>17)%8-3;
  for(let mask=0;mask<8;mask++)for(let run=0;run<15;run++){
    const b=load('a');delete b.pair;
    b.axes.forEach((axis,i)=>axis.direction=(mask>>i)&1?'max':'min');
    for(const o of b.options)o.values=[random(),random(),random()];
    const m=solvePareto(b);
    for(const item of b.options){
      const beats=b.options.filter(rival=>{
        const changes=rival.values.map((x,j)=>(x-item.values[j])*(((mask>>j)&1)?1:-1));
        return Math.min(...changes)>=0&&Math.max(...changes)>0;
      }).map(o=>o.id);
      assert.deepEqual(find(m,item.id).dominators,beats);
      assert.equal(m.frontier.includes(item.id),beats.length===0);
    }
  }
});

test('第三项优势只能推翻两者之间的判断；表里另有人压过候选时，不给出虚假的保留结论',()=>{
  const b=load('a');
  find(b,'express').values=[11,33,99];
  const m=solvePareto(b);
  assert.deepEqual(find(m,'steady').dominators,['express']);
  assert.ok(m.dominated.includes('steady'));assert.ok(m.fallback);
  assert.throws(()=>makeStudy(b),/明细表/);
  delete b.pair;
  const replacement=makeStudy(b);
  assert.deepEqual(replacement.solution.pair,['morning','express']);
  assert.deepEqual(replacement.stops.map(s=>s.metric.value),['2 / 2','8 个百分点','3 / 5']);
});

test('同分不互删；一项持平、另一项更好算二维领先；第三项持平则不能翻盘',()=>{
  const b=load('a'),steady=find(b,'steady'),morning=find(b,'morning');
  steady.values[0]=morning.values[0];
  assert.equal(makeStudy(b).stops[0].metric.value,'1 / 2');
  steady.values[2]=morning.values[2];
  assert.ok(find(solvePareto(b),'steady').dominators.includes('morning'));
  assert.throws(()=>makeStudy(b),/二维散点/);
  steady.values[1]=morning.values[1];
  const same=solvePareto(b);
  assert.ok(same.frontier.includes('morning')&&same.frontier.includes('steady'));
  assert.match(same.fallback,/完全相同/);
});

test('同一题联动：只改一项会改变平面与尺长；换单位、反转量纲或调换行序不改变取舍',()=>{
  const a=load('a'),base=makeStudy(a),edit=load('a');
  find(edit,'morning').values[2]=96;
  const advanced=makeStudy(edit);
  assert.equal(advanced.stops[1].metric.value,'2 个百分点');
  assert.notDeepEqual(capture(base,0).face[0][0],capture(advanced,0).face[0][0]);
  near(distance(...capture(advanced,2).ruler)/distance(...capture(base,2).ruler),2/7);
  for(const o of a.options)o.values=o.values.map((v,i)=>i===2?100-v:v*1000);
  a.axes[2].direction='min';a.axes[2].label='迟到率';a.options.reverse();
  const scaled=makeStudy(a);
  assert.deepEqual([...scaled.solution.frontier].sort(),[...base.solution.frontier].sort());
  for(const o of scaled.solution.options)near(distance(o.position,find(base.solution,o.id).position),0);
  assert.match(scaled.stops[1].metric.label,/迟到率.*低/);
  const changed=load('a');find(changed,'economy').values[0]=10;
  const fewer=makeStudy(changed);
  assert.doesNotMatch(fewer.stops[2].copy,/平邮虽在框里/);
  assert.equal(fewer.stops[2].metric.value,'3 / 5');
  a.axes[2].direction='max';assert.throws(()=>makeStudy(a),/改用/);
});

test('没有第三项增量、没有可删方案、数值过近或缺原始数据时，不把平面图包装成三维结论',()=>{
  const flat=load('a');flat.options.forEach(o=>o.values[2]=99);
  assert.match(solvePareto(flat).fallback,/没有差异/);
  const trade=load('a');trade.options=trade.options.filter(o=>o.id!=='combined');
  assert.match(solvePareto(trade).fallback,/没有可据三项/);
  const tiny=load('a');find(tiny,'steady').values[2]=91.000001;
  assert.ok(solvePareto(tiny).frontier.includes('steady'));
  assert.throws(()=>makeStudy(tiny),/改用/);
  for(const edit of [b=>b.options[0].values.splice(1,1),b=>b.options[0].values[0]=null,b=>b.axes[0].direction='weight',
    b=>b.options[1].label=b.options[0].label,b=>b.source='',b=>b.axes[1].unit='',b=>b.pair=['morning','bad']]){
    const b=load('a');edit(b);assert.throws(()=>makeStudy(b),/三维取舍/);
  }
});

test('镜头本身必须有用：同一把第三轴尺在正面缩成点，斜侧展开，到精确侧面等长；三个判读面不换坐标',()=>{
  for(const id of ['a','b']){
    const m=makeStudy(load(id)),s=m.solution,shots=[0,1,2].map(t=>capture(m,t));
    const [lead,keep]=s.pair.map(id=>find(s,id).position);
    const first=shots[0].ruler;
    assert.deepEqual(first[0],[keep[0],keep[1],lead[2]]);assert.deepEqual(first[1],keep);
    const scale=shots.map(f=>distance(...f.ruler.map(p=>project(p,f.camera)))/(79*f.camera.zoom));
    near(scale[0],0);near(scale[2],distance(...first));
    assert.ok(scale[1]>.5&&scale[1]<scale[2]);
    assert.ok(project(lead,shots[0].camera)[0]>project(keep,shots[0].camera)[0]);
    assert.ok(project(lead,shots[2].camera)[0]<project(keep,shots[2].camera)[0]);
    for(let k=1;k<=16;k++){
      const shot=capture(m,k/8);
      assert.deepEqual(shot.face.map(f=>f[0]),shots[0].face.map(f=>f[0]));
      assert.deepEqual(shot.ruler,first);
    }
    const projectedAreas=shots.map(f=>f.face.slice(0,3).map(([points])=>{
      const poly=points.map(p=>project(p,f.camera));
      return Math.abs(poly.reduce((sum,[x,y],j)=>{const [u,v]=poly[(j+1)%4];return sum+x*v-y*u;},0)/2);
    }));
    assert.deepEqual(projectedAreas.map(row=>row.map(a=>a>1)),[[true,false,false],[true,true,true],[false,true,false]]);
    assert.deepEqual(capture(m,0).face,shots[0].face);
  }
});

test('两题连续抽帧：可读区内保留全部方案名，没有文字跨过橙色量尺',()=>{
  for(const id of ['a','b']){
    const m=makeStudy(load(id));
    for(let k=0;k<=120;k++){
      const f=capture(m,k/60),[u,v]=f.ruler.map(p=>project(p,f.camera));
      const labels=f.label.filter(([,,o])=>o.opacity>.05);
      for(const o of m.solution.options)assert.ok(labels.some(([,text])=>text.startsWith(o.label)),o.label);
      const boxes=[];
      for(const [p,text,o] of labels){
        const [x,y]=project(p,f.camera);
        // A conservative mobile text envelope, not a browser font measurement.
        const em=o.weight>=700?32:29;
        const w=[...text].reduce((n,q)=>n+(/[^\x00-\x7f]/.test(q)?em:q===' '?9:em*.6),0);
        const l=x+o.dx-(o.anchor==='start'?0:o.anchor==='end'?w:w/2),r=l+w,top=y+o.dy-em*.82,bot=top+em*1.12;
        assert.ok(l>20&&r<940&&top>=0&&bot<560,text+' 超出画幅');
        for(const [x0,y0,x1,y1] of boxes)assert.ok(r<=x0||l>=x1||bot<=y0||top>=y1,text+' 与其他名字重叠');
        boxes.push([l,top,r,bot]);
        for(let i=0;i<=32;i++){
          const px=u[0]+(v[0]-u[0])*i/32,py=u[1]+(v[1]-u[1])*i/32;
          assert.ok(px<l||px>r||py<top||py>bot,text+' 压住量尺');
        }
      }
    }
  }
});
