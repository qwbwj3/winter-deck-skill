(()=>{'use strict';
const embedded=window.self!==window.top||/(?:^\?|&)embed=1(?:&|$)/.test(location.search||'');
const $=s=>document.querySelector(s),d=JSON.parse($('#brief').textContent),m=registerModel(d);
const art=RegisterArt.mount($('#art'),d,m),dlg=$('#ledger'),red=matchMedia('(prefers-reduced-motion: reduce)');
const items=new Map(m.items.map(x=>[x.id,x])),panel=$('#deck'),select=$('#focusSelect'),peek=$('#lookup');
const text=(selector,v)=>$(selector).textContent=v;
const el=(tag,word='',css='')=>{const n=document.createElement(tag);n.textContent=word;n.className=css;return n};
const labels=d.sets.map(s=>s.label),rows=new Map();
function term(i){return String(i+1).padStart(2,'0')}
function drawTable(){
 text('#method',d.method);text('#tableCaption',m.items.length+' '+d.unit+' · 按'+d.itemNoun+'逐行对照');
 const head=el('tr');
 for(const name of [d.itemNoun,...labels,'合计'])head.append(el('th',name));
 $('thead').append(head);
 for(const [i,x] of m.items.entries()){
   const tr=el('tr'),first=el('td'),sum=el('td',x.count+' / 3');
   first.append(el('small',term(i)),el('span',x.label));
   tr.append(first);
   for(const [k,pass] of x.flags.entries()){
     const cell=el('td',pass?d.passLabel:d.failLabel);cell.dataset.result=pass?'yes':'no';
     cell.dataset.layer=labels[k];tr.append(cell);
   }
   tr.dataset.item=x.id;tr.append(sum);$('tbody').append(tr);rows.set(x.id,tr);
 }
 for(const s of d.sources){
   const entry=el(s.url?'a':'p');
   if(s.url){entry.href=s.url;entry.target='_blank';entry.rel='noopener noreferrer'}
   if(s.logoData){const im=new Image();im.src=s.logoData;im.alt=s.label;im.width=130;im.className='credit';entry.append(im)}
   entry.append(document.createTextNode(s.label+(s.url?' ↗':' · '+s.record)));
   $('#links').append(entry);
 }
}
function source(id){
 if(typeof id!=='string')id=stop===2?focus:'';
 peek.hidden=true;
 for(const [key,row] of rows)row.dataset.marked=String(id?key===id:stop===1&&m.all.includes(key));
 dlg.showModal();
 dlg.scrollTop=0;
 const box=$('.scroll');box.scrollTop=0;
 if(rows.has(id)){
    // Scroll only the evidence grid, never the container with its close control.
    const r=rows.get(id).getBoundingClientRect(),s=box.getBoundingClientRect();
    box.scrollTop=Math.max(0,r.top-s.top-(s.height-r.height)*.52);
 }
}
$('#title').textContent=document.title=d.title;text('#context',d.context);
panel.dataset.dense=String(m.items.length>=14);
panel.dataset.long=String([...d.title].length>25);
drawTable();
for(const id of m.near){
 const q=el('option',items.get(id).label);q.value=id;select.append(q);
}
const hash=()=>/^#[123]$/.test(location.hash)?+location.hash[1]-1:0;
let stop=embedded?0:hash(),pos=stop,focus=d.focus,job=null,raf=0,rest=[],stamp='',sequence=[];
const names=['逐份看','三份共有','只差一份'];
const tabs=names.map((n,i)=>{const b=el('button',n);b.type='button';b.onclick=()=>go(i);$('#tabs').append(b);return b});
const state=()=>({stop,position:pos,moving:!!job,focusId:focus});
function value(label,amount,off=false){
 const box=el('div','','row');box.dataset.missing=String(off);box.append(el('b',label),el('i',amount));$('#summary').append(box);
}
function listed(){
 const names=m.all.map(id=>items.get(id).label),max=names.join('、').length;
 const compact=max>52||names.length>6;
 const holder=el('div','',compact?'allNames many':'allNames');
 const visible=compact?Math.min(4,names.length):names.length;
 for(let i=0;i<visible;i++){
   const name=names[i],id=m.all[i],btn=el('button',name);btn.type='button';btn.onclick=()=>source(id);
   btn.setAttribute('aria-label','核对'+name);holder.append(btn);
 }
 $('#summary').append(holder);
 const more=$('#seeAll');more.hidden=!compact;
 if(compact)more.textContent='查看全部 '+m.all.length+' '+d.unit+'及原表 ↗';
}
const summary=$('#summary');
function paint(){
 art.render(pos,focus);
 const k=Math.round(pos),sig=(job?'travel'+job.to:'at'+k)+'/'+focus;
 $('#art').dataset.focusId=focus;
 if(stamp!==sig){
   stamp=sig;summary.replaceChildren();$('#seeAll').hidden=true;
   const subject=items.get(focus),missing=d.sets.find(z=>z.id===subject.missing[0]);
   const target=job?job.to:k;
   text('#folio',term(target)+' / 03');text('#stage',names[target]);
   panel.dataset.stop=job?'moving':String(k);panel.dataset.step=String(target);
   panel.dataset.longName=String([...subject.label].length>12);peek.hidden=true;
   if(job){
     // Retain only the subject while the sheets move. No rendered method,
     // premature verdict or old answer attached to the next record.
     const next=items.get(job.afterFocus)||subject;
     text('#point',target===0?'逐份核对':target===2?next.label:'三份都有哪些？');
     text('#hint','');text('#direction','');text('#caption','');
   }else if(k===0){
     text('#point','共核对 '+m.items.length+' '+d.unit);
     text('#hint','同一项可能重复出现，不能把三个数直接相加。');
     d.sets.forEach((z,i)=>value(z.label,m.sizes[i]+' '+d.unit));
     text('#direction',d.itemNoun+'按相同顺序排列');
     text('#caption','开孔：'+d.passLabel+'　实面：'+d.failLabel);
   }else if(k===1){
     text('#point','三份都有的 '+m.all.length+' '+d.unit);
     text('#hint','另有 '+m.near.length+' '+d.unit+'只在两份里。点虚线圈看缺在哪份。');
     listed();text('#direction','虚线圈 · 只差一份');text('#caption','橙色 · 三份共有');
   }else{
     text('#point',subject.label);text('#hint','');
     d.sets.forEach((z,i)=>value(z.label,subject.flags[i]?d.passLabel:d.failLabel,!subject.flags[i]));
     text('#direction','2 / 3　'+d.passLabel);text('#caption',d.failLabel+'：'+missing.label);
   }
   $('#detail').hidden=!!job||k!==2||m.near.length<2;
   select.value=focus;
   tabs.forEach((b,i)=>b.setAttribute('aria-current',String(stop===i)));
   $('#next').disabled=stop===2;$('#prev').disabled=stop===0;
 }
}
function solve(){rest.splice(0).forEach(fn=>fn(state()))}
function startMove(dest,ms,afterFocus=null){
 job={from:pos,to:dest,t:performance.now(),ms:Math.max(180,ms*Math.pow(Math.abs(dest-pos),.66)),afterFocus};
 paint();raf=requestAnimationFrame(tick);
}
function tick(now){
 if(!job)return;
 const u=Math.min(1,Math.max(0,(now-job.t)/job.ms));
 if(u===1){
   pos=job.to;if(job.afterFocus)focus=job.afterFocus;
   job=null;raf=0;
   if(sequence.length){startMove(...sequence.shift());return}
   paint();solve();return;
 }
 pos=job.from+(job.to-job.from)*(.54*u+.46*u*u*(3-2*u));paint();raf=requestAnimationFrame(tick);
}
function stopNow(){
 if(raf)cancelAnimationFrame(raf);raf=0;if(job?.afterFocus)focus=job.afterFocus;
 job=null;sequence=[];pos=stop;paint();solve();
}
function go(n,opt={}){
 if(!Number.isInteger(n)||n<0||n>2)return false;
 const old=stop;stop=n;
 if(old!==n&&tabs.includes(document.activeElement))tabs[n].focus({preventScroll:true});
 if(!embedded&&opt.hash!==false)try{history.replaceState(null,'','#'+(n+1))}catch{}
 if(opt.immediate||red.matches||Math.abs(n-pos)<.00001){stopNow();return true}
 if(job&&n===old&&!sequence.length)return true;
 if(raf)cancelAnimationFrame(raf);sequence=[];startMove(n,n===0||old===0?1640:1790);return true;
}
function choose(id){
 if(!m.near.includes(id)||job)return false;
 const previous=focus;
 if(stop===2&&previous===id)return true;
 if(stop===2&&!red.matches){
   // First return to a shared register. Never teleport an oblique hole from
   // one row to another while the previous one is still enlarged.
   sequence=[[2,1020,null]];startMove(1,920,id);return true;
 }
 focus=id;if(stop!==2)go(2);else paint();return true;
}
select.onchange=e=>choose(e.target.value);
$('#prev').onclick=()=>go(stop-1);$('#next').onclick=()=>go(stop+1);
$('#source').onclick=()=>source();$('#seeAll').onclick=()=>source('');
dlg.addEventListener('click',e=>{if(e.target===dlg){const b=dlg.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dlg.close()}});
if(embedded){$('#full').hidden=true;$('#full').disabled=true}
else $('#full').onclick=async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{}};
addEventListener('keydown',e=>{
 if(dlg.open){if(e.key==='Escape'){e.preventDefault();dlg.close()}return}
 if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.target.closest?.('textarea,input,select'))return;
 const k=e.key;
 if(['ArrowRight','PageDown','ArrowLeft','PageUp','Home','End'].includes(k)||k===' '&&!e.target.closest?.('button,a')){
   e.preventDefault();if(!e.repeat)go(k==='Home'?0:k==='End'?2:stop+(['ArrowRight','PageDown',' '].includes(k)?1:-1));
 }else if(k==='Escape')peek.hidden=true;
 else if(!embedded&&k.toLowerCase()==='f')$('#full').click();
});
let finger=null;
const surface=$('#art');
surface.onpointerdown=e=>{if(e.isPrimary&&e.button===0)finger=[e.clientX,e.clientY,e.pointerType]};
surface.onpointercancel=()=>finger=null;
surface.onpointerleave=()=>{peek.hidden=true};
surface.onpointermove=e=>{
 if(finger||e.pointerType==='touch'||job||stop!==1||!art.pick)return;
 const id=art.pick(e.clientX,e.clientY),item=items.get(id);
 surface.style.cursor=item?'pointer':'';peek.hidden=!item;if(!item)return;
 peek.textContent=item.label+' · '+item.count+' / 3';
 const rect=surface.getBoundingClientRect();
 peek.style.left=Math.max(4,Math.min(rect.width-peek.offsetWidth-4,e.clientX-rect.left-peek.offsetWidth*.5))+'px';
 peek.style.top=(e.clientY-rect.top>rect.height/2?5:rect.height-peek.offsetHeight-5)+'px';
};
let pending=null;
surface.onpointerup=e=>{
 pending=null;if(!finger)return;
 const x=e.clientX-finger[0],y=e.clientY-finger[1],kind=finger[2];finger=null;
 if(kind==='touch'&&Math.abs(x)>48&&Math.abs(x)>Math.abs(y)*1.5){go(stop+(x<0?1:-1));return}
 if(!job&&stop===1&&Math.hypot(x,y)<9&&art.pick)pending=art.pick(e.clientX,e.clientY);
};
surface.onclick=()=>{
 const id=pending;pending=null;
 if(!id||job||stop!==1)return;
 if(m.near.includes(id))choose(id);else source(id);
};
if(!embedded)addEventListener('hashchange',()=>go(hash(),{immediate:true,hash:false}));
red.addEventListener?.('change',()=>{if(red.matches&&job)stopNow()});
window.RegisterStudy=Object.freeze({go,choose,state,settle:()=>job?new Promise(f=>rest.push(f)):Promise.resolve(state())});
window.WinterScene=Object.freeze({get index(){return stop},get state(){return state()},count:3,go});
window.__deck=Object.freeze({go,state,settle:()=>{stopNow();return state()},stepCount:3});
paint();
})();
