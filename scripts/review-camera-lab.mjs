#!/usr/bin/env node
// A finite research loop. A failed group remains a candidate; fix its input/model, then rerun.
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const ROOT=fileURLToPath(new URL('../',import.meta.url));
const SK='skills/winter-deck', KINDS=['clearance','packing','globe','frontier','helix','timefold','clocks','window','pareto'];
const HELP='node scripts/review-camera-lab.mjs [--only clearance|packing|globe|frontier|helix|timefold|clocks|window|pareto] [--fixtures DIR] [--out REPORT.json] [--build-dir DIR]';
const fail=(ok,msg)=>{if(!ok)throw Error(msg)};
const fine=x=>typeof x==='number'&&Number.isFinite(x);
const vec=p=>Array.isArray(p)&&p.length===3&&p.every(fine);
const flag=(t,msg)=>fail(t,msg);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const d=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const direction=c=>{const p=c.pitch*Math.PI/180,y=c.yaw*Math.PI/180;return [Math.cos(p)*Math.sin(y),Math.sin(p),Math.cos(p)*Math.cos(y)]};
const round=x=>Math.round(x*1000)/1000;
function camera(c){flag(c&&fine(c.pitch)&&fine(c.yaw)&&Math.abs(c.pitch)<=90,'无效的相机 yaw/pitch');flag(c.zoom==null||fine(c.zoom)&&c.zoom>0,'无效的缩放');flag(c.target==null||vec(c.target),'无效的相机焦点');return c;}
function blend(a,b,t){
 const mix=(x,y)=>x+t*(y-x), v=a.target||[0,0,0],w=b.target||[0,0,0], short=((b.yaw-a.yaw+540)%360+360)%360-180;
 return {yaw:a.yaw+short*t,pitch:mix(a.pitch,b.pitch),zoom:mix(a.zoom??1,b.zoom??1),target:v.map((x,i)=>mix(x,w[i]))};
}
const id=p=>p.map(v=>Math.round(v*1e6)).join(',');
function inspectFrame(m,kind,step,t,c){
 const anchors=new Map(), groups=[], counts={line:0,face:0,dot:0,label:0};
 function take(op,points,opts,ink,width){
  flag(Array.isArray(points)&&points.length>=(op==='face'?3:op==='line'?2:1),'退化指令 '+op);
  if(ink!==undefined)flag(typeof ink==='string'&&ink.trim(),'无效绘制颜色');
  if(width!==undefined)flag(fine(width)&&width>=0,'无效线宽/标记半径');
  for(const [k,x] of Object.entries(opts||{})){if(typeof x==='number')flag(fine(x),'样式数值不是有限数 '+k);}
  const visible=(opts?.opacity??1)>.04;
  const core=visible&&(kind==='globe'?op==='line'&&width>=3&&points.length>=6:op==='face'||(kind==='packing'&&op==='line'&&points.length===2));
  for(const p of points){flag(vec(p),'世界坐标不是有限三元组：'+op);if(core)anchors.set(id(p),p);}
  if(core)groups.push(points.map(id).join('|'));
  counts[op]++;
 }
 const api={camera:c,face:(p,col,stroke,o)=>take('face',p,o,col),line:(p,col,w,o)=>take('line',p,o,col,w),
  dot:(p,col,r,o)=>take('dot',[p],o,col,r),label:(p,text,o)=>{flag(typeof text==='string'&&text.trim(),'空图注');take('label',[p],o);}};
 m.draw(api,step,t);
 flag(counts.face+counts.line>0,'此帧没有形体');
 return {counts,anchors,geometry:hash(groups.sort())};
}
function spatialSpread(anchors){
 const points=[...anchors.values()];flag(points.length>=4,'主体锚点不足以证明有深度');
 const p=points[0],sub=(a,b)=>a.map((x,i)=>x-b[i]);
 const furthest=f=>points.reduce((best,x)=>f(x)>f(best)?x:best,points[0]);
 const q=furthest(x=>d(p,x)),pq=sub(q,p);
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const r=furthest(x=>Math.hypot(...cross(pq,sub(x,p)))),n=cross(pq,sub(r,p)),l=Math.hypot(...n);
 flag(l>1e-10,'主体锚点全在一条直线上');
 const thickness=Math.max(...points.map(x=>Math.abs(dot(sub(x,p),n))/l)),fraction=thickness/Math.max(d(p,q),1e-8);
 flag(fraction>.008,'主体落在一张薄平面上，不能靠旋转平面凑出 3D 镜头');
 return round(fraction);
}
function directionalProof(a,b,c,dest){
 // Ignore pan and zoom: the unit-length foreshortening can change only when a view direction changes.
 const e=direction(c),f=direction(dest),angle=Math.acos(Math.max(-1,Math.min(1,dot(e,f))))*180/Math.PI;
 flag(angle>=12&&angle<170,'相邻停点没有足够的不同视向（'+round(angle)+'°）');
 const common=Array.from(a.anchors,([k,p])=>b.anchors.has(k)?p:null).filter(Boolean);
 flag(common.length>=3,'两镜缺少至少三个保持原世界坐标的主体锚点');
 // Bound cost on dense models; deterministically span the complete sorted point set.
 common.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);const set=common.length<=180?common:Array.from({length:180},(_,i)=>common[Math.round((common.length-1)*i/179)]);
 let best=null;
 for(let i=0;i<set.length;i++)for(let j=i+1;j<set.length;j++){
  const p=set[i],q=set[j],len=d(p,q);if(len<.65)continue;
  const v=q.map((x,k)=>(x-p[k])/len), proj=w=>Math.sqrt(Math.max(0,1-dot(v,w)**2));
  const from=proj(e),to=proj(f),delta=Math.abs(from-to);if(!best||delta>best.delta){
   best={delta,span:len,from,to,worldAnchors:[p,q].map(pt=>pt.map(round))};
  }
 }
 flag(best&&best.delta>=.18,'同一主体的稳定锚点未展示可辨的缩短／展开（单位长度投影差须 ≥ 0.18）');
 return {angleDeg:round(angle),sharedModelPoints:common.length,worldAnchors:best.worldAnchors,worldSpan:round(best.span),projectedLengthRatios:[round(best.from),round(best.to)]};
}
function briefTest(brief,kind,makeStudy){
 flag(brief?.kind===kind,'简报类型与组别不同');
 for(const k of ['title','context','source'])flag(typeof brief[k]==='string'&&brief[k].trim(),'缺少 '+k);
 const m=makeStudy(brief);
 flag(Array.isArray(m.stops)&&m.stops.length===3,'需要三个停点');flag(Array.isArray(m.rows)&&m.rows.length>0&&Array.isArray(m.columns)&&m.columns.length>0,'缺少核对表');
 for(const row of m.rows)flag(Array.isArray(row)&&row.length===m.columns.length&&row.every(x=>typeof x==='string'||fine(x)),'核对表列数／值有误');
 for(const s of m.stops){camera(s.camera);for(const v of [s.label,s.title,s.copy,s.metric?.label,s.metric?.value])flag(typeof v==='string'&&v.trim(),'停点文案或读数为空');}
 const stops=m.stops.map((s,i)=>inspectFrame(m,kind,i,i,s.camera));
 const shots=stops.map((s,i)=>({t:i,primitives:s.counts,offPlaneRatio:spatialSpread(s.anchors)}));
 const moves=[];
 for(let i=0;i<2;i++){
  for(const frac of [.25,.5,.75]){const f=inspectFrame(m,kind,Math.round(i+frac),i+frac,blend(m.stops[i].camera,m.stops[i+1].camera,frac));shots.push({t:i+frac,primitives:f.counts});}
  moves.push(directionalProof(stops[i],stops[i+1],m.stops[i].camera,m.stops[i+1].camera));
 }
 return {m,summary:{title:brief.title,shots:shots.sort((a,b)=>a.t-b.t),moves}};
}
function runNode(args){const r=spawnSync(process.execPath,args,{cwd:ROOT,encoding:'utf8',timeout:90000,maxBuffer:1024*1024});if(r.error)throw r.error;flag(r.status===0,(r.stderr+'\n'+r.stdout).trim().slice(-3600)||'子进程退出 '+r.status);return r.stdout;}
function readOpts(args){let o={};for(let i=0;i<args.length;i+=2){const a=args[i],v=args[i+1];flag(['--only','--fixtures','--out','--build-dir'].includes(a)&&v&&!v.startsWith('--')&&!o[a],HELP);o[a]=v;}
 flag(!o['--only']||KINDS.includes(o['--only']),HELP);flag(!o['--out']||path.extname(o['--out'])==='.json','--out 必须是 .json 审查报告');return o;}
