(() => {
  'use strict';
  const by=id=>document.getElementById(id), data=JSON.parse(by('objects-data').textContent), cards=data.cards;
  const embedded=window.self!==window.top||/(?:^\?|&)embed=1(?:&|$)/.test(location.search||'');
  const scene=window.WinterObjectsScene.mount(by('object-art'),data);
  const stops=data.mode==='combined'?[0,1,2,3,4,5]:data.mode==='cardset'?[0,1,5]:[2,3,4];
  const names=['卡组总览','抽出这张卡','原件全貌','局部定位','退回全貌','原卡归位'];
  const first=stops[0],last=stops[stops.length-1],isDoc=data.mode==='document';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'),portrait=matchMedia('(max-aspect-ratio: 1/1)');
  const hashState=()=>{const m=!embedded&&/^#(\d+)\.(\d+)$/.exec(location.hash);return m&&cards[+m[1]-1]&&stops.includes(+m[2]-1)?[+m[1]-1,+m[2]-1]:[Math.max(0,cards.findIndex(c=>c.id===data.defaultCard)),first];};
  let [card,stage]=hashState(),pos=stage,handle=0,motion=null,shown='',settlers=[];
  const unavailable=new Set();
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),fmt=n=>String(n).padStart(2,'0');
  const indexAt=p=>{if(data.mode==='cardset'&&p>1)return 1+(p-1)/4;return p-first;};
  // Base the caption on what is visible, never on the requested direction.
  const visibleStep=p=>data.mode==='cardset'?(p<.72?0:p<4.985?1:5):
    p<.72?0:p<1.9?1:p<2.82?2:p<3.85?3:p<4.985?4:5;
  const state=()=>({card,cardId:cards[card].id,index:stops.indexOf(stage),count:stops.length,stage,stageName:names[stage],position:pos,stages:[...stops],animating:motion!==null,mode:data.mode});
  function hash(){if(embedded)return;const h='#'+(card+1)+'.'+(stage+1);if(location.hash!==h)try{history.replaceState(null,'',h)}catch{/* embedded srcdoc may not own a navigable history URL */}}
  const hasSheet=st=>st>=2&&st<=4;
  const labelFor=(s,c)=>{
    if(s===0)return '已选 · '+c.title;
    if(s===1)return c.image?c.title:c.kicker;
    if(s===2)return '原件 · '+c.source.label;
    if(s===3)return c.focus.label;
    if(s===4)return c.focus.label+' · '+c.source.label;
    return '刚核对 · '+c.title;
  };
  function noteFor(st,c){
    if(unavailable.has(c.id))return '缺少“'+c.title+'”的清晰图像，暂不作判断。请更换原件后重新生成。';
    if(st===0)return data.question;
    if(st===1)return c.image?c.summary:data.question;
    if(st===2){
      // A one-record version of a card collection has no cards to pick.
      // Keep the unedited opening in the source sheet, not a broken command.
      if(isDoc)return /(?:选|抽|点|换|挑).{0,5}卡/.test(data.question)?c.summary:data.question;
      return c.summary;
    }
    if(st===3||st===4)return c.focus.note;
    return data.mode==='cardset'?data.question:c.focus.note;
  }
  const fitTitle=()=>{by('paper-head').dataset.dense=String([...data.title].length>25)};
  function reflect(force=false){
    // A conclusion should not arrive before its evidence. On the way back
    // the same note stays in place until the source has been returned.
    const st=visibleStep(pos);
    const c=cards[card],k=by('pick'),sig=card+'.'+st+'.'+stage+'.'+!!motion;
    by('prev').disabled=embedded||stage===first;by('next').disabled=embedded||stage===last;
    const target=String(stops.indexOf(stage));
    if(by('frame').dataset.stop!==target)by('frame').dataset.stop=target;
    k.disabled=isDoc||!!motion||![0,5].includes(stage);
    k.title=k.disabled&&!isDoc?'回到总览再换卡':'选择要核对的记录';
    k.value=String(card);
    by('home').hidden=isDoc||[0,5].includes(stage);by('home').disabled=!!motion;
    if(sig===shown&&!force)return;shown=sig;
    const note=noteFor(st,c),label=unavailable.has(c.id)?'原件未显示':labelFor(st,c),sheet=hasSheet(st);
    by('paper-caption').dataset.detail=String(st===3||st===4);
    by('paper-caption').dataset.long=String([...note].length>49);
    by('cap-label').textContent=label;
    by('cap-text').textContent=note;
    by('cursor').textContent=fmt(stops.indexOf(stage)+1)+' / '+fmt(stops.length);
    by('screen-index').textContent=isDoc?(st===3?'局部':'全图'):(sheet||st===1)&&!portrait.matches&&[...c.kicker].length<17?c.kicker+'　'+fmt(card+1)+' / '+fmt(cards.length):fmt(card+1)+' / '+fmt(cards.length);
    by('screen-index').title=names[st];
    const local=!!c.source&&(!!c.source.record||c.source.url?.startsWith('随包原件：'));
    const source=by('source'),lic=by('license');
    if(!c.source||local||embedded)source.removeAttribute('href');else source.href=c.source.url;
    if(c.source){source.title=c.source.label;source.setAttribute('aria-label','查看原件出处：'+c.source.label)}
    by('source-wrap').hidden=!c.source;
    // Provide an in-page inspection first. A local archive note is never a URL.
    source.hidden=true;by('credit-open').hidden=!c.source;
    lic.hidden=true;lic.removeAttribute('href');
    by('frame').setAttribute('aria-label',data.title+'；'+label+'；'+note);
    by('object-art').dataset.stage=String(st);
    by('object-art').dataset.choose=String(!isDoc&&!motion&&(stage===0||stage===5));
    by('object-art').dataset.inspect=String(!motion&&sheet&&!unavailable.has(c.id));
    by('frame').dataset.moving=String(!!motion);
    by('theatre').title=sheet?(st===3?'点原件回到全图':'点原件看标出的位置'):'';
    for(const node of by('object-art').querySelectorAll?.('[data-card-id]')||[]){
      const id=node.dataset.cardId,active=c.id===id,eligible=!motion&&(!isDoc&&(stage===0||stage===5)||active&&hasSheet(stage)&&!unavailable.has(id));
      node.setAttribute('role',eligible?'button':'group');
      node.setAttribute('tabindex',eligible?'0':'-1');
      node.setAttribute('aria-hidden',String(sheet&&!active));
      if(eligible)node.setAttribute('aria-label',sheet?(st===3?'回到全图':'看局部')+'：'+c.title:'抽出：'+cards.find(x=>x.id===id).title);
      else node.setAttribute('aria-label',cards.find(x=>x.id===id).title)
    }
  }
  function draw(){
    // Re-lay out the SAME nodes, rather than shrinking an entire desktop
    // spread into a sliver or slicing off the note beside the original.
    const narrow=portrait.matches,f=by('frame'),vb=narrow?'0 0 720 900':'0 145 1600 650';
    if(f.getAttribute('viewBox')!==vb)f.setAttribute('viewBox',vb);
    scene.render(card,pos,narrow);
    reflect();
  }
  function wake(){const wait=settlers;settlers=[];for(const r of wait)r(state());}
  function finish(){if(handle)cancelAnimationFrame(handle);handle=0;motion=null;pos=stage;draw();wake();return state();}
  function tick(now){const m=motion;if(!m)return;const f=clamp((now-m.time)/m.ms,0,1);
    // Non-adjacent direct seeks keep the same continuous path and the same DOM nodes.
    pos=m.start+(stage-m.start)*f;
    if(f>=1){finish();return;}draw();handle=requestAnimationFrame(tick);
  }
  function go(s,options={}){
    if(!Number.isInteger(s)||!stops.includes(s))return false;
    if(by('credit').open)by('credit').close();
    const previous=stage;stage=s;if(options.hash!==false)hash();
    if(options.immediate||reduce.matches||Math.abs(pos-s)<.00001){finish();return true;}
    if(previous===s&&motion)return true;
    if(handle)cancelAnimationFrame(handle);
    const ordDelta=Math.abs(indexAt(stage)-indexAt(pos));
    const time=performance.now();motion={time,start:pos,ms:Math.max(120,Math.min(2850,ordDelta*(stage===3||previous===3?1560:stage===5&&data.mode==='combined'?1620:stage===1?1190:1180)))};
    reflect();handle=requestAnimationFrame(tick);return true;
  }
  // Selecting a different record is an editorial seek, never an in-flight clone.
  // On-stage UI offers this only at a settled home slot; API seeks also reset to that slot.
  function select(n,opts={}){if(!Number.isInteger(n)||!cards[n])return false;if(n===card&&!opts.reset)return true;
    if(by('credit').open)by('credit').close();
    if(handle)cancelAnimationFrame(handle);handle=0;motion=null;card=n;stage=first;pos=first;draw();wake();if(opts.hash!==false)hash();return true;}
  const step=d=>{const i=stops.indexOf(stage),next=stops[i+d];if(next!==undefined)go(next);};
  function fit(){fitTitle();draw();reflect(true)}
  const canPick=()=>!motion&&(stage===0||stage===5)&&!isDoc;
  by('object-art').addEventListener('wd-unavailable',e=>{
    unavailable.add(e.detail);reflect(true);
  });
  function act(g){
    if(!g||motion)return;
    if(canPick()){
      const i=cards.findIndex(c=>c.id===g.dataset.cardId);
      if(i>=0){select(i,{reset:true});go(1)}
    }else if(hasSheet(stage)&&g.dataset.cardId===cards[card].id&&!unavailable.has(g.dataset.cardId))go(stage===3?4:3);
  }
  let lastSwipe=-Infinity;
  by('object-art').addEventListener('click',e=>{
    if(performance.now()-lastSwipe<260)return;
    act(e.target.closest?.('[data-card-id]'))
  });
  by('object-art').addEventListener('keydown',e=>{
    if(e.key!=='Enter'&&e.key!==' ')return;
    e.preventDefault();if(!e.repeat)act(e.target.closest?.('[data-card-id]'))
  });
  by('pick').onchange=e=>{if(canPick())select(+e.target.value,{reset:true});e.target.blur();};
  const fullscreen=async()=>{if(embedded)return;try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{/* host may disable fullscreen */}};
  if(embedded){
    for(const id of ['prev','next','full','cursor']){by(id).hidden=true;by(id).disabled=true;}
    document.documentElement.dataset.objectInset='true';
  }else{
    by('prev').onclick=()=>step(-1);by('next').onclick=()=>step(1);by('full').onclick=fullscreen;
  }
    // A sandboxed parent need not grant popups or network access just to inspect provenance.
  by('home').onclick=()=>go(first,{immediate:true});
  by('credit-open').onclick=()=>{
    const record=cards[card],c=record.source;if(!c)return;
    by('credit-title').textContent=c.label;
    by('credit-name').textContent=record.title;
    by('credit-image').textContent=record.image?.alt||record.summary;
    by('credit-question').textContent=data.question;
    by('credit-question').hidden=record.summary===data.question;
    by('credit-url').textContent=c.record||c.url;
    by('credit-license').textContent=c.license?c.license+' · '+c.licenseUrl:'';
    by('credit-license').hidden=!c.license;
    const src=by('source'),lic=by('license');
    src.hidden=embedded||!/^https?:\/\//i.test(c.url||'');
    if(!src.hidden)src.href=c.url;else src.removeAttribute('href');
    lic.hidden=embedded||!c.licenseUrl;
    if(!lic.hidden)lic.href=c.licenseUrl;else lic.removeAttribute('href');
    by('credit').showModal();by('credit').scrollTop=0;
  };
  by('credit-close').onclick=()=>by('credit').close();
  by('credit').addEventListener('click',e=>{
    if(e.target!==by('credit'))return;
    const r=by('credit').getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)by('credit').close();
  });
  document.addEventListener('keydown',e=>{
    if(by('credit').open||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    if(e.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=dialog]'))return;
    const k=e.key, key=k.toLowerCase();
    if(['ArrowRight','ArrowDown','PageDown',' '].includes(k)&&!(k===' '&&e.target.closest?.('button,a'))) {e.preventDefault();if(!e.repeat)step(1);}
    else if(['ArrowLeft','ArrowUp','PageUp'].includes(k)){e.preventDefault();if(!e.repeat)step(-1);}
    else if(k==='Home'||k==='End'){e.preventDefault();go(k==='Home'?first:last,{immediate:true});}
    else if(!embedded&&key==='f'){e.preventDefault();fullscreen();}
    else if(!embedded&&key==='b'){e.preventDefault();document.body.classList.toggle('clean');}
  });
  let start=null;by('theatre').addEventListener('pointerdown',e=>{if(e.isPrimary&&e.pointerType==='touch')start=[e.clientX,e.clientY];});
  by('theatre').addEventListener('pointerup',e=>{if(!start)return;const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;if(Math.abs(dx)>48&&Math.abs(dx)>1.7*Math.abs(dy)){lastSwipe=performance.now();step(dx<0?1:-1)}});
  by('theatre').addEventListener('pointercancel',()=>{start=null;});
  const listen=(q,f)=>q.addEventListener?q.addEventListener('change',f):q.addListener(f);
  listen(reduce,()=>{if(reduce.matches)finish()});listen(portrait,fit);
  if(!embedded)addEventListener('hashchange',()=>{const [n,s]=hashState();select(n,{hash:false});go(s,{immediate:true,hash:false})});
  document.title=data.title;by('screen-title').textContent=data.title;
  by('screen-context').textContent=data.context;
  cards.forEach((c,i)=>by('pick').add(new Option(fmt(i+1)+'　'+c.title,String(i))));by('pick-label').hidden=isDoc;
  if(isDoc){by('pick-label').style.display='none';}
  fit();hash();document.fonts?.ready.then(fit);
  // Legacy API uses physical poses (cardset 0/1/5, document 2/3/4). Edition uses dense ordinals.
  function goIndex(i,options={}){
    if(!Number.isInteger(i)||i<0||i>=stops.length)return false;
    const jump=Math.abs(i-stops.indexOf(stage))>1;
    return go(stops[i],{immediate:jump||!!options?.immediate});
  }
  window.WinterScene=Object.freeze({get index(){return stops.indexOf(stage);},get state(){return state()},count:stops.length,go:goIndex});
  window.WinterObjects=Object.freeze({go,select,state,settle:()=>motion?new Promise(r=>settlers.push(r)):Promise.resolve(state())});
  window.__deck=Object.freeze({go:i=>go(stops[i],{immediate:true}),state,settle:finish,stepCount:stops.length});
})();
