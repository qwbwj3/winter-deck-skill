const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const numberAt = (value, name) => {
  if (!Number.isFinite(value) || value <= 0 || value > 1e9 || Math.round(value * 1000) / 1000 !== value) {
    throw Error(name + ' 必须为正数，最多 3 位小数且不超过十亿。');
  }
  return value;
};
const textAt = (v, name, cap) => {
  if (typeof v !== 'string' || !v.trim() || Array.from(v.trim()).length > cap) throw Error(name + ' 缺失或过长（最多 ' + cap + ' 字符）。');
  return v.trim();
};
const round3 = v => Math.round(v * 1000) / 1000;

function validateBrief(brief) {
  if (!brief || brief.format !== 'winter-conduit/v1') throw Error('简报 format 必须为 winter-conduit/v1。');
  if (!Array.isArray(brief.stages) || brief.stages.length < 3 || brief.stages.length > 5) throw Error('stages 必须包含 3 到 5 个串联环节。');
  const ids = new Set(), names = new Set();
  const stages = brief.stages.map((st, i) => {
    if (!st || typeof st !== 'object') throw Error('第 ' + (i + 1) + ' 个环节格式错误。');
    const id = textAt(st.id, 'id', 72);
    const label = textAt(st.label, 'label', 50);
    const short = textAt(st.short ?? st.label, '环节短名 short', 10);
    if (ids.has(id) || names.has(short)) throw Error('环节 id 或显示短名重复：' + id);
    ids.add(id); names.add(short);
    const capacity = numberAt(st.capacity, id + ' 的 capacity');
    const min = numberAt(st.min === undefined ? Math.max(.001, round3(capacity * .25)) : st.min, id + ' 的 min');
    const max = numberAt(st.max === undefined ? round3(capacity * 2.2) : st.max, id + ' 的 max');
    if (max <= min || capacity < min || capacity > max) throw Error('环节 ' + id + ' 的 min/max 范围或初始值非法。');
    const scale = [1, 10, 100, 1000].find(k => [min, max, capacity].every(v => Math.abs(v*k-Math.round(v*k))<1e-6));
    return { id, label, short, note: String(st.note || '').trim(), capacity, min, max, step: 1/(scale || 1000) };
  });
  const caps = stages.map(s => s.capacity);
  const lo = Math.min(...caps), hi = Math.max(...caps);
  if (hi / lo < 1.35) throw Error('各环节初始容量过于接近，不能直观看出扩错位置的代价。');
  if (Math.min(...stages.map(s => s.min)) / Math.max(...stages.map(s => s.max)) < .001) {
    throw Error('量程过大，最小截面不便投影读数。缩小滑块范围或改用数值表。');
  }
  // Never silently substitute a different explanatory stage.
  let illusionIdx = stages.findIndex(s => s.id === brief.illusionStage);
  if (brief.illusionStage === undefined) {
    illusionIdx = stages.reduce((k,s,i) => s.capacity > lo && s.max > s.capacity && (k<0 || caps[k]<s.capacity) ? i : k,-1);
  }
  if (illusionIdx < 0 || caps[illusionIdx] <= lo || stages[illusionIdx].max <= caps[illusionIdx]) {
    throw Error('illusionStage 必须指向可扩容的非瓶颈环节。');
  }
  const illusionBoost = brief.illusionBoost === undefined ? 1.35 : brief.illusionBoost;
  if (!Number.isFinite(illusionBoost) || illusionBoost <= 1 || illusionBoost > 10) throw Error('illusionBoost 需大于 1 且不超过 10。');
  return {
    title: textAt(brief.title, 'title', 72),
    subtitle: textAt(brief.subtitle ?? '同一条链上的产能与产出', 'subtitle', 72),
    context: String(brief.context || '').trim(),
    boundary: brief.boundary==null?'':textAt(brief.boundary,'数据边界 boundary',58),
    unit: textAt(brief.unit, '共用单位 unit', 12),
    metricName: textAt(brief.metricName ?? '稳态产出上限', 'metricName', 28),
    source: textAt(brief.source, '数据来源或教学假设 source', 800),
    stages, illusionIdx, illusionBoost
  };
}

