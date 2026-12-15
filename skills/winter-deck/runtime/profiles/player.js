(() => {
'use strict';
// The parent owns fullscreen and location while presenting an embedded scene.
const embedded=window.self!==window.top||/(?:^\?|&)embed=1(?:&|$)/.test(location.search||'');
const $=s=>document.querySelector(s),data=JSON.parse($('#profiles-data').textContent),G=data.groups,F=data.focus,X=data.xLabels,A=data.axes;
const app=window.ProfileScene.mount($('#ridge'),data),reduce=matchMedia('(prefers-reduced-motion: reduce)'),dlg=$('#details');
const names=['全部'+A.group,G[F.a].name,G[F.b].name,'两组对比'],statements=profileViews(data);
const summaries=G.map((g,d)=>{
 const peak=Math.max(...g.values),high=X.filter((v,i)=>g.values[i]===peak);
 return {d,name:g.name,peak,high,time:high.length===X.length?'各次相同':high.length>3?high.length+' 处并列':high.join('、')};
});
let point=F.compare;
const unit=A.unit,measure=A.y.endsWith(unit)?A.y:A.y+'（'+unit+'）';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);if(cls)n.className=cls;n.textContent=text;return n};
const head=$('#title'),page=$('#sheet'),pane=$('#registerNumbers'),probe=$('#time-probe'),reset=$('#time-reset');
const phrases=data.title.match(/[^，；：。！？、]+[，；：。！？、]?|[，；：。！？、]/gu)||[data.title];
 for(const phrase of phrases)head.append(el('span',phrase,'clause'));
 document.title=data.title;
 const amount=[...data.title].reduce((n,c)=>n+(c.codePointAt(0)<255?.6:1),0);
 head.style.setProperty?.('--fit',Math.max(2.91,Math.min(4.05,59/amount)).toFixed(3)+'vw');
 page.dataset.many=String(G.length>=7);
 page.dataset.numeric=String(G.some(g=>g.values.some(x=>profileNumber(x).length>9)));
