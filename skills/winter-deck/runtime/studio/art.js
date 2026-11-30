/* Winter Studio. Original procedural artwork; no external fonts, textures or libraries.
   References: Motion layout animations (keep the physical object across states), Codrops'
   Atmospheric Depth Gallery (depth as sequence). No source or media copied. */
(() => {
  'use strict';
  const NS='http://www.w3.org/2000/svg', TAU=Math.PI*2, state=new WeakMap(), clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const id=(n)=>String(n+1).padStart(2,'0'), curve=n=>Math.round(n*100)/100;
  function el(tag,cls,text){const x=document.createElement(tag);if(cls)x.className=cls;if(text!=null)x.textContent=text;return x;}
  function svg(tag,attrs,par){const x=document.createElementNS(NS,tag);Object.entries(attrs||{}).forEach(([k,v])=>x.setAttribute(k,String(v)));if(par)par.append(x);return x;}
  const points=(pts)=>pts.map(p=>p.map(curve).join(',')).join(' ');
  const path=(p,col,width,g,dash)=>svg('polyline',{points:points(p),fill:'none',stroke:col,'stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round',...(dash?{'stroke-dasharray':dash}:{})},g);
  const poly=(p,fill,stroke,width,g)=>svg('polygon',{points:points(p),fill,stroke,'stroke-width':width,'stroke-linejoin':'round'},g);
  const line=(a,b,col,w,g,dash)=>path([a,b],col,w,g,dash);
  const label=(g,x,y,t,color,size=11)=>{const n=svg('text',{x,y,fill:color,'font-size':size,'font-family':'ui-monospace, Menlo, monospace','letter-spacing':'1.4'},g);n.textContent=t;return n;};
  const light=(a,b,t)=>'rgb('+a.map((x,i)=>Math.round(x+(b[i]-x)*clamp(t,0,1))).join(',')+')';
  const RIBS={folio:58,module:38,lens:72};
  const palettes={
    'object-theatre':{ink:'#f6f4ec',muted:'#9b9ca3',accent:'#efbf81',edge:'#a6a6b7',dark:'#171820',light:'#e1d6be'},
    'field-notes':{ink:'#29251f',muted:'#776e5f',accent:'#a43e2f',edge:'#746f62',dark:'#3b3630',light:'#f2e7d1'},
    'signal-room':{ink:'#e8eef0',muted:'#92a7b7',accent:'#f5a269',edge:'#8ba5bf',dark:'#162b3b',light:'#b5cbd8'}
  };
  // Keep real Chinese words (e.g. 完成, 套准) together when the narrow direction wraps.
  // Newlines supplied by the presenter remain hard breaks; Latin transcriptions remain wrappable.
  function setTitle(node,text){
    if(!globalThis.Intl?.Segmenter||!/[\u3400-\u9fff]/.test(text)){node.textContent=text;return;}
    const split=new Intl.Segmenter('zh',{granularity:'word'});
    text.split('\n').forEach((part,i)=>{if(i)node.append(document.createElement('br'));
      let previous=null;
      for(const {segment} of split.segment(part)){
        if(/^[、，。：；？！）》」』”’]+$/.test(segment)&&previous){previous.append(segment);continue;}
        if(!segment.trim()||segment.length>10){node.append(segment);previous=null;continue;}
        previous=el('span','wa-word',segment);node.append(previous);
      }
    });
  }
  function sceneSvg(){return svg('svg',{viewBox:'0 0 720 510',preserveAspectRatio:'xMidYMid meet','aria-hidden':'true',class:'wa-svg'});}
  function guides(g,color,kind){
    if(kind!=='signal-room')return;
    for(let x=55;x<=665;x+=36)for(let y=28;y<=482;y+=36)svg('circle',{cx:x,cy:y,r:1.1,fill:color,opacity:'.35'},g);
    for(const [x,y,dx,dy] of [[30,25,1,1],[690,25,-1,1],[30,485,1,-1],[690,485,-1,-1]])path([[x,y+12*dy],[x,y],[x+12*dx,y]],color,1,g);
  }
  const PI=Math.PI, proj=(x,y,z)=>[360+(x-y)*.91,250+(x+y)*.38-z];
  function ringPath(rx,ry,tilt,scale=1,cx=355,cy=255){
    const pts=[];for(let i=0;i<=144;i++){const v=i/144*TAU,x=Math.cos(v)*rx*scale,y=Math.sin(v)*ry*scale;
      pts.push([cx+x*Math.cos(tilt)-y*Math.sin(tilt),cy+x*Math.sin(tilt)+y*Math.cos(tilt)]);}return pts;
  }
  /* Polished continuous folded band: perspectives + normal-based material, calculated in
     model space. Each rib is painted in depth order, not an imported photograph. */
  function sculpture(g,motif,small=false){
    const ribs=RIBS[motif]||58, segments=8,faces=[],basis=motif==='lens'?.70:motif==='module'?1.17:.96;
    const vertex=(t,v)=>{
      const c=Math.cos(t),s=Math.sin(t),k=.82*Math.sin(t*basis)+.45*t+.22, rr=139+v*55*Math.cos(k);
      let x=rr*c,y=rr*s,z=42*Math.sin(2*t+.4)+v*65*Math.sin(k);
      if(motif==='module'){x=Math.sign(x)*Math.pow(Math.abs(x)/145,.8)*145;y=Math.sign(y)*Math.pow(Math.abs(y)/145,.8)*145;}
      const a=-.69,b=.63,ex=x*Math.cos(a)-y*Math.sin(a),ey=x*Math.sin(a)+y*Math.cos(a), rotY=ey*Math.cos(b)-z*Math.sin(b),depth=ey*Math.sin(b)+z*Math.cos(b);
      const perspective=620/(620-depth);
      return [355+ex*perspective*1.21,257+rotY*perspective*1.21,depth];
    };
    for(let u=0;u<ribs;u++)for(let i=0;i<segments;i++){
      const t=u/ribs*TAU,t1=(u+.90)/ribs*TAU,v=(i/segments)*2-1,v1=((i+1)/segments)*2-1;
      const p=[vertex(t,v),vertex(t1,v),vertex(t1,v1),vertex(t,v1)];
      const k=Math.min(1,Math.max(0,.36+.43*Math.cos(t-1.12)+.16*Math.cos(v*2.6+t)+.16*Math.sin(t*3.6)));
      const gold=(1+Math.cos(t*2-1))/2;
      const mat=light([41+gold*26,44+gold*10,57],[214+gold*34,224+gold*6,251-gold*53],k+.12*Math.cos(v*2));
      faces.push({z:p.reduce((a,b)=>a+b[2],0)/4,pt:p.map(x=>x.slice(0,2)),fill:mat});
      if(i===segments-1||i===0){const ep=i===0?[p[0],p[1]]:[p[2],p[3]];faces.push({z:(ep[0][2]+ep[1][2])/2+.5,pt:ep.map(x=>x.slice(0,2)),accent:light([134,131,139],[255,244,219],k)});}
    }
    if(!small){svg('ellipse',{cx:358,cy:425,rx:139,ry:9,fill:'#08090d',opacity:'.4'},g);}
    faces.sort((a,b)=>a.z-b.z).forEach(f=>f.accent?line(f.pt[0],f.pt[1],f.accent,1.75,g):poly(f.pt,f.fill,f.fill,.65,g));
  }
  function editorialPrint(g,motif){
    const ink='#332d29';svg('rect',{x:53,y:28,width:613,height:442,fill:'#db6748'},g);
    const unit=motif==='lens'?1.38:motif==='module'?.85:1.1;
    for(let i=0;i<86;i++){
      const t=i/85,outline=[];
      for(let j=0;j<=180;j++){const a=j/180*TAU;
        const wave=Math.cos(2*a+2.5*t)*.17+Math.sin(3*a-.6+3*t)*.1;
        const r=1+wave*unit, rx=(24+t*181)*r,ry=(10+t*132)*r;
        const x=rx*Math.cos(a),y=ry*Math.sin(a);
        outline.push([355+77*(t-.5)+x*.94+y*.34,244+55*(t-.5)-x*.34+y*.94]);}
      path(outline,ink,i%5===0?1.55:1,g);
    }
    line([70,449],[650,449],'#713825',.8,g);label(g,73,465,'W / PLATE',ink,9);label(g,590,465,'FIG. A',ink,9);
  }
  function schematic(g,motif){
    const ink='#cadbe5',edge='#81a1b7',accent='#f6a46e';guides(g,edge,'signal-room');
    const u=motif==='lens'?1.2:motif==='module'?.79:1;
    const ring=(z,sc,stroke,w,dash)=>{const p=[];for(let k=0;k<=88;k++){let a=k/88*TAU;p.push(proj(Math.cos(a)*135*sc,Math.sin(a)*103*sc,z));}return path(p,stroke,w,g,dash);};
    line(proj(-165,0,-110),proj(166,0,-110),edge,.8,g,'4 5');line(proj(0,-153,-110),proj(0,152,-110),edge,.8,g,'4 5');
    for(let k=0;k<6;k++){let z=-95+k*37;
      const sc=1+(k===5?.13:Math.sin(k*1.6)*.09);
      if(k===0||k===2||k===4){const pts=[[-110,-80],[110,-80],[110,80],[-110,80]].map(([x,y])=>proj(x*sc,y*sc,z));poly(pts,'#183245',edge,1,g);}
      for(let j=0;j<5;j++)ring(z+j*1.6,sc*u,j===4?ink:edge,j===4?1.2:.7);
      if(k===5){for(let i=0;i<12;i++){const a=i/12*TAU;line(proj(Math.cos(a)*124*sc*u,Math.sin(a)*94*sc*u,z+7),proj(Math.cos(a)*97*sc*u,Math.sin(a)*72*sc*u,z+7),accent,2,g);}ring(z+7,sc*u*.66,accent,1);}
    }
    path([proj(105,-45,93),[550,82],[622,82]],accent,1,g);label(g,563,73,'A – A',ink,10);
    path([proj(-92,18,-84),[166,372],[91,372]],edge,1,g);label(g,93,390,'AX / Z',edge,10);
  }
  // A module is a set of connected housings with a cut-away lid, not a differently sized lens.
  function hardware(g,d,coverOnly=false){
    const pal=palettes[d],edge=d==='field-notes'?'#46372e':pal.edge;
    if(d==='signal-room')guides(g,edge,d);
    const face=(x,y,z,dx,dy,dz,color)=>{
      const P=(i,j,k)=>proj(x+i*dx,y+j*dy,z+k*dz);
      poly([P(0,1,0),P(1,1,0),P(1,1,1),P(0,1,1)],mixed(color,'#131c2a',.45),edge,.9,g);
      poly([P(1,0,0),P(1,1,0),P(1,1,1),P(1,0,1)],mixed(color,'#1a2130',.27),edge,.9,g);
      poly([P(0,0,1),P(1,0,1),P(1,1,1),P(0,1,1)],color,edge,1,g);
    };
    const pale=d==='object-theatre'?'#b6b3bb':d==='field-notes'?'#e5d9bd':'#7c98a9';
    face(-117,-93,-73,235,183,25,pale);
    for(let j=0;j<11;j++){
      const x=-104+j*20;
      path([proj(x,-88,-43),proj(x,-59,-43),proj(x-10,-43,-43)],edge,1,g);
      path([proj(x,81,-43),proj(x,59,-43),proj(x-10,44,-43)],edge,1,g);
    }
    for(let i=0;i<3;i++)for(let j=0;j<2;j++){
      const x=-91+i*63,y=-51+j*59,z=-41+(i===2&&j===0?42:0);
      face(x,y,z,53,48,32,(i===2&&j===0)?'#ca8054':pale);
      for(let k=0;k<6;k++)line(proj(x+5+k*8,y+6,z+33),proj(x+5+k*8,y+42,z+33),d==='field-notes'?'#4a4035':'#425261',2.2,g);
    }
    const pp=[[-118,-94],[119,-94],[119,90],[-118,90]].map(([x,y])=>proj(x,y,96));
    path([...pp,pp[0]],edge,1.6,g);line(proj(116,89,88),proj(116,89,0),edge,1,g,'3 5');
    if(d==='signal-room'){path([proj(65,-28,40),[552,131],[630,131]],pal.accent,1,g);label(g,574,121,'A / 03',pal.ink);}
  }
  // A real record silhouette: stacked stock, turned corner, rules, and one picked-out field.
  // These are diagrammatic marks rather than invented meeting text or source screenshots.
  function recordArt(parent,d,scene,closing=false){
    const pal=palettes[d],dark=d!=='field-notes',fg=dark?'#243643':'#3c3430';
    guides(parent,pal.edge,d);
    const shot=svg('g',{'data-camera-anchor':'visual','class':'wa-document'},parent);
    if(closing){
      const back=svg('g',{transform:'translate(225 201) skewY(-7)'},shot);
      svg('path',{d:'M-49,-33 H82 L105,-9 H252 V151 H-49Z',fill:dark?'#385466':'#c4a783',stroke:pal.edge,'stroke-width':2},back);
    }
    const sheets=closing?2:3;
    for(let j=0;j<sheets;j++){
      const top=j===sheets-1;
      const tx=(closing?230:211)+j*13,ty=(closing?184:155)-j*16;
      const q=svg('g',{transform:'matrix(.94 .17 -.30 .88 '+tx+' '+ty+')'},shot);
      const paper=top?(dark?'#e5e6da':'#f5edde'):(dark?j%2?'#64838b':'#486375':j%2?'#d2c5ad':'#b9ab97');
      svg('path',{d:'M0 0 H275 L304 30 V232 H0Z',fill:paper,stroke:dark?'#81a0a8':'#7f7165','stroke-width':1.6},q);
      if(!top)continue;
      svg('path',{d:'M275 0 V30 H304',fill:'none',stroke:fg,'stroke-width':1.6},q);
      line([26,40],[113,40],fg,5,q);line([26,59],[198,59],fg,2,q);
      for(let k=0;k<4;k++){
        const yy=85+k*31, picked=k===(closing?3:1);
        if(picked)svg('rect',{x:18,y:yy-8,width:267,height:25,rx:3,fill:dark?'#a6cebf':'#dfba92'},q);
        svg('rect',{x:27,y:yy,width:8,height:8,fill:picked?fg:'none',stroke:fg,'stroke-width':1.15},q);
        line([47,yy+4],[k%2?189:218,yy+4],fg,picked?3.2:1.9,q);
        line([246,yy+4],[267,yy+4],fg,1.2,q);
      }
      const readable=scene.continuity?.label;
      if(readable&&[...readable].length<=18){const tx=label(q,25,219,readable,fg,13);tx.setAttribute('font-family','system-ui,sans-serif');}
    }
  }
  function aftermark(g,d,motif){
    const pal=palettes[d];const t=svg('g',{transform:'translate(352 247) rotate(-12)'},g);
    if(motif==='folio'){
      const colors=d==='signal-room'?['#6aabbd','#e3946a']:d==='field-notes'?['#347e89','#ae4c34']:['#80ccd4','#e39070'];
      for(let k=0;k<2;k++){
        const q=svg('g',{transform:'translate('+((k-.5)*8)+' '+((k-.5)*4)+')',opacity:'.94'},t);
        for(let i=0;i<9;i++)svg('ellipse',{cx:0,cy:0,rx:126+i*7.2,ry:63+i*3.6,fill:'none',stroke:colors[k],'stroke-width':i%4===0?2.5:1},q);
        line([-218,0],[-90,0],colors[k],1.7,q);line([90,0],[218,0],colors[k],1.7,q);
        line([0,-123],[0,-33],colors[k],1.7,q);line([0,33],[0,123],colors[k],1.7,q);
      }
    }else if(motif==='module'){hardware(g,d,true);}
    else{for(let k=0;k<18;k++)path(ringPath(150+k*3.1,56+k*2,-.45,1,355,260),k%4===0?pal.accent:pal.edge,1.6,g);}
  }

  function billboard(g,d,motif,stock){
    if(motif==='module'){hardware(g,d);return;}
    if(d==='signal-room'&&motif==='folio'){
      guides(g,palettes[d].edge,d);const group=svg('g',{transform:'translate(-7 -10)'},g);
      makeLayers(group,d,motif,stock.length||3,stock,true)(0);
      path([[544,224],[587,172],[652,172]],palettes[d].accent,1.4,g);label(g,591,159,'A – A',palettes[d].ink,13);
      path([[207,301],[152,344],[78,344]],palettes[d].edge,1.2,g);label(g,77,366,'B – B',palettes[d].edge,13);
      return;
    }
    if(d==='field-notes')editorialPrint(g,motif);
    else if(d==='signal-room')schematic(g,motif);
    else sculpture(g,motif);
  }
  const paperInk=['#ece2cc','#3d9398','#cd6653','#aa924a','#8e83a4','#64868c'];
  function mixed(hex,other,t){
    const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
    return light(rgb(hex),rgb(other),t);
  }
  // Continuous register: model x/y stay fixed between the sealed stack and the cutaway.
  // The print is constructed in paper coordinates, so all marks occupy the same place on each sheet.
  function pressArtwork(g,projection,index,stroke){
    const coord=(u,v)=>projection(u*128,v*104);
    for(const [u,v] of [[-.78,-.72],[.78,-.72],[-.78,.72],[.78,.72]]){
      line(coord(u-.075,v),coord(u+.075,v),stroke,1.35,g);
      line(coord(u,v-.075),coord(u,v+.075),stroke,1.35,g);
    }
    for(let j=0;j<24;j++){
      const t=j/23,ps=[];
      for(let k=0;k<=86;k++){
        const a=k/86*TAU,r=(.22+.39*t)*(1+.16*Math.sin(a*3+1.8*t));
        const x=(r*Math.cos(a)+.10*Math.sin(a*2))*.98,y=r*Math.sin(a)*.90;
        ps.push(coord(x+.044*index,y-.02*index));}
      path(ps,stroke,j%4===0?1.45:.78,g);
    }
  }
  function sharedPlanes(root){
    return Array.from(root?.querySelectorAll('.wa-faces')||[]).map(node=>({key:node.dataset.key,node,ctm:node.getScreenCTM()})).filter(v=>v.ctm);
  }
  function continuePlanes(root,old){
    for(const next of root.querySelectorAll('.wa-faces')){
      const oldPart=old.find(a=>a.key===next.dataset.key),target=next.getScreenCTM();
      if(!oldPart||!target||!next.animate||Math.abs(target.a*target.d-target.b*target.c)<1e-6)continue;
      const delta=target.inverse().multiply(oldPart.ctm), el=oldPart.node;
      el.getAnimations().forEach(a=>a.cancel());
      // Repopulate fresh material/lighting data but keep the physical SVG surface identity.
      el.replaceChildren(...next.childNodes);next.replaceWith(el);
      el.animate([{transform:'matrix('+[delta.a,delta.b,delta.c,delta.d,delta.e,delta.f].join(',')+')'},
                  {transform:'matrix(1,0,0,1,0,0)'}],{duration:720,easing:'cubic-bezier(.2,.77,.18,1)'});
    }
  }

  // A printer's field strip mounted to the document itself. Unlike the caption rail
  // this lives inside the physical SVG face and is carried by the cross-layout lens.
  function recordStamp(parent,text,x,y,w,angle){
    const group=svg('g',{'data-record-stamp':text,transform:'translate('+x+' '+y+') rotate('+angle+')'},parent);
    const h=42,minX=-w/2;
    svg('path',{d:'M'+minX+' '+(-h/2)+' H'+(w/2-8)+' L'+w/2+' '+(-h/2+8)+' V'+h/2+' H'+minX+'Z',
      fill:'#f0d69a',stroke:'#473d31','stroke-width':1.3},group);
    svg('rect',{x:minX+6,y:-h/2+5,width:4,height:h-10,fill:'#8f5836'},group);
    const font=Math.min(26,(w-24)/Math.max([...text].length,1));
    const letters=svg('text',{x:3,y:font*.34,'text-anchor':'middle',fill:'#25343a',
      'font-family':'PHT, system-ui, sans-serif','font-weight':650,'font-size':font},group);letters.textContent=text;
    return group;
  }
  function makeLayers(g,d,motif,count,items=[],packed=false){
    const pal=palettes[d],dst=[],flat=d==='field-notes', isLens=motif==='lens';
    guides(g,pal.edge,d);
    const gap=packed?19:Math.min(83,277/Math.max(1,count-1)),y0=249+(count-1)*gap/2;
    const plane=(x,y)=>[355+(x-y)*.96, (x+y)*(flat?.26:.33)];
    const callX=flat?602:615;
    // Stable common registration rail: active part lifts slightly without flying out of context.
    if(!packed)line([355,y0+61],[355,y0-(count-1)*gap-60],pal.edge,1,g,'3 6');
    for(let j=0;j<count;j++){
      const layer=svg('g',{class:'wa-plane'},g);
      const face=svg('g',{class:'wa-faces','data-key':String(j)},layer);
      const w=flat?143:128,h=isLens?123:104;
      const contour=(size=1,offset=0)=>{
        if(isLens){const q=[];for(let k=0;k<72;k++){const a=k/72*TAU,p=plane(Math.cos(a)*w*size,Math.sin(a)*h*size);q.push([p[0],p[1]+offset]);}return q;}
        return [[-w+8,-h],[w-9,-h],[w,-h+9],[w,h-9],[w-9,h],[-w+9,h],[-w,h-9],[-w,-h+8]].map(([x,y])=>{const v=plane(x*size,y*size);return [v[0],v[1]+offset];});
      };
      const y=y0-j*gap;
      let topColor=d==='field-notes'?(j%2?'#e8dabe':'#f7eed9'):d==='signal-room'?(j%2?'#26465b':'#34576c'):(j%2?'#656575':'#474a58');
      const color=items[j]?.color;
      const swatch=/^#[0-9a-f]{6}$/i.test(color)?color:motif==='folio'?paperInk[j%paperInk.length]:null;
      if(swatch)topColor=d==='signal-room'?mixed(swatch,'#183246',.78):swatch;
      const edgeColor=d==='signal-room'&&swatch?swatch:swatch?mixed(swatch,'#312e32',.34):pal.edge;
      const printColor=d==='signal-room'&&swatch?mixed(swatch,'#e7f4fa',.28):swatch?mixed(swatch,'#192632',j===0?.63:.66):pal.edge;
      const bot=contour(1,motif==='folio'?5:11),top=contour();
      poly(bot,swatch?mixed(swatch,'#343744',.5):flat?'#b8a58b':pal.dark,edgeColor,1,face);
      const surface=poly(top,topColor,edgeColor,1.3,face);
      const mark=svg('g',{},face);
      if(isLens){for(let q=1;q<=4;q++)path([...contour(.48+q*.092),contour(.48+q*.092)[0]],pal.edge,.7,mark);}
      else if(motif==='folio'){pressArtwork(mark,plane,j,printColor);}
      else if(motif==='record'){
        for(let r=0;r<4;r++){
          const yy=-h*.55+r*h*.32;
          line(plane(-w*.72,yy),plane(w*(.64-(r%2)*.3),yy),printColor,r===j%4?3.6:1.5,mark);
          const tab=[[-.91,-.10],[-.78,-.10],[-.78,.04],[-.91,.04]].map(([x,y])=>plane(x*w,y*h+yy));
          poly(tab,r===j%4?printColor:topColor,printColor,.8,mark);
        }
      }
      else{const max=motif==='module'?8:5;
        for(let q=0;q<max;q++){const py=-h*.58+q*(h*1.18/max);
          let a=plane(-w*.77,py),b=plane(w*(q===max-1?.02:.44+.16*Math.sin(q*1.86+j)),py);line(a,b,pal.edge,flat?1.6:1,mark);}
        const c=plane(w*.64,-h*.55);svg('circle',{cx:c[0],cy:c[1],r:3.5,fill:pal.edge},mark);
      }
      if(motif==='record' && items[j]?.stamp)recordStamp(face,items[j].stamp,355,0,220,-5);
      const lead=svg('g',{},layer);const edge=isLens?plane(w*.65,-h*.42):plane(w*.86,-h*.69);
      const key=path([edge,[callX-35,edge[1]-17],[callX,edge[1]-17]],pal.edge,1.1,lead);
      const txt=label(lead,callX+8,edge[1]-12,id(j),pal.ink,15);
      if(packed)lead.setAttribute('visibility','hidden');
      dst[j]={layer,surface,topColor,y,lead,key,txt,edgeColor,swatch};
    }
    return (step)=>{
      dst.forEach((q,i)=>{const active=!packed&&i===step;
        q.layer.style.transform='translate('+(packed?(i-(count-1)/2)*23:(active&&!flat?-12:0))+'px,'+(q.y+(active?-5:0))+'px)';
        q.surface.setAttribute('fill',q.swatch?(d==='signal-room'?q.topColor:active?mixed(q.swatch,'#ffffff',.08):q.swatch):active?(flat?'#e57a59':d==='signal-room'?'#785944':'#ab8f76'):q.topColor);
        q.surface.setAttribute('stroke',active?pal.ink:q.edgeColor);q.surface.setAttribute('stroke-width',active?'2.4':'1.1');q.key.setAttribute('stroke',active?pal.accent:pal.edge);
        q.txt.setAttribute('fill',active?pal.accent:pal.muted);q.txt.setAttribute('font-weight',active?'700':'400');
        q.lead.style.opacity=active?'1':'.7';
        const face=q.layer.querySelector('.wa-faces');
        if(active)face.dataset.cameraAnchor='visual';else delete face.dataset.cameraAnchor;
      });
    };
  }
  function makeJourney(g,d,items,motif){
    const count=items.length;
    const pal=palettes[d],nodes=[],flat=d==='field-notes';
    guides(g,pal.edge,d);
    // The drafting grid stays still while the lens follows the same route through space.
    const lens=svg('g',{class:'wa-path-lens'},g);g=lens;
    const P=(f,n)=>{const t=(f+.5)/Math.max(1,n);
      if(flat)return [75+565*t,290+85*Math.sin(t*5.4+.3)-103*t];
      if(d==='signal-room')return [115+t*487,314-163*t+52*Math.sin(t*6.3)];
      return [112+470*t,348-227*t+52*Math.sin(6*t+.15)];};
    const paths=[];for(let i=0;i<=100;i++){paths.push(P(-.5+count*i/100,count));}
    if(flat){
      for(let k=0;k<22;k++){const p=[];for(let b=0;b<=80;b++){const t=b/80;p.push([42+t*637,55+16*k+13*Math.sin(6*t+.32*k)+27*Math.sin(4*t-.22*k)]);}path(p,'#d8cbb5',.9,g);}
      path(paths,'#9c8b72',1.8,g,'4 6');
    }else{
      for(let k=-3;k<=3;k++)path(paths.map(p=>[p[0]+k*5,p[1]+k*3]),k===0?pal.accent:pal.edge,k===0?1.5:.6,g);
    }
    for(let i=count-1;i>=0;i--){
      let [x,y]=P(i,count),sc=flat?.78:d==='signal-room'?.79:1.08-.37*i/Math.max(1,count-1);
      const anchor=svg('g',{transform:'translate('+curve(x)+' '+curve(y)+') scale('+curve(sc)+')'},g);
      const n=svg('g',{class:'wa-journey-stop'},anchor);
      let compact=null,expanded=null;
      if(motif==='record'){
        const sheet=svg('g',{transform:'translate(-35 -75) skewY(-9)'},n);
        compact=sheet;
        svg('path',{d:'M0 0 H56 L70 14 V66 H0Z',fill:flat?'#f2e2c9':'#c2d2cd',stroke:pal.edge,'stroke-width':1.4},sheet);
        svg('path',{d:'M56 1 V14 H69',fill:'none',stroke:'#355360'},sheet);
        line([10,19],[40,19],'#355360',3,sheet);line([10,36],[57,36],'#355360',1.5,sheet);line([10,47],[46,47],'#355360',1.5,sheet);
        if(items[i].stamp){
          expanded=svg('g',{transform:'translate(-115 -101) skewY(-5)'},n);
          svg('path',{d:'M0 0 H202 L230 25 V111 H0Z',fill:flat?'#efe7d4':'#d6dfd6',stroke:'#586e72','stroke-width':1.7},expanded);
          svg('path',{d:'M202 0 V25 H230',fill:'#aabdb6',stroke:'#576b70','stroke-width':1.3},expanded);
          line([12,19],[56,19],'#52686a',4,expanded);line([12,94],[82,94],'#52686a',2,expanded);
          recordStamp(expanded,items[i].stamp,115,57,199,0);
        }
      }else if(flat){svg('circle',{r:16,fill:'#eee5d5',stroke:pal.edge,'stroke-width':1.2},n);svg('circle',{r:4.2,fill:pal.accent},n);}
      else{
        const cub=[[-27,1],[-27,-53],[-8,-65],[31,-41],[31,14],[14,25]];
        poly(cub,d==='signal-room'?'#314f64':'#6b6872',pal.edge,1.3,n);
        poly([[-27,-53],[-8,-65],[31,-41],[13,-30]],d==='signal-room'?'#7f9baa':'#aaa3a1',pal.edge,1,n);
        poly([[-27,-53],[13,-30],[13,24],[-27,1]],d==='signal-room'?'#253f53':'#464750',pal.edge,1,n);
        line([-18,-38],[4,-25],pal.accent,2.5,n);
      }
      const lineN=line([0,flat?-22:-74],[0,flat?-38:-88],pal.edge,1,anchor);
      const num=label(anchor,-10,flat?-46:-96,id(i),pal.ink,14);
      nodes[i]={n,num,lineN,compact,expanded,anchor};
    }
    const walker=svg('g',{class:'wa-walker'},g);
    svg('circle',{r:flat?27:32,fill:'none',stroke:pal.accent,'stroke-width':2,'stroke-dasharray':flat?'3 3':'34 6 4 7'},walker);
    if(!flat)svg('ellipse',{rx:20,ry:6,fill:pal.accent,opacity:'.38'},walker);
    return(step)=>{const [x,y]=P(step,count);
      const zoom=flat?1.08:d==='signal-room'?1.14:1.26, pull=flat?.18:d==='signal-room'?.19:.31;
      const tx=(360-x)*pull+(1-zoom)*360,ty=(255-y)*pull+(1-zoom)*255;
      lens.style.transform='translate('+curve(tx)+'px,'+curve(ty)+'px) scale('+zoom+')';
      walker.style.transform='translate('+x+'px,'+(y+(flat?0:12))+'px)'+(flat?'':' scale(1,.47)');
      nodes.forEach((q,i)=>{
        if(q.expanded){
          q.expanded.style.display=i===step?'':'none';q.compact.style.display=i===step?'none':'';
          q.num.style.visibility=i===step?'hidden':'visible';q.lineN.style.visibility=i===step?'hidden':'visible';
          if(i===step)g.insertBefore(q.anchor,walker);
        }
        if(i===step)q.n.dataset.cameraAnchor='visual';else delete q.n.dataset.cameraAnchor;q.n.style.opacity=i===step?'1':'.63';q.n.style.transform=i===step&&!flat?'translateY(-9px)':'translateY(0)';q.num.setAttribute('fill',i===step?pal.accent:pal.muted);});};
  }
  function proof(v,scene,ctx){
    const wrap=el('div','wa-proof'),crop=el('div','wa-proof-crop'),plane=el('div','wa-proof-plane'),badge=el('div','wa-proof-focus');
    const image=el('img','wa-proof-source');image.alt=scene.title;image.decoding='async';const source=scene.image&&ctx.asset(scene.image);
    if(source){image.src=source;plane.append(image);}
    else{plane.append(el('div','wa-placeholder','示意图位 · 尚无原始截图'));}
    const dot=el('span','wa-focus-num');badge.dataset.cameraAnchor='visual';badge.append(dot);plane.append(badge);crop.append(plane);wrap.append(crop);v.append(wrap);
    const layout=()=>{if(!wrap.isConnected)return; const ratio=(image.naturalWidth/image.naturalHeight)||1.6;
      const width=Math.min(crop.clientWidth,crop.clientHeight*ratio);plane.style.width=width+'px';plane.style.height=width/ratio+'px';};
    image.addEventListener('load',layout);const ro=new ResizeObserver(layout);ro.observe(crop);
    return{dispose:()=>ro.disconnect(),step(i){const f=scene.items?.[i]?.focus;
      if(!f){badge.hidden=true;plane.style.transform='none';return;}
      badge.hidden=false;dot.textContent=id(i);
      const [x,y,w,h]=f;Object.assign(badge.style,{left:(100*x)+'%',top:(100*y)+'%',width:(100*w)+'%',height:(100*h)+'%'});
      // Keep first stop in full context. Subsequent targets zoom smoothly, clamped so the
      // selected rectangle itself always remains visible inside its original image.
      const scale=i===0?1:Math.max(1,Math.min(1.6,.82/Math.max(w,h))),cx=x+w/2,cy=y+h/2;
      const dx=clamp((.5-cx)*scale,-(scale-1)/2,(scale-1)/2),dy=clamp((.5-cy)*scale,-(scale-1)/2,(scale-1)/2);
      plane.style.transform='translate('+100*dx+'%, '+100*dy+'%) scale('+scale+')';layout();}};
  }
  function mount(host,scene,ctx){
    const last=state.get(host);
    const samePaper=last && !ctx.reduced && !ctx.seek && !scene.continuity && !last.scene.continuity && !scene.image && !last.scene.image &&
      ctx.direction===last.direction && ctx.direction==='object-theatre' &&
      (last.scene.motif||'folio')==='folio' && (scene.motif||'folio')==='folio' &&
      [last.scene.kind,scene.kind].includes('hero') && [last.scene.kind,scene.kind].includes('layers');
    const previous=samePaper?sharedPlanes(last.root):[];if(last)last.dispose();
    const d=Object.hasOwn(palettes,ctx.direction)?ctx.direction:'object-theatre', kind=scene.kind, pal=palettes[d];
    const adjacent=ctx.nextScene,stock=adjacent?.kind==='layers' && (adjacent.motif||'folio')===(scene.motif||'folio') ? adjacent.items : [];
    const root=el('section','wa'),head=el('header','wa-head'),figure=el('figure','wa-figure'),readout=el('div','wa-readout');
    root.dataset.art=d;root.dataset.kind=kind;root.dataset.reduced=ctx.reduced?'yes':'no';root.dataset.backward=ctx.backward?'yes':'no';
    const kicker=el('p','wa-kicker',scene.kicker||'');
    if(kicker.textContent)head.append(kicker);
    const title=el('h1','wa-title');title.dataset.cameraFallback='detail';setTitle(title,scene.title);title.dataset.length=scene.title.length>32?'long':scene.title.length>18?'medium':'short';head.append(title);
    if(scene.body)head.append(el('p','wa-body',scene.body));
    const hasItems=Array.isArray(scene.items)&&scene.items.length>0, full=kind==='hero'||kind==='closing';
    const labelRow=el('div','wa-item-line'),itemIndex=el('span','wa-index'),itemLabel=el('h2','wa-item-title'),detail=el('p','wa-detail');
    itemLabel.dataset.cameraAnchor='detail';
    if(hasItems&&!full){labelRow.append(itemIndex,itemLabel);readout.append(labelRow,detail);}
    const folio=el('span','wa-folio',id(ctx.index));folio.setAttribute('aria-hidden','true');
    root.append(head,figure);if(hasItems&&!full)root.append(readout);if(d==='field-notes')root.append(folio);
    host.replaceChildren(root);
    let ds={step:()=>{},dispose:()=>{}};
    if(kind==='evidence'){ds=proof(figure,scene,ctx);}
    else if(full && scene.image && ctx.asset(scene.image)){
      const picture=el('img','wa-photo');picture.dataset.cameraAnchor='visual';picture.src=ctx.asset(scene.image);picture.alt=scene.title;
      figure.classList.add('wa-photo-plate');figure.append(picture);root.dataset.photo='yes';
    }else{
      const diagram=sceneSvg();diagram.dataset.cameraFallback='visual';figure.append(diagram);
      if(kind==='layers')ds.step=makeLayers(diagram,d,scene.motif||'folio',scene.items.length,scene.items);
      else if(kind==='journey')ds.step=makeJourney(diagram,d,scene.items,scene.motif);
      else if(scene.motif==='record')recordArt(diagram,d,scene,kind==='closing');
      else if(kind==='closing'){
        aftermark(diagram,d,scene.motif||'folio');
      }else if(d==='object-theatre' && (scene.motif||'folio')==='folio'){
        ds.step=makeLayers(diagram,d,'folio',stock.length||3,stock,true);
      }else billboard(diagram,d,scene.motif||'folio',stock);
    }
    state.set(host,{root,ds,dispose:ds.dispose,scene,direction:d,idx:itemIndex,lab:itemLabel,body:detail,readout,count:ctx.stepCount});
    update(host,scene,ctx);
    if(previous.length)continuePlanes(root,previous);
  }
  function update(host,scene,ctx){const s=state.get(host);if(!s||s.scene!==scene){mount(host,scene,ctx);return;}
    const i=ctx.step,it=scene.items?.[i];s.root.dataset.step=String(i+1);
    if(it){s.idx.textContent=id(i);s.lab.textContent=it.label;s.body.textContent=it.detail||'';s.body.hidden=!it.detail;}
    s.ds.step(i);
  }
  function release(host){const last=state.get(host);last?.dispose();state.delete(host);}
  window.WinterArt={mount,update,release};
})();
