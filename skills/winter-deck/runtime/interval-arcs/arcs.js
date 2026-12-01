/* The surface mesh is the dataset: a fixed angle maps to exactly one time on
   every layer. Project once in orthographic 3D and paint far-to-near. Persistent
   local SVG face instances make the cut and the temporal intervals reversible. */
(()=>{
'use strict';
const NS='http://www.w3.org/2000/svg',D=Math.PI/180,START=-117,SWEEP=240,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,sm=t=>(t=clamp(t),t*t*(3-2*t)),fixed=n=>Math.round(n*100)/100;
const v=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t)),rgb=a=>'rgb('+a.map(x=>Math.round(clamp(x,0,255))).join(',')+')',dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const attr=(n,d)=>{for(const [a,x] of Object.entries(d)){const z=String(x);if(n.getAttribute(a)!==z)n.setAttribute(a,z)}return n};
const add=(n,e,d,t)=>{const q=document.createElementNS(NS,e);attr(q,d||{});if(t!=null)q.textContent=t;n.append(q);return q};
const ink='#d7e4f7',rule='#7890b5',orange='#ff7954',bg=[16,24,46];let serial=0;
function mount(svg,data,model){
 const id='intarc-'+(++serial),rows=data.rows,N=rows.length,span=model.span,T=t=>START+SWEEP*t/span,clock=t=>{const z=data.origin.split(':').map(Number),k=Math.floor(z[0]*3600+z[1]*60+z[2]+t)%86400;return [k/3600,(k%3600)/60,k%60].map(x=>String(Math.floor(x)).padStart(2,'0')).join(':')};
 const R=153,inner=125,length=Math.min(216,Math.max(108,rows.length*15.7)),lane=length/N,half=Math.min(9.4,lane*.355);
 const polar=(th,r,y)=>[r*Math.sin(th*D),y,r*Math.cos(th*D)];let w=800,h=550,mob=false,lastP=-1,now=-1,current,proj,scl,cx,cy,lastOverride=null;
 const items=rows.map((x,i)=>({row:x,i,y:(i-(N-1)*.5)*lane,a:T(x.start),b:T(x.end),faces:[],hit:false}));
 svg.replaceChildren();svg.style.overflow='hidden';const def=add(svg,'defs'),back=add(svg,'g',{'aria-hidden':true}),scene=add(svg,'g',{'aria-hidden':true}),over=add(svg,'g',{'aria-hidden':true}),labels=add(svg,'g',{'aria-hidden':true});let num=0;
 const families={
  crown:[[0,[52,79,148]],[.18,[110,151,226]],[.32,[175,205,248]],[.40,[232,246,255]],[.48,[187,213,250]],[.67,[117,158,226]],[.84,[87,123,200]],[1,[179,207,245]]],
  outside:[[0,[35,51,93]],[.18,[49,70,131]],[.38,[82,125,211]],[.43,[91,137,218]],[.61,[49,76,146]],[.85,[33,51,102]],[1,[85,122,195]]],
  inside:[[0,[28,42,80]],[.26,[44,63,111]],[.51,[69,90,148]],[.78,[41,58,104]],[1,[67,88,145]]]};
 const tipMarks=[0,1].map(()=>({line:add(over,'path',{fill:'none',stroke:'#a7b8d6','stroke-width':.95}),dot:add(over,'circle',{r:2.5,fill:'#e0efff'}),text:add(labels,'text',{'font-family':'ui-monospace,Menlo,monospace','font-size':13,'font-weight':650,'letter-spacing':.5,fill:'#e2edfc','paint-order':'stroke',stroke:'#10182e','stroke-width':3,'stroke-linejoin':'round'})}));
 const tailCall={line:add(over,'path',{fill:'none',stroke:'#ffa985','stroke-width':1.05}),dot:add(over,'circle',{r:2.3,fill:'#ffad84'}),text:add(labels,'text',{'font-family':'-apple-system,BlinkMacSystemFont,"PingFang SC",Arial,sans-serif','font-weight':650,fill:'#f8e4d9','paint-order':'stroke',stroke:'#10182e','stroke-width':3.5,'stroke-linejoin':'round'})};

 const guides=add(back,'path',{fill:'none',stroke:rule,'stroke-width':.8,'stroke-linecap':'round',opacity:.6});
 const ticks=add(back,'path',{fill:'none',stroke:'#b5c6e3','stroke-width':1,'stroke-linecap':'round',opacity:.68});
 const guideText=[0,1].map(()=>add(labels,'text',{'font-family':'ui-monospace,Menlo,monospace','font-size':12,fill:'#c5d7f1','paint-order':'stroke',stroke:'#10182e','stroke-width':3,'stroke-linejoin':'round'}));
 const cursorWire=add(over,'path',{fill:'none',stroke:'#faab8b','stroke-width':.9,'stroke-dasharray':'1.4 4.8','stroke-linecap':'round'}),pointer=add(over,'path',{fill:'none',stroke:orange,'stroke-width':1.4}),ctext=add(labels,'text',{'font-family':'ui-monospace,Menlo,monospace','font-size':13,'font-weight':650,fill:'#ffc3aa','paint-order':'stroke',stroke:'#10182e','stroke-width':4,'stroke-linejoin':'round'});
 const rays=[],cloud=[];
 function face(o,kind,t,vs){const key=id+'-'+(++num),el=add(o.group,'path',{id:key,'data-surface':kind,'data-theta':fixed(t),'stroke-linejoin':'round'});const use=add(scene,'use',{href:'#'+key,'data-owner':o.row.id});const f={el,use,t,kind,vs,o,rank:num};o.faces.push(f);rays.push(f);return f}
 function section(t,o){return [polar(t,inner,o.y+half),polar(t,R,o.y+half),polar(t,R,o.y-half),polar(t,inner,o.y-half)];}
 for(const o of items){
  const {row,a,b,y}=o;o.grad={};
  for(const [kind,cols]of Object.entries(families)){
   const key=id+'-m'+o.i+'-'+kind,n=add(def,'linearGradient',{id:key,gradientUnits:'userSpaceOnUse'});
   const stops=cols.map(([off,col])=>({n:add(n,'stop',{offset:off}),color:col}));o.grad[kind]={id:key,n,stops};
  }
  o.group=add(def,'g',{'data-record-id':row.id,'data-start':row.start,'data-end':row.end,'data-start-angle':fixed(a),'data-end-angle':fixed(b),'data-y':fixed(y)});
  const step=Math.max(1,Math.ceil((b-a)/7.7));for(let i=0;i<step;i++){
   const t1=lerp(a,b,i/step),t2=lerp(a,b,(i+1)/step),mid=(t1+t2)/2,P=(t,rad,sy)=>polar(t,rad,y+sy*half);
   const top=[P(t1,R,1),P(t2,R,1),P(t2,inner,1),P(t1,inner,1)],bot=[P(t1,inner,-1),P(t2,inner,-1),P(t2,R,-1),P(t1,R,-1)];
   face(o,'crown',mid,top);face(o,'outside',mid,[top[0],bot[3],bot[2],top[1]]);face(o,'inside',mid,[top[3],top[2],bot[1],bot[0]]);face(o,'base',mid,bot);cloud.push(...top,...bot);
  }
  face(o,'start',a,section(a,o));face(o,'end',b,section(b,o));
  o.scar=add(over,'path',{fill:'#ff825b','stroke-linejoin':'round'});
  o.seam=add(over,'path',{'data-cut-id':row.id,fill:'none','stroke-linejoin':'round','stroke-linecap':'round',stroke:orange,'stroke-width':3});
  o.flare=add(over,'circle',{r:2.0,fill:'#ffcfad'});
 }
 // In overview, a band carries the pattern of a signed, machined edge: a
 // bright crown, a darker outer wall and a real radial cut at each endpoint.
 function size(){
  const rect=svg.getBoundingClientRect();mob=rect.width>0&&rect.width<515;
  w=mob?492:800;h=mob?382:535;attr(svg,{viewBox:'0 0 '+w+' '+h,'data-compact':mob});
 }
 function frame(az,el,roll){
   const c=Math.cos(az*D),s=Math.sin(az*D),u=Math.cos(el*D),v=Math.sin(el*D),cr=Math.cos(roll*D),sr=Math.sin(roll*D);
   const X=[c,0,-s],Y=[s*v,-u,c*v],Z=[s*u,v,c*u];return{x:X.map((a,i)=>a*cr-Y[i]*sr),y:X.map((a,i)=>a*sr+Y[i]*cr),z:Z,az,el,roll};
 }
 function rig(p,override){
  // Keep the initial negative space visible; read a section from its outer face.
  const pk=T(override??model.peakAt),tail=T(model.tailAt),yaw0=-31,yp=pk-25,yt=tail+12;
  const ss=sm(p),tt=sm(p-1);
  return frame(lerp(lerp(yaw0,yp,ss),yt,tt),lerp(lerp(30,18,ss),31,tt),lerp(lerp(-21,-9,ss),13,tt));
 }
 const line=vs=>vs.map((p,i)=>(i?'L':'M')+fixed(p.x)+' '+fixed(p.y)).join('');
 const path3=vs=>line(vs.map(proj));
 const axisOf=(ang,rr,y)=>proj(polar(ang,rr,y));
 const hitNow=(row,t)=>t>=row.start&&t<row.end;
 function render(p=0,cursorOverrideSeconds=null){
  p=clamp(Number(p)||0,0,2);lastP=p;lastOverride=p===1&&Number.isFinite(cursorOverrideSeconds)?clamp(cursorOverrideSeconds,0,span):null;const c=rig(p,lastOverride),u=sm(p),v2=sm(p-1),ph=sm((p-.03)/.64);
  now=lastOverride??(p<=0?-1:lerp(lerp(0,model.peakAt,u),model.tailAt,v2));const th=now<0?START:T(now),active=items.filter(o=>hitNow(o.row,now));
  for(const o of items){o.hit=hitNow(o.row,now);attr(o.group,{'data-hit':o.hit});}
  // Fit projected sample points, not an ornamental box. Reserve an outside
  // gutter for endpoint time labels. Projection is orthographic at all stops.
  let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity;
  for(const wp of cloud){const x=dot(wp,c.x),y=dot(wp,c.y);loX=Math.min(loX,x);hiX=Math.max(hiX,x);loY=Math.min(loY,y);hiY=Math.max(hiY,y);}
  const gy=length/2+lane*.34, rGuide=R+12;
  for(let a=START;a<=START+SWEEP;a+=5){const wp=polar(a,rGuide,gy),x=dot(wp,c.x),y=dot(wp,c.y);loX=Math.min(loX,x);hiX=Math.max(hiX,x);loY=Math.min(loY,y);hiY=Math.max(hiY,y);}
  const s0=Math.min((w-(mob?76:110))/(hiX-loX||1),(h-(mob?61:84))/(hiY-loY||1));
  const tailBand=items.find(o=>o.row.id===model.tailIds[0])||items[items.length-1],ratio=(tailBand.b-tailBand.a)/SWEEP,boostTail=clamp(.53/(ratio+.085),1.37,3.03);
  const tpoles=items.filter(o=>model.tailIds.includes(o.row.id)).map(o=>polar(T(model.tailAt),(inner+R)*.5,o.y)), focus=tpoles.length?tpoles.reduce((a,z)=>a.map((v,j)=>v+z[j]/tpoles.length),[0,0,0]):polar(T(model.tailAt),R,0);
  scl=s0*lerp(1,boostTail,v2);const xx=lerp((loX+hiX)/2,dot(focus,c.x),v2*.95),yy=lerp((loY+hiY)/2,dot(focus,c.y),v2*.95);
  cx=w*lerp(.5,.465,v2)-scl*xx;cy=h*lerp(.507,.50,v2)-scl*yy;
  proj=P=>({x:cx+dot(P,c.x)*scl,y:cy+dot(P,c.y)*scl,z:dot(P,c.z)});current=c;
  let curve=[],tick='';for(let i=0;i<=72;i++){curve.push(polar(START+SWEEP*i/72,rGuide,gy));}
  for(let i=0;i<=24;i++){const a=START+SWEEP*i/24,major=i%4===0;tick+=path3([polar(a,rGuide-1,gy),polar(a,rGuide+(major?6:2.5),gy)]);}
  attr(guides,{d:path3(curve)});attr(ticks,{d:tick});
  const ends=[axisOf(START,rGuide+9,gy),axisOf(START+SWEEP,rGuide+9,gy)],occupied=[];
  [0,1].forEach(i=>{let s=ends[i],dx=s.x-w*.5,dy=s.y-h*.5,len=Math.max(1,Math.hypot(dx,dy)),a=dx>0?'start':'end',x=s.x+8*dx/len,y=s.y+9*dy/len-2;if(a==='start'&&x>w-65){x=w-5;a='end'}if(a==='end'&&x<65){x=5;a='start'};attr(guideText[i],{x:fixed(x),y:fixed(clamp(y,16,h-5)),'text-anchor':a,'font-size':mob?13:13,opacity:fixed((1-ph)*(1-v2))});guideText[i].textContent=i?'终 '+clock(span):'始 '+clock(0);if(ph<.3){const Y=clamp(y,16,h-5),tw=84;occupied.push({l:x-(a==='end'?tw:0),r:x+(a==='start'?tw:0),t:Y-14,b:Y+3});}});
  for(const o of items){
   const a=axisOf(c.az-75,R,o.y),b=axisOf(c.az+75,R,o.y);
   const mute=ph*(o.hit?0:lerp(.63,.77,v2)),laneShift=(o.i/(N-1||1)-.5)*10;
   for(const [k,g]of Object.entries(o.grad)){
    attr(g.n,{x1:fixed(a.x),y1:fixed(a.y),x2:fixed(b.x),y2:fixed(b.y)});
    for(const st of g.stops){const col=st.color.map((v,i)=>v+(i===2?laneShift*.4:laneShift));attr(st.n,{'stop-color':rgb(v(col,bg,mute))});}
   }
  }
  const sorted=[];
  for(const f of rays){
   const ea=(f.t-c.az)*D,co=Math.cos(ea),si=Math.sin(ea),type=f.kind;
   const visible=type==='crown'||(type==='outside'&&co>-.025)||(type==='inside'&&co<.025)||(type==='start'&&si>-.035)||(type==='end'&&si<.035);
   if(!visible){attr(f.use,{display:'none'});continue}attr(f.use,{display:'inline'});
   const q=f.vs.map(proj);f.depth=q.reduce((z,g)=>z+g.z,0)/q.length;
   const gr=f.o.grad[f.kind],col=gr?'url(#'+gr.id+')':rgb(v(f.kind==='end'?[189,212,244]:[92,124,183],bg,ph*(f.o.hit?0:lerp(.65,.78,v2))));
   // Circular edges are true projected curves, not a faceted polygonal silhouette.
   let outline='M'+fixed(q[0].x)+' '+fixed(q[0].y);
   for(let j=0;j<4;j++){const k=(j+1)%4,A=f.vs[j],B=f.vs[k],ia=Math.hypot(A[0],A[2]),ib=Math.hypot(B[0],B[2]);
    if(Math.abs(A[1]-B[1])<.001&&Math.abs(ia-ib)<.001&&Math.hypot(A[0]-B[0],A[2]-B[2])>.001){const x=(A[0]+B[0])*.5,z=(A[2]+B[2])*.5,den=(x*x+z*z)/(ia*ia),v=proj([x/den,A[1],z/den]);outline+='Q'+fixed(v.x)+' '+fixed(v.y)+' '+fixed(q[k].x)+' '+fixed(q[k].y);}
    else outline+='L'+fixed(q[k].x)+' '+fixed(q[k].y);
   }
   attr(f.el,{d:outline+'Z',fill:col,stroke:col,'stroke-width':.45});
   sorted.push(f);
  }
  sorted.sort((a,b)=>a.depth-b.depth||a.rank-b.rank);
  // Maintain actual DOM identities when the camera rotates and faces exchange depth.
  let prev=null;for(const f of sorted){const desired=prev?prev.nextSibling:scene.firstChild;if(desired!==f.use)scene.insertBefore(f.use,desired);prev=f.use;}
  let top=axisOf(th,R+.7,gy+lane*.16),bot=axisOf(th,R+.7,-gy-lane*.18);
  attr(cursorWire,{d:line([top,bot]),opacity:fixed(ph*lerp(.86,.45,v2))});const lab=clock(Math.max(0,now));
  let isLeft=top.x<w*.52,dir=isLeft?-1:1,tx=clamp(top.x+dir*(mob?17:31),93,w-93),ty=clamp(top.y-(mob?14:23),20,h-11);
  attr(pointer,{d:line([top,{x:tx,y:ty}]),opacity:fixed(ph*(1-v2))});attr(ctext,{x:fixed(tx+dir*4),y:fixed(ty-2),'text-anchor':isLeft?'end':'start','font-size':mob?14:15,opacity:fixed(ph*(1-v2))});ctext.textContent='切面 '+lab;
  for(const o of items){
   const a0=Math.max(o.a,th-1.05),a1=Math.min(o.b,th+1.05),sa=section(a0,o).map(proj),sb=section(a1,o).map(proj),sc=section(th,o).map(proj);
   attr(o.scar,{d:line([sa[0],sb[0],sb[1],sb[2],sa[2],sa[1]])+'Z',opacity:o.hit?fixed(ph):0});
   attr(o.seam,{d:line([sc[0],sc[1],sc[2]]),opacity:o.hit?fixed(ph):0,'data-active':String(o.hit),'stroke-width':mob?2.5:3.2});
   attr(o.flare,{cx:fixed(sc[1].x),cy:fixed(sc[1].y),opacity:o.hit?fixed(ph):0,r:mob?2.1:2.8});
  }
  // Two physical end labels identify particular native ribbons; the tail shot
  // follows the remaining observed row, not an enlarged replacement interval.
  function callout(g,hit,text,side,dy,op){
   const x1=clamp(hit.x+side*(mob?24:28),10,w-10),x2=clamp(x1+side*(mob?21:24),15,w-15);let side2=side,y1=clamp(hit.y+dy,20,h-16);
   const full=text.length*(mob?8:8);if(x2+side*full<6||x2+side*full>w-6)side2=-side;
   if(op>.5&&occupied.length){
    const xx=x2+4*side2,T={l:xx+(side2<0?-full:0)-3,r:xx+(side2>0?full:0)+3};
    const tries=[y1,hit.y+Math.sign(dy)*38,hit.y-dy,hit.y-Math.sign(dy)*38];
    for(const y of tries){const q=clamp(y,20,h-16);if(!occupied.some(b=>T.l<b.r+3&&T.r>b.l-3&&q-17<b.b+3&&q+1>b.t-3)){y1=q;break}}
    occupied.push({...T,t:y1-17,b:y1+1});
   }
   attr(g.line,{d:line([hit,{x:x1,y:y1},{x:x2,y:y1}]),opacity:fixed(op*.76)});attr(g.dot,{cx:fixed(hit.x),cy:fixed(hit.y),opacity:fixed(op)});
   attr(g.text,{x:fixed(x2+side2*4),y:fixed(y1-3),'font-size':mob?13:14,'text-anchor':side2<0?'end':'start',opacity:fixed(op)});g.text.textContent=text;
  }
  const o0=items.find(q=>q.row.start===0)||items[0],ol=items.find(q=>model.lastIds.includes(q.row.id))||items.at(-1);
  const t0=axisOf(o0.a+.18*(o0.b-o0.a),R,o0.y+half),t1=axisOf(ol.a+.7*(ol.b-ol.a),R,ol.y+half);
  callout(tipMarks[0],t0,o0.row.id,t0.x<w*.56?-1:1,mob?17:22,(1-ph));
  callout(tipMarks[1],t1,ol.row.id,t1.x<w*.51?-1:1,t1.y<h*.42?-(mob?15:19):(mob?16:22),(1-ph)*(ol===o0?0:1));
  const terminal=axisOf(T(model.tailAt),(R+inner)*.5,tailBand.y+half);const tailtext=model.tailIds.length===1?tailBand.row.id+'  /  '+tailBand.row.label:model.tailIds.join(' + ');
  callout(tailCall,terminal,tailtext,terminal.x>w*.55?-1:1,-(mob?36:53),v2);
  attr(svg,{'data-position':fixed(p),'data-cursor':now<0?'none':fixed(now),'data-cursor-angle':fixed(th),'data-camera-yaw':fixed(c.az),'data-camera-elevation':fixed(c.el),'data-sweep-deg':SWEEP,'data-unit-px':fixed(scl),'data-hits':active.map(o=>o.row.id).join(',')});
 }
 function getGeom(id){const o=items.find(q=>q.row.id===id);if(!o)return null;return {startAngle:o.a,endAngle:o.b,start:o.row.start,end:o.row.end,hit:o.hit,layer:o.i,cursor:now,startPoint:axisOf(o.a,R,o.y),endPoint:axisOf(o.b,R,o.y),cutPoint:now<0?null:axisOf(T(now),R,o.y)};}
 const api={render,getGeom,resize(){size();render(Math.max(0,lastP),lastOverride);}};svg.__art=api;size();render(0);const ro=typeof ResizeObserver==='function'?new ResizeObserver(()=>{const small=svg.getBoundingClientRect().width<515;if(small!==mob)api.resize()}):null;ro?.observe(svg);api.destroy=()=>{ro?.disconnect();svg.replaceChildren();delete svg.__art};return api;
}
window.ArcShape=Object.freeze({mount});})();
