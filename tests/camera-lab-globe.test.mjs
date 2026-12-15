import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeStudy} from '../skills/winter-deck/runtime/camera-lab/globe.mjs';

const fixture=n=>JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/camera-lab/globe-'+n+'.json',import.meta.url)));
const D=Math.PI/180, sin=Math.sin,cos=Math.cos;
const close=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,String(a)+' vs '+b);
const km=r=>+r.replace(/[^0-9]/g,'');
function shot(study,s,cam=study.stops[s].camera){
 const lines=[],dots=[],labels=[],all=[];
 const api={camera:cam,face(points,fill){all.push(...points)},line(points,color,width,opts){all.push(...points);lines.push({points,color,width,opts})},dot(p,col){all.push(p);dots.push(p)},label(p,text){all.push(p);labels.push(text)}};
 study.draw(api,s,s);
 return {lines,dots,labels,all};
}
function project(p,c){let y=c.yaw*D,l=c.pitch*D;return [p[0]*cos(y)-p[2]*sin(y),-p[0]*sin(y)*sin(l)+p[1]*cos(l)-p[2]*cos(y)*sin(l)];}
function bow(pts,c){const q=pts.map(p=>project(p,c)),[x,y]=q[0],e=q.at(-1),v=[e[0]-x,e[1]-y];return Math.max(...q.map(([p,h])=>Math.abs(v[0]*(h-y)-v[1]*(p-x))/Math.hypot(...v)));}
function route(s,col){return s.lines.find(x=>x.color===col)?.points;}
test('北、南两组独立核对：haversine 距离、沿恒向线逐段积分；保留实测代表点的纬度方向',()=>{
 for(const n of ['a','b']){const b=fixture(n),m=makeStudy(b),[p,q]=b.places;
 const p1=p.lat*D,p2=q.lat*D,dl=((q.lon-p.lon+540)%360-180)*D;
 const hav=sin((p2-p1)/2)**2+cos(p1)*cos(p2)*sin(dl/2)**2,expectedGC=6371*2*Math.asin(Math.sqrt(hav));
 const psi=x=>Math.log(Math.tan(Math.PI/4+x/2));const isopsi=y=>2*Math.atan(Math.exp(y))-Math.PI/2;
 let approxRh=0,prev=p1,N=5000;
 for(let i=1;i<=N;i++){const cur=isopsi(psi(p1)+(psi(p2)-psi(p1))*i/N);approxRh+=6371*Math.hypot(cur-prev,cos((cur+prev)/2)*dl/N);prev=cur;}
 assert.equal(km(m.rows[2][1]),Math.round(expectedGC));assert.equal(km(m.rows[3][1]),Math.round(approxRh));assert.equal(km(m.stops[1].metric.value),Math.round(approxRh-expectedGC));
 assert.ok(m.stops[2].metric.label.includes(n==='a'?'最北':'最南'));assert.ok(m.stops[2].metric.value===(n==='a'?'13.0°':'28.1°'));
 }
});
test('收正是镜头作用：第二视点橙弧与端点共线，蓝线仍弯；相同橙弧在首镜不共线',()=>{
 for(const n of ['a','b']){const s=makeStudy(fixture(n)),f0=shot(s,0),f1=shot(s,1);const gc=route(f1,'#bb4a19'),rh=route(f1,'#20516e');
  assert.ok(bow(gc,s.stops[0].camera)>.16);assert.ok(bow(gc,s.stops[1].camera)<1e-9);assert.ok(bow(rh,s.stops[1].camera)>.4);
  assert.deepEqual(route(f0,'#bb4a19'),gc);
 }
});
test('真正裁掉背面：经纬网、海岸、两条路线和标注点都在可见半球；背面不会显示城市标签',()=>{
 const s=makeStudy(fixture('a'));for(const c of [s.stops[0].camera,{yaw:5,pitch:8},{yaw:100,pitch:71}]){const eye=[cos(c.pitch*D)*sin(c.yaw*D),sin(c.pitch*D),cos(c.pitch*D)*cos(c.yaw*D)];const q=shot(s,0,c);for(const p of q.all)assert.ok(p.every(Number.isFinite)&&p.reduce((a,x,i)=>a+x*eye[i],0)>-1e-8);if(c.yaw===5)assert.deepEqual(q.labels,[]);}
});
test('等纬对称精确算例；换点重建几何和机位；换向不能改变球面距离',()=>{
 const b={...fixture('a'),places:[{label:'A',lat:40,lon:150},{label:'B',lat:40,lon:-150}]};
 const s=makeStudy(b),ref=6371*cos(40*D)*60*D,apex=Math.atan(Math.tan(40*D)/cos(30*D))/D;
 assert.equal(km(s.rows[3][1]),Math.round(ref));assert.equal(s.rows[4][1],apex.toFixed(1)+'°N');
 const rev=makeStudy({...b,places:b.places.slice().reverse()});assert.equal(rev.rows[2][1],s.rows[2][1]);assert.equal(rev.rows[3][1],s.rows[3][1]);
 const shifted=makeStudy({...b,places:[b.places[0],{...b.places[1],lon:-138}]});assert.notDeepEqual(route(shot(shifted,0),'#bb4a19'),route(shot(s,0),'#bb4a19'));assert.notEqual(shifted.stops[1].camera.yaw,s.stops[1].camera.yaw);
});
test('不该收：同一点、赤道近重合、对跖、不越过顶点、靠近极点、乱码字段',()=>{
 for(const ps of [[[0,0],[0,0]],[[0,10],[0,70]],[[10,0],[-10,180]],[[20,0],[21,1]],[[89,7],[45,60]],[[35,'4'],[35,80]]]){
  assert.throws(()=>makeStudy({...fixture('a'),places:ps.map(([lat,lon],i)=>({label:String(i),lat,lon}))}));}
});
