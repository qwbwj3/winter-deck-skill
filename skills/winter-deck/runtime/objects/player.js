(() => {
  'use strict';
  const by=id=>document.getElementById(id), data=JSON.parse(by('objects-data').textContent), cards=data.cards;
  const scene=window.WinterObjectsScene.mount(by('object-art'),data);
  const stops=data.mode==='combined'?[0,1,2,3,4,5]:data.mode==='cardset'?[0,1,5]:[2,3,4];
  const names=['卡组总览','抽出这张卡','原件全貌','局部定位','退回全貌','原卡归位'];
  const first=stops[0],last=stops[stops.length-1],isDoc=data.mode==='document';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)'),portrait=matchMedia('(max-aspect-ratio: 4/5)');
  const hashState=()=>{const m=/^#(\d+)\.(\d+)$/.exec(location.hash);return m&&cards[+m[1]-1]&&stops.includes(+m[2]-1)?[+m[1]-1,+m[2]-1]:[Math.max(0,cards.findIndex(c=>c.id===data.defaultCard)),first];};
  let [card,stage]=hashState(),pos=stage,handle=0,motion=null,shown='',settlers=[];
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),fmt=n=>String(n).padStart(2,'0');
  const indexAt=p=>{if(data.mode==='cardset'&&p>1)return 1+(p-1)/4;return p-first;};
  const nearest=p=>stops[clamp(Math.round(indexAt(p)),0,stops.length-1)];
  const state=()=>({card,cardId:cards[card].id,stage,stageName:names[stage],position:pos,stages:[...stops],animating:motion!==null,mode:data.mode});
  function hash(){const h='#'+(card+1)+'.'+(stage+1);if(location.hash!==h)try{history.replaceState(null,'',h)}catch{/* embedded srcdoc may not own a navigable history URL */}}
  function fitText(el,px,width){el.style.fontSize=px+'px';const len=el.getComputedTextLength?el.getComputedTextLength():0;if(len>width)el.style.fontSize=Math.max(1,px*width/len)+'px';}
  function reflect(force=false){
    const st=nearest(pos),sig=card+'.'+st, c=cards[card],k=by('pick');
    by('prev').disabled=stage===first;by('next').disabled=stage===last;
    k.disabled=isDoc||motion!==null||![0,5].includes(stage);k.title=k.disabled&&!isDoc?'归位后可选择其它卡':'选择要抽出的卡';
    k.value=String(card);if(sig===shown&&!force)return;shown=sig;
    const note=st===0?data.question:st===1?(data.mode==='cardset'&&!c.image?data.question:c.summary):st===2?(isDoc?data.question:c.image.alt):st===3?c.focus.note:st===4?(isDoc?'回到整份原件，可再次定位同一区域。':c.image.alt):'已放回第 '+(card+1)+' 个卡位，卡组顺序不变。';
    const label=(st>=2&&st<=4&&c.source)?names[st]+'　/　'+c.source.label:names[st];
    by('cap-label').textContent=by('mobile-stage').textContent=label;
    by('cap-text').textContent=by('mobile-note').textContent=note;
    fitText(by('cap-text'),32,1468);fitText(by('cap-label'),21,1468);
    by('cursor').textContent=fmt(stops.indexOf(st)+1)+' / '+fmt(stops.length);
    by('screen-index').textContent=isDoc?'原件 01':'卡 '+fmt(card+1)+' / '+fmt(cards.length);
    if(c.source){by('source').href=c.source.url;by('source').title=c.source.label;by('source').setAttribute('aria-label','查看原件出处：'+c.source.label);}
    by('source-wrap').hidden=!c.source;
    const lic=by('license');lic.hidden=!c.source?.licenseUrl;
    if(c.source?.licenseUrl){lic.href=c.source.licenseUrl;lic.title=c.source.license;lic.setAttribute('aria-label','查看许可：'+c.source.license);}else{lic.removeAttribute('href');}
    by('frame').setAttribute('aria-label',data.title+'；'+names[st]+'；'+note);by('object-art').dataset.stage=String(st);
  }
  // In portrait the header/caption reflow outside SVG. When the original opens,
  // the very same clipped image becomes the reading area; do not create a mobile clone.
  // Keep the entire index in view during the actual pluck and drop motions.
  function fitArt(){
    const frame=by('frame'), art=by('object-art'),home=[0,141,1600,650];
    let box=portrait.matches?home:[0,0,1600,900];
    if(portrait.matches&&data.mode!=='cardset'){
      const root=art.querySelector('[data-object-scene]'), k=Number(root?.getAttribute('data-expanded'))||0;
      const view=[...art.querySelectorAll('[data-viewport-id]')].find(v=>v.dataset.viewportId===cards[card].id);
      const id=/^url\(#([^)]*)\)$/.exec(view?.getAttribute('clip-path')||'')?.[1];
      const rect=id?by(id)?.querySelector('rect'):null;
      if(k>.001&&rect&&view){
        const r=rect.getBBox(),mat=view.getCTM(),vs=[[r.x,r.y],[r.x+r.width,r.y],[r.x,r.y+r.height],[r.x+r.width,r.y+r.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(mat));
        const xs=vs.map(v=>v.x),ys=vs.map(v=>v.y),x=Math.min(...xs),y=Math.min(...ys),margin=24;
        const dst=[x-margin,y-margin,Math.max(...xs)-x+2*margin,Math.max(...ys)-y+2*margin];
        if(dst.every(Number.isFinite)&&dst[2]>48&&dst[3]>48)box=home.map((v,i)=>v+k*(dst[i]-v));
      }
    }
    const vb=box.map(x=>Math.round(x*100)/100).join(' ');if(frame.getAttribute('viewBox')!==vb)frame.setAttribute('viewBox',vb);
  }
  function draw(){scene.render(card,pos);fitArt();reflect();}
  function wake(){const wait=settlers;settlers=[];for(const r of wait)r(state());}
  function finish(){if(handle)cancelAnimationFrame(handle);handle=0;motion=null;pos=stage;draw();wake();return state();}
  function tick(now){const m=motion;if(!m)return;const f=clamp((now-m.time)/m.ms,0,1);
    // Non-adjacent direct seeks keep the same continuous path and the same DOM nodes.
    pos=m.start+(stage-m.start)*f;
    if(f>=1){finish();return;}draw();handle=requestAnimationFrame(tick);
  }
  function go(s,options={}){
    if(!Number.isInteger(s)||!stops.includes(s))return false;
    const previous=stage;stage=s;if(options.hash!==false)hash();
    if(options.immediate||reduce.matches||Math.abs(pos-s)<.00001){finish();return true;}
    if(previous===s&&motion)return true;
    if(handle)cancelAnimationFrame(handle);
    const ordDelta=Math.abs(indexAt(stage)-indexAt(pos));
    const time=performance.now();motion={time,start:pos,ms:Math.max(120,ordDelta*(stage===3||previous===3?1480:1280))};
    reflect();handle=requestAnimationFrame(tick);return true;
  }
  // Selecting a different record is an editorial seek, never an in-flight clone.
  // On-stage UI offers this only at a settled home slot; API seeks also reset to that slot.
  function select(n,opts={}){if(!Number.isInteger(n)||!cards[n])return false;if(n===card&&!opts.reset)return true;
    if(handle)cancelAnimationFrame(handle);handle=0;motion=null;card=n;stage=first;pos=first;draw();wake();if(opts.hash!==false)hash();return true;}
  const step=d=>{const i=stops.indexOf(stage),next=stops[i+d];if(next!==undefined)go(next);};
  function fit(){fitArt();fitText(by('screen-title'),56,1460);fitText(by('screen-context'),21,1180);reflect(true);}
  const canPick=()=>!motion&&(stage===0||stage===5)&&!isDoc;
  by('object-art').addEventListener('click',e=>{const g=e.target.closest?.('[data-card-id]');if(g&&canPick()){const i=cards.findIndex(c=>c.id===g.dataset.cardId);if(i>=0){select(i,{reset:true});go(1);}}});
  by('pick').onchange=e=>{select(+e.target.value,{reset:true});e.target.blur();};
  by('prev').onclick=()=>step(-1);by('next').onclick=()=>step(1);
  const fullscreen=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{/* host may disable iframe fullscreen */}};
  by('full').onclick=fullscreen;
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    if(e.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=dialog]'))return;
    const k=e.key, key=k.toLowerCase();
    if(['ArrowRight','ArrowDown','PageDown',' '].includes(k)&&!(k===' '&&e.target.closest?.('button,a'))) {e.preventDefault();if(!e.repeat)step(1);}
    else if(['ArrowLeft','ArrowUp','PageUp'].includes(k)){e.preventDefault();if(!e.repeat)step(-1);}
    else if(k==='Home'||k==='End'){e.preventDefault();go(k==='Home'?first:last,{immediate:true});}
    else if(key==='f'){e.preventDefault();fullscreen();}
    else if(key==='b'){e.preventDefault();document.body.classList.toggle('clean');}
  });
  let start=null;by('theatre').addEventListener('pointerdown',e=>{if(e.isPrimary&&e.pointerType==='touch')start=[e.clientX,e.clientY];});
  by('theatre').addEventListener('pointerup',e=>{if(!start)return;const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;if(Math.abs(dx)>48&&Math.abs(dx)>1.7*Math.abs(dy))step(dx<0?1:-1);});
  by('theatre').addEventListener('pointercancel',()=>{start=null;});
  const listen=(q,f)=>q.addEventListener?q.addEventListener('change',f):q.addListener(f);
  listen(reduce,()=>{if(reduce.matches)finish()});listen(portrait,fit);
  addEventListener('hashchange',()=>{const [n,s]=hashState();select(n,{hash:false});go(s,{immediate:true,hash:false})});
  document.title=data.title;by('screen-title').textContent=by('mobile-title').textContent=data.title;
  by('screen-context').textContent=by('mobile-context').textContent=data.context;
  cards.forEach((c,i)=>by('pick').add(new Option(fmt(i+1)+'　'+c.title,String(i))));by('pick-label').hidden=isDoc;
  if(isDoc){by('pick-label').style.display='none';}
  fit();draw();hash();document.fonts?.ready.then(fit);
  window.WinterObjects=Object.freeze({go,select,state,settle:()=>motion?new Promise(r=>settlers.push(r)):Promise.resolve(state())});
  window.__deck=Object.freeze({go:i=>go(stops[i],{immediate:true}),state,settle:finish,stepCount:stops.length});
})();
