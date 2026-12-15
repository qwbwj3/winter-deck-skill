'use strict';
const $=id=>document.getElementById(id),d=JSON.parse($('storyboard-data').textContent);
const overview=$('overview'),detail=$('detail'),zoom=$('zoom'),mat=$('mat'),cache=new Map();
const z=n=>String(n+1).padStart(2,'0'),pad=(v,a,b)=>Math.max(a,Math.min(v,b));
let mode='overview',i=0,marks=true,latest=0,magnified=0,trigger=null;
function make(tag,cls,txt,parent){
 const e=document.createElement(tag);
 if(cls)e.className=cls;if(txt!==undefined&&txt!==null)e.textContent=txt;
 if(parent)parent.appendChild(e);return e
}
function route(name,n){return name==='overview'?'#overview':'#'+name+'-'+z(n)}
function link(parent,url,caption,cls){
 const a=make('a',cls,caption,parent);a.href=url;return a
}
function button(parent,txt,fn,cls,alt){
 const el=make('button',cls,txt,parent);el.type='button';el.onclick=fn;
 if(alt){el.setAttribute('aria-label',alt);el.title=alt}
 return el
}
function art(id,crop,mark){
 const key=JSON.stringify([id,crop||null,mark||'']);
 if(cache.has(key))return cache.get(key);
 // A wide ticket is not a 16:9 slide. Give its SVG the dimensions
 // of the chosen detail too; otherwise meet can paint unrelated text
 // into both bars above and below the intended crop.
 const box=crop||[0,0,1600,900],svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+box[2]+'" height="'+box[3]+'" overflow="hidden" viewBox="'+box.join(' ')+'">'+d.arts[id]+(mark||'')+'</svg>';
 const uri=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));cache.set(key,uri);return uri
}
function image(parent,p,label){
 const el=make('img','paper'+(p.crop?' detail-art':''),null,parent);el.alt=label;el.src=art(p.art,p.crop,marks?p.mark:null);return el
}
function plate(parent,p,order){
 const desc=p.caption||p.title,el=button(parent,null,()=>openZoom(order,el),'zoomable','放大：'+desc);
 image(el,p,desc)
}
const list=()=>mode==='page'?d.pages:d.cuts;
const set=()=>mode==='page'?d.pages:d.cuts[i].parts;
function showZoom(){
 const items=set(),current=items[magnified],img=mat.querySelector('img');
 mat.classList.remove('enlarged');mat.scrollTop=mat.scrollLeft=0;
 $('zm').setAttribute('aria-pressed','false');$('zm').textContent='放大细看';
 $('zoomtitle').textContent=img.alt=current.caption||current.title;
 img.src=art(current.art,current.crop,marks?current.mark:null);
 $('zl').disabled=magnified===0;$('zr').disabled=magnified===items.length-1;
 $('za').textContent=(magnified+1)+' / '+items.length
}
function openZoom(n,source){
 trigger=source;magnified=n;showZoom();zoom.showModal()
}
function enlarge(e){
 const img=mat.querySelector('img'),box=img.getBoundingClientRect();
 // When a reviewer points to a word, centre that same word in the close-up.
 // When they use the enlargement button, start at the head of the sentence.
 let x=0,y=0;
 if(e?.currentTarget===img&&e.detail>0&&img.naturalWidth>0&&img.naturalHeight>0){
   const k=Math.min(box.width/img.naturalWidth,box.height/img.naturalHeight);
   x=pad(.5+(e.clientX-box.x-box.width/2)/(k*img.naturalWidth),0,1);
   y=pad(.5+(e.clientY-box.y-box.height/2)/(k*img.naturalHeight),0,1)
 }
 const high=mat.classList.toggle('enlarged');
 $('zm').textContent=high?'适合窗口':'放大细看';$('zm').setAttribute('aria-pressed',String(high));
 if(high){
  mat.scrollLeft=Math.max(0,x*img.offsetWidth-mat.clientWidth/2+10);
  mat.scrollTop=Math.max(0,y*img.offsetHeight-mat.clientHeight/2)
 }else mat.scrollTop=mat.scrollLeft=0
}
$('zm').onclick=mat.querySelector('img').onclick=enlarge;
$('zl').onclick=()=>{if(magnified>0){magnified--;showZoom()}};
$('zr').onclick=()=>{if(magnified+1<set().length){magnified++;showZoom()}};
$('close').onclick=()=>zoom.close();
zoom.addEventListener('close',()=>{if(trigger?.isConnected)trigger.focus({preventScroll:true});trigger=null});
for(const [n,p]of d.pages.entries()){
 const thumb=link($('sheets'),route('page',n),'','thumb');
 const head=make('div','top',null,thumb);make('span','num',p.num,head);make('h2','',p.short,head);
 image(thumb,p,p.title);make('p','',p.point,thumb)
}
function go(n){if(n>=0&&n<list().length&&n!==i)location.hash=route(mode,n)}
function tools(){
 const listNow=list(),bar=make('div','toolbar',null,detail),pick=make('div','pick',null,bar);
 make('span','',mode==='page'?'画面':'换页',pick);
 const select=make('select','',null,pick);
 select.setAttribute('aria-label',mode==='page'?'选择画面':'选择换页');
 for(const [n,p]of listNow.entries()){
  const op=make('option','',mode==='page'?p.num+'　'+p.short:p.from+' → '+p.to+'　'+d.pages[n+1].short,select);
  op.value=String(n);op.selected=n===i
 }
 select.onchange=()=>go(+select.value);
 const nav=make('div','navs',null,bar),unit=mode==='page'?'页':'处';
 const prev=button(nav,'← ',()=>go(i-1),'','上一'+unit);
 make('span','','上一'+unit,prev);prev.disabled=i===0;
 const next=button(nav,null,()=>go(i+1),'','下一'+unit);
 make('span','','下一'+unit,next);next.append(' →');next.disabled=i===listNow.length-1
}

