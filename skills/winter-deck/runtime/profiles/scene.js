/* Fold the groups, never their measurements. All views use the same ordered
   vertices, with a projecting camera for separation and a front view to
   compare. The thin rim is the edge of a sheet, not another observation. */
(() => {
'use strict';
const NS='http://www.w3.org/2000/svg';
const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(h,x)),mix=(x,y,t)=>x+(y-x)*t;
const ease=x=>{x=clamp(x);return x*x*(3-2*x)},f=n=>Math.abs(n)<.00001?'0':n.toFixed(2);
const rad=x=>x*Math.PI/180;
const fmt=n=>(n>=1e9||n>0&&n<.001)?n.toExponential().replace('e+','e').replace('e-','e−'):n.toLocaleString('zh-CN',{maximumSignificantDigits:17});
const em=s=>Array.from(s,c=>c.codePointAt(0)<256?.61:1).reduce((a,b)=>a+b,0);
const mode=document.documentElement?.dataset?.edition;
const night=mode==='scope',blue=mode==='block';
const muted=night?'#b0cece':blue?'#374c72':'#405956',grid=night?'#779ca6':'#75908e';
const teal=night?'#82e5cf':blue?'#143fcc':'#00665e',warm=night?'#ffb074':blue?'#bf411b':'#b23e27';
const back=night?'#081e26':blue?'#fcfbf4':mode==='print'?'#f8f5e9':'#f3f1e9';
let seq=0;
function S(parent,type,attr={},content){const n=document.createElementNS(NS,type);parent.appendChild(n);A(n,attr);if(content!=null)n.textContent=content;return n}
function A(n,x){for(const k in x){const v=String(x[k]);if(n.getAttribute(k)!==v)n.setAttribute(k,v)}return n}
const txt=(p,cls,size,attr={},s='')=>S(p,'text',{'class':cls,'font-size':size,'font-family':'"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif',fill:muted,...attr},s);
const len=(node,s,size)=>(node.getComputedTextLength?.()||em(s)*size);
function niceStep(max){let z=max/4,k=10**Math.floor(Math.log10(z||1)),u=z/k;return (u<1.35?1:u<2.7?2:u<4.0?2.5:u<7.3?5:10)*k}
function mount(svg,data){
 svg.replaceChildren();
 const serial='profile'+(++seq),groups=data.groups,V=groups.map(d=>d.values);
 const G=groups.length,X=data.xLabels.length,last=X-1,mid=(G-1)/2,F=data.focus,fa=F.a,fb=F.b;
 const highest=Math.max(...V.flat()),step=niceStep(highest||1),steps=Math.ceil((highest||1)/step-1e-12),yMax=steps*step;
 const xLabels=data.xLabels,xTicks=data.xTicks??Array.from({length:5},(_,i)=>Math.round(last*i/4));
 const metric=data.axes.y.endsWith(data.axes.unit)?data.axes.y:data.axes.y+'（'+data.axes.unit+'）';
 const lineColor=d=>d===fa?teal:d===fb?warm:groups[d].tone==='warm'?(night?'#e1ad9a':'#916350'):(night?'#82aeb4':blue?'#556d95':'#537b7a');
 const peak=d=>V[d].indexOf(Math.max(...V[d]));
 S(svg,'title',{},data.title);
 const defs=S(svg,'defs');
 const shade=S(defs,'filter',{id:serial+'shadow',x:'-10%',y:'-10%',width:'120%',height:'130%'});
 S(shade,'feDropShadow',{dx:0,dy:7,stdDeviation:6,'flood-color':'#091313','flood-opacity':night?.17:.095});
 const guides=S(svg,'g',{'aria-hidden':'true'}),body=S(svg,'g',{'data-ridges':''}),front=S(svg,'g'),labels=S(svg,'g'),ann=S(svg,'g',{'aria-hidden':'true'});
 const axis=S(guides,'path',{fill:'none',stroke:grid,'stroke-width':1.45}),net=S(guides,'path',{fill:'none',stroke:grid,'stroke-opacity':.42,'stroke-width':1.1});
 const cursor=S(front,'path',{fill:'none',stroke:muted,'stroke-width':1.8,'stroke-dasharray':'5 5',opacity:0});
 const gap=S(front,'path',{fill:'none',stroke:muted,'stroke-width':3.2,'stroke-linecap':'round',opacity:0});
 const foot=S(front,'path',{fill:'none',stroke:muted,'stroke-width':1.4});
 const tickLabels=xTicks.map(h=>txt(labels,'rg-x',19,{'text-anchor':'middle','font-weight':550,'data-x-tick':h},xLabels[h]));
 const xNow=txt(front,'rg-current',19,{'text-anchor':'middle','font-weight':730,fill:muted});
 const scale=[];
 for(let i=0;i<=(highest?steps:0);i++){
  const v=Number((i*step).toPrecision(13)),s=fmt(v);
  scale.push({v,s,el:txt(labels,'rg-y',18,{'text-anchor':'end','font-weight':520},s)});
 }
 const unit=txt(labels,'rg-unit',19,{'font-weight':620},metric),timeLabel=txt(labels,'rg-time-axis',19,{'text-anchor':'middle','font-weight':550},data.axes.x);
 const zero=txt(labels,'rg-empty',28,{'text-anchor':'middle','font-weight':660},highest?'':data.axes.y+'全部为 0');
 const keys=groups.map((g,d)=>({
    link:S(front,'path',{stroke:lineColor(d),fill:'none','stroke-opacity':.74,'stroke-width':1.45}),
    name:txt(labels,'rg-group',18,{'data-group-tick':d,fill:lineColor(d),'font-weight':d===fa||d===fb?700:540,'text-anchor':'start'},g.name)
 }));
 const marks=[];
 // Exact, piecewise-linear intersections with the horizontal ruling planes.
 function contours(vals){
   const out=[];for(let j=1;j<=steps;j++){
    const v=j*step;let start=null;
    for(let h=0;h<last;h++){
     const a=vals[h],b=vals[h+1];
     if(a>=v&&start===null)start=h;
     if(a<v&&b>=v)start=h+(v-a)/(b-a);
     if(a>=v&&b<v){out.push([start,h+(v-a)/(b-a),v]);start=null}
    }
    if(start!==null)out.push([start,last,v]);
   }return out;
 }
 for(let d=G-1;d>=0;d--){
  const color=lineColor(d),id=serial+'fill'+d,g=S(body,'g',{'data-section':d});
  const gradient=S(defs,'linearGradient',{id,x1:'0%',y1:'0%',x2:'0%',y2:'100%'});
  for(const [i,alpha] of [[0,.96],[.17,.82],[.7,.42],[1,.11]])
    S(gradient,'stop',{offset:100*i+'%','stop-color':color,'stop-opacity':alpha});
  const face=S(g,'path',{fill:'url(#'+id+')',stroke:'none','data-ridge-face':d,filter:blue?'none':'url(#'+serial+'shadow)'});
  const rules=S(g,'path',{fill:'none',stroke:night?'#d0f9ee':color,'stroke-width':1.1,'stroke-opacity':.55});
  const floor=S(g,'path',{fill:'none',stroke:color,'stroke-width':1.32});
  const edge=S(g,'path',{fill:color,stroke:color,'stroke-width':.55});
  const sheen=S(g,'path',{fill:'none',stroke:night?'#fcf7db':'#fffdf4','stroke-width':1.5});
  const rim=S(g,'path',{fill:'none',stroke:color,'stroke-width':3.15,'stroke-linecap':'round','stroke-linejoin':'round','data-ridge-group':d});
  const points=V[d].map((v,h)=>S(g,'circle',{'data-group':d,'data-x':h,'data-value':v,r:2.35,fill:color,stroke:back,'stroke-width':1.15}));
  marks[d]={g,face,rules,floor,edge,sheen,rim,points,color,intervals:contours(V[d])};
 }
 const pins=Array.from({length:2},()=>{
   const g=S(ann,'g'),leader=S(g,'path',{fill:'none','stroke-width':1.9}),dot=S(g,'circle',{r:5.7,stroke:back,'stroke-width':2.5});
   const type={'font-weight':620,stroke:back,'stroke-width':6,'paint-order':'stroke fill','stroke-linejoin':'round'};
   const cap=txt(g,'rg-pin-label',18,type),val=txt(g,'rg-pin-value',28,{...type,'font-weight':740});
   return {g,leader,dot,cap,val};
 });
 let W,H,compact,rig,cams=[],p=0,compare=F.compare,ordering=false;
 let xSpan,ySpan,zSpan,margin,ySize,xSize,pinSize,xBase,wWidth=0,wHeight=0,omittedNames;
 const path2=arr=>arr.map((v,i)=>(i?'L':'M')+f(v.x)+' '+f(v.y)).join('');
 const segment=(a,b)=>path2([a,b]);
 function prepare(c){c.sa=Math.sin(rad(c.az));c.ca=Math.cos(rad(c.az));c.se=Math.sin(rad(c.el));c.ce=Math.cos(rad(c.el));return c}
 function raw(c,d,h,value){
   const x=(h/last-.5)*xSpan,y=value/yMax*ySpan,z=(mid-d)*zSpan/(G-1)-c.z;
   const {sa,ca,se,ce}=c,s=x*sa+z*ca,depth=s*ce+y*se;
   const k=1+c.per*(2700/(2700-depth)-1);
   return {x:(x*ca-z*sa)*k,y:(-y*ce+s*se)*k,depth};
 }
 function project(d,h,v){const a=raw(rig,d,h,v);return {x:rig.ox+a.x*rig.scale,y:rig.oy+a.y*rig.scale,depth:a.depth}}
 const role=(group,d)=>group===0?1:group===1?+(d===fa):group===2?+(d===fb):+(d===fa||d===fb);
 function rebuild(){
   const size=svg.getBoundingClientRect();wWidth=size.width||1140;wHeight=size.height||wWidth/2;
   const aspect=wWidth/wHeight;
   compact=wWidth<585&&aspect<1.85;
   W=compact?645:1192;H=Math.round(clamp(W/aspect,compact?364:397,compact?836:784));
   svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.dataset.compact=String(compact);
   const brief=wWidth<760;
   xSize=compact?22:brief?22:20;ySize=compact?21:brief?22:19;pinSize=compact?29:brief?32:31;
   xSpan=W*(compact?.69:.81);ySpan=H*.595;zSpan=Math.min(xSpan*.59,H*(compact?.46:.55));
   const reserve=Math.max(...scale.map(t=>em(t.s)))*ySize+26;
   margin=Math.max(reserve,compact?57:72);
   xBase=H-(compact?74:85);
   const heights=(G-1)*(ySize+3);
   omittedNames=G>6||Math.max(...groups.map(t=>em(t.name)))>(compact?4.1:7.3)||heights>H*.55;
   svg.dataset.numberKeys=String(omittedNames);
   const spacing=zSpan/(G-1),all=groups.map((_,i)=>i);
   cams=[
    {az:compact?21:27,el:compact?41:34,z:0,per:.56,axis:0,fit:all},
    {az:10,el:12,z:(mid-fa)*spacing,per:.33,axis:fa,fit:[fa]},
    {az:17,el:13,z:(mid-fb)*spacing,per:.33,axis:fb,fit:[fb]},
    {az:0,el:0,z:0,per:0,axis:fa,fit:[fa,fb]}
   ];
   for(const [k,c] of cams.entries()){
     prepare(c);const roots=[];
     // Fit the envelope, not a rescaled value series. The last view is
     // invariant when one non-extreme reading changes.
     for(const d of c.fit){
       roots.push(raw(c,d,0,0),raw(c,d,last,0));
       for(let h=0;h<X;h++)roots.push(raw(c,d,h,V[d][h]));
     }
     roots.push(raw(c,c.axis,0,yMax),raw(c,c.axis,last,yMax));
     const xx=roots.map(a=>a.x),yy=roots.map(a=>a.y);
     const x0=Math.min(...xx),x1=Math.max(...xx),y0=Math.min(...yy),y1=Math.max(...yy);
     const groupPad=k===0?(omittedNames?51:Math.max(...groups.map(g=>em(g.name)))*xSize+32):0;
     const side=Math.min(W*.22,em(xLabels.at(-1))*xSize*.5+9);
     const left=Math.max(margin,em(xLabels[0])*xSize*.5+12),right=W-Math.max(25,side,groupPad);
     const bottom=xBase,top=H<510?60:70;
     c.scale=Math.min((right-left)/(x1-x0),(bottom-top)/(y1-y0));
     c.ox=(left+right-(x0+x1)*c.scale)*.5;
     c.oy=bottom-y1*c.scale-Math.max(0,bottom-top-(y1-y0)*c.scale)*.4;
   }
 }
 function tween(c,d,t){const out={};for(const k of ['az','el','z','per','axis','scale','ox','oy'])out[k]=mix(c[k],d[k],t);return out}
 function render(pos,xIndex){
  if(Number.isInteger(xIndex)&&xIndex>=0&&xIndex<X)compare=xIndex;
  p=clamp(Number(pos)||0,0,3);
  const a=Math.min(2,Math.floor(p)),f1=p-a,t=.75*ease(f1)+.25*f1,k=Math.round(p),comparison=ease(clamp(p-2));
  const view=tween(cams[a],cams[a+1],t);
  // A glance along the actual group axis, then a square-on common ruler.
  const breath=Math.sin(t*Math.PI);
  view.el+=breath*(a===1?15:6);view.az+=breath*(a===1?8:3);
  view.scale*=1-.034*breath;
  rig=prepare(view);
  svg.dataset.position=String(p);svg.dataset.yMax=yMax;svg.dataset.azimuth=rig.az.toFixed(3);svg.dataset.elevation=rig.el.toFixed(3);
  // The dashed series must remain legible on identical curves.
  if((p>=2.8)!==ordering){
    ordering=!ordering;
    if(ordering){body.appendChild(marks[fa].g);body.appendChild(marks[fb].g)}
    else for(let d=G-1;d>=0;d--)body.appendChild(marks[d].g);
  }
  const baseD=rig.axis;
  let rails=segment(project(baseD,0,0),project(baseD,last,0)),gridD='';
  if(highest)rails+=segment(project(baseD,0,0),project(baseD,0,yMax));
  const depth=1-ease(p);if(depth>.001)rails+=segment(project(baseD,last,0),project(G-1,last,0));
  const faces=[],occupied=[],scaleBoxes=[];
  for(let d=0;d<G;d++){
    const vals=V[d],m=marks[d],isSubject=d===fa||d===fb;
    const q=vals.map((v,h)=>project(d,h,v)),b0=project(d,0,0),b1=project(d,last,0),trace=path2(q);
    const thinZ=clamp(.06*(G-1),.073,.156),lift=vals.map((v,h)=>project(d-thinZ,h,v));
    const strength=mix(role(a,d),role(a+1,d),t);
    const level=strength*(isSubject?1:.72);
    faces.push({q,d,b1,level});
    A(m.g,{opacity:level,'data-visibility':f(level)});
    const facing=mix(night?.56:.68,night?.102:.09,comparison);
    A(m.face,{d:trace+'L'+f(b1.x)+' '+f(b1.y)+'L'+f(b0.x)+' '+f(b0.y)+'Z',opacity:facing});
    A(m.edge,{d:trace+path2([...lift].reverse()).replace('M','L')+'Z',opacity:highest?(night?.57:.75)*(1-comparison):0});
    A(m.sheen,{d:path2(lift),opacity:highest?.74*(1-comparison):0});
    A(m.rim,{d:trace,'stroke-width':isSubject?4.3:2.2,'stroke-dasharray':d===fb&&comparison>.92?'11 8':'none'});
    A(m.floor,{d:segment(b0,b1)+segment(q[0],b0)+segment(q.at(-1),b1),opacity:(1-comparison)*.65});
    m.points.forEach((node,h)=>A(node,{cx:q[h].x,cy:q[h].y,r:X>24?1.95:3.25,opacity:isSubject?.89:.5}));
    let lines='';if(comparison<1)for(const [lo,hi,v] of m.intervals)lines+=segment(project(d,lo,v),project(d,hi,v));
    A(m.rules,{d:lines,opacity:.69*(1-comparison)});
  }
  const bl=project(baseD,0,0),br=project(baseD,last,0),top=project(baseD,0,yMax);
  const unitSize=compact?21:19,unitText=em(metric)*unitSize>W*.8?data.axes.y:metric;
  unit.textContent=unitText;
  A(unit,{x:Math.max(6,Math.min(top.x-2,W-10-em(unitText)*unitSize)),y:27,'font-size':unitSize});
  occupied.push([+unit.getAttribute('x')-3,2,+unit.getAttribute('x')+len(unit,unitText,unitSize)+4,35]);
  A(timeLabel,{x:W/2,y:H-7,'font-size':Math.min(xSize,(W-28)/Math.max(1,em(data.axes.x)))});
  if(!highest)A(zero,{x:W/2,y:H*.37,'font-size':Math.min(30,(W-90)/Math.max(1,em(zero.textContent)))});
  for(const it of scale){
    const u=project(baseD,0,it.v),x=u.x-12;
    A(it.el,{x,y:u.y+6,'font-size':ySize});rails+=segment({x:x+6,y:u.y},u);
    scaleBoxes.push([x-len(it.el,it.s,ySize)-2,u.y-ySize*.7,x+4,u.y+ySize*.5]);
    if(it.v>0)gridD+=segment(u,project(baseD,last,it.v));
  }
  occupied.push(...scaleBoxes);
  A(net,{d:gridD,opacity:Math.max(.15,ease(clamp(p))*.78)});A(axis,{d:rails});
  const lo=project(fa,compare,0),pA=project(fa,compare,V[fa][compare]),pB=project(fb,compare,V[fb][compare]);
  const cross=ease((p-2.75)/.25);
  A(cursor,{d:segment(lo,pA.y<pB.y?pA:pB),opacity:cross*.8});
  A(gap,{d:segment(pA,pB),opacity:cross*.96});
  const xWidth=(h)=>em(xLabels[h])*xSize+8,priority=h=>(h===0||h===last?1:2);
  const placed=[];let notches='';
  function tick(el,h,preferred=false){
   const pt=project(baseD,h,0),w=xWidth(h);
   const cx=clamp(pt.x,.5*w+2,W-.5*w-2),l=cx-w*.5,r=cx+w*.5;
   const hit=placed.some(o=>l<o[1]+5&&r>o[0]-5);
   const visible=!hit&&(preferred||h!==compare||p<=2.82);
   el.textContent=xLabels[h];A(el,{x:cx,y:pt.y+xSize+8,'font-size':xSize,opacity:+visible});
   if(visible){
     placed.push([l,r]);notches+=segment(pt,{x:pt.x,y:pt.y+6});
     occupied.push([l,pt.y+4,r,pt.y+xSize+14]);
   }
  }
  if(p>2.82)tick(xNow,compare,true);else A(xNow,{opacity:0});
  for(const h of [...xTicks].sort((x,y)=>priority(x)-priority(y)))tick(tickLabels[xTicks.indexOf(h)],h);
  A(foot,{d:notches});
  // Space the group ends in a gutter, never by moving the actual ridges.
  let prevY=H-64;
  for(let d=0;d<G;d++){
    const {link,name}=keys[d],dot=faces[d].b1;
    const fs=omittedNames?Math.min(21,(H-110)/G-2):xSize;
    const s=omittedNames?String(d+1).padStart(2,'0'):groups[d].name;
    name.textContent=s;A(name,{'font-size':fs,opacity:depth});
    const width=len(name,s,fs),x=W-width-7;
    const y=clamp(Math.min(prevY-fs-3,dot.y),39,H-63);prevY=y;
    A(name,{x,y:y+fs*.34});A(link,{d:segment(dot,{x:x-6,y}),opacity:depth*.9});
    if(depth>.5)occupied.push([x-5,y-fs*.7,W,y+fs*.6]);
  }
  const pairs=[[[fa,peak(fa)],[fb,peak(fb)]],F.aPoints.map(h=>[fa,h]),F.bPoints.map(h=>[fb,h]),[[fa,compare],[fb,compare]]];
  const locs=pairs[k].map(([d,h])=>project(d,h,V[d][h]));
  const fade=1-ease((Math.min(f1,1-f1)-.001)/.13);
  const struck=(r,b,g=4)=>r[0]<b[2]+g&&r[2]>b[0]-g&&r[1]<b[3]+g&&r[3]>b[1]-g;
  for(let j=0;j<2;j++){
   const [d,h]=pairs[k][j],n=pins[j],at=locs[j],color=marks[d].color;
   const title=k===0?groups[d].name+' · '+xLabels[h]:k===3?groups[d].name:xLabels[h];
   const full=fmt(V[d][h]),label=full+' '+data.axes.unit;
   const capSize=compact?22:21;
   const unitOn=em(label)*pinSize<=W*.35;
   const amount=unitOn?label:full;
   const moneySize=Math.min(pinSize,(W*.405)/Math.max(1,em(amount)));
   n.cap.textContent=title;n.val.textContent=amount;
   A(n.cap,{fill:color,'font-size':capSize});
   A(n.val,{fill:color,'font-size':moneySize});
   let width=Math.max(len(n.cap,title,capSize),len(n.val,amount,moneySize))+5;
   if(width>W*.43){
     const text=k===0?xLabels[h]:title;
     n.cap.textContent=text;const fs=Math.min(capSize,W*.418/Math.max(1,em(text)));
     A(n.cap,{'font-size':fs});width=Math.max(len(n.cap,text,fs),len(n.val,amount,moneySize))+5;
   }
   const lh=moneySize+4,height=capSize+lh+5,above=k===3?V[d][h]>V[d===fa?fb:fa][h]||V[fa][h]===V[fb][h]&&j===0:true;
   let best,score=Infinity;
   for(const dx of [18,48,86,138,206])for(const side of (j?[1,-1]:[-1,1])){
    for(const dy of [-23,-47,-76,-113,23,55,92,132]){
     const below=dy>0,y=clamp(at.y+dy-(below?0:height),6,H-51-height);
     const left=clamp(at.x+side*dx-(side<0?width:0),7,W-width-7);
     const right=left+width,x=side===1?left:right,box=[left,y,right,y+height];
     let cost=dx*.7+Math.abs(dy)*.52+(above===below?64:0)+(j===0&&side===1||j===1&&side===-1?10:0);
     if((x-at.x)*side<8)cost+=190;
     if(at.y>y-9&&at.y<y+height+9)cost+=46;
     for(const b of occupied)if(struck(box,b,7))cost+=4500;
     for(const loc of locs)if(struck(box,[loc.x-7,loc.y-7,loc.x+7,loc.y+7]))cost+=6500;
     for(const face of faces)if(face.level>.4)for(const q of face.q)if(q.x>left-2&&q.x<right+2&&q.y>y-2&&q.y<y+height+2)cost+=23;
     if(cost<score){score=cost;best={side,x,y,box}}
    }
   }
   const {x,y,side,box}=best;occupied.push(box);
   const anchor=side===1?'start':'end';
   A(n.g,{opacity:highest?fade:0,'data-annotation-group':d,'data-annotation-x':h});
   A(n.leader,{d:segment(at,{x:x-side*5,y:y+.5*height}),stroke:color,opacity:.94});
   A(n.dot,{cx:at.x,cy:at.y,fill:color,r:k===3&&V[fa][h]===V[fb][h]&&j===0?9:5.8});
   A(n.cap,{x,y:y+capSize,'text-anchor':anchor});
   A(n.val,{x,y:y+capSize+lh-2,'text-anchor':anchor});
  }
  return api;
 }
 const api={render,project,inspect:(group,x)=>({group,x,value:V[group]?.[x],screen:V[group]&&x>=0&&x<X?project(group,x,V[group][x]):null}),
   resize(){rebuild();return render(p)},destroy(){obs?.disconnect();svg.replaceChildren()}};
 let obs=null;svg.__profiles=api;rebuild();render(0);
 if(typeof ResizeObserver!=='undefined'){
  obs=new ResizeObserver(()=>{
    const r=svg.getBoundingClientRect();if(r.width&&r.height&&(Math.abs(r.width-wWidth)>.2||Math.abs(r.height-wHeight)>.2))api.resize();
  });obs.observe(svg);
 }
 return api;
}
window.ProfileScene=Object.freeze({mount});
})();
