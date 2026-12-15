import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import '../skills/winter-deck/runtime/conduit/scene.js';
import { buildModel } from '../skills/winter-deck/runtime/conduit/model.mjs';
import { renderOffline } from '../skills/winter-deck/scripts/conduit.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EX = path.resolve(HERE, '../skills/winter-deck/examples');

test('A（推理等效容量）与 B（五站装配线）分别验证稳态上限及非瓶颈扩容零增益', () => {
  const briefA = JSON.parse(fs.readFileSync(path.join(EX, 'conduit-a.json'), 'utf8'));
  const modelA = buildModel(briefA);
  assert.equal(modelA.baseState.bottleneck.id, 'hbm');
  assert.equal(modelA.baseState.throughput, 145);
  assert.equal(modelA.illusionState.throughput, 145, '扩宽非瓶颈 GPU 算力不得增加总吞吐');
  assert.ok(modelA.baseState.stages[0].pressure > modelA.baseState.stages[2].pressure, '上游憋压应高于下游');
  assert.ok(modelA.baseState.stages[0].fill > modelA.baseState.stages[2].fill + 0.4, '上游液面应远高于下游空转细流');

  const briefB = JSON.parse(fs.readFileSync(path.join(EX, 'conduit-b.json'), 'utf8'));
  const modelB = buildModel(briefB);
  assert.equal(modelB.baseState.bottleneck.id, 'inspection');
  assert.equal(modelB.count, 5);
  assert.equal(modelB.baseState.throughput, 3600/20);
  assert.equal(modelB.baseState.throughput, 180);
  assert.equal(modelB.illusionState.throughput, 180);
  assert.deepEqual(modelB.illusionCaps,[360,420,180,420,240]);
  const after=modelB.trial(modelB.illusionCaps,'constraint').after;
  assert.equal(after.throughput,3600/15);
  assert.equal(after.bottleneck.id,'pack');
  assert.equal(after.stages[4].utilization,1);
});

test('放宽原瓶颈超过次窄环节时，朱红瓶颈自动动态转移至新咽喉', () => {
  const briefA = JSON.parse(fs.readFileSync(path.join(EX, 'conduit-a.json'), 'utf8'));
  const modelA = buildModel(briefA);
  // Widen HBM from 145 -> 900; next narrowest stage is net (760)
  const widened = modelA.solveState([920, 900, 880, 760]);
  assert.equal(widened.throughput, 760);
  assert.equal(widened.bottleneck.id, 'net');
  assert.equal(widened.firstBn, 3);
  assert.ok(widened.stages[2].fill > 0.75, '瓶颈移到末段后，GPU 算力段液面应随之充盈');
});

test('拒收各段容量过于接近、重复 id 或非法范围的简报', () => {
  const base = JSON.parse(fs.readFileSync(path.join(EX, 'conduit-a.json'), 'utf8'));
  const flat = structuredClone(base);
  flat.stages.forEach(s => { s.capacity = 500; });
  assert.throws(() => buildModel(flat), /过于接近/);

  const dup = structuredClone(base);
  dup.stages[1].id = dup.stages[0].id;
  assert.throws(() => buildModel(dup), /重复/);

  const badCap = structuredClone(base);
  badCap.stages[0].capacity = -10;
  assert.throws(() => buildModel(badCap), /正数/);
});

