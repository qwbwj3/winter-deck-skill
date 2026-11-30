(() => {
 'use strict';
 const $=s=>document.querySelector(s),data=JSON.parse($('#profiles-data').textContent),G=data.groups,focus=data.focus;
 const app=window.ProfileScene.mount($('#ridge'),data),reduce=matchMedia('(prefers-reduced-motion: reduce)'),dlg=$('#details');
 const names=['全组总览',G[focus.a].name+'剖面',G[focus.b].name+'剖面','同轴对比'],statements=data.views;
 // Optional punctuation provides a natural mobile title break; no per-topic layout code.
 for(const clause of data.title.match(/[^，；]+[，；]?|[，；]/gu)||[data.title]){const part=document.createElement('span');part.textContent=clause;$('#title').append(part)}
 $('#series').textContent=data.topic||'分组观察';$('#context').textContent=data.context;document.title=data.title;
 const describe='横轴：'+data.axes.x+'；纵深：'+data.axes.group+'；高度：'+data.axes.y+'（'+data.axes.unit+'）。各组共用同一尺度，相邻组之间没有插值。';
 $('#ridge').setAttribute('aria-label',describe);$('figcaption').textContent=describe;
 $('#method').textContent=(data.method?data.method+' ':'')+describe;
 for(const {label,url} of data.sources||[]){const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=label;$('#official').append(link,'　');}
 const select=$('#whichgroup');G.forEach((g,i)=>select.add(new Option(g.name+(g.n!==undefined?' · n='+g.n:''),i)));
 function table(i){
  const g=G[i],has=g.n!==undefined;
  $('#columns').replaceChildren(...[data.axes.x,...(has?['原始计数','分母']:[]),data.axes.y+'（'+data.axes.unit+'）'].map(s=>{const th=document.createElement('th');th.scope='col';th.textContent=s;return th}));
  $('#counts').replaceChildren(...g.values.map((v,x)=>{const row=document.createElement('tr');[data.xLabels[x],...(has?[g.counts[x],g.n]:[]),v].forEach(s=>{const td=document.createElement('td');td.textContent=String(s);row.append(td)});return row;}));
 }
 select.onchange=()=>table(+select.value);table(0);
 $('#source').onclick=()=>{select.value=String(stop===1?focus.a:stop>=2?focus.b:0);table(+select.value);dlg.showModal()};
 dlg.addEventListener('click',e=>{if(e.target===dlg&&(e.offsetX<0||e.offsetX>dlg.clientWidth||e.offsetY<0||e.offsetY>dlg.clientHeight))dlg.close()});
 $('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}};
 const h=()=>{let a=/^#([1-4])$/.exec(location.hash);return a?Number(a[1])-1:0}, tabs=$('#views'), buttons=names.map((v,i)=>{const e=document.createElement('button');e.type='button';e.textContent=v;e.onclick=()=>go(i);tabs.append(e);return e;});
 let stop=h(),position=stop,raf=null,motion=null,shown=-1,waiting=[];
 function screen(n){if(shown!==n){shown=n;$('#stopno').textContent='0'+(n+1)+' / 04';$('#viewname').textContent=names[n];$('#comment').textContent=statements[n];}buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===stop)));$('#prev').disabled=stop===0;$('#next').disabled=stop===3;}
 const st=()=>({stop,position,moving:!!motion});function draw(){app.render(position);screen(Math.max(0,Math.min(3,Math.round(position))));}
 function end(){if(raf!==null)cancelAnimationFrame(raf);raf=null;motion=null;position=stop;draw();waiting.splice(0).forEach(f=>f(st()));}
 function tick(now){if(!motion)return;let t=Math.min(1,(now-motion.now)/motion.ms);position=motion.p+(stop-motion.p)*(t*t*(3-2*t));if(t>=1){end();return;}draw();raf=requestAnimationFrame(tick);}
 function go(n,opt={}){if(!Number.isInteger(n)||n<0||n>3)return false;let old=stop;stop=n;if(opt.hash!==false&&location.hash!=='#'+(n+1))try{history.replaceState(null,'','#'+(n+1));}catch{}
  if(opt.immediate||reduce.matches||Math.abs(position-stop)<.0001){end();return true;}if(old===n&&motion)return true;if(raf!==null)cancelAnimationFrame(raf);motion={now:performance.now(),p:position,ms:Math.max(180,Math.min(2900,(Math.abs(stop-position)*1480)))};screen(shown);raf=requestAnimationFrame(tick);return true;}
 const settle=()=>motion?new Promise(r=>waiting.push(r)):Promise.resolve(st());
 $('#prev').onclick=()=>go(stop-1);$('#next').onclick=()=>go(stop+1);
 addEventListener('keydown',e=>{if(dlg.open&&e.key==='Escape'){e.preventDefault();dlg.close();return;}if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||dlg.open||e.target.closest?.('input,select,textarea'))return;const k=e.key;if(['ArrowRight','ArrowLeft','PageDown','PageUp','Home','End'].includes(k)){e.preventDefault();if(e.repeat)return;go(k==='Home'?0:k==='End'?3:stop+(['ArrowRight','PageDown'].includes(k)?1:-1));}else if(k.toLowerCase()==='f')$('#full').click();});
 const c=$('#chart');let x=null;c.addEventListener('pointerdown',e=>{if(e.isPrimary&&e.pointerType==='touch')x=[e.clientX,e.clientY]});c.addEventListener('pointerup',e=>{if(!x)return;const dx=e.clientX-x[0],dy=e.clientY-x[1];x=null;if(Math.abs(dx)>54&&Math.abs(dx)>1.6*Math.abs(dy))go(stop+(dx<0?1:-1));});c.addEventListener('pointercancel',()=>x=null);
 (reduce.addEventListener?reduce.addEventListener.bind(reduce,'change'):reduce.addListener.bind(reduce))(()=>{if(reduce.matches)end()});
 addEventListener('hashchange',()=>go(h(),{immediate:true,hash:false}));
 window.WinterProfiles=Object.freeze({go,state:st,settle});window.__deck=Object.freeze({go,settle:()=>{end();return st()},state:st,stepCount:4});draw();
})();
