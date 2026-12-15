// Native Winter Edition scene: a photographic object owns both its artwork and its
// measurement. The same Mesh instances survive at every stop and during reversals.
let spaceLibrary;
function createCoverSpace({stage,model:M,data:D,step,intro,proof,reduce,esc,move,openData,retry,lastPage=false}){
 const T=spaceLibrary??=createSpaceThree();
 const direction=document.documentElement.dataset.style||'scope';
 // An explicit collection palette remains authoritative. A collection with
 // no palette inherits the selected book rather than turning black every time.
 const defaults={
    print:{bg:'#f5f0e4',ink:'#1c2828',hot:'#ad3923',cold:'#23595b'},
    scope:{bg:'#051920',ink:'#f0faf4',hot:'#ffb55f',cold:'#75d1ca'},
    block:{bg:'#153bc3',ink:'#ffffff',hot:'#e1ff6d',cold:'#ffb9ac'}
 };
 const palette={...defaults[direction],...D.theme};
 const {bg,ink}=palette;
 const luminance=c=>[1,3,5].reduce((r,j,i)=>{
   const v=parseInt(c.slice(j,j+2),16)/255;
   return r+[.2126,.7152,.0722][i]*(v<.04045?v/12.92:((v+.055)/1.055)**2.4)
 },0);
 const paper=luminance(bg)>.46;
 const visibleInk=col=>{
  const a=luminance(col),b=luminance(bg);
  if((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.48)return col;
  return b>.175?'#080e12':'#ffffff';
 };
 // Preserve authored pigments except when the page itself would swallow
 // the measured face. Keep the original swatch in the saved brief.
 const pigment=(color,k)=>{
   const a=luminance(color),b=luminance(bg);
   return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)<1.59?(paper?defaults.print:defaults.scope)[k]:color;
 };
 const hot=pigment(palette.hot,'hot'),cold=pigment(palette.cold,'cold');
 const metal=paper?'#162329':bg;
 stage.dataset.roomInks=paper?'paper':direction==='block'?'color':'night';
 stage.dataset.hasZero=String(M.series.some(x=>x.value===0));
 stage.dataset.longLabel=String(M.labels.some(x=>x.length>10));
 const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,range=(x,a,b)=>clamp((x-a)/(b-a));
 const smooth=x=>x*x*(3-2*x),ease=x=>x*x*x*(10+x*(-15+x*6)),ramp=(x,a,b)=>smooth(range(x,a,b)),pi=Math.PI;
 const V=(a=0,b=0,c=0)=>new T.Vector3(a,b,c),Q=(a=0,b=0,c=0)=>new T.Quaternion().setFromEuler(new T.Euler(a,b,c,'YXZ'));
 const color=k=>V(...[1,3,5].map(i=>parseInt(k.slice(i,i+2),16)/255));
 const f=(x)=>Math.round(x*100000)/100000,percent=x=>(100*x).toFixed(4)+'%';
 const root=document.documentElement;
 for(const [key,value] of Object.entries({bb:bg,fg:visibleInk(ink),hot:visibleInk(hot),cold:visibleInk(cold)}))stage.style.setProperty('--'+key,value);
 delete stage.dataset.shader;delete stage.dataset.renderError;
 stage.innerHTML='<div class="cs-aura"></div><div class="cs-floor"></div><canvas tabindex="-1" aria-label="'+esc(M.title)+'"></canvas><div class="cs-guide"></div><div class="cs-note"></div><div class="cs-loading" role="status">正在装入作品…</div>'+
 '<div class="cs-detail" hidden></div><dialog class="cs-original" aria-label="核对原图"></dialog><button type="button" class="cs-menu" title="目录、数据和放映设置" aria-label="显示放映工具"></button>'+
 '<button type="button" class="cs-switch" aria-label="上一步">←</button><button type="button" class="cs-action" aria-label="下一步"><span></span><svg viewBox="0 0 36 15" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M0 7.5H34M26 1L34 7.5L26 14"/></svg></button>';
 const $=x=>stage.querySelector(x),floor=$('.cs-floor'),canvas=$('canvas'),notes=$('.cs-note'),guide=$('.cs-guide'),tip=$('.cs-detail'),cue=$('.cs-action'),menu=$('.cs-menu');
 const original=$('.cs-original');
 let selected=-1,enlarged=false;
 const binds=new AbortController(),listen=(node,key,fun,opt={})=>node.addEventListener(key,fun,{...opt,signal:binds.signal});
 let renderer,scene,camera,ground,poses=[],sections=[],measureLines=[],objects=[],disposed=false,ready=false,broken=false;
 let anim=0,value=step,target=step,observer,fadeTimer,pointed=-1,pressed=null,roving=-1;
 let w,h,ar,portrait,layout,pass=0,xEpoch=-1,images=[];
 let fromIntro=intro&&!reduce();
 const times=[1840,2840,2390,835],bad=new Set(),owned=new Set(),keep=o=>(owned.add(o),o);
 const pulse=()=>{
  menu.textContent='☰　'+String(target+1).padStart(2,'0')+'  /  '+String(M.steps.length).padStart(2,'0');
  const destination=['看 '+M.a+' '+M.counter,'逐项比较','比较两组','看结果',lastPage?'已到最后':'下一页'][target];
  cue.querySelector('span').textContent=destination;cue.disabled=lastPage&&target===4;
  cue.setAttribute('aria-label',cue.disabled?'已到最后':'下一步：'+destination);
  stage.dataset.roomStep=target;
  canvas.setAttribute('aria-label',[M.title,M.steps[target],target===4?M.conclusion:''].join(' '));
 };
 const controls=(yes)=>{
   clearTimeout(fadeTimer);root.toggleAttribute('data-room-controls',!!yes);
   if(yes)fadeTimer=setTimeout(()=>root.removeAttribute('data-room-controls'),3700);
 };
 menu.onclick=()=>{menu.blur();controls(true)};
 // Full-resolution inspection uses the original inline bytes, not a crop of
 // the WebGL canvas. Slide keys never advance the underlying deck here.
 function closeOriginal(){
   if(original.open)original.close();enlarged=false;selected=-1;
   original.replaceChildren();original.classList.remove('magnified');
   hideDetail();if(canvas.isConnected&&!broken)canvas.focus({preventScroll:true});
 }
 function openOriginal(j){
   if(disposed||!ready||j<0||j>=M.n||anim)return;
   const item=M.series[j],img=D.items[item.index],badImage=bad.has(item.id);
   if(!original.open){
     controls(false);hideDetail();
     original.innerHTML='<div class="cs-proof-media" tabindex="0"></div><aside><div class="cs-proof-meta"></div><div class="cs-proof-commands"><button type="button" data-cs="prev" aria-label="上一件">←</button><output></output><button type="button" data-cs="next" aria-label="下一件">→</button><button type="button" data-cs="zoom">放大</button></div></aside><button type="button" data-cs="close" autofocus>返回展厅 ×</button>';
     original.showModal();
   }
   selected=j;enlarged=false;original.classList.remove('magnified');original.dataset.group=String(item.g);
   const host=original.querySelector('.cs-proof-media');
   host.innerHTML=badImage?'<span>原件无法显示，请更换源图。</span>':'<img draggable="false" alt="'+esc(item.name)+'" src="'+img.cover+'">';
   host.scrollTop=host.scrollLeft=0;
   const desc=original.querySelector('.cs-proof-meta');
   desc.innerHTML='<small>'+esc(M.labels[item.g])+(item.date?'　/　'+esc(item.date):'')+'</small><h2>'+esc(item.name)+'</h2><p>'+esc(M.measure)+'</p><b>'+esc(item.display)+' <small>'+esc(M.unit)+'</small></b><p class="cs-proof-scope">'+esc(D.scope)+'</p>';
   original.querySelector('output').textContent=(j+1)+' / '+M.n;
   const btn=original.querySelector('[data-cs=zoom]');btn.textContent='放大';btn.disabled=badImage;
   if(!broken){pointed=j;roving=j;render(value,true)}
 }
 function magnify(){
   const host=original.querySelector('.cs-proof-media');
   if(!host?.querySelector('img'))return;
   original.classList.toggle('magnified',enlarged=!enlarged);
   original.querySelector('[data-cs=zoom]').textContent=enlarged?'适合窗口':'放大';
   if(enlarged){host.scrollLeft=(host.scrollWidth-host.clientWidth)/2;host.scrollTop=(host.scrollHeight-host.clientHeight)/2;host.focus({preventScroll:true})}
 }
 listen(original,'cancel',e=>{e.preventDefault();closeOriginal()});
 listen(original,'click',e=>{
   const k=e.target.closest('[data-cs]')?.dataset.cs;
   if(k==='close')closeOriginal();
   else if(k==='prev'||k==='next')openOriginal((selected+(k==='prev'?-1:1)+M.n)%M.n);
   else if(k==='zoom'||e.target.matches('img'))magnify();
   else if(e.target===original){const b=original.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeOriginal()}
 });
 $('.cs-switch').onclick=e=>{e.currentTarget.blur();move(-1)};
 cue.onclick=e=>{e.currentTarget.blur();move(1)};
 listen(stage,'pointerdown',e=>{if(!e.target.closest('button,dialog'))controls(false)});
 listen(document,'keydown',e=>{if(e.key==='Tab'&&!proof&&!original.open&&!document.querySelector('#sheet[open]'))controls(true)});
 // The fallback is a legible, labelled flat edition of the same five beats,
 // not a screenshot or a claim to have drawn real depth.
 let reason='';
 function recoveryPlate(){
  const panel=$('.cs-recovery'),max=Math.max(1e-12,M.max);
  const compact=target>2,chosen=target===1?M.series.slice(0,M.a):M.series;
  const headline=[M.title,M.focus,M.depth,M.measure+' · 两组总计',M.conclusion][target];
  const list=(items)=>'<section class="cs-shelf">'+items.map(t=>{
    const j=M.series.indexOf(t),item=D.items[t.index],gone=bad.has(t.id);
    return '<button type="button" data-peek="'+j+'" data-group="'+t.g+'">'+
     (gone?'<span class="cs-lost">缺图<br>请更换原件</span>':'<img alt="" src="'+item.cover+'">')+
     '<span>'+esc(t.name)+'</span>'+(target!==0?'<strong>'+esc(t.display+' '+M.unit)+'</strong>':'')+
     (target===2?'<i style="width:'+percent(t.value/max)+'" aria-hidden="true"></i>':'')+'</button>'
  }).join('')+'</section>';
  const group=(n)=>'<section class="cs-bundle" data-group="'+n+'"><h3>'+esc(M.labels[n])+'<b>'+esc((n?M.format.right:M.format.left)+' '+M.unit)+'</b></h3><i style="width:'+percent(M.sumMax?M.totals[n]/M.sumMax:0)+'"></i>'+
     list(M.series.filter(t=>t.g===n))+'</section>';
  panel.innerHTML='<header><p role="status">平面版 · '+esc(reason)+'</p><button type="button" data-sources>核对来源</button><button type="button" data-retry>重试三维</button></header>'+
   '<h2>'+esc(headline)+'</h2><p>'+esc(D.scope)+'</p>'+
   (compact?'<div class="cs-pair">'+group(0)+group(1)+'</div>':list(chosen));
  panel.scrollTop=0;panel.scrollLeft=0;
 }
 function recover(why){
  if(disposed)return;broken=true;ready=true;reason=why;
  cancelAnimationFrame(anim);anim=0;value=target;stage.dataset.flat='';
  canvas.hidden=true;floor.hidden=true;guide.hidden=true;notes.hidden=true;tip.hidden=true;$('.cs-loading')?.remove();
  let panel=$('.cs-recovery');
  if(!panel){
    panel=document.createElement('div');panel.tabIndex=0;panel.className='cs-recovery';stage.insertBefore(panel,menu);
    listen(panel,'click',e=>{
     const el=e.target.closest('button');if(!el)return;
     if(el.hasAttribute('data-peek'))openOriginal(+el.dataset.peek);
     else if(el.hasAttribute('data-sources'))openData();
     else if(el.hasAttribute('data-retry'))retry();
    });
  }
  panel.dataset.failed='true';recoveryPlate();
 }
 const vertex=`varying vec2 st; varying vec3 n; varying vec3 wp; varying vec3 lp; varying vec3 axis;
 void main(){st=uv;lp=position;axis=normal;vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*viewMatrix*p;}`;
 function shader(frag,uniforms={},opt={}){
  const mat=keep(new T.ShaderMaterial({vertexShader:vertex,fragmentShader:`
   varying vec2 st; varying vec3 n; varying vec3 wp; varying vec3 lp; varying vec3 axis;
   float sat(float x){return clamp(x,0.,1.);}
   float noise(vec2 uv){return fract(sin(dot(uv,vec2(12.9898,78.233)))*43758.5453);}
   uniform vec3 hot; uniform vec3 cold; uniform vec3 dark; uniform vec3 wood;
   `+frag,uniforms:{hot:{value:color(hot)},cold:{value:color(cold)},dark:{value:color(bg)},wood:{value:color(metal)},...Object.fromEntries(Object.entries(uniforms).map(([k,v])=>[k,{value:v}]))},...opt}));
  return mat;
 }
 const rimShader=`uniform vec3 hue;uniform float shine;uniform float tone;
 void main(){
  vec3 N=normalize(n);vec3 v=normalize((viewMatrix*vec4(wp,1.)).xyz);
  vec3 r=reflect(v,N);
  float lo=.5+.5*dot(N,normalize(vec3(-.3,.8,.65)));
  float top=smoothstep(.6,1.,r.y*.5+.5);
  float strip=pow(max(0.,1.-abs(r.y*.83+r.x*.47+.13)),18.);
  float z=pow(max(0.,1.-abs(r.y*.93-r.x*.65-.38)),28.);
  float side=pow(1.-abs(dot(v,N)),3.);
  vec3 chrome=mix(wood*.7,vec3(.29,.305,.33),.18+lo*.4)+vec3(top*.28+strip*.71+z*.4+side*.14);
  chrome=mix(chrome,chrome*(hue*1.4)+hue*.14,shine);
  float lip=step(.48,abs(lp.x))+step(.483,abs(lp.y));
  gl_FragColor=vec4((chrome+(.024*noise(gl_FragCoord.xy))+.022*lip)*tone,1.);
 }`;
 const photoShader=`uniform sampler2D cover;uniform float shine;uniform float tone;uniform float catchLight;uniform vec3 hue;
 void main(){
  vec3 image=texture2D(cover,st).rgb;
  float edge=min(min(st.x,st.y),min(1.-st.x,1.-st.y));float d=max(fwidth(edge),.001);
  float rr=1.-smoothstep(0.,.12,abs(st.x+.29*st.y-catchLight));
  float d2=max(0.,1.-abs(st.x*.63+st.y-.79));
  float stroke=(1.-smoothstep(.0,.020+fwidth(edge),edge))*.076;
  float edgeLight=(1.-smoothstep(.0,.008+fwidth(edge),edge))*.17;
  image*=1.-stroke;
  image+=vec3(edgeLight)*(.2+.64*st.y);
  float gloss=smoothstep(0.,.52,1.-abs(n.z))*.18;
  image*=1.-.09*(1.-smoothstep(.0,.07,edge));
  image+=vec3(.75,.86,.98)*(.017*st.y+.018*d2+gloss*.37+rr*.062);
  image=mix(hue*(.52+.42*shine),image,smoothstep(0.,min(.003,d*.78),edge));
  image*=tone;
  gl_FragColor=vec4(image,1.);
 }`;
 const sideShader=`uniform sampler2D cover;uniform sampler2D stamp;uniform vec3 hue;
 uniform float layers;uniform float show;uniform float shine;uniform float opacity;uniform float lightPos;
 uniform float proportion;uniform float ratio;uniform float glyphRatio;uniform float stampAlpha;uniform float bookSize;
 void main(){
  float t=clamp(-lp.z,0.,1.);
  float u=lp.x+.5;
  vec3 N=normalize(n);
  float front=step(.8,axis.y),side=step(.8,abs(axis.x)),cap=step(.8,abs(axis.z));
  float fres=max(0.,dot(N,normalize(vec3(-.2,.65,1.))));
  float v=lp.y+.5;
  vec2 topUV=vec2(u,1.-v);
  vec2 uv=(topUV-.5)*max(vec2(1.),vec2(proportion/ratio,ratio/proportion))+.5;
  float valid=step(0.,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.);
  vec3 photo=texture2D(cover,clamp(uv,0.,1.)).rgb;
  vec3 varnish=texture2D(cover,vec2(.48,.61),8.).rgb;
  vec3 endpaper=mix(mix(dark,hue,.24),photo*.80+.053,valid*step(.7,-axis.z));
  float trim=step(.012,min(min(u,1.-u),min(v,1.-v)));
  endpaper=mix(hue*.82,endpaper,trim);
  float density=max(layers*1.62,1.),y=t*density;
  float band=fract(y);
  float fine=1.-smoothstep(.4,1.,fwidth(y));
  float edge=1.-smoothstep(.0,max(fwidth(t)*.81,.006),min(t,1.-t));
  float rib=1.-smoothstep(.0,.21,min(band,1.-band));
  float nick=smoothstep(.055,.12,band)*(1.-smoothstep(.12,.36,band));
  float d=side>0.?v:u;
  float glint=exp(-pow(abs((d-.78-.12*t)*7.),2.));
  vec3 paper=mix(hue,vec3(.985,.96,.87),.37);
  float fade=1.-.72*pow(abs(2.*t-1.),7.);
  float paperGrain=sin(6.2*fract(y*.91))*.068+noise(vec2(1.,floor(y)))*.08;
  vec3 pages=paper*(.68+.14*smoothstep(.0,.32,d)-.14*d+.08*fres+paperGrain*fine+(.19*nick-.27*rib)*fine+.075*glint);
  float coverWidth=clamp(.0026/max(.002,bookSize),.015,.23);
  float center=1.-smoothstep(.72*coverWidth,coverWidth+fwidth(t)*.45,min(t,1.-t));
  float fib=fract(t*max(1.,floor(bookSize*516.)));
  vec3 toned=mix(paper*.84,vec3(.94,.895,.806),.56)*(.77+.16*fres);
  float fadeSide=1.-.35*exp(-min(v,1.-v)*18.);
  toned*=fadeSide*(.94+.055*sin(v*8.)+.064*noise(vec2(1.,floor(t*bookSize*288.))));
  toned+=vec3((fib-.5)*.085);
  float sharp=smoothstep(.002,.015,bookSize);
  pages=mix(pages,toned,show*sharp);
  pages*=.95+.05*cos(38.*t)+.1*exp(-pow(abs(v-.44)*3.2,2.0));
  pages+=vec3(.045*noise(vec2(gl_FragCoord.x*.38,gl_FragCoord.y*.13)));
  pages=mix(pages*fade,mix(hue*.89,dark,.54),center);
  pages=mix(pages,mix(coverWidth*hue*.04,hue,.18),smoothstep(.955,.979,v)*show);
  // Turn each cover into a single satin-edged volume. These are not stacks
  // of coins: invented strata would look like an extra quantitative scale.
  float stripLight=exp(-pow(abs((d-.17-.05*t)*10.),2.));
  float seam=min(d,1.-d);
  float bevel=1.-smoothstep(0.,.031+fwidth(d)*.6,seam);
  float satin=.73+.19*sqrt(max(0.,1.-d))-.105*t+.101*glint;
  vec3 plate=hue*satin+(.045*fres+.078*stripLight)*vec3(.98,1.,1.);
  plate+=.048*noise(vec2(floor(u*70.),floor(t*420.)));
  plate=mix(plate,mix(wood,vec3(1.),smoothstep(.48,.67,v)),.34*bevel);
  plate+=hue*.105*smoothstep(.924,1.,t);
  plate+=.042*exp(-47.*min(t,1.-t));
  vec3 cloth=mix(wood,clamp(varnish*.32+.059*hue,0.,1.),.52)+hue*.034;
  // Linen warp varies with the book, not the camera. Filter small books
  // before the weave collapses into stripes.
  vec2 weave=vec2(u*116.,t*bookSize*598.);
  vec2 aa=1.-smoothstep(vec2(.2),vec2(.85),fwidth(weave));
  float fleck=.018*dot(sin(weave*6.283),aa);
  cloth+=vec3(fleck);
  cloth+=mix(hue*vec3(.071,.07,.05),vec3(.02),shine);
  float bound=pow(max(0.,1.-abs(t-.83)),11.);
  cloth=cloth*(.47+.61*fade)+(.031*fres+.038*glint)*hue+.054*hue*bound;
  float bead=1.-smoothstep(.0,.007,min(abs(t-.055),abs(t-.945)));
  cloth+=bead*hue*.39*smoothstep(.038,.09,bookSize);
  float ruled=1.-smoothstep(.0,.5,sin(t*6.283*5.)*.5+.5);
  cloth+=.024*ruled*hue;
  cloth+=vec3(.032*(noise(gl_FragCoord.xy)-.5));
  float ridge=1.-smoothstep(.001,.012,abs(u-.077));
  float gild=1.-smoothstep(.001,.003+fwidth(u),min(abs(u-.055),abs(u-.936)));
  float foil=1.-smoothstep(.001,.004+fwidth(u),min(abs(u-.043),abs(u-.947)));
  vec3 gold=mix(hue,vec3(1.,.981,.90),.66);
  cloth=mix(cloth,cloth*.83+gold*.14,ridge);
  cloth=mix(cloth,gold*(.53+.46*fade),gild*.82+foil*.36);
  float deckle=1.-smoothstep(.0,.018+fwidth(t),abs(t-.988));
  cloth=mix(cloth,hue*.59,deckle*.67);
  vec2 letter=(vec2(u,t)-.5)*max(vec2(1.),vec2(glyphRatio/4.,4./glyphRatio))+.5;
  vec4 glyph=texture2D(stamp,clamp(letter,0.,1.));
  float validLetter=step(0.,min(letter.x,letter.y))*step(max(letter.x,letter.y),1.);
  cloth=mix(cloth,gold*(.83+.18*fade),glyph.a*stampAlpha*validLetter);
  vec3 material=mix(plate,cloth,show);
  material=mix(material,mix(plate*.76,pages,show),side);
  material=mix(material,endpaper,cap);
  float pocket=pow(max(0.,1.-abs(u-lightPos-.15*t)),7.);
  material+=pocket*.168*vec3(1.,.98,.88);
  material+=vec3(.018*(noise(gl_FragCoord.xy)-.5));
  material=mix(material,wood*.8,edge*.75*(1.-cap));
  gl_FragColor=vec4(mix(dark+vec3(.065),material,opacity),1.);
 }`;
 function caption(text,limit){
   const full=text.trim().replace(/\s+/g,' '),chars=[...full];
   if(chars.length<=limit)return full;
   const phrase=full.split(/[（(·|｜：]/u)[0].trim();
   // Don't leave a dangling parenthesis or an isolated punctuation mark.
   if(phrase!==full&&[...phrase].length>=3&&[...phrase].length<limit&&
      M.series.filter(o=>o.name.trim().startsWith(phrase)).length===1)return phrase+'…';
   const head=chars.slice(0,limit-1).join('').replace(/[（(·、|｜， —:：]+$/u,'');
   if(M.series.filter(o=>o.name.startsWith(head)).length>1&&limit>5)return chars.slice(0,limit-3).join('')+'…'+chars.slice(-2).join('');
   return head+'…';
 }
 function stampFor(t){
   const c=document.createElement('canvas');c.width=1024;c.height=256;
   const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
   let px=144;
   const type=()=>ctx.font='600 '+px+'px "PingFang SC","Microsoft YaHei",sans-serif';
   const name=caption(t.name,8);
   type();px=Math.min(px,Math.floor(px*810/ctx.measureText(name).width));type();
   ctx.fillText(name,512,133);
   const tex=keep(new T.CanvasTexture(c));tex.anisotropy=4;
   return tex;
 }
 const stackMirrorShader=`uniform vec3 hue;uniform float alpha;
 void main(){
   float t=clamp(-lp.z,0.,1.);
   float sheen=(.35+.65*cos(5.*lp.x))*.63;
   float side=abs(axis.x);
   vec3 clr=hue*(.25+sheen*.36+side*.59);
   clr+=noise(gl_FragCoord.xy)*.037;
   gl_FragColor=vec4(clr,alpha*pow(1.-t,2.16));
 }`;
 const reflectShader=`uniform sampler2D cover;uniform float alpha;
 void main(){
   float scan=(noise(vec2(st.y*70.,gl_FragCoord.x*.003))-.5)*.018;
   vec2 coord=vec2(clamp(st.x+scan*(1.-st.y),.0,1.),1.-st.y);
   vec3 c=texture2D(cover,coord,clamp(2.+(1.-st.y)*6.,1.,7.)).rgb;
   float drop=pow(smoothstep(.35,1.,st.y),3.);
   gl_FragColor=vec4(c*.68+.04,drop*alpha);
 }`;
 const floorShader=`uniform float gate;uniform float stageZ;uniform float stageX;uniform float gain;
 void main(){
   float r=length(vec2(wp.x/stageX,(wp.z-stageZ)*.64));float shade=smoothstep(5.,32.,r);
   float glow=exp(-abs(wp.x)*.39)*exp(-abs(wp.z-1.)*.09);
   float d=abs(length(vec2(wp.x/stageX,(wp.z+1.2)*.55))-3.35);
   float line=1.-smoothstep(.009,.024+fwidth(d),d);
   float ring=exp(-d*15.)*.13+line*.36;
  float shadow=exp(-abs(wp.x)*.29)*exp(-abs(wp.z-2.)*.56);
   float grain=noise(gl_FragCoord.xy);
   vec3 light=hot*(glow*.11+ring*.9*gate);
   vec3 c=dark+vec3(.016,.019,.026)+light+grain*.013;
   if(dark.r>.62)c=dark*(.957+.026*grain)-.105*shadow+.027*ring;
   else c+=.02*shadow;
   float edge=1.-smoothstep(5.,30.,abs(wp.x));
   gl_FragColor=vec4(c,(1.-shade)*gain*edge);
 }`;
 function mesh(geometry,mat,parent=scene){const obj=new T.Mesh(geometry,mat);parent.add(obj);return obj}
 function makeObjects(){
   scene=new T.Scene();camera=new T.PerspectiveCamera(36,w/h,.025,140);
   const plane=keep(new T.PlaneGeometry(1,1));
   const box=keep(new T.BoxGeometry(1,1,1).translate(0,0,-.5));
   const shape=new T.Shape(),r=.018;
   shape.moveTo(-.5+r,-.5);shape.lineTo(.5-r,-.5);shape.quadraticCurveTo(.5,-.5,.5,-.5+r);
   shape.lineTo(.5,.5-r);shape.quadraticCurveTo(.5,.5,.5-r,.5);
   shape.lineTo(-.5+r,.5);shape.quadraticCurveTo(-.5,.5,-.5,.5-r);
   shape.lineTo(-.5,-.5+r);shape.quadraticCurveTo(-.5,-.5,-.5+r,-.5);
   const rim=keep(new T.ExtrudeGeometry(shape,{depth:.047,bevelEnabled:true,bevelThickness:.0135,bevelSize:.009,bevelSegments:3,curveSegments:3}).translate(0,0,-.054));
   ground=mesh(plane,shader(floorShader,{gate:1,stageZ:1,stageX:1,gain:1},{transparent:true,depthWrite:false,side:T.DoubleSide}));
   ground.scale.set(120,120,1);ground.rotation.x=-pi/2;ground.renderOrder=-10;
   for(const [i,t] of M.series.entries()){
     const image=images[i],tex=keep(new T.Texture(image));tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());tex.needsUpdate=true;
     const parent=new T.Group();scene.add(parent);
     const hue=color(t.g?cold:hot),params={hue,shine:0,tone:1};
     const edge=mesh(rim,shader(rimShader,params),parent);
     const photo=mesh(plane,shader(photoShader,{...params,cover:tex,catchLight:-1}),parent);photo.position.z=.014;
     const reflection=mesh(plane,shader(reflectShader,{cover:tex,alpha:.38},{transparent:true,depthWrite:false,side:T.DoubleSide}));
     const block=mesh(box,shader(sideShader,{hue,cover:tex,stamp:stampFor(t),proportion:.75,ratio:image.naturalWidth/image.naturalHeight,stampAlpha:0,glyphRatio:1,bookSize:0,show:0,shine:t.g?0:1,layers:1,opacity:0,lightPos:-1}));
     const mirror=mesh(box,shader(stackMirrorShader,{hue,alpha:0},{transparent:true,depthWrite:false,side:T.DoubleSide}));
     mirror.visible=false;
     photo.userData.rank=i;block.userData.rank=i;
     objects.push({index:i,t,parent,edge,photo,reflection,block,mirror,aspect:image.naturalWidth/image.naturalHeight});
   }
 }


 // Coordinates below describe end compositions, not per-frame flat animation.
 // They are unprojected into world space exactly once per layout. Between them
 // the lens, object positions and orientations move independently in 3D.
 const rig=(distance,yaw=0,pitch=0,center=V(),height=9)=>({center,q:Q(-pitch,yaw,0),d:distance,span:height});
 const unproject=(x,y,z,R)=>V((x-.5)*R.span*ar*(1-z/R.d),(.5-y)*R.span*(1-z/R.d),z).applyQuaternion(R.q).add(R.center);
 function rect(x,y,z,width,height,aspect,R,yaw=0,pitch=0,roll=0){
  const k=R.span*(1-z/R.d),w0=Math.min(width*ar,height*aspect),h0=w0/aspect;
  const q=R.q.clone().multiply(Q(pitch,yaw,roll));
  return {pos:unproject(x,y,z,R),q,w:k*w0,h:k*h0,x,y,z,vw:w0/ar,vh:h0};
 }
 function grid(count,index,x,y,width,height,ideal,spread=.94){
  const limit=clamp(Math.round(Math.sqrt(count*width*ar/(height*ideal))),1,count),rows=Math.ceil(count/limit);
  // Split, for example, 31 panels into 8/8/8/7 rather than 10/10/10/1.
  const base=Math.floor(count/rows),extra=count%rows,cols=Math.ceil(count/rows),cut=extra*(base+1);
  const iy=index<cut?Math.floor(index/(base+1)):extra+Math.floor((index-cut)/base);
  const ix=index-(iy*base+Math.min(iy,extra)),shown=base+(iy<extra?1:0),dx=width/cols,dy=height/rows;
  return {x:x+dx*(ix-(shown-1)*.5),y:y+dy*(iy-(rows-1)*.5),w:dx*spread,h:dy*spread,col:ix,row:iy,cols,rows};
 }
 function bodyPose(card,depth){
  return {q:card.q.clone(),pos:V(0,0,-card.h*.048).applyQuaternion(card.q).add(card.pos),w:card.w*.96,h:card.h*.96,l:depth};
 }
 function pillar(R,x,base,width,amount,yaw,relief){
   // Local -Z is the measured axis. Turn that axis parallel to the screen.
   // The centre plane of every segment is at z=0, even for unequal rows.
   const q=R.q.clone().multiply(Q(pi/2,yaw));
   return {pos:unproject(x,base,0,R),q,w:width*R.span*ar/Math.cos(yaw),h:relief*R.span,l:Math.max(0,amount)*R.span,x,base,width,height:amount};
 }
 function planLayout(){
  const across=(count,index,x,y,width,height,ideal,spread)=>{
    // Column-major order: prints never trade lateral places while folding.
    const cols=clamp(Math.round(Math.sqrt(count*width*ar/(height*ideal))),1,count);
    const nr=Math.ceil(count/cols),actual=Math.ceil(count/nr),column=Math.floor(index/nr);
    const nThisCol=Math.min(nr,count-column*nr),slot=index%nr,dx=width/actual,dy=height/nr;
    return {x:x+(column-(actual-1)*.5)*dx,y:y+(slot-(nThisCol-1)*.5)*dy,w:dx*spread,h:dy*spread,col:column,row:slot,cols:actual,rows:nr};
  };
  const a=M.a,b=M.b,n=M.n;
  const focusAll=a>5;
  const rail=!portrait&&n>=5&&n<=11&&objects.filter(o=>o.aspect>1.15).length>=n*.6;
  const frame0=rig(14),frame1=rig(6.05,0,0,V(0,-.38,0),9*(6.05/14));
  const frame2=rig(23,.98,.37,V(0,-.05,-.85)),frame3=rig(26,.55,.205,V(0,-.18,-1.26));
  poses=[frame0,frame1,frame2,frame3];
  const wings=portrait?1:2,each=Math.ceil(b/wings),levels=each>=13?3:each>=4?2:1;
  const middle=clamp(.285+.063*Math.max(0,a-2)+(b<8?.071:0),.24,.485);
  const midArea=a===1?.202:middle;
  const place=(groupIndex,j,ratio)=>{
    if(rail){
      // Flat, wide training sheets lost most of their area when placed in
      // a single arc intended for tall posters. Hang them on two rails.
      const front=a>=2&&a<=5?a:Math.floor(n/2),raw=groupIndex?a+j:j;
      const near=raw>=front,num=near?n-front:front,col=near?raw-front:raw;
      const span=near?.934:Math.min(.87,.286*num),dx=span/num,off=dx*(col-(num-1)*.5);
      return rect(.5+off,(near?.708:.413)+.077*off*off,(near?1.75:.1)+Math.abs(off)*3,
        dx*.924,near?.248:.254,ratio,frame0,-off*.98,near?.052:-.013,-off*.032);
    }
    if(a>6&&n>=10){
      // A broad first cohort (e.g. 31 of 32) must not be shrunk into the
      // centre while a lone context card fills half the room.
      const raw=groupIndex?a+j:j,g=grid(n,raw,.5,portrait?.553:.575,.91,portrait?.595:.544,.78,.896);
      const k=(g.x-.5);
      return rect(g.x,g.y+.027*k*k,.2+Math.abs(k)*5.7,g.w,g.h,ratio,frame0,-k*.86,-.01,-k*.016);
    }
    if(!groupIndex){
     if(a===3||a===2){
       const span=portrait?.885:midArea;
       const x=.5+(j-(a-1)/2)*span/a;
       return rect(x,portrait?.524:.533,.09,span/a*.91,portrait?.249:.36,ratio,frame0,(.5-x)*.68,.014,0);
     }
     const panel=grid(a,j,.5,portrait?.521:.55,portrait?.89:midArea,portrait?.238:.352,.79,.94);
     const ang=(.5-panel.x)*.92,alt=panel.row%2;
     return rect(panel.x,panel.y,.04+alt*.06,panel.w,panel.h,ratio,frame0,ang,.012,0);
    }
    if(portrait){
      const up=j%2===0,amount=up?Math.ceil(b/2):Math.floor(b/2);
      const p=grid(amount,Math.floor(j/2),.5,up?.306:.759,.942,.178,.75,.915);
      const d=p.x-.5,smile=.13*d*d;
      return rect(p.x,p.y+(up?-1:1)*smile-.017,2.4+Math.abs(d)*8,p.w,p.h,ratio,frame0,-d*1.17,up?.03:-.03,d*.06);
    }
    const dir=j%2===0?-1:1,k=Math.floor(j/2),sideN=dir===-1?Math.ceil(b/2):Math.floor(b/2);
    const cols=Math.ceil(sideN/levels),col=Math.floor(k/levels),remaining=Math.min(levels,sideN-col*levels),line=k%levels;
    const start=midArea/2+.017,end=.483,frac=cols===1?.5:col/(cols-1);
    const dist=u=>(.67*u+.33*u*u);
    const w0=(end-start)*(dist((col+1)/cols)-dist(col/cols)),x0=start+(end-start)*dist(col/cols)+w0*.5;
    const x=.5+dir*x0,dep=2.0+frac*6.7;
    const rot=-dir*(.815+.498*frac),factor=Math.cos(rot)+Math.abs(x0*9*ar/14*Math.sin(rot));
    const stepH=clamp(w0*.96*ar/(.75*factor)+.017,.108,.64/Math.max(levels,2));
    const y=.55+(line-(remaining-1)*.5)*stepH-.026*Math.sin(frac*pi);
    return rect(x,y,dep,w0*.889/factor,stepH*.902,ratio,frame0,rot,(line-(remaining-1)*.5)*-.04,0);
  };
  const focusPos=(i,ratio)=>{
    if(portrait&&a>=2&&a<=4){
      const slot=.656/a,y=.506+(i-(a-1)/2)*slot;
      const x=.30;
      return rect(x-.025,y,0,.445,slot*.846,ratio,frame1,.095,.012,0);
    }
    if(portrait&&a===1)return rect(.5,.443,0,.81,.446,ratio,frame1,0,.008,0);
    const gap=grid(a,i,.5,portrait?.505:.485,portrait?.91:a===1?.61:clamp(.34*a,.59,.84),portrait?.626:focusAll?.58:.65,.765,.93);
    if(a<=3&&!portrait){
      const heights=.524,limit=.829;
      const widths=objects.slice(0,a).map(o=>o.aspect*heights/ar);
      const sum=widths.reduce((x,y)=>x+y,0),k=Math.min(1,(limit-.036*(a-1))/sum);
      const x=.5-(sum*k+.036*(a-1))*.5+widths.slice(0,i).reduce((x,y)=>x+y,0)*k+.036*i+widths[i]*k*.5;
      return rect(x,.457,0,widths[i]*k,heights,ratio,frame1,(.5-x)*.51,.014,0);
    }
    return rect(gap.x,gap.y,0,gap.w,gap.h,ratio,frame1,(.5-gap.x)*.42,.015,0);
  };
  const rowCount=portrait&&n>9?(n>24?3:2):!portrait&&n>27?2:1;
  const perRow=Math.ceil(n/rowCount);
  const baseFirst=portrait?(rowCount===1?.668:rowCount===2?.425:.326):rowCount===2?.42:.721;
  const area=portrait?(rowCount===1?.375:rowCount===2?.196:.121):rowCount===2?.178:.464;
  const rowStep=portrait?(rowCount===2?.327:.216):.346;
  const scaleInset=M.max>=1e11||D.scale!==undefined||D.digits>0;
  const edge0=Math.max(portrait?.098:.093,scaleInset?Math.min(.245,66/w):Math.min(.13,31/w)),edge1=portrait?.965:.952;
  const pitch=Math.min((edge1-edge0)/perRow,portrait?.24:.134);
  const chartX=.5+(edge0+edge1-1)*.5-pitch*perRow/2;
  const sides=portrait?[.254,.746]:[.367,.623];
  const colW=portrait?.316:.175;
  const common=portrait?.542:.74,rise=portrait?.255:.391;
  layout={a,b,n,sides,colW,common,rise,baseFirst,rowStep,rowCount,area,perRow,pitch,chartX,edge0,edge1};
  for(const o of objects){
    const {index:i,t,aspect:ratio}=o,aa=t.g===0,g=t.g,k=t.local;
    const first=place(g,k,ratio);
    let second;
    if(aa)second=focusPos(k,ratio);
    else if(rail||a>6&&n>=10){
     // The wide wall is not an aisle. Its unselected lower rows travel
     // below the lens instead of crossing, and hiding, selected originals.
     second=rect(first.x,1.38+first.y*.42,.17,first.vw,first.vh,ratio,frame1,(.5-first.x)*.4,.08);
    }else{
     const off=first.x<.5?-1:1;
     // Keep the nearest prints in the aisle until the camera has flown past.
     second={...first,pos:first.pos.clone(),q:first.q.clone()};
     second.pos.x+=off*(portrait?3.15:1.18);
     if(portrait)second.pos.y+=(first.y>.5?1:-1)*2.65;
     else second.pos.z+=Math.abs(first.x-.5)*.46;
    }
    const row=Math.floor(i/perRow),col=i%perRow;
    const x=chartX+(col+.5)*pitch,y=baseFirst+row*rowStep;
    const maxH=portrait?(rowCount===1?.126:rowCount===2?.067:.052):rowCount===1?.126:.085;
    const hh=Math.min(pitch*ar*.887/.744,maxH);
    const card=rect(x,y+.012+hh*.5,.025,pitch*.898,hh,ratio,frame2,.095,.075,0);
    const bar=pillar(frame2,x,y,pitch*.784,M.max>0?t.value/M.max*area:0,.155,Math.min(pitch*ar*.35,.023));
    const len=M.sumMax?t.value/M.sumMax*rise:0,behind=common-(M.sumMax?(M.totals[g]-t.preceding-t.value)/M.sumMax*rise:0);
    const amount=pillar(frame3,sides[g],behind,colW,len,g===0?.249:-.249,portrait?.194:.317);
    let last;
    if(portrait){
      const at=across(M.groupSize[g],k,g?.719:.277,.759,.42,.227,.72,.92);
      last=rect(at.x,at.y,.16+Math.abs(at.x-.5)*.21,at.w,at.h,ratio,frame3,g?-.13:.13,.04,0);
    }else if(aa&&a<=3){
      const groupH=.547,box=groupH/a;
      const cx=.133+(k-(a-1)*.5)*.005;
      last=rect(cx, .555+((k-(a-1)/2)*box),.25+.35*k,.175,box*.902,ratio,frame3,.26,.02,-.022);
    }else{
      const len=M.groupSize[g],p=across(len,k,g?.866:.124,.551,.211,.476,.76,.91);
      const off=(p.x-(g?.869:.125));
      last=rect(p.x,p.y+off*(g?-.22:.22),.22+Math.abs(off)*6,p.w,p.h,ratio,frame3,g?-.44:.44,.028,-off*.12);
    }
    const vid=M.max?t.value/M.max:0;
    o.shots=[first,second,card,last];
    o.strips=[bodyPose(first,.077),bodyPose(second,vid*(focusAll?clamp(3.92/a,.18,.56):1.575)),bar,amount];
    o.row=row;
  }
 }


 function labels(){
   const {a,b,n,sides,colW,common,rise,baseFirst,rowStep,rowCount,area,edge0,edge1,pitch}=layout;
   const tag=(c,s,x,y,width='')=>'<div class="'+c+'" style="left:'+percent(x)+';top:'+percent(y)+';'+(width?'width:'+percent(width):'')+'">'+s+'</div>';
   const title=(heading,subtitle='',over='',hold='')=>'<div class="cs-section '+hold+'">'+(over?'<div class="cs-over cs-type">'+esc(over)+'</div>':'')+'<div class="cs-head">'+heading+'</div>'+(subtitle?'<div class="cs-byline">'+esc(subtitle)+'</div>':'')+'</div>';
   const label=txt=>'<div class="cs-label">'+esc(txt)+'</div>';
   const chapter=(html,c='')=>'<div class="cs-chapter '+c+'">'+html+'</div>';
   const strong=t=>esc(t).replace(/([\d,.]+)(?=\s|条|件|幅|张|个|期|支|款|头|部|组|次|人|册|本|场|$)/g,'<span class="cs-number">$1</span>');
   const brand=briefLabel(),metric=M.measure.endsWith(M.unit)?M.measure:M.measure+'（'+M.unit+'）';
   const zeroN=M.series.filter(t=>t.value===0).length,none=M.max===0;
   const hasTie=!!D.rule.top&&M.a>D.rule.top;
   const limits=M.ambiguous?'有并列，本组按原表顺序取 '+a+' '+M.counter:hasTie?'含并列，共 '+a+' '+M.counter:'';
   const start=chapter(title(strong(M.title),M.byline,brand,'cs-title')+label('点图看原件'),'cs-open');
   let names='';
   for(let j=0;j<a;j++){
     const o=objects[j],v=o.shots[1];
     const side=portrait&&a>1&&a<=4;
     const x=side?.769:v.x;
     const y=side?v.y:portrait?.754:Math.min(.809,v.y+v.vh*.5+.077);
     if(a<=3||portrait&&a===4||(!portrait&&a<=5&&v.y<.7&&objects.slice(0,a).every(t=>Math.abs(t.shots[1].y-v.y)<.05))){
       const width=side?.408:portrait?.89:Math.min(.289,v.vw+.04),value=o.t.display;
       const len=side?8:Math.max(5,Math.min(15,Math.floor(width*w/Math.max(14,w*.0152))));
       const short=caption(o.t.name,len);
       const amount='<b>'+esc(value)+' <small>'+esc(M.unit)+'</small></b>';
       names+=tag('cs-tag cs-index'+(side?' cs-index-side':''),'<span>'+esc(short)+'</span>'+amount,x,y,width);
     }
   }
   const second=chapter(title(strong(M.focus),limits||'')+names+label(metric+(names?'':' · 点图核对')),'cs-focus');
   let ruler='',numberTags='';
   const scale=M.max||1;
   const raw=scale/4,main=Math.pow(10,Math.floor(Math.log10(raw)));
   const unit=(D.scale&&scale/D.scale<=8&&D.scale<=scale?D.scale:[1,2,2.5,5,10].find(e=>e*main>=raw)*main)||1;
   const fmt=t=>t===0?'0':t>=1e12?+(t/1e12).toFixed(3)+'万亿':t>=1e8?+(t/1e8).toFixed(3)+'亿':t>=1e4?+(t/1e4).toFixed(3)+'万':t>=1000?t.toLocaleString('en-US',{maximumFractionDigits:3}):String(+t.toFixed(5));
   for(let row=0;row<rowCount;row++){
     const base=baseFirst+row*rowStep;
     for(let j=0;j<=8&&j*unit<=(M.max||0)*1.008;j++){
       if((rowCount>=3||h<480||unit/scale*area*h<24)&&j%2!==0)continue;
       const pos=base-area*j*unit/scale;
       ruler+='<i class="cs-line" style="left:'+percent(edge0)+';top:'+percent(pos)+';width:'+percent(edge1-edge0)+';opacity:'+(j===0?1:.56)+'"></i>';
       ruler+='<span class="cs-stop" style="left:'+percent(edge0-.009)+';top:'+percent(pos)+'">'+esc(fmt(j*unit))+'</span>';
     }
   }
   const lane=pitch*w;
   let skipped=false;
   if(!none){
    for(const o of objects){
     const item=o.t,bar=o.strips[2],small=bar.height*h<1,low=item.g===1;
     const wide=lane>69&&n<=12,digits=item.display.length;
     const size=clamp(Math.min(wide?w*.019:lane*.43, lane*.86/(Math.max(1,digits)*.62),h*.04),11,31);
     const enough=lane>size*digits*.59+3;
     let amount=item.display;
     if(!enough&&!small){skipped=true;continue}
     if(!enough&&small&&item.value>0)amount='·';
     const y=bar.base-bar.height-(Math.max(11,size)*.79+3)/h;
     numberTags+=tag('cs-tag cs-value'+(low?' cs-rest':'')+(small?' tiny':''),'<b style="font-size:'+size.toFixed(1)+'px">'+esc(amount)+'</b>',bar.x,y);
    }
   }
   const tiny=objects.some(o=>o.t.value>0&&o.strips[2].height*h<1);
   const zero=none?tag('cs-read cs-none',esc(M.measure)+'全部为 0',.5,portrait?.381:.449):'';
   const legend=metric+(tiny?' · 点图查完整数值':skipped?' · 点图查数':'');
   const three=chapter(title(esc(M.depth),M.byline)+zero+numberTags+label(legend),'cs-depth');
   let groupLabels='',reads='';
   const tops=[];
   for(let j=0;j<2;j++){
     const ratio=M.sumMax?M.totals[j]/M.sumMax:0,top=common-rise*ratio;tops[j]=top;
     const cy=portrait?.605:.853;
     const qty=M.groupSize[j],howMany=!M.labels[j].replace(/\s/g,'').includes(qty+M.counter)?'<small>'+qty+' '+esc(M.counter)+'</small>':'';
     const total=j===0?M.format.left:M.format.right,cls='cs-stat '+(j?'cs-rest':'cs-first');
     const sumLabel='<b>'+esc(total)+' <small>'+esc(M.unit)+'</small></b>';
     groupLabels+=tag(cls+' cs-cohort',esc(M.labels[j])+howMany,sides[j],cy,portrait?.458:.25);
     reads+=tag(cls+' cs-total'+(total.length>8?' cs-wide':''),sumLabel,sides[j],top-(portrait?.06:.082),portrait?.448:.246);
   }
   const sl=portrait?.194:.317;
   const limit=Math.max(...tops);
   const gapLeft=sides[0]+colW*.5+sl*Math.sin(.249)*.5/ar;
   const gauge=M.sumMax&&M.sign!==0?'<div class="cs-equal" style="position:absolute;left:'+percent(gapLeft)+';top:'+percent(limit)+';width:'+percent(1-gapLeft*2+(sides[0]+sides[1]-1))+';height:0"></div>':'';
   const least=Math.min(...M.totals),thin=M.sumMax&&least>0&&least/M.sumMax*rise*h<1;
   const nearly=M.sumMax&&M.difference&&Math.abs(M.difference/M.sumMax*rise*h)<1;
   const zeroNames=M.series.filter(t=>t.value===0).map(t=>t.name);
   const nameZero=zeroN===1&&[...zeroNames[0]].length<=9;
   const compareRule=none?metric:thin?metric+' · 两组合计差距较大':nearly?metric+' · 两组合计接近':zeroN?
      (nameZero?metric+' · '+zeroNames[0]+'为零':zeroN+' '+M.counter+'的'+M.measure+'为零'):
      metric;
   const emptyMarks=none?sides.map((x,j)=>tag('cs-stat cs-empty '+(j?'cs-rest':''),'<b>0 <small>'+esc(M.unit)+'</small></b>',x,portrait?.403:.539)).join(''):'';
   const comparison=chapter(groupLabels+emptyMarks+label(compareRule),'cs-both');
   const four=chapter(title(none?'两组的'+esc(M.measure)+'都是零':('哪一组的'+esc(M.measure)+'合计更多？'),M.byline),'cs-merge');
   const conclusion=M.sign===0?esc(M.conclusion):esc(M.conclusion).replace(esc(M.format.delta)+' '+esc(D.resultUnit||M.unit),'<span class="cs-number">'+esc(M.format.delta)+'</span> '+esc(D.resultUnit||M.unit));
   const five=chapter(title(conclusion,M.byline)+(none?'':reads),'cs-result');
   notes.innerHTML=start+second+three+comparison+four+five;
   sections=[...notes.children];
   guide.innerHTML=chapter(ruler)+chapter(gauge);
   measureLines=[...guide.children];
   for(const sect of notes.querySelectorAll('.cs-head')){
    const chars=[...sect.textContent].length;
    if(chars>20)sect.style.fontSize=portrait?'min(5.6vw,3.7vh)':'calc(2.55 * var(--dx))';
    else if(chars>13)sect.style.fontSize=portrait?'min(6.45vw,4vh)':'calc(3.13 * var(--dx))';
   }
   // Shrink only an exceptional numeric string, not every other label.
   for(const v of notes.querySelectorAll('.cs-index b,.cs-total b')){
     let f=parseFloat(getComputedStyle(v).fontSize);
     while(v.scrollWidth>v.clientWidth+1&&f>10){v.style.fontSize=(f-=.75)+'px'}
   }
 }
 function briefLabel(){return stage.dataset.kicker||''}
 const mix=(v,a,b,t)=>v.copy(a).lerp(b,t),qmix=(q,a,b,t)=>q.copy(a).slerp(b,t);
 const lerpSize=(o,a,b,t,depth=false)=>o.scale.set(lerp(a.w,b.w,t),lerp(a.h,b.h,t),depth?(t===1?b.l:lerp(a.l,b.l,t)):lerp(a.h,b.h,t));
 // The print stays outside the sleeve: swing it as a unit, then unfold it at its hinge.
 function unfold(o,t,eye,A,B){
   const {index:i,t:item,parent:face,block,aspect}=o,hero=item.g===0;
   const a=o.shots[1],z=o.shots[2],u=o.strips[1],v=o.strips[2];
   const rest=clamp(item.local/Math.max(1,M.b-1));
   const march=hero?t:ramp(t,.27+rest*.205,.91+rest*.09);
   const move=hero?ramp(t,.31,.963):march;
   const hinge=hero?ramp(t,.32,.834):ramp(march,.16,.92);
   const bend=Math.sin(pi*hinge),swing=hero?(1-ramp(t,.37,.82))*ramp(t,0,.37):Math.sin(pi*march);
   const yaw=hero?lerp((.5-a.x)*(portrait?.495:.51),.095,hinge)-swing*(M.a<=3?.801:.34):-swing*.39+.095*hinge;
   const pitch=hero?lerp(.018,.075,hinge)+swing*.232:.14*swing+.075*hinge;
   let x,y,width,height;
   if(hero){
     const pull=ramp(t,.02,.39);
     const retreat=lerp(1,portrait?.72:.81,pull);
     const expand=portrait?0:M.a>4?.079:.012+.034*item.local;
     const ax=a.x-(portrait?0:pull*(.081-expand));
     x=lerp(ax,z.x,move);
     y=lerp(a.y+.018*pull,z.y,move);
     width=lerp(a.w/A.span*retreat,z.w/B.span,move);
     height=width/aspect;
   }else{
     const from=1.23+rest*.69;
     const travel=1-Math.pow(1-march,1.75);
     x=lerp(from,z.x,travel);
     y=z.y-(1-march)*(.14+.06*(1-rest));
     width=z.w/B.span*(1+1.25*(1-march));
     height=width/aspect;
   }
   const depth=hero?.62*swing:-.58*(1-march);
   const k=eye.span*(1-depth/eye.d);
   face.position.copy(unproject(x,y,depth,eye));
   face.quaternion.copy(eye.q).multiply(Q(pitch,yaw,0));
   face.scale.set(width*k,height*k,height*k);
   if(!hero&&march===0){face.visible=false;block.visible=false;return}
   if(block.visible){
     const rot=ramp(hinge,0,1),wy=lerp(yaw,.155,ramp(hinge,.76,1)),wx=lerp(pitch,pi*.5,rot);
     const span=lerp(width*.96,v.w/B.span,hinge),thick=lerp(height*.96,v.h/B.span,hinge);
     const share=M.max?item.value/M.max:0;
     const want=hero?lerp(u.l/A.span,.38*share,ramp(t,.001,.32)):share*.14;
     block.scale.set(span*k,thick*k,lerp(want,v.height,hinge)*eye.span);
     block.quaternion.copy(eye.q).multiply(Q(wx,wy));
     // Track the long edge of the actual cover, not a centre offset.
     // Keep a hinge in contact during the swing. Only release the book
     // onto its grid position once the footprint of the column is upright.
     const back=V(0,0,1).applyQuaternion(face.quaternion);
     const hingeUp=V(0,1,0).applyQuaternion(face.quaternion);
     const blockTop=V(0,1,0).applyQuaternion(block.quaternion);
     block.position.copy(face.position)
      .addScaledVector(hingeUp,height*.476*k)
      .addScaledVector(back,-k*(height*.056+.007*bend))
      .addScaledVector(blockTop,-thick*.5*k);
     block.position.lerp(v.pos,ramp(hinge,.75,1)*ramp(t,.835,1));
   }
 }
 function gather(o,t,eye,A,B){
   const {t:item,parent:face,block,aspect}=o,left=item.g===0;
   const a=o.shots[2],z=o.shots[3],u=o.strips[2],v=o.strips[3];
   const up=ramp(t,.01,.59),slide=ramp(t,.255,.856),seal=ramp(t,.482,.977);
   const sweep=left?ramp(t,.072,.847):ramp(t,.095,.902);
   if(block.visible){
     const x=lerp(u.x,v.x,slide),y=lerp(u.base,v.base,up);
     block.position.copy(unproject(x,y,0,eye));
     block.quaternion.copy(eye.q).multiply(Q(pi/2,lerp(.155,left?.262:-.262,slide)));
     block.scale.set(lerp(u.w/A.span,v.w/B.span,seal)*eye.span,lerp(u.h/A.span,v.h/B.span,seal)*eye.span,lerp(u.height,v.height,up)*eye.span);
   }
   const wave=Math.sin(sweep*pi);
   const fanning=!left&&!portrait&&M.groupSize[1]>=5&&layout.rowCount===1;
   let xx=lerp(a.x,z.x,sweep),yy=lerp(a.y,z.y,sweep)+(left?.018:.031)*wave;
   if(fanning){
     const sweepX=ramp(t,.215,.87),toTrack=ramp(t,.04,.379),lift=ramp(t,.445,.914);
     xx=lerp(a.x,z.x,sweepX);
     const rail=.809+(z.y-.552)*.549;
     yy=lerp(lerp(a.y,rail,toTrack),z.y,lift);
   }
   const order=item.local/Math.max(M.groupSize[item.g]-1,1);
   const depth=lerp(a.z,z.z,sweep)+wave*(left?1.22:.96-order*.34);
   const k=eye.span*(1-depth/eye.d);
   const width=lerp(a.w/(A.span*(1-a.z/A.d)),z.w/(B.span*(1-z.z/B.d)),ramp(sweep,.18,1))*k*(1-(fanning?.204:left?.12:.11)*wave);
   face.position.copy(unproject(xx,yy,depth,eye));
   face.quaternion.copy(eye.q).multiply(Q(.075,.095)).slerp(z.q.clone().premultiply(B.q.clone().invert()).premultiply(eye.q),sweep);
   face.rotateY((left?.36:-.46)*wave);
   face.scale.set(width,width/aspect,width/aspect);
 }
 function render(v,settled=false,entrance=1){
   if(disposed||broken||!renderer||!w||!h||!objects.length)return;
   const stageIdx=clamp(Math.floor(v),0,2),b=stageIdx+1,t=clamp(v-stageIdx);
   const A=poses[stageIdx],B=poses[b],swim=Math.sin(pi*t);
   value=v;
   const flight=stageIdx===0,orbit=stageIdx===1,stack=stageIdx===2;
   const pos=new T.Vector3(),landing=1-entrance;
   const spread=lerp(A.span,B.span,t),dist=lerp(A.d,B.d,t);
   const camQ=Q();qmix(camQ,A.q,B.q,t);
   camera.quaternion.copy(camQ);
   camera.position.set(0,0,dist+landing*1.17).applyQuaternion(camQ).add(mix(pos,A.center,B.center,t));
   if(flight){
     camera.position.x+=swim*(.42-.74*t)-landing*.55;
     camera.position.y+=swim*.097+landing*.76;
     camera.rotateZ(-.028*swim+.028*landing);
   }else if(orbit){
     camera.rotateZ(-.036*swim);camera.position.y+=.415*swim;
   }else{camera.rotateZ(.022*swim)}
   camera.fov=2*Math.atan(spread/(2*dist))*180/pi;camera.aspect=ar;camera.updateProjectionMatrix();camera.updateMatrixWorld();
   const eye={q:camQ,center:mix(V(),A.center,B.center,t),span:spread,d:dist};
   const ortho=ramp(v,1.57,1.97);
   if(ortho>0){
     const lens=camera.projectionMatrix.elements;
     lens[10]=lerp(lens[10],-2*dist/(camera.far-camera.near),ortho);
     lens[14]=lerp(lens[14],-dist*(camera.far+camera.near)/(camera.far-camera.near),ortho);
     lens[11]=-(1-ortho);lens[15]=dist*ortho;camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
   }
   const expo=ramp(v,.15,.8),deep=ramp(v,1.02,1.85),close=ramp(v,2.12,2.92);
   const deckoff=1-ramp(v,1,1.49);
   ground.visible=deckoff>.002;
   ground.position.y=lerp(portrait?-4.02:-3.27,-1.64,expo);
   ground.material.uniforms.gain.value=deckoff*.85;
   ground.material.uniforms.gate.value=portrait?.10:.32;
   ground.material.uniforms.stageX.value=1.05;
   const pick=pointed>=0?pointed:roving;
   for(const o of objects){
     const a=o.shots[stageIdx],z=o.shots[b],aa=o.strips[stageIdx],zz=o.strips[b],j=o.index;
     const tile=o.parent,block=o.block,hero=o.t.g===0;
     // On the two orbiting moves, the hinge / assembly routines place
     // meshes in world space. This path is only for the aisle and end stops.
     const movingObjects=!flight&&t>0&&t<1;
     tile.visible=hero||v!==1;
     if(!movingObjects){
       mix(tile.position,a.pos,z.pos,t);qmix(tile.quaternion,a.q,z.q,t);lerpSize(tile,a,z,t);
     }
     const measured=o.t.value>0;
     block.visible=tile.visible&&measured&&(v>.12||hero)&&entrance>=.999;
     if(orbit&&movingObjects)unfold(o,t,eye,A,B);
     if(stack&&movingObjects)gather(o,t,eye,A,B);
     if(entrance<1){
      const p=1-ramp(entrance,.018+.115*(Math.sin(j*88.85)*.5+.5),.85+.15*(j%5)/4);
      const zone=Math.abs(a.x-.5)*2,dir=Math.sign(a.x-.5);
      const dep=a.z-p*(hero?3.45:1.36+zone*(j%3)*.81);
      const center=camera.position.clone().addScaledVector(V(0,0,-1).applyQuaternion(camera.quaternion),dist);
      const rigIn={q:camera.quaternion,d:dist,span:spread,center};
      const destX=a.x+dir*p*(portrait?.005:.011),destY=a.y+p*(a.y<.49?-.043:.054);
      tile.position.copy(unproject(destX,destY,dep,rigIn));
      tile.rotateY(p*(hero?dir*.18:dir*.198));tile.rotateZ(-p*dir*.032);
     }
     const shift=pick===j&&!anim;
     if(shift&&v<1.99)tile.scale.multiplyScalar(1.028);
     const tone=hero?1:(1-.35*ramp(v,0,.78)*(1-deep))*(1-close*.07);
     const fade=1-ramp(landing,.49,1)*.43;
     o.edge.material.uniforms.shine.value=o.photo.material.uniforms.shine.value=hero?clamp(.19+expo):.055;
     o.edge.material.uniforms.tone.value=fade*(shift?1.48:1);
     o.photo.material.uniforms.tone.value=tone*fade*(shift?1.036:pick>=0?.61:1);
     o.photo.material.uniforms.catchLight.value=landing>0?entrance*2.25-.49:t*2.2-.48;
     const up=V(0,1,0).applyQuaternion(tile.quaternion);
     const refl=o.reflection,showR=tile.visible&&((v<1.55&&(hero||o.shots[0].y>.565))||(v>1.92&&v<2.1));
     refl.visible=showR;
     if(showR){
       refl.scale.copy(tile.scale);refl.quaternion.copy(tile.quaternion);
       refl.position.copy(tile.position).addScaledVector(up,-tile.scale.y*1.047);
       refl.position.addScaledVector(V(0,0,1).applyQuaternion(tile.quaternion),-.02);
       refl.material.uniforms.alpha.value=fade*(hero?(paper?.15:.275):.185)*(v<1.55?1-ramp(v,1,1.55):(1-ramp(Math.abs(v-2),0,.1))*.67);
     }
     if(block.visible){
       if(!movingObjects){
         mix(block.position,aa.pos,zz.pos,t);qmix(block.quaternion,aa.q,zz.q,t);lerpSize(block,aa,zz,t,true);
         if(flight)block.position.copy(tile.position).addScaledVector(V(0,0,1).applyQuaternion(tile.quaternion),-tile.scale.y*.047);
       }
       const uniforms=block.material.uniforms;
       uniforms.opacity.value=clamp((hero?.26:.17)+ramp(v,.98,1.38)*.86)*(pick>=0&&!shift?.62:1);
       uniforms.show.value=close;
       uniforms.bookSize.value=o.strips[3].height;
       uniforms.stampAlpha.value=ramp(o.strips[3].height*h,16,26);
       uniforms.lightPos.value=shift?.51:-1+t*3;
       uniforms.layers.value=Math.max(1,lerp(84*o.t.value/(M.max||1),120*o.t.value/(M.sumMax||1),close));
     }
     if(orbit&&t>0&&t<.95)refl.visible=false;
     if(stack&&block.visible){
        // The cap of a subpixel stack must not draw as a full book.
        const sum=M.sumMax?M.totals[o.t.g]/M.sumMax:0;
        const pitch=(portrait?.174:.156)*ramp(t,.635,.967)*ramp(sum,.01,.24);
        const yaw=(o.t.g===0?.249:-.249);
        if(t>.63){
          block.quaternion.copy(eye.q).multiply(Q(pitch)).multiply(Q(pi/2,lerp(.155,yaw,ramp(t,.23,.805))));
          const v=o.strips[3],bt=v.base,layer=v.height;
          block.position.copy(unproject(lerp(o.strips[2].x,v.x,ramp(t,.255,.856)),bt,0,eye));
          block.position.addScaledVector(V(0,0,1).applyQuaternion(eye.q),(layout.common-bt)*eye.span*Math.tan(pitch));
          block.scale.z=layer*eye.span/Math.cos(pitch);
        }
     }
     if(block.visible){
       block.material.uniforms.glyphRatio.value=block.scale.x/Math.max(.00001,block.scale.z);
       block.material.uniforms.proportion.value=block.scale.x/Math.max(.00001,block.scale.y);
     }
     const mirror=o.mirror;
     const relative=M.sumMax?M.totals[o.t.g]/M.sumMax:0;
     mirror.visible=!!(block.visible&&v>2.85&&relative>.008&&Math.abs(o.strips[3].base-layout.common)<.00000001);
     if(mirror.visible){
       mirror.position.copy(block.position);mirror.quaternion.copy(block.quaternion);mirror.rotateX(pi);
       mirror.scale.set(block.scale.x,block.scale.y,eye.span*Math.min(layout.rise*relative*.35,portrait?.047:.079));
       mirror.material.uniforms.alpha.value=ramp(v,2.855,3)*.31;
     }
   }
   const a0=(1-ramp(v,.075,.41))*(.72+.28*ramp(entrance,.18,.94)),a1=ramp(v,.759,.973)*(1-ramp(v,1.042,1.23)),a2=ramp(v,1.81,1.99)*(1-ramp(v,2,2.22));
   const present=ramp(v,2.81,2.991),result=ramp(v,3.26,3.96);
   const op=[a0,a1,a2,present,present*(1-ramp(v,3,3.24)),result];
   for(let i=0;i<sections.length;i++){
     const elem=sections[i];elem.style.opacity=op[i];elem.style.visibility=op[i]<.002?'hidden':'visible';
   }
   guide.style.visibility=a2>0||present>0?'visible':'hidden';
   floor.style.opacity=ramp(v,2.41,2.991);
   const g0=M.sumMax?ramp(M.totals[0]/M.sumMax,.009,.29):0,g1=M.sumMax?ramp(M.totals[1]/M.sumMax,.009,.29):0;
   floor.style.setProperty('--ground-a',g0*(paper?.21:.52));
   floor.style.setProperty('--ground-b',g1*(paper?.21:.52));
   measureLines[0].style.opacity=a2;measureLines[1].style.opacity=present;
   renderer.render(scene,camera);pass++;
   if(stage.dataset.shader&&!broken){recover('暂时无法绘制三维画面。');return}
   if(settled)xEpoch=pass;
 }


 function resize(){
   if(disposed||broken)return;
   const rect=stage.getBoundingClientRect();
   if(!rect.width||!rect.height)return;
   if(objects.length&&Math.abs(rect.width-w)<.1&&Math.abs(rect.height-h)<.1&&renderer&&Math.abs(renderer.getPixelRatio()-Math.max(.65,Math.min(devicePixelRatio||1,2,Math.sqrt(4300000/(w*h)))))<.001)return;
   w=rect.width;h=rect.height;ar=w/h;portrait=ar<=1;
   if(renderer){
     renderer.setPixelRatio(Math.max(.65,Math.min(devicePixelRatio||1,2,Math.sqrt(4300000/(w*h)))));
     renderer.setSize(w,h,false);
     if(objects.length){planLayout();labels();render(value,!anim);hideDetail()}
   }
 }
 function hideDetail(){
   const last=pointed;pointed=-1;roving=-1;tip.classList.remove('show');tip.hidden=true;
   if(last>=0&&!anim&&ready&&!disposed&&!broken)render(value,true);
 }
 function getPoint(o){
   const mid=o.parent.position.clone().project(camera);return [(mid.x+1)*w/2,(1-mid.y)*h/2];
 }
 function getIndex(e){
   if(disposed||broken||!ready||anim||!e.target.closest('canvas'))return -1;
   const r=canvas.getBoundingClientRect(),xy=new T.Vector2(2*(e.clientX-r.left)/w-1,1-2*(e.clientY-r.top)/h);
   // The measuring pose has parallel rays. Raycaster.setFromCamera assumes
   // perspective from the class alone; unproject both clip planes instead.
   const near=V(xy.x,xy.y,-1).unproject(camera),far=V(xy.x,xy.y,1).unproject(camera);
   const ray=new T.Raycaster(near,far.sub(near).normalize());
   const found=ray.intersectObjects(objects.filter(o=>o.parent.visible).flatMap(o=>[o.photo,...(o.block.visible?[o.block]:[])]),false)[0];
   return found?.object?.userData.rank??-1;
 }
 function inspect(j,keyboard=false){
   if(!ready||broken||anim||j<0){hideDetail();return}
   if(pointed===j||original.open)return;
   pointed=j;roving=keyboard?j:-1;
   const o=objects[j],t=o.t;
   const xy=getPoint(o);
   tip.dataset.group=String(t.g);
   tip.innerHTML='<img alt="" src="'+D.items[t.index].cover+'"><div>'+esc(t.name)+'<small>'+esc(M.labels[t.g])+(t.date?' · '+esc(t.date):'')+'</small><b>'+esc(t.display+' '+M.unit)+'</b><small>'+(keyboard?'按回车看原图':'点击看原图')+'</small></div>';
   tip.hidden=false;tip.classList.add('show');
   const box=tip.getBoundingClientRect();
   tip.style.left=clamp(xy[0]-box.width*.5,10,w-box.width-10)+'px';
   tip.style.top=clamp(xy[1]>h*.53?xy[1]-box.height-o.shots[Math.min(target,3)].vh*h*.5-11:xy[1]+o.shots[Math.min(target,3)].vh*h*.5+11,10,h-box.height-15)+'px';
   render(value,true);
 }
 listen(canvas,'pointermove',e=>{
   if(e.pointerType==='touch'||pressed||!ready||anim||original.open)return;
   const hit=getIndex(e);canvas.style.cursor=hit>=0?'zoom-in':'';if(hit===pointed)return;
   if(hit>=0)inspect(hit);else hideDetail();
 });
 listen(canvas,'pointerleave',e=>{if(!original.open&&e.pointerType!=='touch'&&pointed>=0)hideDetail()});
 // Complete selection on click, not pointerup: the compatibility click after a
 // touch can otherwise land on the newly opened original and zoom it twice.
 let candidate=-1;
 listen(canvas,'pointerdown',e=>{candidate=-1;if(e.isPrimary&&e.button===0)pressed=[e.clientX,e.clientY]});
 listen(canvas,'pointercancel',()=>{pressed=null;candidate=-1});
 listen(canvas,'pointerup',e=>{
   if(!pressed)return;
   const dist=Math.hypot(e.clientX-pressed[0],e.clientY-pressed[1]);pressed=null;
   if(dist>10||!ready||anim)return;
   candidate=getIndex(e);
   if(candidate<0)hideDetail();
 });
 listen(canvas,'click',()=>{
   const j=candidate;candidate=-1;
   if(j>=0)openOriginal(j);
 });
 function key(k){
   if(original.open){
     if(k==='Escape'){closeOriginal();return true}
     if(['ArrowDown','ArrowRight','PageDown','ArrowLeft','ArrowUp','PageUp','Home','End',' '].includes(k)){
       if(!enlarged||k==='Home'||k==='End')openOriginal(k==='Home'?0:k==='End'?M.n-1:(selected+(['ArrowLeft','ArrowUp','PageUp'].includes(k)?-1:1)+M.n)%M.n);
       else original.querySelector('.cs-proof-media').scrollBy({top:k==='ArrowUp'||k==='PageUp'?-115:k==='ArrowLeft'||k==='ArrowRight'?0:115,left:k==='ArrowLeft'?-115:k==='ArrowRight'?115:0});
       return true
     }
     if(k==='+'||k==='-'||k==='='){magnify();return true}
     return false;
   }
   if(k==='Enter'&&pointed>=0&&!(document.activeElement?.matches('button'))){openOriginal(pointed);return true}
   if(k==='Escape'&&pointed>=0){hideDetail();return true}
   if((k==='ArrowDown'||k==='ArrowUp')&&ready&&!broken&&!anim){
     const start=target===1?M.a:M.n,j=pointed<0?(k==='ArrowUp'?start-1:0):(pointed+(k==='ArrowUp'?-1:1)+start)%start;
     canvas.focus({preventScroll:true});inspect(j,true);return true;
   }
   return false;
 }
 function go(s,instant=false){
   if(disposed||!Number.isInteger(s)||s<0||s>M.steps.length-1)return;
   if(original.open)closeOriginal();hideDetail();target=s;pulse();controls(false);fromIntro=false;
   if(!ready)return;
   if(broken){value=target;recoveryPlate();return}
   cancelAnimationFrame(anim);anim=0;
   if(instant||reduce()||Math.abs(value-s)<.00045){value=s;render(s,true);return}
   const start=value,to=s,span=Math.abs(to-start);
   const d=times[clamp(Math.floor(Math.min(start,to)+1e-4),0,times.length-1)];
   const travel=clamp(d*Math.pow(span,.61),240,span>1.12?3400:3200);
   const t0=performance.now();
   function tick(now){
     if(disposed||broken)return;
     const t=clamp((now-t0)/travel);
     if(t===1){anim=0;render(to,true);return}
     const side=Math.min(start,to)>=.999&&Math.min(start,to)<2;
     const shape=side?.22*ease(t)+.44*smooth(t)+.34*t:.37*ease(t)+.63*smooth(t);
     render(lerp(start,to,shape));anim=requestAnimationFrame(tick);
   }
   anim=requestAnimationFrame(tick);
 }
 function settle(){if(disposed)return;fromIntro=false;cancelAnimationFrame(anim);anim=0;value=target;if(ready&&!broken)render(target,true)}
 function state(){
   return {ready,mode:broken?'readout':'webgl',step:target,progress:f(value),moving:!!anim,renderCount:pass,settledFrame:xEpoch,
   size:[w,h],focus:pointed,original:selected,magnified:enlarged,bad:[...bad],totals:M.totals,difference:M.difference,
   camera:camera&&{position:camera.position.toArray().map(f),rotation:camera.quaternion.toArray().map(f),fov:f(camera.fov)},
   items:objects.map(o=>{const t=o.t,axis=V(0,0,-o.block.scale.z).applyQuaternion(o.block.quaternion).add(o.block.position);
      const proj=v=>{const v0=v.clone().project(camera);return [f((v0.x+1)/2),f((1-v0.y)/2),f(v0.z)]};
      return {id:t.id,group:t.g,value:t.value,shown:o.parent.visible,position:proj(o.parent.position),depth:o.block.visible?f(o.block.scale.z):0,anchor:proj(o.block.position),end:proj(axis),
       aspect:f(o.aspect),mesh:o.photo.id,size:[f(o.parent.scale.x),f(o.parent.scale.y)],corners:[[-.5,.5],[.5,.5],[.5,-.5],[-.5,-.5]].map(([x,y])=>proj(o.photo.localToWorld(V(x,y,0))))};
   })};
 }
 function dispose(){
   if(disposed)return;if(original.open)original.close();disposed=true;cancelAnimationFrame(anim);anim=0;clearTimeout(fadeTimer);observer?.disconnect();binds.abort();
   root.removeAttribute('data-room-controls');delete stage.dataset.kicker;delete stage.dataset.flat;delete stage.dataset.roomInks;delete stage.dataset.roomStep;delete stage.dataset.hasZero;delete stage.dataset.longLabel;delete stage.dataset.renderError;delete stage.dataset.shader;for(const name of ['bb','fg','hot','cold'])stage.style.removeProperty('--'+name);
   for(const res of owned)res.dispose();owned.clear();
   if(renderer){renderer.dispose();renderer.forceContextLoss()}
   objects=[];scene?.clear();images=[];
 }
 pulse();
 listen(canvas,'webglcontextlost',e=>{e.preventDefault();if(!disposed)recover('三维显示已中断。')});
 async function setup(){
   resize();
   try{
    images=await Promise.all(M.series.map(t=>new Promise(resolve=>{
      const pic=new Image();pic.decoding='async';pic.onload=()=>resolve(pic);pic.onerror=()=>{bad.add(t.id);resolve(null)};
      pic.src=D.items[t.index].cover;
    })));
    if(disposed)return;
    if(bad.size){recover('有图片无法显示，数值按原表列出。');return}
    renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:false});
    renderer.debug.onShaderError=(gl,program,vs,fs)=>{stage.dataset.shader=String(gl.getShaderInfoLog(fs)||gl.getShaderInfoLog(vs)||gl.getProgramInfoLog(program)).slice(0,380)};
    renderer.setClearColor(0,0);
    resize();makeObjects();planLayout();labels();
    observer=new ResizeObserver(()=>resize());observer.observe(stage);
    ready=true;$('.cs-loading')?.remove();value=target;
    if(fromIntro&&target===0&&!reduce()){
     const t=performance.now();
     function enter(now){
      if(disposed||broken)return;
      const u=clamp((now-t)/1840);
      if(u===1){anim=0;fromIntro=false;render(0,true);return}
      render(0,false,1-(1-u)**1.82);anim=requestAnimationFrame(enter);
     }
     render(0,false,.005);anim=requestAnimationFrame(enter);
    }else render(target,true);
   }catch(err){if(!disposed){recover('当前无法显示三维画面。');stage.dataset.renderError=String(err?.message||err).slice(0,120)}}
 }
 setup();
 return {go,key,dispose,settle,state,get ready(){return ready},get moving(){return !!anim}};
}
