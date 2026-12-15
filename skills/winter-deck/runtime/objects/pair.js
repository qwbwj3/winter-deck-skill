/* Two authored questions, two original players, one optional transport.
   Each side can depart from the other. No re-encoding or screenshot proxy. */
(()=>{
 'use strict';
 const $=s=>document.querySelector(s),many=s=>Array.from(document.querySelectorAll(s)),frames=many('iframe'),picks=many('.local select');
 const arms=JSON.parse($('#pair-data').textContent),names=['总览','抽出','全图','查局部','回全图','归位'];
 const win=i=>frames[i].contentWindow,api=i=>win(i).WinterObjects,states=()=>frames.map((_,i)=>api(i).state());
 const each=(sel,i)=>$('['+sel+'="'+i+'"]'),credit=$('#provenance');
 const common=arms[0].context===arms[1].context,topic=common?arms[0].context:'两份原件并排核对';
 $('#heading').textContent=topic;document.title=topic+' · '+arms.map(x=>x.title).join(' / ');
 let playing=false,run=0,ready=false,selected=-1,lastUI='',lastHash='',silent=false;
 const live=()=>ready&&frames.every((_,i)=>!!api(i));
 const labels=i=>[win(i).document.getElementById('cap-label').textContent,win(i).document.getElementById('cap-text').textContent];
 const defaults=arms.map(a=>Math.max(0,a.cards.findIndex(c=>c.id===a.defaultCard)));
 function address(s){
   if(s.every((x,i)=>x.card===defaults[i]&&x.stage===s[0].stage))return '#'+(s[0].stage+1);
   return '#'+s.map((x,i)=>(i?'B':'A')+(x.card+1)+'.'+(x.stage+1)).join('-');
 }
 function update(){
   if(!live()||silent)return;
   const s=states(),same=s[0].stage===s[1].stage,moving=s.some(x=>x.animating),copy=frames.map((_,i)=>labels(i));
   const key=JSON.stringify([s.map(({card,stage,animating})=>[card,stage,animating]),copy,playing,selected]);
   if(lastUI===key)return;lastUI=key;
   const heading=i=>(i?'B':'A')+' · '+names[s[i].stage];
   $('#status').textContent=(moving?'正在切换　':'')+(same?(s[0].stage+1)+' / 6　'+names[s[0].stage]:heading(0)+'　'+heading(1));
   $('#align').hidden=same;$('#align').disabled=moving;
   $('#prev').disabled=s.every(x=>x.stage===0);$('#next').disabled=s.every(x=>x.stage===5);
   $('#play').disabled=false;$('#play').textContent=playing?'停止连播':'连播';
   $('#play').setAttribute('aria-pressed',String(playing));
   [...$('#stops').children].forEach((b,k)=>b.setAttribute('aria-current',String(same&&s[0].stage===k)));
   s.forEach((x,i)=>{
     const pane=frames[i].closest('section'),[label,note]=copy[i],slot=arms[i].cards[x.card];
     pane.dataset.stage=x.stage;pane.dataset.long=String([...note].length>48);
     const pre=i?'#r':'#l';
     $(pre+'l').textContent=label;$(pre+'n').textContent=note;
     $(pre+'c').textContent=common?slot.title:arms[i].context;
     picks[i].value=String(x.card);picks[i].disabled=x.animating||![0,5].includes(x.stage);
     picks[i].title=picks[i].disabled?'回到总览或归位后换卡':slot.title;
     each('data-card-next',i).disabled=x.stage===5;
     const src=each('data-src',i);src.hidden=!slot.source;src.title=slot.source?.label||'';
     const solo=each('data-solo',i);
     solo.href=solo.dataset.file+'#'+(x.card+1)+'.'+(x.stage+1);
   });
   const h=address(s);
   if(location.hash!==h&&lastHash!==h){
     try{history.replaceState(null,'',h)}catch{}
   }
   lastHash=h;
 }
 function stop(){playing=false;run++;update()}
 function both(k,instant=false){
   silent=true;
   try{frames.forEach((_,i)=>api(i).go(k,{immediate:instant||selected>=0&&selected!==i||Math.abs(api(i).state().stage-k)>1}))}
   finally{silent=false}
   update()
 }
 function go(k,instant=false){
   if(!live()||!Number.isInteger(k)||k<0||k>5||credit.open)return false;
   stop();both(k,instant);return true;
 }
 function advance(delta,which=-1){
   if(!live()||credit.open)return;
   stop();const s=states();
   s.forEach((x,i)=>{if(which<0||which===i){const to=x.stage+delta;if(to>=0&&to<=5)api(i).go(to,{immediate:selected>=0&&selected!==i})}});
   update()
 }
 function applyLink(){
   if(!ready)return;playing=false;run++;lastHash=location.hash;lastUI='';
   const h=location.hash,short=/^#([1-6])$/.exec(h),split=/^#A([1-6])\.([1-6])-B([1-6])\.([1-6])$/.exec(h);
   if(split&&frames.every((_,i)=>arms[i].cards[+split[2*i+1]-1])){
     silent=true;
     try{frames.forEach((_,i)=>{api(i).select(+split[2*i+1]-1,{reset:true});api(i).go(+split[2*i+2]-1,{immediate:true})})}
     finally{silent=false}update()
   }else if(short)both(+short[1]-1,true);
   else update();
 }
 const settle=async()=>{if(!live())return [];const s=await Promise.all(frames.map((_,i)=>api(i).settle()));update();return s};
 async function sequence(){
   if(!live()||credit.open)return;if(playing){stop();return}
   const s=states();let k=s[0].stage===s[1].stage&&s[0].stage<5?s[0].stage:0;
   if(s.some(x=>x.stage!==k))both(k,true);
   const token=++run;playing=true;update();
   try{
     for(;k<=5;k++){
       if(run!==token)return;both(k);await settle();if(run!==token)return;
       if(k<5){
         const chars=frames.map((_,i)=>[...labels(i)[1]].length);
         const ms=Math.max(k===3?3100:1500,Math.min(8400,650+Math.max(...chars)*96));
         await new Promise(f=>setTimeout(f,ms))
       }
     }
   }finally{if(token===run){playing=false;update()}}
 }
 function inspect(i){
   if(!live())return;stop();
   const card=arms[i].cards[states()[i].card],source=card.source;
   if(!source)return;
   $('#source-title').textContent=(i?'B':'A')+' · '+card.title;
   $('#record-label').textContent=source.label;$('#record-data').textContent=source.record||source.url;
   $('#licence').textContent=source.license||'';$('#licence').hidden=!source.license;
   for(const [which,url]of [['#external-record',source.url],['#external-licence',source.licenseUrl]]){
     const a=$(which);a.hidden=!/^https?:\/\//i.test(url||'');if(a.hidden)a.removeAttribute('href');else a.href=url;
   }
   credit.showModal();credit.scrollTop=0;
 }
 function keyboard(e){
   if(!live()||credit.open||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented||e.target?.closest?.('input,select,textarea,[contenteditable=true]'))return;
   const k=e.key;
   if(k==='Escape'){stop();if(selected!==-1)zoom(-1);return}
   if(['ArrowRight','ArrowLeft','Home','End','PageUp','PageDown'].includes(k)||k===' '&&!e.target?.closest?.('button,a,[role=button]')){
     e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
     if(k==='Home'||k==='End')go(k==='Home'?0:5,true);
     else advance(k==='ArrowLeft'||k==='PageUp'?-1:1);
   }
 }
 function zoom(i){
   if(!ready)return;stop();
   selected=selected===i?-1:i;
   if(selected>=0)win(1-selected).__deck?.settle();
   const wrap=$('#panes');if(selected<0)delete wrap.dataset.only;else wrap.dataset.only=String(selected);
   many('[data-zoom]').forEach((a,j)=>{a.textContent=j===selected?'返回并排':'放大';a.setAttribute('aria-pressed',String(j===selected))});
   update()
 }
 $('#prev').onclick=()=>advance(-1);$('#next').onclick=()=>advance(1);
 $('#play').onclick=sequence;$('#align').onclick=()=>go(states()[0].stage,true);
 $('#close').onclick=()=>credit.close();
 credit.addEventListener('click',e=>{if(e.target!==credit)return;const r=credit.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)credit.close()});
 $('#full').onclick=async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{$('#help').textContent='当前窗口不能全屏。点任一侧的「放大」可以单独核对。'}};
 names.forEach((name,k)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=()=>go(k);$('#stops').append(b)});
 const loaded=new Set();
 frames.forEach((f,i)=>{
   const solo=each('data-solo',i);solo.dataset.file=URL.createObjectURL(new Blob([arms[i].doc],{type:'text/html;charset=utf-8'}));
   f.title=arms[i].title;$(i?'#rt':'#lt').textContent=arms[i].title;
   arms[i].cards.forEach((c,j)=>picks[i].add(new Option(String(j+1).padStart(2,'0')+'　'+c.title,j)));
   picks[i].onchange=()=>{if(!live())return;stop();api(i).select(+picks[i].value,{reset:true});picks[i].blur();update()};
   each('data-card-next',i).onclick=()=>advance(1,i);
   each('data-src',i).onclick=()=>inspect(i);
   each('data-zoom',i).onclick=()=>zoom(i);
   f.onload=()=>{
     const doc=f.contentDocument;if(!doc||!api(i))return;
     doc.documentElement.setAttribute('data-in-pair','');doc.body.classList.add('clean');
     doc.addEventListener('keydown',keyboard,true);doc.addEventListener('pointerdown',()=>{if(playing)stop()},true);
     const observer=new MutationObserver(update);
     observer.observe(doc.getElementById('frame'),{attributes:true,attributeFilter:['data-moving','data-stop']});
     observer.observe(doc.getElementById('paper-caption'),{subtree:true,childList:true,characterData:true});
     loaded.add(i);
     if(loaded.size===2&&!ready){
       ready=true;
       // Apply the supplied link before any normalisation.
       applyLink();
       window.__deck=Object.freeze({go:k=>go(k,true),settle,steps:6,stepCount:6,state:()=>{const s=states();return {stop:s[0].stage,moving:s.some(x=>x.animating),playing,selected}}});
       window.WinterPair=Object.freeze({go,state:states,settle,stop});
     }else update()
   };
   f.srcdoc=arms[i].doc;
 });
 addEventListener('keydown',keyboard,true);addEventListener('hashchange',applyLink);
 addEventListener('pagehide',e=>{if(e.persisted)return;for(const el of many('[data-solo]'))URL.revokeObjectURL(el.dataset.file)});
})();
