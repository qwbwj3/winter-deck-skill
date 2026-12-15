// Project an actual authored element into the next composition. At most one scene
// background is visible; a short masked reveal operates only on the receiving object.
(() => {
 'use strict';
 const NS='http://www.w3.org/2000/svg', g=(tag,attrs={})=>{const e=document.createElementNS(NS,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);return e;};
 const cap=(v,a=0,b=1)=>Math.max(a,Math.min(v,b)),mix=(a,b,t)=>a+(b-a)*t,seg=(t,a,b)=>cap((t-a)/(b-a)),ease=t=>t*t*(3-2*t);
 let ids=0;
 function box(n,layer){const b=n.getBBox(),m=layer.getScreenCTM().inverse().multiply(n.getScreenCTM()),corners=[[b.x,b.y],[b.x+b.width,b.y],[b.x+b.width,b.y+b.height],[b.x,b.y+b.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(m));
 const xs=corners.map(v=>v.x),ys=corners.map(v=>v.y),left=Math.min(...xs),top=Math.min(...ys);
 return {x:left,y:top,w:Math.max(2,Math.max(...xs)-left),h:Math.max(2,Math.max(...ys)-top),local:b,m};}
 const set=(e,k,v)=>v==null?e.removeAttribute(k):e.setAttribute(k,v);
 // Two-leg direction, with an authored, native SVG middle. During each travelling leg
 // we physically lift the actual text / image / writing rule / ticket from its page.
 // A middle is a collection of editable glyphs and shapes, never a rendered picture.
 function viaShot(ctx){
  const{cut,fromRoot:fr,toRoot:tr,layer}=ctx,s=ctx.object(fr,cut.source),d=ctx.object(tr,cut.target);
  if(!s||!d)throw Error('Missing live via endpoints');
  const doc=new DOMParser().parseFromString('<svg xmlns="'+NS+'">'+cut.viaArt+'</svg>','image/svg+xml');
  if(doc.querySelector('parsererror'))throw Error('Invalid compiled middle art');
  const rig=g('g',{'data-live-via':cut.via.source,'aria-hidden':'true'}),mid=g('g',{'data-live-mid':''}),defs=g('defs'),matte=g('rect',{x:0,y:0,width:1600,height:900});
  for(const n of Array.from(doc.documentElement.children))mid.append(document.importNode(n,true));
  const id='wdVia'+(++ids),cm=g('clipPath',{id:id+'Mid',clipPathUnits:'userSpaceOnUse'}),clipRect=g('rect'),cv=g('clipPath',{id:id+'Window',clipPathUnits:'userSpaceOnUse'}),opening=g('path',{'clip-rule':'evenodd','fill-rule':'evenodd'});
  cm.append(clipRect);cv.append(opening);defs.append(cm,cv);rig.append(defs,matte,mid);layer.append(rig);
  const mS=ctx.object(mid,cut.via.source),mT=ctx.object(mid,cut.via.target);
  if(!mS||!mT){rig.remove();throw Error('Missing object in approved middle');}
  const a=box(s,layer),b=box(mS,layer),c=box(mT,layer),z=box(d,layer);
  const full={x:-4,y:-4,w:1608,h:908},smooth=(a,b,t)=>ease(seg(t,a,b));
  const padded=(r,p)=>({x:r.x-p,y:r.y-p,w:r.w+2*p,h:r.h+2*p});
  const between=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),w:mix(a.w,b.w,t),h:mix(a.h,b.h,t)});
  const fit=(a,b)=>cap(Math.min(b.w/a.w,(b.h<8||a.h<8)?Infinity:b.h/a.h),.045,18);
  const cx=r=>r.x+r.w/2,cy=r=>r.y+r.h/2;
  const angle=r=>Math.atan2(r.m.b,r.m.a);const shortest=(d)=>Math.atan2(Math.sin(d),Math.cos(d));
  const matStr=m=>'matrix('+[m.a,m.b,m.c,m.d,m.e,m.f].join(' ')+')';
  const getFill=n=>n.getAttribute('fill')||'#18201d';
  function bg(root){return Array.from(root.children).find(e=>e.tagName==='rect'&&+e.getAttribute('width')>=1590&&+e.getAttribute('height')>=890)?.getAttribute('fill')||'#F3F0E7';}
  const midBg=bg(mid);
  const words=(group)=>Array.from(group.querySelectorAll('text')).map(n=>({n,r:box(n,layer),old:n.style.visibility}));
  const mWords=words(mid),dWords=words(tr);
  const contained=(r,v)=>r.x>=v.x-3&&r.y>=v.y-3&&r.x+r.w<=v.x+v.w+3&&r.y+r.h<=v.y+v.h+3;
  const collision=(r,v)=>v&&r.x<v.x+v.w+8&&r.x+r.w>v.x-8&&r.y<v.y+v.h+4&&r.y+r.h>v.y-4;
  function wordsAt(list,ap,flight,exclude){for(const{n,r,old}of list){if(exclude?.contains(n))continue;n.style.visibility=contained(r,ap)&&!collision(r,flight)?old:'hidden';}}
  function move(n,r,leg){
   const ref=document.createComment('native '+leg+' origin'),xf=n.getAttribute('transform'),vis=n.style.visibility,fill=n.getAttribute('fill'),oldClip=n.getAttribute('clip-path'),wrap=g('g',{'data-via-leg':leg});
   n.parentNode.insertBefore(ref,n);wrap.append(n);n.removeAttribute('transform');rig.append(wrap);
   return{n,r,wrap,show(on){wrap.setAttribute('display',on?'inline':'none');n.style.visibility=on?'visible':'hidden';},
    put(x,y,k,turn,oy,sy=1){wrap.setAttribute('transform','translate('+x+' '+(y+oy)+') rotate('+turn*180/Math.PI+') scale('+k+' '+(k*sy)+') translate('+(-cx(r))+' '+(-cy(r))+') '+matStr(r.m));},
    restore(){if(ref.parentNode)ref.replaceWith(n);set(n,'transform',xf);n.style.visibility=vis;set(n,'fill',fill);set(n,'clip-path',oldClip);wrap.remove();},fill};
  }
  const first=move(s,a,'in'),last=move(d,z,'out'),isInk=s.tagName==='text'&&mS.tagName==='text';
  const v1=mS.style.visibility,v2=mT.style.visibility,frV=fr.style.visibility,trV=tr.style.visibility;
  const wholeReceipt=cut.style==='insert'&&mT.tagName==='g';
  let middleCarry=null;
  // A name is light on the receiving slate but has to cross pale
  // drawing stock first. Give that actual glyph a small travelling
  // backing and change ink at landing, not in the middle of the air.
  const ribbon=d.tagName==='text'?g('rect',{x:z.local.x-10,y:z.local.y-5,width:z.local.width+20,height:z.local.height+10,fill:midBg}):null;
  if(ribbon)last.wrap.prepend(ribbon);
  // For the receipt shot we also carry exactly the authored intermediate object
  // (which contains the preserved source excerpt) until the live file turns face-up.
  // Never parent it outside mid while reading it during the hold; this also supports
  // in-place reversal before or after the flip.
  function receipt(on){
   if(on&&!middleCarry)middleCarry=move(mT,c,'middle-ticket');
   else if(!on&&middleCarry){middleCarry.restore();middleCarry=null;}
  }
  const scaleRect=(a,b,u)=>({x:mix(cx(a),cx(b),u)-mix(a.w,b.w,u)/2,y:mix(cy(a),cy(b),u)-mix(a.h,b.h,u)/2,w:mix(a.w,b.w,u),h:mix(a.h,b.h,u)});
  function draw(t){
   const x=cap(t),writing=cut.style==='write';
   const enter=writing?.205:.298,leave=writing?.741:.655;
   const v=x<enter?.345*x/enter:x<leave?.345+.255*(x-enter)/(leave-enter):.60+.4*(x-leave)/(1-leave),uin=smooth(.025,.345,v),uout=smooth(.60,.956,v);
   const entering=v<.345,leaving=v>.60,hold=!entering&&!leaving;
   const rm= v<.36?smooth(.09,.335,v):1-smooth(.624,.759,v);
   const mFrom=v<.47?padded(b,28):padded(c,24);
   const midRect=between(mFrom,full,rm);for(const [key,num]of Object.entries({x:midRect.x,y:midRect.y,width:midRect.w,height:midRect.h}))clipRect.setAttribute(key,num);
   mid.setAttribute('clip-path','url(#'+cm.id+')');
   const readTarget=smooth(.848,.987,v),dr=between(padded(z,15),full,readTarget);
   const leader=v<.86?Math.max(0,smooth(.806,.866,v)) :1; // actual field first, then its neighbours
   const dstRect=between({x:cx(z),y:cy(z),w:0,h:0},dr,leader);
   opening.setAttribute('d','M-8 -8H1608V908H-8Z M'+dstRect.x+' '+dstRect.y+'v'+dstRect.h+'h'+dstRect.w+'v'+(-dstRect.h)+'Z');
   fr.style.visibility=v<.09?'visible':'hidden';tr.style.visibility=v>.805?'visible':'hidden';
   // Hold the authored middle's paper beneath the flying ink until the actual receiving field is uncovered.
   // Using the target page's overall colour hid black type destined for a light card on a dark page.
   matte.setAttribute('fill',midBg);
   matte.setAttribute('visibility',v<.089?'hidden':'visible');
   matte.setAttribute('clip-path','url(#'+cv.id+')');
   mid.setAttribute('visibility',v>=.09&&v<.759?'visible':'hidden');
   first.show(entering);last.show(leaving);
   if(entering){
    const k=Math.exp(Math.log(fit(a,b))*uin);first.put(mix(cx(a),cx(b),uin),mix(cy(a),cy(b),uin),k,shortest(angle(b)-angle(a))*uin,-13*Math.sin(Math.PI*uin));
    if(isInk)set(s,'fill',v>=.088?getFill(mS):first.fill);
   }
   receipt(wholeReceipt&&leaving&&v<.846);
   const flip=wholeReceipt?Math.max(.05,Math.abs(Math.cos(Math.PI*smooth(.765,.922,v)))):1;
   const liveOut=leaving&&(!wholeReceipt||v>=.846);
   last.show(liveOut);
   let flight=entering?scaleRect(a,b,uin):leaving?scaleRect(c,z,uout):null;
   if(leaving){
    const k=Math.exp(Math.log(writing?Math.min(1.6,fit(z,c)):fit(z,c))*(1-uout)),xx=mix(cx(c),cx(z),uout),yy=mix(cy(c),cy(z),uout),lift=-11*Math.sin(Math.PI*uout)-(writing?(z.h*k/2+13)*(1-uout):0);
    last.put(xx,yy,k,shortest(angle(c)-angle(z))*(1-uout),lift,flip);
    if(middleCarry){middleCarry.show(true);middleCarry.put(xx,yy,Math.exp(Math.log(fit(c,z))*uout),shortest(angle(z)-angle(c))*uout,lift,flip);}
    if(ribbon){
     const landed=v>=.929;
     ribbon.setAttribute('display',landed?'none':'inline');
     if(writing)ribbon.setAttribute('opacity',String(smooth(.787,.874,v)));
     set(d,'fill',landed?last.fill:writing?(mT.getAttribute('stroke')||'#9F3421'):getFill(mT))
    }
    // Keep a name intact even on reversal; its print rises from the
    // sign-off rule, then follows the field into the receiving card.
    if(writing)last.wrap.setAttribute('opacity',String(smooth(.602,.665,v)));
   }
   // At the reading hold all middle text appears at its full intended width.
   // In transit remove occluded secondary words instead of superimposing them.
   wordsAt(mWords,midRect,hold?null:flight,entering?mS:leaving?mT:null);
   wordsAt(dWords,dstRect,v<.94?flight:null,d);
   if(mS===mT)mS.style.visibility=hold||(writing&&leaving&&v<.683)?v1:'hidden';else{
    mS.style.visibility=entering?'hidden':v1;
    mT.style.visibility=leaving&& !middleCarry?'hidden':v2;
   }
   if(middleCarry)mT.style.visibility='visible';
   rig.dataset.viaPhase=entering?'approach':hold?'hold':'settle';
   rig.dataset.viaProgress=v.toFixed(3);
  }
  return{render:draw,destroy(){
   receipt(false);first.restore();last.restore();mS.style.visibility=v1;mT.style.visibility=v2;
   for(const p of [...mWords,...dWords])p.n.style.visibility=p.old;
   fr.style.visibility=frV;tr.style.visibility=trV;rig.remove();
  }};
 }
 (window.WinterLiveShots||={}).carry=ctx=>{
  if(ctx.cut.via&&ctx.cut.viaArt)return viaShot(ctx);
  const {cut,fromRoot:fr,toRoot:tr,layer}=ctx,s=ctx.object(fr,cut.source),d=ctx.object(tr,cut.target);
  if(!s||!d)throw Error('A carried object is missing from its live page.');
  const style=cut.style||'match',write=style==='write',match=style==='match';
  const evidence=write&&cut.proof?ctx.object(tr,cut.proof):null;
  const a=box(s,layer),b=box(d,layer),m=evidence?box(evidence,layer):null;
  const fx=g('g',{'aria-hidden':'true','data-transfer':style}),matte=g('rect',{width:1600,height:900,fill:'#182824'});
  fx.append(matte);layer.append(fx);
  const cx=r=>r.x+r.w*.5,cy=r=>r.y+r.h*.5,angle=r=>Math.atan2(r.m.b,r.m.a);
  const diff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),easeAt=(x,y,v)=>ease(seg(v,x,y));
  const colors=n=>{
    const target=n.querySelector('text')||n,computed=getComputedStyle(target);
    const str=computed.fill==='none'?computed.stroke:computed.fill,rgb=(str.match(/[\d.]+/g)||[]).map(Number);
    return rgb.length>=3&&(rgb[0]*.21+rgb[1]*.72+rgb[2]*.07)>157?'#172522':'#FFF9E9'
  };
  function lift(n,r,role){
    const ref=document.createComment('Winter Deck · '+role),original=n.getAttribute('transform'),vis=n.style.visibility;
    const container=g('g',{[role]:n.dataset.object}),color=colors(n);
    const h=r.local.height,w=r.local.width,ey=cap(h*.19,9,24),ex=cap(h*.32,10,34);
    const pad=g('rect',{x:r.local.x-ex,y:r.local.y-ey,width:Math.max(w+2*ex,18),height:Math.max(h+ey*2,19),
       fill:color,stroke:color==='#172522'?'#869E90':'#D8D0C1','stroke-width':1});
    const usePad=!n.querySelector('[data-ticket-part=paper]')&&n.tagName!=='image';
    n.before(ref);n.removeAttribute('transform');
    if(usePad)container.append(pad);
    container.append(n);fx.append(container);
    const toPage=[r.m.a,r.m.b,r.m.c,r.m.d,r.m.e,r.m.f].join(' ');
    return{
      container,
      put(x,y,scale,rotation,backing){
       n.style.visibility='visible';pad.setAttribute('opacity',backing);
       container.setAttribute('transform','translate('+x+' '+y+') rotate('+rotation*180/Math.PI+') scale('+scale+') translate('+-cx(r)+' '+-cy(r)+') matrix('+toPage+')')
      },
      restore(){ref.replaceWith(n);n.style.visibility=vis;set(n,'transform',original)}
    }
  }
  const lead=lift(s,a,'data-live-carried'),proof=m?lift(evidence,m,'data-live-proof'):null;
  const sv=fr.style.visibility,dv=tr.style.visibility,vis=d.style.visibility,opacity=d.style.opacity;
  const station=match?{x:cap((cx(a)+cx(b))/2,410,1190),y:cap((cy(a)+cy(b))/2,269,630)}:{x:800,y:write?569:450};
  const w=match?720:write?674:1192,h=match?192:write?84:352;
  const zoom=cap(Math.min(w/a.w,h/a.h),.1,match?5.2:write?2.2:3.25);
  const target=cap(Math.min(b.w/a.w,write?5.3:b.h/a.h),.06,10);
  const proofZoom=m?cap(Math.min(1214/m.w,218/m.h),.12,3.05):1;
  function render(value){
   const t=cap(value),turn=.50,start=easeAt(.012,.31,t),exit=easeAt(.579,match?.898:.843,t),dim=easeAt(.02,.19,t)*(1-easeAt(.668,.867,t));
   const blend=(a,c,b)=>mix(mix(a,c,start),b,exit);
   fr.style.visibility=t<turn?'visible':'hidden';tr.style.visibility=t>=turn?'visible':'hidden';
   matte.setAttribute('opacity',dim*.921);
   const x=blend(cx(a),station.x,cx(b)),y=blend(cy(a),station.y,cy(b))-Math.sin(Math.PI*(start+exit))*14;
   const k=Math.exp(blend(0,Math.log(zoom),Math.log(target)));
   const turnTo=diff(angle(a),0)*start+diff(0,angle(b))*exit;
   lead.put(x,y,k,turnTo,easeAt(.018,.113,t)*(1-easeAt(.825,.882,t)));
   // Replace one inscription with the other as a whole. A partial actor
   // name or a clipped question mark can suggest the wrong answer.
   const hand=match?.903:write?.841:.827;
   lead.container.style.opacity=String(1-easeAt(hand-.035,hand+.008,t));
   const shown=easeAt(hand-.004,hand+.071,t);
   d.style.visibility=shown>0?'visible':'hidden';
   d.style.opacity=String(shown*Number(opacity||1));
   if(proof){
     const q=easeAt(.587,.826,t);
     proof.put(mix(800,cx(m),q),mix(386,cy(m),q),mix(proofZoom,1,q),diff(angle(m),0)*(1-q),1-easeAt(.787,.856,t));
     proof.container.style.opacity=String(easeAt(.15,.251,t));
   }
   lead.container.dataset.progress=t.toFixed(4)
  }
  function destroy(){
   lead.restore();proof?.restore();fr.style.visibility=sv;tr.style.visibility=dv;
   d.style.visibility=vis;d.style.opacity=opacity;fx.remove()
  }
  return {render,destroy};
 };
})();