function saveOutput(file,value){const target=path.resolve(file);fs.mkdirSync(path.dirname(target),{recursive:true});const tmp=target+'.'+randomUUID()+'.tmp';fs.writeFileSync(tmp,JSON.stringify(value,null,2)+'\n',{flag:'wx'});try{fs.renameSync(tmp,target);}finally{fs.rmSync(tmp,{force:true});}}
async function main(o){
 const dir=path.resolve(o['--fixtures']||path.join(ROOT,SK,'examples/camera-lab'));
 let build=null;if(o['--build-dir']){const target=path.resolve(o['--build-dir']);fs.mkdirSync(target,{recursive:true});build=fs.mkdtempSync(path.join(target,'run-'));}
 const report={schema:'winter-camera-lab-review/v1',runAt:new Date().toISOString(),scope:'离线数值与空间几何必要条件；不能代替实播判读或作者收录。',status:null,groups:[]};
 for(const kind of o['--only']?[o['--only']]:KINDS){
  const g={kind,fixtures:{},checks:[],failures:[]};report.groups.push(g);
  async function check(name,fn){try{const result=await fn();g.checks.push({name,pass:true});return result;}catch(err){g.failures.push({name,message:String(err.message||err),repair:'修正 '+kind+' 的对应输入、模型或验证，再用 --only '+kind+' 复审；通过后全组重跑。'});g.checks.push({name,pass:false});return null;}}
  const module=await check('加载组件',()=>import(new URL('../'+SK+'/runtime/camera-lab/'+kind+'.mjs',import.meta.url)));
  await check('本组独立 oracle、边界及变更测试',()=>runNode(['--test',path.join(ROOT,'tests/camera-lab-'+kind+'.test.mjs')]));
  const inputs=[],studies=[];
  if(module)for(const n of ['a','b']){
   const file=path.join(dir,kind+'-'+n+'.json');
   await check('样例 '+n+'：三停点、六过渡帧、相邻镜头方向和透缩',()=>{
    const input=JSON.parse(fs.readFileSync(file,'utf8')),s=briefTest(input,kind,module.makeStudy);
    inputs.push(input);studies.push(s.m);g.fixtures[n]=s.summary;
   });
   if(build)await check('构建 '+n+' 离线 HTML',()=>runNode([path.join(ROOT,SK,'scripts/camera-lab.mjs'),file,'--out',path.join(build,kind+'-'+n+'.html')]));
  }
  await check('同机位换数据改变主体，换文案不改变主体',()=>{
   flag(studies.length===2,'两套样例未都通过，不能判定复用');
   const signature=(m,cams)=>cams.map(cam=>inspectFrame(m,kind,1,1,cam).geometry);
   const cams=studies.map(s=>s.stops[1].camera),sg=studies.map(m=>signature(m,cams));
   flag(hash(sg[0])!==hash(sg[1]),'换了题目、文案或机位，主体几何仍无变化');
   const changed=module.makeStudy({...inputs[0],title:'文字对照',context:'文字对照',source:'文字对照'});
   flag(hash(sg[0])===hash(signature(changed,cams)),'只改文案影响了几何');g.geometryFingerprint=sg;
  });
  g.pass=g.failures.length===0;
 }
 report.status=report.groups.every(g=>g.pass)?'geometry-checks-pass':'needs-revision';
 if(build)report.buildDirectory=build;
 if(o['--out'])saveOutput(o['--out'],report);
 for(const g of report.groups){console.log((g.pass?'PASS ':'FIX  ')+g.kind+' · '+Object.keys(g.fixtures).length+'/2 inputs');for(const f of g.failures)console.error('  '+f.name+': '+f.message+'\n  '+f.repair);}
 console.log(report.status+' · '+report.scope+(o['--out']?'\n'+path.resolve(o['--out']):''));if(report.status!=='geometry-checks-pass')process.exitCode=1;
}
export {directionalProof,spatialSpread};
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv[2]==='--help')console.log(HELP);else try{await main(readOpts(process.argv.slice(2)));}catch(err){console.error(err.message);process.exitCode=2;}
}