$('#series').textContent=data.topic||A.group+' · '+A.y;$('#context').textContent=data.context;
page.dataset.long=String([...data.title].length>22||[...data.context].length>46);
page.dataset.wide=String(Math.max(...names.map(x=>[...x].length))>8);
const describe='横向是'+A.x+'，前后区分'+A.group+'，高度表示'+measure+'。各组使用同一把尺，只在同组内连接观测值。';
$('#ridge').setAttribute('aria-label',describe);$('figcaption').textContent=describe;
$('#method').textContent=(data.method?data.method+' ':'')+describe;
for(const {label,url} of data.sources||[]){const link=el('a',label);link.href=url;link.target='_blank';link.rel='noopener noreferrer';$('#official').append(link,'　')}
const select=$('#whichgroup');G.forEach((g,i)=>select.add(new Option(g.name+(g.n!==undefined?' · 分母 '+g.n:''),i)));
function table(i){
 const g=G[i],has=g.n!==undefined;
 $('#columns').replaceChildren(...[A.x,...(has?['原始计数','分母']:[]),measure].map(s=>{const th=el('th',s);th.scope='col';return th}));
 $('#counts').replaceChildren(...g.values.map((v,j)=>{
   const row=el('tr');[X[j],...(has?[g.counts[j],g.n]:[]),v].forEach(s=>row.append(el('td',String(s))));
   if(stop===3&&j===point)row.setAttribute('aria-current','true');
   else if((stop===1&&i===F.a&&F.aPoints.includes(j))||(stop===2&&i===F.b&&F.bPoints.includes(j)))row.className='picked';
   return row;
 }));
}
select.onchange=()=>table(+select.value);
$('#source').onclick=()=>{
 $('#peek').hidden=true;select.value=String(stop===1?F.a:stop>=2?F.b:0);
 table(+select.value);dlg.showModal();
 if(stop===3)$('#counts tr[aria-current=true]')?.scrollIntoView?.({block:'nearest'});
};
dlg.addEventListener('click',e=>{if(e.target===dlg&&(e.offsetX<0||e.offsetX>dlg.clientWidth||e.offsetY<0||e.offsetY>dlg.clientHeight))dlg.close()});
if(embedded){$('#full').hidden=true;$('#full').disabled=true}
else $('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}};
const h=()=>{let a=/^#([1-4])$/.exec(location.hash);return a?Number(a[1])-1:0};
const tabs=$('#views'),buttons=names.map((v,i)=>{const e=el('button',i===0?'全部':v);e.type='button';e.onclick=()=>go(i);tabs.append(e);return e});
let stop=embedded?0:h(),position=stop,raf=null,motion=null,shown=-1,lastPoint=-1,waiting=[];
const legend=$('#transit');
 for(const d of [F.a,F.b]){
   const mark=el('strong',G[d].name,color(d));legend.append(mark);
 }
 const st=()=>({stop,position,moving:!!motion,compare:point});
function color(d){return d===F.a?'first':d===F.b?'second':'other'}
function values(label,amount,d,note=''){
 const block=el('div','','entry '+color(d));
 block.append(el('span',label,'label'));
 if(note)block.append(el('span',note,'note'));
 block.append(el('strong',amount,'amt'));
 return block;
}
function big(label,amount,c){
 const block=el('div','','number '+c),n=el('b',amount);
 n.dataset.length=amount.length>15?'very':amount.length>9?'long':amount.length>5?'medium':'short';
 block.append(el('span',label),n,el('small',unit));return block;
}
function ledger(n){
 const chosen=F[n===1?'a':'b'],row=summaries[chosen],s=n===1||n===2;
 const a=G[F.a].values[point],b=G[F.b].values[point],u=summaries[F.a],v=summaries[F.b];
 page.dataset.peak=String(n);lastPoint=point;pane.replaceChildren();
 if(n===0){
   const top=el('p','各组最高值 · '+measure,'caption'),rows=el('div','','stats');
   rows.dataset.dense=String(G.length>=7);
   for(const r of summaries){
     const mark=values(r.name,profileNumber(r.peak),r.d,r.time);mark.dataset.num=String(r.d+1).padStart(2,'0');
     if(r.high.length>1)mark.title=r.high.join('、');
     rows.append(mark);
   }
   pane.append(top,rows);
 }else if(s){
   const equal=row.high.length===X.length;
   pane.append(big(row.name+' · '+(equal?'各次相同':'最高'+A.y),profileNumber(row.peak),color(chosen)));
   if(!equal)pane.append(el('div',row.time+(row.high.length>1&&row.high.length<=3?' 并列':''),'highAt '+color(chosen)));
   // Do not print the two chart pins in the margin for a third time.
   // Only add other highest observations if the list is too long for the caption.
   if(!equal&&row.high.length>3){
     const other=el('div','','manyTies');other.textContent=row.high.join('、');pane.append(other);
   }
 }else{
   pane.append(big(X[point]+(a===b?' · 两组相同':' · 相差'),profileGap(a,b),a===b?'other':color(a>b?F.a:F.b)));
   const list=el('div','','stats pair');
   for(const r of [u,v])list.append(values(r.name,profileNumber(G[r.d].values[point]),r.d,r.high.length===X.length?r.time:'最高：'+r.time));
   pane.append(list);
 }
 $('#comparison').hidden=n!==3;
 $('#time-now').textContent=X[point];probe.value=String(point);probe.setAttribute('aria-valuetext',X[point]);
 reset.disabled=point===F.compare;reset.textContent='回到'+X[F.compare];
 const message=n===3&&point!==F.compare?X[point]+'：'+u.name+' '+profileNumber(a)+' '+unit+'，'+v.name+' '+profileNumber(b)+' '+unit+'。'+(a===b?'两组相同。':'相差 '+profileGap(a,b)+' '+unit+'。'):statements[n];
 $('#comment').textContent=message;
 page.dataset.extended=String([...message].length>64);
}
function screen(n){
 if(shown!==n||n===3&&lastPoint!==point){shown=n;$('#stopno').textContent='0'+(n+1)+' / 04';$('#viewname').textContent=names[n];ledger(n)}
 buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===stop)));
 $('#prev').disabled=stop===0;$('#next').disabled=stop===3;
}
function draw(){
 app.render(position,point);
 // Do not attach a new fact to an old projection while the camera is moving.
 if(!motion||shown<0)screen(stop);
 page.dataset.travelling=String(!!motion);
 probe.disabled=!!motion;
}
function end(){if(raf!==null)cancelAnimationFrame(raf);raf=null;motion=null;position=stop;draw();waiting.splice(0).forEach(f=>f(st()))}
function tick(now){
 if(!motion)return;
 const t=Math.min(1,Math.max(0,(now-motion.now)/motion.ms));
 position=motion.p+(stop-motion.p)*(.34*t+.66*t*t*(3-2*t));
 if(t>=1){end();return}draw();raf=requestAnimationFrame(tick);
}
function go(n,opt={}){
 if(!Number.isInteger(n)||n<0||n>3)return false;
 const old=stop;stop=n;
 if(old!==n&&buttons.includes(document.activeElement))buttons[n].focus({preventScroll:true});
 $('#peek').hidden=true;
 if(n!==3||old!==3)point=F.compare;
 if(!embedded&&opt.hash!==false&&location.hash!=='#'+(n+1))try{history.replaceState(null,'','#'+(n+1))}catch{}
 if(opt.immediate||reduce.matches||Math.abs(position-stop)<.0001){end();return true}
 if(old===n&&motion)return true;
 if(raf!==null)cancelAnimationFrame(raf);
 motion={now:performance.now(),p:position,ms:Math.max(180,Math.min(3050,Math.pow(Math.abs(stop-position),.65)*(n===3||old===3?1790:1430)))};
 buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===stop)));
 $('#prev').disabled=stop===0;$('#next').disabled=stop===3;draw();raf=requestAnimationFrame(tick);return true;
}
const settle=()=>motion?new Promise(r=>waiting.push(r)):Promise.resolve(st());
function sample(i){
 if(stop!==3||motion||!Number.isInteger(i)||i<0||i>=X.length)return false;
 point=i;ledger(3);app.render(3,i);return true;
}
$('#what').textContent=A.x;probe.max=String(X.length-1);probe.oninput=()=>sample(Number(probe.value));
reset.onclick=()=>sample(F.compare);$('#prev').onclick=()=>go(stop-1);$('#next').onclick=()=>go(stop+1);
addEventListener('keydown',e=>{
 if(dlg.open&&e.key==='Escape'){e.preventDefault();dlg.close();return}
 if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||dlg.open||e.target.closest?.('input,select,textarea'))return;
 const k=e.key;
 if(['ArrowRight','ArrowLeft','PageDown','PageUp','Home','End'].includes(k)||(k===' '&&!e.target.closest?.('button,a'))){
   e.preventDefault();if(e.repeat)return;
   go(k==='Home'?0:k==='End'?3:stop+(['ArrowRight','PageDown',' '].includes(k)?1:-1))
 }else if(stop===3&&['ArrowUp','ArrowDown'].includes(k)){
   e.preventDefault();sample(Math.min(X.length-1,Math.max(0,point+(k==='ArrowDown'?1:-1))))
 }else if(!embedded&&k.toLowerCase()==='f')$('#full').click();
});
const chart=$('#chart'),svg=$('#ridge'),peek=$('#peek');
let start=null;
function nearest(e){
 if(!svg.getScreenCTM||motion)return;
 const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
 const ids=stop===0?G.map((_,i)=>i):stop===1?[F.a]:stop===2?[F.b]:[F.a,F.b];
 let cost=Infinity,item;
 for(const d of ids)for(let i=0;i<X.length;i++){
  const q=app.project(d,i,G[d].values[i]);
  const dist=(pt.x-q.x)**2+(stop===3?0:1)*(pt.y-q.y)**2;
  if(dist<cost){item={d,i};cost=dist}
 }
 return stop===3||cost<3700?item:null;
}
function see(e){
 const t=nearest(e);peek.hidden=!t;if(!t)return;
 const {d,i}=t;
 peek.textContent=X[i]+' · '+(stop===3?[F.a,F.b]:[d]).map(id=>G[id].name+' '+profileNumber(G[id].values[i])+' '+unit).join(' ／ ');
 const r=chart.getBoundingClientRect();
 peek.style.left=Math.max(4,Math.min(r.width-peek.offsetWidth-4,e.clientX-r.left-peek.offsetWidth/2))+'px';
 peek.style.top=(e.clientY-r.top>r.height*.42?6:r.height-peek.offsetHeight-6)+'px';
}
chart.addEventListener('pointerdown',e=>{if(e.isPrimary)start=[e.clientX,e.clientY]});
chart.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&!start)see(e)});
chart.addEventListener('pointerleave',()=>{peek.hidden=true;start=null});
chart.addEventListener('pointerup',e=>{
 if(!start)return;
 const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;
 if(e.pointerType==='touch'&&Math.abs(dx)>54&&Math.abs(dx)>1.6*Math.abs(dy)){go(stop+(dx<0?1:-1));return}
 if(Math.hypot(dx,dy)>12)return;
 if(stop===3){const t=nearest(e);if(t)sample(t.i);peek.hidden=true}
 else see(e);
});
chart.addEventListener('pointercancel',()=>{start=null});
(reduce.addEventListener?reduce.addEventListener.bind(reduce,'change'):reduce.addListener.bind(reduce))(()=>{if(reduce.matches)end()});
if(!embedded)addEventListener('hashchange',()=>go(h(),{immediate:true,hash:false}));
window.WinterProfiles=Object.freeze({go,state:st,settle,sample});
window.WinterScene=Object.freeze({get index(){return stop},get state(){return st()},count:4,go});
window.__deck=Object.freeze({go,settle:()=>{end();return st()},state:st,stepCount:4});
table(0);draw();
})();
