(() => {
  const $=id=>document.getElementById(id);
  const set=(id,s)=>{const n=$(id);if(n.textContent!==s)n.textContent=s};
  const node=(tag,text)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;return el};
  const root=document.documentElement,brief=JSON.parse($('brief').textContent);
  const model=globalThis.WinterSankeyModel.buildModel(brief),base=model.baseState;
  const fmt=model.formatAmount,last=model.colCount-1;
  const digits=x=>Number(x.toPrecision(14));
  const pct=x=>{
    const n=digits(x*100),r=Number(n.toFixed(2));
    if(n>0&&n<.1)return '约 '+Number(n.toPrecision(2))+'%';
    if(n!==0&&r===0)return '<0.01%';
    if(n<100&&r===100)return '>99.99%';
    return r+'%'
  };
  const same=(a,b)=>model.controls.every(c=>a[c.id]===b[c.id]);
  const certain=r=>r.min===r.max;
  const contribution=r=>certain(r)?fmt(r.min):fmt(r.min)+' 至 '+fmt(r.max);
  const noMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params=new URLSearchParams(location.search);
  const embed=params.get('embed')==='1'||window.self!==window.top;
  root.dataset.theme=model.material;
  if(embed)root.dataset.embed='1';
  if(!embed&&(params.get('from')==='gallery'||params.get('gallery')==='1'||document.referrer.includes('index.html')))$('back').hidden=false;
  document.title=model.title+' · 流向核算';
  set('title',model.title);
  const clauses=model.title.match(/[^，：；。！？、]+[，：；。！？、]?/gu);
  if(clauses?.join('')===model.title&&clauses.length>1){
    $('title').replaceChildren(...clauses.map(t=>node('span',t)))
  }
  set('subtitle',model.subtitle);set('original',JSON.stringify(brief,null,2));
  let stage=0,selection='all',focus=model.defaultFocus,state=base,scene=null,target=base,isFallback=false;
  let gesture=null,hover=null,projection=null,undo=[],frontal=false;
  const adjusted=()=>!same(state.controls,model.defaultControls);
  const adjustable=!!model.controls.length;
  root.dataset.adjustable=String(adjustable);
  root.dataset.long=String(Array.from(model.title).length>23);
  root.dataset.many=String(model.controls.length>2);
  root.dataset.clauses=String(clauses?.length||1);
  const steps=['看结果','追来源',adjustable?'试分配':'核总数'];
  const sliderRefs=[],scenarios=[];
  const tracker=key=>model.getConnectedChain(key,state);
  const chain=()=>tracker(selection);
  const shown=n=>n.label.includes(n.short)?n.label:n.short;
  const nameOnRecord=n=>n.label.includes(n.short)?n.label:n.label+'（'+n.short+'）';
  const edgeName=l=>shown(state.nodeMap[l.source])+' → '+shown(state.nodeMap[l.target]);
  const recordName=l=>nameOnRecord(state.nodeMap[l.source])+' → '+nameOnRecord(state.nodeMap[l.target]);
  const nameOf=ch=>ch.anchorLinkId?edgeName(state.linkMap[ch.anchorLinkId]):ch.label;
  const at=(col)=>state.columns[col].nodeIds.map(id=>state.nodeMap[id]);
  const sourceNames=(ch,col)=>at(col).map(node=>({label:node.label,id:node.id,...ch.byStation?.[node.id]})).filter(n=>n.max>0);
  const totalRows=nodes=>nodes.map(n=>({id:n.id,label:n.label,total:n.value,min:n.value,max:n.value}));
  const fmtCtrl=(c,v)=>c.mode==='rate'?digits(v)+'%':fmt(v);
  function baseOf(c){
    const who=state.nodeMap[state.linkMap[c.linkId].source];
    return c.basis==='inflow'?who.label+' '+fmt(who.value):'总量 '+fmt(state.totalFlow)
  }
  // Each row is an independent range for one source or destination.
  // Never stack two upper bounds: they need not be attainable together.
  function breakdown(rows,denominator,caption){
    const list=$('breakdown');
    list.replaceChildren();
    list.hidden=!rows?.length;
    if(list.hidden)return;
    if(caption)list.append(node('div',caption));
    const clipped=rows.length>4;
    for(const r of rows.slice(0,clipped?3:4)){
      const entry=node('div'),badge=node('span',r.label);
      entry.className='share';
      const g=node('i');
      if(g.style&&denominator>0){
        g.style.setProperty('--min',Math.max(0,r.min/denominator*100)+'%');
        g.style.setProperty('--max',Math.min(100,r.max/denominator*100)+'%')
      }
      entry.append(badge,node('b',contribution(r)),g);list.append(entry)
    }
    if(clipped)list.append(node('small','另有 '+(rows.length-3)+' 项，见明细。'))
  }
  // Prefer the requested result over the first edge in storage order.
  // When a split is followed by a merge, distinguish "known eventually"
  // from "unknown on this intermediate leg".
  function explain(ch){
    const who=nameOf(ch),out=state.nodeMap[model.outcomeId];
    const empty={rows:[],total:0,caption:'',measure:''};
    if(!ch.totalFlow)return {...empty,copy:'这一项当前为零。',measure:out.value?out.label+'仍有 '+fmt(out.value)+'。':''};
    const start=ch.anchorNodeId?state.nodeMap[ch.anchorNodeId].col:state.linkMap[ch.anchorLinkId].targetCol;
    const parts=Object.entries(ch.attribution).filter(([,q])=>q.max>0&&q.min<q.total)
      .map(([id,q])=>({e:state.linkMap[id],q}));
    const range=parts.filter(v=>!certain(v.q)),final=ch.byStation[model.outcomeId];
    if(range.length){
      const row=range.find(v=>v.e.target===out.id)||range.find(v=>v.e.sourceCol>=start)||range[0];
      const {e,q}=row,where=state.nodeMap[e.target],from=state.nodeMap[e.source];
      // In a many-to-one merge followed by a split, quote the range at
      // the named destination, not the first leg listed in the input.
      const origin=ch.anchorNodeId&&state.nodeMap[ch.anchorNodeId];
      const atOrigin=origin&&origin.col===0;
      const proof=atOrigin&&ch.byStation[where.id];
      if(atOrigin&&proof&&!certain(proof)){
        const banner=origin.short+' → '+where.label;
        const others=at(0).filter(n=>n.id!==origin.id&&n.value>0);
        const known=others.length===1&&digits(Math.max(0,where.value-others[0].value))===digits(proof.min)&&proof.min>0;
        const reason=known?where.label+'共 '+fmt(where.value)+'。即使'+others[0].short+'的 '+fmt(others[0].value)+' 全在里面，'+origin.short+'也至少占 '+fmt(proof.min)+'。':
          where.label+'共 '+fmt(where.value)+'。原表没记录各自的去向，只能算出范围。';
        const merged=final&&certain(final)&&final.max>0&&e.targetCol<last;
        const amount=model.currency?fmt(proof.min)+'–'+fmt(proof.max):model.formatAmount(proof.min).slice(0,-model.unit.length)+'–'+fmt(proof.max);
        return {...empty,headline:banner,amount,ratio:'',copy:reason,measure:merged?'重新合并后，能确认'+origin.short+'有 '+fmt(final.min)+' 计入“'+out.label+'”。':'没有逐项记录，各处的上限不能相加。'}
      }
      const direct=e.sourceCol>=start;
      return {...empty,copy:edgeName(e)+'共 '+fmt(q.total)+'。其中'+(direct?'与所选项有关的':'能到这里的')+'有 '+contribution(q)+'。',
        measure:'合并后没有逐项记录，只能确定范围。'}
    }
    const part=parts.find(v=>v.e.target===out.id)||parts.find(v=>v.e.sourceCol>=start)||parts[0];
    if(part){
      const {e,q}=part;
      const a=state.nodeMap[e.source],b=state.nodeMap[e.target],forward=e.sourceCol>=start;
      const origin=ch.anchorNodeId?state.nodeMap[ch.anchorNodeId]:state.nodeMap[state.linkMap[ch.anchorLinkId].source];
      const name=forward?origin.label:ch.anchorLinkId?state.nodeMap[state.linkMap[ch.anchorLinkId].target].label:who;
      const which=forward?a:b;
      const peers=state.links.filter(l=>(forward?l.target===which.id:l.source===which.id)&&!ch.linkIds.has(l.id)&&l.value>0);
      const diff=digits(q.total-q.min);
      const exact=peers.length===1&&which.value===q.total&&digits(peers[0].value)===diff;
      const other=exact?state.nodeMap[forward?peers[0].source:peers[0].target].label:'其余';
      const natural=forward&&b.value===q.total?b.label:a.value===q.total?a.label:b.value===q.total?b.label:edgeName(e);
      const fraction=pct(q.min/q.total);
      const copy=natural+'共 '+fmt(q.total)+'，其中 '+fmt(q.min)+(forward?' 来自':' 分到')+name+'。'+(exact?'另有 '+fmt(diff)+(forward?' 来自':' 分到')+other+'。':'');
      const whole=digits(q.min)===digits(ch.totalFlow);
      const ratio=whole?'占'+natural+'的 '+fraction:'占总量 '+pct(ch.share);
      const inside=tracker(forward?e.target:e.source);
      const contributions=sourceNames(inside,forward?0:last);
      const matched=contributions.find(r=>r.id===(forward?origin.id:ch.anchorLinkId?state.linkMap[ch.anchorLinkId].target:origin.id));
      const split=(whole&&matched&&digits(matched.min)===digits(q.min)&&contributions.length>2&&digits(inside.totalFlow)===digits(q.total))?
        contributions.filter(t=>t!==matched):[];
      return {...empty,copy,ratio,rows:split,total:q.total,caption:split.length?'其余部分':'',
        measure:whole?'':edgeName(e)+'，其中所选占 '+fraction+'。'}
    }
    const downstream=sourceNames(ch,last),upstream=sourceNames(ch,0);
    const forward=start!==last,rows=forward?downstream:upstream;
    const line=rows.length===1?(forward?'全部归入':'全部来自')+rows[0].label+'。':rows.length?(forward?'共分到 ':'合计来自 ')+rows.length+' 处。':'';
    return {...empty,copy:line,rows:rows.length>1?rows:[],total:ch.totalFlow,measure:ch.note||''}
  }
  function updateLedger(){
    const ch=chain(),trace=ch.kind!=='all';
    set('ledgerTitle',(adjusted()?'试算':'原表')+' · '+fmt(state.totalFlow));
    set('context',model.context?'原表说明：'+model.context:'同一批记录，每个阶段各统计一次。');
    set('source','来源：'+model.source);
    const uncertain=trace&&Object.values(ch.attribution).some(v=>!certain(v));
    set('basis',[trace?'已选：'+nameOf(ch)+' '+fmt(ch.totalFlow)+'。':'',uncertain?'各行上限单独计算，不能相加。':'',
      adjusted()?'当前值是试算结果，原表未改。':'','不要把不同阶段的合计再相加。'].join(''));
    const head=$('ledger').querySelector('thead'),body=$('ledger').querySelector('tbody');
    const columns=['阶段','来源 → 去向','当前量','占总量',...(trace?['其中所选']:[]),...(adjusted()?['原值']:[]),'分配依据'];
    const row=(cells,heading=false)=>{
      const tr=node('tr');
      for(const [i,v] of cells.entries()){
        const c=node(heading?'th':'td',v);
        if(!heading)c.dataset.name=columns[i];
        if(i>=2&&i<columns.length-1)c.className='num';
        tr.append(c)
      }
      return tr
    };
    head.replaceChildren(row(columns,true));body.replaceChildren();
    for(const l of state.links){
      const ctrl=model.controls.find(c=>c.linkId===l.id),rule=model.links.find(x=>x.id===l.id).rule;
      const note=ctrl?ctrl.mode==='amount'?'指定 '+fmtCtrl(ctrl,state.controls[ctrl.id]):
        '按'+(ctrl.basis==='total'?'总量 ':state.nodeMap[l.source].label+'的流入量 ')+fmtCtrl(ctrl,state.controls[ctrl.id])+'（基数 '+fmt(ctrl.basis==='total'?state.totalFlow:state.nodeMap[l.source].value)+'）':
        ({fixed:'固定',residual:'分配后的余额',passthrough:'按原比例分配余量'})[rule];
      const attr=ch?.attribution?.[l.id];
      const r=row([state.columns[l.sourceCol].label,recordName(l),fmt(l.value),pct(l.share),...(trace?[attr?contribution(attr):'—']:[]),...(adjusted()?[fmt(base.linkMap[l.id].value)]:[]),[note,l.note].filter(Boolean).join(' · ')]);
      if(attr&&attr.max>0)r.className='marked';
      body.append(r)
    }
  }
  $('data').onclick=()=>{
    scene?.settle();updateLedger();$('ledger').showModal();
    const area=$('ledger').querySelector('.scroll');area.scrollTop=0;area.scrollLeft=0
  };
  $('closeLedger').onclick=()=>$('ledger').close();
  $('ledger').addEventListener('click',e=>{
    if(e.target!==$('ledger'))return;
    const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()
  });
  const dye=({print:'朱红',scope:'青色',block:'蓝色'})[root.dataset.edition]||
    (model.material==='obsidian'?'金色':model.material==='walnut'?'蓝绿':'蓝色');
  function keyText(){
    const ch=chain(),on=ch.kind!=='all';
    const range=on&&Object.values(ch.attribution).some(r=>!certain(r));
    const cam=projection?.view?.split(',').map(Number)||[0,0],front=cam.every(n=>Math.abs(n)<1.2);
    $('compare').hidden=!scene||stage!==1||!model.viewAngles[1].yaw||!$('resetOrbit').hidden;
    set('compare',frontal?'斜看交叉':'正面看份额');
    const caption=isFallback?'平面核对':!front?'斜看路径':on?'正面追踪':(model.currency?'带宽表示金额':'带宽表示数量');
    set('hudCam',caption);
    root.dataset.uncertain=String(range);
    root.dataset.tight=String(!$('compare').hidden||!$('resetOrbit').hidden);
    set('hint',range?'实色为确定量，斜纹为可能多出的量':on&&ch.totalFlow===0?'当前为零，不画色带':on?dye+'带表示所选部分':!front?(state.summary.crossingCount?'交叉处不合并':'回正后再比较带宽'):isFallback?'点名称或色带查去向':'点名称或色带查看，拖动换角度');
    $('hover').hidden=!hover;
    if(hover){
      const row=tracker(hover.id);
      let tip=nameOf(row)+' '+fmt(row.totalFlow);
      const amount=ch.attribution?.[hover.id]||ch.byStation?.[hover.id];
      if(on&&amount&&amount.min!==amount.total)tip+='，其中所选 '+contribution(amount);
      set('hover',tip)
    }
  }
  function summary(out){
    const proof=tracker(out.id);
    const sources=sourceNames(proof,0),others=at(last).filter(n=>n.id!==out.id);
    const beginnings=at(0),multiple=beginnings.length>1;
    if(!out.value)return {copy:'当前这一项为零。',rows:totalRows(others),total:state.totalFlow,caption:'其余去向',measure:''};
    if(multiple){
      const uncertain=sources.some(r=>!certain(r));
      const also=others.length<3&&others.length?others.map(r=>r.label+' '+fmt(r.value)).join('，')+'。':'';
      let meaning=uncertain?'各来源只能算出范围，上限不能相加。':also;
      const chosen=state.linkMap[model.defaultFocus];
      if(!adjusted()&&chosen&&chosen.value>0&&!uncertain){
        for(const preset of model.presets){
          const trial=model.solve(preset.values);
          const less=digits(out.value-trial.summary.outcomeValue);
          if(trial.linkMap[chosen.id].value===0&&less>0&&less<out.value){
            meaning='试算：'+preset.label+'，'+out.label+'少 '+fmt(less)+'。';break
          }
        }
      }
      return {copy:sources.length<=4?'': '共涉及 '+sources.length+' 个来源。',rows:sources,total:out.value,caption:'',measure:meaning}
    }
    const direct=state.links.filter(l=>l.target===out.id&&l.value>0);
    const c=direct.length===1&&model.controls.find(r=>r.linkId===direct[0].id&&r.mode==='rate');
    const key=c?(c.basis==='inflow'?state.nodeMap[direct[0].source].label:'总量')+' '+fmt(c.basis==='inflow'?state.nodeMap[direct[0].source].value:state.totalFlow)+' × '+fmtCtrl(c,state.controls[c.id]):'';
    const src=beginnings[0];
    const cost=digits(src.value-out.value);
    const financial=state.summary.financial&&out.category==='profit';
    let copy=key||(financial?src.label+' '+fmt(src.value)+'，扣除 '+fmt(cost)+'。':!others.length?'总量全部转入。':'');
    let measure='';
    if(direct.length===1&&model.integer){
      const line=direct[0],source=state.nodeMap[line.source];
      const exits=state.links.filter(l=>l.source===source.id);
      if(exits.length>1&&exits.every(e=>e.value===out.value&&model.links.find(t=>t.id===e.id).rule==='passthrough')){
        copy=source.label+'的 '+fmt(source.value)+' 正好平分成 '+exits.length+' 份。'
      }
    }
    // Compare only these declared, individually feasible endpoint trials.
    // This says nothing about a global optimum or about real fees.
    if(financial&&model.controls.length>1&&model.controls.every(r=>r.mode==='rate'&&r.basis==='total')){
      const options=[];
      for(const setting of model.controls){
        try{
          const trial=model.solve({...state.controls,[setting.id]:setting.min});
          options.push({setting,gain:digits(trial.summary.outcomeValue-out.value)})
        }catch(err){if(!(err instanceof RangeError))throw err}
      }
      const [best,next]=options.sort((a,b)=>b.gain-a.gain);
      if(options.length===model.controls.length&&best.gain>next.gain&&best.gain>0){
        measure='各项单独试到下限，结余增加最多的是'+best.setting.short+'：调到 '+fmtCtrl(best.setting,best.setting.min)+'，多 '+fmt(best.gain)+'。'
      }
    }
    return {copy,rows:totalRows(others),total:state.totalFlow,caption:others.length?'其余去向':'',measure}
  }
  function renderReadout(){
    const out=state.nodeMap[model.outcomeId],original=base.nodeMap[out.id],ch=chain(),on=ch.kind!=='all';
    root.dataset.step=String(stage);
    root.dataset.focus=selection;
    root.dataset.altered=String(adjusted());
    $('trial').hidden=!adjusted();set('trial','试算 · 恢复原值');
    const headline=stage===1?nameOf(ch):stage===2&&!adjustable?'逐列核账':out.label;
    set('point',headline);set('metricTag',headline);
    const val=stage===1?ch.totalFlow:stage===2&&!adjustable?state.totalFlow:out.value;
    const share=stage===1?ch.share:out.share;
    set('val',fmt(val));root.dataset.digits=fmt(val).length>10?'long':fmt(val).length>6?'wide':'normal';
    set('valRatio',stage===2&&!adjustable?'同一批，算一次':(stage===1?'占总量 ':'占 ')+pct(share));
    $('metricDelta').hidden=true;
    $('inspectCard').hidden=!(on&&stage!==1);
    if(on&&stage!==1){
      set('inspectTitle',nameOf(ch)+' · '+fmt(ch.totalFlow));set('inspectNote',explain(ch).copy)
    }
    let story={copy:'',measure:''};
    if(stage===0){
      story=summary(out)
    }else if(stage===1){
      story=explain(ch);$('traceChoice').value=selection
    }else if(!adjustable){
      story.copy='从'+state.columns[0].label+'到'+state.columns[last].label+'，每一步合计相同。';
      story.measure=state.columns.map(c=>c.label+' '+fmt(c.total)).join(' · ')
    }else{
      const delta=digits(out.value-original.value);
      if(delta){
        $('metricDelta').hidden=false;set('metricDelta',(delta>0?'增加 ':'减少 ')+fmt(Math.abs(delta)))
      }
      story.copy=adjusted()?'原来 '+fmt(original.value)+'，总量 '+fmt(state.totalFlow)+' 不变。':'按原表分配，总量 '+fmt(state.totalFlow)+'。';
      if(adjusted()&&!delta)story.copy='分配变了，'+out.label+'不变。';
      const rates=model.controls.filter(c=>c.mode==='rate');
      if(rates.length&&rates.every(c=>c.basis==='total'))story.copy=(adjusted()?'原来 '+fmt(original.value)+'。':'')+'以下比例按 '+fmt(state.totalFlow)+' 计算。'
    }
    if(story.headline){set('point',story.headline);set('metricTag',story.headline)}
    if(story.amount){set('val',story.amount);root.dataset.digits=story.amount.length>9?'long':story.amount.length>6?'wide':'normal'}
    if(typeof story.ratio==='string')set('valRatio',story.ratio);
    set('copy',story.copy);$('copy').hidden=!story.copy;
    set('measure',story.measure);$('measure').hidden=!story.measure;
    breakdown(story.rows,story.total,story.caption);
    if(isFallback)renderFlat();
    keyText();
    if(same(state.controls,target.controls))set('spoken',$('point').textContent+' '+$('val').textContent+'。'+story.copy)
  }

  // Same attribution and ledger without WebGL. Draw the aggregate first,
  // then overlay the selected fragments; the unselected remainder is visible.
  function renderFlat(){
    const svg=$('fallback'),w=svg.clientWidth||900,h=svg.clientHeight||360,small=w<570;
    const fs=small?Math.min(13,w*.036):Math.min(21,Math.max(14,w*.02));
    svg.replaceChildren();svg.setAttribute('viewBox','0 0 '+w+' '+h);
    const el=(tag,attrs={},t=null,parent=svg)=>{
      const n=document.createElementNS(svg.namespaceURI,tag);
      for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
      if(t!==null)n.textContent=t;
      parent.appendChild(n);return n
    };
    const defs=el('defs');
    const hatch=el('pattern',{id:'poss',width:6,height:6,patternUnits:'userSpaceOnUse',patternTransform:'rotate(38)'},null,defs);
    el('rect',{width:2.5,height:6,fill:'var(--trace)'},null,hatch);
    const ch=chain(),bands=model.traceBands(ch,state),traced=ch.kind!=='all';
    const colors=model.material==='obsidian'?['#74a2bf','#6fa997','#b580b3','#d67763','#74c5bc']:['#638a82','#508e98','#65789b','#b4613f','#308374'];
    const color=s=>colors[['source','retained','ops','drain','profit'].indexOf(s)]||colors[0];
    const offset=small?w*.135:Math.min(w*.132,118),top=fs*2.6,bottom=fs*.72;
    const x=v=>offset+(v+2.95)*(w-offset*2)/5.9,y=v=>h-bottom-v*(h-top-bottom)/2.5;
    const curve=(e,f,t)=>{
      const a=x(state.nodeMap[e.source].x),b=x(state.nodeMap[e.target].x),c=(a+b)/2;
      const z=y(e.y0Bot+e.thicknessY*f),u=y(e.y0Bot+e.thicknessY*t);
      const r=y(e.y1Bot+e.thicknessY*f),v=y(e.y1Bot+e.thicknessY*t);
      return 'M'+a+' '+z+' C'+c+' '+z+' '+c+' '+r+' '+b+' '+r+' L'+b+' '+v+' C'+c+' '+v+' '+c+' '+u+' '+a+' '+u+'Z'
    };
    for(const c of state.columns){
      const room=(w-offset*2)/last;
      if(small&&last>3&&c.index>0&&c.index!==last)continue;
      const len=Array.from(c.label).length*fs,limit=Math.min(room-4,2*offset-3);
      const fit=len>limit?{textLength:limit,lengthAdjust:'spacingAndGlyphs'}:{};
      el('text',{x:x(c.x),y:fs*1.5,'font-weight':620,'text-anchor':'middle','font-size':fs,fill:'var(--ink)',...fit},c.label)
    }
    for(const l of state.links){
      const band=el('path',{d:curve(l,0,1),fill:traced?'var(--dim)':color(l.category),opacity:traced?.74:.94,cursor:'pointer','data-link':l.id});
      band.onclick=()=>select(l.id);
      el('title',{},edgeName(l)+' '+fmt(l.value),band)
    }
    if(traced){
      const group=el('g');
      for(const e of state.links){
        const b=bands[e.id];if(!b)continue;
        const part=(start,end,ink)=>{if(end>start)el('path',{d:curve(e,start,end),fill:ink,cursor:'pointer','data-link':e.id},null,group).onclick=()=>select(e.id)};
        part(b.start,b.end,'var(--trace)');
        if(b.kind==='range')part(b.end,b.possible,'url(#poss)')
      }
    }
    const cards=[];
    for(const n of state.nodes){
      const mark=ch.byStation?.[n.id]?.max>0;
      const fill=traced&&!mark?'var(--dim)':color(n.category),px=x(n.x);
      const grip=el('rect',{x:px-4,y:y(n.yTop),width:8,height:Math.max(0,y(n.yBot)-y(n.yTop)),fill,cursor:'pointer','data-node':n.id});
      el('title',{},n.label+' '+fmt(n.value),grip);
      grip.onclick=()=>select(n.id);
      const end=n.col===0||n.col===last,anchor=ch.anchorNodeId===n.id;
      const link=ch.anchorLinkId&&state.linkMap[ch.anchorLinkId];
      const important=link&&(link.source===n.id||link.target===n.id);
      const broad=traced&&ch.nodeIds.size>Math.max(last+5,9);
      if(!anchor&&!important&&((traced&&!mark)||(!end&&small&&!mark)||
          broad&&n.id!==model.outcomeId&&!(end&&ch.byStation?.[n.id]?.min>0)))continue;
      const title=n.short,number=fmt(n.value);
      const width=t=>Array.from(t).reduce((a,v)=>a+(v.charCodeAt(0)>255?1:.65),0)*fs;
      const ww=Math.min(w*.48,Math.max(width(title),width(number))+8),hh=fs*2.38+5;
      const x0=Math.max(ww/2+1,Math.min(w-ww/2-1,px));
      const y0=Math.max(top+hh/2,Math.min(h-hh/2-2,y(n.yMid)));
      cards.push({n,anchor,px,x:x0,y:y0,w:ww,h:hh,title,number,rank:anchor?4:n.id===model.outcomeId?3:end?2:1})
    }
    const boxes=[];
    for(const c of cards.sort((a,b)=>b.rank-a.rank)){
      const fit=[0,-.5,.5,-1,1].map(i=>c.y+i*c.h).find(t=>t>top&&t+c.h*.5<=h&&
        boxes.every(q=>Math.abs(c.x-q.x)>(c.w+q.w)*.5+3||Math.abs(t-q.y)>(c.h+q.h)*.5+2));
      if(fit===undefined)continue;
      boxes.push({...c,y:fit});
      const block=el('g',{cursor:'pointer','data-node':c.n.id});block.onclick=()=>select(c.n.id);
      if(Math.abs(y(c.n.yMid)-fit)>c.h*.5)el('line',{x1:c.px,y1:y(c.n.yMid),x2:c.x,y2:fit,stroke:'var(--ink)'},null,block);
      el('rect',{x:c.x-c.w/2,y:fit-c.h/2,width:c.w,height:c.h,rx:2,fill:c.anchor?'var(--trace)':'var(--surface)'},null,block);
      for(const [i,t]of [c.title,c.number].entries()){
        const fitTo=t.length*fs>c.w?{textLength:Math.min(c.w-5,t.length*fs*.85),lengthAdjust:'spacingAndGlyphs'}:{};
        el('text',{x:c.x,y:fit+(i?.88:-.27)*fs,'text-anchor':'middle','font-size':fs,fill:c.anchor?'var(--inverse)':'var(--ink)','font-weight':i?720:575,...fitTo},t,block)
      }
    }
  }

  function select(key){
    if(key==='all'&&stage===1)key=focus;
    if(!tracker(key))return;
    if(stage===1||key!=='all')focus=key;
    selection=key;scene?.setFocus(key);
    renderReadout();reveal(stage!==1&&selection!=='all')
  }
  function updateControls(){
    for(const {ctrl,input,value,box,basis} of sliderRefs){
      const v=state.controls[ctrl.id],l=state.linkMap[ctrl.linkId];
      input.value=String(v);
      if(!box.matches?.(':focus'))box.value=String(v);
      value.textContent=ctrl.mode==='rate'?'= '+fmt(l.value):ctrl.unit;
      basis.textContent=ctrl.basis==='inflow'?'按'+baseOf(ctrl)+'计':'';
      basis.hidden=!basis.textContent;
      const info=fmtCtrl(ctrl,v)+(ctrl.mode==='rate'?' ，'+fmt(l.value)+'，按'+baseOf(ctrl)+'计算':'');
      input.setAttribute('aria-valuetext',info);input.title=info;
    }
    for(const {btn,preset} of scenarios)btn.setAttribute('aria-pressed',String(same({...model.defaultControls,...preset.values},state.controls)));
    $('undo').disabled=!undo.length;
    set('runNote',same(state.controls,target.controls)?'':'正在试算…')
  }
  function reveal(toEnd=false){
    // Keep the answer in the reading lane on short phones. Details never
    // cover the stage or the turn controls.
    const aside=document.querySelector('aside');
    aside.scrollTop=toEnd?aside.scrollHeight:0
  }
  function reject(message){
    scene?.settle();updateControls();
    $('problem').hidden=false;set('problem',message+' 仍用上次有效值。');
    reveal(true);
    return false
  }
  function commit(values,{instant=true,memory=true}={}){
    let next;
    try{next=model.solve(values)}catch(err){
      if(!(err instanceof RangeError))throw err;
      return reject(err.message)
    }
    if(memory&&!same(target.controls,next.controls)&&!gesture?.stored){
      undo.push({...target.controls});
      if(undo.length>60)undo.shift();
      if(gesture)gesture.stored=true
    }
    target=next;$('problem').hidden=true;
    if(scene)scene.setControls(target.controls,instant);
    else{state=target;renderReadout()}
    updateControls();return true
  }
  for(const ctrl of model.controls){
    const row=node('div');row.className='sl-row';
    const head=node('div'),value=node('span'),name=node('label',ctrl.label);
    const input=node('input'),box=node('input'),basis=node('small');
    head.className='sl-head';name.className='sl-name';value.className='sl-val';
    Object.assign(input,{type:'range',min:String(ctrl.min),max:String(ctrl.max),step:String(ctrl.step),id:'range-'+ctrl.id});
    name.setAttribute('for',input.id);name.title=ctrl.note;
    Object.assign(box,{type:'number',min:input.min,max:input.max,step:input.step,inputMode:'decimal'});
    const unit=ctrl.mode==='rate'?'%':'';
    box.setAttribute('aria-label',ctrl.label+'输入值，单位'+ctrl.unit);
    input.setAttribute('aria-label',ctrl.label);
    input.dataset.control=ctrl.id;box.dataset.control=ctrl.id;
    const number=node('span');number.className='input-unit';number.append(box,unit);
    head.append(name,number,value);
    let probe=null;
    input.onpointerdown=()=>{probe=null;scene?.settle();gesture={stored:false}};
    const release=()=>{gesture=null};
    input.onpointerup=release;input.onpointercancel=release;input.onlostpointercapture=release;input.onblur=()=>{release();probe=null};
    const attempt=v=>{
      if(commit({...target.controls,[ctrl.id]:v})){probe=null;return}
      probe=v;
      set('problem',ctrl.label+'试填 '+fmtCtrl(ctrl,v)+'：'+$('problem').textContent);reveal(true)
    };
    input.oninput=()=>attempt(Number(input.value));
    input.onkeydown=e=>{
      if(probe===null)return;
      const direction={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key];
      if(!direction){probe=null;return}
      // A rejected odd number must not trap a keyboard on the preceding
      // even number. Advance from the attempted position, not the rollback.
      e.preventDefault();
      attempt(Math.max(ctrl.min,Math.min(ctrl.max,digits(probe+direction*ctrl.step))))
    };
    const edit=()=>{
      const v=box.valueAsNumber,units=(v-ctrl.min)/ctrl.step;
      if(!Number.isFinite(v)||v<ctrl.min||v>ctrl.max||Math.abs(units-Math.round(units))>1e-7){
        reject('请输入 '+ctrl.min+' 到 '+ctrl.max+'，每次递增 '+ctrl.step+'。')
      }else{attempt(v);probe=null}
      box.value=String(state.controls[ctrl.id])
    };
    box.onchange=edit;
    box.onkeydown=e=>{
      if(e.key==='Escape'){box.value=String(state.controls[ctrl.id]);box.blur()}
      if(e.key==='Enter'){e.preventDefault();box.blur()}
    };
    row.append(head,input,basis);$('slidersWrap').append(row);
    sliderRefs.push({ctrl,input,value,box,basis})
  }
  const presets=model.presets.slice();
  if(adjustable&&!presets.some(p=>same({...model.defaultControls,...p.values},model.defaultControls)))presets.push({id:'reset',label:'恢复原值',values:{}});
  for(const preset of presets){
    const btn=node('button',preset.label);btn.title=preset.note||'';btn.dataset.preset=preset.id;
    const values={...model.defaultControls,...preset.values};
    btn.onclick=()=>{gesture=null;commit(values,{instant:same(values,model.defaultControls)})};
    $('presetRow').append(btn);scenarios.push({btn,preset})
  }
  $('trial').onclick=()=>{gesture=null;commit(model.defaultControls)};
  $('undo').onclick=()=>{gesture=null;if(undo.length)commit(undo.pop(),{memory:false})};
  const requested=[...new Set([...model.traceOptions,...state.nodes.map(n=>n.id),...state.links.map(l=>l.id)])];
  for(const key of requested){
    const ch=tracker(key);if(!ch)continue;
    const l=ch.anchorLinkId&&state.linkMap[ch.anchorLinkId];
    const label=l?recordName(l):ch.kind==='preset'?ch.label:state.columns[state.nodeMap[ch.anchorNodeId].col].label+' · '+nameOnRecord(state.nodeMap[ch.anchorNodeId]);
    const opt=node('option',label);opt.value=key;$('traceChoice').append(opt)
  }
  $('traceChoice').onchange=e=>select(e.target.value);
  $('btnClearInspect').onclick=()=>select('all');
  function switchFallback(){
    scene?.destroy();scene=null;isFallback=true;projection=null;hover=null;state=target;
    root.dataset.renderer='svg';$('gl').dataset.moving='false';
    $('gl').hidden=true;$('hud').hidden=true;$('resetOrbit').hidden=true;$('fallback').removeAttribute('hidden'); // SVGElement has no reflected hidden property.
    renderReadout();updateControls()
  }
  function mount(){
    try{
      isFallback=false;$('gl').hidden=false;$('hud').hidden=false;$('fallback').setAttribute('hidden','');
      const recovering=!!root.dataset.renderer;
      scene=globalThis.WinterSankeyScene.mount($('gl'),$('hud'),brief,model,{
        onSelect(ch){
          selection=ch.kind==='all'?'all':ch.id;
          if(selection!=='all')focus=selection;
          renderReadout();reveal(selection!=='all'&&stage!==1)
        },
        onHover(next){hover=next;keyText()},
        onPaint(next,proof){
          projection=proof;if(!scene)return;
          if(next!==state){state=next;updateControls();renderReadout()}else keyText()
        }
      });
      root.dataset.renderer='webgl2';
      if(recovering){
        scene.setControls(target.controls,true);
        scene.go(stage,true,selection);
        updateControls();renderReadout()
      }
    }catch(e){console.warn('三维绘制不可用，启用二维流向核算。',e.message);switchFallback()}
  }
  $('gl').addEventListener('webglcontextlost',e=>{e.preventDefault();switchFallback()});
  $('gl').addEventListener('webglcontextrestored',mount);
  const pills=steps.map((txt,i)=>{
    const b=node('button');b.append(node('b','0'+(i+1)),txt);
    b.setAttribute('aria-label','第 '+(i+1)+' 步：'+txt);b.onclick=()=>go(i);
    $('steps').append(b);return b
  });
  function go(i,options={}){
    if(!Number.isFinite(i))return;
    const to=Math.max(0,Math.min(2,Math.round(i)));
    if($('ledger').open&&stage!==to)$('ledger').close();
    if(!same(state.controls,target.controls))scene?.settle();
    stage=to;selection=stage===1?focus:'all';hover=null;gesture=null;frontal=false;
    set('folio','0'+(stage+1)+' / 03');
    set('phase',stage===0?'共 '+fmt(state.totalFlow):stage===1?'所选部分':adjustable?'试算结果':'跨阶段核对');
    $('focusBox').hidden=stage!==1;$('sandboxBox').hidden=stage!==2||!adjustable;
    $('prev').disabled=stage===0;$('next').disabled=stage===2;
    pills.forEach((b,j)=>j===stage?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
    $('problem').hidden=true;
    renderReadout();updateControls();scene?.go(stage,!!options.immediate,selection);reveal();
    if(!embed&&location.hash!=='#'+(stage+1)&&window.history?.replaceState){
      try{history.replaceState(null,'','#'+(stage+1))}catch{}
    }
  }
  $('compare').onclick=()=>{
    if(!scene||stage!==1)return;
    frontal=!frontal;
    scene.angle(frontal?0:1);keyText()
  };
  $('prev').onclick=()=>go(stage-1);$('next').onclick=()=>go(stage+1);
  window.addEventListener('keydown',e=>{
    if($('ledger').open||e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||e.target.isContentEditable)return;
    if(e.key===' '&&e.target.tagName==='BUTTON')return;
    if(['ArrowRight','ArrowDown',' ','PageDown','ArrowLeft','ArrowUp','PageUp','Home','End'].includes(e.key)){
      e.preventDefault();go(e.key==='Home'?0:e.key==='End'?2:stage+(['ArrowLeft','ArrowUp','PageUp'].includes(e.key)?-1:1))
    }else if(e.key.toLowerCase()==='r')scene?.resetOrbit()
  });
  const current=()=>Math.max(0,Math.min(2,parseInt((location.hash||'').slice(1),10)-1||0));
  window.addEventListener('resize',()=>{if(isFallback)renderFlat()});
  window.addEventListener('hashchange',()=>{if(!embed)go(current())});
  const snapshot=()=>({stop:stage,moving:!!scene?.moving,renderer:root.dataset.renderer,selection,projection,desired:target.controls,controls:state.controls,undo:undo.length});
  const api=Object.freeze({get index(){return stage},count:3,go,get state(){return state},get focus(){return selection},get moving(){return !!scene?.moving},get proof(){return projection},get reduced(){return noMotion}});
  window.WinterScene=window.WinterSankeyDeck=api;
  window.__deck=Object.freeze({state:snapshot,steps:3,go,settle:()=>scene?.settle()});
  mount();const first=embed?0:current();go(first,{immediate:first!==0})
})();