function single(){
 const p=d.pages[i],main=make('div','focus',null,detail),fig=make('figure','board',null,main);
 plate(fig,p,i);
 const side=make('div','notes',null,main);
 make('div','num',p.num+' / '+z(d.pages.length-1),side);
 make('h2','',p.title,side);if(p.point!==p.title)make('p','',p.point,side);
 const links=make('nav','subnav',null,side);
 const add=(j,label)=>{
  const a=link(links,route('cut',j));
  make('span','num',z(j)+' → '+z(j+1),a);make('span','',label,a)
 };
 if(i>0)add(i-1,'上一页怎么接进来');
 if(i<d.cuts.length)add(i,'这一页怎么接下去')
}
function joint(){
 const c=d.cuts[i],head=make('div','edge-head',null,detail),source=make('div','',null,head);
 const text=c.kind==='cut'?'直接切换':c.kind==='match'?'跟随同一对象':'换景别';
 make('div','num',c.from+' → '+c.to+'   /   '+text,source);
 const heading=c.subject||(d.pages[i].short+' → '+d.pages[i+1].short);
 make('h2','',heading,source);
 if(c.kind!=='cut'){
  const mark=button(head,marks?'隐藏定位角标':'显示定位角标',()=>{marks=!marks;paint(false);document.querySelector('.marker')?.focus({preventScroll:true})},'marker');
  mark.setAttribute('aria-pressed',String(marks))
 }
 const strip=make('div','filmstrip',null,detail);
 strip.style.setProperty('--count',c.parts.length);
 for(const [j,p] of c.parts.entries()){
   const fig=make('figure','',null,strip),last=j===c.parts.length-1,index=j===0?i:last?i+1:null;
   const kind=j===0?'离场':last?'落点':p.crop?'原页局部':'中间设计帧';
   const tag=make('div','part',null,fig);
   make('small','',index===null?'↗':z(index),tag);make('span','',kind,tag);
   plate(fig,p,j);
   const caption=make('figcaption','',null,fig);
   if(index===null)caption.textContent=p.crop?'取自第 '+c.from+' 页的标记处':'单独绘制，非播放截图';
   else link(caption,route('page',index),d.pages[index].short+' ↗','side-link')
 }
 const note=make('div','cutnote',null,detail);
 make('b','',c.kind==='cut'?'直接换页':'交接提示',note);
 make('p','',c.note,note)
}
function trail(){
 const row=make('div','bottom',null,detail),tape=make('nav','tape',null,row);
 tape.setAttribute('aria-label','快速定位');let current;
 for(const [n,p]of list().entries()){
   const a=link(tape,route(mode,n),mode==='page'?p.num:p.from+'→'+p.to);
   a.title=mode==='page'?p.title:(p.subject||d.pages[n+1].title);
   if(n===i){a.setAttribute('aria-current','page');current=a}
 }
 const help=mode==='page'?'点图放大 · 方向键换页':d.cuts[i].kind==='cut'?'两页直接切换，不插中间帧。':'角标对应原位置 · 点图可逐张检查';
 make('span','',help,row);
 if(current)tape.scrollLeft=Math.max(0,current.offsetLeft-tape.offsetLeft+current.offsetWidth/2-tape.clientWidth/2)
}
function paint(reset=true){
 if(zoom.open)zoom.close();
 const hash=location.hash,match=/^#(page|p|cut|edge)[-/]?([0-9]+)$/.exec(hash);
 mode=match?(/^(page|p)$/.test(match[1])?'page':'cut'):hash==='#cuts'?'cut':'overview';
 if(mode==='cut'&&!d.cuts.length)mode='overview';
 i=mode==='overview'?0:pad((Number(match?.[2])||1)-1,0,list().length-1);
 if(mode==='page')latest=i;
 else if(mode==='cut'&&latest!==i&&latest!==i+1)latest=i;
 document.body.dataset.view=mode;
 document.title=(mode==='overview'?'':mode==='page'?d.pages[i].short+' · ':z(i)+' → '+z(i+1)+' · ')+d.title+' · 分镜校样';
 $('tab-page').href=route('page',latest);
 if($('tab-cut'))$('tab-cut').href=route('cut',mode==='cut'?i:Math.min(latest,d.cuts.length-1));
 for(const a of document.querySelectorAll('.tabs a')){
   if(a.id==='tab-'+mode)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
 }
 $('intro').hidden=$('foot').hidden=overview.hidden=mode!=='overview';detail.hidden=mode==='overview';
 detail.replaceChildren();
 if(mode!=='overview'){tools();if(mode==='page')single();else joint();trail()}
 if(reset)window.scrollTo(0,0)
}
addEventListener('hashchange',()=>paint());
addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.isComposing||/^(SELECT|INPUT|TEXTAREA)$/.test(e.target.tagName))return;
 const key=e.key,delta=key==='ArrowRight'?1:key==='ArrowLeft'?-1:0;
 if(zoom.open){
  if(delta){e.preventDefault();$(delta===1?'zr':'zl').click()}
  if(key==='+'||key==='='){e.preventDefault();if(!mat.classList.contains('enlarged'))enlarge()}
  if(key==='-'){e.preventDefault();if(mat.classList.contains('enlarged'))enlarge()}
  return
 }
 if(mode==='overview')return;
 if(delta||key==='Home'||key==='End'){
   e.preventDefault();go(delta?i+delta:key==='Home'?0:list().length-1)
 }else if(key==='Escape'){e.preventDefault();location.hash='overview'}
});
paint();
