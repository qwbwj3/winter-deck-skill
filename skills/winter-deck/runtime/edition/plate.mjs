// Orthographic drawing adapter shared by the sample renderer and the locked deck.
// Models own the data, camera stops and the actual geometry. The adapter owns ink.
export function drawPlate(svg,study,kind,t,style,hero=false,small=false,angle=[0,0]){
  const clamp=(n,l,h)=>Math.max(l,Math.min(n,h)),rad=Math.PI/180;
  const round=x=>+x.toFixed(2),safe=s=>String(s).replace(/[<>&"']/g,k=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[k]));
  const last=study.stops.length-1;
  const index=clamp(Math.floor(t),0,last-1),p=clamp(t-index,0,1);
  const cam=i=>({target:[0,0,0],zoom:1,...study.stops[i].camera});
  const a=cam(index),b=cam(index+1),mix=(x,y)=>x+(y-x)*p;
  const camera={target:a.target.map((v,k)=>mix(v,b.target[k])),zoom:mix(a.zoom,b.zoom),
    yaw:a.yaw+(((b.yaw-a.yaw+540)%360)-180)*p+angle[0],pitch:clamp(mix(a.pitch,b.pitch)+angle[1],-90,90)};
  // The cover omits the side ledger. Recentre the physical subject instead
  // of leaving invisible labels to eat half of its illustration.
  if(hero&&['helix','clocks','pareto','window','timefold'].includes(kind))camera.target=[0,0,0];
  const sy=Math.sin(camera.yaw*rad),cy=Math.cos(camera.yaw*rad),sp=Math.sin(camera.pitch*rad),cp=Math.cos(camera.pitch*rad),u=79*camera.zoom;
  const project=q=>{
    const x=q[0]-camera.target[0],y=q[1]-camera.target[1],z=q[2]-camera.target[2],d=x*sy+z*cy;
    return [480+u*(x*cy-z*sy),280-u*(y*cp-d*sp),y*sp+d*cp];
  };
  const night=style==='scope',cut=style==='block';
  const palette=night?['#a0e8e4','#549dac','#356d82','#62d4d4','#2b92a2','#1c6279','#42b8bc','#197887','#145268','#308994','#276577','#155566','#ffb158','#cd6c31','#ff8d30']
    :cut?['#89a4ff','#546ede','#2b54c9','#557fff','#294dd3','#2442af','#204de4','#1638b0','#162b82','#1135a5','#0c2883','#102261','#ff673d','#cf361e','#f84921']
    :['#a1ac9e','#707f79','#40554f','#81928a','#455f5a','#273d3c','#526e68','#263d3a','#102521','#41534e','#203633','#172422','#ea5838','#ac3024','#d6351b'];
  const keys=['#83a4b5','#5c7f92','#3f6275','#5a8ba6','#3c6b86','#295069','#377094','#245373','#1a3f59','#2b617d','#1d4961','#15364a','#d96034','#b0431f','#e65d2e'];
  const map=kind==='helix'?Object.fromEntries(keys.map((k,i)=>[k,palette[i]])):{};
  Object.assign(map,night?{
    '#d4e6e6':'url(#ocean)','#9bbdb0':'#2d6471','#90acac':'#85b8ba','#638f91':'#a9ded6',
    '#164e51':'#9af4e1','#65908b':'#539aaf','#e69239':'#ffb158','#e4bc76':'#c99656',
    '#134c51':'#7af2d6','#527fa1':'#7ab6ff','#86843a':'#dadb72','#ae663b':'#ffb673','#654c79':'#ce9aee',
    '#fcf6e4':'#052030','#fff8e8':'#071e28','#f9f6ee':'#061d23','#fff9ea':'#052030'
  }:cut?{'#d4e6e6':'url(#ocean)','#9bbdb0':'#749aff','#164e51':'#183ada','#65908b':'#637fe4','#e69239':'#ff522b','#e4bc76':'#ffac61','#bd421e':'#e13713'}:{'#d4e6e6':'url(#ocean)','#9bbdb0':'#7fa09a'});
  const ink=(c,text=false)=>{
    if(!c||c==='none')return 'none';
    if(map[c])return map[c];
    if(kind==='clearance'&&night){
      const metal={'#d15738':'#ff9155','#9d3829':'#aa452d','#ad422d':'#c05838','#843024':'#783222','#723325':'#7e2e23','#dd7150':'#f88953','#963e2d':'#68261d','#6c8990':'#5d99af','#46636e':'#2f6074','#516e78':'#3b6d86','#3e555e':'#214955','#334d55':'#203e50','#94acaf':'#a3d7df','#47646c':'#305463','#ffcc9f':'#ffd2a2','#c2dce1':'#d3f7fa','#ed8657':'#ed8657','#80a5ac':'#80a5ac','#ac2632':'#ff4940','#324e56':'#d5eeee'};
      if(metal[c])return metal[c]
    }
    if(kind==='packing'&&night){
      const match={'#e58772':'#fa764e','#dc8f73':'#d86343','#e59b82':'#ff9f79','#962d24':'#70271f','#9d352c':text?'#ffbe8a':'#ffcc96','#176452':'#a2ffcb','#3a5a61':'#c8dce1','#344c4b':'#f2f6ed','#243e40':'#0b363f','#2f4448':'#12313a','#ccdad7':'#bedcd9','#8d9b9f':'#80abad','#513723':'#573323'};
      if(match[c])return match[c]
    }
    if(!/^#[\da-f]{6}$/i.test(c)||!night)return c;
    const n=parseInt(c.slice(1),16),r=n>>16,g=(n>>8)&255,b=n&255;
    if(r-g>44&&r-b>42)return kind==='packing'?'#ff856d':text?'#ffbc74':'#ff964c';
    if(text)return g-r>40?'#96efda':'#d5eeee';
    if(b-r>=38&&kind==='globe')return '#88c5ff';
    if(r+g+b>635)return '#6b9ca4';
    return 'rgb('+[r,g,b].map((x,i)=>Math.round([50,94,103][i]+x*.59)).join(',')+')';
  };
  const pieces=[],add=(depth,o,html)=>pieces.push([o.layer??0,depth,html]);
  const attrs=o=>(o.opacity!=null?' opacity="'+round(o.opacity)+'"':'')+(o.dash?' stroke-dasharray="'+safe(o.dash)+'"':'');
  function shape(pp,f,s,w,o,face){
    if(!pp.length||o.opacity<=0)return;
    const pts=pp.map(project),z=pts.reduce((v,q)=>v+q[2],0)/pp.length;
    const points=pts.map(q=>round(q[0])+','+round(q[1])).join(' ');
    const width=(face?o.strokeWidth??.85:w)*(small&&!face?1.35:1);
    add(z,o,'<'+(face?'polygon':'polyline')+' points="'+points+'" stroke="'+ink(s)+'" fill="'+ink(f)+'" stroke-width="'+round(width)+'"'+attrs(o)+'/>');
  }
  const api={project,camera,
    face:(pp,f,s='none',o={})=>shape(pp,f,s,1,o,true),
    line:(pp,c,w=1,o={})=>shape(pp,'none',c,w,o,false),
    dot(v,c,r=3,o={}){if(o.opacity<=0)return;const q=project(v);add(q[2],o,'<circle cx="'+round(q[0])+'" cy="'+round(q[1])+'" r="'+round(r*(small?1.18:1))+'" fill="'+ink(c)+'"'+attrs(o)+'/>')},
    label(v,s,o={}){
      if(hero||o.opacity<=.005)return;
      const q=project(v),font=Math.max(o.size||16,small?25:18);
      add(q[2],{layer:o.layer??2},'<text x="'+round(q[0]+(o.dx||0))+'" y="'+round(q[1]+(o.dy||0))+'" text-anchor="'+safe(o.anchor||'middle')+'" font-weight="'+safe(o.weight||620)+'" font-size="'+font+'" fill="'+ink(o.color||'#1d2f2a',true)+'"'+attrs(o)+'>'+safe(s)+'</text>');
    }};
  const annotations=[];
  api.mark=study.lettering?.({project,style,hero,small,width:Number(svg.getAttribute?.('viewBox')?.split(/\s+/)[2])||960,put:v=>annotations.push(v)});
  study.draw(api,Math.round(t),t);
  pieces.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const colors=night?['#164958','#062735','#051a26']:cut?['#ecf5ff','#d3e2ff','#c8d3f2']:['#f8f7eb','#dfebe1','#c1d2c9'];
  const defs=kind==='globe'?'<defs><radialGradient id="ocean" cx="37%" cy="28%" r="78%">'+colors.map((c,i)=>'<stop offset="'+[0,.62,1][i]+'" stop-color="'+c+'"/>').join('')+'</radialGradient></defs>':'';
  svg.innerHTML=(study.finish?'<defs>'+study.finish(style)+'</defs>':'')+defs+'<g stroke-linecap="round" stroke-linejoin="round">'+pieces.map(q=>q[2]).join('')+'</g><g class="model-ink">'+annotations.join('')+'</g>';
  svg.dataset.t=t.toFixed(4);svg.dataset.view=[camera.yaw,camera.pitch,camera.zoom].map(round).join(',');
  return camera;
}
