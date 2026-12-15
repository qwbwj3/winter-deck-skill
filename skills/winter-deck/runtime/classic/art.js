// Mounted inside the Classic player, directly after the original page has
// chosen its step. Read the live source object so a manual edit, undo,
// preset switch or recovered file cannot retain a former calculation.
const WinterClassic=(()=>{
 const $=id=>document.getElementById(id),node=(tag,cl,value)=>{let e=document.createElement(tag);e.className=cl;if(value!=null)e.textContent=value;return e};
 const fmt=n=>Number(n.toPrecision(12)).toLocaleString('zh-CN',{maximumSignificantDigits:12});
 const share=(a,b)=>{if(!b)return '无基数';const pct=100*a/b;return pct>0&&pct<.1?'<0.1%':pct<100&&pct>99.9?'>99.9%':fmt(Math.round(pct*10)/10)+'%'};
 const isChart=p=>['compare-bars','trend','share','kpi','funnel'].includes(p.component);
 function detail(p,step,vars={}){
  const u=p.unit||'',val=x=>fmt(x)+u,rows=[];
  const push=(label,value,weight,tone)=>{if(value!==undefined)rows.push({label,value,weight,tone})};
  if(p.component==='compare-bars'){
   const has=Number.isFinite(p.target?.value),low=p.better==='down',base=p.breakdownBase||(has?'target':'max'),facts=barFacts(p,base),item=p.items[facts.fi];
   if(!item||facts.mismatch)return [];
   const best=p.items.reduce((a,b)=>low?a.value<=b.value?a:b:a.value>=b.value?a:b);
   if(step===0){
    const ties=p.items.filter(v=>v.value===best.value);
    push((low?'最低':'最高')+' · '+(ties.length===1?best.name:ties.length+' 项并列'),val(best.value));
    if(best.value!==item.value&&facts.fi>=0)push(item.name||item.code,val(item.value));
   }else if(step===1&&has){
    push(p.target.label||'目标',(low?'≤ ':'≥ ')+val(p.target.value));
    const missed=p.items.filter(v=>low?v.value>p.target.value:v.value<p.target.value);
    if(missed.length)push(p.failLabel||'未达标',missed.map(v=>v.name||v.code).join('、'));else push('达标',facts.pass+' / '+p.items.length);
   }else if(step===2){
    if(low||!facts.validParts){if(has)push(item.name||item.code,val(item.value));if(has)push(p.target.label||'目标',(low?'≤ ':'≥ ')+val(p.target.value))}
    else{const ref=base==='target'?p.target.value:p.max??100;
     push(base==='target'?p.target.label||'目标':p.maxLabel||'满值',val(ref));push('相差',fmt(ref-item.value)+(p.diffUnit??(u==='%'?' 个百分点':u)))}
   }
  }else if(p.component==='trend'){
   const d=p.points,a=d[0],b=d.at(-1);
   if(!step){push(a.label,val(a.value));push(b.label,val(b.value))}
   else if(step===1&&vars.mark){const m=vars.mark;push('此前平均每期',m.beforeAvg+u);push('此后平均每期',m.afterAvg+u)}
   else{push(b.label+' · 实际',val(b.value));if(p.forecast?.length){const f=p.forecast.at(-1);push(f.label+' · 预测',val(f.value),null,'estimate')}else if(p.target)push(p.target.label||'目标',val(p.target.value))}
  }else if(p.component==='share'){
   const sum=p.items.reduce((a,b)=>a+b.value,0);if(!sum)return [];
   if(step===0){
    const tail=p.items.slice(0,4).map(v=>v.name).join('、');push('项目',tail+(p.items.length>4?' 等 '+p.items.length+' 项':''))
   }
   if(step===1){const a=[...p.items].sort((a,b)=>b.value-a.value);for(const item of a.slice(0,2))push(item.name,val(item.value),item.value/sum)}
   if(step===2&&vars.focus){const fi=Number.isInteger(p.focus)?p.focus:p.items.findIndex(x=>x.name===vars.focus.name);const f=p.items[fi];if(f){push(f.name,val(f.value),f.value/sum);push('其他合计',val(sum-f.value),(sum-f.value)/sum,'rest')}}
  }else if(p.component==='kpi'){
   const c=cubeScale(p.value,p.compare?.value||0,p.cubeUnit);
   const count=Math.round(p.value/c);
   if(step===0&&p.value>0){push('每个方块',val(c));push(p.value===count*c?'合计':'近似显示',count+' 块')}
   else if(step===0&&p.value===0)push(p.label||'本期',val(0));
   else if(step===1&&p.compare){push(p.compare.label,val(p.compare.value));push(p.label||'本期',val(p.value))}
   else if(step===2&&p.per){push('合计',val(p.value));push('平均分成',p.per.count+' 份')}
  }else if(p.component==='funnel'){
   const a=p.stages,first=a[0],end=a.at(-1);
   if(!step)push(first.name+' → '+end.name,share(end.value,first.value));
   else if(step===1)for(let j=1;j<a.length;j++)push(a[j-1].name+' → '+a[j].name,'减少 '+val(a[j-1].value-a[j].value),(a[j-1].value-a[j].value)/(first.value||1),'loss');
   else if(vars.focus){push(vars.focus.from+' → '+vars.focus.to,'流失 '+vars.focus.lost+u);if(vars.focus.rate!=null)push(p.keepRateLabel||'留下的比例',vars.focus.rate+'%')}
  }
  return rows;
 }
 function partBasis(p,s){
  if(s!==2||p.component!=='compare-bars'||!p.breakdownRounding||p.readings===false||p.verbatim)return null;
  const mode=p.breakdownBase??(p.target?'target':'max');
  const basis=barFacts(p,mode).roundedParts;
  if(!basis)return null;
  const unit=p.diffUnit||(p.unit==='%'?' 个百分点':p.unit||'');
  const usesShare=JSON.stringify(p.steps?.[s]||{}).includes('{top.share}');
  const ref=mode==='target'&&p.target?p.target.label||'目标':p.maxLabel||'满值';
  const gap=ref.length<=6?'距'+ref:'实际差额';
  return [gap+' '+fmt(basis.gap)+unit,(usesShare?'占比按分项合计 ':'分项合计 ')+fmt(basis.total)+unit+(usesShare?'计算':'')];
 }
 function drawReading(p,s,v){
  const host=$('wd-reading');host.replaceChildren();host.hidden=true;host.removeAttribute('data-register');host.removeAttribute('data-rows');host.removeAttribute('data-periods');
  if(!isChart(p)||issue(p)||p.readings===false||p.verbatim===true)return;
  const facts=detail(p,s,v),foot=partBasis(p,s);
  host.toggleAttribute('data-rounded',!!foot);
  const source=$('chips');
  const chips=[...source.children].map(el=>el.textContent.trim()).filter(Boolean);
  const current=p.steps?.[s],authored=(current?.chips?.length||current?.result)&&chips.length;
  // Two authored comparisons have more authority than an automatic caption.
  // Place them together, visibly denoting the statistic as a per-period change.
  const compare=p.component==='trend'&&s===1&&v?.mark&&current?.chips?.length===2&&!current?.result&&
    current.chips[0].includes('{mark.beforeAvg}')&&current.chips[1].includes('{mark.afterAvg}')&&
    chips.length===2&&chips.every(c=>c.length<=25);
  if(compare){
    const names=p.points.map(t=>t.label),label=v.mark.label;
    const pairs=[[names[0],label],[label,names.at(-1)]];
    // The expanded chip strings themselves are never parsed as numbers.
    for(const [i,chip] of chips.entries()){
      const row=node('div','wd-fact'),period=pairs[i].join(' → ');
      const caption=period.length<=14?period+' · 每期':i?'之后每期':'此前每期';
      row.append(node('span','',caption),node('b','',chip));host.append(row)
    }
    host.dataset.periods='two';facts.length=0;
  }
  const chosen=p.component==='funnel'&&s===2&&v?.focus&&current?.chips?.length===1&&chips.length===1&&
    current.chips[0].includes('{focus.rate}')&&getComputedStyle(source).display==='none'&&chips[0].length<26;
  if(chosen){
    const row=node('div','wd-fact');
    row.append(node('span','',v.focus.from+' → '+v.focus.to),node('b','',chips[0]));
    host.append(row);facts.length=0
  }
  if(!chosen&&!compare&&chips.length&&getComputedStyle(source).display==='none'&&
     !(document.body.dataset.compose==='isoplan'&&!authored&&facts.length&&!foot)){
    const key=node('div','wd-legend');
    const line=chips.join(' ').replace(/ = /,'\n= ');
    if(line.length<100){
      if(foot&&chips.includes('×')&&chips.includes('=')){
        // Keep each metric and its percentage on the same line.
        const groups=chips.join(' ').split(/ (?== )/u);
        for(const [i,text]of groups.entries()){
          if(i)key.append(document.createElement('br'));
          const parts=text.split(' × ');
          for(const [j,str]of parts.entries()){
            if(j)key.append(' ');
            key.append(node('span','wd-factor',(j?'× ':'')+str))
          }
        }
      }else key.textContent=line;
      host.append(key);
      if(authored)facts.splice(0,facts.length);
    }
  }
  for(const {label,value,weight,tone} of facts){
   const r=node('div','wd-fact');r.append(node('span','',label),node('b','',value));
   if(Number.isFinite(weight)&&weight>=0&&weight<=1){const bar=node('i','');bar.style.setProperty('--len',(weight*100)+'%');r.append(bar)}
   if(tone)r.dataset.tone=tone;host.append(r)
  }
  if(foot){
   const note=node('div','wd-denominator');
   note.append(node('span','',foot[0]),node('b','',foot[1]));host.append(note)
  }
  if(!host.children.length)return;
  host.hidden=false;const c=$('title').parentElement;
  if(document.body.dataset.compose==='isoplan'&&!foot&&!host.querySelector('.wd-legend')){
    if(p.component==='kpi'&&s===1&&p.compare&&!authored){
      // The two totals are already printed at the ends of the leaders.
      // Give the scale and the difference in actual units instead.
      const unit=p.unit||'',size=cubeScale(p.value,p.compare.value,p.cubeUnit),delta=Number((p.value-p.compare.value).toPrecision(12));
      for(const [i,r] of [...host.querySelectorAll('.wd-fact')].entries()){
        r.querySelector('span').textContent=i?'相差':'每个方块';
        r.querySelector('b').textContent=fmt(i?Math.abs(delta):size)+unit;
      }
    }
    // Reserve the free corner of the drafting plate. Do not draw a strip
    // over a projection line, the title or authored chips.
    host.dataset.register=p.component;
    host.dataset.rows=host.children.length;
    const limit=facts.length>2?152:139;
    if(host.scrollHeight>limit||host.scrollWidth>host.clientWidth+2)host.hidden=true;
    return
  }
  // Do not let a supplemental fact cover a user-supplied title or graph.
  if(c.offsetTop+c.offsetHeight>host.offsetTop-28||host.scrollHeight>host.clientHeight+2||host.scrollWidth>host.clientWidth+2)host.hidden=true;
 }
 // Prefer the same final model and focus, not a flattened substitute.
 // Run once after all synchronous layout work (including a fast reversal).
 const lowMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
 let pendingRest=false;
 function finishQuietly(){
  if(!lowMotion.matches||pendingRest)return;
  pendingRest=true;
  queueMicrotask(()=>{
   pendingRest=false;
   if(lowMotion.matches&&window.__deck&&!document.body.classList.contains('editing'))window.__deck.settle(4);
  })
 }
 lowMotion.addEventListener?.('change',finishQuietly);
 function present(k,step,B){
  const p=k.data,style=k.ctx.P.compose;
  const heading=$('title');if(heading.dataset.wdSize){heading.style.removeProperty('font-size');delete heading.dataset.wdSize}
  k.box.dataset.component=p.component;k.box.dataset.position=step;
  document.body.dataset.chart=isChart(p)?'yes':'no';document.body.dataset.invalid=String(!!issue(p));
  drawReading(p,step,k.ctx._copyVars);
  if(p.component==='funnel'){
    const mark=p.steps?.[step]?.chips?.some(s=>s.includes('{focus.rate}'));
    k.box.toggleAttribute('data-keep',step===2&&!!mark&&!$('wd-reading').hidden);
  }
  if(p.component==='trend'){
    k.box.toggleAttribute('data-dense-time',p.points.length+(p.forecast?.length||0)>13);
    const vars=k.ctx._copyVars,text=value=>String(value||'').replace(/\s+/gu,'');
    const reach=vars?.reach?.text,plate=$('wd-reading'),shows=!plate.hidden&&getComputedStyle(plate).display!=='none';
    k.box.toggleAttribute('data-echo',!!reach&&step===2&&text(B.title)===text(reach));
    k.box.toggleAttribute('data-compare',step===1&&shows&&(!!plate.dataset.periods||(!plate.querySelector('.wd-legend')&&plate.childElementCount===2)));
    // If a preset already shows both authored chips natively, never
    // repeat them in a supplementary panel.
    if(plate.dataset.periods&&getComputedStyle($('chips')).display!=='none'&&$('chips').getBoundingClientRect().height>0)plate.hidden=true
  }
  // Receives the specific board instance after native step/layout logic.
  if(k.inst.board)board(k,step,B);
  if(p.component==='media')media(k,step,B);
  currentK=k;currentStep=step;currentB=B;
  if(narrow.matches)reader(k,step,B);
  finishQuietly();
 }
 function board(k,step,B){
  const p=k.data,box=k.box,s=k.ctx.P.compose,root=box.querySelector('.bd');
  if(!root)return;
  root.dataset.stepIndex=String(step);root.dataset.kind=p.component;root.dataset.wrapped=String((B.title||"").includes("\n"));
  const all=q=>[...root.querySelectorAll(q)],one=q=>root.querySelector(q);
  const stamp=(e,key,value,tag='small')=>{
    if(!e)return;let n=e.querySelector('.'+key);if(!n){n=node(tag,key);e.append(n)}
    if(n.textContent!==value)n.textContent=value;return n
  };
  const journal=box.querySelector('.journal-column');
  const cue=(title,line='')=>{
    if(s!=='journal'||p.verbatim||p.readings===false)return;
    const host=$('wd-reading');host.replaceChildren();const r=node('div','wd-context');
    r.append(node('b','',title),node('p','',line));host.append(r);
    host.hidden=false;
    const c=$('title').parentElement;
    if(!title||c.offsetTop+c.offsetHeight>host.offsetTop-24||host.scrollHeight>host.clientHeight+2)host.hidden=true;
  };
  const unit=p.unit??'';
  switch(p.component){
   case 'forces':{
    const item=one('.bfc-c.on'),key=item?.dataset.k,f=p.forces?.[key];
    const labels={high:'高',mid:'中',low:'低'};
    if(f)cue(item.querySelector('.lbl')?.textContent||f.title,f.level?'压力：'+labels[f.level]+' · '+f.title:f.title);
    all('.bfc-c').forEach(c=>{c.dataset.impact=p.forces[c.dataset.k]?.level||'none';c.dataset.compared=String(c===item||c.dataset.k==='rivalry')});break
   }
   case 'diamond':{
    const phase=p.phases?.[step];if(phase)cue(p.labels?.[step<2?0:1]||phase.title||all('.ht')[step]?.textContent,phase.text);
    all('.bdm-c').forEach((c,i)=>c.dataset.pass=String(i<step));
    all('.hf').forEach((half,i)=>{half.style.setProperty('--ink-fill',i>step?'.035':i===step?'.22':'.09')});break
   }
   case 'chapter':{
    const i=Number.isInteger(p.current)?p.current:step,part=p.items[i];
    if(part)cue(part.title,part.desc||'');
    all('.bc-c').forEach((card,index)=>{card.dataset.tab=index<i?'read':index===i?'selected':'next';card.style.setProperty('--tab',index)});
    break
   }
   case 'figures':{
    const item=p.items[step];if(item)cue(item.label,item.note||item.deltaLabel||'');
    // A hand-entered fill is not automatically a percent of target.
    all('.bf-c').forEach((c,i)=>{const v=p.items[i];c.dataset.delta=v.tone||'neutral';c.style.setProperty('--digit-count',String(v.value).length);c.querySelector('.num')?.setAttribute('aria-label',v.label+' '+v.value+(v.unit||''))});break
   }
   case 'flow':{
    const item=p.items[step];if(item)cue(item.owner||item.title,item.desc||'');
    all('.bw-c').forEach((c,i)=>{c.dataset.state=i<step?'visited':i===step?'current':'next';c.style.setProperty('--load',i<=step?'100%':'0%')});break
   }
   case 'quote':{
    const lines=all('.bq-l'),maxLen=Math.max(1,...lines.map(q=>Array.from(q.textContent).length));
    if(s==='isoplan')root.style.setProperty('--spoken-ink',Math.max(32,Math.min(86,Math.floor(1372/maxLen),Math.floor(350/lines.length)))+'px');
    all('.bq-l').forEach((l,i)=>{l.dataset.spoken=String(i===step);l.setAttribute('aria-hidden',String(i>step))});break
   }
   case 'timeline':{
    const item=p.items[step];if(item)cue(item.date,item.desc||item.title);
    all('.bl-e').forEach((c,i)=>{c.dataset.moment=i<step?'past':i===step?'present':'future'});break
   }
   case 'versus':{
    const side=step?'b':'a',v=p[side]||{};
    if(step===2&&p.rows?.length){
      const r=p.rows.find(v=>v.better)||p.rows[0];cue(r.label,r.a+' → '+r.b)
    }else cue(v.label||v.title,v.desc||'');
    all('.bv-s').forEach((e,i)=>{e.dataset.paired=String(step===2);e.dataset.side=i?'b':'a';
     e.querySelectorAll('.bv-r').forEach((c,j)=>{c.dataset.choice=String(step===2&&p.rows[j].better===e.dataset.side)})});
    break
   }
   case 'points':{
    const item=p.items[step];if(item)cue(item.tag||item.title,item.text);
    all('.bp-row').forEach((r,i)=>r.dataset.distance=Math.abs(i-step));break
   }
   case 'table':{
    const spot=p.highlight?.[step-1],h=Number.isInteger(spot)?{row:spot}:spot,rows=p.rows;
    all('thead th').forEach((th,j)=>th.dataset.subject=String(j===h?.col));
    all('tbody tr').forEach((r,i)=>{r.dataset.focal=String(i===h?.row);[...r.cells].forEach((cell,j)=>{
     cell.dataset.col=String(j===h?.col);cell.dataset.target=String(i===h?.row&&j===h?.col);
    })});
    if(h?.col!=null&&rows[h?.row])cue(rows[h.row].cells[0],p.columns[h.col]+'　'+rows[h.row].cells[h.col]);
    else if(rows[h?.row])cue(rows[h.row].cells[0],p.note||p.eyebrow);
    else cue(p.eyebrow||p.title,p.note||'');
    break
   }
   case 'tree':{
    const branches=p.root.children||[],j=Number.isInteger(p.focus)?p.focus:-1;
    const picked=step===k.inst.steps-1&&j>=0?branches[j]:p.root;
    if(picked&&step>0&&picked!==p.root)cue(picked.label,picked.value||'');
    all('.bk-grp').forEach((g,i)=>{g.dataset.branch=String(i);g.dataset.expose=String(picked===branches[i])});
    all('.bk-n').forEach(n=>n.dataset.root=String(n.classList.contains('bk-root')));
    if(s==='journal'){
     for(const value of all('.bk-root .num,.k1 .num')){
      value.style.setProperty('white-space','nowrap','important');
      let px=40;value.style.setProperty('font-size',px+'px','important');
      while(px>25&&value.clientWidth>0&&value.scrollWidth>value.clientWidth+1)value.style.setProperty('font-size',(--px)+'px','important');
      if(value.scrollWidth>value.clientWidth+2)value.style.setProperty('white-space','normal','important')
     }
    }
    break
   }
   case 'roadmap':{
    const chosen=p.lanes[step];
    let from=0,end=0;
    if(chosen?.items?.length){
     from=Math.min(...chosen.items.map(d=>d.start));end=Math.max(...chosen.items.map(d=>d.end));
     cue(chosen.name,[p.periods[from],p.periods[end-1]].filter((v,i,a)=>v&&a.indexOf(v)===i).join(' — '));
    }
    all('.bg-p').slice(1).forEach((e,j)=>e.dataset.inside=String(j>=from&&j<end));
    all('.bg-lane').forEach((e,i)=>{e.dataset.now=String(i===step);e.querySelectorAll('.bg-b').forEach((c,j)=>{
      const a=p.lanes[i].items[j];if(!a)return;
      c.title=a.label+' · '+p.periods[a.start]+(a.end-a.start>1?' — '+p.periods[a.end-1]:'');
      c.style.setProperty('--duration',a.end-a.start);c.dataset.short=String(a.end-a.start===1)
    })});
    break
   }
   case 'pyramid':{
    const card=one('.by-d.on');if(card)cue(card.querySelector('.t')?.textContent,card.querySelector('.x')?.textContent||'');
    all('.by-d').forEach((c,j)=>c.style.setProperty('--level',(p.levels?.length||4)-j));break
   }
   case 'cycle':{
    const item=p.items[step];if(item)cue(item.title,item.text||'');
    else cue(p.center||p.eyebrow,p.items.at(-1).title+' → '+p.items[0].title);
    all('.bz-i').forEach((c,j)=>c.dataset.active=String(j===step||step===p.items.length));
    const hub=one('.ip-hub');if(hub&&p.center&&!p.hubLabel)hub.textContent=p.center;
    break
   }
   case 'risks':{
    const active=one('.br-r.on'),i=active?.querySelector('[data-edit$=".risk"]')?.dataset.edit.split('.')[1];
    const item=p.items[i];if(item)cue(item.risk,item.action);
    for(const e of all('.br-r')){
     const path=e.querySelector('[data-edit$=".risk"]')?.dataset.edit||'',item=p.items[path.split('.')[1]];
     if(item)e.dataset.grade=item.impact||'none';
    }
    break
   }
   case 'people':{
    const item=p.items.length<=4&&p.items[step];if(item)cue(item.role||item.name,item.text||'');
    all('.bh-c').forEach((c,j)=>{c.dataset.owner=String(!!item&&step===j);c.dataset.photo=String(!!c.querySelector('img[src]'))});
    break
   }
   case 'testimonial':{
    const item=p.items[step];if(item)cue(item.name,item.role||'');
    all('.bm2-qi').forEach((e,i)=>e.setAttribute('aria-hidden',String(step!==i)));
    break
   }
   case 'features':{
    const item=p.items[p.highlight?.[step-1]];if(item)cue(item.title,item.text||'');
    all('.bx-c').forEach((e,i)=>{e.dataset.known=String(i);e.dataset.selected=String(e.classList.contains('on'))});break
   }
   case 'actions':{
    const item=p.items[step];
    if(item)cue([item.owner,item.due].filter(Boolean).join(' · ')||item.action,item.detail||'');
    else if(p.ask)cue(p.askLabel||'请决定',p.ask);
    all('.ba-r').forEach((e,i)=>e.dataset.order=String(i));break
   }
   case 'venn':{
    const last=step===p.sets.length;root.dataset.intersection=String(last);root.classList.toggle('wd-intersection',last);
    for(const e of all('.ov,.ov-bg'))e.classList.toggle('ready',last);
    const set=last?p.center:p.sets[step];
    if(set)cue(last?set.title:set.label,set.text);
    all('.bv2-i').forEach((e,j)=>e.dataset.reading=String(step===j));
    break
   }
   case 'gauge':{
    const group=one('.bgg'),many=p.items.length;
    group.dataset.n=many;
    all('.bgg-c').forEach((e,i)=>{
     const d=p.items[i],upcoming=step<many&&i>step;e.dataset.upcoming=String(upcoming);
     if(!e.querySelector('.wd-grads')){
      const g=document.createElementNS('http://www.w3.org/2000/svg','g');
      g.setAttribute('class','wd-grads');g.setAttribute('aria-hidden','true');
      const circle=e.querySelector('.tr'),r=Number(circle.getAttribute('r')),x=Number(circle.getAttribute('cx'));
      for(let j=0;j<40;j++){
       const t=j*Math.PI/20,mark=document.createElementNS(g.namespaceURI,'line');
       const m=r*.84,n=m-(j%5?3:8);
       for(const [key,value] of Object.entries({x1:x+Math.cos(t)*m,x2:x+Math.cos(t)*n,y1:x+Math.sin(t)*m,y2:x+Math.sin(t)*n}))mark.setAttribute(key,value);
       g.append(mark)
      }
      circle.parentNode.insertBefore(g,circle)
     }
     if(d.target!=null){
      const diff=Number((+d.value-d.target).toPrecision(12));
      const aim=e.querySelector('.tg');
      if(aim&&!d.text?.match(/高出|低于|差|超目标|超出目标|正好达到/u)&&!aim.querySelector('.wd-offset')&&p.readings!==false&&!p.verbatim){
       const suffix=d.unit==='%'?' 个百分点':d.unit||'';
       const value=diff===0?'正好达到':(diff>0?'高出 ':'低于 ')+fmt(Math.abs(diff))+suffix;
       stamp(aim,'wd-offset',value);
      }
     }
    });
    const item=p.items[step];
    if(item)cue(item.label,item.target!=null?'实际 '+item.value+(item.unit||'')+'　目标 '+item.target+(item.unit||''):item.text);
    else cue(p.eyebrow||p.title,p.takeaway||'');
    break
   }
   case 'matrix':{
    const index=p.order?.[step]??step,item=p.cells[index];
    if(item)cue(item.title,(item.tags||[]).join(' · '));
    all('.bm-c').forEach((c,j)=>{c.dataset.row=j<2?'0':'1';c.dataset.col=j%2;c.dataset.hasTags=!!p.cells[j]?.tags?.length});
    break
   }
   case 'treemap':{
    const total=p.items.reduce((v,d)=>v+d.value,0),same=new Set(p.items.map(x=>x.unit)).size===1;
    all('.btm-b').forEach(c=>{
     const index=+c.dataset.i,it=p.items[index];if(!it)return;
     c.style.setProperty('--area-tone',Math.round(9+33*Math.sqrt(it.value/total))+'%');
     c.title=it.label+' · '+fmt(it.value)+(it.unit||'')+' · '+share(it.value,total);
    });
    if(same)cue('合计 '+fmt(total)+(p.items[0].unit||''),p.items.length+' 项');
    break
   }
   case 'radar':{
    const d=p.series,n=p.axes.length,focus=Number.isInteger(p.focus)?p.focus:-1;
    const show=step>=d.length&&focus>=0;
    const polygon=one('.brd svg');let segment=one('.wd-difference');
    all('.brd-lg span').forEach((s,i)=>s.dataset.visible=String(i<=step));
    all('.brd-r').forEach((r,i)=>{
     const val=d[0].values[i],ref=d[1]?.values[i];
     r.dataset.pair=step<1||d.length!==2?'':val===ref?'same':val<ref?'lower':'higher';
    });
    if(show&&d.length===2){
      const pts=all('.dt'),a=pts[focus],b=pts[n+focus];
      if(a&&b){
       if(!segment){segment=document.createElementNS('http://www.w3.org/2000/svg','line');segment.setAttribute('class','wd-difference');polygon.insertBefore(segment,a)}
       for(const [key,val] of Object.entries({x1:a.getAttribute('cx'),y1:a.getAttribute('cy'),x2:b.getAttribute('cx'),y2:b.getAttribute('cy')}))segment.setAttribute(key,val);
       segment.setAttribute('opacity','1');
      }
      const diff=d[0].values[focus]-d[1].values[focus];
      cue(p.axes[focus]+'相差 '+fmt(Math.abs(diff)),d[0].name+' '+d[0].values[focus]+'，'+d[1].name+' '+d[1].values[focus]);
    }else{if(segment)segment.setAttribute('opacity','0');cue(d[step]?.name||p.eyebrow,'满分 '+(p.max??100)+' · '+n+' 项')}
    break
   }
   case 'sankey':{
    // Adjacent values only. Never attribute a merged branch's entire
    // downstream total to the selected source.
    const focus=step>=p.columns.length-1&&p.focus,edges=p.links.filter(x=>x.value>0);
    const outgoing=edges.filter(v=>v.from===focus),incoming=edges.filter(v=>v.to===focus);
    const chosen=outgoing.length?outgoing:incoming;
    const total=chosen.reduce((n,x)=>n+x.value,0);
    all('.bsk .lb').forEach(e=>{
     const name=e.dataset.n;
     e.dataset.future=String(+e.dataset.c>step+1);
     const matches=edges.filter(x=>x.from===name&&x.to===focus||x.to===name&&x.from===focus);
     const tag=e.querySelector('.wd-branch');
     if(focus&&name!==focus&&matches.length&&p.readings!==false&&!p.verbatim){
      const sum=matches.reduce((n,x)=>n+x.value,0);
      const lead=matches[0].from===focus?'来自':'流向';
      stamp(e,'wd-branch',lead+focus+' '+fmt(sum)+unit);
     }else tag?.remove()
    });
    const pos=()=>{if(root.dataset.stepIndex===String(step)&&root.isConnected)placeFlows(root)};
    pos();requestAnimationFrame(pos);if(document.fonts.status!=='loaded')document.fonts.ready.then(pos);
    if(focus&&chosen.length){const head=chosen.slice().sort((a,b)=>b.value-a.value)[0];
     cue(head.from+' → '+head.to,fmt(head.value)+unit+' / '+fmt(total)+unit+'（'+share(head.value,total)+'）')}
    else cue(p.headers?.[step]||p.eyebrow,p.headers?.[step+1]?'分到'+p.headers[step+1]:'');
    break
   }
  }
 }

 // An evidence screenshot has coordinates, not a cinematic perspective.
 // Its overview and its enlarged extract are two views of the same bytes.
 // A narrow device should not have to zoom into a miniature slide.
 // The strip above remains the actual running deck. Read only audience
 // fields, not private notes, paths, hidden material, or future captions.
 function reader(k,step,B){
  const root=$('wd-pocket'),p=k.data,t=p.component;
  const count=k.inst.steps??1,seq=count>1?(step+1)+' / '+count:'';
  const trim=str=>String(str??'').replace(/(\*\*|==)/g,'').trim(),unit=p.unit||'';
  const pair=(...xs)=>xs.filter(s=>s!==undefined&&s!==null&&s!=='').map(trim).filter(Boolean).join(' · ');
  const content=$('wd-pocket-content');content.dataset.subject=t;
  content.replaceChildren();
  let pg=$('wd-pocket-no');
  pg.textContent=[$('pgno')?.textContent||document.querySelector('.pgno')?.textContent,seq&&'本页 '+seq].filter(Boolean).join(' · ');
  const art=$('title').innerText||$('title').textContent;
  const eyebrow=trim(B.eyebrow||p.eyebrow);
  if(eyebrow)content.append(node('div','wd-source',eyebrow));
  if(art)content.append(node('h2','',art));
  let sub=$('body').innerText||$('body').textContent;
  if(sub)content.append(node('p','wd-pocket-lead',sub));
  const units=[...$('chips').children].map(e=>e.textContent.trim()).filter(Boolean).join(' ');
  if(units&&t!=='media')content.append(node('p','wd-pocket-proof',units));
  const list=node('ul','wd-lines');content.append(list);
  function add(h,v='',hot=false){
    h=trim(h);v=trim(v);
    if(!h&&!v)return;
    const e=node('li','');if(h)e.append(node('strong','',h));if(v&&v!==h)e.append(node('span','',v));
    if(hot)e.setAttribute('aria-current','true');
    list.append(e)
  }
  function each(items,render){ (items||[]).forEach((d,i)=>render(d,i)) }
  const chosen=step>0?p.highlight?.[step-1]:null;
  if(!issue(p))switch(t){
    case 'media':{
      if(p.mode==='reading'){const item=p.paragraphs[step];add(item.text||item,item.figure?pair(item.figure.label,item.figure.value):'')}
      if(p.mode==='gallery'){const item=p.images[step];add(item.caption)}
      if(p.mode==='evidence'&&p.caption)add(p.caption,(p.points||[]).join('、'));
      if(p.mode==='cover')add(p.meta||pair(p.presenter,p.date,p.venue));
      const item=p.mode==='gallery'?p.images[step]:p.mode==='reading'?p.paragraphs[step]:p;
      const spec=item?.image??p.image;
      if(spec?.slot){
        const gap=node('div','wd-gap');
        gap.append(node('span','','待补图片'),node('strong','',spec.slot));
        content.append(gap);break
      }
      const ref=typeof spec==='string'?spec:spec?.[k.ctx.P.scheme]??spec?.light??spec?.dark;
      const url=ref&&k.ctx.assets?.[ref];
      if(url){
        const raw=node('img',''),btn=node('button','wd-thumb'),plate=node('span','wd-pocket-photo');
        const label=item?.alt||item?.caption||p.alt||p.caption||p.title||'本页原图';
        const f=p.mode==='evidence'&&step===1?p.focus:null;
        if(f){
          plate.dataset.region='true';
          const layout=()=>{
            const aspect=raw.naturalWidth*f.w/(raw.naturalHeight*f.h);
            if(!Number.isFinite(aspect))return;
            plate.style.aspectRatio=String(aspect);
            plate.style.maxWidth=Math.min(1000,aspect*innerHeight*.46)+'px'
          };
          Object.assign(raw.style,{width:100/f.w+'%',height:100/f.h+'%',left:-100*f.x/f.w+'%',top:-100*f.y/f.h+'%'});
          raw.onload=layout;raw.src=url;if(raw.complete)layout()
        }else raw.src=url;
        mountPaper(raw);raw.alt=label;btn.type='button';btn.setAttribute('aria-label','放大原图：'+label);plate.append(raw);
        btn.append(plate,node('b','',f?'查看整张原图 ↗':'放大原图 ↗'));
        btn.onclick=ev=>{ev.stopPropagation();showOriginal(url,label)};
        content.append(btn)
      }
      break
    }
    case 'trend':
      each(p.points,d=>add(d.label,fmt(d.value)+unit));
      if(step===count-1)each(p.forecast,d=>add(d.label+' · 预测',fmt(d.value)+unit));
      if(p.target)add(p.target.label||'目标',fmt(p.target.value)+unit);break;
    case 'share':case 'compare-bars':{
      const total=p.items.reduce((s,d)=>s+d.value,0);
      each(p.items,d=>add(pair(d.code,d.name),pair(fmt(d.value)+unit,t==='share'&&step?share(d.value,total):'')));
      if(t==='compare-bars'&&p.target)add(p.target.label||'目标',fmt(p.target.value)+unit);
      if(t==='compare-bars'&&step===2){
       const f=barFacts(p,p.breakdownBase??(p.target?'target':'max'));
       if(f.validParts)each(p.items[f.fi].breakdown,d=>add(d.name,fmt(d.value)+(p.diffUnit??unit)));
       const basis=partBasis(p,step);
       if(basis){add(...basis);list.lastElementChild.classList.add('wd-basis')}
      }break
    }
    case 'kpi':add(p.label,fmt(p.value)+unit);if(step&&p.compare)add(p.compare.label,fmt(p.compare.value)+unit);if(step===2&&p.per)add(p.per.label,averageText(p.value,p.per.count,p.decimals)+unit);break;
    case 'funnel':each(p.stages,(d,i)=>add(d.name,pair(fmt(d.value)+unit,i&&p.stages[i-1].value?'占上一步 '+share(d.value,p.stages[i-1].value):'')));break;
    case 'table':each(p.rows,(d,i)=>{
      add(d.cells[0],'',i===(chosen?.row??chosen));
      const facts=node('dl','wd-columns');list.lastElementChild.append(facts);
      d.cells.slice(1).forEach((v,j)=>{
       const k=node('dt','',p.columns[j+1]),data=node('dd','',v);
       if(i===chosen?.row&&j+1===chosen.col)data.className='wd-found';
       facts.append(k,data)
      })
    });break;
    case 'venn':each(p.sets.slice(0,step+1),(d,i)=>add(d.label,d.text,i===step));if(step===p.sets.length&&p.center)add(p.center.title,p.center.text,true);break;
    case 'gauge':each(p.items.slice(0,step+1),(d,i)=>add(d.label,pair(d.value+(d.unit||''),d.target!=null?'目标 '+d.target+(d.unit||''):'',d.text),step===i));break;
    case 'matrix':each(p.cells,(d,i)=>add(d.title,pair(d.text,...(d.tags||[])),(p.order?.[step]??step)===i));break;
    case 'treemap':each(p.items,(d,i)=>add(d.label,pair(d.value+(d.unit||''),d.text),i===chosen));break;
    case 'radar':each(p.axes,(axis,i)=>add(axis,p.series.slice(0,step+1).map(d=>d.name+' '+d.values[i]).join('，'),step>=p.series.length&&p.focus===i));break;
    case 'sankey':each(p.links.filter(d=>p.columns.slice(0,step+1).some(col=>col.some(item=>(item.label||item)===d.from))),d=>add(d.from+' → '+d.to,fmt(d.value)+unit,step===count-1&&[d.from,d.to].includes(p.focus)));break;
    case 'forces':each([...k.box.querySelectorAll('.bfc-c')],c=>{const d=p.forces[c.dataset.k];if(d)add(pair(c.querySelector('.lbl')?.textContent,d.title),pair(c.querySelector('.tg')?.textContent,d.text),c.classList.contains('on'))});break;
    case 'diamond':each([...k.box.querySelectorAll('.bdm-c')],(c,i)=>add(c.querySelector('.t')?.textContent,c.querySelector('.x')?.textContent,i===step));break;
    case 'chapter':each(p.items,(d,i)=>add(d.title,d.desc,i===(p.current??step)));break;
    case 'figures':each(p.items,(d,i)=>add(d.label+'　'+d.value+(d.unit||''),pair(d.delta,d.deltaLabel,d.note),i===step));break;
    case 'flow':each(p.items,(d,i)=>add(pair(d.title,d.owner),pair(...(d.tags||[]),d.desc),i===step));break;
    case 'timeline':each(p.items,(d,i)=>add(pair(d.date,d.title),pair(d.desc,d.tag),i===step));break;
    case 'quote':add((p.lines||String(p.text).split('\n')).slice(0,step+1).join(''),step===count-1?p.by:'');break;
    case 'versus':add(p.a.title,p.a.desc);if(step)add(p.b.title,p.b.desc);each(p.rows,d=>add(d.label,step?d.a+' → '+d.b:d.a));break;
    case 'tree':treeReader(p,step,count,list,node,trim);break;
    case 'roadmap':each(p.lanes,(d,i)=>add(d.name,d.items.map(q=>pair(q.label,p.periods[q.start]+(q.end-q.start>1?' — '+p.periods[q.end-1]:''))).join('；'),i===step));break;
    case 'pyramid':each([...k.box.querySelectorAll('.by-d')],e=>add(e.querySelector('.t')?.textContent,e.querySelector('.x')?.textContent,e.classList.contains('on')));break;
    case 'people':each(p.items,(d,i)=>add(pair(d.name,d.role),d.text,p.items.length<=4&&i===step));break;
    case 'risks':each([...k.box.querySelectorAll('.br-r')],e=>{const j=e.querySelector('[data-edit$=".risk"]')?.dataset.edit.split('.')[1];let d=p.items[j];if(d)add(d.risk,pair('影响'+({high:'高',mid:'中',low:'低'}[d.impact]||'未标明'),d.likelihood,d.action),e.classList.contains('on'))});break;
    case 'testimonial':add(p.items[step].quote,pair(p.items[step].name,p.items[step].role));break;
    case 'actions':each(p.items,(d,i)=>add(d.action,pair(d.owner,d.due,d.detail),i===step));if(p.ask&&step===p.items.length)add(p.askLabel||'请决定',p.ask,true);break;
    case 'features':case 'cycle':case 'points':each(p.items,(d,i)=>add(d.title,pair(d.tag,d.text),t==='features'?i===chosen:i===step));break;
  }
  if(step===count-1&&p.takeaway)content.append(node('p','wd-tail',trim(p.takeaway)));
  if(t==='table'&&p.note&&typeof p.note==='string')content.append(node('small','wd-tail',trim(p.note)));
  content.scrollTop=0;
  const current=list.querySelector('[aria-current]');
  if(current&&current.offsetTop+current.offsetHeight>content.clientHeight)content.scrollTop=current.offsetTop-content.clientHeight*.38;
  queueMicrotask(()=>{
    const deck=window.__deck;if(!deck)return;
    const idx=deck.current.index;
    $('wd-prev').disabled=idx===0;$('wd-next').disabled=idx===deck.steps-1;
    if(!pg.textContent)pg.textContent=(deck.current.page+1)+' / '+(deck.data.pages||[deck.data]).length;
  });
 }
 function flip(delta){const api=window.__deck;if(api&&!document.body.classList.contains('editing'))api.go(api.current.index+delta)}
 let currentK,currentStep,currentB;
 const narrow=matchMedia('(max-aspect-ratio: 10/11) and (max-width: 1200px), (max-width: 620px) and (max-aspect-ratio: 13/10)');
 narrow.addEventListener?.('change',()=>{if(narrow.matches&&currentK)reader(currentK,currentStep,currentB)});
 document.addEventListener('DOMContentLoaded',()=>{
  $('wd-prev').onclick=()=>flip(-1);$('wd-next').onclick=()=>flip(1)
 });

 function media(k,step,B){
  const p=k.data,s=k.ctx.P.compose,scheme=k.ctx.P.scheme,box=k.box;
  const art=x=>typeof x==='string'?x:x?.[scheme]??x?.dark??x?.light;
  const src=x=>k.ctx.assets?.[art(x)];
  const mount=(id,tag='div',parent=box)=>{
   let e=parent.querySelector('.'+id);
   if(!e){e=node(tag,id);parent.append(e)}
   return e
  };
  const label=box.querySelector('.journal-column');
  const item=p.mode==='gallery'?p.images[step]:p.mode==='reading'?p.paragraphs[step]:p;
  if(label)label.textContent=(item?.image??p.image)?.slot?'核对材料':({evidence:'原始记录',gallery:p.fit==='contain'?'原件核对':'现场照片',reading:'正文'})[p.mode]||'';
  const byMode=p.mode||'cover';
  const photo=src(p.image);
  document.body.dataset.asset=photo?'yes':'no';
  if(byMode==='cover'&&['pinboard','isoplan'].includes(s)&&photo){
    const panel=mount('wd-cover'),image=mount('wd-cover-image','img',panel);
    if(image.getAttribute('src')!==photo)image.src=photo;
    image.alt=p.alt||'';panel.dataset.compose=s;
  }else{box.querySelector('.wd-cover')?.remove()}
  if(byMode==='reading'){
   const paragraphs=box.querySelectorAll('.md-reading p');
   paragraphs.forEach((e,i)=>{
     e.dataset.read=i<step?'past':i===step?'now':'next';
     if(step===i)e.setAttribute('aria-current','step');else e.removeAttribute('aria-current')
   });
   const body=box.querySelector('.md-reading'),head=$('title').parentElement;
   if(body&&document.body.dataset.artwork==='plain'){
     body.style.setProperty('top',Math.max(328,head.offsetTop+head.offsetHeight+28)+'px','important');
     for(let px=42;px>=19;px--){
      body.style.setProperty('--broad-size',px+'px');
      if(body.offsetTop+body.offsetHeight<961)break
     }
   }
   if(body&&s==='keynote'&&document.body.dataset.artwork!=='plain'){
     body.style.setProperty('top',Math.max(334,head.offsetTop+head.offsetHeight+40)+'px','important');
     for(let px=30;px>=19;px--){
      body.style.setProperty('--read-size',px+'px');
      if(body.offsetTop+body.offsetHeight<953)break
     }
   }
   const fig=box.querySelector('.md-fv.on .n');
   if(fig){
    let px=fig.textContent.length>9?70:fig.textContent.length>5?96:146;
    fig.style.setProperty('white-space','normal','important');
    for(;px>38;px-=3){fig.style.setProperty('font-size',px+'px','important');if(fig.scrollHeight<331&&fig.scrollWidth<=fig.offsetWidth+2)break}
   }
  }
  if(byMode==='gallery'){
    const steps=mount('wd-gallery-steps');
    if(!steps.children.length)for(let i=0;i<p.images.length;i++)steps.append(node('i'));
    [...steps.children].forEach((item,i)=>item.dataset.still=(i<step?'past':i===step?'active':'next'));
    steps.setAttribute('aria-label','第 '+(step+1)+' 张，共 '+p.images.length+' 张');
    const frame=box.querySelector('.pb-photo');
    if(s==='pinboard'&&frame&&!matchMedia('(prefers-reduced-motion: reduce)').matches)frame.animate([{opacity:.55,translate:'24px 7px'},{opacity:1,translate:'0 0'}],{duration:440,easing:'cubic-bezier(.2,.84,.38,1)'})
  }
  if(['cover','evidence','photo','gallery'].includes(byMode)){
   const head=$('title');
   if(head.dataset.wdSize){head.style.removeProperty('font-size');delete head.dataset.wdSize}
   let px=parseFloat(getComputedStyle(head).fontSize);
   const original=String(B.title||'').split('\n').filter(Boolean).length;
   const cap=Math.max(2,original);
   const high=byMode==='cover'?560:byMode==='gallery'?444:byMode==='photo'?460:515;
   for(;px>38;px-=2){
    const lh=parseFloat(getComputedStyle(head).lineHeight);
    if(head.offsetHeight<=cap*lh+6&&head.offsetTop+head.offsetHeight+($('body').textContent?$('body').offsetHeight+36:0)<high)break;
    head.style.setProperty('font-size',px-2+'px','important');head.dataset.wdSize='1'
   }
  }
  if(byMode!=='evidence')return;
  const shot=box.querySelector('.md-shot'),img=shot.querySelector('img');
  if(!photo||!['keynote','journal','pinboard','isoplan'].includes(s)){delete box.dataset.document;box.querySelector('.wd-doc')?.remove();return}
  box.dataset.document='yes';
  const screen=mount('wd-doc'),overview=mount('wd-overview','div',screen),raw=mount('wd-origin','img',overview);
  const mark=mount('wd-keyline','i',overview),extract=mount('wd-extract','div',screen),clip=mount('wd-enlargement','img',extract);
  const button=mount('wd-view','button',screen);
  screen.dataset.closeup=String(step===1);
  for(const i of [clip,raw]){
   if(i.getAttribute('src')!==photo)i.src=photo;
   i.alt=i===clip?'':p.alt||p.caption||'原始记录'
  }
  mountPaper(raw,[clip]);
  if(img.alt==='')img.alt=p.alt||p.caption||'';
  const layout=()=>{
   const a=raw.naturalWidth&&raw.naturalHeight?raw.naturalWidth/raw.naturalHeight:(p.aspect||1.95);
   const f=p.focus,active=step===1&&!!f,v=screen.clientWidth,h=screen.clientHeight-67;
   let ph=0,pw=0;
   if(active){
     const ar=a*f.w/f.h;
     const text=$('title').parentElement;
     const edge=text.offsetTop+text.offsetHeight;
     const wide=ar>3.6&&edge<screen.offsetTop+h-218;
     pw=Math.min(wide?1650:v,h*.47*ar,wide?(screen.offsetTop+h-edge-34)*ar:Infinity);ph=pw/ar;
     Object.assign(extract.style,{width:pw+'px',height:ph+'px',left:(pw>v?v-pw:(v-pw)/2)+'px',top:h-ph+'px'});
     Object.assign(clip.style,{width:100/f.w+'%',height:100/f.h+'%',left:-100*f.x/f.w+'%',top:-100*f.y/f.h+'%'});
     Object.assign(mark.style,{width:f.w*100+'%',height:f.h*100+'%',left:f.x*100+'%',top:f.y*100+'%'})
   }
   const available=h-ph-(active?50:0);
   const w=Math.min(v,available*a),y=w/a;
   Object.assign(overview.style,{width:w+'px',height:y+'px',top:(available-y)/2+'px',left:(v-w)/2+'px'});
   const cap=box.querySelector('.md-cap');
   if(cap){
    cap.style.setProperty('top',screen.offsetTop+h+17+'px','important');
    cap.style.setProperty('left',screen.offsetLeft+'px','important');
    cap.style.setProperty('width',v-215+'px','important')
   }
  };
  raw.onload=layout;layout();
  button.type='button';button.textContent='查看原图 ↗';button.onclick=ev=>{ev.stopPropagation();showOriginal(photo,raw.alt)};
 }
 function showOriginal(url,label){
   const dialog=node('dialog','wd-original');
   const box=node('div','wd-scroll'),img=node('img',''),close=node('button','','关闭原图　×'),zoom=node('button','','按实际大小看');
   img.src=url;mountPaper(img);img.alt=label;dialog.setAttribute('aria-label',label);
   dialog.onclose=()=>dialog.remove();
   const flip=()=>{const fit=box.classList.toggle('actual');zoom.textContent=fit?'适应窗口':'按实际大小看'};
   zoom.onclick=img.onclick=flip;close.onclick=()=>dialog.close();
   dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();dialog.close()}});
   for(const t of ['touchstart','touchend','click'])dialog.addEventListener(t,e=>e.stopPropagation());
   box.append(img);dialog.append(box,close,zoom);document.body.append(dialog);dialog.showModal();close.focus();
 }

 function issue(p){
  if(p.component==='gauge'&&p.items.some(d=>d.value<0||d.value>(d.max??p.max??100)||d.target<0||d.target>(d.max??p.max??100)))return '指标或目标超出圆环范围。请核对数值和量程。';
  if(p.component==='treemap'&&!p.items.some(d=>d.value>0))return '请填入至少一项大于零的数值。';
  if(p.component==='radar'&&p.series.some(d=>d.values.some(v=>v<0||p.max&&v>p.max)))return '评分超出雷达图的范围，请核对分值和上限。';
  if(p.component==='sankey'){
    if(!p.links.length)return '没有流向记录。补入连线和数值后再展示。';
    for(const [j,col] of p.columns.entries())for(const q of col){
     const input=p.links.filter(e=>e.to===q.label).reduce((n,x)=>n+x.value,0);
     const output=p.links.filter(e=>e.from===q.label).reduce((n,x)=>n+x.value,0);
     const far=(a,b)=>Math.abs(a-b)>1e-9*Math.max(1,a,b);
     if(j>0&&j<p.columns.length-1&&far(input,output))return q.label+'：流入 '+fmt(input)+'，流出 '+fmt(output)+'。请核对未列出的去向。';
     if(q.value&&far(q.value,j===0?output:input))return q.label+'：总数与分支合计不符，请核对。';
    }
  }

  if(p.component==='share'&&p.items.every(v=>v.value===0))return '各项都是零，无法计算占比。请填入至少一项实际数值。';
  if(p.component==='share'&&!Number.isFinite(p.items.reduce((s,v)=>s+v.value,0)))return '合计数过大，请换一个单位。';
  if(p.component==='funnel'){
    if(!p.stages[0].value)return '第一步的数量要大于零。';
    const j=p.stages.findIndex((v,i)=>i>0&&v.value>p.stages[i-1].value);
    if(j>0)return p.stages[j].name+'不能多于'+p.stages[j-1].name+'。请核对是否为同一批记录。';
    if(p.focus&&p.stages[p.focus-1]?.value===0)return '所选步骤没有进入记录，无法给出留下的比例。';
  }
  if(p.component==='kpi'&&p.cubeUnit>0&&Math.max(p.value,p.compare?.value||0)/p.cubeUnit>1300)return '换算超过 1300 块。请在底稿中调大每块的单位后重建。';
  return '';
 }
 // A label is never a measure. Keep the isometric drawing board without
 // using a taller data column as a substitute for the active speaker.
 const custom=new Set(['chapter','points','risks','people','features','actions','cycle']);
 function places(a,f,height){
  const type=a.component;
  const sheet=studyPositions(type,f,height);
  if(sheet)return sheet;
  if(type==='tree'){
   const positions=treePositions(a.data.root.children,height);
   if(positions.length===f.length)return positions;
  }
  if(type==='matrix'&&a.root.querySelector('.bm-x')){
   // Reserve a real baseline below the boxes for the two horizontal headings.
   const h=height-50;
   return f.map((pt,i)=>({...pt,y:Math.floor(i/2)*h/2+8,h:h/2-22,cy:Math.floor(i/2)*h/2+h*.36}))
  }
  if(!custom.has(type)||f.length>6||a.data.hubLabel)return f;
  const n=f.length,per=Math.ceil(n/2),dy=height/per;
  const out=f.map((pt,j)=>{
   const right=j>=per,shiftY=(n%2&&right&&!(a.data.ask&&type==='actions'))?dy*.5:0;
   return {...pt,y:pt.y+shiftY,cy:pt.y+shiftY+pt.h*.5,cx:right?1024:672}
  });
  if(type==='cycle')return [...out.slice(0,per),...out.slice(per).reverse()];
  return out
 }
 function plan(a,step,cards,f,height,svg,hub){
  const key=a.component;
  if(studyDrawing(key,cards,f,height,svg)){hub.style.display='none';return true}
  if(key==='tree'&&f.length===cards.length&&f[0]?.level===0){
   hub.style.display='none';
   return drawTree(f,cards,svg)
  }
  if(key==='features'&&cards.length>6&&cards.length<=9){
    hub.style.display='none';
    // A feature being discussed is not a larger quantity. Keep every
    // hexagonal register mark at the same size even on the third row.
    return featureDrawing(cards,f,svg)
  }
  if(!custom.has(key)||f.length>6||a.data.hubLabel||!cards.length)return false;
  const el=(name,attrs={},txt)=>{
   let g=document.createElementNS('http://www.w3.org/2000/svg',name);
   for(const [k,v] of Object.entries(attrs))g.setAttribute(k,String(v));
   if(txt!=null)g.textContent=String(txt);return g
  };
  const line=(x,y,u,v,cl='wd-construction')=>el('line',{x1:x,y1:y,x2:u,y2:v,class:cl});
  const path=(d,cl='')=>el('path',{d,class:cl});
  const pic=el('g',{class:'wd-plan wd-plan-'+key}),n=cards.length,active=i=>cards[i].dataset.ipActive==='true';
  hub.style.display='none';
  const connector=(x,y,pt,h)=>{
    const dx=h?pt.x-19:pt.x+pt.w+19;
    pic.append(line(x,y,dx,y),line(dx,y-8,dx,y+8))
  };
  const column=(x,y,tag,label,hot,profile)=>{
    const g=el('g',{transform:'translate('+x+' '+y+')',class:'wd-unit '+(hot?'is-lit':'')});
    const text=(t,y,size=35)=>el('text',{x:0,y,'text-anchor':'middle','font-size':size},t);
    if(profile==='chapter'){
      g.append(path('M-60 -36 L-12 -55 L6 -46 L64 -70 V29 L-4 58 L-60 38 Z','wd-plate'),path('M-52 -40 L-1 -20 L65 -49 M-1 -20 V-9 M-1 32 V57'),text(label,21));
    }else if(profile==='people'){
      g.append(path('M-70 -56 L52 -56 L70 -37 V56 H-70 Z','wd-plate'),line(-70,-29,69,-29),path('M-22 -57 v-10 h44 v10 M-16 -42 h32'),text(label,29,39));
    }else if(profile==='risks'){
      const x0=-59,y0=52,w=32;
      const rank={high:3,mid:2,low:1}[label];
      for(let j=0;j<3;j++)g.append(el('rect',{x:x0+43*j,y:y0-(j+1)*29,width:w,height:(j+1)*29,class:j<rank?'wd-plate':'wd-guide'}));
      g.append(line(-76,y0+11,76,y0+11));
    }else if(profile==='features'){
      g.append(path('M-55 -31 L0 -63 L55 -31 V31 L0 63 L-55 31 Z','wd-plate'),text(label,14,38));
    }else if(profile==='actions'){
      g.append(path('M-70 -49 H70 V54 H-70 Z','wd-plate'),path('M-70 -20 H70 M-42 -60 V-38 M42 -60 V-38'),text(label,33,label.length>6?19:24));
    }else if(profile==='points'){
      g.append(path('M-49 -50 H36 L53 -31 V50 H-49 Z','wd-plate'),path('M34 -50 V-29 H53 M-26 32 H26'),text(label,12));
    }else{
      g.append(el('circle',{cx:0,cy:0,r:48,class:'wd-plate'}),text(label,12));
    }
    pic.append(g)
  };
  if(key==='cycle'){
    const fin=step>=n;
    for(let j=0;j<n;j++){
      const a=f[j],b=f[(j+1)%n],dx=b.cx-a.cx,dy=b.cy-a.cy,angle=Math.atan2(dy,dx),len=Math.hypot(dx,dy)-65;
      const g=el('g',{transform:'translate('+a.cx+' '+a.cy+') rotate('+(angle*180/Math.PI)+')',class:'wd-ring '+(fin||j<step?'drawn':'')});
      g.append(path('M63 0 H'+len+' M'+(len-16)+' -12 L'+len+' 0 l-16 12'));pic.append(g)
    }
    if(a.data.center){
      pic.append(el('text',{x:848,y:height/2+11,'text-anchor':'middle','font-size':34},a.data.center))
    }
  }else if(key==='risks'||key==='actions'){
    pic.append(line(848,8,848,height-24))
  }else if(key==='chapter'||key==='points'){
    // Only connect numbered entries, not people, risks or product features.
    for(let i=1;i<n;i++){
      const p=f[i-1],t=f[i]; if(p.cx===t.cx)pic.append(line(p.cx,p.cy+68,t.cx,t.cy-76))
    }
  }
  f.forEach((pt,i)=>{
    const hot=active(i),e=cards[i],left=pt.cx<848;
    const marker=String(i+1).padStart(2,'0');
    let val=marker;
    if(key==='people')val=Array.from(a.data.items[i]?.name||'')[0]||marker;
    if(key==='chapter')val=e.querySelector('.num')?.textContent?.trim()||marker;
    if(key==='actions')val=a.data.items[i]?.due?.trim()||marker;
    if(key==='risks')val=a.data.items[e.querySelector('[data-edit$=".risk"]')?.dataset.edit.split('.')[1]]?.impact;
    if(key==='features')val=Array.from(a.data.items[i]?.icon||'').length===1?a.data.items[i].icon:marker;
    if((key==='actions'&&val.length>9)||(key==='chapter'&&val.length>4))val=marker;
    connector(pt.cx+(left?-86:86),pt.cy,pt,!left);column(pt.cx,pt.cy,i,val,hot,key)
  });
  svg.replaceChildren(pic);return true
 }
 // Place labels against the actual node centres, keeping thin branches
 // readable. Leaders are attached to the original node, not to its parent.
 function placeFlows(root){
  const graph=root.querySelector('.bsk'),svg=graph.querySelector('svg');
  const height=graph.clientHeight,w=graph.clientWidth;
  if(!w||!height)return;
  const overlay=document.createElementNS(svg.namespaceURI,'g');overlay.setAttribute('class','wd-leaders');
  const centres=new Map([...svg.querySelectorAll('.nd')].map(e=>[e.dataset.n,{x:+e.getAttribute('x')+9,y:(+e.getAttribute('y')+.5*+e.getAttribute('height'))}]));
  for(let col of [0,1,2]){
   const tags=[...graph.querySelectorAll('.lb')].filter(e=>+e.dataset.c===col&&e.dataset.future==='false');
   if(!tags.length)continue;
   const boxes=tags.map(e=>{
    const pin=centres.get(e.dataset.n);
    return {e,pin,target:pin.y*height/470,size:e.offsetHeight}
   }).sort((a,b)=>a.target-b.target);
   const spacing=Math.min(14,Math.max(3,(height-boxes.reduce((a,b)=>a+b.size,0))/boxes.length));
   let base=0;
   for(const r of boxes){r.top=Math.max(base,r.target-r.size/2);base=r.top+r.size+spacing}
   let bottom=height;
   for(const r of boxes.slice().reverse()){
    r.top=Math.min(r.top,bottom-r.size);bottom=r.top-spacing;
   }
   for(const {e,pin,target,size,top} of boxes){
    const y=top+size/2;e.style.top=y+'px';
    const moved=Math.abs(y-target)>10;
    e.dataset.shifted=String(moved);
    if(moved){
      const line=document.createElementNS(svg.namespaceURI,'path');
      const sign=e.classList.contains('r')?-1:1;
      const anchor=pin.x+sign*10;
      line.setAttribute('d','M'+anchor+' '+pin.y+' l'+sign*12+' 0 L'+(anchor+sign*36)+' '+y*470/height+' h'+sign*19);
      line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','1.7');overlay.append(line);
    }
   }
  }
  svg.querySelector('.wd-leaders')?.remove();svg.append(overlay);
 }
 function routed(k,step){
   if(k.data.component!=='funnel')return;
   const ctx=k.ctx,tracks=ctx.falls,box=k.box;
   if(!tracks)return;
   const ns='http://www.w3.org/2000/svg';let svg=box.querySelector('.wd-drains');
   if(!svg){svg=document.createElementNS(ns,'svg');svg.setAttribute('class','wd-drains');svg.setAttribute('viewBox','0 0 1920 1080');svg.setAttribute('aria-hidden','true');box.prepend(svg)}
   svg.style.display=step&&['pinboard','isoplan'].includes(ctx.P.compose)?'block':'none';
   if(!step)return;
   for(let i=1;i<tracks.length;i++){
    const t=tracks[i];if(!t)continue;
    const [[x,y],[x2,y2],weight]=t;
    let path=svg.children[i-1];
    if(!path){path=document.createElementNS(ns,'path');svg.append(path)}
    const d='M'+Math.round(x)+' '+Math.round(y)+' Q'+Math.round(x+5)+' '+Math.round(y*.18+y2*.82)+' '+Math.round(x2)+' '+Math.round(y2);
    if(path.getAttribute('d')!==d)path.setAttribute('d',d);
    path.style.opacity=String(Math.max(0,Math.min(1,weight)));
   }
 }

 // Preserve every character, including spaces and hard breaks. Wrapping
 // a closing quote or a percentage unit on its own loses the reading.
 const segment=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-CN',{granularity:'word'}):null;
 function phrases(line){
   const tokens=segment?Array.from(segment.segment(line),m=>m.segment):line.match(/[0-9.,%]+|\n| |./gu)||[];
   const out=[];let opening=false;
   const unit=/^(?:[%％]|万元?|元|家|人次|张|件|单|单据|人|公里|分钟|小时|门店|分|单元|月|日|周|台|天|倍|次|万|亿|条|个|点|杯|季|年)$/;
   // ICU sometimes separates a short trade term into two characters.
   // Join only at real word boundaries: 切换 / 模式 is not 切 / 换模 / 式.
   const terms=/^(?:换模|核名|联排|排定|签收联|借机|还机|试印|套准|点检|签收|入库|出库|上架|复测|试产|工单|停机|补录|误报|退单|到店|直送|每单|每笔|每次|同一天|指的是|算不算|能不能|有没有|要不要|请核对|为什么)$/u;
   for(let index=0;index<tokens.length;index++){
    let x=tokens[index];
    if(terms.test(x+(tokens[index+1]||'')+(tokens[index+2]||''))&&index+2<tokens.length)x+=tokens[++index]+tokens[++index];
    else if(index+1<tokens.length&&terms.test(x+tokens[index+1]))x+=tokens[++index];
    if(/^[\r\n]+$/.test(x)){out.push(...Array.from(x.replace(/\r\n?/g,'\n')));opening=false;continue}
    if(x.trim()===''){out.push(...Array.from(x));continue}
    const end=/^[，。；！？：、）》”’」】』…,.!?%)％]/.test(x)||/^(?:了吗|吗|呢|了)$/.test(x);
    let i=out.length-1;
    while(i>=0&&out[i]===' ')i--;
    if(i>=0&&out[i]!=='\n'&&(end||opening||unit.test(x)&&/\d$/.test(out[i]))){
     out[i]=out.slice(i).join('')+x;out.length=i+1
    }else if([...x].length>7&&!/^[\d.,%]+$/.test(x)){out.push(...x.match(/.{1,5}/gu))}
    else out.push(x);
    opening=/[（《“‘「【『(]$/.test(x)
   }
   return out
 }

 return {present,detail,issue,plan,places,routed,phrases};
})();

