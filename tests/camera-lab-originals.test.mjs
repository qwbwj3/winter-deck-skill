// Different questions for the original four studies. Check what is actually
// passed to the renderer in addition to the solved numbers in the details table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeStudy as frontier, solveFrontier } from '../skills/winter-deck/runtime/camera-lab/frontier.mjs';
import { makeStudy as clearance } from '../skills/winter-deck/runtime/camera-lab/clearance.mjs';
import { makeStudy as packing } from '../skills/winter-deck/runtime/camera-lab/packing.mjs';
import { makeStudy as globe } from '../skills/winter-deck/runtime/camera-lab/globe.mjs';

const load=kind=>JSON.parse(readFileSync(new URL('../skills/winter-deck/examples/camera-lab/'+kind+'-a.json',import.meta.url)));
const close=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b);
function frame(study,k,camera=study.stops[k].camera,t=k){
  const ops={line:[],label:[],dot:[],face:[]};
  const api=Object.fromEntries(Object.keys(ops).map(op=>[op,(...args)=>ops[op].push(args)]));
  study.draw({...api,camera},k,t);
  return ops;
}
function project(p,c){
  const a=c.yaw*Math.PI/180,b=c.pitch*Math.PI/180;
  return [p[0]*Math.cos(a)-p[2]*Math.sin(a),p[1]*Math.cos(b)-(p[0]*Math.sin(a)+p[2]*Math.cos(a))*Math.sin(b)];
}
function bow(points,cam){
  const path=points.map(p=>project(p,cam)),[x,y]=path[0],dx=path.at(-1)[0]-x,dy=path.at(-1)[1]-y;
  return Math.max(...path.map(([u,v])=>Math.abs(dx*(v-y)-dy*(u-x))/Math.hypot(dx,dy)));
}

test('收益：分行改写约束单位、全局改目标单位，不改变同一可行域及最优点',()=>{
  const b=load('frontier'),old=frontier(b);
  for(const [i,c] of b.constraints.entries()){
    // Each inequality was divided by a different positive factor.
    const d=[1e6,1e5,1e8][i];c.coef=c.coef.map(x=>x/d);c.limit/=d;
  }
  assert.deepEqual(frontier(b).rows,old.rows);
  b.gain=[.004,.005];
  const now=frontier(b);
  assert.equal(now.stops[2].metric.value,'0.046 点');
  assert.equal(now.stops[1].metric.value,'0.004 点');
  assert.deepEqual(now.rows[0],['(4，6)','0.046','工位上限、电力额度']);
  const roof=s=>frame(s,2).face.find(([,color])=>color==='#8db19b')[0];
  assert.ok(bow(roof(now),now.stops[2].camera)<1e-10);
  for(const [i,p] of roof(old).entries())p.forEach((x,j)=>close(x,roof(now)[i][j]));
});

test('收益：真实并列不强推单顶点，近似并列不把差额写成 0，次高允许并列',()=>{
  const b=load('frontier');
  assert.throws(()=>solveFrontier({...b,gain:[.001,.001]}),/不唯一/);
  const m=frontier({...b,gain:[1,1.00001]});
  assert.deepEqual(m.rows.slice(0,2).map(r=>r[1]),['10.00006','10.00002']);
  assert.equal(m.stops[1].metric.value,'0.00004 点');
  assert.match(m.stops[2].copy,/几乎重合/);
  assert.ok(!frame(m,2).label.some(([,t])=>t==='10.00002'),'不能在同一投影上堆叠两个长数字');
  const square={...b,gain:[1,1],constraints:[{label:'左线',coef:[1,0],limit:1},{label:'右线',coef:[0,1],limit:1}]};
  assert.match(frontier(square).stops[1].metric.label,/并列.*2/);
});

test('装箱：旋转后两边同缺 64，两个真实缺口都要画；不把只过一条边说成能放下',()=>{
  const m=packing({...load('packing'),inside:[270,410,186]});
  assert.deepEqual(m.rows.map(row=>row[5]),['−64','+20','−64']);
  assert.match(m.stops[2].metric.label,/宽、深各缺/);
  const shot=frame(m,2);
  assert.deepEqual(shot.label.map(([,t])=>t).sort(),['超出净宽 64 mm','超出净深 64 mm'].sort());
  const cut=shot.face.filter(([,c])=>c==='#e58772');
  assert.equal(cut.length,2);
  const missing=cut.map(([pts])=>Math.hypot(...pts[0].map((x,i)=>x-pts[1][i])));
  close(missing[0],missing[1]);close(missing[0],64*4.1/410);
  assert.equal(shot.dot.length,4);
});

