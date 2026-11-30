/* Offline match cuts. The travelling surface is a sample of the actual outgoing/incoming
   diagram, evidence pixels or numeric readout. No selector or HTML comes from the deck. */
(() => {
  'use strict';
  const NS='http://www.w3.org/2000/svg', duration={carry:810,inspect:950};
  let live=null,last={active:false,mode:'cut',reason:'initial',from:-1,to:0,id:null};
  const box=r=>({left:r.left,top:r.top,width:r.width,height:r.height});
  const lerp=(a,b,t)=>a+(b-a)*t;
  const tag=(name,cls)=>{const e=document.createElement(name);e.className=cls;return e;};
  const vector=(name,attrs={})=>{const s=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))s.setAttribute(k,v);return s;};
  const good=r=>r&&[r.width,r.height,r.left,r.top].every(Number.isFinite)&&r.width>=3&&r.height>=3;
  function bounds(node,kind){
    if(!(node instanceof SVGElement) && (kind==='detail'||kind==='measure')){
      const range=document.createRange();range.selectNodeContents(node);const text=range.getBoundingClientRect();
      if(good(text))return box(text);
    }
    return box(node.getBoundingClientRect());
  }
  function resolve(root,kind) {
    let node=root.querySelector('[data-camera-anchor="'+kind+'"]')||root.querySelector('[data-camera-fallback="'+kind+'"]');
    if(!node&&kind==='visual')node=root.querySelector('figure,svg,img');
    if(!node&&kind==='detail')node=root.querySelector('h1');
    if(kind==='measure'&&node) node=node.querySelector('.wd-sort-bin-count,.wc-number')||node;
    if(!node)return null;
    const rect=bounds(node,kind);
    if(!good(rect))return null;
    return {node,kind,rect};
  }
  function picture(a) {
    const n=a.node;
    // Use the original unaltered evidence image and exactly the same normalized source
    // rectangle as the live focus frame. Do not transport a thumbnail of the whole slide.
    if(n.classList.contains('wa-proof-focus')){
      const img=n.closest('.wa-proof-plane')?.querySelector('img');
      const f=['left','top','width','height'].map(k=>parseFloat(n.style[k])/100);
      if(img?.getAttribute('src') && f.every(Number.isFinite)&&f[2]>0&&f[3]>0){
        const w=img.naturalWidth||img.clientWidth||1600,h=img.naturalHeight||img.clientHeight||1000;
        const s=vector('svg',{viewBox:[f[0]*w,f[1]*h,f[2]*w,f[3]*h].join(' '),preserveAspectRatio:'xMidYMid meet'});
        s.append(vector('image',{href:img.getAttribute('src'),width:w,height:h,preserveAspectRatio:'none'}));
        s.dataset.capture='evidence-crop';return s;
      }
    }
    if(n instanceof SVGElement){
      let b;try{b=n.getBBox();}catch{}
      if(b&&good({width:b.width,height:b.height,left:b.x,top:b.y})){
        const root=vector('svg',{viewBox:[b.x,b.y,b.width,b.height].join(' '),preserveAspectRatio:'xMidYMid meet'});
        if(n.tagName.toLowerCase()==='svg')root.append(...Array.from(n.children,v=>v.cloneNode(true)));
        else{const clone=n.cloneNode(true);clone.style.transform='none';clone.style.opacity='1';clone.removeAttribute('transform');clone.removeAttribute('data-camera-anchor');root.append(clone);}
        root.dataset.capture='diagram';return root;
      }
    }
    if(n.tagName==='IMG'){
      const img=document.createElement('img');img.src=n.getAttribute('src');img.alt='';img.dataset.capture='image';return img;
    }
    // Re-render the actual HTML slip/readout at its native typographic size before
    // projecting it onto the moving face. CSS custom properties live on the scene,
    // so capture computed paint/layout values while the node is still attached.
    const base=n.getBoundingClientRect(),w=n.offsetWidth||base.width,h=n.offsetHeight||base.height;
    if(!w||!h)return null;
    const sample=vector('svg',{viewBox:[0,0,w,h].join(' '),preserveAspectRatio:'xMidYMid meet'});
    const fo=vector('foreignObject',{x:0,y:0,width:w,height:h});sample.append(fo);
    const props=['box-sizing','display','flex','flex-direction','align-items','align-self','justify-content','gap','color','background-color','background-image','border','border-radius','padding','margin','font-family','font-size','font-style','font-weight','line-height','letter-spacing','white-space','text-align','text-decoration','overflow','max-width'];
    function freeze(src){
      const e=document.createElement('div'),css=getComputedStyle(src);
      for(const k of props)e.style.setProperty(k,css.getPropertyValue(k));
      if(src!==n){e.style.width=src.offsetWidth?src.offsetWidth+'px':'auto';e.style.height=src.offsetHeight?src.offsetHeight+'px':'auto';}
      if(!src.children.length)e.textContent=src.textContent;
      else for(const child of src.childNodes){if(child.nodeType===3)e.append(document.createTextNode(child.textContent));else if(child.nodeType===1)e.append(freeze(child));}
      return e;
    }
    const frozen=freeze(n);Object.assign(frozen.style,{width:w+'px',height:h+'px',position:'absolute',left:'0px',top:'0px',margin:'0px',minWidth:'0px',maxWidth:'none',transform:'none'});
    fo.append(frozen);
    if(a.kind==='measure'||a.kind==='detail'){
      const l=Math.max(0,a.rect.left-base.left),t=Math.max(0,a.rect.top-base.top);
      // n may live in a rotated 3D rig only for visual anchors, never for a readout.
      if(good(a.rect))sample.setAttribute('viewBox',[l,t,a.rect.width,a.rect.height].join(' '));
    }
    sample.dataset.capture=a.kind==='measure'?'measurement':a.kind==='detail'?'text':'record';
    return sample;
  }
  function stampIn(anchor){
    const n=anchor.node.querySelector('[data-record-stamp]');if(!n)return null;
    const rect=box(n.getBoundingClientRect()),mat=n.getScreenCTM?.();if(!good(rect))return null;
    return {key:n.dataset.recordStamp,rect,pic:picture({node:n,kind:'visual'}),angle:mat?Math.atan2(mat.b,mat.a)*180/Math.PI:0};
  }
  function cancel(){
    const x=live;if(!x)return;
    live=null;
    clearTimeout(x.guard);
    x.target?.classList.remove('wd-camera-masked');
    for(const a of x.animations)a.cancel();
    x.layer.remove();
  }
  // Capture the model's current visual state before mounting the next scene.
  function take(host,from,to,oldScene,nextScene,kind,oldStep,nextStep){
    const a0=oldScene?.continuity,b0=nextScene?.continuity,forward=to>from;
    const a=forward?(a0?.exit||a0):a0,b=forward?b0:(b0?.exit||b0);
    const reason=kind || (!a||!b?'not-authored':a.id!==b.id?'different-object':Math.abs(to-from)!==1?'non-adjacent':'');
    let inflight=null,interruptedStamp=null;
    if(live){
      if(!reason && live.id===b.id){
        const p=(live.motion.currentTime||0)/live.length;
        const v=live.flight.querySelector(p<.5?'[data-face="from"]':'[data-face="to"]')?.firstElementChild;
        if(v)inflight={pic:v.cloneNode(true),rect:box(live.flight.getBoundingClientRect())};
        if(live.imprint)interruptedStamp={key:live.imprint.dataset.printedField,rect:box(live.imprint.getBoundingClientRect()),
          pic:live.imprint.firstElementChild.cloneNode(true),angle:-4};
      }cancel();
    }
    last={active:false,mode:'cut',reason:reason||'no-anchor',from,to,id:b?.id||null,progress:1};
    if(reason || typeof Element.prototype.animate!=='function')return null;
    const root=host.firstElementChild;if(!root)return null;
    const anchor=resolve(root,a.anchor);if(!anchor)return null;
    const pic=inflight?.pic || picture(anchor);if(!pic)return null;
    const mode=[oldScene.kind,nextScene.kind].includes('evidence')||[a.anchor,b.anchor].includes('measure')?'inspect':'carry';
    const countPath=a.anchor==='measure'&&b.anchor==='measure'&&[oldScene.kind,nextScene.kind].includes('dispatch')&&[oldScene.kind,nextScene.kind].includes('comparison');
    const countSrc=countPath?window.WinterCountBridge?.capture(root,oldScene,oldStep):null;
    return {oldRoot:root,anchor,pic,fromStamp:interruptedStamp||stampIn(anchor),countSrc,nextScene,nextStep,rect:inflight?.rect||anchor.rect,id:b.id,label:b.label,mode,from,to,fromKind:oldScene.kind,toKind:nextScene.kind,sourceAnchor:a.anchor,targetAnchor:b.anchor};
  }
  function run(host,c){
    if(!c)return;
    const nextRoot=host.firstElementChild,dest=resolve(nextRoot,c.targetAnchor);if(!dest)return;
    const toFace=picture(dest);if(!toFace)return;
    const targetStamp=stampIn(dest);
    const sharedStamp=c.mode==='carry' && c.fromStamp?.pic && targetStamp?.pic && c.fromStamp.key===targetStamp.key;
    if(sharedStamp){
      // Otherwise both cross-fading diagram snapshots paint the same Chinese text at
      // different sizes. Lift only the actual inked strip into one physical surface.
      c.pic.querySelectorAll('[data-record-stamp]').forEach(n=>n.remove());
      toFace.querySelectorAll('[data-record-stamp]').forEach(n=>n.remove());
    }
    const hr=host.getBoundingClientRect(), w=hr.width,h=hr.height;
    const loc=r=>({x:r.left-hr.left,y:r.top-hr.top,w:r.width,h:r.height});
    const start=loc(c.rect),end=loc(dest.rect),zoom=c.mode==='inspect';
    const midW=Math.min(w*.69,Math.max(zoom?132:86,lerp(start.w,end.w,.50)*(zoom?1.32:1.04)));
    const midH=Math.min(h*.57,Math.max(zoom?50:32,lerp(start.h,end.h,.50)*(zoom?1.30:1.04)));
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    const middle={w:midW,h:midH,x:clamp(lerp(start.x+start.w/2,end.x+end.w/2,.49)-midW/2,0,w-midW),
      y:clamp(lerp(start.y+start.h/2,end.y+end.h/2,.49)-midH/2-(zoom?0:Math.min(32,h*.04)),0,h-midH)};
    const layer=tag('div','wd-camera');layer.dataset.mode=c.mode;layer.dataset.object=c.id;layer.setAttribute('aria-hidden','true');layer.inert=true;
    const exit=tag('div','wd-camera-exit');exit.append(c.oldRoot);layer.append(exit);
    c.anchor.node.classList.add('wd-camera-masked');dest.node.classList.add('wd-camera-masked');
    const cropToCard=c.fromKind==='evidence'&&c.toKind==='dispatch', cardToCrop=c.fromKind==='dispatch'&&c.toKind==='evidence';
    const numberMatch=c.sourceAnchor==='measure'&&c.targetAnchor==='measure';
    const shot=cropToCard?'excerpt-to-slip':cardToCrop?'slip-to-excerpt':numberMatch?'measure-match':zoom?'match-crop':'carry-object';
    layer.dataset.shot=shot;
    const flight=tag('div','wd-camera-flight');flight.dataset.cameraFlight='';flight.dataset.label=c.label;
    const skin=tag('div','wd-camera-aperture');const src=tag('div','wd-camera-face'),dst=tag('div','wd-camera-face');
    src.dataset.face='from';dst.dataset.face='to';src.append(c.pic);dst.append(toFace);skin.append(src,dst);flight.append(skin);
    const caption=tag('div','wd-camera-caption');caption.textContent=c.label;flight.append(caption);
    layer.append(flight);host.append(layer);
    const length=duration[c.mode],animations=[];
    const wa=(el,k)=>{const a=el.animate(k,{duration:length,fill:'both'});animations.push(a);return a;};
    const frame=(b,tilt,offset)=>({left:b.x+'px',top:b.y+'px',width:b.w+'px',height:b.h+'px',
      transform:'perspective(1000px) rotateY('+tilt+'deg)',offset,easing:'cubic-bezier(.30,.06,.24,1)'});
    let imprint=null;
    if(sharedStamp){
      imprint=tag('div','wd-camera-imprint');imprint.dataset.printedField=c.fromStamp.key;
      imprint.append(c.fromStamp.pic);flight.append(imprint);caption.style.display='none';
      const rel=(st,base,offset)=>({left:(st.rect.left-base.left)/base.width*100+'%',top:(st.rect.top-base.top)/base.height*100+'%',
        width:st.rect.width/base.width*100+'%',height:st.rect.height/base.height*100+'%',transform:'rotate('+st.angle+'deg)',offset,easing:'cubic-bezier(.24,.04,.18,1)'});
      wa(imprint,[rel(c.fromStamp,c.rect,0),rel(targetStamp,dest.rect,1)]);
    }
    const motion=wa(flight,[frame(start,0,0),frame(middle,zoom?0:(c.to>c.from?-9:9),.54),frame(end,0,1)]);
    // Clear the outgoing lettering *before* bringing in the next page: visually it reads
    // as a rack between two sets around one lit object, not two superimposed pages of text.
    wa(exit,[{opacity:1,offset:0},{opacity:1,offset:.08},{opacity:0,offset:.31},{opacity:0,offset:1}]);
    wa(nextRoot,[{opacity:0,offset:0},{opacity:0,offset:.31},{opacity:1,offset:.57},{opacity:1,offset:1}]);
    if(cropToCard||cardToCrop){
      const paper=tag('div','wd-camera-paper');skin.prepend(paper);
      wa(paper,[{opacity:0,offset:0},{opacity:.95,offset:.30},{opacity:.95,offset:.71},{opacity:0,offset:1}]);
      const excerpt=cropToCard?src:dst;
      wa(excerpt,[{transform:'scale(1)',offset:0},{transform:'scale(.87)',offset:.47},{transform:'scale(1)',offset:1}]);
    }
    wa(src,[{opacity:1,offset:0},{opacity:1,offset:.28},{opacity:0,offset:.75},{opacity:0,offset:1}]);
    wa(dst,[{opacity:0,offset:0},{opacity:0,offset:.32},{opacity:1,offset:.78},{opacity:1,offset:1}]);
    wa(caption,[{opacity:0,offset:0},{opacity:1,offset:.24},{opacity:1,offset:.69},{opacity:0,offset:1}]);
    if(zoom&&!numberMatch&&!cropToCard&&!cardToCrop)wa(skin,[{outlineColor:'transparent',offset:0},{outlineColor:'#e8bb87',offset:.27},{outlineColor:'#e8bb87',offset:.70},{outlineColor:'transparent',offset:1}]);
    let finalShot=shot,finalMode=c.mode;
    if(c.countSrc){
      const dstCount=window.WinterCountBridge?.capture(nextRoot,c.nextScene,c.nextStep);
      if(dstCount){
        const units=window.WinterCountBridge.play(layer,c.countSrc,dstCount,{duration:length});
        if(units?.length){flight.style.opacity='0';animations.push(...units);finalShot='count-units';layer.dataset.shot=finalShot;finalMode='tally';layer.dataset.mode=finalMode;}
      }
    }
    const x={layer,flight,imprint,target:dest.node,animations,motion,length,id:c.id};live=x;
    last={active:true,mode:finalMode,shot:finalShot,reason:'matched',id:c.id,from:c.from,to:c.to,sourceAnchor:c.sourceAnchor,targetAnchor:c.targetAnchor,
      sourceType:c.pic.dataset.capture,targetType:toFace.dataset.capture,progress:0};
    // A background tab may suspend animation timelines. Don't leave a frozen old page
    // covering the target when a presenter returns to it.
    x.guard=setTimeout(()=>{if(live===x)cancel();},length+180);
    motion.finished.then(()=>{if(live===x)cancel();},()=>{});
  }
  function state(){return {...last,active:!!live,progress:live?Math.max(0,Math.min(1,(live.motion.currentTime||0)/live.length)):1};}
  window.addEventListener('resize',cancel);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel();});
  const mq=window.matchMedia('(prefers-reduced-motion: reduce)');mq.addEventListener?.('change',cancel);
  window.WinterCamera=Object.freeze({take,run,cancel,state});
})();
