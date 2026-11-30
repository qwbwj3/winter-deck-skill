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
 function root(i){
  if(roots.has(i))return roots.get(i);
  const p=all[i],doc=new DOMParser().parseFromString('<svg xmlns="'+NS+'">'+p.art+'</svg>','image/svg+xml');
  if(doc.querySelector('parsererror'))throw Error('无效的原生画面：'+p.title);
  const g=document.createElementNS(NS,'g');g.setAttribute('data-page',p.id);g.dataset.index=String(i);g.style.display='none';
  for(const n of arr(doc.documentElement.children))g.append(document.importNode(n,true));
  scenes.append(g);roots.set(i,g);
  for(const layout of p.layouts){
   const fn=window.WinterLiveLayouts[layout.type];if(typeof fn!=='function')throw Error('缺少版式：'+layout.type);
   fn({svg,root:g,page:p,layout,object});
  }
  for(const k of p.fixedTextKeys||[])object(g,k)?.setAttribute('data-live-fixed','');
  // Stable after all declarative layouts have replaced their source placeholder.
  const leaf=arr(g.querySelectorAll('text,tspan')).filter(n=>!n.closest('[data-live-fixed],defs')&&!n.children.length&&n.textContent.trim());
  if(leaf.length!==p.editableCount)throw Error('原生文字槽位与制作稿不一致：'+p.id+' '+leaf.length+'/'+p.editableCount);
  leaf.forEach((n,k)=>{n.dataset.liveText=String(k);if(Object.hasOwn(p.edits||{},k))n.textContent=p.edits[k];});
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
  svg.dataset.scene=String(index+1);svg.dataset.step=String(step+1);svg.dataset.phase='rest';layer.replaceChildren();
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
  const a=anim={lo,fr,tr,shot,direction:forward?1:-1,duration:cut.durationMs||1100,time:performance.now(),origin:forward?0:1,t:forward?0:1,raf:0};
  svg.dataset.phase='shot';svg.dataset.shot=cut.type;
  try{frame(a,a.t);a.raf=requestAnimationFrame(tick);}catch(err){console.error(err);stop();}
 }
 function control(syncHash=true){
  const p=all[index],n=p.steps.length;act('material').hidden=!p.material;document.title=data.title;by('display-title').textContent=data.title;
  by('live-cursor').textContent=(index+1)+' / '+all.length+(n>1?'　·　'+(step+1)+'/'+n:'');
  svg.setAttribute('aria-label','第'+(index+1)+'页：'+p.title+'；'+p.steps[step].label);
  act('prev').disabled=at===0;act('next').disabled=at===beats.length-1;
  by('notes-at').textContent=(index+1)+' / '+all.length+'　'+p.title+'　·　'+p.steps[step].label;
  by('notes-page').textContent=p.notes||p.point;by('notes-step').textContent=p.steps[step].notes||'';
  svg.dataset.scene=String(index+1);svg.dataset.step=String(step+1);
  if(syncHash){const h='#'+(index+1)+'.'+(step+1);if(location.hash!==h)try{history.replaceState(null,'',h)}catch{location.hash=h;}}
 }
 function go(n,move=false,syncHash=true){
  if(!Number.isFinite(n))return;
  const target=clip(Math.trunc(n),0,beats.length-1),previous=at,oi=index,os=step;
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
 function dialogClose(){if(notes.open)notes.close();if(edit.open)edit.close();if(mat.open)mat.close();}
 function serialize(){
  const out=document.implementation.createHTMLDocument(data.title);out.documentElement.lang='zh-CN';
  out.head.insertAdjacentHTML('afterbegin','<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">');
  const csp=document.head.querySelector('meta[http-equiv]');if(csp)out.head.prepend(out.importNode(csp,true));out.head.append(out.importNode(by('live-css'),true));
  const theatre=out.importNode(by('theatre'),true),sv=theatre.querySelector('svg');sv.querySelector('#live-scenes').replaceChildren();sv.querySelector('#shot-layer').replaceChildren();for(const k of [...sv.attributes].map(a=>a.name))if(k.startsWith('data-'))sv.removeAttribute(k);out.body.append(theatre);
  for(const id of ['desk','live-notes','live-material','live-edit','live-notice','live-data','live-code']){const n=out.importNode(by(id),true);
   if(id==='live-data')n.textContent=safeJSON(data);
   if(id==='live-edit'||id==='live-notes'||id==='live-material')n.removeAttribute('open');
   if(id==='live-notice')n.textContent='';if(id==='live-edit'){n.querySelector('select')?.replaceChildren();n.querySelectorAll('textarea').forEach(t=>t.textContent='');}
   out.body.append(n);
  }
  return '<!doctype html>\n'+out.documentElement.outerHTML;
 }
 function save(){const blob=new Blob([serialize()],{type:'text/html;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(data.title.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').slice(0,100)||'Winter Deck')+'.html';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);dirty=false;notice('已请求保存独立 HTML 副本');}
 let textNodes=[],selected=-1;
 function openEdit(){stop();const p=all[index],g=root(index);stagedEdits={...p.edits};textNodes=arr(g.querySelectorAll('[data-live-text]')).filter(n=>!n.closest('defs'));const select=by('live-text-select');select.replaceChildren();
  textNodes.forEach((n,k)=>select.add(new Option(n.textContent.slice(0,70),String(k))));
  selected=textNodes.length?0:-1;by('live-text-value').disabled=selected<0;by('live-text-value').value=textNodes[0]?.textContent||'';
  by('live-notes-value').value=p.notes;edit.showModal();
 }
 function rememberText(){const n=textNodes[selected];if(n&&by('live-text-value').value!==n.textContent)stagedEdits[n.dataset.liveText]=by('live-text-value').value;}
 function apply(){rememberText();const p=all[index];for(const n of textNodes)if(Object.hasOwn(stagedEdits,n.dataset.liveText))n.textContent=stagedEdits[n.dataset.liveText];
  p.edits=stagedEdits;p.notes=by('live-notes-value').value;by('live-text-select').replaceChildren();edit.close();dirty=true;control();stable();}
 by('live-text-select').onchange=e=>{rememberText();selected=+e.target.value;const n=textNodes[selected];by('live-text-value').value=stagedEdits[n.dataset.liveText]??n.textContent;};
 act('apply').onclick=apply;act('save').onclick=()=>{apply();save();};act('close-edit').onclick=()=>edit.close();act('edit').onclick=openEdit;
 act('material').onclick=()=>{const m=all[index].material;if(!m)return;if(anim)stop();by('material-title').textContent=m.label;by('material-text').value=m.text;by('material-status').textContent='';mat.showModal();};
 act('close-material').onclick=()=>mat.close();
 act('copy-material').onclick=async()=>{const box=by('material-text');try{await navigator.clipboard.writeText(box.value);by('material-status').textContent='已复制';}catch{box.focus();box.select();let copied=false;try{copied=document.execCommand('copy')}catch{}by('material-status').textContent=copied?'已复制':'内容已选中，请手动复制。';}};
 act('notes').onclick=()=>{if(anim)stop();notes.showModal()};act('close-notes').onclick=()=>notes.close();
 act('next').onclick=next;act('prev').onclick=prev;
 async function full(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else notice('请使用系统全屏或横屏放映');}catch{notice('浏览器未允许全屏');}}
 act('full').onclick=full;
 window.addEventListener('keydown',e=>{if(e.defaultPrevented||e.isComposing||e.altKey)return;const k=e.key.toLowerCase();
  if(k==='escape'&&(edit.open||notes.open||mat.open)){e.preventDefault();dialogClose();return;}
  if((e.metaKey||e.ctrlKey)&&k==='s'){e.preventDefault();if(edit.open)apply();save();return;}if(e.metaKey||e.ctrlKey)return;
  if(edit.open)return;if(mat.open){if(k==='h'){e.preventDefault();mat.close()}return;}if(notes.open){if(k==='n'){e.preventDefault();notes.close()}return;}
  if(k===' '&&e.target.closest?.('button'))return;
  if(['arrowright','arrowdown',' ','arrowleft','arrowup','pagedown','pageup','home','end','n','e','f','h','b'].includes(k))e.preventDefault();
  if(k==='arrowright'||k==='arrowdown'||k===' '&&!e.shiftKey)next();else if(k==='arrowleft'||k==='arrowup'||k===' '&&e.shiftKey)prev();
  else if(k==='pagedown')jumpPage(1);else if(k==='pageup')jumpPage(-1);else if(k==='home')go(0);else if(k==='end')go(beats.length-1);
  else if(!e.repeat){if(k==='n')act('notes').click();if(k==='e')openEdit();if(k==='f')void full();if(k==='h'&&all[index].material)act('material').click();if(k==='b')document.body.classList.toggle('clean');}
 });
 let touch=null;by('theatre').addEventListener('touchstart',e=>{touch=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;},{passive:true});
 by('theatre').addEventListener('touchend',e=>{if(!touch||!e.changedTouches.length)return;const dx=e.changedTouches[0].clientX-touch[0],dy=e.changedTouches[0].clientY-touch[1];touch=null;if(Math.abs(dx)>50&&Math.abs(dx)>1.6*Math.abs(dy))(dx<0?next:prev)();},{passive:true});
 by('theatre').addEventListener('touchcancel',()=>touch=null,{passive:true});
 window.addEventListener('hashchange',()=>{dialogClose();go(fromHash(),false,false);});
 media.addEventListener?.('change',()=>{if(media.matches&&anim)stop()});document.addEventListener('visibilitychange',()=>{if(document.hidden&&anim)stop()});
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
 window.__deck=Object.freeze({steps:beats.length,go:n=>go(n),settle:()=>{if(anim)stop();return Promise.all(Array.from(document.images).map(i=>i.decode().catch(()=>{})));}});
 window.WinterPerformance=Object.freeze({state,go:(i,s=0)=>{if(Number.isFinite(i)&&Number.isFinite(s)){const j=clip(Math.trunc(i),0,all.length-1);go(starts[j]+clip(Math.trunc(s),0,all[j].steps.length-1));}},next,prev,settle:()=>{if(anim)stop();},serialize});
 go(fromHash(),false);
})();
