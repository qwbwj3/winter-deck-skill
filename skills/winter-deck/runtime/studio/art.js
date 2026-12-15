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
  // Diagrams are built in object coordinates. Shape explains identity; copy never
  // comes from the ornament. The same material families return in the close-up.
  let serial=0;
  function finish(g,colors,radial=false){
    const defs=svg('defs',{},g),name='wa-finish-'+(++serial);
    const grad=svg(radial?'radialGradient':'linearGradient',radial?{id:name,cx:'.35',cy:'.27',r:'.82'}:{id:name,x1:'.06',y1:'.05',x2:'.9',y2:'.83'},defs);
    colors.forEach((c,i)=>svg('stop',{offset:(i/(colors.length-1)),'stop-color':c},grad));
    return 'url(#'+name+')';
  }
  function ellipse(g,x,y,rx,ry,fill,ink='none',sw=0){return svg('ellipse',{cx:x,cy:y,rx,ry,fill,stroke:ink,'stroke-width':sw},g)}
  function relief(g,points,col,ratio=1){return poly(points,col,'none',0,g).setAttribute('opacity',String(ratio))}
  function optic(root,d,closing=false){
    const flat=d==='field-notes',plan=d==='signal-room',pal=palettes[d];
    guides(root,pal.edge,d);
    const shot=svg('g',{'data-camera-anchor':'visual'},root);
    const base=svg('g',{transform:closing?'translate(360 260) rotate(-20) scale(.97 1.08)':'translate(363 240) rotate(-22)'},shot);
    const casing=finish(base,flat?['#ae9e85','#f1e0c2','#cabca5','#6c5947']:plan?['#466579','#5a8894','#264a60','#122435']:['#242c35','#637078','#303844','#141824','#465460']);
    const rim=finish(base,flat?['#5d503d','#f4e4c7','#645b4f']:plan?['#78cdd6','#375766','#6ea3b9']:['#aebcc5','#364650','#94b4b3','#28363e']);
    const layer=finish(base,flat?['#efc394','#c58049','#7e372a','#412d25']:plan?['#b3e0e2','#4e9da5','#175063','#0c1a27']:['#dbebd9','#73acb0','#225563','#17212e','#09121c'],true);
    const metal=flat?'#443322':plan?'#bad9e5':'#abb6c0';
    const cylinder=(cy,r,h,ry,fill)=>{
      svg('path',{d:'M'+(-r)+' '+cy+' a'+r+' '+ry+' 0 0 0 '+(2*r)+' 0 v'+h+' a'+r+' '+ry+' 0 0 1 '+(-2*r)+' 0Z',fill,stroke:metal,'stroke-width':.9},base);
      ellipse(base,0,cy,r,ry,casing,metal,1);
    };
    if(!closing){
      ellipse(base,0,148,166,71,pal.dark).setAttribute('opacity',flat?'.09':'.46');
      cylinder(99,142,34,69,rim);cylinder(51,162,52,78,casing);
      cylinder(15,162,36,78,rim);
      for(let k=-32;k<=32;k++){
        const a=k*.0455,x=Math.sin(a)*162,y=16+Math.cos(a)*78;
        line([x,y+5],[x,y+30],flat?'#443722':'#1e2c32',2,base);
      }
      cylinder(-16,158,32,76,casing);
      cylinder(-24,167,10,81,flat?'#a3442b':plan?'#63c1cc':'#df954d');
      cylinder(-66,173,41,85,casing);
      for(let i=-14;i<=14;i++){
        const a=i*.101,x=Math.sin(a)*173,y=-65+Math.cos(a)*85;
        line([x,y+9],[x,y+(i%5===0?28:18)],metal,i%5===0?2:1,base);
      }
    }
    const face=svg('g',{transform:closing?'scale(1 .91)':'translate(0 -68) scale(1 .51)'},base);
    const disc=(r,fill,edge='none',w=0)=>ellipse(face,0,0,r,r,fill,edge,w);
    disc(178,casing,metal,1.8);disc(174,rim);disc(169,casing);
    for(let i=0;i<6;i++)disc(163-i*4,'none',i%2?(flat?'#8c7c65':'#637884'):(flat?'#3d3228':'#142432'),1.6);
    disc(136,flat?'#a6442c':'#192a32',metal,2);disc(128,layer);
    for(let i=0;i<9;i++){
      const a=svg('g',{transform:'rotate('+i*40+')',opacity:flat?'.48':'.39'},face);
      svg('path',{d:'M-55 -101 A115 115 0 0 1 23 -113 L78 -33 L21 -47 Z',fill:flat?'#ffe1a8':'#67a0a3',stroke:metal,'stroke-width':1.1},a);
    }
    disc(59,'#121a25',metal,1.3);disc(48,layer,flat?'#ead4af':'#619ca1',1.7);
    for(const [x,y,r,c] of [[-66,-54,26,'#faf9e5'],[-84,-2,9,'#fffde6'],[32,36,5,'#d0ebe7']])ellipse(face,x,y,r,r,c).setAttribute('opacity','.57');
    svg('path',{d:'M-84 -79 Q-8 -148 83 -80 Q-32 -99 -76 -19 Z',fill:'#fffee4',opacity:'.21'},face);
    for(let i=0;i<4;i++){
      const a=svg('g',{transform:'rotate('+(i*90+25)+')'},face);
      line([0,-172],[0,-140],pal.accent,4,a);
    }
    if(closing||plan)for(const sx of [-1,1])for(const sy of [-1,1]){
      const x=224*sx,y=164*sy;path([[x-30*sx,y],[x,y],[x,y-27*sy]],flat?'#9b3d27':pal.accent,2.3,shotCorner(shot));
    }
    function shotCorner(q){return svg('g',{transform:'translate(360 255)'},q)}
  }
  function hardware(g,d,closed=false){
    const p=palettes[d],print=d==='field-notes',plan=d==='signal-room',ink=print?'#4b4035':plan?'#87b8cd':'#abbcca';
    guides(g,p.edge,d);
    const part=svg('g',{'data-camera-anchor':'visual',transform:closed?'translate(18 -36) scale(.95)':'translate(0 10)'},g);
    const body=print?'#c5ae8c':plan?'#355d71':'#667686',hot=print?'#b0492b':plan?'#ffb56b':'#d58b4b';
    const face=(x,y,z,dx,dy,dz,c,gloss=false)=>{
      const P=(i,j,k)=>proj(x+i*dx,y+j*dy,z+k*dz);
      poly([P(0,1,0),P(1,1,0),P(1,1,1),P(0,1,1)],mixed(c,'#131c2a',print?.30:.47),ink,.9,part);
      poly([P(1,0,0),P(1,1,0),P(1,1,1),P(1,0,1)],mixed(c,'#1a2130',.28),ink,.9,part);
      poly([P(0,0,1),P(1,0,1),P(1,1,1),P(0,1,1)],gloss?finish(part,[c,mixed(c,'#ffffff',.28),c,mixed(c,'#1b2436',.20)]):c,ink,1.25,part);
      return P;
    };
    const a=face(-143,-104,-75,286,208,37,body,true);
    for(let j=0;j<2;j++)for(let k=0;k<3;k++){
      const x=-124+k*85,y=-88+j*89,boss=j===0&&k===2;
      if(!closed&&boss){
        face(x,y,-38,73,75,4,print?'#8c6952':'#203646');
        for(let t=0;t<6;t++)line(proj(x+10+t*10,y+8,-32),proj(x+10+t*10,y+66,-32),hot,2.2,part);
        for(const [i,f] of [[0,0],[1,0],[1,1]])line(proj(x+i*73,y+f*75,-35),proj(x+i*73,y+f*75,62),p.accent,1.4,part,'3 5');
      }
      const z=!closed&&boss?62:-36;
      face(x,y,z,73,75,44,boss?hot:body,true);
      for(let t=0;t<8;t++){
        const u=x+8+t*8;
        line(proj(u,y+8,z+45),proj(u,y+64,z+45),boss?'#73412a':print?'#70604b':'#293842',2.4,part);
        line(proj(u+2,y+8,z+45),proj(u+2,y+64,z+45),'#f5efdc',.7,part);
      }
    }
    for(let k=0;k<11;k++){
      const x=-128+k*11;
      line(proj(x,104,-48),proj(x,104,-65),print?'#f8dfb6':'#c8b68e',4,part);
    }
    for(const [x,y] of [[-136,-97],[-136,97],[136,-97],[136,97]]){
      const [x1,y1]=proj(x,y,-37);ellipse(part,x1,y1,5.4,2.7,ink);line([x1-2.7,y1],[x1+2.7,y1],'#2a3946',1.1,part);
    }
  }
  function boundPaper(g,d,closed){
    const pal=palettes[d],light=d==='field-notes',signal=d==='signal-room';
    guides(g,pal.edge,d);
    const a=svg('g',{'data-camera-anchor':'visual',transform:'translate(190 110) rotate(12 165 160)'},g);
    const board=light?'#aa4931':signal?'#3d657e':'#9a573e';
    for(let n=0;n<7;n++){
      const u=svg('g',{transform:'translate('+n*2+' '+(-n*4)+')'},a);
      svg('rect',{x:-6,y:8,width:340,height:316,rx:6,fill:n===0?board:n===6?finish(u,['#fdf8e9','#f4e4c6','#e4d0a4']):'#e8dcc6',stroke:'#8c816d','stroke-width':1.5},u);
      if(n!==6)continue;
      svg('rect',{x:3,y:8,width:23,height:316,fill:board,rx:3},u);
      for(let i=0;i<9;i++)line([-7,27+i*34],[14,27+i*34],light?'#3d3528':'#f1dcbd',3,u);
      line([50,39],[169,39],'#374c55',7,u);
      line([50,61],[271,61],'#5e6c72',1.6,u);
      if(!closed){
        for(let i=0;i<4;i++)line([52,95+i*23],[278-(i%3)*25,95+i*23],'#948776',1.6,u);
        for(let j=0;j<4;j++)svg('rect',{x:52+42*j,y:249,width:38,height:38,fill:[board,'#3a797b','#e2b459','#445459'][j]},u);
      }else{
        const q=svg('g',{transform:'translate(173 186) scale(1.09 .98)'},u);
        for(let i=0;i<2;i++)pressArtwork(q,(x,y)=>[x,y],0,i?'#bb5334':'#287a89',i);
        svg('path',{d:'M278 8h28v96l-14 -13 -14 13Z',fill:board},u);
      }
    }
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
      const paper=top?finish(q,dark?['#f3eee0','#f7efdd','#c7d0c9']:['#fff9eb','#f9eed6','#d3bda4']):(dark?j%2?'#64838b':'#486375':j%2?'#d2c5ad':'#b9ab97');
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
      if(closing){
        const clip=svg('g',{transform:'translate(225 10) rotate(-13)'},q);
        svg('path',{d:'M2 13V-8Q2 -19 12 -19H22Q32 -19 32 -8V38Q32 48 22 48H14Q7 48 7 39V-7Q7 -12 14 -12H18Q24 -12 24 -7V32',fill:'none',stroke:'#81502f','stroke-width':3.4},clip);
      }
      const readable=scene.continuity?.label;
      if(readable&&[...readable].length<=18){const tx=label(q,25,219,readable,fg,13);tx.setAttribute('font-family','system-ui,sans-serif');}
    }
  }
  const paperInk=['#ece2cc','#3d9398','#cd6653','#aa924a','#8e83a4','#64868c'];
  function mixed(hex,other,t){
    const rgb=h=>h.startsWith('rgb(')?h.match(/\d+/g).map(Number):[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
    return light(rgb(hex),rgb(other),t);
  }
  // Continuous register: model x/y stay fixed between the sealed stack and the cutaway.
  // The print is constructed in paper coordinates, so all marks occupy the same place on each sheet.
  function pressArtwork(g,projection,index,stroke,parity=-1){
    const coord=(u,v)=>projection(u*128,v*104);
    for(const [u,v] of [[-.78,-.72],[.78,-.72],[-.78,.72],[.78,.72]]){
      line(coord(u-.075,v),coord(u+.075,v),stroke,1.35,g);
      line(coord(u,v-.075),coord(u,v+.075),stroke,1.35,g);
    }
    for(let j=0;j<24;j++){
      if(parity!==-1 && (j%2)!==parity%2)continue;const t=j/23,ps=[];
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
  function railText(parent,x,y,t,ink,sz=21,anchor='start'){
    const n=svg('text',{x,y,fill:ink,'font-size':sz,'font-weight':550,'text-anchor':anchor,'font-family':'PHT,system-ui,sans-serif'},parent);
    n.textContent=t;return n;
  }
  function letters(t,max){
    const chars=Array.from(t||'');return chars.length>max?chars.slice(0,max-1).join('')+'…':chars.join('');
  }
  function makeLayers(g,d,motif,count,items=[],packed=false){
    const pal=palettes[d],dst=[],flat=d==='field-notes',isLens=motif==='lens',blue=d==='signal-room';
    guides(g,pal.edge,d);
    const tall=count>=5,center=packed?360:261,px=packed?1.02:.85,py=packed?.44:(tall?.235:flat?.305:.38);
    const gap=packed?22:Math.min(132,336/Math.max(1,count-1)),y0=255+(count-1)*gap/2;
    const plane=(x,y)=>[center+(x-y)*px,(x+y)*py];
    const w=134,h=isLens?125:104;
    if(!packed&&count>1)for(const y of [-.83,.83]){
      const p=plane(-w*.8,y*h);line([p[0],y0+p[1]+9],[p[0],y0+p[1]-(count-1)*gap-11],pal.edge,1.4,g,'4 5');
    }
    for(let j=0;j<count;j++){
      const layer=svg('g',{class:'wa-plane'},g);
      const face=svg('g',{class:'wa-faces','data-key':String(j)},layer);
      const contour=(size=1,offset=0)=>{
        if(isLens){const q=[];for(let k=0;k<96;k++){const a=k/96*TAU;q.push([center+Math.cos(a)*174*size,Math.sin(a)*175*size*py+offset]);}return q;}
        return [[-w+8,-h],[w-9,-h],[w,-h+9],[w,h-9],[w-9,h],[-w+9,h],[-w,h-9],[-w,-h+8]].map(([x,y])=>{const v=plane(x*size,y*size);return [v[0],v[1]+offset];});
      };
      const y=y0-j*gap,raw=items[j]?.color;
      const swatch=/^#[a-f0-9]{6}$/i.test(raw)?raw:motif==='folio'?paperInk[j%paperInk.length]:null;
      const material=motif==='module'?((flat?['#a18c6d','#e4d6ba','#bf9267','#a7aba0','#918579','#ddcdb6']:['#354855','#78919a','#926c42','#617883','#465969','#a1b7bf'])[j%6]):null;
      const base=swatch||material||(motif==='record'?(flat?'#f0dfbd':'#c3d1cc'):flat?'#d6c5aa':blue?'#426373':'#687783');
      const tint=blue&&swatch?mixed(base,'#153a52',.38):base;
      const near=flat?'#423830':'#dfedf0';
      const accent=blue&&swatch?swatch:!flat?mixed(base,'#d1f1f0',.46):mixed(base,'#201811',.58);
      const edgeColor=flat?'#564935':blue?'#96bccb':'#9da7ae';
      const printColor=swatch?(j===0?mixed(base,'#262421',.67):mixed(base,'#142331',.62)):'#2b4551';
      const thickness=motif==='module'?14:isLens?13:motif==='folio'?5:4,bot=contour(1,thickness),top=contour();
      poly(bot,mixed(base,'#182633',.58),edgeColor,1.25,face);
      const fill=finish(face,[mixed(tint,'#fffefa',.24),tint,mixed(tint,'#30404c',.13),tint],isLens);
      const surface=poly(top,fill,edgeColor,1.5,face),mark=svg('g',{},face);
      if(isLens){
        ellipse(mark,center,0,164,164*py,'none',near,1);
        ellipse(mark,center,0,152,152*py,finish(mark,[mixed(base,'#faf4c2',.60),base,mixed(base,'#144a56',.55),'#162731'],true),printColor,3);
        for(let q=0;q<3;q++)ellipse(mark,center,0,123+q*9,(123+q*9)*py,'none',near,.65);
        ellipse(mark,center-45,-51*py,45,14*py,'#fffde1').setAttribute('opacity','.42');
        ellipse(mark,center+72,29*py,16,9*py,'#bdefff').setAttribute('opacity','.36');
        for(let i=-13;i<=13;i++){
          const a=i*.10,dx=Math.sin(a)*174,dy=Math.cos(a)*174*py;
          line([center+dx,dy+3],[center+dx,dy+9],near,1,mark);
        }
      }else if(motif==='folio'){
        if(j>0)pressArtwork(mark,plane,j,printColor);
        else for(const i of [-1,1])for(const f of [-1,1]){
          const a=plane(i*106,f*80);path([plane(i*89,f*80),a,plane(i*106,f*62)],printColor,1.3,mark);
        }
      }else if(motif==='record'){
        for(let r=0;r<4;r++){
          const yy=-h*.57+r*h*.34;
          line(plane(-w*.73,yy),plane(w*(.62-(r%2)*.26),yy),printColor,r===j%4?3.3:1.5,mark);
          const tab=[[-.91,-.09],[-.8,-.09],[-.8,.04],[-.91,.04]].map(([x,y])=>plane(x*w,y*h+yy));
          poly(tab,r===j%4?printColor:base,printColor,.9,mark);
        }
      }else{
        for(const i of [-1,1])for(const f of [-1,1]){
          const p=plane(i*113,f*86);ellipse(mark,...p,7,7*py,'#263643',near,1.3);
        }
        if(j%3===0){for(let x=-5;x<=5;x++){
          const u=x*16;
          line(plane(u,-73),plane(u,-44),printColor,2,mark);
          line(plane(u,72),plane(u,44),'#c59b5e',4.5,mark);
          path([plane(u,-42),plane(u*.7,-22),plane(u*.7,23),plane(u,42)],near,1.4,mark);
        }
        poly([plane(-59,-35),plane(56,-35),plane(56,35),plane(-59,35)],'#405061',near,1.5,mark);
        for(let n=-3;n<=3;n++)line(plane(n*13,-27),plane(n*13,26),'#a9b4b9',1.7,mark);
        }else if(j%3===1){
          const r=contour(.69);poly(r,mixed(base,'#1c2c36',.40),near,1,mark);
          for(let i=-6;i<=6;i++)line(plane(-81,i*10),plane(81,i*10),mixed(base,'#f5ecdb',.6),1.65,mark);
        }else{
          for(let i=-5;i<=5;i++)for(let j=-1;j<=1;j++){
            const [cx,cy]=plane(i*18,j*45);
            ellipse(mark,cx,cy,7,8*py,'#eed398','#634633',1.1);
          }
        }
      }
      if(motif==='record'&&items[j]?.stamp){
        const st=recordStamp(face,items[j].stamp,center,0,Math.max(226,Math.min(292,Array.from(items[j].stamp).length*23+24)),-4);
        st.dataset.lifted='false';
      }
      const lead=svg('g',{},g),run=isLens?172:187;
      const key=path([[center+run-23,0],[468,0],[484,-13],[503,-13]],pal.edge,1.55,lead);
      const txt=railText(lead,513,-5,letters(items[j]?.label,9),pal.ink,items[j]?.label?.length>7?19:23);
      if(packed)lead.setAttribute('visibility','hidden');
      dst[j]={layer,surface,y,lead,key,txt,edgeColor,accent};
    }
    // Keep a paper field above the next surface; no labels can be cut in half by
    // a later plate. Keep the active layer last without changing its key or its data.
    return step=>{
      dst.forEach((q,i)=>{
        const active=!packed&&i===step;
        const off=packed?(i-(count-1)/2)*22:active?-31:0;
        const dy=q.y+(packed?0:active?-2:0);
        q.layer.style.transform='translate('+off+'px,'+dy+'px)';
        q.lead.setAttribute('transform','translate(0 '+q.y+')');
        q.surface.setAttribute('stroke',active?pal.ink:q.edgeColor);
        q.surface.setAttribute('stroke-width',active?'3':'1.2');
        q.key.setAttribute('stroke',active?pal.accent:pal.edge);
        q.key.setAttribute('stroke-width',active?'3.25':'1.4');
        q.txt.setAttribute('fill',active?pal.accent:flat?'#645947':'#b2c1ca');
        q.txt.setAttribute('font-weight',active?'750':'450');
        q.lead.style.opacity=active?'1':'.89';
        q.layer.dataset.picked=active?'yes':'no';
        const face=q.layer.querySelector('.wa-faces');
        if(active)face.dataset.cameraAnchor='visual';else delete face.dataset.cameraAnchor;
      });
      if(!packed&&motif==='record'&&count>=5)g.append(dst[step].layer);
    };
  }
  function makeJourney(g,d,items,motif='folio',stock=[]){
    const count=items.length,pal=palettes[d],flat=d==='field-notes',signal=d==='signal-room';
    guides(g,pal.edge,d);
    const lens=svg('g',{class:'wa-path-lens'},g),locations=items.map((it,i)=>{
      const x=count===1?360:85+i*550/(count-1),y=365;
      return {x,y,name:it.label};
    });
    if(count>1){
      line([85,365],[635,365],pal.edge,2,lens,flat?'6 5':'');
      for(let i=1;i<count;i++){
        const mid=(locations[i].x+locations[i-1].x)/2;
        path([[mid-6,360],[mid,365],[mid-6,370]],pal.edge,2,lens);
      }
    }
    const trail=line([85,365],[635,365],pal.accent,4,lens);
    trail.style.transformOrigin='85px 365px';trail.style.transition='transform .64s cubic-bezier(.2,.7,.15,1)';
    const nodes=locations.map(({x,y,name},i)=>{
      const group=svg('g',{transform:'translate('+x+' '+y+')'},lens);
      const pin=svg('circle',{r:10,fill:flat?'#f3ebdb':pal.dark,stroke:pal.edge,'stroke-width':2},group);
      const num=railText(group,0,6,id(i),pal.muted,17,'middle');
      const text=railText(group,0,47,letters(name,count>4?5:count>3?6:7),pal.ink,count>4?19:23,'middle');
      return {pin,num,text};
    });
    const stage=svg('g',{class:'wa-walker'},lens);
    const tip=svg('g',{class:'wa-pointer'},stage);
    line([0,129],[0,164],pal.accent,2,tip);
    poly([[-6,161],[6,161],[0,172]],pal.accent,'none',0,tip);
    const holder=svg('g',{class:'wa-journey-stop','data-camera-anchor':'visual'},stage);
    const paper=flat?'#fbefd6':signal?'#d3e3e1':'#eeeadc',ink=flat?'#483d2d':'#2d4959';
    const pad=ellipse(holder,5,108,133,13,pal.dark);pad.setAttribute('opacity',flat?'.085':'.35');
    let stamp=null,inked=[],detail=null;
    if(motif==='module'){
      const board=svg('g',{transform:'translate(-203 -141) scale(.565)'},holder);
      hardware(board,d,true);board.querySelector('[data-camera-anchor]').removeAttribute('data-camera-anchor');
    }else if(motif==='lens'){
      const lens=svg('g',{transform:'translate(-186 -139) scale(.52)'},holder);
      optic(lens,d,true);lens.querySelector('[data-camera-anchor]').removeAttribute('data-camera-anchor');
    }else{
      const page=svg('g',{transform:'translate(-139 -99) rotate(-5 139 99)'},holder);
      for(let i=2;i>=0;i--)svg('path',{d:'M0 0 H248 L278 30 V194 H0Z',transform:'translate('+(-i*2)+' '+(i*4)+')',fill:i?mixed(paper,ink,.14*i):finish(page,[paper,'#fff6db',paper]),stroke:ink,'stroke-width':1.9},page);
      svg('path',{d:'M248 0 V30 H278',fill:flat?'#c4b59e':'#b4c1ba',stroke:ink,'stroke-width':1.5},page);
      if(motif==='record'){
        line([20,25],[88,25],ink,5,page);line([20,43],[186,43],ink,2,page);
        for(let k=0;k<3;k++){
          const y=69+k*37;
          svg('rect',{x:21,y,width:11,height:11,fill:'none',stroke:ink,'stroke-width':1.7},page);line([43,y+5],[171+23*(k%2),y+5],ink,2,page);
        }
        stamp=svg('g',{},page);
      }else{
        const print=stock.length>1&&stock.slice(1).every(it=>it.color);
        if(print){
          stock.slice(1).forEach((it,k)=>{
            const group=svg('g',{},page);group.style.transition='opacity 450ms ease';
            pressArtwork(group,(x,y)=>[138+x*.92,98+y*.84],k,it.color,k);
            inked.push(group);
          });
        }else{
          line([22,28],[148,28],ink,6,page);line([22,47],[202,47],ink,1.5,page);
          for(let k=0;k<5;k++)line([24,74+k*20],[230-(k%3)*31,74+k*20],ink,k===0?2.6:1.7,page);
        }
        for(const i of [0,1])for(const j of [0,1]){
          const x=i?254:22,y=j?171:24;
          if(i&&!j||!print)continue;
          path([[x+(i?-12:12),y],[x,y],[x,y+(j?-12:12)]],ink,1.5,page);
        }
      }
    }
    return step=>{
      const tx=clamp(locations[step].x,168,552),txMarker=locations[step].x-tx;
      stage.style.transform='translate('+tx+'px,157px)';
      tip.style.transform='translateX('+txMarker+'px)';
      tip.style.transition='transform 650ms cubic-bezier(.2,.75,.22,1)';
      trail.style.transform='scaleX('+(count>1?step/(count-1):0)+')';
      if(stamp){
        stamp.replaceChildren();
        if(items[step].stamp)recordStamp(stamp,items[step].stamp,140,108,247,0);
        else recordStamp(stamp,letters(items[step].label,12),140,108,241,0).removeAttribute('data-record-stamp');
      }
      inked.forEach((n,k)=>{n.style.opacity=step===0?'0':'1';n.style.transitionDelay=step>0?k*170+'ms':'0ms'});
      nodes.forEach(({pin,num,text},i)=>{
        const current=i===step;
        pin.setAttribute('fill',i<=step?pal.accent:flat?'#efe5d4':pal.dark);
        pin.setAttribute('stroke',current?pal.ink:pal.edge);pin.setAttribute('r',current?23:17);
        text.setAttribute('font-weight',current?750:500);
        text.setAttribute('fill',current?pal.accent:flat?'#4d443b':'#c6cdd0');
        num.setAttribute('fill',i<=step?(flat?'#fff6e6':'#152836'):pal.ink);
      });
    };
  }
  function proof(v,scene,ctx){
    const owner=v.closest('.wa'),wrap=el('div','wa-proof'),crop=el('button','wa-proof-crop'),plane=el('div','wa-proof-plane'),badge=el('div','wa-proof-focus');
    crop.type='button';crop.title='查看完整原图';crop.setAttribute('aria-label','查看完整原图');
    const image=el('img','wa-proof-source');image.alt=scene.title;image.decoding='async';
    const source=scene.image&&ctx.asset(scene.image);
    const detail=el('button','wa-enlargement');detail.type='button';detail.title='打开这处原图';
    const clip=el('span','wa-proof-excerpt'),view=el('img','wa-proof-scale');
    view.alt='';clip.append(view);const hint=el('span','wa-proof-hint','点开横向查看整行');detail.append(clip,hint);badge.dataset.cameraAnchor='visual';
    if(source){image.src=source;view.src=source;mountPaper(image,[view]);plane.append(image);}
    else{plane.append(el('div','wa-placeholder','缺少原图，请在编辑里换图。'));detail.hidden=true;}
    plane.append(badge);crop.append(plane);wrap.append(crop);v.append(wrap);owner.append(detail);
    let active=0,dialog=null;
    function layout(){
      if(!wrap.isConnected)return;
      const ratio=(image.naturalWidth/image.naturalHeight)||1.6;
      const [x,y,w,h]=scene.items[active].focus;
      owner.dataset.proofShape=w*ratio/h>=5.1?'row':'spot';
      const width=Math.min(crop.clientWidth,crop.clientHeight*ratio);
      plane.style.width=width+'px';plane.style.height=width/ratio+'px';
      const cw=detail.clientWidth-4,ch=detail.clientHeight-4;
      const dw=Math.max(1,Math.min(cw,ch*w*ratio/h));
      Object.assign(clip.style,{width:dw+'px',height:(dw*h/(w*ratio))+'px'});
      Object.assign(view.style,{width:100/w+'%',height:100/h+'%',left:-100*x/w+'%',top:-100*y/h+'%'});
    }
    const inspect=area=>{
      if(!image.naturalWidth)return;
      const box=el('dialog','wa-image-reader'),title=el('strong','',area?scene.items[active].label:scene.title),bar=el('header'),close=el('button','','关闭'),swap=el('button','','原始大小');
      dialog=box;bar.append(title,swap,close);const window=el('div','wa-proof-scroll'),sample=area?clip.cloneNode(true):image.cloneNode(true);
      if(area){sample.removeAttribute('style');sample.style.aspectRatio=(image.naturalWidth*scene.items[active].focus[2])+'/'+(image.naturalHeight*scene.items[active].focus[3]);}
      window.append(sample);box.append(bar,window);document.body.append(box);
      const row=area&&owner.dataset.proofShape==='row',width=image.naturalWidth*(area?scene.items[active].focus[2]:1);
      let actual=row&&innerWidth<780;
      const resize=()=>{sample.style.width=actual?(row?Math.max(950,width):width)+'px':'100%';swap.textContent=actual?'适应窗口':row?'放大阅读':'原始大小';};
      swap.onclick=()=>{actual=!actual;resize();};resize();
      box.addEventListener('close',()=>{box.remove();dialog=null;});close.onclick=()=>box.close();
      box.addEventListener('keydown',e=>{if(e.key!=='Escape')e.stopPropagation()});box.showModal();close.focus();
    };
    crop.onclick=()=>inspect(false);detail.onclick=()=>inspect(true);
    image.addEventListener('load',layout);image.addEventListener('error',()=>{detail.hidden=true;crop.disabled=true;plane.replaceChildren(el('div','wa-placeholder','图片无法解码，请选择可打开的本地图片。'));});
    const ro=new ResizeObserver(layout);ro.observe(crop);ro.observe(detail);
    return{dispose:()=>{ro.disconnect();dialog?.close()},step(i){
      const f=scene.items[i].focus;active=i;
      const [x,y,w,h]=f;Object.assign(badge.style,{left:(100*x)+'%',top:(100*y)+'%',width:(100*w)+'%',height:(100*h)+'%'});
      detail.setAttribute('aria-label','放大查看：'+scene.items[i].label);
      layout();if(!ctx.reduced&&!ctx.seek&&clip.animate)clip.animate([{opacity:.08,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:340,easing:'ease-out'});
    }};
  }
  function mount(host,scene,ctx){
    const last=state.get(host);
    const samePaper=last && !ctx.reduced && !ctx.seek && !scene.continuity && !last.scene.continuity && !scene.image && !last.scene.image &&
      ctx.direction===last.direction &&
      (last.scene.motif||'folio')==='folio' && (scene.motif||'folio')==='folio' &&
      [last.scene.kind,scene.kind].includes('hero') && [last.scene.kind,scene.kind].includes('layers');
    const previous=samePaper?sharedPlanes(last.root):[];if(last)last.dispose();
    const d=Object.hasOwn(palettes,ctx.direction)?ctx.direction:'object-theatre', kind=scene.kind, pal=palettes[d];
    const adjacent=ctx.nextScene,stock=adjacent?.kind==='layers' && (adjacent.motif||'folio')===(scene.motif||'folio') ? adjacent.items : [];
    const root=el('section','wa'),head=el('header','wa-head'),figure=el('figure','wa-figure'),readout=el('div','wa-readout');
    root.dataset.art=d;root.dataset.motif=scene.motif||'folio';root.dataset.kind=kind;root.dataset.reduced=ctx.reduced?'yes':'no';root.dataset.backward=ctx.backward?'yes':'no';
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
      else if(kind==='journey')ds.step=makeJourney(diagram,d,scene.items,scene.motif,ctx.previous?.kind==='layers'&&ctx.previous.motif==='folio'?ctx.previous.items:[]);
      else if(scene.motif==='record')recordArt(diagram,d,scene,kind==='closing');
      else if(scene.motif==='module')hardware(diagram,d,kind==='closing');
      else if(scene.motif==='lens')optic(diagram,d,kind==='closing');
      else if(kind==='hero'&&stock.length)ds.step=makeLayers(diagram,d,'folio',stock.length,stock,true);
      else boundPaper(diagram,d,kind==='closing');
    }
    state.set(host,{root,ds,dispose:ds.dispose,scene,direction:d,idx:itemIndex,lab:itemLabel,body:detail,readout,count:ctx.stepCount});
    update(host,scene,ctx);
    if(previous.length)continuePlanes(root,previous);
  }
  function update(host,scene,ctx){const s=state.get(host);if(!s||s.scene!==scene){mount(host,scene,ctx);return;}
    const i=ctx.step,it=scene.items?.[i];
    const animate=s.root.hasAttribute('data-step')&&!ctx.reduced&&!ctx.seek&&s.readout.animate;
    s.root.dataset.step=String(i+1);
    if(it){s.idx.textContent=id(i);s.lab.textContent=it.label;s.body.textContent=it.detail||'';s.body.hidden=!it.detail;}
    s.ds.step(i);
    if(animate)s.readout.animate([{transform:'translateY('+(ctx.backward?-6:6)+'px)',opacity:.25},{transform:'none',opacity:1}],{duration:345,easing:'cubic-bezier(.21,.64,.24,1)'});
  }
  function release(host){const last=state.get(host);last?.dispose();state.delete(host);}
  window.WinterArt={mount,update,release};
})();