test('离线构建 WebGL2 PBR 串联瓶颈管单文件 HTML 确定性输出且零外部依赖', () => {
  const briefA = JSON.parse(fs.readFileSync(path.join(EX, 'conduit-a.json'), 'utf8'));
  const r1 = renderOffline(briefA);
  const r2 = renderOffline(briefA);
  assert.equal(r1.html, r2.html);
  assert.ok(r1.html.includes('WinterConduitScene'));
  assert.ok(r1.html.includes('webgl2'));
  assert.ok(!/https?:\/\/[^\s"'<>]+\.(js|css)/i.test(r1.html), '禁止引入外部 JS/CSS CDN');
});

const brief = (key='a') => JSON.parse(fs.readFileSync(path.join(EX, 'conduit-'+key+'.json'),'utf8'));

test('770 is near the 760 outlet, never the binding stage; ties must be released together',()=>{
  const m=buildModel(brief());
  const v=[920,770,880,760],st=m.solveState(v);
  assert.deepEqual(st.bottleneckIndices,[3]);assert.equal(st.bottleneck.id,'net');assert.deepEqual(st.nearIndices,[1]);
  const next=m.trial(v,'constraint');assert.deepEqual(next.affected,[3]);
  assert.equal(next.after.bottleneck.id,'hbm');assert.equal(next.after.throughput,770);assert.equal(next.delta,10);
  const tie=[920,760,880,760];assert.deepEqual(m.solveState(tie).bottleneckIndices,[1,3]);
  assert.equal(m.solveState([920,1090,880,760]).throughput,760);
  const simultaneous=m.trial(tie,'constraint');assert.deepEqual(simultaneous.affected,[1,3]);assert.equal(simultaneous.after.throughput,880);
  const all=m.solveState([760,760,760,760]);assert.equal(all.bottlenecks.length,4);
  assert.deepEqual(m.trial(all.capacities,'other').affected,[]);
  const atMax=m.trial([1200,1100,1200,1200],'constraint');assert.deepEqual(atMax.affected,[]);assert.equal(atMax.delta,0);
});

test('one fixed cross-section scale: arbitrary capacities and every blended passage preserve the smallest effective area',()=>{
  const m=buildModel(brief());
  assert.equal(m.illusionCaps[2],1197);
  for(const v of [m.baseCaps,m.illusionCaps,[920,770,880,760],[800,650,650,900],[630,705,900,360]]){
    const st=m.solveState(v),areas=m.sections(st).map(q=>Math.PI*q.r*q.r);
    const norm=Math.PI*m.capToRadius(m.refMax)**2/m.refMax;
    for(let i=0;i<v.length;i++){
      assert.ok(Math.abs(areas[i]/norm-v[i])<1e-8);
      assert.equal(m.sampleAxial((i+.5)/v.length,st).r,m.sections(st)[i].r);
    }
    let lo=Infinity;
    for(let i=0;i<=600;i++)lo=Math.min(lo,m.sampleAxial(i/600,st).r);
    assert.ok(Math.abs(Math.PI*lo*lo/norm-Math.min(...v))<1e-8);
  }
});
test('full section alignment needs the second viewpoint; orbit, return and all tween projections keep the measured bores in frame',()=>{
  const {cameraAt,rims}=globalThis.WinterConduitScene;
  for(const name of ['a','b'])for(const [W,H] of [[960,590],[358,190],[550,240],[301,166]]){
    const m=buildModel(brief(name)),s=m.illusionState;
    const shot=(i,y=0)=>rims(m,s,cameraAt(m,i,W,H,y));
    const spread=(rings)=>Math.max(...rings.map(r=>r.center.x))-Math.min(...rings.map(r=>r.center.x));
    assert.ok(spread(shot(0))>W*.28);
    assert.ok(spread(shot(1))<.0001);assert.ok(spread(shot(1,.3))>W*.1);assert.ok(spread(shot(2))>W*.28);
    const end=shot(1),cut=end[s.firstBn];
    const cutRadius=Math.hypot(cut.path[0].x-cut.center.x,cut.path[0].y-cut.center.y);
    for(const q of end){
      const p=q.path[0];
      assert.ok(Math.abs((Math.hypot(p.x-q.center.x,p.y-q.center.y)/cutRadius)**2-s.stages.find(d=>d.id===q.id).capacity/s.throughput)<1e-5);
    }
    for(let i=0;i<=100;i++)for(const q of shot(i/50))for(const p of q.path)assert.ok(p.x>=0&&p.x<=W&&p.y>=0&&p.y<=H,'projection outside frame');
  }
});

test('unknown illustrative stage, malformed capacity, hidden overflows and non-comparable inputs are rejected',()=>{
  let b=brief();b.illusionStage='nonexistent';assert.throws(()=>buildModel(b),/illusionStage/);
  b=brief();b.illusionStage='hbm';assert.throws(()=>buildModel(b),/非瓶颈/);
  b=brief();b.stages[1].capacity='145';assert.throws(()=>buildModel(b),/正数/);
  b=brief();b.stages[0].short=b.stages[1].short;assert.throws(()=>buildModel(b),/重复/);
  b=brief();b.illusionBoost=NaN;assert.throws(()=>buildModel(b),/illusionBoost/);
  b=brief();b.stages[2].max=880;assert.throws(()=>buildModel(b),/非瓶颈/);
  b=brief();delete b.unit;assert.throws(()=>buildModel(b),/单位/);
  assert.throws(()=>buildModel(brief()).solveState([1,2,3]),/当前容量/);
  assert.throws(()=>buildModel(brief()).solveState([120,0,120,120]),/超出/);
});

test('offline controller: embedded and WebGL-less mode, replay, accessible values, near/ties and reverse navigation',()=>{
  const input=brief(),{html}=renderOffline(input);
  const script=html.match(/<script>'use strict';([\s\S]*)<\/script>/)[1];
  const listeners={},nodes=new Map(),rafTasks=new Map(),timers=new Map();
  let time=0,count=0;
  const getCtx=new Proxy({},{get:(_,prop)=>()=>{}});
  class El {
    constructor(){this.style={};this.dataset={};this.children=[];this.classList={add(){},toggle(){}};this.handlers={};this.attrs={}}
    append(...a){this.children.push(...a)}
    appendChild(c){this.children.push(c)}
    replaceChildren(...a){this.children=a}
    addEventListener(k,f){this.handlers[k]=f}
    setAttribute(k,v){this.attrs[k]=v}
    removeAttribute(k){delete this.attrs[k]}
    getBoundingClientRect(){return {width:350,height:217}}
    getContext(kind){return kind==='webgl2'?null:getCtx}
    querySelector(id){return get(id)}
    showModal(){this.open=true}
    close(){this.open=false}
  }
  function get(id){if(!nodes.has(id))nodes.set(id,new El());return nodes.get(id)}
  get('brief').textContent=JSON.stringify(input);get('gl').parentElement=get('stageWrap');
  const reduced={matches:false};
  const win={document:{getElementById:get,createElement:()=>new El(),addEventListener(){},documentElement:new El()},
    matchMedia:()=>reduced,location:{search:'?embed=1&gallery=1'},URLSearchParams,
    requestAnimationFrame:f=>{rafTasks.set(++count,f);return count},cancelAnimationFrame:i=>rafTasks.delete(i),
    setTimeout:f=>{timers.set(++count,f);return count},clearTimeout:i=>timers.delete(i),
    performance:{now:()=>time},addEventListener:(n,fn)=>listeners[n]=fn};
  win.self=win;win.top={};win.window=win;
  vm.runInNewContext(script,win);
  const w=win.WinterScene;
  const advance=()=>{
    const pending=[...timers.values()];timers.clear();time+=1200;pending.forEach(f=>f());
    const moving=[...rafTasks.values()];rafTasks.clear();time+=1200;moving.forEach(f=>f(time));
  };
  assert.equal(w.count,3);assert.equal(w.state.renderer,'canvas');assert.equal(w.state.demoPending,true);assert.ok(get('back').hidden);
  assert.equal(w.state.capacities[2],880);advance();assert.equal(w.state.capacities[2],1197);
  w.go(1);advance();assert.equal(w.state.capacities[2],1197);assert.equal(w.state.yaw,90);
  w.go(0);w.go(1);w.go(2);advance();assert.equal(w.state.output,145);assert.equal(w.index,2);assert.equal(w.state.moving,false);
  const slider=get('slidersWrap').children[1].children[1];
  slider.valueAsNumber=770;slider.handlers.input();advance();
  assert.equal(w.state.output,760);assert.match(get('measure').textContent,/流式输出/);assert.match(get('valveStatus').textContent,/显存带宽接近/);
  slider.valueAsNumber=760;slider.handlers.input();
  assert.match(get('measure').textContent,/并列/);assert.match(get('valveStatus').textContent,/只扩一站/);
  get('btnWidenBn').onclick();advance();assert.equal(w.state.output,920);
  get('data').onclick();listeners.keydown({key:'ArrowLeft',target:{}});assert.equal(w.index,2);get('closeLedger').onclick();
  reduced.matches=true;listeners.keydown({key:'Home',target:{},preventDefault(){}});assert.equal(w.index,0);
  assert.equal(w.state.demoPending,false);assert.equal(w.state.moving,false);assert.equal(w.state.liveCaps[2],1197);
  get('demo').onclick();assert.equal(w.state.liveCaps[2],880);
  get('demo').onclick();assert.equal(w.state.liveCaps[2],1197);
  w.go(1);w.go(2);assert.equal(w.state.output,920);get('btnResetCaps').onclick();assert.equal(w.state.liveCaps[2],880);
});

test('退货处理与教材交付：实际到达下一站才移交限制，并列不能只调一站',()=>{
  const service=buildModel(brief('returns'));
  assert.deepEqual(service.illusionCaps,[540,240,450,300]);
  assert.equal(service.illusionState.throughput,240);
  assert.deepEqual(service.solveState([540,300,450,300]).bottleneckIndices,[1,3]);
  assert.equal(service.trial(service.illusionCaps,'constraint').after.bottleneck.short,'退款');
  const kits=buildModel(brief('booklets'));
  assert.equal(kits.solveState([120,180,72]).throughput,72);
  assert.equal(kits.trial(kits.illusionCaps,'constraint').after.throughput,130);
  assert.deepEqual(kits.trial(kits.baseCaps,'constraint').after.bottleneckIndices,[1]);
});