test('装箱：毫米换米的实体和判定不变；恰好贴边不能暗示存在操作余地',()=>{
  const a=load('packing'),b={...a,inside:a.inside.map(x=>x/1000),itemSize:a.itemSize.map(x=>x/1000),unit:'m'};
  const before=packing(a),after=packing(b);
  assert.equal(after.stops[1].metric.value,'0.059 m');
  assert.equal(after.stops[2].metric.value,'0.025 m');
  for(const k of [0,1,2]){
    const corners=s=>frame(s,k).face.slice(0,6).flatMap(([p])=>p.flat());
    const c=corners(after);corners(before).forEach((x,j)=>close(x,c[j]));
  }
  assert.match(packing({...a,inside:[334,390,250]}).stops[2].copy,/贴边/);
});

test('净距：平移到大标高基准，微小正值、接触和负值不能合成同一个读数',()=>{
  const b=load('clearance');b.required=.000001;b.runs[0].height=900000000;
  for(const [height,gap] of [[900000200.000001,.000001],[900000200,0],[900000199.999999,-.000001]]){
    b.runs[1].height=height;
    const m=clearance(b);
    assert.equal(m.solution.gap,gap);
    assert.equal(m.stops[2].metric.value,gap+' mm');
    assert.equal(m.rows[1][5],String(height));
    assert.match(m.stops[2].title,gap>0?/达到要求/:gap===0?/接触.*不足/:/相交/);
  }
});

test('净距：同中心完全包含，红带表示实际重叠，负净距不能冒充重叠厚度',()=>{
  const a=load('clearance');a.runs[1].height=a.runs[0].height;
  const m=clearance(a),shot=frame(m,2);
  assert.equal(m.solution.gap,-200);assert.equal(m.solution.overlap,160);
  assert.match(m.stops[2].copy,/实际重叠厚度为 160 mm/);
  const band=shot.face.find(([,color])=>color==='#ac2632')[0];
  const ruler=shot.line.find(([,color,width])=>color==='#a03729'&&width===2)[0];
  const extent=pts=>Math.max(...pts.map(p=>p[1]))-Math.min(...pts.map(p=>p[1]));
  close(extent(band)/extent(ruler),.8);
});

test('球面：换不对称端点和近极端点；两地须在首镜可见，橙弧只能在收正后成为直线',()=>{
  for(const [a,b] of [[-80,30],[-50,-80],[50,80],[80,-30]]){
    const m=globe({...load('globe'),places:[{label:'甲',lat:a,lon:0},{label:'乙',lat:b,lon:165}]});
    const [c0,c1]=m.stops.map(s=>s.camera);
    const arc=(shot,ink)=>shot.line.find(([,c])=>c===ink)[0];
    const orange=arc(frame(m,1),'#bb4a19');
    assert.ok(bow(orange,c0)>.08);
    assert.ok(bow(orange,c1)<1e-9);
    assert.ok(bow(arc(frame(m,1),'#20516e'),c1)>.08);
    for(const t of [0,.25,.5,.75,1]){
      const cam={yaw:c0.yaw+(c1.yaw-c0.yaw)*t,pitch:c0.pitch+(c1.pitch-c0.pitch)*t};
      const shot=frame(m,Math.round(t),cam,t);
      assert.deepEqual(shot.label.map(([,s])=>s),['甲','乙']);
      assert.deepEqual(arc(shot,'#bb4a19'),orange);
      assert.equal(arc(shot,'#20516e').length,orange.length);
    }
  }
});

if(process.env.WINTER_AUDIT_GRID==='1')test('航路换题网格：首镜到收正之间的采样视角也要保住两个端点', t=>{
  const base=load('globe');let count=0,accepted=0;
  for(let a=-80;a<=80;a+=10)for(let b=-80;b<=80;b+=10)for(let lon=25;lon<=175;lon+=10){
    count++;
    const brief={...base,places:[{label:'甲',lat:a,lon:0},{label:'乙',lat:b,lon}]};
    let m;
    try {m=globe(brief);}catch(err){
      assert.match(err.message,/极值|重合|辨认|指认|地图/);
      continue;
    }
    accepted++;
    const [c0,c1]=m.stops.map(s=>s.camera);
    for(let j=0;j<=8;j++){
      const f=j/8;
      const cam={yaw:c0.yaw+(c1.yaw-c0.yaw)*f,pitch:c0.pitch+(c1.pitch-c0.pitch)*f};
      const shot=frame(m,Math.round(f),cam,f);
      assert.equal(shot.label.length,2);
      for(const ink of ['#bb4a19','#20516e']){
        const segments=shot.line.filter(([,color])=>color===ink);
        assert.equal(segments.length,1);
        assert.equal(segments[0][0].length,81);
        if(j===0&&ink==='#bb4a19')assert.ok(bow(segments[0][0],cam)>=.08-1e-10);
        if(j===8&&ink==='#bb4a19')assert.ok(bow(segments[0][0],cam)<1e-7);
      }
    }
    const last=frame(m,2);
    assert.equal(last.label.length,2);
    assert.ok(last.line.some(([pts,color])=>color==='#6c4687'&&pts.length===19));
  }
  t.diagnostic(count+' 组，'+accepted+' 组能完整演示，其余须另选图。');
  assert.equal(count,4624);assert.ok(accepted>2000);
});
