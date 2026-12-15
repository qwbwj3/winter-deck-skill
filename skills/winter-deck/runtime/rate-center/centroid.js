/* A planar proportional-area comparison. Circle faces share one projection.
   The ruler and both abscissas are fixed, including at zero and at 100%.
   Separation on y is only for legibility, not an extra variable. */
(()=>{
'use strict';
const ns='http://www.w3.org/2000/svg',clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b)),mix=(x,y,t)=>x+(y-x)*t,smooth=x=>(x=clamp(x),x*x*(3-2*x));
const num=x=>Number(x.toFixed(3));
const set=(n,props)=>{for(const k in props)if(n.getAttribute(k)!==String(props[k]))n.setAttribute(k,props[k]);return n};
const put=(parent,name,props={},s)=>{const n=document.createElementNS(ns,name);parent.append(n);if(s!==undefined)n.textContent=s;return set(n,props)};
const path=(g,p={})=>put(g,'path',{fill:'none','stroke-linejoin':'round','stroke-linecap':'round',...p});
const route=(...pairs)=>pairs.map(([x,y],i)=>(i?'L':'M')+num(x)+' '+num(y)).join('');
const txt=(el,s)=>{if(el.textContent!==s)el.textContent=s};
const ink='var(--ink)',light='var(--sub)',line='var(--axis)',red='var(--hot)',paper='var(--paper)';
const word=(g,v,attrs)=>put(g,'text',{fill:ink,'text-anchor':'middle','font-family':'var(--sans)',...attrs},v);
let seq=0;
function domain(a,b){
 const low=Math.min(a,b),high=Math.max(a,b),spread=high-low;
 const step=[.01,.02,.025,.05,.1,.125,.2,.25].find(x=>x*4>=spread-1e-10)||.25;
 const first=clamp(Math.min(Math.floor((low+1e-10)/step)-1,Math.round((low+high)/2/step)-2),0,Math.round(1/step)-4);
 const last=Math.max(first+4,Math.min(Math.round(1/step),Math.ceil((high-1e-10)/step)+1));
 const ticks=Array.from({length:last-first+1},(_,i)=>Number(((first+i)*step).toFixed(5)));
 return{ticks,lo:ticks[0],hi:ticks.at(-1)};
}
function mount(svg,d,m){
 const edition=document.documentElement.dataset.edition,night=edition==='scope',block=edition==='block';
 const paint=night?[
  ['#ddfff5','#88eadf','#44c1bb','#289b9e','#146076','#0f484d','#a5f8ef'],
  ['#fcf9e0','#e9e4ca','#c7bda5','#938d7a','#5e6158','#393f3a','#f6efd1']
 ]:block?[
  ['#99b3ff','#4269eb','#2047d2','#0e2fa3','#0b226b','#071749','#1538b8'],
  ['#f5fbff','#cad7e9','#a3b3cd','#788eb2','#526384','#263a65','#4d607f']
 ]:[
  ['#9fc9c1','#4a8d80','#27695e','#174d45','#103830','#072925','#1d6458'],
  ['#ffffeb','#e9dfbd','#c3b48f','#a39873','#736344','#4c4835','#735d34']
 ];
 const r=m.rates,actual=m.weights[0],scale=domain(...r),id='wdScale'+(++seq)+'-',pc=x=>m.percent(x)+'%';
 svg.replaceChildren();
 set(svg,{'aria-label':d.rateLabel+'从左向右递增。两个圆心的位置是各组比率，圆面大小表示各组占比，指针标出平均结果。',preserveAspectRatio:'xMidYMid meet'});
 const defs=put(svg,'defs'),grid=put(svg,'g'),leads=put(svg,'g'),art=put(svg,'g'),fore=put(svg,'g'),type=put(svg,'g');
 function grad(name,stops,attrs={},radial=false){
   const gid=id+name,g=put(defs,radial?'radialGradient':'linearGradient',{id:gid,...attrs});
   for(const [offset,color,opacity=1]of stops)put(g,'stop',{offset,'stop-color':color,'stop-opacity':opacity});
   return 'url(#'+gid+')';
 }
 const shade=grad('shade',[[0,'#0b171a',night?.85:.29],[.72,'#11201d',night?.44:.15],[1,'#061718',0]],{},true);
 const axis=path(grid,{stroke:ink,'stroke-width':1.6,'data-axis':true});
 const marks=scale.ticks.map(t=>{
   const g=put(grid,'g',{'data-axis-tick':true,'data-rate':t});
   const bar=put(g,'line',{stroke:ink,'stroke-width':1.6}),tLabel=word(g,Number((t*100).toFixed(2))+'%',{fill:light,'font-weight':550});
   return {t,g,bar,tLabel};
 });
 const rule=path(grid,{stroke:line,'stroke-width':1});
 const link=path(grid,{stroke:line,'stroke-dasharray':'4 7','stroke-width':1.4});
 const discs=d.groups.map(({id,label},i)=>{
   const c=paint[i],key='rim'+i,g=put(art,'g',{'data-group-id':id});
   const side=grad(key,[[0,c[5]],[.13,c[4]],[.24,c[2]],[.37,c[3]],[.69,c[4]],[.93,c[5]],[1,c[4]]]);
   const enamel=grad('enamel'+i,[[0,c[0]],[.16,c[1]],[.58,c[2]],[.92,c[3]],[1,c[4]]],{x1:'18%',y1:'-10%',x2:'80%',y2:'110%'});
   const lip=grad('edge'+i,[[0,c[4]],[.24,c[0]],[.51,c[1]],[.76,c[0],.72],[1,c[4]]]);
   const ref=path(grid,{stroke:c[6],'stroke-width':1.8,'stroke-dasharray':'3 5',opacity:.72,'data-group-projection':id});
   const reg=put(grid,'circle',{r:4,fill:c[6]});
   const lead=path(leads,{stroke:c[6],'stroke-width':1.4,opacity:.7});
   const sh=put(g,'ellipse',{fill:shade});
   const rim=path(g,{fill:side,'data-surface':'edge'}),seat=path(g,{stroke:c[5],'stroke-width':1,opacity:.66});
   const face=put(g,'ellipse',{'data-face':'front',fill:enamel});
   const edge=put(g,'ellipse',{fill:'none',stroke:lip}),bevel=put(g,'ellipse',{fill:'none',stroke:c[5],opacity:.54});
   const gloss=path(g,{stroke:c[0],opacity:.86});
   const pin=put(g,'ellipse',{fill:c[4],stroke:c[0],'stroke-width':1});
   const tag=put(type,'rect',{fill:c[6]});
   const title=word(type,label,{'font-weight':650,'data-group-name':id});
   const rate=word(type,pc(r[i]),{'font-family':'var(--num)','font-weight':630,'data-group-rate':id});
   const amount=word(type,'',{fill:light,'font-weight':570,'data-weight-label':id});
   return {g,ref,reg,sh,lead,rim,seat,face,edge,bevel,gloss,pin,tag,title,rate,amount};
 });
 const projection=path(fore,{stroke:red,'stroke-width':2,'data-result-projection':true});
 const ghost=put(fore,'circle',{fill:paper,r:5,stroke:ink,'stroke-width':2,'data-equal-point':true});
 const bracket=path(fore,{stroke:red,'stroke-width':2.6});
 const halo=put(fore,'circle',{fill:paper}),point=put(fore,'circle',{fill:red,'data-result-point':true});
 const result=word(type,'',{fill:red,'font-family':'var(--num)','font-weight':680,'data-result-label':true});
 const name=word(type,'',{fill:red,'font-weight':650});
 let W,H,pad,left,width,small,ys,cx,ax,R,close,ay,lastP=0,lastM=null,lastBlending=false,prev,geom;
 const xOf=v=>left+(v-scale.lo)/(scale.hi-scale.lo)*width;
 const fit=(node,limit)=>{
   node.removeAttribute('textLength');node.removeAttribute('lengthAdjust');
   const w=node.getComputedTextLength();
   if(w>limit)set(node,{textLength:limit,lengthAdjust:'spacingAndGlyphs'});
   return Math.min(w,limit);
 };
 function layout(){
   const b=svg.getBoundingClientRect();prev=[b.width,b.height];
   small=b.width<550&&b.height>b.width*.61;
   W=small?422:910;H=small?362:536;
   pad=small?62:147;left=pad;width=W-pad*2;ay=small?269:406;
   // At the extremes of a tie there is no data on the other half. Move
   // only the endpoints of the ruler, never offset either centre from it.
   const spread=Math.abs(r[0]-r[1])/(scale.hi-scale.lo);
   if(spread<.25){
     const mid=((r[0]+r[1])/2-scale.lo)/(scale.hi-scale.lo);
     if(mid<.25){left+=width*(.25-mid);width=W-pad+W*.05-left}
     else if(mid>.75){left-=W*.05;width=W-pad-width*(mid-.75)-left}
   }
   cx=r.map(xOf);
   const sep=Math.abs(cx[0]-cx[1]);
   close=sep<(small?106:225);
   const first=r[0]<=r[1]?0:1;
   const labelPad=small?103:202;
   ax=r.map((x,i)=>i===first?clamp(cx[i],labelPad,W*.265):clamp(cx[i],W*.735,W-labelPad));
   R=close?(small?41:72):(small?56:123);
   ys=close?(small?[130,205]:[194,300]):(small?[169,169]:[242,242]);
   set(svg,{viewBox:'0 0 '+W+' '+H,'data-compact':small,'data-domain-min':scale.lo,'data-domain-max':scale.hi,'data-axis-left':left,'data-axis-right':left+width,'data-stagger':close});
   set(axis,{d:route([left,ay],[left+width,ay])});
   const tf=small?13:19;
   marks.forEach((t,j)=>{
      const x=xOf(t.t);set(t.bar,{x1:x,x2:x,y1:ay,y2:ay+(small?6:9)});
      set(t.tLabel,{x,y:ay+(small?22:33),'font-size':tf});
      const dense=width/(marks.length-1)<tf*3.25;
      const hide=dense&&j%2&&j!==marks.length-1;
      set(t.tLabel,{visibility:hide?'hidden':'visible'});
   });
   let ticks='';
   for(let j=0;j<marks.length-1;j++)for(let k=1;k<5;k++){
     const x=mix(xOf(marks[j].t),xOf(marks[j+1].t),k/5);ticks+=route([x,ay],[x,ay+(small?3:5)]);
   }
   set(rule,{d:ticks});set(link,{d:route([cx[0],ys[0]],[cx[1],ys[1]])});
   discs.forEach((o,i)=>{
     const x=ax[i],ty=small?18:27;
     set(o.ref,{d:route([cx[i],ys[i]],[cx[i],ay-3])});set(o.reg,{cx:cx[i],cy:ay,r:small?3.1:4});
     set(o.title,{x,y:ty,'font-size':small?15:24});
     const size=small?8:12,w=fit(o.title,(small?169:350));
     set(o.tag,{x:x-w/2-size*1.8,y:ty-size*1.28,width:size,height:size,rx:size/2});
     set(o.rate,{x,y:small?49:80,'font-size':small?30:51});
     fit(o.rate,W*.45);
     set(o.amount,{x,y:small?70:108,'font-size':small?15:22});
   });
 }
 function render(position=0,manualWeightA=null,blending=false){
   lastBlending=blending;
   const p=lastP=clamp(Number(position)||0,0,2),manual=manualWeightA!=null;
   lastM=manual?clamp(+manualWeightA):null;
   const t=smooth(p),f=smooth(p-1),tilt=mix(mix(41,56,t),71,f),k=Math.sin(tilt*Math.PI/180);
   const wa=manual?lastM:mix(.5,actual,t);
   const ws=[wa,1-wa],mean=m.sameRatio?r[0]:wa===actual?m.rate:r[0]*wa+r[1]*(1-wa);
   discs.forEach((o,i)=>{
     const w=ws[i],rx=Math.sqrt(w)*R,ry=rx*k,x=cx[i],y=ys[i];
     const depth=Math.min(rx*.36,(small?11:22)*Math.cos(tilt*Math.PI/180));
     const xy={cx:x,cy:y},end=rx?rx:1,side='A'+rx+' '+ry+' 0 0 0 '+(x+rx)+' '+y;
     set(o.g,{'data-rate':r[i],'data-weight':w,'data-radius':rx,'data-cx':x,'data-cy':y,visibility:w>0?'visible':'hidden'});
     set(o.sh,{cx:x+depth*.25,cy:y+depth+rx*.07,rx:rx*1.14,ry:ry*1.1});
     set(o.rim,{d:rx?'M'+(x-rx)+' '+y+side+'v'+depth+'A'+rx+' '+ry+' 0 0 1 '+(x-rx)+' '+(y+depth)+'Z':''});
     set(o.seat,{d:rx>3?'M'+(x-rx)+' '+y+side:'',transform:'translate(0 '+(depth-.6)+')'});
     set(o.face,{...xy,rx,ry});
     const bevel=Math.min(rx*.13,small?3:5);
     set(o.edge,{...xy,rx:rx*.989,ry:ry*.989,'stroke-width':Math.min(2,rx*.046)});
     set(o.bevel,{...xy,rx:rx-bevel,ry:ry-bevel*k,'stroke-width':Math.min(1,rx*.03)});
     const arc=a=>[x+(end-bevel*1.32)*Math.cos(a),y+(end-bevel*1.32)*k*Math.sin(a)],start=3.31+f*.31;
     set(o.gloss,{d:rx<6?'':route(arc(start))+'A'+(end-bevel*1.32)+' '+((end-bevel*1.32)*k)+' 0 0 1 '+arc(start+1.43).join(' '),'stroke-width':small?1.1:1.8});
     const hub=Math.min(rx*.17,small?3.7:5.6);
     set(o.pin,{...xy,rx:hub,ry:hub*k,'stroke-width':Math.min(1.6,hub*.4)});
     const top=small?77:120;
     // Keep the lower group's leader outside the upper disc when stacked.
     const via=close&&i===1?x+Math.sign(ax[i]-x||1)*(R+8):x;
     const a=ax[i],jog=close&&i===1?ys[i]-1:Math.max(top+5,y-ry-12);
     set(o.lead,{d:close&&i===1?route([a,top],[via,top+10],[via,jog],[x,y]):route([a,top],[x,jog],[x,y])});
     txt(o.amount,'占 '+m.percent(w,2)+'%');
   });
   const x=xOf(mean),equal=xOf(m.naive),show=(manual||f>.01)&&Math.abs(x-equal)>(small?14:23);
   const len=small?11:17;
   set(projection,{d:route([x,ay],[x,ay-len*1.6])});
   set(bracket,{d:route([equal,ay-len+5],[equal,ay-len],[x,ay-len]),opacity:show?.97:0});
   set(ghost,{r:small?3.5:5,cx:equal,cy:ay,opacity:show?1:0});
   set(halo,{r:len*.82,cx:x,cy:ay});set(point,{r:len*.6,cx:x,cy:ay});
   const big=small?34:54,margin=big*(m.digits>2?2.9:2.2),tx=clamp(x,margin,W-margin);
   set(result,{x:tx,y:ay+(small?64:91),'font-size':big});
   txt(result,pc(mean));
   set(name,{x:tx,y:ay+(small?85:120),'font-size':small?15:21});
   txt(name,blending?'按当前占比':manual?'试算':p===0?'直接平均':p<1?'按当前占比':'实际合计');
   set(svg,{'data-position':p,'data-weight-a':wa,'data-center-rate':mean,'data-camera-tilt':tilt,'data-manual':manual&&!blending});
   geom={weights:ws,mean,tilt,radiusUnit:R,axisY:ay,centers:cx.map((x,i)=>({id:d.groups[i].id,x,y:ys[i],rate:r[i],weight:ws[i]}))};return api;
 }
 const api={render,resize(){layout();return render(lastP,lastM,lastBlending)},getGeom:()=>geom};
 svg.__centroid=api;api.resize();
 const ro=typeof ResizeObserver==='function'?new ResizeObserver(()=>{const b=svg.getBoundingClientRect();if(Math.abs(b.width-prev[0])>.6||Math.abs(b.height-prev[1])>.6)api.resize()}):null;
 ro?.observe(svg);api.destroy=()=>{ro?.disconnect();svg.replaceChildren();delete svg.__centroid};return api;
}
window.CentroidArt=Object.freeze({mount});
})();
