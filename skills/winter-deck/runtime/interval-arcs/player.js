(()=>{'use strict';
const embedded=window.self!==window.top||/(?:^\?|&)embed=1(?:&|$)/.test(location.search||'');
const $=s=>document.querySelector(s),d=JSON.parse($('#arcb').textContent),m=measureIntervals(d),art=ArcShape.mount($('#arc'),d,m),dlg=$('#ledger'),red=matchMedia('(prefers-reduced-motion: reduce)');
const pad=n=>String(n).padStart(2,'0'),origin=d.origin.split(':').reduce((a,x)=>a*60+Number(x),0);
function clock(t){
 const z=origin+Math.floor(t),day=Math.floor(z/86400);
 return (day?'+'+day+'日 ':'')+pad(Math.floor(z/3600)%24)+':'+pad(Math.floor(z/60)%60)+':'+pad(z%60);
}
const dur=t=>(t>=3600?Math.floor(t/3600)+'小时':'')+(t%3600>=60?Math.floor(t%3600/60)+'分':'')+(t%60?t%60+'秒':'');
const duration=t=>t<60?[t,'秒']:t>=3600?[Math.floor(t/3600),'小时'+dur(t%3600)]:[Math.floor(t/60),'分'+dur(t%60)];
const range=(a,b)=>clock(a)+' — '+clock(b),unit=d.unit+d.noun,metric=m.grouped?d.entity.unit+d.entity.noun:unit;
const active=t=>d.rows.filter(r=>r.start<=t&&r.end>t);
function counted(rows){return m.grouped?[...new Map(rows.map(r=>[r.entityId.normalize('NFC'),r.entityLabel])).values()]:rows.map(r=>r.label)}
const labels=rows=>counted(rows).join('、');
const subject=d.entity?.noun||d.noun,live=d.noun==='直播';
const asksStore=!m.grouped&&(/门店|几家店/.test(d.title))&&live;
const windows=m.peakWindows,firstPeak=windows[0];
const overview=live?(m.grouped?metric+'同时在播':d.unit+'直播同时进行'):metric;
const desc=d.peakTitle||(live?(m.grouped?'同时在播的'+subject:'同时在播'):m.grouped?'同时涉及的'+subject:'同时进行的'+subject);
const briefNames=rows=>{
 const names=counted(rows);
 if(names.join('、').length<=38)return names.join('、');
 const subset=[];for(const value of names){if(subset.length===2||[...subset,value].join('、').length>18)break;subset.push(value)}
 return (subset.length?subset.join('、')+'等。':'')+'完整名单见明细。';
};
function line(el,words){
 if(el.textContent===words)return;
 if(!words||words.includes('\n')||!globalThis.Intl?.Segmenter||!el.ownerDocument){el.textContent=words;return}
 el.replaceChildren();
 const pieces=el===$('#names')&&words.includes('、')?words.split(/(?<=[、。])/u):
  words.split(/(几家门店|几家店|几场|几家|多少家|多少场|门店|同时|直播|上架|退货|营业|签收|高峰|排队|质检|批次|工序|设备|\n)/u).flatMap((v,i)=>i%2?[v]:Array.from(new Intl.Segmenter('zh',{granularity:'word'}).segment(v),w=>w.segment));
 const groups=[];
 for(const part of pieces){if(groups.length&&/^[，。、？！：；”）]/u.test(part))groups[groups.length-1]+=part;else groups.push(part)}
 for(const segment of groups){
  const tag=document.createElement('span');tag.textContent=segment;
  if([...segment].length<=10)tag.style.display='inline-block';
  el.append(tag)
 }
}
const three=['全程',m.peak===1?'逐段看':'最高峰','最后一段'];
const bars=m.segments.map(s=>{
 const b=document.createElement('i');b.dataset.peak=String(s.count===m.peak);b.style.left=100*s.start/m.span+'%';b.style.width=100*(s.end-s.start)/m.span+'%';b.style.height=100*s.count/m.peak+'%';$('#columns').append(b);return b;
});
$('#first').textContent=clock(0);$('#last').textContent=clock(m.span);
document.title=d.title;$('#context').textContent=d.context;$('#method').textContent=d.method;
$('#window').textContent=(m.grouped?'同一时刻按'+d.entity.noun+'编号去重，蓝带仍按'+d.unit+'显示。':'按'+d.unit+'计数，不按名称合并。')+
 '开始计入，结束不计。总数不变但成员换了，分开列明。各'+d.unit+d.noun+'时长合计 '+dur(m.sum)+'，从开始到结束共 '+dur(m.span)+'。';
if(d.sourceUrl){$('#ref').href=d.sourceUrl;$('#ref').textContent=d.sourceName+' ↗'}else $('#ref').replaceWith(document.createTextNode(d.sourceName));
function ledgerAt(t){
 const list=active(t);$('#caption').textContent=d.zone+' · '+clock(t)+'，共 '+counted(list).length+' '+metric+(m.grouped?'，涉及 '+list.length+' '+unit:'');
 const body=$('#rows');body.replaceChildren();
 for(const r of d.rows){
  const tr=document.createElement('tr'),hit=list.includes(r);tr.dataset.active=String(hit);
  [r.id,m.grouped&&r.entityLabel!==r.label?r.entityLabel+' · '+r.label:r.label,clock(r.start),clock(r.end)].forEach(v=>{const td=document.createElement('td');td.textContent=v;tr.append(td)});
  const cell=document.createElement('td'),track=document.createElement('span'),bar=document.createElement('i'),needle=document.createElement('i');
  track.className='track';bar.className='segment';needle.className='needle';bar.style.left=100*r.start/m.span+'%';bar.style.width=100*(r.end-r.start)/m.span+'%';needle.style.left=100*t/m.span+'%';track.append(bar,needle);cell.append(track);tr.append(cell);
  const state=document.createElement('td');state.textContent=hit?'进行中':t<r.start?'未开始':'已结束';tr.append(state);body.append(tr)
 }
}
const hash=()=>/^#[123]$/.test(location.hash)?+location.hash[1]-1:0;
let stop=embedded?0:hash(),pos=stop,mov=null,raf=0,waiting=[],probe=null,choice=0,at=null,shown='';
$('#probe-time').max=m.span;
const tabs=three.map((v,i)=>{const b=document.createElement('button');b.textContent=v;b.onclick=()=>go(i);$('#stations').append(b);return b});
function state(){return{stop,position:pos,moving:!!mov,at,choice}}
// A few seconds of simultaneous work may be much narrower than a pixel
// on the full clock. Do not widen a ribbon, alter its endpoints or remove
// the full history. Give the short group its own local, linear scale.
const detail=document.getElementById('time-detail');
const detailSets=m.peaks.concat(m.segments.at(-1)).map(seg=>{
 const duration=seg.end-seg.start;
 if(m.peak<2||m.span<180||duration/m.span>.016||seg.ids.length>5)return null;
 const rows=d.rows.filter(r=>seg.ids.includes(r.id));
 let from=Math.min(...rows.map(r=>r.start)),to=Math.max(...rows.map(r=>r.end));
 if((to-from)/m.span>.045)return null;
 if(to-from<5){from=Math.max(0,to-5);to=Math.min(m.span,from+5)}
 return {seg,rows,from,to};
});
const slot=document.getElementById('time-slot');
let priorGroup;
function magnify(at,first,tail,choice){
 const group=detailSets[tail?detailSets.length-1:first?0:choice];
 const current=group&&(first||probe===null&&at>=group.seg.start&&at<group.seg.end)?group:null;
 // Let the camera borrow the space gradually. A hard removal at the end
 // of a turn used to make the entire figure jump a second time.
 if(mov){
   if(!mov.lens){
     const start=slot.hidden?0:slot.getBoundingClientRect().height;
     const to=stop===2?detailSets.at(-1):detailSets[0];
     slot.style.visibility='hidden';slot.style.height='';
     if(to){fillDetail(to);slot.hidden=false}
     mov.lens={start,end:to?slot.getBoundingClientRect().height:0}
   }
   const {start,end}=mov.lens;
   if(start||end){
     const t=Math.max(0,Math.min(1,(pos-mov.a)/(stop-mov.a)));
     slot.style.height=(start+(end-start)*t)+'px'
   }
   return
 }
 slot.style.visibility='';slot.style.height='';slot.hidden=!current;
 fillDetail(current)
}
function fillDetail(current){
 if(current===priorGroup)return;
 priorGroup=current;detail.hidden=!current;
 if(!current){detail.replaceChildren();return}
 const {from,to,rows,seg}=current,size=to-from;
 const node=(type,host,content)=>{
   const tag=document.createElement(type);
   if(content!==undefined)tag.textContent=content;host.append(tag);return tag
 };
 detail.replaceChildren();
 const head=node('header',detail);
 node('b',head,rows.length===1?'末段放大':'局部 · 同时进行');
 node('time',head,range(from,to));
 const piece=(e,a,b)=>{
   e.style.left=100*(a-from)/size+'%';
   e.style.width=100*(b-a)/size+'%'
 };
 // Match the order of the visible layers, from the highest down.
 for(const r of rows.slice().reverse()){
   const line=node('div',detail),caption=node('span',line,r.label),track=node('i',line);
   const text=r.label+'：'+range(r.start,r.end);
   line.setAttribute('aria-label',text);caption.title=text;
   piece(node('em',track),r.start,r.end);
   piece(node('b',track),seg.start,seg.end);
 }
 detail.dataset.start=String(seg.start);detail.dataset.end=String(seg.end)
}

function draw(){
 const first=pos===0,tail=pos===2,peak=pos===1&&probe===null,seg=m.peaks[choice];
 const override=pos===1?(probe??seg.start):null;
 // Geometry is the time source, including when the user reverses mid-flight.
 const cursor=art.render(pos,override);
 at=first?null:Math.floor(cursor??override??m.tailStart);
 const rows=first?[]:active(at),names=counted(rows),count=names.length;
 magnify(at,first,tail,choice);
 const mode=first?'all':tail?'tail':peak?'peak':'now',key=[mode,at,choice].join('/');
 if(key!==shown){
  shown=key;const i=first?0:tail?2:1;
  let slug,h,n,u,txt='',who='',t;
  if(first){
   slug=m.peak===1?'全程最多':windows.length>1?'并列最高 · 第一段':'同时最多';
   h=d.title;n=m.peak;u=m.peak===1?metric:overview;
   t=m.peak===1?range(0,m.span):range(firstPeak.start,firstPeak.end);
   txt='共 '+d.rows.length+' '+unit+'，首尾相隔 '+dur(m.span)+'。';
   who=d.rows.find(r=>r.start===0).label+(live?' 最先开播。':' 最先开始。');
   if(active(0).length>1)who=active(0).length>6?'同时开始的有 '+active(0).length+' '+unit+'。':labels(active(0))+' 同时开始。';
   if(m.grouped)who='按'+subject+'编号去重，共涉及 '+counted(d.rows).length+' '+metric+'。';
   if(m.peak===1)who=m.grouped?'同一时刻最多涉及 1 '+metric+'。':'这些'+d.noun+'时间不重叠。';
   if(windows.length>1&&m.peak>1)who='共有 '+windows.length+' 段达到最高值。';
   if(asksStore)who='按场次统计，不能确定有几家门店。';
  }else if(tail){
   slug='最后一段';h=rows.length===1?(live?rows[0].label+' 最后下播':'最后只剩「'+rows[0].label+'」'):'一同结束的'+d.noun;
   [n,u]=duration(m.span-m.tailStart);t=range(m.tailStart,m.span);
   txt=rows.length===1?(live?'其他场次都已结束，只剩这场直播。':'其余 '+(d.rows.length-1)+' '+unit+'都已结束。'):'这 '+rows.length+' '+unit+' 一同结束。';
   who=rows.length===1?'':briefNames(rows);
  }else{
   n=count;u=metric;
   const together=desc;
   if(peak){
    const group=m.peaks.length>1?'第 '+(choice+1)+' / '+m.peaks.length+' 段':'';
    slug=m.peak===1?'逐段核对 '+group:m.peaks.length>windows.length?'高峰名单 '+(choice+1)+' / '+m.peaks.length:'同时最多 '+group;
    h=m.peak===1?(m.grouped?'最多只有 1 '+metric:d.noun+'时间没有重叠'):together;
    t=range(seg.start,seg.end);
    txt=(m.grouped?'涉及 '+rows.length+' '+unit+'，':'')+(m.peaks.length>windows.length?'这组持续 ':'持续 ')+dur(seg.end-seg.start)+'。';
    who=briefNames(rows);
   }else{
    slug=mov?'进行中':'所选时刻';h=count?together:'此时没有'+d.noun;t=clock(at);
    who=briefNames(rows);txt=mov?'':!count?'进行中的记录：无。':rows.length>6||live?'':'记录：'+rows.map(r=>r.id).join('、')+'。';
    if(m.grouped)txt='共 '+rows.length+' '+unit+'。';
   }
  }
  const page=$('#paper');page.dataset.station=i;page.dataset.mode=mode;page.dataset.long=String([...h].length>17);
  $('#folio').textContent='0'+(i+1);$('#slug').textContent=slug;line($('#headline'),h);
  $('#num').textContent=n;$('#measure').textContent=u;$('#explain').textContent=txt;line($('#names'),who);
  $('#clock').textContent=t;$('#clock').dataset.days=String(t.includes('日'));
  $('#how').textContent=detail&&!detail.hidden?'全程 · '+dur(m.span):first?(m.peak>1?'橙点标出首峰起点':live?'同时在播':desc)+(m.grouped?' · 按'+subject+'计':' · 按'+d.unit+'计'):m.grouped?'亮起 '+rows.length+' '+unit:'橙色标出当时的'+d.noun;
  $('#track-read').textContent=first?d.zone:count+' '+metric;
  $('#needle').hidden=first&&m.peak===1;$('#needle').style.left=100*(at??m.peakStart)/m.span+'%';
  $('#arc').setAttribute('aria-label',first?'从'+clock(0)+'到'+clock(m.span)+'，每条蓝带是一条记录。最多同时 '+m.peak+' '+metric+'。':clock(at)+'，'+count+' '+metric+'。'+who);
  bars.forEach((b,j)=>{const s=m.segments[j];b.dataset.on=String(first?m.peak>1&&s.count===m.peak:at>=s.start&&at<s.end)});
 }
 $('#probe').hidden=!(pos===1&&stop===1&&!mov);$('#probe-time').value=probe??seg.start;$('#probe-time').setAttribute('aria-valuetext',clock(probe??seg.start));
 $('#reset').disabled=probe===null&&choice===0;$('#again').hidden=m.peaks.length<2;$('#again').textContent=m.peak===1?'下一段':m.peaks.length>windows.length?'下一组':'下一段高峰';$('#reset').textContent=m.peak===1?'回到开头':'回到首峰';
 tabs.forEach((b,i)=>b.setAttribute('aria-current',String(i===stop)));$('#prev').disabled=!stop;$('#next').disabled=stop===2;
}
function end(){if(mov){probe=null;choice=0}if(raf)cancelAnimationFrame(raf);raf=0;mov=null;pos=stop;draw();waiting.splice(0).forEach(fn=>fn(state()))}
function tick(t){
 if(!mov)return;
 if(mov.back!==null){const u=Math.max(0,Math.min(1,(t-mov.t)/360));probe=mov.back+(m.peakStart-mov.back)*u*u*(3-2*u);if(u<1){draw();raf=requestAnimationFrame(tick);return}probe=null;choice=0;mov.back=null;mov.t=t}
 const u=Math.max(0,Math.min(1,(t-mov.t)/mov.ms));if(u>=1){end();return}pos=mov.a+(stop-mov.a)*u*u*(3-2*u);draw();raf=requestAnimationFrame(tick)
}
function go(n,opt={}){
 if(!Number.isInteger(n)||n<0||n>2)return false;
 const was=stop;stop=n;if(!embedded&&opt.hash!==false)try{history.replaceState(null,'','#'+(n+1))}catch{}
 if(red.matches||opt.immediate||Math.abs(n-pos)<1e-7){probe=null;choice=0;end();return true}
 if(was===n&&mov)return true;if(raf)cancelAnimationFrame(raf);
 mov={back:pos===1?(probe??(choice?m.peaks[choice].start:null)):null,t:performance.now(),a:pos,ms:Math.max(180,(n===2?1680:1420)*Math.abs(n-pos))};draw();raf=requestAnimationFrame(tick);return true
}
$('#probe-time').oninput=e=>{if(pos===1&&!mov){probe=Math.min(m.span,Math.max(0,Math.round(+e.target.value)));draw()}};
$('#reset').onclick=()=>{probe=null;choice=0;draw()};$('#again').onclick=()=>{probe=null;choice=(choice+1)%m.peaks.length;draw()};
$('#source').onclick=()=>{if(mov)end();ledgerAt(at??m.peakStart);dlg.showModal();dlg.scrollTop=0;$('.tabwrap').scrollTop=0};
if(embedded){$('#full').hidden=true;$('#full').disabled=true}else $('#full').onclick=async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{}};
$('#prev').onclick=()=>go(stop-1);$('#next').onclick=()=>go(stop+1);
addEventListener('keydown',e=>{if(dlg.open){if(e.key==='Escape'){e.preventDefault();dlg.close()}return}if(e.metaKey||e.ctrlKey||e.altKey||e.defaultPrevented||e.target.closest?.('input,textarea,select'))return;const k=e.key;if(['ArrowLeft','ArrowRight','PageUp','PageDown','Home','End'].includes(k)){e.preventDefault();if(!e.repeat)go(k==='Home'?0:k==='End'?2:stop+(['PageDown','ArrowRight'].includes(k)?1:-1))}else if(!embedded&&k.toLowerCase()==='f')$('#full').click()});
let start=null;$('#plot').onpointerdown=e=>{if(e.pointerType==='touch'&&e.isPrimary)start=[e.clientX,e.clientY]};$('#plot').onpointercancel=()=>start=null;$('#plot').onpointerup=e=>{if(!start)return;const x=e.clientX-start[0],y=e.clientY-start[1];start=null;if(Math.abs(x)>44&&Math.abs(x)>1.6*Math.abs(y))go(stop+(x<0?1:-1))};if(!embedded)addEventListener('hashchange',()=>go(hash(),{immediate:true,hash:false}));red.addEventListener?.('change',()=>{if(red.matches)end()});window.ArcStudy=Object.freeze({go,state,settle:()=>mov?new Promise(r=>waiting.push(r)):Promise.resolve(state())});window.WinterScene=Object.freeze({get index(){return stop;},count:3,go});
window.__deck=Object.freeze({go,state,settle:()=>{end();return state()},stepCount:3});draw();
})();
