/* A single fixed 3-D world. A continuous orthographic camera projects actual
   perforated plates. All candidate lights are identical and remain on; it is
   the sheets, never a computed intersection highlight, that mask their light. */
(()=>{
'use strict';
const NS='http://www.w3.org/2000/svg',D=Math.PI/180,cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,sm=t=>(t=cl(t),t*t*(3-2*t)),f=n=>+n.toFixed(3);
const put=(e,p)=>{for(const[k,v]of Object.entries(p)){if(e.getAttribute(k)!==String(v))e.setAttribute(k,String(v))}return e;};
const E=(root,tag,props={},v=null)=>{const e=document.createElementNS(NS,tag);put(e,props);if(v!==null)e.textContent=v;root.append(e);return e;};
const T=(root,s,props={})=>E(root,'text',{'font-family':'-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif',fill:'#233832',...props},s);
const P=(root,props={})=>E(root,'path',props),txt=(e,s)=>{if(e.textContent!==String(s))e.textContent=s};
const circ=(x,y,r,n=32)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(i*Math.PI*2/n),y+r*Math.sin(i*Math.PI*2/n)]);
const poly=(arr,close=true)=>arr.map((p,i)=>(i?'L':'M')+f(p.x)+','+f(p.y)).join('')+(close?'Z':'');
const width=1.40,depth=.74,thick=.038,signal='#ff9356';let seq=0;
const direction=document.documentElement.dataset.edition||'standalone',night=direction==='scope',blue=direction==='block';
const ink=night?'#e6f7ee':blue?'#112c72':'#183b36';
const ivory=night?'#071e26':blue?'#f8f8f1':direction==='print'?'#faf6eb':'#f4f1e9';
const light=night?'#abd9cd':'#546f61',danger=night?'#ffb580':'#ad351e';
function mount(svg,d,m){
 const gid='register-'+ ++seq+'-',items=m.items,n=items.length,sets=d.sets,idMap=new Map(items.map((x,i)=>[x.id,i]));
 let cols,rows,dx,dy,rad,height,verts,circles,beams,all;
 const order=i=>String(i+1).padStart(2,'0');
 function dim(){
   // Reflow the register only on a size change. The same identity stays at
   // exactly the same location on all three plates and the lamp bank.
   cols=small?(n<=8?2:3):n<=6?3:n===9?3:n<=12?4:n<=15?5:6;
   rows=Math.ceil(n/cols);dx=(width-.16)/cols;
   dy=small?(n<=10?.351:n<=14?.31:.263):(n<=9?.292:n<=12?.253:n<=15?.237:.21);
   rad=Math.min(dx*.244,dy*.285);
   height=rows*dy+.142;
   verts=[[-width/2+.052,-height/2],[width/2-.1,-height/2],[width/2,-height/2+.1],[width/2,height/2-.026],[width/2-.026,height/2],[-width/2+.031,height/2],[-width/2,height/2-.031],[-width/2,-height/2+.052]];
   circles=items.map((_,i)=>circ(xx(i),yy(i),rad,44));beams=items.map((_,i)=>circ(xx(i),yy(i),rad*1.13,44));
   all=[0,2].flatMap(k=>verts.map(([x,y])=>[x,y,zOf(k)]));
 }
 const xx=i=>(i%cols-(Math.min(cols,n-Math.floor(i/cols)*cols)-1)/2)*dx;
 const yy=i=>(Math.floor(i/cols)-(rows-1)/2)*dy-.062*dy;
 // Functional lettering: prefer a supplied short name. If several long
 // document names differ only at the end, keep that distinguishing part.
 const words=items.map(t=>t.short||t.label);
 function brief(i,space){
   let name=words[i].trim();
   const units=s=>Array.from(s,ch=>ch.charCodeAt(0)<128?.59:1).reduce((a,b)=>a+b,0);
   if(units(name)<=space&&words.indexOf(name)===words.lastIndexOf(name))return name;
   const ending=name.match(/[（(]([^）)]+)[）)]$/u)?.[1];
   if(ending&&units(ending)<=space&&words.filter(t=>t.includes(ending)).length===1)return ending;
   const letter=Array.from(name),cap=Math.max(3,Math.floor(space));
   const head=letter.slice(0,cap-1).join('').replace(/[（、(·]$/u,'');
   if(words.filter(t=>t.startsWith(head)).length===1)return head+'…';
   const tail=letter.slice(-(cap-1)).join('').replace(/[）)]$/u,'');
   if(words.filter(t=>t.includes(tail)).length===1)return '…'+tail;
   return order(i)+' '+letter.slice(-Math.max(1,cap-2)).join('');
 }
 const zOf=k=>k===3?-depth*2-thick-.030:-depth*k;
 const rgb=blue?
    [['#284eb4','#1d3880','#101e57','#bfd3fe'],['#4e74db','#3f5ba2','#28437b','#e2efff'],['#8b9fbc','#6b80a1','#41506d','#f6f5ff']]:
   night?[['#20645f','#124249','#092936','#8ccbbd'],['#417d72','#2c5e5f','#1e433d','#b3ece1'],['#929a7a','#768361','#485537','#f8e6b3']]:
   [['#35685d','#184942','#0f3737','#a9d8ce'],['#5d8976','#3b6a61','#214440','#c9e4d4'],['#8e9b80','#6e8064','#495f51','#ede9bf']];
 let W=880,H=530,small=false,short=false,p=0,focus=d.focus,cam=null;svg.replaceChildren();put(svg,{'preserveAspectRatio':'xMidYMid meet'});
 const defs=E(svg,'defs');
 const lg=E(defs,'filter',{id:gid+'lampGlow',x:'-40%',y:'-40%',width:'180%',height:'180%'});E(lg,'feGaussianBlur',{stdDeviation:4.5,result:'b'});const lm=E(lg,'feMerge');E(lm,'feMergeNode',{in:'b'});E(lm,'feMergeNode',{in:'SourceGraphic'});
 const ps=E(defs,'filter',{id:gid+'plateShadow',x:'-16%',y:'-16%',width:'136%',height:'140%'});E(ps,'feDropShadow',{dx:0,dy:9,stdDeviation:7,'flood-color':'#11241f','flood-opacity':.22});
 function gradient(id,cs){const g=E(defs,'linearGradient',{id:gid+id,gradientUnits:'objectBoundingBox',x1:'0%',y1:'0%',x2:'98%',y2:'78%'});for(let i=0;i<cs.length;i++)E(g,'stop',{offset:(i/(cs.length-1)), 'stop-color':cs[i]});return 'url(#'+gid+id+')';}
 const fills=rgb.map((v,i)=>gradient('face'+i,[v[1],v[0],v[1],v[1],v[2]]));
 const plates=rgb.map((v,i)=>gradient('wall'+i,[v[2],'#1d2d31','#080f19',v[1],v[3]]));
 const lgFill=E(defs,'radialGradient',{id:gid+'lamp',cx:'.44',cy:'.39',r:'.57'});
 for(const [position,c]of [[0,'#ffd48b'],[.42,'#ffac58'],[.82,'#fe7939'],[1,'#c23c16']])
   E(lgFill,'stop',{offset:position,'stop-color':c});
 const lf='url(#'+gid+'lamp)';
 const crop=E(defs,'clipPath',{id:gid+'lens'}),viewCut=E(crop,'rect'),world=E(svg,'g',{'clip-path':'url(#'+gid+'lens)'});
 const emitter=E(world,'g',{'data-lamp-bank':'all-identities',filter:'url(#'+gid+'lampGlow)'}),lights=items.map(v=>P(emitter,{'data-light-id':v.id,fill:lf,'pointer-events':'fill'}));
 const sheets=Array(3);
 for(let k=2;k>=0;k--){const s=sets[k],g=E(world,'g',{'data-layer-id':s.id,filter:'url(#'+gid+'plateShadow)'}),holes=items.map((it,i)=>it.flags[k]?i:-1).filter(i=>i>=0),back=P(g,{fill:rgb[k][2],'pointer-events':'none','fill-rule':'evenodd'}),side=P(g,{fill:rgb[k][2],'pointer-events':'none',stroke:rgb[k][2],'stroke-width':.35}),wall=P(g,{fill:plates[k],'pointer-events':'none'}),face=P(g,{'data-sheet-id':s.id,fill:fills[k],'fill-rule':'evenodd','pointer-events':'fill'}),deco=E(g,'g',{'pointer-events':'none'}),rim=P(deco,{fill:'none',stroke:rgb[k][3],'stroke-width':1.05,opacity:.88}),register=P(deco,{fill:'none',stroke:rgb[k][3],'stroke-width':.82,opacity:.64});
 const bevel=P(deco,{stroke:rgb[k][3],'stroke-width':1.6,opacity:.51,fill:'none'});
 const shadow=P(deco,{stroke:rgb[k][2],'stroke-width':1.6,opacity:.91,fill:'none'});
 const keyway=P(deco,{stroke:rgb[k][3],'stroke-width':1.65,opacity:.84,fill:'none'});
 const cells=items.map((it,i)=>({anchor:E(deco,'circle',{r:0,'data-register-cell':it.id}),bore:it.flags[k]?P(deco,{'data-bore-id':it.id,fill:'none',stroke:rgb[k][3],'stroke-width':1.13}):null,dead:it.flags[k]?null:P(deco,{'data-solid-id':it.id,fill:'none',stroke:rgb[k][3],'stroke-width':.9,opacity:.47}),lip:it.flags[k]?P(deco,{fill:'none',stroke:rgb[k][3],'stroke-width':1.42,opacity:.85}):null,word:T(deco,'',{'text-anchor':'middle',fill:k===2?'#152d22':'#f1f9ee','font-weight':620,'data-item-label':it.id})}));sheets[k]={g,holes,back,side,wall,face,rim,register,cells,bevel,shadow,keyway};
 }
 const overlay=E(svg,'g',{'pointer-events':'none'}),rail=P(overlay,{fill:'none',stroke:'#955d42','stroke-width':1.45,'stroke-dasharray':'4 4'});
 const tickets=items.map(it=>it.count===2?P(overlay,{'data-selectable':it.id,stroke:blue?'#deecff':'#d6f9e8','stroke-width':1.85,'stroke-dasharray':'4 3',fill:'none'}):null);
 const locator=P(overlay,{stroke:'#748579','stroke-width':.9,fill:'none'});
 const call=sets.map((s,k)=>({lead:P(overlay,{fill:'none',stroke:'#748171','stroke-width':1}),halo:P(overlay,{fill:'none',stroke:'#172c29','stroke-width':4.5}),outer:P(overlay,{fill:'none',stroke:signal,'stroke-width':2.1}),cross:P(overlay,{fill:'none',stroke:'#ffceae','stroke-width':2.1}),bg:E(overlay,'rect',{fill:ivory,rx:2}),top:T(overlay,'',{'text-anchor':'middle','font-weight':720}),desc:T(overlay,'',{'text-anchor':'middle'})}));
 const xy=(x,y,z)=>({x:cam.x+cam.s*(x*cam.cy-z*cam.sy),y:cam.y+cam.s*(y*cam.cp+(x*cam.sy+z*cam.cy)*cam.sp)});
 const xyzs=(arr,z)=>arr.map(([x,y])=>xy(x,y,z));
 function registerMarks(k,z){let v='';for(const [x,y,sx,sy]of[[-width*.5+.04,-height*.5+.035,1,1],[width*.5-.04,height*.5-.035,-1,-1]]){v+=poly([xy(x+.065*sx,y,z),xy(x,y,z),xy(x,y+.044*sy,z)],false);}const x=-width*.5+.13,y=height*.5-.033;for(let j=0;j<k+1;j++)v+=poly([xy(x+.021*j,y,z),xy(x+.021*j+.008,y-.026,z)],false);return v}
 function project(id,k){let i=idMap.get(id);if(typeof k==='string')k=sets.findIndex(s=>s.id===k);if(i===undefined||!Number.isInteger(k)||k<0||k>3)return null;return xy(xx(i),yy(i),zOf(k));}
 function pose(yaw,pitch,screenCenter,fit,aim){const cy=Math.cos(yaw*D),sy=Math.sin(yaw*D),cp=Math.cos(pitch*D),sp=Math.sin(pitch*D),pr=([x,y,z])=>[x*cy-z*sy,y*cp+(x*sy+z*cy)*sp],qs=fit.map(pr),xs=qs.map(q=>q[0]),ys=qs.map(q=>q[1]),lx=Math.min(...xs),rx=Math.max(...xs),ty=Math.min(...ys),by=Math.max(...ys),scale=Math.min(screenCenter[2]/(rx-lx||1),screenCenter[3]/(by-ty||1));const ct=aim?pr(aim):[(lx+rx)/2,(ty+by)/2];return {yaw,pitch,s:scale,world:aim||[0,0,-depth],ox:screenCenter[0],oy:screenCenter[1],u:ct[0],v:ct[1]};}

 function render(v=0,chosen=d.focus){p=cl(+v||0,0,2);focus=idMap.has(chosen)?chosen:d.focus;let fi=idMap.get(focus)??0;
 const x0=xx(fi),y0=yy(fi),margin=small?8:short?12:28;
 // Both the near and far clearances must exceed the projected thickness
 // of a sheet. In portrait use the long vertical dimension for separation.
 const opening=small?[W*.39,H*.51,W*.72,H-30]:[W*.5,H*(short?.582:.57),W-2*margin,H-(short?56:108)];
 const start=pose(small?6.7:65,small?(height>1.23?-71:-61):11.5,opening,all);
 const plan=pose(0,0,[W*.5,H*.50,W-2*margin,H-(small?22:short?16:36)],all);
 const focusFit=[0,2].flatMap(k=>[[-.14,-.19],[.14,.19],[-.14,.19],[.14,-.19]].map(([x,y])=>[x0+x,y0+y,zOf(k)]));
 const frame=small?[W*.328,H*.50,W*.65,H*.832]:[W*.50,H*(short?.384:.418),W*.796,H*(short?.57:.56)];
 const end=pose(small?7.5:67,small?(height>1.25?-74:-69):-8.5,frame,focusFit,[x0,y0,-depth]);
 const u0=p<=1?p:p-1,t=.76*sm(u0)+.24*u0,a=p<=1?start:plan,b=p<=1?plan:end;
 const yaw=mix(a.yaw,b.yaw,t),pitch=mix(a.pitch,b.pitch,t),
   cy=Math.cos(yaw*D),sy=Math.sin(yaw*D),cp=Math.cos(pitch*D),sp=Math.sin(pitch*D);
 const S=Math.exp(mix(Math.log(a.s),Math.log(b.s),t))*(1-.064*Math.sin(Math.PI*t));
 // Interpolate a true world-space look-at target. Overview layers are symmetric around Z=-depth.
 const aim=p<=1?[0,0,-depth]:[x0*t,y0*t,-depth],u=aim[0]*cy-aim[2]*sy,vv=aim[1]*cp+(aim[0]*sy+aim[2]*cy)*sp;
 cam={cy,sy,cp,sp,s:S,x:mix(a.ox,b.ox,t)-S*u,y:mix(a.oy,b.oy,t)-S*vv};
 put(svg,{'data-camera-yaw':f(yaw),'data-camera-pitch':f(pitch),'data-zoom':f(S),'data-position':f(p),'data-focus':focus,'data-compact':small});
 const axial=1-sm(Math.abs(p-1)/.38),track=sm((p-1.075)/.54),overview=1-sm((p-.105)/.23);
 // The near-camera view is a deliberate optical crop, not a change to the data sheets.
 const cy0=mix(0,small?13:15,track),cy1=mix(H,small?H-13:short?H-43:H-74,track);
 put(viewCut,{x:0,y:f(cy0),width:W,height:f(cy1-cy0)});
 const hi=small?9:12,kr=small?13:18;let lineD='';for(const [ax,ay,sg,tg] of [[1,cy0+1,1,1],[W-1,cy0+1,-1,1],[1,cy1-1,1,-1],[W-1,cy1-1,-1,-1]])lineD+='M'+(ax+sg*kr)+','+ay+'H'+ax+'v'+tg*hi;
 put(locator,{d:lineD,opacity:f(track*.70)});
 // A lamp never knows which item is common. Its neutral side and warm
 // centre are revealed by the viewing angle; aperture masks do the rest.
 const emission=1-sm(Math.max(Math.abs(yaw)/6,Math.abs(pitch)/6));
 const darkLamp=night?'#4b5555':blue?'#bac4d7':'#a0a991';
 const lampTint=emission>.986?lf:emission<=.001?darkLamp:'rgb('+[Math.round(145+emission*110),Math.round(156-emission*35),Math.round(144-emission*82)].join(',')+')';
 for(let i=0;i<n;i++){
  put(lights[i],{d:poly(xyzs(beams[i],zOf(3))),fill:lampTint});
  if(tickets[i])put(tickets[i],{d:poly(xyzs(circ(xx(i),yy(i),rad*1.22,44),0)),opacity:1-sm(Math.abs(p-1)/.11),'stroke-width':cl(rad*S*.062,1.35,2.35)});
 }
 for(let k=2;k>=0;k--){const s=sheets[k],z=zOf(k),outer=xyzs(verts,z),rear=xyzs(verts,z-thick),holes=s.holes.map(i=>xyzs(circles[i],z)),backHoles=s.holes.map(i=>xyzs(circles[i],z-thick));
 put(s.back,{d:poly(rear)+backHoles.map(h=>poly(h)).join('')});let side='';for(let j=0;j<outer.length;j++){const l=(j+1)%outer.length;side+=poly([outer[j],rear[j],rear[l],outer[l]]);}put(s.side,{d:side});
 // Draw each internal bore wall as a narrow visible half-ring, not a disk over its aperture.
 let walls='';for(let j=0;j<holes.length;j++){const h=holes[j],b=backHoles[j];for(let l=0;l<h.length;l++){const l2=(l+1)%h.length;const X=[h[l],h[l2],b[l2],b[l]],sa=(X[1].x-X[0].x)*(X[3].y-X[0].y)-(X[1].y-X[0].y)*(X[3].x-X[0].x);if(sa>0.04)walls+=poly(X);}}put(s.wall,{d:walls});
 put(s.face,{d:poly(outer)+holes.map(h=>poly(h)).join('')});put(s.rim,{d:poly(outer)});put(s.register,{d:registerMarks(k,z)});
 const trim=(line,pad)=>poly(line.map(([x,y])=>xy(x*(1-pad/width),y*(1-pad/height),z)),false);
 put(s.bevel,{d:trim(verts.slice(0,4),.021),'stroke-width':cl(S*.003,.68,2.1)});
 put(s.shadow,{d:trim(verts.slice(3).concat([verts[0]]),.018),'stroke-width':cl(S*.004,.86,2.4)});
 const stripe=Array.from({length:k+1},(_,j)=>{const x=-width*.5+.088+j*.027,y=-height*.5+.03;return poly([xy(x,y,z),xy(x+.012,y+.016,z)],false)}).join('');
 put(s.keyway,{d:stripe,'stroke-width':cl(S*.004,.82,2.35)});
 for(let i=0;i<n;i++){let q=s.cells[i],c=project(items[i].id,k);put(q.anchor,{cx:f(c.x),cy:f(c.y)});if(q.bore)put(q.bore,{d:poly(xyzs(circles[i],z))});if(q.dead){let e=rad*.52;put(q.dead,{d:poly([xy(xx(i)-e,yy(i),z),xy(xx(i)+e,yy(i),z)],false)+poly([xy(xx(i),yy(i)-e,z),xy(xx(i),yy(i)+e,z)],false)});}
 if(q.lip){
     const shoulder=circles[i].map(([x,y])=>[xx(i)+(x-xx(i))*1.054,yy(i)+(y-yy(i))*1.054]);
     put(q.lip,{d:poly(xyzs(shoulder.slice(2,21),z),false),'stroke-width':cl(S*.0041,.77,2.14)});
   }
   const front=k===0&&axial>.19;
   const offset=front?rad+dy*(small&&n>=14?.262:.28):rad+.035,L=xy(xx(i),yy(i)+offset,z);
   const size=front?cl(dx*S*.16,small?12:short?12:14,small?16:short?15:23):cl(S*.028,small?7:short?6.7:8,15);
   const room=S*dx*.885;
   const word=front?brief(i,room/size):order(i);
   txt(q.word,word);
   const need=[...word].reduce((sum,c)=>sum+(c.charCodeAt(0)<128?.66:1),0);
   const font=front?Math.min(size,room/Math.max(need,1)):size;
   const frontAlpha=sm((axial-.2)/.56);
   const off=front?frontAlpha:(1-sm(Math.abs(p)/.57))*.76;
   put(q.word,{x:f(L.x),y:f(L.y),'font-size':f(font),opacity:f(off),'letter-spacing':front?'.005em':'.08em'});
 }}
 const markers=sets.map((_,k)=>project(focus,k));
 put(rail,{d:poly(markers,false),opacity:track*.86,stroke:night?'#f9d29c':'#945434','stroke-width':cl(S*.004,1.4,2.82)});
 for(let k=0;k<3;k++){const c=call[k],s=sets[k],mid=xy(0,-height*.5,zOf(k)),pt=markers[k],ok=items[fi].flags[k];
 const unit=small?cl(W*.039,13,19):short?13.2:cl(W*.022,16.5,30);
 const below=small?cl(W*.034,12,16):short?11.4:cl(W*.0185,14,22);
 const allot=small?W*.26:track>.53?W*.27:Math.abs(xy(0,0,0).x-xy(0,0,-depth).x)*.87;
 const col=Math.max(57,Math.min(W*.27,allot));
 const length=t=>[...t].reduce((sum,l)=>sum+(l.charCodeAt(0)<128?.6:1),0);
 const itemLabel=length(s.label)*unit<col*.94?s.label:(s.short||s.label);
 const keep=word=>length(word)>Math.floor(col/unit*1.4)?[...word].slice(0,Math.max(3,Math.floor(col/unit)-1)).join('')+'…':word;
 txt(c.top,keep(itemLabel));
 txt(c.desc,track>.5?(ok?'○ '+d.passLabel:'× '+d.failLabel):(s.members.length+' / '+n));
 put(c.top,{'font-size':unit});put(c.desc,{'font-size':below});
 const size=unit*Math.min(1,col/Math.max(1,c.top.getComputedTextLength())),sub=below*Math.min(1,col/Math.max(1,c.desc.getComputedTextLength()));
 put(c.top,{'font-size':size});put(c.desc,{'font-size':sub});
 const boxw=Math.max(c.top.getComputedTextLength(),c.desc.getComputedTextLength())+12;
 let ox=small?W*.854:mid.x;
 let oy=small?xy(0,0,zOf(k)).y-4:Math.min(...xyzs(verts,zOf(k)).map(a=>a.y))-(short?17:sub*1.88);
 let tx=small?W*.839:pt.x,ty=small?pt.y-5:cy1+(short?15:25);
 const tagX=cl(mix(ox,tx,track),boxw/2+5,W-boxw/2-5),tagY=cl(mix(oy,ty,track),size+4,H-sub*1.4-4),alpha=overview+sm((p-1.695)/.207);
 const contact=track>.4?pt:small?xy(width*.5,0,zOf(k)):mid, dest={x:tagX,y:tagY-(track>.5&&!small?13:0)};
 let joint=small?{x:dest.x-boxw/2-7,y:contact.y}: {x:dest.x,y:dest.y-5};
 put(c.lead,{d:poly([contact,joint,dest],false),opacity:f(alpha*.88),stroke:track>.5&&!ok?danger:light});
 const selRing=poly(xyzs(circ(x0,y0,rad*1.20,40),zOf(k)));put(c.halo,{d:selRing,opacity:f(track*.72)});put(c.outer,{d:selRing,stroke:ok?'#e8f8ed':'#ffae76','stroke-width':cl(S*.007,2.2,4),opacity:f(track)});
 const e=rad*.57;put(c.cross,{d:ok?'':poly([xy(x0-e,y0-e,zOf(k)),xy(x0+e,y0+e,zOf(k))],false)+poly([xy(x0+e,y0-e,zOf(k)),xy(x0-e,y0+e,zOf(k))],false),opacity:f(track),stroke:'#fff2d9','stroke-width':cl(S*.008,2.6,4.7)});
 put(c.bg,{x:f(tagX-boxw/2),y:f(tagY-size*.98),width:f(boxw),height:f(size+sub*1.57),opacity:f(alpha*.98)});
 put(c.top,{x:f(tagX),y:f(tagY),opacity:f(alpha),fill:ink});put(c.desc,{x:f(tagX),y:f(tagY+size*1.23),opacity:f(alpha),fill:track>.5&&!ok?danger:light});
 }
 return api;}
 function size(){
   const rect=svg.getBoundingClientRect();W=cl(Math.round(rect.width)||860,272,1750);H=cl(Math.round(rect.height)||500,172,1070);
   small=W<590&&H>W*.84;short=!small&&H<345;
   dim();put(svg,{viewBox:'0 0 '+W+' '+H,'data-small':String(small)});render(p,focus);
 }
 function pick(clientX,clientY){if(Math.abs(p-1)>.0001)return null;const pt=svg.createSVGPoint();pt.x=clientX;pt.y=clientY;const loc=pt.matrixTransform(svg.getScreenCTM().inverse()),z=0;for(let i=0;i<n;i++){const x=xx(i),y=yy(i);const a=xy(x-dx*.48,y-dy*.46,z),b=xy(x+dx*.48,y+dy*.52,z);if(loc.x>=a.x&&loc.x<=b.x&&loc.y>=a.y&&loc.y<=b.y)return items[i].id;}return null}
 const api={render,project,pick,resize:size,destroy(){obs.disconnect();svg.replaceChildren()}};svg.__register=api;size();const obs=new ResizeObserver(()=>{const b=svg.getBoundingClientRect();if(Math.round(b.width)!==W||Math.round(b.height)!==H)size()});obs.observe(svg);return api;
}
window.RegisterArt=Object.freeze({mount});})();
