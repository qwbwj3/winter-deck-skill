(() => {
 'use strict';
 const $=s=>document.querySelector(s), frames=[...document.querySelectorAll('iframe')], pick=[...document.querySelectorAll('.local select')];
 const arms=JSON.parse($('#pair-data').textContent),names=['卡组总览','抽出一张','原件全貌','定位局部','退回全貌','归回原槽'];
 const win=i=>frames[i].contentWindow,api=i=>win(i).WinterObjects,all=()=>frames.every((_,i)=>!!api(i));
 let playing=false,run=0,ready=false,selectedView=-1,lastUI='';
 const states=()=>frames.map((_,i)=>api(i).state());
 function update(){
  if(!all())return;const s=states(),same=s[0].stage===s[1].stage,u=[...s.flatMap(x=>[x.stage,x.card,!!x.animating]),playing,selectedView].join('/');
  if(lastUI===u)return;lastUI=u;
  $('#status').textContent=same?(s[0].stage+1)+' / 6　'+names[s[0].stage]:'A · '+names[s[0].stage]+'　/　B · '+names[s[1].stage];
  $('#next').disabled=s.every(x=>x.stage===5);$('#prev').disabled=s.every(x=>x.stage===0);$('#play').disabled=false;
  $('#play').textContent=playing?'■ 停止连播':'▶ 连播一轮';
  [...$('#stops').children].forEach((b,k)=>b.setAttribute('aria-current',String(same&&s[0].stage===k)));
  s.forEach((x,i)=>{pick[i].value=String(x.card);const a=$('[data-src="'+i+'"]'),src=arms[i].cards[x.card].source;if(src){a.hidden=false;a.href=src.url;a.title=src.label;}else a.hidden=true;const license=$('[data-license="'+i+'"]');license.hidden=!src?.licenseUrl;if(src?.licenseUrl){license.href=src.licenseUrl;license.textContent=src.license;}const solo=$('[data-solo="'+i+'"]');solo.href=solo.dataset.file+'#'+(x.card+1)+'.'+(x.stage+1);pick[i].disabled=x.animating||![0,5].includes(x.stage);$('[data-card-next="'+i+'"]').disabled=x.stage===5;});
 }
 function stop(){playing=false;run++;update();}
 function both(k,immediate=false){frames.forEach((_,i)=>api(i).go(k,{immediate}));update();}
 function delta(d){if(!all())return;stop();states().forEach((x,i)=>api(i).go(Math.max(0,Math.min(5,x.stage+d))));update();}
 function go(k,instant=false){if(!all()||!Number.isInteger(k)||k<0||k>5)return false;stop();both(k,instant);return true;}
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 async function sequence(){
  if(!all())return;if(playing){stop();return;}
  const s=states();let k=s[0].stage===s[1].stage&&s[0].stage<5?s[0].stage:0;
  if(s.some(x=>x.stage!==k))both(k,true);
  const token=++run;playing=true;update();
  try{
   for(;k<=5;k++){
    if(run!==token)return;both(k);
    await Promise.all(frames.map((_,i)=>api(i).settle()));if(run!==token)return;
    if(k<5)await pause([800,1050,1500,2300,1000,0][k]);
   }
  }finally{if(run===token){playing=false;update();}}
 }
 function keyboard(e){
  if(!ready||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented||e.target?.closest?.('input,select,textarea,[contenteditable=true]'))return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();e.stopImmediatePropagation();delta(e.key==='ArrowRight'?1:-1);}
  else if(e.key==='Home'||e.key==='End'){e.preventDefault();e.stopImmediatePropagation();go(e.key==='Home'?0:5,true);}
  else if(e.key==='Escape')stop();
 }
 $('#prev').onclick=()=>delta(-1);$('#next').onclick=()=>delta(1);$('#play').onclick=sequence;$('#full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('#help').textContent='当前浏览器不支持整页全屏，可用每个样章旁的「放大」。';}};
 names.forEach((name,k)=>{const b=document.createElement('button');b.type='button';b.textContent=String(k+1).padStart(2,'0')+'　'+name;b.onclick=()=>go(k);$('#stops').append(b);});
 document.querySelectorAll('[data-zoom]').forEach((b,i)=>{b.onclick=()=>{selectedView=selectedView===i?-1:i;if(selectedView<0)delete $('#panes').dataset.only;else $('#panes').dataset.only=String(selectedView);document.querySelectorAll('[data-zoom]').forEach((n,j)=>n.textContent=j===selectedView?'返回并排':'放大');update();};});
 frames.forEach((f,i)=>{
  const solo=$('[data-solo="'+i+'"]');solo.dataset.file=URL.createObjectURL(new Blob([arms[i].doc],{type:'text/html;charset=utf-8'}));f.title=arms[i].title;$(i?'#rt':'#lt').textContent=arms[i].context;
  arms[i].cards.forEach((c,j)=>pick[i].add(new Option(String(j+1).padStart(2,'0')+'　'+c.title,j)));
  pick[i].onchange=()=>{if(!all())return;stop();api(i).select(+pick[i].value);update();};
  $('[data-card-next="'+i+'"]').onclick=()=>{if(!all())return;stop();api(i).go(Math.min(5,api(i).state().stage+1));update();};
  f.onload=()=>{const doc=f.contentDocument;if(!doc||!api(i))return;doc.documentElement.setAttribute('data-in-pair','');doc.body.classList.add('clean');
    doc.addEventListener('keydown',keyboard,true);doc.addEventListener('pointerdown',()=>{if(playing)stop()},true);
    if(all()&&!ready){ready=true;const m=/^#([1-6])$/.exec(location.hash);if(m)both(+m[1]-1,true);update();
      window.__deck={go:k=>go(k,true),settle:()=>Promise.all(frames.map((_,i)=>api(i).settle()))};
      window.WinterPair=Object.freeze({go,state:states,settle:window.__deck.settle});
    }};
  f.srcdoc=arms[i].doc;
 });
 addEventListener('keydown',keyboard,true);
 addEventListener('hashchange',()=>{const m=/^#([1-6])$/.exec(location.hash);if(ready&&m)go(+m[1]-1,true);});
 setInterval(()=>{if(ready&&!document.hidden)update()},150);
})();
