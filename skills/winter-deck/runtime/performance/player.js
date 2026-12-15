/* One cursor. One scene graph. Object renderers receive a normalized forward time,
   including in reverse. The deck remains legible with every animation disabled. */
(() => {
 'use strict';
 const $=s=>document.querySelector(s),by=id=>document.getElementById(id),act=k=>$('[data-action="'+k+'"]');
 const NS='http://www.w3.org/2000/svg',dataEl=by('live-data'),data=JSON.parse(dataEl.textContent);
 const svg=by('live-svg'),scenes=by('live-scenes'),layer=by('shot-layer'),desk=by('desk'),notes=by('live-notes'),edit=by('live-edit');
 const media=matchMedia('(prefers-reduced-motion:reduce)'),all=data.pages;
 const roots=new Map(),beats=[],starts=[],mat=by('live-material');
 let index=-1,step=-1,at=-1,anim=null,timer,dirty=false,stagedEdits=null,lastType='cut',lastReason='initial';
 const arr=v=>Array.from(v),clip=(v,a,b)=>Math.max(a,Math.min(b,v)),safeJSON=o=>JSON.stringify(o).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
 const object=(root,key)=>root?.querySelector('[data-object="'+CSS.escape(String(key))+'"]')||null;
 all.forEach((p,i)=>{starts.push(beats.length);p.steps.forEach((_,j)=>beats.push([i,j]));});
 function notice(s){by('live-notice').textContent=s;clearTimeout(timer);timer=setTimeout(()=>by('live-notice').textContent='',2700);}
 // Page and source metadata remain immutable. Saved edits use the
 // original ordinal contract. Live papers reflow *after* ordinal binding.
 const sourceInk=new WeakMap(),editions=new WeakMap();
 function bindWords(p,g){
  const leaf=arr(g.querySelectorAll('text,tspan')).filter(n=>{
   if(n.closest('[data-live-fixed],defs')||!n.textContent.trim())return false;
   if(n.closest('[data-live-cell]'))return n.hasAttribute('data-live-cell');
   return !n.children.length
  });
  if(leaf.length!==p.editableCount)throw Error('原生文字槽位与制作稿不一致：'+p.id+' '+leaf.length+'/'+p.editableCount);
  leaf.forEach((n,k)=>{
   n.dataset.liveText=String(k);
   sourceInk.set(n,{text:n.textContent,sz:n.getAttribute('font-size')});
  });
  editions.set(g,leaf);
  reflow(p,g);
 }
 const glyphMeter=(value)=>Array.from(value).reduce((a,r)=>a+(/[WwMm@%&]/.test(r)?.96:/[ilI .,;:!()|]/.test(r)?.37:/[\x20-\x7e]/.test(r)?.7:1.02),0);
 function lineSize(n,v,sz){
  const width=+n.dataset.inkWidth;
  if(!width||!sz||sourceInk.get(n)?.text===v)return +sz;
  return Math.min(+sz,Math.floor(width/Math.max(.3,glyphMeter(v))))
 }
 const applied=(n,p)=>p.edits?.[n.dataset.liveText]??sourceInk.get(n)?.text??n.textContent;
 function reflow(p,g){
  for(const n of editions.get(g)){
    const original=sourceInk.get(n),v=applied(n,p);
    if(n.textContent!==v)n.textContent=v;
    if(original.sz&&n.dataset.inkWidth)n.setAttribute('font-size',lineSize(n,v,original.sz))
  }
  for(const card of g.querySelectorAll('[data-record-id]'))card._setTicket?.();
  // A running callout is a second print of this ticket's own detail.
  // Don't replace arbitrary substrings elsewhere on the sheet.
  for(const banner of g.querySelectorAll('[data-object^="routed-"]')){
    const words=arr(banner.querySelectorAll('text'));
    const card=arr(g.querySelectorAll('[data-record-id]')).find(t=>t.dataset.recordId===words[0]?.textContent);
    if(!card||words.length<2)continue;
    const detail=card.querySelector('[data-ticket-part=detail]');
    if(detail){words[1].textContent=detail.textContent;words[1].setAttribute('font-size',Math.min(31,Math.floor(940/Math.max(1,glyphMeter(detail.textContent)))))}
  }
 }
 function revised(g,t,context=''){
   if(!t)return '';
   if(t.includes('\n'))return t.split('\n').map(line=>revised(g,line,context)).join('\n');
   const local=context+' '+t;
   const list=[...(editions.get(g)||[]),...(g._quotes||[])],changed=list.filter(n=>{
     if(n.textContent===sourceInk.get(n).text)return false;
     const id=n.closest('[data-record-id]')?.dataset.recordId;
     // Two different records may have the same wording. Anchor a native
     // edit to the id in this line, not to every equal label in the deck.
     return !id||local.split(/[\s·：，。；、]+/u).includes(id)
   });
   if(!changed.length)return t;
   // Do not cascade substitutions (“A”→“B” followed by “B”→“C”).
   const pairs=changed.map(n=>[sourceInk.get(n).text,n.textContent]).filter(([a])=>a===t||a.length>=2&&t.includes(a));
   if(!pairs.length)return t;
   let start=0,out='';
   while(start<t.length){
    let first=-1,hit;
    for(const pair of pairs){
     const k=t.indexOf(pair[0],start);if(k>=0&&(first<0||k<first||k===first&&pair[0].length>hit[0].length)){first=k;hit=pair}
    }
    if(first<0)return out+t.slice(start);
    out+=t.slice(start,first)+hit[1];start=first+hit[0].length
   }
   return out
 }
 const section=(tag,text,parent,cls)=>{
   const n=document.createElement(tag);if(text!==undefined)n.textContent=text;
   if(cls)n.className=cls;parent.append(n);return n
 };
 // A balanced line of Chinese is not necessarily a readable line.
 // Prefer the original clause; on long clauses keep intact words, IDs
 // and number + unit groups. Spans contain the actual, unmodified text.
 const segment=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-Hans',{granularity:'word'}):null;
 const numberUnit=/\d+(?:[.:：/]\d+)*[ \u00a0]*(?:个工作日|工作日|个月|小时|分钟|公斤|百分比|人次|年|月|日|天|分|秒|件|笔|个|人|条|单|箱|节|辆|台|份|次|[%％])/gu;
 function wordRuns(text){
  const spans=[];
  const part=(s,bind=false)=>{
   if((bind||/^[，、。！？；：）》”」%％\s]/u.test(s)||spans.length&&/[《「“（]$/u.test(spans.at(-1)))&&spans.length)spans[spans.length-1]+=s;
   else spans.push(s)
  };
  for(const clause of text.split(/(?<=[，。！？；：、　])/u)){
   if(!clause)continue;
   if(glyphMeter(clause)<=11.4||!segment){part(clause);continue}
   const split=s=>{for(const {segment:piece}of segment.segment(s)){
    // Postpositions read with the preceding noun, not as a new line.
    const suffix=/^[上中里内的]$/u.test(piece)&&spans.length&&/\p{Script=Han}$/u.test(spans.at(-1));
    part(piece,suffix)
   }};
   let i=0;
   for(const hit of clause.matchAll(numberUnit)){split(clause.slice(i,hit.index));part(hit[0]);i=hit.index+hit[0].length}
   split(clause.slice(i))
  }
  return spans
 }
 function keepUnits(n,text,heading){
  if(heading){
    if(glyphMeter(text)<11.4)return;
    const parts=wordRuns(text);if(parts.length<2||parts.join('')!==text)return;
    n.replaceChildren();for(const s of parts)section('span',s,n,'phrase')
  }else{
    let pos=0;const parts=[];
    for(const hit of text.matchAll(numberUnit)){
      parts.push(text.slice(pos,hit.index));const span=document.createElement('span');
      span.className='phrase';span.textContent=hit[0];parts.push(span);pos=hit.index+hit[0].length
    }
    if(pos)n.replaceChildren(...parts,text.slice(pos))
  }
 }
 function syncCopies(g,p){
  if(!p.echo)return;
  const quotes=[];
  for(const k of p.echo){
   const target=object(g,k.key),items=root(all.findIndex(t=>t.id===k.source));
   const card=arr(items.querySelectorAll('[data-record-id]')).find(node=>node.dataset.recordId===k.id);
   const from=card?.querySelector('[data-ticket-part="'+k.part+'"]');
   if(!from||!target)continue;
   const original=sourceInk.get(from)?.text||from.textContent,v=from.textContent;
   if(!sourceInk.has(target))sourceInk.set(target,{text:target.textContent,sz:target.getAttribute('font-size')});
   target.textContent=v;const def=sourceInk.get(target);
   if(def.sz&&target.dataset.inkWidth)target.setAttribute('font-size',lineSize(target,v,def.sz));
   if(original!==v)quotes.push(from);
  }
  g._quotes=quotes
 }
 function surfaceText(p,s,g){
  // Legacy v1 boards have no reading track. Use only ink that is already
  // visible at this stop, never the lecturer's note or a future layer.
  const cells=[],seen=new Set(),tickets=new Set();
  for(const n of g.querySelectorAll('text')){
   if(n.closest('defs,[data-stop-hidden],[data-accordion-rig]')||getComputedStyle(n).visibility!=='visible')continue;
   let muted=false;
   for(let t=n;t&&t!==g;t=t.parentElement)if(getComputedStyle(t).display==='none'||+getComputedStyle(t).opacity<.03){muted=true;break}
   if(muted)continue;
   const card=n.closest('[data-record-id]');
   if(card){
    if(tickets.has(card))continue;
    tickets.add(card);const clean=key=>card.querySelector('[data-ticket-part='+key+']')?.textContent.trim();
    cells.push([card.dataset.recordId+' · '+card.dataset.recordCategory,[clean('title'),clean('detail')].filter(Boolean).join('　')])
   }else{
    const word=n.textContent.trim();
    if(!word||word===s.label||seen.has(word)||/^\d+\s*\/\s*\d+$/.test(word))continue;
    if(tickets.size&&(word==='?'||word==='？'||arr(g.querySelectorAll('[data-record-category]')).some(x=>x.dataset.recordCategory===word)))continue;
    seen.add(word);cells.push(['',word])
   }
  }
  const lines=[];let run='';
  function flush(){if(run){lines.push([lines.length?'':'原页',run]);run=''}}
  for(const [k,v] of cells){
   if(k){flush();lines.push([k,v]);continue}
   if(run&&glyphMeter(run)+glyphMeter(v)>33)flush();
   run+=(run?'　':'')+v
  }
  flush();
  return lines.length?{title:s.label,lines}:null
 }
 function reading(){
  const p=all[index],s=p.steps[step],g=root(index),r=s.reading||surfaceText(p,s,g);
  syncCopies(g,p);sourceList(g,p);
  // Keep the visible controls on the same stop as the readable line.
  // Navigation may already be targeting another page; ink hasn't landed yet.
  act('material').hidden=!p.material;
  by('live-cursor').textContent=(index+1)+' / '+all.length+(p.steps.length>1?'　·　'+(step+1)+'/'+p.steps.length:'');
  const pre=by('live-preface'),out=by('live-reading'),heading=revised(g,p.title),label=revised(g,s.label);
  const at=[heading,...(label!==heading?[label]:[])].join('　·　');
  svg.setAttribute('aria-label','第'+(index+1)+'页：'+at);
  by('notes-at').textContent=(index+1)+' / '+all.length+'　'+at;
  by('notes-page').textContent=p.notes||p.point;
  by('notes-step').textContent=s.notes&&s.notes!==p.notes?revised(g,s.notes,s.label):'';
  pre.hidden=out.hidden=!r;by('theatre').classList.toggle('with-reader',!!r);
  out.replaceChildren();pre.textContent='';
  if(!r)return;
  pre.textContent='第 '+(index+1)+' 页，共 '+all.length+' 页'+(p.steps.length>1?'　/　第 '+(step+1)+' 步，共 '+p.steps.length+' 步':'');
  const title=revised(g,r.title);keepUnits(section('h2',title,out),title,true);
  const list=section('dl',undefined,out);
  for(const [k,v]of r.lines){
   const left=revised(g,k),right=revised(g,v,k+' '+r.title),col=section('div',undefined,list,'entry'+(!left||glyphMeter(left)>6.6?' wide':''));
   if(left)section('dt',left,col);keepUnits(section('dd',right,col),right,false)
  }
  out.scrollTop=0;out.classList.toggle('many',r.lines.length>=5);
  fitRead();refreshRead()
 }
 function fitRead(){
  const out=by('live-reading');out.classList.remove('near-fit');
  const extra=out.scrollHeight-out.clientHeight,padding=parseFloat(getComputedStyle(out).paddingBottom);
  if(extra>0&&extra<=padding-4)out.classList.add('near-fit')
 }
 function refreshRead(){
  const pre=by('live-preface'),out=by('live-reading');
  const more=out.scrollHeight-out.clientHeight>2&&out.clientHeight>1;
  pre.classList.toggle('continued',more&&out.scrollTop+out.clientHeight+1<out.scrollHeight);
  out.tabIndex=more?0:-1
 }
 by('live-reading').addEventListener('scroll',refreshRead,{passive:true});
 if(window.ResizeObserver)new ResizeObserver(()=>{fitRead();refreshRead()}).observe(by('live-reading'));
 function root(i){
  if(roots.has(i))return roots.get(i);
  const p=all[i],doc=new DOMParser().parseFromString('<svg xmlns="'+NS+'">'+p.art+'</svg>','image/svg+xml');
  if(doc.querySelector('parsererror'))throw Error('无效的原生画面：'+p.title);
  const g=document.createElementNS(NS,'g');g.setAttribute('data-page',p.id);g.dataset.index=String(i);
  // An adjacent source may be lazily mounted to read a linked title after
  // a deep jump. It isn't another active scene until stable() selects it.
  g.setAttribute('aria-hidden','true');g.style.display='none';
  for(const n of arr(doc.documentElement.children))g.append(document.importNode(n,true));
  scenes.append(g);roots.set(i,g);
  for(const layout of p.layouts){
   const fn=window.WinterLiveLayouts[layout.type];if(typeof fn!=='function')throw Error('缺少版式：'+layout.type);
   fn({svg,root:g,page:p,layout,object,pages:all,cuts:data.cuts});
  }
  for(const k of p.fixedTextKeys||[])object(g,k)?.setAttribute('data-live-fixed','');
  bindWords(p,g);
  return g;
 }
 function stageStep(i,j){
  const g=root(i),p=all[i],s=p.steps[j],hidden=new Set(p.steps.flatMap(s=>s.show||[]));
  (s.show||[]).forEach(k=>hidden.delete(k));(s.hide||[]).forEach(k=>hidden.add(k));
  for(const n of g.querySelectorAll('[data-object]'))n.toggleAttribute('data-stop-hidden',hidden.has(n.dataset.object));
  g.dataset.step=String(j+1);return g;
 }
 function stable(){
  if(index>=0)stageStep(index,step);
  for(const [i,g] of roots){g.style.display=i===index?'':'none';g.style.removeProperty('opacity');g.style.removeProperty('visibility');g.style.removeProperty('transform');g.setAttribute('aria-hidden',i===index?'false':'true');}
  svg.dataset.scene=String(index+1);svg.dataset.step=String(step+1);svg.dataset.phase='rest';layer.replaceChildren();if(index>=0)reading();
 }
 function stop(){
  const a=anim;anim=null;if(a){cancelAnimationFrame(a.raf);
   try{a.shot?.destroy?.({landed:index===a.lo?'from':'to',forward:a.direction>0});}
   finally{a.fr.style.removeProperty('opacity');a.tr.style.removeProperty('opacity');a.fr.style.removeProperty('visibility');a.tr.style.removeProperty('visibility');}
  }stable();
 }
 function frame(a,t){a.t=clip(t,0,1);a.fr.style.visibility=a.t<.42?'visible':'hidden';a.tr.style.visibility=a.t<.42?'hidden':'visible';a.shot.render(a.t);svg.dataset.progress=a.t.toFixed(4);}
 function tick(tnow){
  const a=anim;if(!a)return;
  const t=a.origin+(tnow-a.time)/a.duration*a.direction;
  try{frame(a,t);}catch(err){console.error('镜头绘制失败',err);notice('镜头已跳至停点');stop();return;}
  if(t>=1&&a.direction>0||t<=0&&a.direction<0){stop();return;}
  a.raf=requestAnimationFrame(tick);
 }
 function begin(lo,forward){
  const cut=data.cuts[lo],fn=window.WinterLiveShots[cut.type];lastType=cut.type;
  if(cut.type==='cut'||typeof fn!=='function'){stable();return;}
  const fr=stageStep(lo,all[lo].steps.length-1),tr=stageStep(lo+1,0);
  // Both frames must be measurable at creation, even if the ensuing shot hides one.
  fr.style.display='';tr.style.display='';fr.style.visibility=forward?'visible':'hidden';tr.style.visibility=forward?'hidden':'visible';
  layer.replaceChildren();
  let shot;
  try{shot=fn({svg,fromRoot:fr,toRoot:tr,layer,from:all[lo],to:all[lo+1],cut,forward,object});}
  catch(err){console.error('镜头初始化失败',err);notice('镜头不可用，已停在目标页');}
  if(!shot||typeof shot.render!=='function'){shot?.destroy?.({landed:forward?'to':'from'});stable();return;}
  const a=anim={lo,fr,tr,shot,readingAt:starts[lo+1]-(forward?1:0),direction:forward?1:-1,duration:cut.durationMs||1100,time:performance.now(),origin:forward?0:1,t:forward?0:1,raf:0};
  svg.dataset.phase='shot';svg.dataset.shot=cut.type;
  try{frame(a,a.t);a.raf=requestAnimationFrame(tick);}catch(err){console.error(err);stop();}
 }
 function control(syncHash=true){
  document.title=data.title;by('display-title').textContent=data.title;
  act('prev').disabled=at===0;act('next').disabled=at===beats.length-1;
  svg.dataset.scene=String(index+1);svg.dataset.step=String(step+1);
  if(syncHash){const h='#'+(index+1)+'.'+(step+1);if(location.hash!==h)try{history.replaceState(null,'',h)}catch{location.hash=h;}}
 }
 function go(n,move=false,syncHash=true){
  if(!Number.isFinite(n))return;
  const target=clip(Math.trunc(n),0,beats.length-1),previous=at,oi=index,os=step;
  if(target!==at){clearTimeout(timer);by('live-notice').textContent=''}
  if(target===at){if(!move&&anim)stop();return;}
  const [ni,ns]=beats[target],forward=target>at;
  const boundary=move&&Math.abs(previous-target)===1&&((ni===oi+1&&ns===0&&os===all[oi]?.steps.length-1)||(ni===oi-1&&os===0&&ns===all[ni]?.steps.length-1));
  const lo=Math.min(ni,oi);
  // Reversing a shot keeps its exact model, not a new screenshot or state jump.
  if(anim&&boundary&&anim.lo===lo&&!media.matches){index=ni;step=ns;at=target;anim.origin=anim.t;anim.time=performance.now();anim.direction=forward?1:-1;control(syncHash);return;}
  if(anim)stop();
  index=ni;step=ns;at=target;control(syncHash);
  if(boundary&&!media.matches){lastReason='matched';begin(lo,forward);}
  else{lastType='cut';lastReason=media.matches?'reduced':oi===ni?'inside':'seek';stable();}
 }
 function fromHash(){const m=/^#(\d+)(?:\.(\d+))?$/.exec(location.hash);if(!m)return 0;const i=clip(Number(m[1])-1,0,all.length-1);return starts[i]+clip(Number(m[2]||1)-1,0,all[i].steps.length-1);}
 function jumpPage(dir){const next=index+dir;if(next>=0&&next<all.length)go(starts[next]);}
 const state=()=>({index,step,at,steps:beats.length,stepCount:all[index]?.steps.length||0,total:all.length,phase:anim?'shot':'rest',cutType:lastType,reason:lastReason,progress:anim?anim.t:null});
 const next=()=>go(at+1,true),prev=()=>go(at-1,true);
 // Export a pristine shell. No open dialogs, highlighted records, old
 // note fragments, temporary ink or motion state survive into a new copy.
 // Documents in the same step can be inspected at native resolution.
 // Hidden sources cannot be reached through this viewer. A transcript
 // is the author's own input, never a claim of OCR or authenticity.
 const proof=by('paper-source'),stageImage=by('paper-image'),tray=by('paper-tray');
 let originals=[],pageDoc=0;
 function sourceList(g,p){
  const items=[];
  for(const img of g.querySelectorAll('image')){
    if(img.closest('defs,[data-stop-hidden]')||getComputedStyle(img).visibility!=='visible')continue;
    const href=img.getAttribute('href');
    if(!href||!/^data:image\/(?:png|jpeg|webp);base64,/i.test(href))continue;
    const rec=p.sources?.find(t=>object(g,t.key)?.contains(img));
    items.push({img,href,title:rec?.title||p.title,text:rec?.text||''})
  }
  originals=items;act('proof').hidden=!items.length;
  items.forEach((a,i)=>{
    a.img.style.cursor='zoom-in';a.img.setAttribute('role','button');a.img.setAttribute('tabindex','0');
    a.img.setAttribute('aria-label','查看原件：'+a.title);a.img.onclick=()=>openSource(i);
    a.img.onkeydown=e=>{
     if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();openSource(i)}
    }
  })
 }
 function loadSource(){
  const record=originals[pageDoc];if(!record)return;
  stageImage.src=record.href;stageImage.alt=record.title;
  by('paper-title').textContent=record.title;
  by('paper-caption').textContent=record.text?'录入原文：'+record.text:'';
  by('paper-number').textContent=(pageDoc+1)+' / '+originals.length;
  act('proof-back').disabled=pageDoc<=0;act('proof-more').disabled=pageDoc>=originals.length-1;
  act('proof-back').hidden=act('proof-more').hidden=originals.length<2;
  tray.classList.remove('zoom');tray.scrollTop=tray.scrollLeft=0;
  act('proof-zoom').textContent='放大';act('proof-zoom').setAttribute('aria-pressed','false')
 }
 // If interrupted with a reading command, open the stop actually on screen,
 // not an as-yet-unseen answer. Reversing doesn't change the reading stop.
 function holdReading(){if(anim)go(anim.readingAt)}
 function openSource(k=0){
  holdReading();if(!originals.length)return;
  pageDoc=clip(k,0,originals.length-1);loadSource();if(!proof.open)proof.showModal()
 }
 act('proof').onclick=()=>openSource();act('close-proof').onclick=()=>proof.close();
 act('proof-back').onclick=()=>openSource(pageDoc-1);act('proof-more').onclick=()=>openSource(pageDoc+1);
 act('proof-zoom').onclick=stageImage.onclick=()=>{
  const large=tray.classList.toggle('zoom');act('proof-zoom').textContent=large?'适合窗口':'放大';act('proof-zoom').setAttribute('aria-pressed',String(large))
 };
 proof.addEventListener('close',()=>{stageImage.removeAttribute('src');by('paper-caption').textContent=''});

 const blank=['theatre','desk','live-notes','live-material','paper-source','live-edit','live-notice'].map(id=>by(id).cloneNode(true));
 function serialize(){
  const out=document.implementation.createHTMLDocument(data.title);out.documentElement.lang='zh-CN';
  out.head.insertAdjacentHTML('afterbegin','<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">');
  const csp=document.head.querySelector('meta[http-equiv]');if(csp)out.head.prepend(out.importNode(csp,true));
  out.head.append(out.importNode(by('live-css'),true));
  for(const source of blank)out.body.append(out.importNode(source,true));
  const json=out.importNode(dataEl,false);json.textContent=safeJSON(data);
  out.body.append(json,out.importNode(by('live-code'),true));
  return '<!doctype html>\n'+out.documentElement.outerHTML;
 }
 const SAVE=()=>JSON.stringify(all.map(p=>[p.notes,p.edits||{}]));
 let checkpoint=SAVE();
 function save(){
  const blob=new Blob([serialize()],{type:'text/html;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=(data.title.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').slice(0,100)||'Winter Deck')+'.html';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  checkpoint=SAVE();dirty=false;notice('已请求下载 HTML 副本，请在下载目录查看。')
 }
 let textNodes=[],selected=-1;
 const value=by('live-text-value'),noteValue=by('live-notes-value'),select=by('live-text-select');
 const prior=[],later=[],discard=by('edit-discard'),problem=by('edit-error');
 const clipEdits=p=>({notes:p.notes,edits:{...p.edits}});
 const writeNote=()=>{problem.textContent='';discard.hidden=true};
 const changed=()=>{
  const p=all[index];
  return selected>=0&&value.value!==textNodes[selected].textContent||noteValue.value!==p.notes||
    textNodes.some((n,k)=>k!==selected&&stagedEdits[n.dataset.liveText]!==undefined&&stagedEdits[n.dataset.liveText]!==n.textContent)
 };
 function closeIntent(){
  if(!edit.open)return;
  if(!changed()){edit.close();return}
  discard.hidden=false;act('keep').focus()
 }
 function dialogClose(){
  if(notes.open)notes.close();if(mat.open)mat.close();if(proof.open)proof.close();if(edit.open)closeIntent()
 }
 function activeNode(){
  writeNote();const n=textNodes[selected],card=n?.closest('[data-record-id]');
  value.value=n?(stagedEdits[n.dataset.liveText]??n.textContent):'';
  by('edit-tip').textContent=!n?'当前画面只有原始证据，可改讲稿。':
   card?card.dataset.recordId+' · '+(n.dataset.ticketPart==='title'?'事项':'说明')+'，同一编号的点算票会同步修改。':
   '只改这一行。跨行标题可在上方切换。'
 }
 function openEdit(){
  holdReading();stop();const p=all[index],g=root(index);
  stagedEdits={...p.edits};select.replaceChildren();
  textNodes=editions.get(g).filter(n=>!n.closest('[data-stop-hidden]')&&getComputedStyle(n).visibility==='visible');
  textNodes.forEach((n,k)=>{
   const rec=n.closest('[data-record-id]'),tag=rec?rec.dataset.recordId+' · ':'';
   const option=new Option(tag+n.textContent.slice(0,80),String(k));option.dataset.ordinal=n.dataset.liveText;select.add(option)
  });
  selected=textNodes.length?0:-1;select.disabled=value.disabled=selected<0;
  if(selected<0)select.add(new Option('本步没有可改的文字',''));
  noteValue.value=p.notes;act('undo').disabled=!prior.length;act('redo').disabled=!later.length;
  by('edit-count').textContent=dirty?'有改动，未下载副本':'第 '+(index+1)+' 页';
  activeNode();if(!edit.open)edit.showModal();edit.scrollTop=0
 }
 function rememberText(){
  const n=textNodes[selected];if(!n)return;
  // Returning to an earlier field and restoring the displayed wording must
  // drop its draft too, not resurrect it when another line is committed.
  const k=n.dataset.liveText;
  if(value.value===n.textContent){
   if(Object.hasOwn(all[index].edits||{},k))stagedEdits[k]=value.value;else delete stagedEdits[k]
  }else stagedEdits[k]=value.value;
 }
 function historyMove(redo){
  const pop=redo?later:prior,push=redo?prior:later;
  if(!pop.length){notice(redo?'没有可重做的修改。':'还没有应用过修改。');return}
  if(edit.open&&changed()){problem.textContent='请先应用或取消本次修改。';return}
  if(edit.open)edit.close();
  if(anim)stop();
  const tx=pop.pop();push.push(tx);commit(tx,redo);
  if(at!==tx.at)go(tx.at);notice(redo?'已重做上次修改。':'已撤回上次修改。')
 }
 function commit(tx,next){
  for(const change of tx.list){
   const i=change.i,p=all[i],v=next?change.to:change.from;
   p.notes=v.notes;if(Object.keys(v.edits).length)p.edits={...v.edits};else delete p.edits;
   if(roots.has(i))reflow(p,roots.get(i))
  }
  dirty=SAVE()!==checkpoint;control();stable()
 }
 function targets(n){
  const card=n.closest('[data-record-id]'),list=[[index,n]];
  if(!card)return list;
  const id=card.dataset.recordId,part=n.dataset.ticketPart;
  for(const j of [index-1,index]){
    const cut=data.cuts[j];if(cut?.type!=='count'||!cut.units.some(u=>u.id===id))continue;
    const other=j===index?j+1:j;
    const peer=editions.get(root(other)).find(x=>x.closest('[data-record-id]')?.dataset.recordId===id&&x.dataset.ticketPart===part);
    if(peer)list.push([other,peer])
  }
  return list
 }
 function apply(){
  rememberText();const tx={at,list:[]};
  const plan=i=>{
   let existing=tx.list.find(t=>t.i===i);
   if(!existing){existing={i,from:clipEdits(all[i]),to:clipEdits(all[i])};tx.list.push(existing)}
   return existing.to
  };
  plan(index).notes=noteValue.value.trim()?noteValue.value:'';
  for(const n of textNodes){
   const k=n.dataset.liveText,v=stagedEdits[k];if(v===undefined||v===n.textContent)continue;
   const card=n.closest('[data-record-id]'),old=sourceInk.get(n);
   const invalid=help=>{
    selected=textNodes.indexOf(n);select.value=String(selected);activeNode();problem.textContent=help;
    value.focus();problem.scrollIntoView({block:'nearest'});return false
   };
   if(!v.trim()||/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(v))return invalid('画面文字需要有内容，不能换行。多行说明请写进讲稿。');
   if(card){
    const limit=n.dataset.ticketPart==='title'?18:34;
    if(Array.from(v).length>limit)return invalid(card.dataset.recordId+' 这行最多 '+limit+' 字。请缩短，或把补充说明移到讲稿。')
   }else{
    const size=lineSize(n,v,old.sz);
    if((n.dataset.inkWidth&&size<Math.min(old.sz,Math.max(21,old.sz*.66)))||(!n.dataset.inkWidth&&glyphMeter(v)>Math.max(10,glyphMeter(old.text)*1.32)))
     return invalid('这一行放不下，保留原画面。请缩短，或把补充说明移到讲稿。')
   }
   for(const [i,el]of targets(n)){
    const changes=plan(i).edits,ordinal=el.dataset.liveText;
    if(v===sourceInk.get(el).text)delete changes[ordinal];else changes[ordinal]=v
   }
  }
  tx.list=tx.list.filter(t=>JSON.stringify(t.from)!==JSON.stringify(t.to));
  edit.close();select.replaceChildren();
  if(tx.list.length){
   prior.push(tx);if(prior.length>80)prior.shift();later.length=0;commit(tx,true);
   notice(tx.list.length>1?'已同步原单和点算票。':'修改已应用。')
  }
  return true
 }
 select.onchange=e=>{rememberText();selected=+e.target.value;activeNode()};
 value.oninput=noteValue.oninput=writeNote;
 act('apply').onclick=apply;act('save').onclick=()=>{if(apply())save()};act('close-edit').onclick=closeIntent;act('edit').onclick=openEdit;
 act('undo').onclick=()=>historyMove(false);act('redo').onclick=()=>historyMove(true);
 act('discard').onclick=()=>edit.close();act('keep').onclick=()=>{discard.hidden=true;value.focus()};
 edit.addEventListener('cancel',e=>{e.preventDefault();closeIntent()});

 act('material').onclick=()=>{holdReading();const m=all[index].material;if(!m)return;by('material-title').textContent=m.label;by('material-text').value=m.text;by('material-status').textContent='';mat.showModal();};
 act('close-material').onclick=()=>mat.close();
 act('copy-material').onclick=async()=>{const box=by('material-text');try{await navigator.clipboard.writeText(box.value);by('material-status').textContent='已复制';}catch{box.focus();box.select();let copied=false;try{copied=document.execCommand('copy')}catch{}by('material-status').textContent=copied?'已复制':'内容已选中，请手动复制。';}};
 act('notes').onclick=()=>{holdReading();notes.showModal()};act('close-notes').onclick=()=>notes.close();
 act('next').onclick=next;act('prev').onclick=prev;
 async function full(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else notice('请使用系统全屏或横屏放映');}catch{notice('浏览器未允许全屏');}}
 act('full').onclick=full;
 window.addEventListener('keydown',e=>{if(e.defaultPrevented||e.isComposing||e.altKey)return;const k=e.key.toLowerCase();
  if(typeof proof!=='undefined'&&proof.open){
   if(['escape','i','arrowleft','arrowright'].includes(k))e.preventDefault();
   if(k==='escape'||k==='i')proof.close();else if(k==='arrowleft')act('proof-back').click();else if(k==='arrowright')act('proof-more').click();
   return
  }
  if(k==='escape'&&(edit.open||notes.open||mat.open)){e.preventDefault();dialogClose();return;}
  if((e.metaKey||e.ctrlKey)&&k==='s'){e.preventDefault();if(!edit.open||apply())save();return;}
  if(e.metaKey||e.ctrlKey){
   if(!edit.open&&!notes.open&&!mat.open&&(k==='z'||k==='y')){e.preventDefault();historyMove(e.shiftKey||k==='y')}
   return;
  }
  if(edit.open)return;if(mat.open){if(k==='h'){e.preventDefault();mat.close()}return;}if(notes.open){if(k==='n'){e.preventDefault();notes.close()}return;}
  if(e.target?.id==='live-reading'&&['arrowup','arrowdown','pageup','pagedown',' '].includes(k))return;
  if(k===' '&&e.target.closest?.('button'))return;
  if(['arrowright','arrowdown',' ','arrowleft','arrowup','pagedown','pageup','home','end','n','e','f','h','b'].includes(k))e.preventDefault();
  if(k==='arrowright'||k==='arrowdown'||k===' '&&!e.shiftKey)next();else if(k==='arrowleft'||k==='arrowup'||k===' '&&e.shiftKey)prev();
  else if(k==='pagedown')jumpPage(1);else if(k==='pageup')jumpPage(-1);else if(k==='home')go(0);else if(k==='end')go(beats.length-1);
  else if(!e.repeat){if(k==='i'&&originals.length){e.preventDefault();openSource()}if(k==='n')act('notes').click();if(k==='e')openEdit();if(k==='f')void full();if(k==='h'&&!act('material').hidden)act('material').click();if(k==='b')document.body.classList.toggle('clean');}
 });
 let touch=null;by('theatre').addEventListener('touchstart',e=>{touch=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;},{passive:true});
 by('theatre').addEventListener('touchend',e=>{if(!touch||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-touch[0],dy=e.changedTouches[0].clientY-touch[1];touch=null;if(Math.abs(dx)>50&&Math.abs(dx)>1.6*Math.abs(dy))(dx<0?next:prev)();},{passive:true});
 by('theatre').addEventListener('touchcancel',()=>touch=null,{passive:true});
 window.addEventListener('hashchange',()=>{
  dialogClose();
  if(edit.open){control();return}
  go(fromHash(),false,false);
 });
 media.addEventListener?.('change',()=>{if(media.matches&&anim)stop()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&anim)stop()});
 window.addEventListener('beforeunload',e=>{if(dirty||edit.open&&changed()){e.preventDefault();e.returnValue='';}});
 window.__deck=Object.freeze({steps:beats.length,go:n=>go(n),settle:()=>{if(anim)stop();return Promise.all([document.fonts.ready,...Array.from(document.images).map(i=>i.decode().catch(()=>{}))]);}});
 window.WinterPerformance=Object.freeze({state,go:(i,s=0)=>{if(Number.isFinite(i)&&Number.isFinite(s)){const j=clip(Math.trunc(i),0,all.length-1);go(starts[j]+clip(Math.trunc(s),0,all[j].steps.length-1));}},next,prev,settle:()=>{if(anim)stop();},serialize});
 go(fromHash(),false);
})();
