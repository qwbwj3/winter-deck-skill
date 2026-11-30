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
  // For the receipt shot we also carry exactly the authored intermediate object
  // (which contains the preserved source excerpt) until the live file turns face-up.
  // Never parent it outside mid while reading it during the hold; this also supports
  // in-place reversal before or after the flip.
  function receipt(on){
   if(on&&!middleCarry)middleCarry=move(mT,c,'middle-ticket');
   else if(!on&&middleCarry){middleCarry.restore();middleCarry=null;}
  }
  const writeClip=g('clipPath',{id:id+'Write',clipPathUnits:'userSpaceOnUse'}),inkRect=g('rect');writeClip.append(inkRect);defs.append(writeClip);
  const scaleRect=(a,b,u)=>({x:mix(cx(a),cx(b),u)-mix(a.w,b.w,u)/2,y:mix(cy(a),cy(b),u)-mix(a.h,b.h,u)/2,w:mix(a.w,b.w,u),h:mix(a.h,b.h,u)});
  function draw(t){
   const v=cap(t),uin=smooth(.025,.345,v),uout=smooth(.60,.956,v);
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
    if(isInk)set(s,'fill',uin>.55?getFill(mS):first.fill);
   }
   receipt(wholeReceipt&&leaving&&v<.846);
   const flip=wholeReceipt?Math.max(.05,Math.abs(Math.cos(Math.PI*smooth(.765,.922,v)))):1;
   const liveOut=leaving&&(!wholeReceipt||v>=.846);
   last.show(liveOut);
   let flight=entering?scaleRect(a,b,uin):leaving?scaleRect(c,z,uout):null;
   if(leaving){
    const k=Math.exp(Math.log(fit(z,c))*(1-uout)),xx=mix(cx(c),cx(z),uout),yy=mix(cy(c),cy(z),uout),lift=-11*Math.sin(Math.PI*uout);
    last.put(xx,yy,k,shortest(angle(c)-angle(z))*(1-uout),lift,flip);
    if(middleCarry){middleCarry.show(true);middleCarry.put(xx,yy,Math.exp(Math.log(fit(c,z))*uout),shortest(angle(z)-angle(c))*uout,lift,flip);}
    if(cut.style==='write'){
     // Only the writing line and verified name travel. The source sentence stays
     // on the readable middle, never dragged over the destination's sidebar.
     const dw=z.local,q=smooth(.609,.753,v);for(const[k,val]of Object.entries({x:dw.x-2,y:dw.y-3,width:(dw.width+4)*q,height:dw.height+6}))inkRect.setAttribute(k,val);
     d.setAttribute('clip-path','url(#'+writeClip.id+')');
    }else if(d.tagName==='text'&&mT.tagName==='text')set(d,'fill',uout<.45?getFill(mT):last.fill);
   }
   // At the reading hold all middle text appears at its full intended width.
   // In transit remove occluded secondary words instead of superimposing them.
   wordsAt(mWords,midRect,hold?null:flight,entering?mS:leaving?mT:null);
   wordsAt(dWords,dstRect,v<.94?flight:null,d);
   if(mS===mT)mS.style.visibility=hold?v1:'hidden';else{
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
  const{cut,fromRoot,toRoot,layer}=ctx,s=ctx.object(fromRoot,cut.source),d=ctx.object(toRoot,cut.target);
  if(!s||!d)throw Error('A carried object is missing from its live page.');
  const a=box(s,layer),b=box(d,layer),style=cut.style||'match',mark=document.createComment('live origin'),parent=s.parentNode;
  const sv=s.style.visibility,dt=d.style.visibility,xf=s.getAttribute('transform'),sc=s.getAttribute('fill');
  const baseClip=d.getAttribute('clip-path');const dw=d.getBBox(),defs=g('defs'),clip=g('clipPath',{id:'live-reveal-'+(++ids),clipPathUnits:'userSpaceOnUse'}),r=g('rect',{x:dw.x-4,y:dw.y-5,height:Math.max(12,dw.height+10),width:0});
  clip.append(r);defs.append(clip);layer.append(defs);
  const over=g('g',{'data-live-carried':cut.source,'aria-hidden':'true'});layer.append(over);
  parent.insertBefore(mark,s);s.removeAttribute('transform');over.append(s);s.style.visibility='visible';
  const fromAngle=Math.atan2(a.m.b,a.m.a), bAngle=Math.atan2(b.m.b,b.m.a);
  let rot=bAngle-fromAngle;while(rot>Math.PI)rot-=2*Math.PI;while(rot< -Math.PI)rot+=2*Math.PI;
  const desired=style==='match'?Math.min(b.w/a.w,b.h/a.h):style==='insert'?Math.min(b.w*.82/a.w,b.h*.48/a.h):style==='write'?Math.min(b.w*.65/a.w,2.4):Math.min(b.w*.75/a.w,b.h*.65/a.h);
  const ax=a.x+a.w/2,ay=a.y+a.h/2,bx=b.x+b.w/2,by=b.y+b.h/2;
  const proof=cut.proof?ctx.object(toRoot,cut.proof):null;
  let pr=null,pnode=null,proofV,pm,proofX,pc,pp;
  if(style==='write'&&proof){
    // Show the actual verb before showing the actor, taken from the target's
    // original evidence strip. It travels with the writing line and returns home.
    const v=box(proof,layer);pr=v;pp=proof.parentNode;pc=document.createComment('evidence origin');pp.insertBefore(pc,proof);
    proofX=proof.getAttribute('transform');proofV=proof.style.visibility;pnode=g('g',{'data-live-proof':cut.proof});
    layer.append(pnode);pnode.append(proof);proof.removeAttribute('transform');proof.style.visibility='visible';pm=v.m;
  }
  function render(t){
   const turn=style==='write'?.42:style==='inspect'?.38:.44;
   fromRoot.style.visibility=t<turn?'visible':'hidden';toRoot.style.visibility=t<turn?'hidden':'visible';
   const u=ease(seg(t,.04,style==='match'?.88:.80)),near=ease(seg(t,.50,.88)),scale=Math.exp(mix(0,Math.log(cap(desired,.06,14)),u))*(1+(style==='inspect'?.17:.055)*Math.sin(Math.PI*u));
   const x=mix(ax,bx,u),y=mix(ay,by,u)-Math.sin(Math.PI*u)*(style==='match'?20:44);
   over.setAttribute('transform','translate('+x+' '+y+') rotate('+(rot*u*180/Math.PI)+') scale('+scale+') translate('+(-ax)+' '+(-ay)+') matrix('+[a.m.a,a.m.b,a.m.c,a.m.d,a.m.e,a.m.f].join(' ')+')');
   // The last representation is typeset at its intended size, never stretched.
   let reveal=ease(seg(t,style==='write'?.63:style==='match'?.82:.56,.95));
   if(baseClip){d.style.visibility=t>.80?dt:'hidden';}
   else{d.style.visibility=reveal>0?'visible':'hidden';d.setAttribute('clip-path','url(#'+clip.id+')');r.setAttribute('width',(Math.max(6,dw.width+8)*reveal).toFixed(2));}
   over.style.opacity=String(1-ease(seg(t,style==='match'?.83:.66,.94)));
   if(pnode){const q=ease(seg(t,.25,.54)),k=ease(seg(t,.61,.98)),cx=mix(mix(ax,800,q),pr.x+pr.w/2,k),cy=mix(mix(ay,456,q),pr.y+pr.h/2,k);
    const zoom=mix(1,Math.min(1.55,1220/pr.w),q)*(1-k)+k;
    pnode.setAttribute('transform','translate('+cx+' '+cy+') scale('+zoom+') translate('+(-(pr.x+pr.w/2))+' '+(-(pr.y+pr.h/2))+') matrix('+[pm.a,pm.b,pm.c,pm.d,pm.e,pm.f].join(' ')+')');
    pnode.style.opacity=String(ease(seg(t,.18,.42))); }
   over.dataset.progress=t.toFixed(3);
  }
  function destroy(){if(mark.parentNode)mark.replaceWith(s);set(s,'transform',xf);set(s,'fill',sc);s.style.visibility=sv;d.style.visibility=dt;set(d,'clip-path',baseClip);
   if(pc?.parentNode){pc.replaceWith(proof);set(proof,'transform',proofX);proof.style.visibility=proofV;}defs.remove();over.remove();pnode?.remove();}
  return {render,destroy};
 };
})();
