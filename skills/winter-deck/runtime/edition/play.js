// The presentation has one direction. Only the proof book can choose it.
const $=s=>document.querySelector(s),by=id=>document.getElementById(id),read=id=>JSON.parse(by(id).textContent);
let {brief,plan}=opening;
const artKit=read('edition-kit'),style=brief.direction;
const attachments=(()=>{try{return read('edition-attachments')||{}}catch{return {}}})();
const damaged=new Set(),unavailable=new Set();
for(const p of plan.pages){
 if(p.type!=='exhibit')continue;
 const input=attachments[p.id];
 if(typeof input!=='string'||!input||(artKit.insetMarks&&artKit.insetMarks[p.id]!==opening.stamp(input)))damaged.add(p.id)
}
function diagramIssue(){
 const errors=plan.pages.filter(p=>damaged.has(p.id)||unavailable.has(p.id));
 if(!errors.length)return '';
 const which=errors.length===1?'“'+lineTitle(errors[0])+'”的图':errors.length+' 页图表';
 return which+'无法放映。请先下载简报 JSON，用随包程序重新生成放映稿。'
}
function requireDiagrams(){
 const message=diagramIssue();
 if(message)throw Error(message)
}
const sheet=by('sheet'),stage=by('stage'),tray=by('transport'),proof=document.documentElement.hasAttribute('data-proof');
if(brief.venue)document.documentElement.dataset.venue=brief.venue;
if(brief.entry)document.documentElement.dataset.program='portfolio';
if(by('winter-space-js'))artKit.space={js:by('winter-space-js').textContent,css:by('winter-space-css').textContent};
let coverSpace=null;
const reduce=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc=x=>String(x??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>String(n).padStart(2,'0'),cap=v=>Math.max(0,Math.min(v,plan.beats.length-1));
const tick=(i,step)=>plan.beats.findIndex(b=>b.page===i&&b.step===step);
const lineTitle=p=>p.title||p.data?.title||p.kicker||'';
const textPage=(p,s)=>p.type==='cover-space'?p.collection.steps[s]:p.type==='change'?['原来','现在'][s]:p.type==='study'?plan.models.get(p.id).stops[s].label:p.type==='receipt'?['只看一段','恢复全程'][s]:p.type==='decide'?p.items[s].head:p.type==='exhibit'?insetNames(p)[s]:'';
const info=()=>{const b=plan.beats[position];return {beat:b,page:plan.pages[b.page],s:b.step}};
let position=-1,frame=0,visual=null,pointer=null,gesture=null,angle=[0,0];
function readHash(){
  const m=location.hash.match(/^#(\d+)(?:\.(\d+))?$/);
  return m?Math.max(0,tick(+m[1]-1,+(m[2]||1)-1)):brief.entry?plan.beats.findIndex(b=>b.id===brief.entry):0;
}
// Only representative pages are compiled for a proof. Keep the original
// folio (and the true size of the book) separate from the trial's cursor.
const pageOrder=proof&&typeof originalBookPages==='object'?originalBookPages:null;
const printedPage=i=>pageOrder?.order[i]??i+1,printedTotal=pageOrder?.total??plan.pages.length;
function ribbon(page,tag){
 return '<header class="folio"><span class="sigil" aria-hidden="true"><i></i><i></i><i></i></span><b>'+esc(brief.folio)+'</b><i class="thin"></i><small>'+esc(tag)+'</small><span class="ordinal">'+num(printedPage(page))+' <em>/</em> '+num(printedTotal)+'</span></header>';
}
function polar(){
 return '<svg class="dial" viewBox="-280 -280 560 560" fill="none" aria-hidden="true"><g stroke="currentColor"><circle r="244"/><circle r="212" stroke-dasharray="2 8"/><circle r="156" opacity=".4"/><path d="M-273 0H273M0 -273V273" opacity=".42"/>'+Array.from({length:120},(_,i)=>'<path d="M0 -244v'+(i%10?5:16)+'" transform="rotate('+i*3+')"/>').join('')+'</g></svg>';
}
const plate=(kind,name,hero=false)=>'<svg class="plate" data-kind="'+kind+'" role="img" aria-label="'+esc(name)+'" viewBox="0 0 960 560" preserveAspectRatio="xMidYMid meet"'+(hero?' aria-hidden="true"':'')+'></svg>';
function cover(){
  const scene=plan.pagesById.get(plan.hero),name=plan.models.get(plan.hero)?.name;
  const title=brief.title.split('\n').map(t=>'<span>'+esc(t)+'</span>').join('');
  const sample=brief.venue&&plan.pages.find(p=>p.type==='change'&&[...p.before].length<=46&&p.before.split('\n').length<=3);
  const featured=plan.pagesById.get(brief.entry)||(!scene&&plan.pages.find(x=>x.type==='cover-space'));
  const photoPile=featured?'<div class="cs-fronts">'+featured.collection.series.slice(0,3).reverse().map(v=>'<img alt="'+esc(v.name)+'" src="'+featured.data.items[v.index].cover+'">').join('')+'</div>':'';
  const motif=photoPile||(scene?plate(scene.data.kind,name,true):frontMatter(sample));
  return ribbon(0,brief.edition||'')+'<div class="coverBody"><div class="coverText"><h1>'+title+'</h1><p>'+esc(brief.subtitle)+'</p></div><div class="coverArt">'+(style==='scope'&&scene&&!photoPile?polar():'')+motif+'</div></div><div class="coverFeet"><span>'+esc(scene?.kicker||plan.models.get(plan.hero)?.topic||name||'')+'</span><i></i><small>'+num(printedTotal-1)+' 页正文</small></div>';
}
function studyPage(p,s,b){
  const model=plan.models.get(p.id),st=model.stops[s];
  const guide='<nav class="lenses" aria-label="本页镜头">'+model.stops.map((q,i)=>'<button data-step="'+i+'" '+(i===s?'aria-current="step"':'')+'><b>'+num(i+1)+'</b>'+esc(q.label)+'</button>').join('')+'</nav>';
  const desc=st.copy;
  return ribbon(b.page,p.kicker||model.topic||model.name)+'<div class="studyBody"><h1>'+esc(lineTitle(p))+'</h1>'+
    (model.orientation&&!p.verbatim&&!p.screen&&!p.body?'<div class="duringTurn" hidden>'+esc(model.orientation)+'</div>':'')+
    '<section class="argument" aria-live="polite">'+(st.hideMetric?'':'<div class="largeRead"><b>'+esc(st.metric.value)+'</b><span>'+esc(st.metric.label)+'</span></div>')+(st.title?'<h2>'+esc(st.title)+'</h2>':'')+(desc?'<p>'+esc(desc)+'</p>':'')+''+(model.solutionFor&&s===2?'<button class="trace" id="whatIf">换个时长试排 ↗</button>':'')+'</section>'+
    '<figure><div class="plateWrap">'+plate(p.data.kind,[lineTitle(p),st.title,desc].filter(Boolean).join('。'))+'</div><button id="align" hidden>自由观察 · 回到读数视角</button></figure>'+guide+'</div>';
}
function contribution(p,s,b){
 const d=p.data,tot=p.totals;
 const heading=s?p.result:p.title,fmt=n=>n.toLocaleString('en-US');
 const dense=p.strips.some(g=>fmt(g.sum).length+[...d.unit].length*.8>9||[...g.label].length>16);
 const alternate=s?p.title:p.result,weight=alternate.replace(/\s/g,'').length;
 const ghost='<h1 aria-hidden="true" class="alternate '+(weight>38?'longer':weight>22?'long':'')+'">'+esc(alternate)+'</h1>';
 const line=(g,i)=>{
   const zero=g.values.filter(v=>v===0).length;
   const narrow=g.sum>0&&g.sum<Math.max(...p.strips.map(r=>r.sum))*.009;
   const status=s&&(g.sum===0?'各笔均为 0':narrow?'数值较小，同一比例下仅是一条细线':zero?zero+' 笔为 0':'');
   return '<div class="group" data-row="'+i+'"><div class="groupHead"><strong>'+esc(g.label)+'</strong>'+
    '<small '+(s?'':'aria-hidden="true"')+'>'+g.values.length+' '+esc(d.counter)+'</small></div>'+
    '<div class="scaleRow" role="img" aria-label="'+esc(g.label+'：'+(s?g.values.map(fmt).join(' + ')+' = '+fmt(g.sum)+' '+d.unit:g.values.length+' '+d.counter))+'">'+
    '<svg class="strip" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true"></svg><div class="inkValues" aria-hidden="true"></div>'+
    (status?'<small class="zeroRow'+(g.sum===0||narrow?' atZero':'')+'">'+esc(status)+'</small>':'')+'</div>'+
    '<div class="quantity"><b>'+esc(s?fmt(g.sum):g.values.length)+'</b><small>'+esc(s?d.unit:d.counter)+'</small></div></div>';
 };
 const [a,c]=p.strips,same=a.sum===c.sum;
 const measure='每格 1 '+d.counter;
 const both=Math.max(a.sum,c.sum),close=both>0&&Math.abs(a.sum-c.sum)/both<.002&&!same;
 const label=[...a.label].length<=11&&!dense?a.label:'第一组';
 const result=same?'两组相同':label+(a.sum>c.sum?'多':'少')+' '+tot.delta+' '+d.unit;
 const conclusion=close?'两条近等长，'+result:result;
 return ribbon(b.page,p.kicker||d.measure)+'<section class="splitBody" data-face="'+s+'"><div class="splitTitle"><h1>'+esc(heading)+'</h1>'+ghost+'<p>'+esc(d.scope)+'</p></div>'+
   '<div class="groups'+(dense?' dense':'')+'">'+p.strips.map(line).join('')+'</div>'+
   '<div class="splitFoot"><span>'+esc(s?d.measure+'合计':'合计')+' <b>'+esc(s?tot.total:tot.count)+'</b> '+esc(s?d.unit:d.counter)+'</span>'+
   '<span>'+(s?esc(conclusion):esc(measure))+'</span>'+
   '<button class="trace" data-ledger>明细 ↗</button></div></section>';
}
function fitQuantities(){
 const els=[...stage.querySelectorAll('.quantity')];
 if(!els.length)return;
 // One type scale for both rows; preserve every digit and the unit.
 for(const el of els)el.style.removeProperty('font-size');
 const fs=parseFloat(getComputedStyle(els[0]).fontSize);
 const ratio=Math.min(1,...els.map(e=>(e.clientWidth||1)/(e.scrollWidth||1)));
 if(ratio<1)for(const el of els)el.style.fontSize=(fs*ratio*.97).toFixed(2)+'px';
}
// Keep the entire statement visible, including author-supplied hard breaks.
// A short monitor can overflow even when the text passed the character cap.
function fitAnnualStatement(){
 if(!brief.venue||!stage.querySelector('.statementBody.plain .claim p'))return;
 stage.querySelector('#fitWarning')?.remove();
 stage.classList.remove('compactClaim','oversizeClaim');
 const fits=()=>stage.scrollHeight<=stage.clientHeight+1&&stage.scrollWidth<=stage.clientWidth+1;
 if(fits())return;
 stage.classList.add('compactClaim');
 if(fits())return;
 // Never conceal the qualification, truncate the text or turn it into a slide
 // of its own. Preserve the scrollable original below the diagnostic.
 const warning=document.createElement('p');
 warning.id='fitWarning';warning.setAttribute('role','alert');
 warning.textContent='本页在当前屏幕放不下。请减少空行或将补充说明另起一段，让结论和适用范围同屏。';
 stage.classList.add('oversizeClaim');stage.prepend(warning);stage.scrollTop=0;
}
function showStrips(t){
 const rows=projectStrips(visual.groups,t);visual.t=t;
 const pts=a=>a.map(pt=>pt.map(n=>Number(n.toFixed(4))).join(',')).join(' ');
 const mid=Math.sin(t*Math.PI);
 visual.svg.forEach((svg,i)=>{
   const group=visual.groups[i],dense=group.values.length>18;
   const unique='ribbon-'+i;
   // Inks are attached to each object, not an absolute overlay above
   // the chart. The end-to-end length stays defined by projectStrips.
   const defs='<defs>'+['paper','crease','lip'].map((name,k)=>{
     const mode=style==='block'?0:style==='scope'?1:2;
     const a=k===0?[.05,.02,.16]:k===1?[.16,.02,.04]:[.38,.17,.10];
     const gain=mode===0 ? .54 : mode===1 ? .85 : 1;
     return '<linearGradient id="'+unique+'-'+name+'" x1="0" y1="0" x2="'+(k===1?1:.04)+'" y2="'+(k===1 ? .24 : 1)+'"><stop stop-color="#fff" stop-opacity="'+a[0]*gain+'"/><stop offset=".36" stop-color="#fff" stop-opacity="'+a[1]*gain+'"/><stop offset="1" stop-color="'+(k===2?'#fff':'#041116')+'" stop-opacity="'+a[2]*gain+'"/></linearGradient>';
   }).join('')+'</defs>';
   const segment=(points,kind,paint)=>{
     const path=pts(points);
     const width=points[1][0]-points[0][0];
     return '<polygon points="'+path+'" class="'+kind+'"' + (width<2?' style="stroke:none"':'')+'/><polygon class="surface" points="'+path+'" style="fill:url(#'+unique+'-'+paint+')"  />';
   };
   svg.innerHTML=defs+rows[i].map((q,j)=>{
     const depth=group.values[j],positive=depth>0;
     const top=(mid>.0001&&positive)?segment(q.lid,'lid','lip'):'';
     const ink=t<1?segment(q.face,'front','paper'):'';
     const value=t>0&&positive?segment(q.side,'side','crease'):'';
     const lip=mid>.02&&!dense?'<polyline points="'+pts([q.face[0],q.face[1],q.side[1]])+'" fill="none" stroke="#fff" stroke-width="1.8" vector-effect="non-scaling-stroke" opacity="'+mid*.68+'"/>':'';
     return '<g data-item="'+j+'">'+top+ink+value+lip+'</g>';
   }).join('');
   const layer=svg.nextElementSibling;
   if(!layer)return;
   if(t!==0&&t!==1){if(layer.firstChild)layer.replaceChildren();return}
   if(!t||!group.sum||group.values.length>12){layer.replaceChildren();return}
   const w=svg.clientWidth,h=svg.clientHeight,small=w<400;
   const em=Math.min(small?16:29,h*.29,w*.039);
   let labels='',hidden=0;
   for(const [j,q] of rows[i].entries()){
     const n=group.values[j];
     if(!n)continue;
     const val=n.toLocaleString('en-US'),xa=q.side[0][0],xb=q.side[1][0];
     const maxFit=w*(xb-xa)/1000/(1+val.length*.645),size=Math.min(em,maxFit);
     if(size<(small?11.8:14)){hidden++;continue}
     labels+='<b style="left:'+((xa+xb)/20).toFixed(5)+'%;font-size:'+size.toFixed(2)+'px">'+val+'</b>';
   }
   // Never show a partial equation. All values for a group, or use the ledger.
   layer.innerHTML=hidden?'':labels;
 });
}
function turnStrips(p,s,from,immediate){
 visual={id:p.id,groups:p.strips,svg:[...stage.querySelectorAll('.strip')],dest:s,t:s};
 if(immediate||reduce()||!from?.groups||from.id!==p.id||from.t===s){showStrips(s);return}
 stage.classList.add('turning');
 const oldTitle=$('.splitTitle .alternate');oldTitle.classList.add('outgoing');
 const start=performance.now(),duration=1450*Math.max(.4,Math.abs(s-from.t));
 stage.style.setProperty('--turn',duration+'ms');
 const run=now=>{
   const r=Math.min(1,Math.max(0,(now-start)/duration)),k=r*r*(3-2*r);
   showStrips(r===1?s:from.t+(s-from.t)*k);
   if(r<1)frame=requestAnimationFrame(run);else {frame=0;oldTitle.classList.remove('outgoing');stage.classList.remove('turning')}
 };
 showStrips(from.t);frame=requestAnimationFrame(run);
}
function changePage(p,s,b){
 // Only mark a field the speaker actually quoted. Never fabricate a form,
 // approval seal, gain, or number; move the old line, not its bitmap.
 const quoted=line=>line.split(/(“[^”\n]{1,14}”|「[^」\n]{1,14}」)/gu).map((t,i)=>i%2?'<mark>'+esc(t)+'</mark>':esc(t)).join('');
 const card=(tag,line,when)=>'<section class="'+when+'"><span>'+tag+'</span><p>'+(when==='current'?quoted(line):esc(line))+'</p></section>';
 const crowded=Math.max([...p.before].length,[...p.after].length)>47||[...p.title].length>24||[...p.evidence||''].length>55;
 return ribbon(b.page,p.kicker||'工作变化')+'<div class="workChange'+(crowded?' crowded':'')+'" data-reveal="'+s+'"><h1>'+esc(p.title)+'</h1>'+
   '<div class="workPair">'+card('原来',p.before,'former')+(s?card('现在',p.after,'current'):'')+'</div>'+
   (p.evidence&&s?'<aside><b>依据</b><span>'+esc(p.evidence)+'</span></aside>':'')+'</div>';
}
function fitChange(){
 const c=stage.querySelector('.workChange');if(!c)return;
 c.classList.remove('closeFit','tightFit','longFit');
 const fits=()=>{const box=c.getBoundingClientRect(),pair=c.querySelector('.workPair').getBoundingClientRect();
 const before=c.querySelector('h1').getBoundingClientRect(),end=c.querySelector('aside')?.getBoundingClientRect();
 return pair.top>=before.bottom-1&&pair.bottom<=(end?.top??box.bottom)+1&&stage.scrollHeight<=stage.clientHeight+1&&stage.scrollWidth<=stage.clientWidth+1};
 for(const choice of ['closeFit','tightFit','longFit']){if(fits())break;c.classList.add(choice)}
}
function statementPage(p,b){
  const origin=plan.pagesById.get(p.from),model=plan.models.get(p.from),gallery=origin?.collection;
  const quote=model?.stops[p.stop]?.metric;
  const body=p.body||'',verbatim=!!p.verbatim;
  const cited=quote||gallery;
  const density=body.length>112||p.title.length>30?' longForm':!body?' standAlone':body.length<54?' concise':'';
  const mark=quote?'<b>'+esc(quote.value)+'</b><span>'+esc(quote.label)+'</span>':gallery?
   '<div class="citePair">'+gallery.labels.map((label,i)=>'<div><span>'+esc(label)+'</span><b>'+esc(i?gallery.format.right:gallery.format.left)+' <small>'+esc(gallery.unit)+'</small></b></div>').join('')+'</div>':'';
  const originTag=cited?refText(p.from):'';
  const panel=cited?'<aside class="citation'+(gallery?' hasPair':'')+'"><small class="sourceName">'+esc(origin?.kicker||model?.topic||gallery?.measure||'')+'</small>'+mark+
   '<button class="trace" data-from="'+esc(p.from)+'" data-at="'+(gallery?4:p.stop)+'">'+originTag+' · '+(gallery?'回看作品':'回看读数')+' ↗</button></aside>':'';
  return ribbon(b.page,p.kicker||(cited?'看依据':''))+'<div class="statementBody '+(cited?'withReference':'plain')+density+'"><div class="claim"><h1>'+esc(p.title)+'</h1>'+(p.body?'<p>'+esc(p.body)+'</p>':'')+'</div>'+panel+'</div>';
}
function receiptPage(p,s,b){
  const d=plan.pagesById.get(p.from).data,r=d.records.find(q=>q.id===p.record),max=Math.max(d.limit,r.extra+r.first);
  const f=n=>String(+n.toFixed(2)),sum=+(r.first+r.extra).toFixed(2),n=s?sum:r.first;
  const w=x=>100*x/max;
  const title=d.limitType==='reference'?'参照':'时限',unit=esc(d.unit);
  const verdict=n>d.limit?(d.limitType==='reference'?'比参照多 ':'超时 ')+f(n-d.limit)+' '+d.unit:
    n===d.limit?'刚好达到'+title:(d.limitType==='reference'?'低于参照':'未超时');
  const band='<div class="band" aria-hidden="true"><i style="width:'+w(r.first)+'%"></i><i style="width:'+w(r.extra)+'%"></i><span class="'+(w(d.limit)<47?'start':'end')+'" style="left:'+w(d.limit)+'%"><em>'+title+' '+esc(d.limit)+' '+unit+'</em></span></div>';
  const message=s||p.verbatim?p.body:p.intro??('这里只算了'+d.segments[0]+'。还有'+d.segments[1]+'，两段加起来是多久？');
  return ribbon(b.page,p.kicker||'单笔核对')+'<div class="receiptBody'+(message.length>80?' longForm':'')+'" data-reveal="'+s+'"><div class="claim"><h1>'+esc(p.title)+'</h1><p>'+esc(message)+'</p></div>'+
   '<section class="stub"><header><strong>'+esc(r.id)+'</strong><button class="trace" data-from="'+esc(p.from)+'" data-focus-id="'+esc(p.record)+'" data-at="'+(s?2:0)+'">'+refText(p.from)+' · 查原表 ↗</button></header>'+
   '<div class="timing">'+d.segments.map((label,i)=>'<div><span>'+esc(label)+'</span><b>'+(!s&&i?'?':f(i?r.extra:r.first))+(i&&!s?'':'<small> '+unit+'</small>')+'</b></div>').join('<strong>＋</strong>')+'</div>'+band+
    '<div class="sum"><div><small>'+esc(s?'合计':'只计'+d.segments[0])+'</small><b>'+f(n)+' <small>'+unit+'</small></b></div><span>'+esc(s?verdict:'还没计入'+d.segments[1])+'</span></div></section></div>';
}
function decisions(p,s,b){
  const dense=p.items.length>3||p.items.reduce((n,it)=>n+it.body.length,0)>122;
  const row=(it,i)=>'<li class="'+(i<s?'past':i===s?'now':'later')+'"><button data-step="'+i+'" '+(i===s?'aria-current="step"':'')+'><em>'+num(i+1)+'</em><strong>'+esc(it.head)+'</strong></button>'+
    (!dense?'<p'+(i>s?' aria-hidden="true" inert':'')+'>'+esc(it.body)+'</p>':'')+'</li>';
  const extra=dense?'<section class="actionText"><p>'+esc(p.items[s].body)+'</p></section>':'';
  return ribbon(b.page,p.kicker||'下一步')+'<div class="decisions'+(dense?' focusList':'')+'" data-items="'+p.items.length+'"><h1>'+esc(p.title)+'</h1><ol>'+p.items.map(row).join('')+'</ol>'+extra+'</div>';
}
function insetInfo(p,s){
 const d=p.data;
 const facts=[],sources=[];
 const fact=(label,text)=>{
   if(typeof text==='string'&&text.trim()&&!facts.some(f=>f.text===text))facts.push({label,text})
 };
 fact('范围',d.context||d.subtitle||d.topic);
 if(d.subtitle&&!facts.some(r=>r.text.includes(d.subtitle)))fact('题注',d.subtitle);
 if(p.engine==='interval-arcs'){
   const missing=!d.entity&&d.title?.includes('门店')?'没有门店编号，不能核实去重后的门店数。':'同名也不合并。';
   fact('计数单位',d.entity?'按'+d.entity.noun+'编号去重，蓝带仍按'+d.unit+'展示。':'按原表的 '+d.rows.length+' '+d.unit+d.noun+'逐条统计。'+missing)
 }
 fact('统计口径',d.method);fact('核对问题',d.question);
 const add=(val,name='')=>{
   if(typeof val==='string')val={label:val};
   if(!val?.label)return;
   const record={label:val.label,record:val.record,url:val.url,name};
   const same=sources.find(t=>t.label===record.label&&t.url===record.url&&t.record===record.record);
   if(!same)sources.push(record);
   else if(name&&same.name!==name)same.name=[same.name,name].filter(Boolean).join('、')
 };
 if(d.sourceName)add({label:d.sourceName,url:d.sourceUrl});
 if(d.source)add(d.source);
 if(Array.isArray(d.sources))d.sources.forEach(v=>add(v));
 if(p.engine==='objects')d.cards.forEach(c=>add(c.source,c.title));
 // The source addresses below can only come from the original data. An
 // opaque frame may ask to show the list, never supply a destination.
 const sourceLines=sources.map(t=>{
   const label=esc(t.label);
   let url='';
   try{const ref=new URL(t.url);if(/^https?:$/.test(ref.protocol)&&!ref.username&&!ref.password)url=ref.href}catch{}
   const external=url&&window.self===window.top?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">'+label+' ↗</a>':label;
   const address=t.record||(!url||window.self!==window.top?t.url:'');
   return '<li>'+(t.name?'<b>'+esc(t.name)+'</b>':'')+external+(address?'<small>'+esc(address)+'</small>':'')+'</li>'
 }).join('');
 const child=$('#inset'),recordable=child?.dataset.ledger==='true'&&child.dataset.ready;
 const label=p.engine==='objects'?'看当前原件出处':'看图中明细';
 const note=p.engine==='objects'?'本场抽换的卡片不会改动原件。':'图上的临时操作不改原始记录。';
 return '<section class="exBasis"><div class="exReading"><b>'+esc(insetNames(p)[s])+'</b>'+
   (recordable?'<button type="button" data-inset-source>'+label+' ↗</button>':'')+'</div>'+
   facts.map(f=>'<div class="exRow"><h3>'+f.label+'</h3><p>'+esc(f.text)+'</p></div>').join('')+
   (sourceLines?'<div class="exRow"><h3>来源</h3><ul class="exLinks">'+sourceLines+'</ul></div>':'')+
   '<small>'+note+'</small></section>'
}
function presentInsetError(frame,reason){
 if(!frame?.isConnected||frame!==$('#inset'))return;
 const {page}=info();
 clearTimeout(insetDeadline);frame.dataset.moving='false';
 unavailable.add(page.id);stage.dataset.insetError='true';
 const block=document.createElement('div');block.className='exIssue';block.setAttribute('role','alert');
 block.innerHTML='<h2>'+esc(lineTitle(page))+'</h2><p>'+esc(reason)+'</p><div><button type="button" id="retryInset">重试本页</button><button type="button" id="readInset">看原始记录</button></div>';
 frame.replaceWith(block);$('.exFirst')?.remove();
 by('retryInset').onclick=()=>go(position,true,false,true);
 by('readInset').onclick=()=>openSheet('data');nav()
}
function stageLink(){
 const byStep=insetNames(info().page);
 return byStep.length?'本页 '+(info().s+1)+' / '+byStep.length+' · '+byStep[info().s]:''
}
let insetDeadline=0;

// An inset is rendered only by a reviewed local compiler, not by user-supplied HTML.
// Its own controls work; boundary keys continue into the next page.
function bridge(){
 requestAnimationFrame(()=>requestAnimationFrame(()=>{document.documentElement.dataset.insetReady='1'}));
 const nativeLedger=()=>document.querySelector('#credit-open:not([hidden]),button#data,button#source');
 const scene=window.WinterScene;if(!scene){parent.postMessage({wd:'fault'},'*');return}
 let prev=-1,sequence=0,watch=0,tracking=false,seenCard='';
 const busy=()=>{
   const s=window.__deck?.state?.(),dynamic=scene.state;
   return s?.moving||s?.animating||dynamic?.moving||document.querySelector('[data-moving="true"]')||
     document.getAnimations?.().some(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime));
 };
 const signal=()=>{
   if(window.WinterObjects&&sequence){
     const id=window.WinterObjects.state().cardId;
     if(id&&id!==seenCard){seenCard=id;parent.postMessage({wd:'record',id,sequence},'*')}
   }
   // A different record can move the same camera without changing the
   // chapter index. Report its motion too, not a false already-settled stop.
   if(prev===scene.index&&(tracking||!busy()))return;
   tracking=true;
   prev=scene.index;
   const index=prev,token=++watch,seq=sequence;
   parent.postMessage({wd:'tick',index,count:scene.count,sequence:seq},'*');
   // Selection is synchronous; the native camera may still be in flight.
   // Require two painted frames without a camera or a finite CSS transition.
   let stable=0;
   function inspect(){
     if(token!==watch||index!==scene.index||seq!==sequence)return;
     stable=busy()?0:stable+1;
     if(stable<2)requestAnimationFrame(inspect);
     else{tracking=false;parent.postMessage({wd:'settled',index,sequence:seq},'*')}
   }
   requestAnimationFrame(inspect);
 };
 addEventListener('message',e=>{
   if(e.source!==parent)return;
   if(e.data?.wd==='view'){
     document.documentElement.toggleAttribute('data-edition-clean',!!e.data.clean);return
   }
   if(e.data?.wd==='ledger'&&e.data.sequence===sequence){
     if(!document.querySelector('dialog[open]'))nativeLedger()?.click();
     return
   }
   if(e.data?.wd!=='go')return;
   const n=e.data.index;if(Number.isInteger(n)&&n>=0&&n<scene.count){
     const first=!sequence;sequence=e.data.sequence;prev=-1;
     document.documentElement.toggleAttribute('data-edition-clean',!!e.data.clean);
     if(first&&window.WinterObjects&&Number.isInteger(e.data.card))window.WinterObjects.select(e.data.card,{reset:true});
     if(n!==scene.index||e.data.instant)scene.go(n,{immediate:!!e.data.instant});signal();
     if(first)requestAnimationFrame(()=>parent.postMessage({wd:'visible',index:scene.index,sequence},'*'))
   }});
 addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')||e.target.closest?.('input,select,textarea,[contenteditable]'))return;
   if(['Enter',' '].includes(e.key)&&e.target.closest?.('button,a,[role=button]'))return;
   if(e.key.toLowerCase()==='h'){
     e.preventDefault();e.stopImmediatePropagation();parent.postMessage({wd:'key',key:'h'},'*');return
   }
   if(['ArrowLeft','ArrowRight','PageDown','PageUp',' ','Home','End'].includes(e.key)){
     e.preventDefault();e.stopImmediatePropagation();parent.postMessage({wd:'key',key:e.key},'*');
   }
 },true);
 // These native dialogs previously depended on method=dialog submission.
 // Work inside allow-scripts only; the inset never needs form permissions.
 document.addEventListener('click',e=>{
   if(e.target.closest?.('a[href^="https:"],a[href^="http:"]')){
     e.preventDefault();e.target.closest('dialog')?.close();parent.postMessage({wd:'sources',sequence},'*');return
   }
   const close=e.target.closest?.('dialog form[method="dialog"] button');
   if(!close)return;
   e.preventDefault();close.closest('dialog')?.close();
 },true);
 parent.postMessage({wd:'ready',count:scene.count,ledger:!!nativeLedger()},'*');
 document.addEventListener('click',()=>requestAnimationFrame(signal),true);
 document.addEventListener('change',()=>requestAnimationFrame(signal),true);
 document.addEventListener('input',()=>requestAnimationFrame(signal),true);
 const observer=new MutationObserver(signal);observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['aria-current','data-step','data-stop','data-selected']});
}
// Selection survives a page turn for this performance only. Bind by stable
// identity rather than array position; never change the authored default.
const cardAtPage=new Map();
let insetSequence=0;
function toggleClean(){
 const clean=document.documentElement.toggleAttribute('data-clean');
 $('#inset')?.contentWindow?.postMessage({wd:'view',clean},'*');refitText()
}
function send(s,instant=false){
 const el=$('#inset');if(!el)return;
 el.dataset.moving='true';
 const {page}=info();
 const card=page.engine==='objects'?page.data.cards.findIndex(c=>c.id===cardAtPage.get(page.id)):-1;
 el.contentWindow?.postMessage({wd:'go',index:s,clean:document.documentElement.hasAttribute('data-clean'),card:card<0?undefined:card,sequence:++insetSequence,instant:instant||proof||reduce()},'*');
}
function insert(p,immediate){
 const el=$('#inset');
 const note=document.createElement('div');
 note.className='exFirst';
 note.textContent=lineTitle(p);note.setAttribute('aria-hidden','true');
 stage.append(note);
 let input;
 if(damaged.has(p.id)&&attachments[p.id]){
   presentInsetError(el,'这页的图不完整，或与简报不符。可以先看原始记录。');return
 }
 try{input=plan.bindInset(attachments[p.id],p)}catch{
   presentInsetError(el,'这页的记录不完整。请核对简报，再重新生成。');return
 }
 if(!input){presentInsetError(el,'找不到这一页的图。原始记录仍可查看。');return}
 el.dataset.instant=String(immediate);el.dataset.moving='true';
 const inject='<script>('+bridge.toString()+')();<'+'/script>';
 // Keep controls with a specific meaning inside the native scene. Arrows
 // always address the complete deck. Never recolour a user-chosen material.
 const native='<style>html[data-edition] footer>:is(.ctrl,.ctl,.transport,.arrows,.controls),html[data-edition] #full{display:none!important}html[data-edition] footer{padding-bottom:0}html[data-edition] #controls{padding-bottom:.35em}html[data-edition-clean] :is(main>footer,#controls){display:none!important}html[data-edition-clean] :is(button#data,button#source){visibility:hidden}</style>';
 const ink=p.engine==='interval-arcs'&&artKit.insets?'<style>'+artKit.insets+'</style>':'';
 const html=input.replace(/<html(\s|>)/i,(_,end)=>'<html data-edition="'+style+'"'+end).replace(/<\/head>/i,()=>ink+native+'</head>');
 clearTimeout(insetDeadline);
 insetDeadline=setTimeout(()=>presentInsetError(el,'暂时没能打开这一页。可以重试，或先看原始记录。'),9500);
 el.srcdoc=html.replace(/<\/body\s*>/i,()=>inject+'</body>');
}
function firstView(el){
 if(el.dataset.live==='true')return;
 clearTimeout(insetDeadline);
 unavailable.delete(info().page.id);
 el.dataset.live='true';stage.querySelector('.exFirst')?.remove()
}
addEventListener('message',e=>{
 const el=$('#inset');if(!el||e.source!==el.contentWindow)return;
 const {s,page,beat}=info(),data=e.data;
 if(data?.wd==='ready'&&data.count===page.count){
   el.dataset.ready='true';el.dataset.ledger=String(!!data.ledger);
   send(s,el.dataset.instant==='true')
 }
 else if(data?.wd==='record'&&page.engine==='objects'&&data.sequence===insetSequence&&el.dataset.ready&&page.data.cards.some(c=>c.id===data.id)){
   cardAtPage.set(page.id,data.id);el.dataset.ledger=String(!!page.data.cards.find(c=>c.id===data.id).source)
 }
 else if(data?.wd==='key'&&!sheet.open){
   if(data.key==='h'){
     if(!proof){toggleClean()}
   }else moveKey(data.key)
 }
 else if(data?.wd==='sources'&&data.sequence===insetSequence&&!sheet.open&&!proof)openSheet('data');
 else if(data?.wd==='visible'&&data.sequence===insetSequence&&data.index===s)firstView(el);
 else if(data?.wd==='tick'&&data.sequence===insetSequence&&el.dataset.ready&&data.count===page.count&&Number.isInteger(data.index)&&data.index>=0&&data.index<page.count){
   el.dataset.moving='true';
   if(s!==data.index)go(tick(beat.page,data.index),false,true)
 }else if(data?.wd==='settled'&&data.sequence===insetSequence&&data.index===s){
   firstView(el);el.dataset.moving='false'
 }else if(data?.wd==='fault'||data?.wd==='ready'&&data.count!==page.count){
   presentInsetError(el,'这一页没有正常打开。请核对原始记录，或从简报重新生成。')
 }
});
function paint(t){
 if(!visual)return;
 if(visual.groups){showStrips(t);return}
 const {svg,model,kind,hero}=visual;visual.t=t;
 const portrait=innerWidth<=innerHeight;
 const width=portrait&&!hero?({helix:746,frontier:790,globe:790,timefold:812,clocks:920,pareto:922}[kind]||946):960;
 svg.setAttribute('viewBox',((960-width)/2)+' 0 '+width+' 560');
 drawPlate(svg,model,kind,t,style,hero,innerWidth<710||innerHeight<510,angle);
 const pending=!hero&&Math.abs(t-visual.dest)>.22;
 const panel=svg.closest('.studyBody');panel?.classList.toggle('reading-pending',pending);
 if(panel){
  const preview=panel.querySelector('.duringTurn');
  if(preview)preview.hidden=!pending;
 }
}
function camera(page,s,from,immediate){
 if(page.type==='contribution'){turnStrips(page,s,from,immediate);return}
 const hero=page.type==='cover',id=hero?plan.hero:page.id,svg=$('.plate');
 if(!svg||!plan.models.has(id)){visual=null;return}
 const kind=plan.pagesById.get(id).data.kind;
 const dest=hero?({helix:.86,globe:0,packing:.55,clearance:.68,frontier:1,clocks:1,timefold:1,window:1,pareto:1}[kind]??0):s;
 visual={svg,model:plan.models.get(id),kind,t:dest,dest,id,hero};
 if(immediate||reduce()||!from||from.id!==id||Math.abs(from.t-dest)<.0001){paint(dest);return}
 const start=performance.now(),timing=visual.model.motionMs;
 const duration=timing?timing[Math.min(timing.length-1,Math.floor(Math.min(from.t,dest)))]*Math.max(.55,Math.abs(from.t-dest)):900+Math.abs(from.t-dest)*75;
 function run(now){
   const t=Math.max(0,Math.min(1,(now-start)/duration)),k=timing?t*t*(3-2*t):t*t*t*(t*(6*t-15)+10);
   paint(from.t+(dest-from.t)*k);
   if(t<1)frame=requestAnimationFrame(run);else{frame=0;paint(dest)}
 }
 paint(from.t);frame=requestAnimationFrame(run);
}
function nav(){
 const {beat:b,page:p,s}=info();
 const embedded=p.type==='exhibit',lost=embedded&&!!stage.dataset.insetError;
 const names=embedded?insetNames(p):[],last=lost||s===p.count-1;
 const final=lost?b.page===plan.pages.length-1:position===plan.beats.length-1;
 tray.toggleAttribute('data-exhibit',embedded);
 tray.toggleAttribute('data-boundary',embedded&&last);
 const label=embedded?'<span class="ex-label">'+esc(p.kicker||names[s])+'</span>':'';
 tray.innerHTML='<button id="list" aria-label="页目录"><svg width="17" height="14" viewBox="0 0 17 14" aria-hidden="true"><path d="M0 1H17M0 7H17M0 13H17" fill="none" stroke="currentColor" stroke-width="1.7"/></svg><span>'+num(printedPage(b.page))+' / '+num(printedTotal)+'</span></button>'+label+
  '<div class="runner"><i style="width:'+100*(position+1)/plan.beats.length+'%"></i></div>'+
  (p.count>1&&!lost?'<div class="dots" aria-label="本页步骤">'+Array.from({length:p.count},(_,i)=>'<button data-step="'+i+'" aria-label="第 '+(i+1)+' 步'+(embedded?'：'+esc(names[i]):'')+'" '+(i===s?'aria-current="step"':'')+'></button>').join('')+'</div>':'')+
  '<button id="more">讲稿<span>与数据</span></button><button id="wide" aria-label="全屏" title="全屏">⛶</button><button id="prev" aria-label="上一步" '+(position===0?'disabled':'')+'>←</button><button id="next" '+(final?'disabled':'')+'><span>'+(final?'结束':last?'下一页':'下一步')+'</span> →</button>';
 tray.querySelector('#list').onclick=()=>openSheet('list');
 by('prev').onclick=()=>moveKey('ArrowLeft');by('next').onclick=()=>moveKey('ArrowRight');
 if(embedded){
   const end=final;
   by('next').setAttribute('aria-label',end?'已到最后':last?'下一页':'下一步：'+names[s+1]);
   by('prev').setAttribute('aria-label',lost||s===0?'上一页':'上一步：'+names[s-1]);
   by('next').title=by('next').getAttribute('aria-label');by('prev').title=by('prev').getAttribute('aria-label')
 }
 by('more').onclick=()=>openSheet('notes');
 by('wide').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{openSheet('list')}};
 if(!document.fullscreenEnabled)by('wide').hidden=true;
 const status=by('wdstatus')||document.createElement('span');status.id='wdstatus';status.setAttribute('aria-live','polite');status.className='sr';
 status.textContent='第 '+printedPage(b.page)+' 页 '+lineTitle(p)+' '+(lost?'图表未打开':textPage(p,s));
 if(!status.isConnected)document.body.append(status);
}
function go(n,immediate=false,fromChild=false,force=false){
 if(!Number.isInteger(n))return;
 const next=cap(n);if(next===position&&!force)return;
 const old=plan.beats[position],from=visual;position=next;cancelAnimationFrame(frame);frame=0;angle=[0,0];pointer=null;
 const {beat:b,page:p,s}=info();
 const same=old?.page===b.page;
 const keepInset=same&&$('#inset')?.title===lineTitle(p);
 if(!keepInset){clearTimeout(insetDeadline);delete stage.dataset.insetError}
 if(coverSpace&&(!same||force||p.type!=='cover-space')){coverSpace.dispose();coverSpace=null}
 document.documentElement.toggleAttribute('data-gallery',p.type==='cover-space');
 if(p.type==='cover-space'){
   visual=null;
   if(!coverSpace){
     stage.className='page cover-space';stage.dataset.page=String(b.page+1);stage.dataset.id=p.id;stage.scrollTop=0;stage.dataset.kicker=p.kicker||'';
     stage.replaceChildren();
     coverSpace=window.WinterCoverSpace({stage,model:p.collection,data:p.data,proof,reduce,esc,
       step:s,intro:!proof&&!force&&s===0,lastPage:b.page===plan.pages.length-1,
       move:delta=>go(position+delta),retry:()=>go(position,true,false,true),openData:()=>openSheet('data')});
   }else coverSpace.go(s,immediate||reduce());
 }else if(p.type==='exhibit'&&keepInset&&$('#inset')){
   if(!fromChild&&$('#inset').dataset.ready&&(!force||old?.step!==s))send(s,immediate);
 }else{
   stage.className='page '+p.type+(same||immediate?'':' entry');
   stage.dataset.page=String(b.page+1);stage.toggleAttribute('data-verbatim',!!p.verbatim);stage.scrollTop=0;stage.dataset.id=p.id;
   stage.innerHTML=p.type==='cover'?cover():p.type==='study'?studyPage(p,s,b):p.type==='statement'?statementPage(p,b):
     p.type==='change'?changePage(p,s,b):p.type==='contribution'?contribution(p,s,b):p.type==='receipt'?receiptPage(p,s,b):p.type==='decide'?decisions(p,s,b):'<iframe id="inset" sandbox="allow-scripts" title="'+esc(lineTitle(p))+'"></iframe>';
   if(p.type==='exhibit')insert(p,immediate);
   camera(p,s,from,immediate);
 }
 stage.dataset.step=String(s+1);
 nav();
 if(!proof)try{history.replaceState(null,'','#'+(b.page+1)+'.'+(s+1))}catch{}
 const heading=$('#stage h1');
 if(heading){
   heading.classList.toggle('long',heading.textContent.replace(/\s/g,'').length>(p.type==='cover'?13:22));
   heading.classList.toggle('longer',heading.textContent.replace(/\s/g,'').length>(p.type==='cover'?24:38));
 }
 composeText();if(p.type==='cover')fitFront();
 if(p.type==='contribution')fitQuantities();
 if(p.type==='statement')fitAnnualStatement();
 if(p.type==='receipt'&&same&&!immediate&&!reduce()&&!force)stage.querySelector('.receiptBody').classList.add('takeIn');
 if(p.type==='decide'&&same&&!immediate&&!reduce()&&!force)stage.querySelector('.decisions').classList.add('selectAction');
 if(p.type==='change'){fitChange();if(same&&!immediate&&!reduce()&&!force)stage.querySelector('.workChange').classList.add('shift')}
 if(by('whatIf'))by('whatIf').onclick=()=>openSheet('data');
 if(p.type==='study')by('align').onclick=()=>{angle=[0,0];paint(visual.dest);by('align').hidden=true};
 if(window.parent!==window)window.parent.postMessage({wd:'beat',page:b.page,step:s,length:plan.pages.length,count:p.count,position,total:plan.beats.length,folio:printedPage(b.page),pages:printedTotal},'*');
}
function moveKey(key){
 if(stage.dataset.insetError){
   const {beat:b,page:p,s}=info();
   if(['ArrowRight','PageDown',' '].includes(key)){if(b.page+1<plan.pages.length)go(tick(b.page+1,0));return true}
   if(['ArrowLeft','PageUp'].includes(key)){go(tick(b.page,0)-1);return true}
 }
 if(key==='Home')go(0);else if(key==='End')go(plan.beats.length-1);
 else if(['ArrowRight','PageDown',' '].includes(key))go(position+1);
 else if(['ArrowLeft','PageUp'].includes(key))go(position-1);else return false;
 return true;
}
addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||e.isComposing||e.defaultPrevented||sheet.open||e.target.closest?.('input,select,textarea,[contenteditable]'))return;
 if(e.key===' '&&e.target.closest?.('button,a'))return;
 if(coverSpace&&stage.querySelector('.cs-original[open]')){if(coverSpace.key(e.key))e.preventDefault();return}
 if(!proof&&e.key.toLowerCase()==='h'){toggleClean();return}
 if(coverSpace&&coverSpace.key(e.key)){e.preventDefault();return}
 if(moveKey(e.key))e.preventDefault();
});
addEventListener('hashchange',()=>go(readHash(),true));
addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.leaf!==undefined)go(tick(+b.dataset.leaf,0));
 if(b.dataset.step!==undefined)go(tick(info().beat.page,+b.dataset.step));
 if(b.dataset.from){
   const page=plan.pages.findIndex(p=>p.id===b.dataset.from);
   if(page>=0){const origin=position;go(tick(page,+b.dataset.at),true);openSheet('data');originLink(origin,b.dataset.focusId)}
 }
 if(b.dataset.ledger!==undefined)openSheet('data');
});
addEventListener('message',e=>{
 if(window.parent===window||e.source!==window.parent)return;
 if(e.data?.wd!=='navigate')return;
 const x=e.data;
 if(Number.isInteger(x.position))go(x.position,!!x.instant,false,true);
 else if(Number.isInteger(x.page)&&Number.isInteger(x.step)){const n=tick(x.page,x.step);if(n>=0)go(n,!!x.instant,false,true)}
});
stage.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||e.target.closest('button,a,iframe,dialog'))return;
 if(visual&&!visual.hero&&e.target.closest('.plateWrap')&&e.pointerType!=='touch'){
   cancelAnimationFrame(frame);frame=0;paint(visual.dest);pointer=[e.clientX,e.clientY,...angle];stage.setPointerCapture(e.pointerId);
 }else if(e.pointerType==='touch')gesture=[e.clientX,e.clientY];
});
stage.addEventListener('pointermove',e=>{
 if(!pointer||!visual||visual.hero)return;
 angle=[Math.max(-70,Math.min(70,pointer[2]+(e.clientX-pointer[0])*.21)),Math.max(-49,Math.min(49,pointer[3]+(e.clientY-pointer[1])*.2))];
 paint(visual.dest);by('align').hidden=false;
});
stage.addEventListener('pointerup',e=>{
 if(gesture){
   const dx=e.clientX-gesture[0],dy=e.clientY-gesture[1];
   if(Math.abs(dx)>53&&Math.abs(dx)>Math.abs(dy)*1.6)go(position+(dx<0?1:-1));
 }
 gesture=null;pointer=null;
});
stage.addEventListener('pointercancel',()=>{gesture=null;pointer=null});
const refitText=()=>{composeText();fitFront();fitQuantities();fitAnnualStatement();fitChange()};
addEventListener('resize',()=>{if(visual)paint(visual.t);refitText()});
document.fonts?.ready?.then(refitText);


