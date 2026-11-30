/* Ordered samples are connected only within their own group. The final camera
   looks along the group axis: selected series share exactly one X/Y scale. */
(() => {
'use strict';
const NS='http://www.w3.org/2000/svg';
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x)),mix=(x,y,t)=>x+(y-x)*t;
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const rad=x=>x*Math.PI/180;
const nf=new Intl.NumberFormat('zh-CN',{maximumSignificantDigits:4});
const fmt=n=>(n>=1e7||n>0&&n<.001)?Number(n.toPrecision(4)).toExponential().replace('e+','e'):nf.format(n);
const ems=s=>Array.from(s,c=>c.codePointAt(0)<256?.61:1).reduce((a,b)=>a+b,0);
const f=n=>Math.abs(n)<.00001?'0':n.toFixed(2);
const muted='#63716a',grid='#b5c1b5',teal='#075c59',warm='#ae3c25',back='#f7f6ef';
let seq=0;
function S(parent,type,attr={},content){const n=document.createElementNS(NS,type);parent.appendChild(n);A(n,attr);if(content!=null)n.textContent=content;return n;}
function A(n,x){for(const k in x){const v=String(x[k]);if(n.getAttribute(k)!==v)n.setAttribute(k,v)}return n;}
const txt=(p,cls,size,attr={},s='')=>S(p,'text',{'class':cls,'font-size':size,'font-family':'-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",Arial,sans-serif',fill:muted,...attr},s);
function niceStep(max){let z=max/4,k=10**Math.floor(Math.log10(z||1)),u=z/k;return (u<1.35?1:u<2.7?2:u<4.0?2.5:u<7.3?5:10)*k;}
function mount(svg,data) {
 // Input is validated before embedding; no interpolation between categories.
 svg.replaceChildren();
 const serial='rg'+(++seq),groups=data.groups,V=groups.map(d=>d.values.slice());
 const G=groups.length,X=data.xLabels.length,last=X-1,mid=(G-1)/2,fa=data.focus.a,fb=data.focus.b;
 const yMaxData=Math.max(...V.flat())||1,tick=niceStep(yMaxData),steps=Math.ceil(yMaxData/tick-1e-12),yMax=steps*tick;
 const xTicks=data.xTicks??Array.from({length:5},(_,i)=>Math.round(last*i/4));
 const isWarm=d=>d===fb||(d!==fa&&groups[d].tone==='warm');
 S(svg,'title',{},data.title);const defs=S(svg,'defs'),grad=[];
 for(let d=0;d<G;d++){
  const id=serial+'i'+d,g=S(defs,'linearGradient',{id,x1:'0%',y1:'0%',x2:'0%',y2:'100%'});
  const warmGroup=isWarm(d),c=warmGroup?(d===fb?'#cc593c':'#ce7960'):(d===fa?'#187376':'#478789');
  S(g,'stop',{offset:'0%','stop-color':c,'stop-opacity':.94});S(g,'stop',{offset:'100%','stop-color':warmGroup?'#e9b799':'#abd2c6','stop-opacity':.6});grad.push(id);
 }
 const guides=S(svg,'g',{'aria-hidden':'true'}),body=S(svg,'g',{'data-ridges':''}),front=S(svg,'g'),labels=S(svg,'g'),ann=S(svg,'g',{'aria-hidden':'true'});
 const axisPath=S(guides,'path',{fill:'none',stroke:grid,'stroke-width':1});
 const gridPath=S(guides,'path',{fill:'none',stroke:grid,'stroke-opacity':.5,'stroke-width':.8});
 const compareLine=S(front,'path',{fill:'none',stroke:'#526d64','stroke-width':1,'stroke-dasharray':'4 5',opacity:0});
 const ticksPath=S(front,'path',{fill:'none',stroke:muted,'stroke-width':1});
 const tickLabels=xTicks.map(h=>txt(labels,'rg-x',17,{'text-anchor':'middle','font-family':'ui-monospace,Menlo,monospace','font-weight':500,'data-x-tick':h},data.xLabels[h]));
 const scale=[];for(let i=0;i<=steps;i++){const v=i*tick;scale.push({v,el:txt(labels,'rg-y',16,{'text-anchor':'end','font-family':'ui-monospace,Menlo,monospace'},fmt(v))})}
 const unit=txt(labels,'rg-unit',16,{'font-weight':600},data.axes.y),timeLabel=txt(labels,'rg-time-axis',16,{'text-anchor':'middle','font-weight':550},data.axes.x);
 const groupNames=groups.map((d,i)=>txt(labels,'rg-group',17,{'data-group-tick':i,'font-weight':550,'text-anchor':'start'},d.name));
 const marks=[];
 // Invariant in data space: the camera only needs to reproject these intervals.
 function slices(vals){const out=[];for(let j=1;j<=steps;j++){const v=j*tick;let start=null;for(let h=0;h<last;h++){const a=vals[h],b=vals[h+1];if(a>=v&&start===null)start=h;if(a<v&&b>=v)start=h+(v-a)/(b-a);if(a>=v&&b<v){out.push([start,h+(v-a)/(b-a),v]);start=null}}if(start!==null)out.push([start,last,v])}return out;}
 for(let d=G-1;d>=0;d--){
  const color=d===fb?warm:isWarm(d)?'#b16147':d===fa?teal:'#487c75';
  const g=S(body,'g',{'data-section':d});
  const face=S(g,'path',{fill:'url(#'+grad[d]+')',stroke:'none','data-ridge-face':d});
  const contours=S(g,'path',{fill:'none',stroke:color,'stroke-width':.8,'stroke-opacity':.36});
  const baseLine=S(g,'path',{fill:'none',stroke:color,'stroke-width':.8,'stroke-opacity':.42});
  const rim=S(g,'path',{fill:'none',stroke:color,'stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round','data-ridge-group':d});
  const points=Array.from({length:X},(_,h)=>S(g,'circle',{'data-group':d,'data-x':h,'data-value':V[d][h],r:1.8,fill:color}));
  marks[d]={g,face,contours,baseLine,rim,points,color,intervals:slices(V[d])};}
 const pins=Array.from({length:2},(_v,i)=>{
  const g=S(ann,'g',{'data-measure':i});const leader=S(g,'path',{fill:'none','stroke-width':1.25});const dot=S(g,'circle',{r:4.2,stroke:back,'stroke-width':1.7});
  const cap=txt(g,'rg-pin-label',15,{'font-weight':620,stroke:back,'stroke-width':4.6,'paint-order':'stroke fill','stroke-linejoin':'round'});
  const val=txt(g,'rg-pin-value',25,{'font-family':'ui-monospace,Menlo,monospace','font-weight':700,stroke:back,'stroke-width':5,'paint-order':'stroke fill','stroke-linejoin':'round'});
  return{g,leader,dot,cap,val};});
 const [a0,a1]=data.focus.aPoints,[b0,b1]=data.focus.bPoints,cmp=data.focus.compare;
 const pairs=[[[fa,a0],[fb,cmp]],[[fa,a0],[fa,a1]],[[fb,b0],[fb,b1]],[[fa,cmp],[fb,cmp]]];
 let H=590,W=1200,compact=false,p=0,rig=null,cams=[],comparisonOrder=false;
 const path2=arr=>arr.map((v,i)=>(i?'L':'M')+f(v.x)+' '+f(v.y)).join('');
 function prepare(c){c.sa=Math.sin(rad(c.az));c.ca=Math.cos(rad(c.az));c.se=Math.sin(rad(c.el));c.ce=Math.cos(rad(c.el));return c;}
 function raw(c,d,h,val){
  const x=(h/last-.5)*(compact?435:890),y=val/yMax*(compact?365:328),z=(mid-d)*((compact?432:390)/(G-1))-c.z;
  const {sa,ca,se,ce}=c,s=x*sa+z*ca,dep=s*ce+y*se;
  const k=1+c.per*(2300/(2300-dep)-1);
  return{x:(x*ca-z*sa)*k,y:(-y*ce+s*se)*k,depth:dep};
 }
 function project(d,h,val){const v=raw(rig,d,h,val);return{x:rig.ox+v.x*rig.scale,y:rig.oy+v.y*rig.scale,depth:v.depth}}
 function rebuild(w){
  compact=w<600;W=compact?600:1200;H=compact?650:590;svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.dataset.compact=String(compact);
  const spacing=(compact?432:390)/(G-1),neighbors=i=>[i-1,i,i+1].filter(j=>j>=0&&j<G);
  cams=[
   {az:compact?19:24,el:compact?47:32,z:0,per:.56,axis:0,ref:0,fit:groups.map((_,i)=>i)},
   {az:12,el:15,z:(mid-fa)*spacing,per:.30,axis:fa,ref:fa,fit:neighbors(fa)},
   {az:28,el:20,z:(mid-fb)*spacing,per:.32,axis:fb,ref:fb,fit:neighbors(fb)},
   {az:0,el:0,z:0,per:0,axis:fa,ref:fa,fit:[fa,fb]}];
  for(const [k,c] of cams.entries()){prepare(c);
   const roots=[];for(const d of c.fit){roots.push(raw(c,d,0,0),raw(c,d,last,0));for(let h=0;h<X;h++)roots.push(raw(c,d,h,V[d][h]));}
   roots.push(raw(c,c.axis,0,yMax));if(k===3)roots.push(raw(c,fb,last,yMax));
   const minX=Math.min(...roots.map(v=>v.x)),maxX=Math.max(...roots.map(v=>v.x)),minY=Math.min(...roots.map(v=>v.y)),maxY=Math.max(...roots.map(v=>v.y));
   const lw=Math.max(...scale.map(it=>ems(fmt(it.v))))*(compact?20:15)+20;
   const rw=k===3?0:Math.max(...c.fit.map(i=>ems(groups[i].name)))*(compact?21:17)+20;
   const left=Math.max(compact?56:108,lw),right=W-Math.max(compact?63:86,rw),top=compact?62:85,bottom=H-(compact?78:77);
   c.scale=Math.min((right-left)/(maxX-minX),(bottom-top)/(maxY-minY));
   // A one-axis close-up should fill the vertical space without introducing fictitious scaling between the two groups.
   c.ox=(left+right)/2-(minX+maxX)*c.scale*.5;c.oy=bottom-maxY*c.scale-Math.max(0,bottom-top-(maxY-minY)*c.scale)*.43;
  }
 }
 function tween(c,d,t){const out={};for(const k of ['az','el','z','per','axis','ref','scale','ox','oy'])out[k]=mix(c[k],d[k],t);return out;}
 const frontHue=(d,k)=>k===0?(d===fa||d===fb?1:.76):k===1?(d===fa?1:Math.abs(d-fa)===1?.15:.018):k===2?(d===fb?1:Math.abs(d-fb)===1?.14:.014):(d===fa||d===fb?1:0);
 function render(pos){
  p=clamp(Number(pos)||0,0,3);const a=Math.min(2,Math.floor(p)),f1=p-a,t=ease(f1),k=Math.round(p);rig=prepare(tween(cams[a],cams[a+1],t));
  svg.dataset.position=String(p);svg.dataset.yMax=yMax;svg.dataset.azimuth=rig.az.toFixed(3);svg.dataset.elevation=rig.el.toFixed(3);
  // In a tie the dashed comparison must be on top, or the solid line can conceal it.
  if((p>=2.85)!==comparisonOrder){comparisonOrder=!comparisonOrder;if(comparisonOrder){body.appendChild(marks[fa].g);body.appendChild(marks[fb].g)}else{for(let d=G-1;d>=0;d--)body.appendChild(marks[d].g)}}
  const baseD=rig.axis;let gridD='',axes='';
  const add=(from,to)=>path2([from,to]);axes+=add(project(baseD,0,0),project(baseD,last,0))+add(project(baseD,0,0),project(baseD,0,yMax));
  const dimZ=1-ease(clamp(p));if(dimZ>.005){axes+=add(project((G-1)*(1-dimZ),last,0),project(G-1,last,0));}
  for(let d=0;d<G;d++){
   const vals=V[d],m=marks[d];const q=vals.map((v,h)=>project(d,h,v)),b0=project(d,0,0),b1=project(d,last,0),outline=path2(q);
   const level=mix(frontHue(d,a),frontHue(d,a+1),t),isSubject=d===fa||d===fb;
   const comparison=ease(clamp(p-2));
   const faceOp=mix(.67,.15,comparison)*(1-(1-level)*.65);
   A(m.g,{opacity:level,'data-visibility':level.toFixed(3)});A(m.face,{d:outline+'L'+f(b1.x)+' '+f(b1.y)+'L'+f(b0.x)+' '+f(b0.y)+'Z',opacity:faceOp});
   A(m.rim,{d:outline,'stroke-width':compact?(isSubject?3.3:2.0):(isSubject?3.05:1.65),'stroke-dasharray':(d===fb&&comparison>.98)?'8 4':'none'});
   A(m.baseLine,{d:add(b0,b1),opacity:1-comparison});m.points.forEach((dot,h)=>A(dot,{cx:q[h].x,cy:q[h].y,opacity:(level>.7&&p>.5)?(isSubject?.73:.16):.18,r:1.72}));
   // Cross sections at fixed sample values (not decorative scan lines).
   let contour='';if(comparison<1)for(const [lo,hi,v] of m.intervals)contour+=add(project(d,lo,v),project(d,hi,v));
   A(m.contours,{d:contour,opacity:.85*(1-comparison)});
   const dp=project(d,last,0);let al=(a===0?1:a===1?(d===fa?1:0):a===2?(d===fb?1:0):0);
   const br=(a+1===1?(d===fa?1:0):a+1===2?(d===fb?1:0):0);
   al=mix(al,br,t);A(groupNames[d],{x:dp.x+(compact?8:12),y:dp.y+(compact?4:5),opacity:al,fill:m.color,'font-size':compact?21:17,'font-weight':d===fa||d===fb?700:530});
  }
  // One labelled quantitative ruler; X ticks are on its current data slice, not a background shelf.
  for(const it of scale){const at=project(baseD,0,it.v),o=compact?5:6;A(it.el,{x:at.x-o-6,y:at.y+4,'font-size':compact?20:15});axes+=add({x:at.x-o,y:at.y},at);
   if(it.v>0&&p>2.15){const b=project(baseD,last,it.v);gridD+=add(at,b);}}
  A(compareLine,{d:add(project(fa,cmp,0),project(fa,cmp,Math.max(V[fa][cmp],V[fb][cmp]))),opacity:.76*ease(clamp((p-2.45)/.55))});
  A(gridPath,{d:gridD,opacity:ease(clamp(p-2))*.7});A(axisPath,{d:axes});
  let tickDs='';xTicks.forEach((h,i)=>{const at=project(baseD,h,0),n={x:at.x,y:at.y+5};tickDs+=add(at,n);A(tickLabels[i],{x:n.x,y:n.y+(compact?22:20),'font-size':compact?20:16});});A(ticksPath,{d:tickDs});
  const ui=project(baseD,0,yMax),ut=project(baseD,last/2,0);A(unit,{x:clamp(ui.x-2,6,W-124),y:clamp(ui.y-15,26,H-140),'font-size':compact?20:16});A(timeLabel,{x:ut.x,y:Math.min(H-4,Math.max(project(baseD,0,0).y,project(baseD,last,0).y)+ (compact?61:52)),'font-size':compact?18:17});
  // Data-attached annotations: labels, leaders, and marks move with their true samples.
  const fade=1-Math.sin(Math.PI*f1)**6, occupied=[];
  for(let j=0;j<2;j++){
   const [d,h]=pairs[k][j],n=pins[j],at=project(d,h,V[d][h]),color=marks[d].color,fs=compact?21:16,width=Math.min(W*.48,Math.max(compact?112:96,(groups[d].name.length+data.xLabels[h].length+2)*fs)),lh=compact?28:26;
   let choices=[[-12,-47,-1],[13,-58,1],[-21,-81,-1],[24,-85,1],[15,39,1],[-15,43,-1],[75,-102,1],[-75,-102,-1]];
   if(j===1)choices=[choices[1],choices[0],choices[3],choices[2],...choices.slice(4)];
   let best=null,bestCost=Infinity;
   for(const [dx,dy,side] of choices){const y=clamp(at.y+dy,35,H-93),x=clamp(at.x+dx,side===1?6:width+6,side===1?W-width-8:W-8);const box=[side===1?x:x-width,y-13,side===1?x+width:x,y+lh+5];
    let pen=Math.abs(x-at.x)*.4+Math.abs(y-at.y)*.3+Math.max(0,y-at.y)*.6;
    for(const b of occupied)if(box[0]<b[2]+8&&box[2]>b[0]-8&&box[1]<b[3]+6&&box[3]>b[1]-6)pen+=1000;
    if(k===3){const diff=V[d][h]-V[d===fa?fb:fa][h],higher=diff>0||diff===0&&j===0;if(higher&&(side!==-1||dy>0))pen+=180;if(!higher&&(side!==1||dy<0))pen+=160;}
    if(ui.x>=box[0]-10&&ui.x<box[2]+15&&ui.y-17>=box[1]-7&&ui.y-17<box[3]+8)pen+=280;
    if(at.x>=box[0]&&at.x<box[2]&&at.y>=box[1]&&at.y<box[3])pen+=520;
    if(pen<bestCost){bestCost=pen;best={x,y,side,box};}}
   const{x,y,side,box}=best;occupied.push(box);const anchor=side===1?'start':'end';
   const overview=(k===0),v=V[d][h];A(n.g,{opacity:fade,'data-annotation-group':d,'data-annotation-x':h});
   A(n.leader,{d:path2([at,{x:x-side*5,y:y+1}]),stroke:color,opacity:.84});A(n.dot,{cx:at.x,cy:at.y,fill:color,r:compact?3.5:3.9});
   A(n.cap,{x,y,'text-anchor':anchor,fill:color,'font-size':fs});n.cap.textContent=groups[d].name+' · '+data.xLabels[h];
   A(n.val,{x,y:y+lh,'text-anchor':anchor,fill:color,'font-size':compact?27:overview?23:27});n.val.textContent=fmt(v)+' '+data.axes.unit;
  }
  return api;
 }
 const api={render,project,inspect:(group,x)=>({group,x,value:V[group]?.[x],screen:V[group]&&x>=0&&x<X?project(group,x,V[group][x]):null}),resize(){rebuild(svg.getBoundingClientRect().width||1200);return render(p)},destroy(){obs?.disconnect();svg.replaceChildren();}};
 svg.__profiles=api;let obs=null;rebuild(svg.getBoundingClientRect().width||1200);render(0);if(typeof ResizeObserver!=='undefined'){obs=new ResizeObserver(()=>{const isSmall=svg.getBoundingClientRect().width<600;if(isSmall!==compact)api.resize();});obs.observe(svg);}
 return api;
}
window.ProfileScene=Object.freeze({mount});
})();
