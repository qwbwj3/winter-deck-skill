(()=>{
// A trackpad scroll to reach Apply should not change a focused amount.
window.addEventListener('wheel',e=>{
 const el=e.target;if(el?.type==='number'&&el===document.activeElement)el.blur();
},{capture:true,passive:true});
 const $=id=>document.getElementById(id);
 const brief=JSON.parse($('brief').textContent),study=presentStudy(makeStudy(brief),brief,brief);
 const registry={
   clearance:['01','SECTION','交叉净距','#b33f2e'],
   packing:['02','ENVELOPE','转向装箱','#9e5114'],
   globe:['03','GEODESIC','球面航路','#b84324'],
   frontier:['04','OPTIMUM','收益斜面','#1f6b58'],
   helix:['05','PHASE','周期螺旋','#ad4421'],
   timefold:['06','ELAPSED','工时折带','#9d4325'],
   window:['08','WINDOW','会期量尺','#aa4629'],
   pareto:['09','DOMINANCE','三维取舍','#ad4526'],
   clocks:['07','COHORT','双时钟','#986031']
 };
 const [n,english,name,accent]=registry[brief.kind]||['00','STUDY',study.name||'空间读法','#2c5f54'];
 document.documentElement.style.setProperty('--accent',accent);
 document.title=study.heading+' · '+name;
 const set=(k,v)=>{const el=$(k);if(el)el.textContent=v;};
 document.documentElement.dataset.study=brief.kind;set('topic',study.topic||name);set('num','');set('series','');set('title',study.heading);set('context',brief.context);
 set('plate','');
 if(new URLSearchParams(location.search).get('gallery')==='1')$('back').hidden=false;

 const makeRow=(arr,tag)=>{const tr=document.createElement('tr');arr.forEach(s=>{const c=document.createElement(tag);c.textContent=s;tr.append(c)});return tr;};
 document.querySelector('thead').append(makeRow(study.columns,'th'));
 study.rows.forEach(r=>document.querySelector('tbody').append(makeRow(r,'td')));
 $('source').append('资料：');
 for(const piece of brief.source.split(/(https?:\/\/[^\s，。；）]+)/g)){
   if(/^https?:\/\//.test(piece)){
     const a=document.createElement('a');a.href=piece;a.textContent='查看来源 ↗';a.target='_blank';a.rel='noopener noreferrer';$('source').append(a);
   }else $('source').append(piece);
 }
 set('fields',JSON.stringify(brief,null,2));
 if(study.solutionFor){
   $('data').textContent='核对与试排 ↗';
   const box=document.createElement('div');
   box.className='trialBox';box.innerHTML='<label>试约 <input type="number" id="trial" step="1" min="5" value="'+brief.duration+'"> 分钟</label><output id="actual" aria-live="polite"></output><small>试排不改原表。关闭后恢复 '+brief.duration+' 分钟。</small>';
   $('context').after(box);
   const trial=$('trial');trial.max=String(study.trialMax);
   trial.oninput=()=>{try{set('actual',study.trialText(trial.valueAsNumber))}
     catch{set('actual','请填 5 至 '+study.trialMax+' 之间的整数分钟。')}};
   $('trial').oninput();
 }
 $('data').onclick=()=>{
    // Closing discards a what-if. The next presenter starts from the real agenda.
    const trial=$('trial');
    if(trial){trial.value=String(brief.duration);trial.oninput()}
    $('sheet').showModal();
  };
 $('sheet').addEventListener('click',e=>{
   if(e.target===$('sheet')){
     const b=e.target.getBoundingClientRect();
     if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.target.close();
   }
 });

 // Optical SVG shader defs (100% offline, deterministic)
 $('defs').innerHTML=
   '<filter id="wd-shadow" x="-18%" y="-18%" width="136%" height="146%">'+
     '<feDropShadow dx="0" dy="11" stdDeviation="8" flood-color="#192824" flood-opacity="0.16"/>'+
   '</filter>'+
   '<filter id="wd-glow-warm" filterUnits="userSpaceOnUse" x="-120" y="-120" width="1200" height="800">'+
     '<feGaussianBlur stdDeviation="3.2" result="b"/>'+
     '<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>'+
   '</filter>'+
   '<filter id="wd-glow-soft" filterUnits="userSpaceOnUse" x="-120" y="-120" width="1200" height="800">'+
     '<feGaussianBlur stdDeviation="2.0" result="b"/>'+
     '<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>'+
   '</filter>'+
   '<radialGradient id="wd-globe-ocean" cx="35%" cy="29%" r="72%" fx="29%" fy="23%">'+
     '<stop offset="0%" stop-color="#f2faf9"/>'+
     '<stop offset="28%" stop-color="#d4e8e8"/>'+
     '<stop offset="68%" stop-color="#a5c7cc"/>'+
     '<stop offset="92%" stop-color="#769fa8"/>'+
     '<stop offset="100%" stop-color="#58808b"/>'+
   '</radialGradient>'+
   '<radialGradient id="wd-globe-atmo" cx="50%" cy="50%" r="50%">'+
     '<stop offset="78%" stop-color="#6fa5b0" stop-opacity="0"/>'+
     '<stop offset="93%" stop-color="#7db7c4" stop-opacity="0.22"/>'+
     '<stop offset="100%" stop-color="#9ad0db" stop-opacity="0"/>'+
   '</radialGradient>'+
   '<radialGradient id="wd-floor-shadow" cx="50%" cy="50%" r="50%">'+
     '<stop offset="0%" stop-color="#1b2b27" stop-opacity="0.20"/>'+
     '<stop offset="58%" stop-color="#1b2b27" stop-opacity="0.08"/>'+
     '<stop offset="100%" stop-color="#1b2b27" stop-opacity="0"/>'+
   '</radialGradient>';

 if(study.orientation&&!brief.verbatim&&!brief.screen&&!brief.body){
   const rolling=document.createElement('p');rolling.className='duringTurn';rolling.textContent=study.orientation;
   document.querySelector('article').append(rolling);
 }
 if(study.finish)$('defs').insertAdjacentHTML('beforeend',study.finish('print'));
 const art=$('art'),rad=Math.PI/180;
 const clip=(v,l,h)=>Math.max(l,Math.min(h,v));
 const mix=(a,b,p)=>a+(b-a)*p;
 const dec=v=>Number(v.toFixed(2));
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const ang=(a,b,p)=>a+(((b-a+540)%360)-180)*p;
 const easeInOut=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;

 // Fast hex color optical modulation (warm highlight / cool shadow)
 const hexCache=new Map();
 function parseHex(c){
   if(!c||c[0]!=='#')return null;
   if(hexCache.has(c))return hexCache.get(c);
   const h=c.length===4?c[1]+c[1]+c[2]+c[2]+c[3]+c[3]:c.slice(1,7);
   if(h.length!==6)return null;
   const n=parseInt(h,16);
   if(Number.isNaN(n))return null;
   const rgb=[(n>>16)&255,(n>>8)&255,n&255];
   hexCache.set(c,rgb);
   return rgb;
 }
 function shadeColor(hex,lit,rim=0){
   const rgb=parseHex(hex);
   if(!rgb)return hex;
   const k=0.80+lit*0.30;
   const warm=Math.max(0,lit-0.58)*16;
   const cool=Math.max(0,0.45-lit)*14;
   const r=clip(Math.round(rgb[0]*k+warm-cool*0.4+rim*26),0,255);
   const g=clip(Math.round(rgb[1]*k+warm*0.6+rim*24),0,255);
   const b=clip(Math.round(rgb[2]*k+cool*0.9+rim*22),0,255);
   return 'rgb('+r+','+g+','+b+')';
 }

 // Studio 3-point light directions in camera view space
 const norm3=v=>{const l=Math.hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l];};
 const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const LKEY=norm3([-0.52,0.62,0.59]),LFILL=norm3([0.58,0.34,0.74]);

 let t=0,goal=0,raf=0,orbitYaw=0,orbitPitch=0,orbitRaf=0;
 const cams=study.stops.map(s=>({zoom:1,target:[0,0,0],...s.camera}));
 const maxStop=study.stops.length-1;

 function interp(pos){
   const i=Math.min(maxStop-1,Math.floor(pos)),s=pos-i,a=cams[i],b=cams[i+1];
   return{
     yaw:ang(a.yaw,b.yaw,s)+orbitYaw,
     pitch:clip(mix(a.pitch,b.pitch,s)+orbitPitch,-89.9,90),
     zoom:mix(a.zoom,b.zoom,s),
     target:a.target.map((x,k)=>mix(x,b.target[k],s))
   };
 }

 function paint(){
   const camera=interp(t),ya=camera.yaw*rad,pi=camera.pitch*rad;
   const cy=Math.cos(ya),sy=Math.sin(ya),cp=Math.cos(pi),sp=Math.sin(pi),u=79*camera.zoom;
   const toView=p=>{
     const x=p[0]-camera.target[0],y=p[1]-camera.target[1],z=p[2]-camera.target[2];
     const d=x*sy+z*cy;
     return [x*cy-z*sy,y*cp-d*sp,y*sp+d*cp];
   };
   const project=p=>{const v=toView(p);return[480+v[0]*u,280-v[1]*u,v[2]];};
   const pieces=[],pos=p=>dec(p[0])+','+dec(p[1]);
   const mobile=matchMedia('(max-width:760px) and (orientation:portrait)').matches;
   const width=mobile?({globe:805,frontier:850,clearance:950,packing:950,helix:826,timefold:812,clocks:960,window:960,pareto:920}[brief.kind]||900):960;
   const vb=((960-width)/2)+' 0 '+width+' 560';
   if(art.getAttribute('viewBox')!==vb){art.setAttribute('viewBox',vb);art.style.aspectRatio=width+' / 560';}

   const isGlobe=brief.kind==='globe';
   const technical=['clocks','timefold','window','pareto'].includes(brief.kind)||(brief.kind==='clearance'&&t>1.55)||(brief.kind==='frontier'&&t>1.67);
   if(technical){$('backdrop').replaceChildren()}else if(isGlobe){
     const gr=2.78*u;
     const center=project([0,0,0]);
     $('backdrop').innerHTML=
       '<ellipse cx="'+dec(center[0])+'" cy="'+dec(center[1]+gr*1.03)+'" rx="'+dec(gr*0.78)+'" ry="'+dec(gr*0.11)+'" fill="url(#wd-floor-shadow)"/>'+
       '<circle cx="'+dec(center[0])+'" cy="'+dec(center[1])+'" r="'+dec(gr*1.11)+'" fill="url(#wd-globe-atmo)"/>';
   }else{
     $('backdrop').innerHTML=
       '<ellipse cx="480" cy="'+(brief.kind==='packing'?dec(280+u*(study.baseHeight||2.05)+12):492)+'" rx="280" ry="25" fill="url(#wd-floor-shadow)" opacity="0.52"/>';
   }

   const add=(depth,opts,code)=>pieces.push([opts.layer??0,depth,code]);
   const attrs=o=>(o.opacity!=null?' opacity="'+dec(o.opacity)+'"':'')+(o.dash?' stroke-dasharray="'+esc(o.dash)+'"':'');
   const warmHero=new Set(['#bb4a19','#bc5227','#a03729','#9d352c','#d15738','#e65d2e']);

   function faceShade(pp,fill,opts){
     if(!fill||fill==='none'||opts.flat)return fill;
     if(isGlobe){
       if(fill==='#d4e6e6')return 'url(#wd-globe-ocean)';
       if(fill==='#9bbdb0'){
         let cx=0,cy0=0,cz=0;
         for(const pt of pp){const v=toView(pt);cx+=v[0];cy0+=v[1];cz+=v[2];}
         const n=norm3([cx,cy0,Math.max(0.05,cz)]);
         const lit=clip(0.32+0.62*Math.max(0,dot3(n,LKEY))+0.18*Math.max(0,dot3(n,LFILL)),0.15,1.08);
         const rim=Math.pow(1-clip(n[2],0,1),2.4)*0.35;
         return shadeColor('#7ea898',lit,rim);
       }
     }
     if(pp.length>=3){
       const v0=toView(pp[0]),v1=toView(pp[1]),v2=toView(pp[2]);
       const ax=v1[0]-v0[0],ay=v1[1]-v0[1],az=v1[2]-v0[2];
       const bx=v2[0]-v0[0],by=v2[1]-v0[1],bz=v2[2]-v0[2];
       const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
       const nl=Math.hypot(nx,ny,nz);
       if(nl>1e-7){
         const s=nz<0?-1:1;
         const n=[s*nx/nl,s*ny/nl,s*nz/nl];
         const lit=clip(0.28+0.64*Math.max(0,dot3(n,LKEY))+0.20*Math.max(0,dot3(n,LFILL)),0.22,1.10);
         const rim=Math.pow(1-clip(n[2],0,1),2.8)*0.22;
         return shadeColor(fill,lit,rim);
       }
     }
     return fill;
   }

   const poly=(pp,fill,stroke,w,opts,closed)=>{
     if(!pp.length)return;
     const ps=pp.map(project),depth=ps.reduce((s,p)=>s+p[2],0)/ps.length;
     const realFill=closed?faceShade(pp,fill,opts):fill;
     let realStroke=stroke;
     if(closed&&stroke===fill&&realFill!==fill&&!realFill.startsWith('url('))realStroke=realFill;
     const isHeroLine=!closed&&w>=3.2&&warmHero.has(stroke);
     const glowAttr=opts.glow||isHeroLine?' filter="url(#wd-glow-warm)"':'';
     const strokeW=closed&&realStroke&&realStroke!=='none'?(opts.strokeWidth??(isGlobe&&fill==='#d4e6e6'?1.4:0.85)):w;
     add(depth,opts,'<'+(closed?'polygon':'polyline')+' points="'+ps.map(pos).join(' ')+'" fill="'+esc(realFill)+'" stroke="'+esc(realStroke)+'" stroke-width="'+dec(strokeW)+'" stroke-linejoin="round" stroke-linecap="round"'+attrs(opts)+glowAttr+'/>');
   };

   const api={
     camera,
     project,
     line:(pp,c,w=1,o={})=>poly(pp,'none',c,w,o,false),
     face:(pp,f,s='none',o={})=>poly(pp,f,s||'none',1,o,true),
     dot:(p,c,r=3,o={})=>{
       const a=project(p),glow=r>=4.2&&warmHero.has(c)?' filter="url(#wd-glow-soft)"':'';
       add(a[2],o,'<circle cx="'+dec(a[0])+'" cy="'+dec(a[1])+'" r="'+dec(r)+'" fill="'+esc(c)+'"'+attrs(o)+glow+'/>');
     },
     label:(p,s,o={})=>{
       const a=project(p),size=Math.max(o.size??16,mobile?28:15);
       add(a[2],{layer:o.layer??2},'<text x="'+dec(a[0]+(o.dx||0))+'" y="'+dec(a[1]+(o.dy||0))+'" text-anchor="'+esc(o.anchor||'middle')+'" font-size="'+dec(size)+'" font-weight="'+esc(o.weight||620)+'" fill="'+esc(o.color||'#1d2f2a')+'"'+attrs(o)+'>'+esc(s)+'</text>');
     }
   };

   const annotations=[];
   api.mark=study.lettering?.({project,small:mobile,width,put:v=>annotations.push(v)});
   study.draw(api,Math.round(t),t);
   let printed=$('wd-annotations');
   if(!printed){printed=document.createElementNS('http://www.w3.org/2000/svg','g');printed.id='wd-annotations';art.append(printed)}
   printed.innerHTML=annotations.join('');
   pieces.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
   const sceneEl=$('scene');
   sceneEl.innerHTML=pieces.map(v=>v[2]).join('');
   if(!isGlobe&&!technical&&!study.noShadow)sceneEl.setAttribute('filter','url(#wd-shadow)');
   else sceneEl.removeAttribute('filter');

   if(brief.kind==='packing'){
    const rotating=t>1.09&&t<1.87;
    document.body.classList.toggle('measuring-turn',rotating);
    if(rotating)set('cameraNote','只比较转向前后的尺寸');
    else set('cameraNote',study.stops[Math.round(t)].caption||'');
   }
   const orbActive=Math.abs(orbitYaw)>.05||Math.abs(orbitPitch)>.05;
   const resetBtn=$('resetOrbit');
   if(resetBtn)resetBtn.hidden=!orbActive;

   art.dataset.t=t.toFixed(4);
   art.dataset.view=[dec(camera.yaw),dec(camera.pitch),dec(camera.zoom)].join(',');
   art.dataset.moving=String(!!raf);document.body.classList.toggle('reading-pending',!!raf&&Math.abs(t-goal)>.22);
 }

 function words(){
   const s=study.stops[goal];
   set('count','0'+(goal+1)+' / 0'+study.stops.length);
   set('phase',s.label);set('point',s.title);set('copy',s.copy);
   $('point').hidden=!s.title;$('copy').hidden=!s.copy;
   document.querySelector('.metric').hidden=s.hideMetric;
   set('method',s.method||'原始条件与读数见下表。');
   set('value',s.metric.value);set('measure',s.metric.label);
   set('svgTitle',name+' · '+s.label);set('svgDesc',s.title+'。'+s.copy);
   set('cameraNote',s.caption||'');
   $('prev').disabled=goal===0;$('next').disabled=goal===maxStop;
   $('next').textContent=goal===maxStop?'已到最后':'下一步 →';
   document.querySelectorAll('#steps button').forEach((x,i)=>{
     if(i===goal)x.setAttribute('aria-current','step');else x.removeAttribute('aria-current');
   });
 }

 function resetOrbit(smooth=true){
   cancelAnimationFrame(orbitRaf);orbitRaf=0;
   if(!smooth||matchMedia('(prefers-reduced-motion: reduce)').matches){orbitYaw=0;orbitPitch=0;paint();return;}
   const sy=orbitYaw,sp=orbitPitch,from=performance.now(),dur=420;
   const step=now=>{
     const p=clip((now-from)/dur,0,1),e=1-Math.pow(1-p,3);
     orbitYaw=sy*(1-e);orbitPitch=sp*(1-e);
     orbitRaf=p<1?requestAnimationFrame(step):0;
     if(!orbitRaf){orbitYaw=0;orbitPitch=0;}
     paint();
   };
   orbitRaf=requestAnimationFrame(step);
 }

 function go(v,options={}){
   if(!Number.isInteger(v))return;
   const dest=clip(v,0,maxStop);
   if(dest===goal&&Math.abs(orbitYaw)<.05&&Math.abs(orbitPitch)<.05&&(!options.immediate||t===goal))return;
   goal=dest;
   if(!options.immediate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.body.classList.add('reading-pending');
   words();
   if(location.hash!=='#'+(goal+1))try{history.replaceState(null,'','#'+(goal+1))}catch{}
   cancelAnimationFrame(raf);cancelAnimationFrame(orbitRaf);raf=0;orbitRaf=0;
   if(options.immediate||matchMedia('(prefers-reduced-motion: reduce)').matches){orbitYaw=0;orbitPitch=0;t=goal;paint();return;}
   const start=t,sy=orbitYaw,sp=orbitPitch,from=performance.now();
   const duration=(study.motionMs?.[Math.min(maxStop-1,Math.floor(Math.min(goal,start)))]||1040)*Math.max(.55,Math.abs(goal-start));
   const frame=now=>{
     const p=clip((now-from)/duration,0,1),e=study.motionMs?p*p*(3-2*p):easeInOut(p);
     t=mix(start,goal,e);orbitYaw=sy*(1-e);orbitPitch=sp*(1-e);
     raf=p<1?requestAnimationFrame(frame):0;
     if(!raf){t=goal;orbitYaw=0;orbitPitch=0;}
     paint();
   };
   raf=requestAnimationFrame(frame);
 }

 study.stops.forEach((s,i)=>{
   const x=document.createElement('button'),b=document.createElement('b');
   x.type='button';b.textContent='0'+(i+1);x.append(b,s.label);
   x.setAttribute('aria-label','第 '+(i+1)+' 步：'+s.label);
   x.onclick=()=>go(i);$('steps').append(x);
 });
 $('prev').onclick=()=>go(goal-1);
 $('next').onclick=()=>go(goal+1);
 if($('resetOrbit'))$('resetOrbit').onclick=()=>resetOrbit(true);

 document.addEventListener('keydown',e=>{
   if($('sheet').open||e.altKey||e.ctrlKey||e.metaKey)return;
   const k=e.key;if(k===' '&&e.target.tagName==='BUTTON')return;
   if(['ArrowRight','ArrowDown',' ','PageDown','ArrowLeft','ArrowUp','PageUp','Home','End'].includes(k)){
     e.preventDefault();
     go(k==='Home'?0:k==='End'?maxStop:['ArrowLeft','ArrowUp','PageUp'].includes(k)?goal-1:goal+1);
   }else if(k==='r'||k==='R'){if(Math.abs(orbitYaw)>.05||Math.abs(orbitPitch)>.05)resetOrbit(true);}
 });

 // Mouse drag for interactive 3D free-orbit peek; touch swipe stays step navigation
 let drag=null,startX=null,startY=0;
 art.addEventListener('pointerdown',e=>{
   if(e.pointerType==='touch'||e.button!==0)return;
   cancelAnimationFrame(orbitRaf);orbitRaf=0;
   drag={x:e.clientX,y:e.clientY,yaw:orbitYaw,pitch:orbitPitch,moved:false};
   art.setPointerCapture?.(e.pointerId);
 });
 art.addEventListener('pointermove',e=>{
   if(!drag)return;
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!drag.moved&&Math.hypot(dx,dy)<4)return;
   drag.moved=true;art.classList.add('orbiting');
   orbitYaw=drag.yaw-dx*0.32;
   orbitPitch=clip(drag.pitch+dy*0.26,-75,75);
   paint();
 });
 const endDrag=()=>{if(drag){drag=null;art.classList.remove('orbiting');}};
 art.addEventListener('pointerup',endDrag);
 art.addEventListener('pointercancel',endDrag);
 art.addEventListener('dblclick',()=>resetOrbit(true));

 art.addEventListener('touchstart',e=>{startX=e.touches[0].clientX;startY=e.touches[0].clientY;},{passive:true});
 art.addEventListener('touchend',e=>{
   if(startX===null)return;
   const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;startX=null;
   if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5)go(goal+(dx<0?1:-1));
 },{passive:true});

 window.addEventListener('resize',()=>{if(!raf)paint();});
 window.WinterScene={get index(){return goal},get moving(){return !!(raf||orbitRaf)},count:study.stops.length,go};
 const deep=()=>{const a=/^#([1-3])$/.exec(location.hash);if(a)go(+a[1]-1,{immediate:true})};
 addEventListener('hashchange',deep);deep();
 words();paint();
})();