export function buildModel(rawBrief) {
  const cfg=validateBrief(rawBrief);
  const { stages, illusionIdx, illusionBoost }=cfg;
  const N=stages.length, baseCaps=stages.map(s=>s.capacity);
  // Fixed shared scale for the entire presentation. No neck pinching, flare,
  // artistic minimum radius or change in normalization when a slider moves.
  const refMax=Math.max(...stages.map(s=>s.max));
  const capToRadius=cap=>.825*Math.sqrt(cap/refMax);
  const capUp=(i,v,ratio)=>{
    const {max,step}=stages[i];
    return round3(Math.min(max,Math.max(v+step,Math.round(v*ratio/step)*step)));
  };

  function solveState(capacities=baseCaps){
    if(!Array.isArray(capacities)||capacities.length!==N)throw Error('请给出各站当前容量。');
    const caps=capacities.map((v,i)=>{
      if(!Number.isFinite(v)||v<stages[i].min||v>stages[i].max)throw Error(stages[i].short+' 的产能超出设定范围。');
      return v;
    });
    const throughput=Math.min(...caps);
    // Only exact minima bind; a nearby station is not a constraint yet.
    const bottleneckIndices=[],nearIndices=[];
    caps.forEach((v,i)=>{
      if(v===throughput)bottleneckIndices.push(i);
      else if(v-throughput<=throughput*.015+4*Number.EPSILON*Math.max(v,throughput))nearIndices.push(i);
    });
    const firstBn=bottleneckIndices[0];
    const details=caps.map((cap,i)=>{
      const utilization=throughput/cap, idle=1-utilization, isBottleneck=bottleneckIndices.includes(i);
      const isUpstream=i<firstBn, isDownstream=!isBottleneck && i>firstBn;
      // Visual cues only: not pressure measurements or a fluid simulation.
      const fill=isBottleneck ? .90 : isUpstream ? .82+.10*idle : .16+.72*utilization;
      const pressure=isBottleneck ? .72 : isUpstream ? .48+.34*(i+1)/firstBn : .1+.22*utilization;
      return {index:i,id:stages[i].id,label:stages[i].label,short:stages[i].short,
        capacity:cap,radius:capToRadius(cap),utilization,idle,fill,pressure,
        velocity:.28+1.45*utilization,isBottleneck,near:nearIndices.includes(i),isUpstream,isDownstream};
    });
    return { capacities:caps,throughput,maxRef:refMax,firstBn,bottleneckIndices,nearIndices,
      bottleneck:details[firstBn],bottlenecks:bottleneckIndices.map(i=>details[i]),
      systemWaste:details.reduce((s,d)=>s+d.idle,0)/N,stages:details };
  }

  function sampleAxial(s,state){
    const st=state||solveState(baseCaps),x=clamp(s,0,1)*N,i=Math.min(N-1,Math.floor(x)),local=x-i;
    const band=.20;
    const j=local<band&&i>0?i-1:local>1-band&&i<N-1?i+1:i;
    const w=j===i?0:.5*(1-smoothstep(0,band,j<i?local:1-local));
    const a=st.stages[i],b=st.stages[j],blend=k=>a[k]*(1-w)+b[k]*w;
    return { r:blend('radius'), fill:blend('fill'), pressure:blend('pressure'), velocity:blend('velocity'),
      bnWeight:Number(a.isBottleneck)*(1-w)+Number(b.isBottleneck)*w, stageIdx:i };
  }
  function trial(capacities,kind){
    const before=solveState(capacities);
    let affected;
    if(kind==='constraint') {
      affected=before.bottleneckIndices.slice();
      if(affected.some(i=>capacities[i]===stages[i].max))affected=[];
    } else if(kind==='other'){
      const eligible=i=>!before.stages[i].isBottleneck&&capacities[i]<stages[i].max;
      const i=eligible(illusionIdx)?illusionIdx:stages.findIndex((_,j)=>eligible(j));
      affected=i<0?[]:[i];
    } else throw Error('未知试调。');
    const updated=capacities.map((v,i)=>affected.includes(i)?capUp(i,v,kind==='constraint'?1.8:1.45):v);
    const after=solveState(updated);
    return {affected,before,after,delta:round3(after.throughput-before.throughput)};
  }
  const baseState=solveState(baseCaps),illusionCaps=baseCaps.slice();
  illusionCaps[illusionIdx]=capUp(illusionIdx,baseCaps[illusionIdx],illusionBoost);
  if(illusionCaps[illusionIdx] <= baseCaps[illusionIdx] || illusionCaps[illusionIdx]/baseCaps[illusionIdx]<1.05) {
    throw Error('非瓶颈试调差异过小，选择可扩容至少 5% 的环节。');
  }
  const illusionState=solveState(illusionCaps);
  // The station planes coincide only down the pipe axis at the second stop.
  const cameraStops=[{yaw:21,pitch:16},{yaw:90,pitch:0},{yaw:-9,pitch:18}];
  const sections=state=>state.stages.map((d,i)=>({id:d.id,x:5.6*((i+.5)/N-.5),r:d.radius}));
  return {...cfg,count:N,baseCaps,baseState,illusionCaps,illusionState,refMax,
    capToRadius,solveState,sampleAxial,trial,cameraStops,sections};
}

if(typeof globalThis!=='undefined')globalThis.WinterConduitModel={buildModel};