// A missing illustration must never resemble a photograph or a scanned
// source. This canvas is only the material of the existing 3D sheet.
function winterPendingImage(THREE,label,aspect,light){
 const canvas=document.createElement('canvas'),W=1600,H=Math.round(W/aspect);
 canvas.width=W;canvas.height=H;
 const g=canvas.getContext('2d'),ink=light?'#192e37':'#f0f2ed',line=light?'#b6c0ba':'#46545a',tag=light?'#a73c1b':'#ffb286';
 g.fillStyle=light?'#f9f7ee':'#1e292e';g.fillRect(0,0,W,H);
 const left=100;
 g.fillStyle=tag;g.fillRect(left,90,85,11);
 g.strokeStyle=line;g.lineWidth=3;
 g.beginPath();g.moveTo(left,H-104);g.lineTo(W-left,H-104);g.stroke();
 g.fillStyle=ink;g.font='600 54px "PingFang SC","Microsoft YaHei",sans-serif';
 g.fillText('待补原件',left,194);
 const title=String(label||'原件'),px=Math.max(55,Math.min(102,Math.floor(1390/Math.max(1,Array.from(title).length))));
 g.font='700 '+px+'px "PingFang SC","Microsoft YaHei",sans-serif';
 g.fillText(title,left,H*.55+px*.36,W-2*left);
 g.fillStyle=tag;
 g.strokeStyle=tag;g.lineWidth=6;g.strokeRect(W-232,93,126,94);
 g.fillStyle=tag;g.fillRect(W-256,125,10,86);g.fillRect(W-256,211,116,10);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;return tex
}

// All material paths share the same aperture, including the projected
// engineering plate and the return from a preset switch in an older deck.
function winterImageWindow(uv,aspect,frame,contain){
 if(!Number.isFinite(aspect)||aspect<=0||!Number.isFinite(frame)||frame<=0)return;
 if(contain?aspect<frame:aspect>frame)uv.set(frame/aspect,1,(1-frame/aspect)/2,0);
 else uv.set(1,aspect/frame,0,(1-aspect/frame)/2)
}
