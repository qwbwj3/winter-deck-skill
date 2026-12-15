import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeStudy} from '../skills/winter-deck/runtime/camera-lab/window.mjs';
const read=(v='a')=>JSON.parse(readFileSync(new URL('../skills/winter-deck/examples/camera-lab/window-'+v+'.json',import.meta.url)));
const toMinute=s=>{const [h,m]=s.split(':').map(Number);return 60*h+m};
const eq=(a,b)=>assert.deepEqual(a,b);
test('09:50 点名全齐仍只够 15 分；10:40–10:55 两端都可开始',()=>{
 const m=makeStudy(read()),s=m.solution;
 eq(s.common,[['09:35','10:05'],['10:40','11:40']]);eq(s.starts,[['10:40','10:55']]);
 eq(s.parts,[15,20,25,30]);eq(s.count,16);eq(s.shortest,15);eq(s.limits,['客服']);
 eq(m.solutionFor(60).starts,[['10:40','10:40']]);eq(m.solutionFor(61).count,0);
});
test('两段相加大于一小时，最长仍只有 50 分，不能把空档拼接',()=>{
 const s=makeStudy(read('b')).solution;eq([s.together,s.maximum,s.count],[85,50,0]);eq(s.starts,[]);
});
test('独立逐分钟列举两题所有允许时长，和区间算法逐个起点一致',()=>{
 for(const name of ['a','b']){
  const b=read(name),m=makeStudy(b),open=toMinute(b.start),end=toMinute(b.end);
  const free=Array.from({length:end-open},(_,i)=>b.lanes.every(l=>l.free.some(([a,z])=>toMinute(a)<=i+open&&i+open<toMinute(z))));
  for(let d=5;d<=end-open;d++){
   const oracle=[];for(let t=0;t<=end-open-d;t++)if(free.slice(t,t+d).every(Boolean))oracle.push(t+open);
   const s=m.solutionFor(d);eq(s.count,oracle.length);
   eq(s.starts.flatMap(([a,b])=>Array.from({length:toMinute(b)-toMinute(a)+1},(_,i)=>toMinute(a)+i)),oracle);
  }
 }
});
test('相邻不留缝先合并；一分钟中断不可穿越；非同一时钟或无误判时拒绝',()=>{
 const b=read(),p=b.lanes[2];p.free.splice(1,1,['10:40','11:10'],['11:10','11:40']);eq(makeStudy(b).solution.count,16);
 p.free[2][0]='11:11';eq(makeStudy(b).solution.count,0);
 for(const f of [x=>x.sameClock=false,x=>x.focus='10:45',x=>x.lanes[0].free[1][0]='09:41',x=>x.lanes[1].free[1][1]='24:70',x=>x.lanes[0].label=x.lanes[1].label,x=>x.duration=13.2]){
   const x=read();f(x);assert.throws(()=>makeStudy(x));
 }
});
test('俯视日历与最终余时剖面使用同一批楔面，保留真实时间宽度及正交深度',()=>{
 const m=makeStudy(read());
 const faces=k=>{const a=[];m.draw({face:(pp,c,s,o)=>{if(pp.length===4)a.push(pp)},dot(){},label(){},line(){}},k,k);return a};
 const a=faces(0),b=faces(2);eq(a,b);
 eq(m.stops[0].camera.pitch,90);eq(m.stops[2].camera.pitch,0);eq(m.stops[2].camera.yaw,0);
 const [p,q,r]=a[0];assert.ok(q[0]>p[0]&&q[1]<p[1]&&r[2]>q[2]);
 assert.ok(Math.abs((q[0]-p[0])/7.64-65/180)<1e-10);
});