// A trackpad scroll to reach Apply should not change a focused amount.
window.addEventListener('wheel',e=>{
 const el=e.target;if(el?.type==='number'&&el===document.activeElement)el.blur();
},{capture:true,passive:true});
function trySchedule(m){
 const input=by('trial');if(!input||!m?.solutionFor)return;
 input.max=String(m.trialMax);
 input.oninput=()=>{
  try{by('actual').textContent=m.trialText(input.valueAsNumber)}
  catch{by('actual').textContent='请填 5 至 '+m.trialMax+' 之间的整数分钟。'}
 };
 input.oninput();
}
function sourceTable(m){
 return '<div class="tableBox"><table><thead><tr>'+m.columns.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+m.rows.map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
const stored=()=>{requireDiagrams();return renderBook(artKit,{brief,attachments:plan.savedInsets(attachments)},style)};
function save(kind='html'){
 if(kind==='html')requireDiagrams();
 if(window.parent!==window&&location.href.startsWith('about:srcdoc')&&!proof){window.parent.postMessage({wd:'edition-export',kind,brief},'*');return}
 const file=kind==='html'?stored():JSON.stringify(brief,null,2)+'\n';
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([file],{type:kind==='html'?'text/html;charset=utf-8':'application/json;charset=utf-8'}));
 a.href=url;a.download=brief.title.replace(/[\\/:*?"<>|\n]/g,'').slice(0,45)+'-'+style+'.'+kind;
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000);
}
function openSheet(section='notes'){
 const {beat:b,page:p,s}=info();
 const ref=p.type==='study'?p.id:p.type==='cover'?plan.hero:p.from;
 const m=p.type==='exhibit'?null:plan.models.get(ref),data=plan.pagesById.get(ref)?.data;
 const galleryRef=p.type==='cover-space'?p:plan.pagesById.get(ref)?.collection?plan.pagesById.get(ref):null;
 const tabs=[['list','目录'],['notes','讲稿'],['data','依据'],['edit','编辑'],['export','另存']];
 const tit=section==='list'?'全部页面':section==='edit'&&p.type==='exhibit'?'编辑第 '+(b.page+1)+' 页':lineTitle(p);
 let html='<header><nav>'+tabs.map(([k,v])=>'<button data-tab="'+k+'" '+(section===k?'aria-current="page"':'')+'>'+v+'</button>').join('')+'</nav><button id="close" aria-label="关闭">×</button></header><article><h2>'+esc(tit)+'</h2>';
 if(section==='list')html+='<ol class="toc">'+plan.pages.map((x,i)=>'<li><button data-page="'+i+'" '+(i===b.page?'aria-current="page"':'')+'><b>'+num(i+1)+'</b><span>'+esc(lineTitle(x))+'</span><small>'+x.count+' 步</small></button></li>').join('')+'</ol>';
 else if(section==='notes')html+=(p.type==='exhibit'?'<p class="exLabel">'+esc(stageLink())+'</p>':'')+'<p class="notes">'+esc(p.notes||'本页还没有讲者备注。')+'</p><small>备注也会出现在共享屏幕上。← → 翻步，Home / End 到首尾，Esc 关闭本窗。</small>';
 else if(section==='data'){
   if(m?.solutionFor)html+='<div class="trialBox"><label>试约 <input id="trial" type="number" min="5" step="1" value="'+data.duration+'"> 分钟</label><output id="actual" aria-live="polite"></output><small>不改变下方原始时长与讲稿。</small></div>';
   if(m)html+=(m.heading===tit?'':'<h3>'+esc(m.heading)+'</h3>')+'<p>'+esc(data.context)+'</p>'+((m.stops[p.type==='study'?s:p.type==='receipt'?(s?2:0):p.stop??0]?.method)?'<details><summary>这一步怎么看</summary><p>'+esc(m.stops[p.type==='study'?s:p.type==='receipt'?(s?2:0):p.stop??0].method)+'</p></details>':'')+sourceTable(m)+'<p class="source">'+esc(data.source)+'</p>';
   else if(galleryRef){
     const z=galleryRef.collection,metric=z.measure.endsWith(z.unit)?z.measure:z.measure+'（'+z.unit+'）';
     html+='<p>'+esc(galleryRef.data.scope)+'</p><p>'+esc(z.ruleText)+'。'+esc(z.conclusion)+'。</p>'+
      '<section class="roomLedger'+(z.series.some(t=>t.display.length>9||[...t.name].length>13||[...z.labels[t.g]].length>9)?' isLong':'')+'"><h3>'+esc(metric)+' · '+z.n+' '+esc(z.counter)+'</h3>'+
      sourceTable({columns:['名称','日期 / 批次','组别',metric],rows:z.series.map(r=>[r.name,r.date||'—',z.labels[r.g],r.display])})+'</section>'+
      '<p class="source">'+esc(galleryRef.data.source)+'</p>';
   }
   else if(p.type==='contribution')html+='<p>'+esc(p.data.scope)+'</p><div class="ledgerSummary">'+p.strips.map(r=>'<div><strong>'+esc(r.label)+'</strong><span>'+r.values.length+' '+esc(p.data.counter)+' · '+r.sum.toLocaleString('en-US')+' '+esc(p.data.unit)+'</span></div>').join('')+'</div>'+sourceTable({columns:['组别','序号',p.data.measure+'（'+p.data.unit+'）'],rows:p.strips.flatMap(g=>g.values.map((v,i)=>[g.label,i+1,v]))})+'<p>'+esc(p.data.source)+'</p><small>第一步数记录，每笔一样宽。第二步看总量，按实际数字比长短。数值为 0 的记录仍列在表里。</small>';
   else if(p.type==='exhibit')html+=insetInfo(p,s);
   else html+='<p>本页为讲述内容，未绑定其他页的计算结果。</p>';
   if(p.type!=='cover-space'&&(p.data||m))html+='<details><summary>查看原始字段</summary><pre>'+esc(JSON.stringify(p.data||data,(k,value)=>p.type==='exhibit'&&typeof value==='string'&&['base64','logoData'].includes(k)?'［图像另存于简报，不在此展开］':value,2))+'</pre></details>';
 }else if(section==='edit'){
   const cover=p.type==='cover',raw=cover?brief:brief.pages[b.page-1],extra=cover?'subtitle':p.body||p.type==='study'?'body':null;
   html+='<div id="edit" role="group" aria-label="编辑本页"><section class="editScroll">'+(p.type!=='exhibit'?'<label>标题'+(p.type==='cover-space'?'<small>{{count}} 代表全部件数，{{total}} 代表读数合计。可直接改成普通标题。</small>':'')+'<textarea name="title" rows="2" '+(p.type==='study'?'placeholder="清空可恢复数据题名"':'required')+'>\n'+esc(raw.title??raw.data?.title??'')+'</textarea></label>':'<label>本页标题<textarea name="title" rows="2" placeholder="清空后恢复原题">\n'+esc(raw.title??p.data.title)+'</textarea></label>'+(raw.title&&raw.title!==p.data.title?'<p class="exEarlier">原题：'+esc(p.data.title)+'</p>':'')+'<small>清空可恢复原题。改标题会重新打开这一页，临时试算将复位。原表不会改变。</small>')+
      (extra?'<label>'+(cover?'副题':p.type==='study'?'全页说明（选填；各步可单独覆盖）':'说明')+'<textarea name="'+extra+'" rows="3" '+(p.type==='study'||p.type==='statement'&&raw.verbatim?'':'required')+'>\n'+esc(cover?brief.subtitle:raw.body)+'</textarea></label>':'')+
      '<label>讲者备注<textarea name="notes" rows="3">\n'+esc(raw.notes||'')+'</textarea></label>'+
      (p.type==='receipt'?'<label>第一步说明（选填）<textarea name="intro" rows="2">\n'+esc(raw.intro??'')+'</textarea></label>':'')+
      (p.type==='change'?['before','after','evidence'].map((k,i)=>'<label>'+['原来','现在','依据（选填）'][i]+'<textarea name="'+k+'" rows="2" '+(i<2?'required':'')+'>\n'+esc(raw[k]??'')+'</textarea></label>').join(''):'')+
      (p.type==='statement'&&raw.verbatim&&!p.body?'<label>正文（选填）<textarea name="body" rows="3"></textarea></label>':'')+
      (p.type==='study'?studyFields(raw,m,s):p.type==='decide'?decisionFields(raw):'')+
      (p.type==='cover-space'?window.WinterCoverSpace.fields(raw.data,esc):'')+
      (p.type==='contribution'?'<label>结果标题<textarea name="result" rows="2" required>'+esc(raw.result)+'</textarea></label>'+measurements(p.data)+'<details><summary>高级：整段数据与口径（JSON）</summary><textarea class="jsonEdit" aria-label="数据" name="data" rows="11">'+esc(JSON.stringify(p.data,null,2))+'</textarea><p>数量 {{a}}、{{b}}，总数 {{count}}，合计 {{total}}。{{relation}} 根据两组之和自动切换。手写内容请一并核对。</p></details>':'')+
      (p.type==='study'?measurements(p.data)+'<details><summary>高级：整段更换数据与口径（JSON）</summary><textarea class="jsonEdit" aria-label="数据" name="data" rows="9" spellcheck="false">'+esc(JSON.stringify(p.data,null,2))+'</textarea><p>同类数据会重算各镜读数。定稿前请同步核对手写判断、备注及引用页。</p></details>':'')+
      (past.length?'<button type="button" data-undo class="trace">撤回上次修改</button>':'')+(future.length?'<button type="button" data-redo class="trace">重做</button>':'')+
      '<p role="alert" id="error"></p><small>仅应用会改动当前窗口；想保留改动，请另存一份。</small></section><p class="buttons"><button class="solid" type="button" data-apply>应用到当前稿</button><button type="button" data-apply value="save">应用并另存 HTML</button></p></div>';
 }else if(diagramIssue()){
   html+='<p id="saveProblem" role="alert">'+esc(diagramIssue())+'</p><p class="buttons"><button data-save="json" class="solid">下载简报 JSON</button></p><small>已保留原始数据、当前标题和已应用的备注。本次不另存缺图的 HTML。</small>';
 }else html+='<p>稿件采用「'+esc(artKit.directions[style].name)+'」。HTML 可直接离线播放与编辑；JSON 包含原始数据和已选方向，供后续重建。</p><p class="buttons"><button data-save="html" class="solid">另存 HTML</button><button data-save="json">下载简报 JSON</button></p><small>不保存临时试算、当前放大角度、弹窗或播放位置。</small>';
 sheet.innerHTML=html+'</article>';
 if(!sheet.open)sheet.showModal();
 if(section==='data'&&p.type==='receipt')focusRecord(p.record);
 sheet.querySelector('article').scrollTop=0;trySchedule(m);
 by('close').onclick=()=>{if(!guardEditor())sheet.close()};
 // The selected deck runs inside a sandbox that deliberately has no allow-forms.
 // Read fields as local state instead of submitting to the browser.
 const editor=by('edit');
 if(editor){editor.querySelector('.editScroll').prepend(sheet.querySelector('article>h2'));bindEditor(editor,b,p,s)}
}
// Native confirm() is disabled inside selector iframes. Keep the draft
// intact until the user applies it or explicitly chooses to discard it.
function guardEditor(){
 const editor=by('edit');
 if(!sheet.open||!editor)return false;
 if(!editor.hasAttribute('data-draft-image')&&![...editor.querySelectorAll('textarea:not(:disabled),[data-hide],[data-value]:not(:disabled),[data-room]:not(:disabled)')].some(x=>x.type==='checkbox'?x.checked!==x.defaultChecked:x.value!==x.defaultValue))return false;
 if(!by('unsaved')){
   const box=document.createElement('div');box.id='unsaved';box.setAttribute('role','alert');
   box.innerHTML='<p>这页有修改还没应用。要保留，请点「应用到当前稿」。</p><button class="trace" type="button">放弃这次修改</button>';
   box.querySelector('button').onclick=()=>sheet.close();editor.querySelector('.editScroll').append(box);
 }
 by('unsaved').scrollIntoView({block:'nearest'});return true;
}
sheet.addEventListener('cancel',e=>{if(guardEditor())e.preventDefault()});
// A closed dialog normally restores focus to its launcher. In immersive mode
// the launcher lives on an auto-hiding rail: Space must advance, not reopen it.
sheet.addEventListener('close',()=>{
 if(!coverSpace||sheet.open)return;
 document.documentElement.removeAttribute('data-room-controls');
 stage.querySelector('canvas:not([hidden])')?.focus({preventScroll:true});
});
sheet.addEventListener('click',e=>{
 const target=e.target.closest('button');
 if(!target){if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){if(!guardEditor())sheet.close()}}return}
 const d=target.dataset;
 if(d.tab&&!guardEditor())openSheet(d.tab);
 if(d.insetSource!==undefined&&$('#inset')){
   const f=$('#inset');
   sheet.close();f.focus();
   f.contentWindow?.postMessage({wd:'ledger',sequence:insetSequence},'*');return
 }
 if(d.save)try{save(d.save)}catch(error){
   if(!by('saveProblem'))sheet.querySelector('article').insertAdjacentHTML('beforeend','<p id="saveProblem" role="alert"></p>');
   by('saveProblem').textContent=error.message
 }
 if(d.page!==undefined){sheet.close();go(tick(+d.page,0))}
});
window.WinterEdition=Object.freeze({
 get index(){return position},get count(){return plan.beats.length},get pages(){return plan.pages.length},
 get direction(){return style},get current(){return {...plan.beats[position]}},
 get gallery(){return coverSpace?.state()??null},get fault(){return !!stage.dataset.insetError},get ready(){return coverSpace?coverSpace.ready:!stage.dataset.insetError&&(!$('#inset')||$('#inset').dataset.live==='true')},
 get moving(){return !!coverSpace?.moving||!!frame||$('#inset')?.dataset.moving==='true'},go,settle(){coverSpace?.settle();if($('#inset')?.dataset.ready)send(info().s,true);cancelAnimationFrame(frame);frame=0;if(visual)paint(visual.dest);stage.classList.remove('turning');stage.querySelector('.outgoing')?.classList.remove('outgoing')},
 htmlForSave:stored,data(){return JSON.parse(JSON.stringify(brief))}
});
if(!proof&&new URLSearchParams(location.search).get('clean')==='1')document.documentElement.setAttribute('data-clean','');
go(proof?0:readHash(),true);
