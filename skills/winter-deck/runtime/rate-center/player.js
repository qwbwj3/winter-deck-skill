(()=>{'use strict';
// The parent owns fullscreen and location while presenting an embedded scene.
const embedded=window.self!==window.top||/(?:^\?|&)embed=1(?:&|$)/.test(location.search||'');
const $=s=>document.querySelector(s),d=JSON.parse($('#brief').textContent),m=measureParts(d),art=CentroidArt.mount($('#art'),d,m),dlg=$('#ledger'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const [a,b]=d.groups,[ra,rb]=m.rates,wa=m.weights[0],big=wa>=.5?0:1,larger=d.groups[big],delta=m.delta;
const pct=(x,n)=>m.percent(Math.max(0,Math.min(1,x)),n),weight=x=>pct(x,2);
const rate=x=>m.sameRatio?ra:x*ra+(1-x)*rb;
const groupAmounts=a.label+' '+m.count(a.total)+' '+d.unit+'，'+b.label+' '+m.count(b.total)+' '+d.unit+'。';
const isSimple=m.converted&&/^[0-9]/.test(pct(m.rate));
// Never compose a printed equation from rounded parts. The unrounded
// quantities remain available in the original-record dialog.
const formula=isSimple?m.count(m.part)+' ÷ '+m.count(m.total)+' = ':'按未取整的原数计算为 ';
const holding=m.sameRatio?'两组的'+d.rateLabel+'相同。':m.sameWeight?'两组的'+d.whole+'相同。':'';
const combined='合计'+d.rateLabel;
const note=delta===0?holding:pct(m.naive)===pct(m.rate)?'两种算法的结果在显示精度内相同。':'直接平均是 '+pct(m.naive)+'%。';
const answers=[
 {phase:'先假设两组一样多',label:'直接平均',v:pct(m.naive),unit:'%',explain:a.label+' '+pct(ra)+'%，'+b.label+' '+pct(rb)+'%。'},
 {phase:'按实际'+d.whole+'合并',label:m.sameWeight?'两组各占':larger.label+'占全部'+d.whole,v:weight(m.weights[big]),unit:'%',explain:groupAmounts+'共 '+m.count(m.total)+' '+d.unit+'。'},
 {phase:'核对合计',label:delta===0?'与直接平均的差值':delta>0?'比直接平均高':'比直接平均低',v:pct(Math.abs(delta)),unit:'个百分点',explain:formula+pct(m.rate)+'%。'+note}
];
const text=(id,word)=>$(id).textContent=word;
text('#headline',d.title);text('#context',d.context);document.title=d.title;
text('#weightLabel','试调'+a.label+'占比');text('#what',combined);text('#pooled',pct(m.rate));
$('#weight').setAttribute('aria-label','假设'+a.label+'占总'+d.whole+'的百分比');
text('#method',d.method);text('#cap',d.whole+'、'+d.part+'、'+d.rest+'均以「'+d.unit+'」计。'+(m.converted?'':'下表保留换算后的小数，主画面的 ≈ 表示已取整。'));
if(d.sourceUrl){$('#ref').href=d.sourceUrl;text('#ref',d.sourceName+' ↗')}else $('#ref').replaceWith(document.createTextNode(d.sourceName));
const cols=['组别',d.whole,d.part,d.rest,'占全部'+d.whole,d.rateLabel];
function row(parent,arr,type){
 const tr=document.createElement('tr');
 arr.forEach((t,i)=>{const c=document.createElement(type);c.textContent=t;c.dataset.key=cols[i];tr.append(c)});
 parent.append(tr);
}
const amount=x=>m.converted?m.count(x):m.precise(x);
const difference=g=>g.total===g.part?0:Number((g.total-g.part).toPrecision(15));
row($('thead'),cols,'th');
d.groups.forEach((g,i)=>row($('tbody'),[g.label,amount(g.total),amount(g.part),amount(difference(g)),weight(m.weights[i])+'%',pct(m.rates[i])+'%'],'td'));
row($('tfoot'),['合计',amount(m.total),amount(m.part),amount(difference(m)),'100%',pct(m.rate)+'%'],'th');
text('#formula',combined+' = 两组的'+d.part+'之和 ÷ 两组的'+d.whole+'之和。试调只改变假设，原表不变。');
const story=$('.story'),root=$('#deck'),slider=$('#weight'),probe=$('#probe'),restore=$('#restore');
root.dataset.long=String([...d.title].length>23||Math.max(a.label.length,b.label.length)>7);
root.dataset.digits=m.digits>2?'fine':'standard';
const hash=()=>/^#[123]$/.test(location.hash)?Number(location.hash[1])-1:0;
let stop=embedded?0:hash(),pos=stop,manual=null,override=null,mov=null,raf=0,waiting=[],last='';
const weightAt=i=>i===0?.5:wa,smooth=u=>u*u*(3-2*u);
const tabs=['直接平均','按数量合并','核对合计'].map((label,i)=>{
 const el=document.createElement('button');el.textContent=label;el.type='button';el.onclick=()=>go(i);$('#tabs').append(el);return el;
});
function state(){return {stop,position:pos,moving:!!mov,manualWeightA:manual,actualRate:m.rate,weight:Number($('#art').dataset.weightA),shownRate:Number($('#art').dataset.centerRate)}}
function paint(){
 const force=mov?.force,sim=manual!==null&&!mov;
 art.render(pos,mov?force?override:null:manual,!!mov&&force);
 const current=mov?(Number($('#art').dataset.weightA)||0):manual??weightAt(stop);
 const computed=Number($('#art').dataset.centerRate);
 const onScreen=Number.isFinite(computed)?computed:rate(current);
 const key=mov?'move'+stop+':'+force+'-'+pct(onScreen):sim?'sim'+manual:'s'+stop;
 // No change in weights from the aggregate to its check. Keep the
 // actual result registered during this tilt instead of blinking to trial.
 const verifying=mov&&!force&&mov.from>=1&&stop>=1;
 const real=!sim&&stop!==0&&(!mov||verifying);
 if(key!==last){
   last=key;
   let s=answers[stop];
   if(mov&&!verifying)s={phase:mov.restoring&&stop!==0?'恢复原数':stop===0?'两组各算一半':stop===1?'按实际'+d.whole+'合并':'核对合计',label:'按图中占比计算',v:pct(onScreen),unit:'%',explain:'两组自己的'+d.rateLabel+'不变。'};
   else if(sim)s={phase:'仅试算 · 未改原数',label:'假设的'+d.rateLabel,v:pct(rate(manual)),unit:'%',
     explain:a.label+'占 '+weight(manual)+'%，'+b.label+'占 '+weight(1-manual)+'%。'+(m.sameRatio?'两组比率相同，合计不变。':'实际合计仍为 '+pct(m.rate)+'%。')};
   story.dataset.manual=String(sim);
   root.dataset.real=String(real);root.dataset.mode=mov&&!verifying?'moving':sim?'trial':String(stop);
   text('#folio','0'+(stop+1)+' / 03');text('#phase',s.phase);
   $('#aggregate').hidden=!real;
   text('#label',s.label);text('#value',s.v);text('#unit',s.unit);text('#explain',s.explain);
   text('#key',d.rateLabel+' →');
   text('#axisDesc',m.tiny?'差异很小，请核对原数':m.sameRatio?'两组比率相同':'圆面越大，'+(real?d.whole+'越多':'所占份额越大'));
 }
 probe.hidden=stop===0;slider.disabled=!!mov;restore.disabled=!sim;
 slider.value=(current*100).toFixed(1);slider.setAttribute('aria-valuetext',weight(current)+'%，'+(mov?'正在调整':sim?'试算':stop===0?'各算一半':'原始占比'));
 text('#currentWeight',weight(current)+'%');
 tabs.forEach((b,j)=>b.setAttribute('aria-current',String(j===stop)));
 $('#prev').disabled=stop===0;$('#next').disabled=stop===2;
}
function end(){
 if(raf)cancelAnimationFrame(raf);
 raf=0;mov=null;override=null;manual=null;pos=stop;paint();
 waiting.splice(0).forEach(f=>f(state()));
}
function tick(now){
 if(!mov)return;
 const u=Math.min(1,Math.max(0,(now-mov.t)/mov.ms));
 if(u===1){end();return}
 const e=smooth(u);pos=mov.from+(stop-mov.from)*e;
 override=mov.startW+(weightAt(stop)-mov.startW)*e;
 paint();raf=requestAnimationFrame(tick);
}
function go(n,opt={}){
 if(!Number.isInteger(n)||n<0||n>2)return false;
 const old=stop,startW=mov?Number($('#art').dataset.weightA):(manual??weightAt(old)),force=manual!==null||!!mov;
 stop=n;
 if(old!==n&&tabs.includes(document.activeElement))tabs[n].focus({preventScroll:true});
 if(!embedded&&opt.hash!==false)try{history.replaceState(null,'','#'+(n+1))}catch{}
 if(reduced.matches||opt.immediate||Math.abs(pos-n)<1e-8){end();return true}
 if(mov&&old===n)return true;
 if(raf)cancelAnimationFrame(raf);
 mov={force,restoring:manual!==null||!!mov?.restoring,from:pos,startW,t:performance.now(),ms:Math.max(180,Math.min(2550,Math.abs(n-pos)**.69*(Math.min(n,pos)>=1?1280:1760)))};
 manual=null;override=startW;paint();raf=requestAnimationFrame(tick);return true;
}
function setWeight(v){
 if(mov||stop===0||!Number.isFinite(v)||v<0||v>1)return false;manual=v;paint();return true;
}
slider.oninput=e=>setWeight(Number(e.target.value)/100);
restore.onclick=()=>{
 if(manual===null)return;
 if(reduced.matches||Math.abs(manual-wa)<.00001){manual=null;paint();return}
 override=manual;mov={force:true,restoring:true,from:pos,startW:manual,t:performance.now(),ms:600};manual=null;paint();raf=requestAnimationFrame(tick);
};
$('#next').onclick=()=>go(stop+1);$('#prev').onclick=()=>go(stop-1);$('#source').onclick=()=>{dlg.showModal();dlg.scrollTop=0};
dlg.addEventListener('click',e=>{if(e.target!==dlg)return;const b=dlg.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dlg.close()});
if(embedded){$('#full').hidden=true;$('#full').disabled=true}
else $('#full').onclick=async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{}};
addEventListener('keydown',e=>{
 if(dlg.open){if(e.key==='Escape'){e.preventDefault();dlg.close()}return}
 if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,textarea,select'))return;
 const k=e.key;
 if(['Home','End','ArrowLeft','ArrowRight','PageUp','PageDown'].includes(k)||k===' '&&!e.target.closest?.('button,a')){
   e.preventDefault();if(!e.repeat)go(k==='Home'?0:k==='End'?2:stop+(['ArrowRight','PageDown',' '].includes(k)?1:-1))
 }else if(!embedded&&k.toLowerCase()==='f')$('#full').click();
});
let finger=null;
$('#art').onpointerdown=e=>{if(e.isPrimary&&e.pointerType==='touch')finger=[e.clientX,e.clientY]};
$('#art').onpointercancel=()=>finger=null;
$('#art').onpointerup=e=>{
 if(!finger)return;const x=e.clientX-finger[0],y=e.clientY-finger[1];finger=null;
 if(Math.abs(x)>45&&Math.abs(x)>1.6*Math.abs(y))go(stop+(x<0?1:-1));
};
if(!embedded)addEventListener('hashchange',()=>go(hash(),{immediate:true,hash:false}));
reduced.addEventListener?.('change',()=>{if(reduced.matches&&mov)end()});
window.CenterStudy=Object.freeze({go,state,setWeight,settle:()=>mov?new Promise(f=>waiting.push(f)):Promise.resolve(state())});
window.WinterScene=Object.freeze({get index(){return stop},get state(){return state()},count:3,go});
window.__deck=Object.freeze({go,state,settle:()=>{if(mov)end();return state()},stepCount:3});paint();
})();
