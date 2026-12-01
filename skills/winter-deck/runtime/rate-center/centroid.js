/* Weighted points. Both visible ellipse faces are projected from true circles
   at the same inclination, so their projected areas preserve mass ratio.
   The percent axis never moves; depth is presentational, not an extra metric. */
(() => {
'use strict';
const NS='http://www.w3.org/2000/svg',rad=Math.PI/180;
const col={paper:'#f6f2e9',ink:'#22322c',text:'#50615a',light:'#bac1b4',line:'#8b998f',red:'#b5412c',faint:'#d9d9cc'};
const sans='-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",Arial,sans-serif',mono='ui-monospace,Menlo,Consolas,monospace',serif='Georgia,"Times New Roman","Songti SC",serif';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>(t=clamp(t),t*t*(3-2*t)),rnd=n=>+n.toFixed(4),pc=r=>(100*r).toFixed(2)+'%';
const attrs=(e,prop)=>{for(const[k,v]of Object.entries(prop)){const s=String(v);if(e.getAttribute(k)!==s)e.setAttribute(k,s)}return e};
const add=(p,k,a={},t)=>{const e=document.createElementNS(NS,k);p.append(e);attrs(e,a);if(t!==undefined)e.textContent=t;return e};
const text=(p,t='',a={})=>add(p,'text',{'font-family':sans,fill:col.text,...a},t);
const set=(e,s)=>{s=String(s);if(e.textContent!==s)e.textContent=s};
const path=(p,a={})=>add(p,'path',{fill:'none','stroke-linejoin':'round','stroke-linecap':'round',...a});
const route=(pairs,close=false)=>pairs.map(([x,y],i)=>(i?'L':'M')+rnd(x)+' '+rnd(y)).join('')+(close?'Z':'');
const tiny=1e-12;let sequence=0;
function scaleFor(a,b){
 const mn=Math.min(a,b),mx=Math.max(a,b),spread=Math.max(.055,mx-mn),pad=spread*.30,good=(spread+2*pad)/6;
 const base=10**Math.floor(Math.log10(good)),step=[1,2,2.5,5,10].map(n=>n*base).reduce((u,v)=>Math.abs(Math.log(u/good))<Math.abs(Math.log(v/good))?u:v);
 const left=clamp(Math.floor((mn-pad)/step)*step),right=clamp(Math.ceil((mx+pad)/step)*step);
 const ticks=[];for(let i=0;i<=Math.ceil((right-left)/step)+1;i++){let t=+(left+i*step).toFixed(10);if(t>right+tiny)break;ticks.push(t)}
 if(!ticks.length||Math.abs(ticks.at(-1)-right)>tiny)ticks.push(right);
 return{left,right,step,ticks};
}
function mount(svg,d,m){
 const guid='ct'+(++sequence)+'-',r=m.rates,actual=m.weights[0],s=scaleFor(...r);
 const styles=[
  {hi:'#9db8a6',m1:'#538575',m2:'#2d6757',lo:'#245245',edge:'#476f60',deep:'#213f35',dark:'#17372f',glint:'#c8d8bc',print:'#faf8ec'},
  {hi:'#e0e7d8',m1:'#b1c9b9',m2:'#89ad9f',lo:'#77998d',edge:'#7e998c',deep:'#5b7469',dark:'#4a6358',glint:'#f3f5e3',print:'#243c31'}
 ];
 svg.replaceChildren();attrs(svg,{'font-family':sans,preserveAspectRatio:'xMidYMid meet',role:'img',
   'aria-label':'两个点在标尺上的位置表示各组比率；同一倾角的两个圆面按面积表示权重。朱红点是按当前权重算出的合计。'});
 const defs=add(svg,'defs'),grid=add(svg,'g'),objects=add(svg,'g'),overlay=add(svg,'g'),type=add(svg,'g');
 function gradient(k,stops){
  const e=add(defs,'linearGradient',{id:guid+k,gradientUnits:'objectBoundingBox',x1:'0%',y1:'0%',x2:'100%',y2:'88%'});
  for(const [offset,color]of stops)add(e,'stop',{offset,'stop-color':color});
  return e;
 }
 const baseline=path(grid,{stroke:col.text,'stroke-width':1.25,'data-axis':true});
 const tickNodes=s.ticks.map(t=>{
  const g=add(grid,'g',{'data-axis-tick':true,'data-rate':t});const line=add(g,'line',{stroke:col.line,'stroke-width':1});
  const label=text(g,Number((100*t).toFixed(2))+'%',{'font-family':mono,'text-anchor':'middle'});return{t,line,label};
 });
 const axisName=text(type,d.rateLabel+' 刻度',{'font-weight':600});
 const weightNote=text(type,'圆面面积表示权重',{'text-anchor':'end'});
 const connection=path(grid,{stroke:'#a1afa2','stroke-width':1.05,'stroke-dasharray':'2 4'});
 const register=path(grid,{stroke:col.red,'stroke-width':1.1,'data-result-projection':true});
 const halves=[
   add(objects,'g',{'data-group-id':d.groups[0].id}),
   add(objects,'g',{'data-group-id':d.groups[1].id})
 ];
 const discs=halves.map((g,i)=>{
  const c=styles[i],key=i+'-';
  const faceG=gradient(key+'face',[['0%',c.hi],['20%',c.m1],['48%',c.m2],['85%',c.lo],['100%',c.m2]]);
  const sideG=gradient(key+'rim',[['0%',c.dark],['15%',c.deep],['56%',c.edge],['86%',c.deep],['100%',c.dark]]);
  const rimG=gradient(key+'glint',[['0%',c.edge],['26%',c.glint],['55%',c.m1],['79%',c.hi],['100%',c.edge]]);
  const foot=path(grid,{stroke:col.line,'stroke-width':.9,'stroke-dasharray':'2 4','data-group-projection':d.groups[i].id}),reg=add(grid,'circle',{r:2.5,fill:col.text});
  const edge=path(g,{fill:'url(#'+sideG.id+')','data-surface':'edge'}),face=add(g,'ellipse',{'data-face':'front',fill:'url(#'+faceG.id+')'});
  const lip=path(g,{stroke:'url(#'+rimG.id+')','stroke-width':1.7}),mid=path(g,{stroke:c.print,'stroke-width':.9,opacity:.8});
  const glint=path(g,{stroke:c.glint,'stroke-width':1.15}),patina=path(g,{stroke:c.dark,'stroke-width':.65}),sole=path(g,{stroke:c.dark,'stroke-width':.8});
  const lead=path(overlay,{stroke:col.line,'stroke-width':.85}),name=text(type,d.groups[i].label,{'text-anchor':'middle','font-weight':650,fill:col.ink,'data-group-name':d.groups[i].id});
  const rate=text(type,pc(r[i]),{'text-anchor':'middle','font-family':serif,'font-weight':600,fill:col.ink,'data-group-rate':d.groups[i].id});
  const body=text(type,'',{'text-anchor':'middle','font-family':mono,'font-weight':650,fill:c.print,'data-weight-label':d.groups[i].id});
  const mini=text(type,'',{'text-anchor':'middle','font-weight':530,fill:c.print});
  return{g,face,edge,foot,reg,lip,mid,lead,name,rate,body,mini,glint,patina,sole,faceG,sideG};
 });
 const ghost=add(overlay,'circle',{r:4,fill:col.paper,stroke:col.line,'stroke-width':1.35,'data-equal-point':true}),bracket=path(overlay,{stroke:col.red,'stroke-width':1});
 const ghostName=text(type,'',{'font-family':mono,'font-weight':500,fill:col.text});
 const needle=path(overlay,{stroke:col.red,'stroke-width':1.25});
 const halo=add(overlay,'circle',{fill:col.paper,r:8.5}),point=add(overlay,'circle',{fill:col.red,r:5.6,'data-result-point':true});
 const resultText=text(type,'',{'font-family':serif,'font-weight':640,fill:col.red,'data-result-label':true}),resultName=text(type,'',{'font-weight':650,fill:col.red});

 let W,H,L,X,small,short,lastP=0,lastManual=null,prevWidth=0,prevHeight=0,geometry={};
 function setup(){
  const b=svg.getBoundingClientRect();prevWidth=b.width;prevHeight=b.height;
  short=b.width>490&&b.height<300;small=!short&&b.width<545;
  W=small?380:short?780:940;H=small?340:short?325:465;
  L=small?30:short?43:58;X=W-2*L;
  attrs(svg,{viewBox:'0 0 '+W+' '+H,'data-compact':small,'data-domain-min':s.left,'data-domain-max':s.right,'data-axis-left':L,'data-axis-right':L+X});
 }
 const px=t=>L+(t-s.left)/(s.right-s.left)*X;
 const capCircle=(x,y,rx,ry,lo=0,hi=Math.PI,n=34)=>Array.from({length:n+1},(_,j)=>{const a=lo+(hi-lo)*j/n;return[x+rx*Math.cos(a),y+ry*Math.sin(a)]});
 function render(position=0,manualWeightA=null){
  lastP=clamp(+position||0,0,2);lastManual=manualWeightA==null?null:clamp(+manualWeightA);
  const p=lastP,manual=Number.isFinite(lastManual)&&lastManual!==null,change=ease(p),finish=ease(p-1),wA=manual?lastManual:mix(.5,actual,change),ws=[wA,1-wA],mean=r[0]*wA+r[1]*(1-wA);
  const cx=ws.map((_,i)=>px(r[i])),sep=Math.abs(cx[0]-cx[1]),crowded=sep<(small?112:short?205:240);
  const baseR=small?51:short?81:120,yr=small?244:short?235:345,cy=small?142:short?151:211;
  const ys=crowded?[cy-(small?25:short?20:38),cy+(small?29:short?28:43)]:[cy,cy];
  const tilt=mix(mix(38,46,change),67,finish),projection=Math.sin(tilt*rad),thickness=(small?9:short?13:21)*Math.cos(tilt*rad);
  const sorted=r[0]<=r[1]?[0,1]:[1,0],nearMx=Math.min(...cx),farMx=W-Math.max(...cx);
  let radiusUnit=Math.min(baseR,Math.max(small?18:30,Math.min(nearMx,farMx)-4),crowded?baseR*.59:sep*.5);
  const axisY=yr;attrs(baseline,{d:route([[L,axisY],[L+X,axisY]])});
  attrs(axisName,{x:L,y:small?17:short?17:24,'font-size':small?11:short?12:15});
  attrs(weightNote,{x:L+X,y:small?17:short?17:24,'font-size':small?11:short?12:15});
  tickNodes.forEach((q,j)=>{const x=px(q.t);attrs(q.line,{x1:x,x2:x,y1:axisY,y2:axisY+(small?4:6)});attrs(q.label,{x,y:axisY+(small?16:short?18:21),'font-size':small?10:short?11.5:13});});
  attrs(connection,{d:route([[cx[0],ys[0]],[cx[1],ys[1]]])});
  discs.forEach((o,i)=>{
   const x=cx[i],y=ys[i],w=ws[i],rx=Math.sqrt(w)*radiusUnit,ry=rx*projection,cc=styles[i];
   attrs(o.g,{'data-rate':r[i],'data-weight':w,'data-radius':rx,'data-cx':x,'data-cy':y});
   attrs(o.foot,{d:route([[x,y],[x,axisY-3]])});attrs(o.reg,{cx:x,cy:axisY});
   attrs(o.face,{cx:x,cy:y,rx,ry});const outer=capCircle(x,y,rx,ry),lower=outer.map(([xx,yy])=>[xx,yy+thickness]);
   attrs(o.edge,{d:rx>0?route([...outer,...lower.reverse()],true):''});attrs(o.lip,{d:rx>0?route(outer):'',opacity:rx>0?.9:0});
   const gleam=(.82+tilt/110)*Math.PI;
   attrs(o.glint,{d:rx>2?route(capCircle(x,y,rx*.983,ry*.983,gleam,gleam+1.40)):'' ,opacity:.71});
   attrs(o.patina,{d:rx>2?route(capCircle(x,y,rx*.977,ry*.977,.15,1.68)):'',opacity:.35});
   attrs(o.sole,{d:rx>2?route(capCircle(x,y+thickness-.8,rx*.999,ry*.999,.04,Math.PI-.03)):'',opacity:.65});
   attrs(o.faceG,{x1:(3+finish*9)+'%',y1:'0%',x2:(97-finish*11)+'%',y2:'100%'});
   attrs(o.sideG,{x1:(finish*6)+'%',y1:'0%',x2:'100%',y2:(73+16*change)+'%'});
   const aw=small?55:short?77:93,ax=crowded?clamp(x+(i===sorted[0]?-aw:aw),L+7,W-L-7):x,ty=small?39:short?30:48,ryTitle=small?61:short?62:83;
   const leadEnd=Math.max(ryTitle+4,y-ry-4);attrs(o.lead,{d:route([[ax,ryTitle+4],[ax,leadEnd-5],[x,leadEnd]]),opacity:.82});
   attrs(o.name,{x:ax,y:ty,'font-size':small?13:short?15:19});
   attrs(o.rate,{x:ax,y:ryTitle,'font-size':small?20:short?25:32});
   const fits=rx>=(small?33:short?40:52)&&ry>=(small?18:short?19:28);
   const raise=crowded&&i===sorted[1]?15:0,combine=small||short||crowded;
   const yy=fits?y+(combine?3:1):Math.min(axisY-41,Math.max(y+ry+thickness+16,ys[1]+16))+raise,xx=fits?x:clamp(x,L+16,W-L-16);
   const arm=small?2.1:3.1;attrs(o.mid,{d:route([[x-arm,y],[x+arm,y]])+route([[x,y-arm],[x,y+arm]]),opacity:fits||w<.01?0:.70});
   attrs(o.body,{x:xx,y:yy,'font-size':fits?(small?10.8:short?12.2:16.2):(small?10:short?11:13),fill:fits?cc.print:col.text});
   set(o.body,(combine?'权重 ':'')+pc(w));
   attrs(o.mini,{x,y:yy+(small?10:13),'font-size':small?9:short?9:11,opacity:fits&&!combine?1:0,fill:cc.print});
   set(o.mini,'权重');
  });
  const x=px(mean),xm=px(m.naive),delta=100*(mean-m.naive),showGhost=manual||finish>.02,sign=delta>=0?-1:1;
  const my=wA*ys[0]+(1-wA)*ys[1];
  attrs(register,{d:route([[x-3,my],[x+3,my]])+route([[x,my],[x,axisY]]),opacity:.85});
  attrs(needle,{d:route([[x,axisY-(small?12:short?13:16)],[x,axisY+3]]),opacity:.94});
  attrs(halo,{cx:x,cy:axisY});attrs(point,{cx:x,cy:axisY});
  const dy=axisY-(small?17:short?20:29);
  attrs(ghost,{cx:xm,cy:axisY,opacity:showGhost&&Math.abs(x-xm)>4?1:0});
  attrs(bracket,{d:route([[x,dy+4],[x,dy],[xm,dy],[xm,dy+4]]),opacity:showGhost&&Math.abs(x-xm)>4?.8:0});
  const gx=clamp(xm+sign*6,L+2,L+X-2);
  attrs(ghostName,{x:gx,y:dy-7,'font-size':small?9.8:short?11:13,'text-anchor':sign>0?'start':'end',opacity:showGhost&&Math.abs(x-xm)>7?1:0});
  set(ghostName,'等权 '+pc(m.naive));
  const labelY=axisY+(small?46:short?45:61);
  const big=small?25:short?29:42;
  attrs(resultText,{x,y:labelY,'font-size':big,'text-anchor':'middle'});
  set(resultText,pc(mean));
  const tx=clamp(x,L+4,W-L-4);
  attrs(resultName,{x:tx,y:labelY+(small?15:short?16:21),'font-size':small?11:short?11:14,'text-anchor':'middle'});
  set(resultName,manual?'按试调权重':p<.001?'等权中点':p<1?'合计点':'实际合计');
  attrs(svg,{'data-position':p,'data-weight-a':wA,'data-center-rate':mean,'data-camera-tilt':tilt,'data-manual':manual});
  geometry={weights:[...ws],mean,tilt,radiusUnit,axisY,centers:cx.map((x,i)=>({id:d.groups[i].id,x,y:ys[i],rate:r[i],weight:ws[i]}))};
  return api;
 }
 const api={render,resize(){setup();return render(lastP,lastManual)},getGeom:()=>geometry};
 svg.__centroid=api;api.resize();
 const ro=typeof ResizeObserver==='function'?new ResizeObserver(()=>{const b=svg.getBoundingClientRect();if(Math.round(b.width)!==Math.round(prevWidth)||Math.round(b.height)!==Math.round(prevHeight))api.resize()}):null;
 ro?.observe(svg);api.destroy=()=>{ro?.disconnect();svg.replaceChildren();delete svg.__centroid};return api;
}
window.CentroidArt=Object.freeze({mount});
})();
