(()=>{
  const $=id=>document.getElementById(id);
  const model=globalThis.WinterConduitModel.buildModel(JSON.parse($('brief').textContent));
  const {baseState:base,illusionState:trial,illusionIdx,unit,stages}=model;
  const change=stages[illusionIdx],raised=trial.stages[illusionIdx].capacity;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),query=new URLSearchParams(location.search);
  const embedded=query.get('embed')==='1'||window.self!==window.top;
  const set=(k,v)=>{const e=typeof k==='string'?$(k):k;const s=String(v);if(e.textContent!==s)e.textContent=s};
  const fmt=n=>Number(n.toFixed(3)).toLocaleString('zh-CN',{maximumFractionDigits:3});
  const measure=v=>fmt(v)+' '+unit,names=s=>s.bottlenecks.map(d=>d.short).join('、');
  const node=(tag,word,cls)=>{const e=document.createElement(tag);if(word!=null)set(e,word);if(cls)e.className=cls;return e};
  const same=(a,b)=>a.every((v,i)=>v===b[i]);
  const hash=()=>!embedded&&/^#[123]$/.test(location.hash)?+location.hash[1]-1:0;
  $('back').hidden=embedded||!(query.get('gallery')==='1'||query.get('from')==='gallery'||document.referrer?.includes('index.html'));
  document.title=model.title;set('title',model.title);set('subtitle',model.subtitle);
  set('source','依据：'+model.source);
  set('context',model.context||'每个单位都经过全部环节，供给充足，各站可以连续、并行作业，暂不计停机和损耗。');
  set('scale','各站能力 · '+unit);
  set('metricName',model.metricName);
  const root=document.documentElement;
  root.dataset.long=String([...model.title].length>26);root.dataset.stages=String(model.count);
  root.dataset.wide=String(stages.some(t=>String(t.max).length>7||String(t.capacity).length>7));
  root.dataset.longNames=String(stages.some(t=>t.short.length>4));
  let cur=0,auto=0,demoPending=false,sandbox=trial.capacities.slice(),tip='',bad=-1;
  let drag=null,rendered='';
  const historyStack=[];
  const scene=globalThis.WinterConduitScene.mount($('gl'),$('hud'),null,model);
  const row=(items,tag='td')=>{
    const tr=node('tr');items.forEach(t=>tr.appendChild(node(tag,t)));return tr
  };
  const heads=['环节','原值','当前','试算利用率','原始说明'],body=$('ledger').querySelector('tbody');
  $('ledger').querySelector('thead').append(row(heads,'th'));
  function fillLedger(){
    const s=scene.getState(),tied=s.bottlenecks.length>1;
    body.replaceChildren(...s.stages.map((d,i)=>{
      const percent=d.isBottleneck?'100%':d.utilization>=.9995?'>99.9%':fmt(Math.round(d.utilization*1000)/10)+'%';
      const r=row([d.label+(d.isBottleneck?(tied?'（并列瓶颈）':'（瓶颈）'):d.near?'（接近）':''),
        fmt(base.stages[i].capacity),fmt(d.capacity),percent,stages[i].note||'']);
      r.dataset.role=d.isBottleneck?'limit':'station';
      Array.from(r.children).forEach((td,i)=>td.dataset.name=heads[i]);return r
    }));
    set('ledgerTitle',(cur===2?'试调与原值':'各站能力')+'（'+unit+'）');
    set('formula','取各站能力的最小值，整线上限为 '+measure(s.throughput)+'。利用率按这个上限除以本站能力计算，不是实测值。');
  }
  $('data').onclick=()=>{
    if(auto){clearTimeout(auto);auto=0}
    if(scene.getProof().moving)scene.finish();
    fillLedger();$('ledger').showModal();$('ledger').scrollTop=0;
    const list=$('ledger').querySelector('.scroll');list.scrollTop=0
  };
  $('closeLedger').onclick=()=>$('ledger').close();
  $('ledger').addEventListener('click',e=>{
    if(e.target!==e.currentTarget)return;const b=e.currentTarget.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.currentTarget.close()
  });
  function remember(a){
    if(!historyStack.length||!same(a,historyStack[historyStack.length-1])){
      historyStack.push(a.slice());if(historyStack.length>60)historyStack.shift()
    }
  }
  function endDrag(){
    if(!drag)return;if(!same(drag.caps,sandbox))remember(drag.caps);drag=null;
    $('undo').disabled=!historyStack.length
  }
  const rows=stages.map((s,i)=>{
    const line=node('div',null,'sl-row'),name=node('span',s.short,'sl-name');
    const input=node('input'),value=node('input',null,'sl-val');
    input.type='range';value.type='number';value.inputMode='decimal';
    name.title=s.label;
    for(const e of [input,value]){
      e.min=String(s.min);e.max=String(s.max);e.step=String(s.step);
      e.setAttribute('aria-label',s.short+(e===input?'额定能力，':'输入能力，')+unit)
    }
    input.addEventListener('pointerdown',()=>{endDrag();drag={i,caps:sandbox.slice()}});
    input.addEventListener('input',()=>{
      const caps=sandbox.slice();caps[i]=input.valueAsNumber;
      apply(caps,'manual',false,drag?.i!==i)
    });
    for(const event of ['pointerup','change','pointercancel','lostpointercapture','blur'])input.addEventListener(event,endDrag);
    value.addEventListener('change',()=>{
      const x=value.valueAsNumber;
      if(!value.value.trim()||!Number.isFinite(x)||x<s.min||x>s.max||+(Math.round(x/s.step)*s.step).toFixed(3)!==x){
        bad=i;value.value=String(sandbox[i]);value.setAttribute('aria-invalid','true');
        set('valveStatus',s.short+'请填 '+fmt(s.min)+' 至 '+measure(s.max)+'，'+(s.step===1?'取整数':'每次最小改动为 '+fmt(s.step))+'。保留原值。');return
      }
      const next=sandbox.slice();next[i]=x;apply(next,'manual',false)
    });
    value.addEventListener('keydown',e=>{
      if(e.key==='Escape'){value.value=String(sandbox[i]);value.blur()}
      else if(e.key==='Enter')value.blur()
    });
    line.append(name,input,value);$('slidersWrap').append(line);return {line,name,input,value}
  });
  const stepNames=['只改一站','找瓶颈','试调产能'];
  const tabs=stepNames.map((text,i)=>{
    const b=node('button',text);b.type='button';b.onclick=()=>go(i);
    $('steps').appendChild(b);return b
  });
  const result=(v,vs)=>v===vs?'上限不变':(v>vs?'比原来多 ':'比原来少 ')+measure(Math.abs(round3(v-vs)));
  const tag=(s)=>s.bottlenecks.length>1?'并列瓶颈：':'瓶颈：';
  function display(state,pose){
    const {throughput:v}=state,tied=state.bottlenecks.length>1;
    const current=state.capacities[illusionIdx],highlight=pose.selected;
    const view=pose.axial?'正对各站':pose.rotating?'':!$('resetOrbit').hidden?'已转动 · 可回正':'可拖动观察';
    const signature=[cur,...state.capacities,pose.renderer,pose.moving,pose.changing,view,pose.axial,highlight,tip,demoPending,historyStack.length].join('|');
    if(signature===rendered)return;
    rendered=signature;
    set('hudCam',view);set('val',measure(v));
    $('val').dataset.size=String(fmt(v).length>7||unit.length>6?'wide':fmt(v).length>4?'medium':'normal');
    $('stageWrap').setAttribute('aria-label',state.stages.map(s=>s.short+' '+fmt(s.capacity)).join('，')+'；单位 '+unit+'；整线上限 '+fmt(v));
    const legend=pose.axial?'红圈内是所有开口重合的部分。点站名比较。':pose.renderer==='canvas'||pose.alignment>.6?'按开口面积看各站能力。点站名比较。':'开口面积表示能力，水流示意方向。点站名比较。';
    set('legend',legend);
    $('legend').hidden=highlight>=0;$('inspection').hidden=highlight<0;
    if(highlight>=0){
      const d=state.stages[highlight],remaining=round3(d.capacity-v);
      set('inspection',d.short+(d.isBottleneck?
        tied?'与其他站并列最低。':'决定了整线上限。':'的能力比整线上限高 '+measure(remaining)+'。'))
    }
    if(cur===0){
      const pending=demoPending,expanding=pose.changing;
      set('phase',pending?'提速前':expanding?'正在提速':'提速后');
      set('point',change.short+'单独提速');
      set('measure',pending?'其他站不变。':expanding?change.short+'：'+measure(current):'整线上限没有提高。');
      set('copy',pending?'把'+change.short+'从 '+fmt(change.capacity)+' 提到 '+measure(raised)+'，整线能多做多少？':
        expanding?'原来是 '+measure(change.capacity)+'，目标是 '+measure(raised)+'。':change.short+'从 '+fmt(change.capacity)+' 提到 '+measure(raised)+'。哪一站跟不上？');
      set('demo',pending?'现在提速 →':reduced.matches?'查看提速前':'重看提速前后 ↺');
      $('demo').disabled=expanding;
      return
    }
    if(cur===1){
      set('phase',pose.changing?'恢复提速后的数值':change.short+'提速后');
      set('point',tied?names(state)+'并列最低':'上限取决于'+names(state));
      const blocked=state.bottlenecks.filter(t=>t.capacity===stages[t.index].max);
      const next=state.stages.filter(t=>!t.isBottleneck).sort((a,b)=>a.capacity-b.capacity)[0];
      const upper=stages[state.firstBn].max;
      const following=next?state.stages.filter(t=>t.capacity===next.capacity).map(t=>t.short).join('、'):'';
      set('measure',blocked.length?blocked.map(t=>t.short).join('、')+'已到可调上限。':
        tied?'只给其中一站提速还不够。':
        next&&upper<next.capacity?names(state)+'最多调到 '+measure(upper)+'。':
        next?'再提速就要看'+following+'：'+measure(next.capacity)+'。':'各站能力相同。');
      set('copy',pose.axial?(model.boundary||'每个环节都不能跳过。连续作业的上限，不能直接当作实际产量或交付时间。'):
        pose.rotating?'把各站对齐，看看哪些开口最小。':'点「回正」，比较各站重合的部分。');
      return
    }
    set('phase',pose.changing?'正在试调':'试算 · 不改原表');
    set('measure',tag(state)+names(state)+'，'+result(v,base.throughput)+'。');
    for(const d of state.stages){
      const r=rows[d.index],x=String(d.capacity);
      if(r.input.value!==x)r.input.value=x;
      if(r.value.value!==x&&(document.activeElement!==r.value||pose.changing))r.value.value=x;
      r.input.setAttribute('aria-valuetext',measure(d.capacity)+(d.isBottleneck?'，当前瓶颈':d.near?'，接近限制':''));
      r.line.classList.toggle('is-bn',d.isBottleneck);r.line.classList.toggle('near',d.near);
      r.line.classList.toggle('focus',highlight===d.index)
    }
    const bn=model.trial(state.capacities,'constraint'),other=model.trial(state.capacities,'other');
    $('btnWidenBn').disabled=!bn.affected.length||pose.changing;
    $('btnBoostNonBn').disabled=!other.affected.length||pose.changing;
    $('undo').disabled=!historyStack.length&&!drag;
    const firstName=names(state),otherName=stages[other.affected[0]]?.short;
    const label=(s,fallback)=>s&&s.length<=3?'加快'+s:fallback;
    set('btnWidenBn',tied?'同步提速':label(firstName,'瓶颈提速'));
    set('btnBoostNonBn',label(otherName,'其他站提速'));
    $('btnWidenBn').title=bn.affected.length?bn.affected.map(i=>stages[i].short+' → '+measure(bn.after.capacities[i])).join('，'):'至少一个瓶颈已达上限';
    $('btnBoostNonBn').title=other.affected.length?state.stages[other.affected[0]].short+' → '+measure(other.after.capacities[other.affected[0]]):'没有可提高的其他站';
    let hint='';
    const full=state.bottlenecks.filter(d=>d.capacity===stages[d.index].max);
    if(full.length)hint=full.map(s=>s.short).join('、')+'已到可调上限。';
    if(tied)hint+='只扩一站不会增产。';
    if(state.nearIndices.length)hint+=state.nearIndices.map(i=>stages[i].short).join('、')+'接近整线上限，仍有余量。';
    if(bad<0)set('valveStatus',pose.changing?'正在调整各站能力。':(hint||tip||'可拖动或填数。各站的调节范围不同。'))
  }
  scene.subscribe(display);
  function apply(next,kind,animated=true,record=true){
    const prior=model.solveState(sandbox),after=model.solveState(next);
    if(record&&!same(sandbox,next))remember(sandbox);
    const changed=stages.filter((_,i)=>sandbox[i]!==next[i]).map(s=>s.short).join('、');
    const diff=round3(after.throughput-prior.throughput);
    if(bad>=0)rows[bad].value.setAttribute('aria-invalid','false');
    bad=-1;tip=kind==='reset'?'已恢复提速前的原值。':kind==='undo'?'已撤回上一次试调。':kind==='manual'?'':!changed?'没有可提高的站。':
      changed+'提速，'+(diff===0?'整线上限不变。':'上一步的上限为 '+measure(prior.throughput)+'。');
    sandbox=next.slice();rendered='';scene.setCaps(next,animated);
  }
  function experiment(kind){
    endDrag();const trial=model.trial(sandbox,kind);
    if(trial.affected.length)apply(trial.after.capacities,kind)
  }
  $('btnBoostNonBn').onclick=()=>experiment('other');
  $('btnWidenBn').onclick=()=>experiment('constraint');
  $('btnResetCaps').onclick=()=>{endDrag();apply(model.baseCaps,'reset',false)};
  function undo(){
    endDrag();if(!historyStack.length)return;
    apply(historyStack.pop(),'undo',false,false)
  }
  $('undo').onclick=undo;
  function clearDemo(){if(auto)clearTimeout(auto);auto=0}
  function first(expanded,animated=false){
    clearDemo();demoPending=!expanded;rendered='';scene.setCaps(expanded?model.illusionCaps:model.baseCaps,animated)
  }
  function playDemo(){
    first(false);
    if(!reduced.matches)auto=setTimeout(()=>{auto=0;if(cur===0&&!$('ledger').open)first(true,true)},1350)
  }
  $('demo').onclick=()=>{
    scene.resetOrbit(true);
    if(demoPending)first(true,!reduced.matches);
    else playDemo()
  };
  function go(idx,options={}){
    if(!Number.isInteger(idx)||idx<0||idx>2)return false;
    endDrag();clearDemo();cur=idx;tip='';rendered='';
    if(bad>=0){rows[bad].value.setAttribute('aria-invalid','false');bad=-1}
    demoPending=cur===0&&!!options.initial&&!reduced.matches&&!options.immediate;
    $('valveStatus').hidden=$('valveBox').hidden=cur!==2;$('demo').hidden=cur!==0;
    $('point').hidden=$('copy').hidden=cur===2;
    root.dataset.shot=String(cur);
    $('prev').disabled=cur===0;$('next').disabled=cur===2;
    tabs.forEach((b,i)=>{if(i===cur)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
    scene.go(cur,cur===2?sandbox:demoPending?model.baseCaps:model.illusionCaps,options);
    if(demoPending)playDemo();
    if(!embedded&&options.hash!==false)try{history.replaceState(null,'','#'+(cur+1))}catch{}
    return true
  }
  $('prev').onclick=()=>go(cur-1);$('next').onclick=()=>go(cur+1);
  window.addEventListener('keydown',e=>{
    if($('ledger').open||e.altKey||e.defaultPrevented||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)||e.target?.isContentEditable)return;
    if(e.ctrlKey||e.metaKey){if(cur===2&&!e.shiftKey&&/^z$/i.test(e.key)){e.preventDefault();undo()}return}
    if(e.key===' '&&e.target?.tagName==='BUTTON')return;
    if(['ArrowRight','ArrowDown',' ','PageDown','ArrowLeft','ArrowUp','PageUp','Home','End'].includes(e.key)){
      if(e.repeat)return;
      const i=e.key==='Home'?0:e.key==='End'?2:cur+(['ArrowLeft','ArrowUp','PageUp'].includes(e.key)?-1:1);
      if(i>=0&&i<=2){e.preventDefault();go(i)}
    }else if(e.key==='r'||e.key==='R')scene.resetOrbit()
  });
  if(!embedded)window.addEventListener('hashchange',()=>go(hash(),{immediate:true,hash:false}));
  reduced.addEventListener?.('change',()=>{if(reduced.matches&&auto)first(true)});
  const state=()=>{
    const st=scene.getState(),pose=scene.getProof();
    return {index:cur,capacities:st.capacities,output:st.throughput,unit,bottlenecks:st.bottlenecks.map(s=>s.id),
      near:st.nearIndices.map(i=>st.stages[i].id),demoPending,target:scene.getTargetCaps(),
      ...pose,moving:!!auto||pose.moving,undoDepth:historyStack.length}
  };
  globalThis.WinterScene=Object.freeze({get index(){return cur},count:3,go,get state(){return state()}});
  globalThis.__deck=Object.freeze({go,state,steps:3,settle(){if(auto)first(true);scene.finish();return state()}});
  go(hash(),{initial:true,hash:false,immediate:hash()!==0})
})();
