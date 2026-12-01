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
const width=1.40,depth=.74,thick=.027,ink='#183b36',ivory='#f4f0e6',signal='#f27040';let seq=0;
function mount(svg,d,m){
 const gid='register-'+ ++seq+'-',items=m.items,n=items.length,sets=d.sets,idMap=new Map(items.map((x,i)=>[x.id,i]));
 const cols=n===8?4:n<=9?3:4,rows=Math.ceil(n/cols),dx=(width-.15)/cols,dy=n<=9?.255:.222,rad=Math.min(dx*.216,dy*.303),height=rows*dy+.146;
 const xx=i=>(i%cols-(cols-1)/2)*dx, yy=i=>(Math.floor(i/cols)-(rows-1)/2)*dy-.014;
 const verts=[[-width/2+.044,-height/2],[width/2-.08,-height/2],[width/2,-height/2+.08],[width/2,height/2-.025],[width/2-.025,height/2],[-width/2+.027,height/2],[-width/2,height/2-.027],[-width/2,-height/2+.044]];
 const circles=items.map((_,i)=>circ(xx(i),yy(i),rad));const beams=items.map((_,i)=>circ(xx(i),yy(i),rad*1.13));
 const zOf=k=>k===3?-depth*2-thick-.030:-depth*k;
 const rgb=[['#315d53','#204a43','#173d37','#9dc7b3'],['#57796c','#466d60','#2f574a','#b2c9b8'],['#919e89','#788b77','#637760','#d8e0c9']];
 let W=880,H=530,small=false,short=false,p=0,focus=d.focus,cam=null;svg.replaceChildren();put(svg,{'preserveAspectRatio':'xMidYMid meet'});
 const defs=E(svg,'defs');
 function gradient(id,cs){const g=E(defs,'linearGradient',{id:gid+id,gradientUnits:'objectBoundingBox',x1:'0%',y1:'0%',x2:'98%',y2:'73%'});for(let i=0;i<cs.length;i++)E(g,'stop',{offset:(i/(cs.length-1)), 'stop-color':cs[i]});return 'url(#'+gid+id+')';}
 const fills=rgb.map((v,i)=>gradient('face'+i,[v[0],v[1],v[2]]));const lf=gradient('light',['#ffb173','#f47343','#dd462f']);
 const crop=E(defs,'clipPath',{id:gid+'lens'}),viewCut=E(crop,'rect'),world=E(svg,'g',{'clip-path':'url(#'+gid+'lens)'});
 const emitter=E(world,'g',{'data-lamp-bank':'all-identities'}),lights=items.map(v=>P(emitter,{'data-light-id':v.id,fill:lf,'pointer-events':'fill'}));
 const sheets=Array(3);
 for(let k=2;k>=0;k--){const s=sets[k],g=E(world,'g',{'data-layer-id':s.id}),holes=items.map((it,i)=>it.flags[k]?i:-1).filter(i=>i>=0),back=P(g,{fill:rgb[k][2],'pointer-events':'none','fill-rule':'evenodd'}),side=P(g,{fill:rgb[k][2],'pointer-events':'none',stroke:rgb[k][2],'stroke-width':.35}),wall=P(g,{fill:'#102d28','pointer-events':'none'}),face=P(g,{'data-sheet-id':s.id,fill:fills[k],'fill-rule':'evenodd','pointer-events':'fill'}),deco=E(g,'g',{'pointer-events':'none'}),rim=P(deco,{fill:'none',stroke:rgb[k][3],'stroke-width':.85,opacity:.76}),register=P(deco,{fill:'none',stroke:rgb[k][3],'stroke-width':.78,opacity:.57});
 const cells=items.map((it,i)=>({anchor:E(deco,'circle',{r:0,'data-register-cell':it.id}),bore:it.flags[k]?P(deco,{'data-bore-id':it.id,fill:'none',stroke:rgb[k][3],'stroke-width':1.13}):null,dead:it.flags[k]?null:P(deco,{'data-solid-id':it.id,fill:'none',stroke:rgb[k][3],'stroke-width':.9,opacity:.47}),word:T(deco,'',{'text-anchor':'middle',fill:k===2?'#203b31':'#e5eee2','font-weight':580})}));sheets[k]={g,holes,back,side,wall,face,rim,register,cells};
 }
 const overlay=E(svg,'g',{'pointer-events':'none'}),rail=P(overlay,{fill:'none',stroke:'#955d42','stroke-width':1.45,'stroke-dasharray':'4 4'});
 const locator=P(overlay,{stroke:'#748579','stroke-width':.9,fill:'none'});
 const call=sets.map((s,k)=>({lead:P(overlay,{fill:'none',stroke:'#748171','stroke-width':1}),halo:P(overlay,{fill:'none',stroke:'#172c29','stroke-width':4.5}),outer:P(overlay,{fill:'none',stroke:signal,'stroke-width':2.1}),cross:P(overlay,{fill:'none',stroke:'#ffceae','stroke-width':2.1}),bg:E(overlay,'rect',{fill:ivory,rx:2}),top:T(overlay,'',{'text-anchor':'middle','font-weight':720}),desc:T(overlay,'',{'text-anchor':'middle'})}));
 const xy=(x,y,z)=>({x:cam.x+cam.s*(x*cam.cy-z*cam.sy),y:cam.y+cam.s*(y*cam.cp+(x*cam.sy+z*cam.cy)*cam.sp)});
 const xyzs=(arr,z)=>arr.map(([x,y])=>xy(x,y,z));
 function registerMarks(k,z){let v='';for(const [x,y,sx,sy]of[[-width*.5+.04,-height*.5+.035,1,1],[width*.5-.04,height*.5-.035,-1,-1]]){v+=poly([xy(x+.065*sx,y,z),xy(x,y,z),xy(x,y+.044*sy,z)],false);}const x=-width*.5+.13,y=height*.5-.033;for(let j=0;j<k+1;j++)v+=poly([xy(x+.021*j,y,z),xy(x+.021*j+.008,y-.026,z)],false);return v}
 function project(id,k){let i=idMap.get(id);if(typeof k==='string')k=sets.findIndex(s=>s.id===k);if(i===undefined||!Number.isInteger(k)||k<0||k>3)return null;return xy(xx(i),yy(i),zOf(k));}
 function pose(yaw,pitch,screenCenter,fit,aim){const cy=Math.cos(yaw*D),sy=Math.sin(yaw*D),cp=Math.cos(pitch*D),sp=Math.sin(pitch*D),pr=([x,y,z])=>[x*cy-z*sy,y*cp+(x*sy+z*cy)*sp],qs=fit.map(pr),xs=qs.map(q=>q[0]),ys=qs.map(q=>q[1]),lx=Math.min(...xs),rx=Math.max(...xs),ty=Math.min(...ys),by=Math.max(...ys),scale=Math.min(screenCenter[2]/(rx-lx||1),screenCenter[3]/(by-ty||1));const ct=aim?pr(aim):[(lx+rx)/2,(ty+by)/2];return {yaw,pitch,s:scale,world:aim||[0,0,-depth],ox:screenCenter[0],oy:screenCenter[1],u:ct[0],v:ct[1]};}
 const all=[0,2].flatMap(k=>verts.map(([x,y])=>[x,y,zOf(k)]));
 function render(v=0,chosen=d.focus){p=cl(+v||0,0,2);focus=idMap.has(chosen)?chosen:d.focus;let fi=idMap.get(focus)??0;
 const x0=xx(fi),y0=yy(fi),margin=small?15:30,start=pose(small?17:51,small?-56:14,[W*.5,H*.56,W-2*margin,H-(small?62:short?54:100)],all,null);
 const plan=pose(0,0,[W*.5,H*.49,W-2*margin,H-(small?26:46)],all,null);
 const focusFit=[0,2].flatMap(k=>[[-.12,-.16],[.12,.16]].map(([x,y])=>[x0+x,y0+y,zOf(k)]));
 const end=pose(small?18:65,small?-67:-12,[W*(small?.40:.50),H*(small?.5:.46),W*(small?.65:.73),H*(small?.77:.46)],focusFit,[x0,y0,-depth]);
 const t=sm(p<=1?p:p-1),a=p<=1?start:plan,b=p<=1?plan:end,yaw=mix(a.yaw,b.yaw,t),pitch=mix(a.pitch,b.pitch,t),cy=Math.cos(yaw*D),sy=Math.sin(yaw*D),cp=Math.cos(pitch*D),sp=Math.sin(pitch*D),S=Math.exp(mix(Math.log(a.s),Math.log(b.s),t));
 // Interpolate a true world-space look-at target. Overview layers are symmetric around Z=-depth.
 const aim=p<=1?[0,0,-depth]:[x0*t,y0*t,-depth],u=aim[0]*cy-aim[2]*sy,vv=aim[1]*cp+(aim[0]*sy+aim[2]*cy)*sp;
 cam={cy,sy,cp,sp,s:S,x:mix(a.ox,b.ox,t)-S*u,y:mix(a.oy,b.oy,t)-S*vv};
 put(svg,{'data-camera-yaw':f(yaw),'data-camera-pitch':f(pitch),'data-zoom':f(S),'data-position':f(p),'data-focus':focus,'data-compact':small});
 const axial=1-sm(Math.abs(p-1)/.48),track=sm((p-1.26)/.47),overview=1-sm((p-.38)/.47);
 // The near-camera view is a deliberate optical crop, not a change to the data sheets.
 const cy0=mix(0,small?13:15,track),cy1=mix(H,small?H-13:short?H-43:H-74,track);
 put(viewCut,{x:0,y:f(cy0),width:W,height:f(cy1-cy0)});
 const hi=small?9:12,kr=small?13:18;let lineD='';for(const [ax,ay,sg,tg] of [[1,cy0+1,1,1],[W-1,cy0+1,-1,1],[1,cy1-1,1,-1],[W-1,cy1-1,-1,-1]])lineD+='M'+(ax+sg*kr)+','+ay+'H'+ax+'v'+tg*hi;
 put(locator,{d:lineD,opacity:f(track*.70)});
 const emission=sm(1-Math.abs(yaw)/42)*sm(1-Math.abs(pitch)/38);
 for(const lt of lights)put(lt,{fill:emission>.98?lf:'rgb('+[129+Math.round(emission*120),100+Math.round(emission*30),75-Math.round(emission*6)].join(',')+')'});
 for(let i=0;i<n;i++)put(lights[i],{d:poly(xyzs(beams[i],zOf(3)))});
 for(let k=2;k>=0;k--){const s=sheets[k],z=zOf(k),outer=xyzs(verts,z),rear=xyzs(verts,z-thick),holes=s.holes.map(i=>xyzs(circles[i],z)),backHoles=s.holes.map(i=>xyzs(circles[i],z-thick));
 put(s.back,{d:poly(rear)+backHoles.map(h=>poly(h)).join('')});let side='';for(let j=0;j<outer.length;j++){const l=(j+1)%outer.length;side+=poly([outer[j],rear[j],rear[l],outer[l]]);}put(s.side,{d:side});
 // Draw each internal bore wall as a narrow visible half-ring, not a disk over its aperture.
 let walls='';for(let j=0;j<holes.length;j++){const h=holes[j],b=backHoles[j];for(let l=0;l<h.length;l++){const l2=(l+1)%h.length;const X=[h[l],h[l2],b[l2],b[l]],sa=(X[1].x-X[0].x)*(X[3].y-X[0].y)-(X[1].y-X[0].y)*(X[3].x-X[0].x);if(sa>0.04)walls+=poly(X);}}put(s.wall,{d:walls});
 put(s.face,{d:poly(outer)+holes.map(h=>poly(h)).join('')});put(s.rim,{d:poly(outer)});put(s.register,{d:registerMarks(k,z)});
 for(let i=0;i<n;i++){let q=s.cells[i],c=project(items[i].id,k);put(q.anchor,{cx:f(c.x),cy:f(c.y)});if(q.bore)put(q.bore,{d:poly(xyzs(circles[i],z))});if(q.dead){let e=rad*.52;put(q.dead,{d:poly([xy(xx(i)-e,yy(i),z),xy(xx(i)+e,yy(i),z)],false)+poly([xy(xx(i),yy(i)-e,z),xy(xx(i),yy(i)+e,z)],false)});}
 const label=k===0&&axial>.26?(items[i].short||items[i].label):String(i+1).padStart(2,'0');
 const offset=k===0&&axial>.26?rad+.050:rad+.034;let L=xy(xx(i),yy(i)+offset,z);
 const font=k===0&&axial>.26?cl(S*.041,small?10.2:11,small?13:20):cl(S*.025,small?6.6:7.5,13);
 put(q.word,{x:f(L.x),y:f(L.y),'font-size':f(font),opacity:k===0?(.42+.57*axial)*(1-.92*track):.51*(1-.94*track)});txt(q.word,label);
 }}
 const markers=sets.map((_,k)=>project(focus,k));
 put(rail,{d:poly(markers,false),opacity:track*.8});
 for(let k=0;k<3;k++){const c=call[k],s=sets[k],mid=xy(0,-height*.5,zOf(k)),pt=markers[k],ok=items[fi].flags[k];
 const size=small?12.7:short?11.6:16.5,sub=small?10.9:short?9.4:13,baseLabel=(small||short)?(s.short||s.label):s.label;txt(c.top,baseLabel);txt(c.desc,track>.5?(ok?'○ '+d.passLabel:'× '+d.failLabel):('开孔 '+s.members.length+' / '+n));
 put(c.top,{'font-size':size});put(c.desc,{'font-size':sub});
 const boxw=Math.max(c.top.getComputedTextLength(),c.desc.getComputedTextLength())+12;
 let ox=small?Math.max(...xyzs(verts,zOf(k)).map(a=>a.x))-boxw*.46:mid.x;
 let oy=small?Math.min(...xyzs(verts,zOf(k)).map(a=>a.y))+8:Math.min(...xyzs(verts,zOf(k)).map(a=>a.y))-(short?12:17);
 let tx=small?pt.x+Math.max(52,W*.17):pt.x,ty=small?pt.y-1:cy1+(short?15:24);
 const tagX=cl(mix(ox,tx,track),boxw/2+5,W-boxw/2-5),tagY=cl(mix(oy,ty,track),size+4,H-sub*1.4-4),alpha=overview+track;
 const contact=track>.4?pt:mid, dest={x:tagX,y:tagY-(track>.5&&!small?13:0)};
 let joint=small&&track>.5?{x:dest.x-boxw/2-7,y:contact.y}: {x:dest.x,y:dest.y-5};
 put(c.lead,{d:poly([contact,joint,dest],false),opacity:f(alpha*.88),stroke:track>.5&&!ok?'#aa5238':'#819080'});
 const selRing=poly(xyzs(circ(x0,y0,rad*1.20,40),zOf(k)));put(c.halo,{d:selRing,opacity:f(track*.72)});put(c.outer,{d:selRing,stroke:ok?'#ffe0bf':'#ff9c72',opacity:f(track)});
 const e=rad*.57;put(c.cross,{d:ok?'':poly([xy(x0-e,y0-e,zOf(k)),xy(x0+e,y0+e,zOf(k))],false)+poly([xy(x0+e,y0-e,zOf(k)),xy(x0-e,y0+e,zOf(k))],false),opacity:f(track),stroke:'#ffe2cd','stroke-width':2.8});
 put(c.bg,{x:f(tagX-boxw/2),y:f(tagY-size*.98),width:f(boxw),height:f(size+sub*1.57),opacity:f(alpha*.98)});
 put(c.top,{x:f(tagX),y:f(tagY),opacity:f(alpha),fill:ink});put(c.desc,{x:f(tagX),y:f(tagY+size*1.23),opacity:f(alpha),fill:track>.5&&!ok?'#ac3e26':'#50675d'});
 }
 return api;}
 function size(){const rect=svg.getBoundingClientRect();W=cl(Math.round(rect.width)||860,295,1250);H=cl(Math.round(rect.height)||500,240,690);small=W<550;short=H<340;put(svg,{viewBox:'0 0 '+W+' '+H});render(p,focus);}
 function pick(clientX,clientY){if(Math.abs(p-1)>.0001)return null;const pt=svg.createSVGPoint();pt.x=clientX;pt.y=clientY;const loc=pt.matrixTransform(svg.getScreenCTM().inverse()),z=0;for(let i=0;i<n;i++){const x=xx(i),y=yy(i);const a=xy(x-dx*.48,y-dy*.46,z),b=xy(x+dx*.48,y+dy*.52,z);if(loc.x>=a.x&&loc.x<=b.x&&loc.y>=a.y&&loc.y<=b.y)return items[i].id;}return null}
 const api={render,project,pick,resize:size,destroy(){obs.disconnect();svg.replaceChildren()}};svg.__register=api;size();const obs=new ResizeObserver(()=>{const b=svg.getBoundingClientRect();if(Math.round(b.width)!==W||Math.round(b.height)!==H)size()});obs.observe(svg);return api;
}
window.RegisterArt=Object.freeze({mount});})();
