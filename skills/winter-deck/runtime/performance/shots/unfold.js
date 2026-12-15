/* Ortho-projected, linked paper measure. Every face, crease, ink mark and shadow is a
   live SVG element. A carried measure retains its original scenegraph, not a clone. */
(() => {
  'use strict';
  const NS='http://www.w3.org/2000/svg',state=new WeakMap(), R=Math.PI/180;
  let uid=0;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
  const round=n=>+n.toFixed(3);
  function svg(tag,attrs,parent,text){const e=document.createElementNS(NS,tag);if(attrs)for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text!=null)e.textContent=text;parent?.append(e);return e;}
  const str=p=>p.map(round).join(',');
  const rgb=h=>/^#[a-f\d]{6}$/i.test(h||'')?[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)):[192,69,45];
  const paint=(c,gain=1,white=0)=>'rgb('+c.map(v=>Math.round(clamp(v*gain*(1-white)+255*white,0,255))).join(',')+')';
  const tint=(c,t)=>paint(c,t);
  const numberFont='Helvetica Neue,Arial,sans-serif',mono='Menlo,Consolas,monospace';
  const cssColor=(v,fallback)=>/^#[a-f\d]{6}$/i.test(v||'')?v:fallback;
  function read(layout){
    const n=layout.units;if(!Number.isInteger(n)||n<2||n>16)throw Error('accordion.units must be 2–16');
    if(!Array.isArray(layout.box)||layout.box.length!==4||!layout.box.every(Number.isFinite)||layout.box[2]<=0||layout.box[3]<=0)throw Error('accordion.box needs x, y, positive width and height');
    const labels=layout.labels||Array.from({length:n},(_,j)=>String(j+1));
    if(labels.length!==n||!labels.every(v=>typeof v==='string'&&v.trim()&&[...v].length<=14))throw Error('accordion.labels must match its units');
    const angles=layout.foldAngles||Array.from({length:n},(_,j)=>(j%2?-1:1)*([28,28,38,38,42,42][j%6]));
    if(angles.length!==n||!angles.every(a=>Number.isFinite(a)&&Math.abs(a)<=63))throw Error('accordion.foldAngles must match its units and stay within ±63°');
    return {n,labels,angles,box:layout.box,unit:typeof layout.unitText==='string'?layout.unitText:typeof layout.unit==='string'?layout.unit:'',color:rgb(layout.color),ink:cssColor(layout.ink,'#F8E9D1')};
  }
  // Panels have constant 3D length (1), constant width, and a common Y hinge axis.
  // Each joint is calculated once and shared by the neighbouring panel; no independent cards.
  function pose(s,f){
    const yaw=mix(-14+Math.min(10,s.n*.68),0,f)*R,elev=mix(45+Math.min(7,s.n*.46),78,f)*R,c=Math.cos(yaw),u=Math.sin(yaw),k=Math.sin(elev),l=Math.cos(elev);
    const width=clamp(.61+s.n*.156,.94,2.81),project=(x,y,z)=>[c*x+u*y,u*k*x-c*k*y-l*z];
    let x=0,z=0;const joints=[],angles=[];
    for(let i=0;i<=s.n;i++){
      joints.push([x,z]);if(i===s.n)break;
      const delay=(i/(s.n-1))*.15,phase=smooth(delay,.84+delay,f),a=s.angles[i]*(1-phase)*R;
      angles.push(a);x+=Math.cos(a);z+=Math.sin(a);
    }
    const minZ=Math.min(...joints.map(j=>j[1]));
    const model=joints.map(([xx,zz])=>[xx,zz-minZ]);
    const edge=model.map(([xx,zz])=>[project(xx,width/2,zz),project(xx,-width/2,zz)]);
    const flat=edge.flat(),xs=flat.map(v=>v[0]),ys=flat.map(v=>v[1]);
    const ext=[Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)];
    const ground=model.map(([xx,zz])=>[project(xx+.024+zz*.24,width/2-.024-zz*.30,0),project(xx+.024+zz*.24,-width/2-.024-zz*.30,0)]);
    return {angles,edge,ground,ext};
  }
  function build(holder,layout){
    const s=read(layout),id='wdPaper'+(++uid),d=s.n;
    const whole=svg('g',{'data-accordion-rig':'','data-accordion-units':d},holder);
    const defs=svg('defs',{},whole);
    const blur=svg('filter',{id:id+'soft',x:'-25%',y:'-60%',width:'160%',height:'240%','color-interpolation-filters':'sRGB'},defs);
    svg('feGaussianBlur',{stdDeviation:5.2},blur);
    const grain=svg('pattern',{id:id+'fibers',patternUnits:'userSpaceOnUse',width:18,height:13},defs);
    svg('path',{d:'M1 2l2.8 .4 M7.2 8.5l1.9 .2 M13 4l2.2 .8 M3 11l1.2 .1',fill:'none',stroke:'#fff','stroke-width':.18,opacity:.22},grain);
    svg('path',{d:'M4.6 2.3l1.2 .2 M11 11l2.3 -.6 M16 6l1.1 .1',fill:'none',stroke:'#311f18','stroke-width':.20,opacity:.2},grain);
    const shadow=svg('g',{'aria-hidden':'true',filter:'url(#'+id+'soft)'},whole);
    const panels=svg('g',{},whole),faces=[];
    // Definite local plate units: recto coordinate (0..120,0..120), flattened by the
    // affine projection of the two independent in-plane vectors. This also projects ink.
    const unit=s.unit, ink=s.ink;
    for(let i=0;i<d;i++){
      const sg=svg('polygon',{fill:'#251B15',opacity:.17},shadow);
      const g=svg('g',{'data-accordion-leaf':String(i+1)},panels);
      const grad=svg('linearGradient',{id:id+'g'+i,x1:'0%',x2:'100%',y1:'0%',y2:'18%'},defs);
      const l=i%2?1:0;
      const stops=[[0,l?1.045:.67],[.014,l?1.035:.76],[.064,l?1:.90],[.36,1.027],[.85,1],[.97,l?.90:1.048],[1,l?.75:1.05]].map(([v,a])=>[svg('stop',{offset:v,'stop-color':paint(s.color,a)},grad),a]);
      // Two exposed paper plies. Their depth is measured on the projected
      // lower rim, not faked by a large black outline around every panel.
      svg('path',{d:'M0 .35H120V121.35H0Z',fill:tint(s.color,.55)},g);
      svg('path',{d:'M0 119.3H120V120.8H0Z',fill:tint(s.color,.86)},g);
      svg('rect',{x:0,y:0,width:120.16,height:119.85,fill:'url(#'+id+'g'+i+')'},g);
      svg('rect',{x:0,y:0,width:120,height:119.8,fill:'url(#'+id+'fibers)'},g);
      svg('path',{d:'M0 119.5H120',stroke:ink,opacity:.62,'stroke-width':.4},g);
      let ticks='';
      const nTicks=d>11?5:d>5?10:20;
      for(let j=0;j<nTicks;j++){
        const xx=j*120/nTicks,sz=j===0?12:j%5===0?8.7:4.3;
        ticks+='M'+xx+' .5v'+sz+' M'+xx+' 119v-'+(sz*.58)+' ';
      }
      svg('path',{d:ticks,fill:'none',stroke:ink,opacity:.86,'stroke-width':.63},g);
      if(i)svg('path',{d:'M0,1 V119',stroke:i%2?'#FFEED8':'#110906',opacity:i%2?.57:.24,'stroke-width':i%2?1.03:.74},g);
      const label=svg('text',{'font-family':numberFont,'font-weight':680,'font-size':55,fill:ink,
       'data-unit-label':String(i+1),'text-anchor':'middle'},g,s.labels[i]);
      const phrase=unit?svg('text',{'font-family':mono,'font-weight':600,'font-size':14,fill:ink,'text-anchor':'middle'},g,unit):null;
      const measure=v=>Array.from(v).reduce((t,c)=>t+(/[\x20-\x7e]/.test(c)?.642:1.017),0);
      faces.push({sg,g,stops,label,phrase,n:measure(s.labels[i]),chars:measure(unit)});
    }
    const edge=svg('path',{'data-span-endpoint':'','aria-hidden':'true',stroke:ink,'stroke-width':1.25,fill:'none',opacity:.86},panels);
    function draw(f,b){
      f=clamp(f);const m=pose(s,f),e=m.ext;
      const px=p=>[b[0]+(p[0]-e[0])*b[2]/e[2],b[1]+(p[1]-e[1])*b[3]/e[3]];
      const joints=m.edge.map(v=>v.map(px)),ground=m.ground.map(v=>v.map(px));
      for(let i=0;i<d;i++){
        const {g,sg,stops}=faces[i],p=joints[i][0],q=joints[i+1][0],r=joints[i][1];

        g.setAttribute('transform','matrix('+[ (q[0]-p[0])/120,(q[1]-p[1])/120,(r[0]-p[0])/120,(r[1]-p[1])/120,p[0],p[1]].map(round).join(' ')+')');
        g.dataset.hingeAngle=round(m.angles[i]/R);g.dataset.hingeStart=str(p);g.dataset.hingeEnd=str(q);
        const bright=1+.214*Math.sin(m.angles[i])-.035*(1-f);
        for(const [n,mul]of stops)n.setAttribute('stop-color',paint(s.color,bright*mix(mul,1,.82*f),.01));
        const {label,phrase,n,chars}=faces[i];
        // Ink stays on the paper. Correct only for changing camera aspect
        // (e.g. a two-section form), not skew or the hinge angle.
        const W=Math.max(.1,Math.hypot(q[0]-p[0],q[1]-p[1])),H=Math.max(.1,Math.hypot(r[0]-p[0],r[1]-p[1]));
        const size=Math.min(W*.76/Math.max(.71,n),H*.52,186);
        const unitSize=Math.min(W*.78/Math.max(.8,chars),H*.148,34);
        const show=unit?clamp((unitSize-10)/6)*clamp((H-50)/14):0;
        const place=(el,sz,loc,fs)=>{
         const x=sz*120/(fs*W),y=sz*120/(fs*H);
         el.setAttribute('transform','translate(60 '+round(loc*120)+') scale('+round(x)+' '+round(y)+')');
        };
        place(label,size,.5-.084*show+size/H*.344,55);
        if(phrase){place(phrase,unitSize,.835,14);phrase.setAttribute('opacity',round(show*.90))}
        sg.setAttribute('points',[ground[i][0],ground[i+1][0],ground[i+1][1],ground[i][1]].map(str).join(' '));
        sg.setAttribute('opacity',String(mix(.218,.11,f)));

      }
      const tip=joints.at(-1);edge.setAttribute('d','M'+str(tip[0])+'L'+str(tip[1]));
      const end=[(tip[0][0]+tip[1][0])/2,(tip[0][1]+tip[1][1])/2];
      edge.dataset.x=round(end[0]);edge.dataset.y=round(end[1]);whole.dataset.accordionProgress=round(f);
      return {end};
    }
    const rig={s,whole,draw};state.set(holder,rig);draw(0,s.box);return rig;
  }
  function mount(ctx){
    const holder=ctx.object(ctx.root,ctx.layout.object);if(!holder)throw Error('Accordion layout object not found: '+ctx.layout.object);
    holder.replaceChildren();build(holder,ctx.layout);
  }
  function stageBox(node,svgEl){
    const b=node.getBBox(),matrix=node.getScreenCTM();if(!matrix||!svgEl.getScreenCTM())return [0,0,b.width,b.height];
    const k=svgEl.getScreenCTM().inverse().multiply(matrix);
    const p=[[b.x,b.y],[b.x+b.width,b.y],[b.x+b.width,b.y+b.height],[b.x,b.y+b.height]].map(([x,y])=>({x:k.a*x+k.c*y+k.e,y:k.b*x+k.d*y+k.f}));
    return [Math.min(...p.map(v=>v.x)),Math.min(...p.map(v=>v.y)),Math.max(...p.map(v=>v.x))-Math.min(...p.map(v=>v.x)),Math.max(...p.map(v=>v.y))-Math.min(...p.map(v=>v.y))];
  }
  const shots=window.WinterLiveShots||(window.WinterLiveShots={});
  const layouts=window.WinterLiveLayouts||(window.WinterLiveLayouts={});layouts.accordion=mount;
  shots.unfold=ctx=>{
    const {cut,fromRoot,toRoot,layer,svg:stage}=ctx;
    const holder=ctx.object(fromRoot,cut.source),dest=ctx.object(toRoot,cut.target),answer=cut.answer?ctx.object(toRoot,cut.answer):null;
    const rig=state.get(holder);if(!rig||!dest)throw Error('Missing real unfold source/target');
    const {whole,s,draw}=rig;
    const id='wdPaperWipe'+(++uid), clip=svg('clipPath',{id,clipPathUnits:'userSpaceOnUse'},layer);
    const slit=svg('path',{'clip-rule':'evenodd','fill-rule':'evenodd'},clip);
    const stageGroup=svg('g',{'clip-path':'url(#'+id+')','data-accordion-plane':''},layer);
    const sheet=svg('rect',{x:0,y:0,width:1600,height:900,fill:cssColor(cut.ground,'#F3F0E7'),opacity:0},stageGroup);
    // Only the matte is punched through. Clipping the whole group here
    // erased leaves 15 and 16 while the field was opening behind them.
    stageGroup.removeAttribute('clip-path');sheet.setAttribute('clip-path','url(#'+id+')');
    const over=svg('g',{'data-unfold-annotation':''},stageGroup);
    const size=(label,normal)=>Math.min(normal,1407/Math.max(1,Array.from(label||'').reduce((a,x)=>a+(x.charCodeAt(0)<128?.68:1.03),0)));
    const st=svg('text',{x:80,y:185,fill:cssColor(cut.textColor,'#212421'),'font-family':'Songti SC, Georgia, serif','font-weight':710,'font-size':size(cut.spanLabel,77)},over,cut.spanLabel||'');
    stageGroup.append(whole); // Physically carry the same nodes out of their page.
    const rim=svg('rect',{fill:'none',stroke:'#B9B1A1','stroke-width':1.5,opacity:0,'aria-hidden':'true'},layer);
    const pointer=svg('path',{fill:'none',stroke:cssColor(cut.color,cssColor(cut.textColor,'#AA462D')),'stroke-width':2.4,'stroke-dasharray':'6 7'},layer);
    const note=svg('text',{fill:cssColor(cut.textColor,'#4A514D'),'font-family':'PingFang SC, system-ui, sans-serif','font-size':size(cut.unknownLabel,38),'font-weight':580},stageGroup,cut.unknownLabel||'');
    const saved={src:fromRoot.style.visibility,dst:toRoot.style.visibility,answer:answer?.style.visibility};
    let target,slot,otherWords;
    const clampStage=(v,max)=>Math.max(0,Math.min(max,v));
    // The nearer edge of a writable target is its start, not an inferred due date.
    function endpoint(){
      if(!target){
        const rect=stageBox(dest,stage);target=[rect[0],rect[1]+(rect[3]||0)/2];
        const [x,y,w,h]=rect;const left=clampStage(x-18,1600),top=clampStage(y-Math.min(254,Math.max(132,w*.72)),900);
        slot=[left,top,Math.max(80,clampStage(x+Math.max(w,130)+35,1600)-left),Math.max(80,clampStage(y+Math.max(h,65),900)-top)];
        // Never show half a sentence at a moving aperture edge. Existing author/step
        // opacity and display remain untouched; this clip is removed on destroy.
        if(cut.slot)slot=cut.slot;
        otherWords=Array.from(toRoot.querySelectorAll('text')).filter(n=>n!==answer).map(n=>({n,r:stageBox(n,stage),before:n.style.visibility}));
      }return target;
    }
    function mixBox(a,b,f){return a.map((x,i)=>mix(x,b[i],f));}
    return {render(value){
      const t=clamp(value);const f=smooth(.048,.45,t),align=smooth(.48,.687,t);
      const prim=s.box;
      const wideW=Math.min(1460,Math.max(875,prim[2]*1.09)),mid=[(1600-wideW)/2,372,wideW,clamp(wideW/s.n*1.09,142,221)];
      // Keep enough paper to read its marks while it docks at the field. The extra
      // space in front (32 px) remains unfilled: duration does not imply a calendar date.
      const tar=endpoint(),dockWidth=Math.min(920,Math.max(90,tar[0]-112)),dockHeight=clamp(dockWidth/s.n*.85,63,131);
      const dock=[tar[0]-32-dockWidth,tar[1]-dockHeight/2,dockWidth,dockHeight];
      const b=mixBox(mixBox(prim,mid,f),dock,align);
      const pull=smooth(.797,.915,t);b[0]-=pull*119;
      const {end}=draw(f,b);
      const open=smooth(.674,.775,t),out=smooth(.830,.966,t);
      const [sx,sy,sw,sh]=slot;
      // The first aperture is exactly the editable field, not a vertical slice through
      // an unrelated heading. After the real tip stops short of that field, pull back.
      const ax=mix(sx+sw*(1-open)*.47,-6,out),ay=mix(sy+sh*(1-open)*.48,-6,out);
      const bx=mix(sx+sw*(.47+.53*open),1606,out),by=mix(sy+sh*(.48+.52*open),906,out);
      slit.setAttribute('d','M-7 -7H1607V907H-7Z M'+round(ax)+' '+round(ay)+'V'+round(by)+'H'+round(bx)+'V'+round(ay)+'Z');
      for(const {n,r,before}of otherWords){
        const visible=r[0]>=ax-1 && r[1]>=ay-1 && r[0]+r[2]<=bx+1 && r[1]+r[3]<=by+1;
        n.style.visibility=visible?before:'hidden';
      }
      for(const [name,v]of Object.entries({x:ax,y:ay,width:Math.max(0,bx-ax),height:Math.max(0,by-ay)}))rim.setAttribute(name,round(v));
      rim.setAttribute('opacity',String(open*(1-smooth(.798,.926,t))*.87));
      sheet.setAttribute('opacity',String(smooth(.025,.168,t)));
      fromRoot.style.visibility=t<.17?'visible':'hidden';toRoot.style.visibility=t>=.17?'visible':'hidden';
      st.setAttribute('opacity',String(smooth(.18,.28,t)*(1-smooth(.783,.841,t))));
      const noteA=smooth(.27,.39,t)*(1-smooth(.770,.837,t));note.setAttribute('opacity',String(noteA));
      note.setAttribute('x','84');note.setAttribute('y','275');
      const showLine=smooth(.688,.769,t)*(1-smooth(.82,.9,t));pointer.setAttribute('opacity',String(showLine));
      pointer.setAttribute('d','M'+str([end[0]+2,end[1]])+' Q'+str([tar[0]-28,tar[1]])+' '+str(tar));
      // Keep the paper tip intact while the empty slot opens. Do not
      // let the withdrawing aperture shave off the final numeral.
      whole.setAttribute('opacity',String(1-smooth(.805,.862,t)));
      if(answer)answer.style.visibility=t>=.836?'visible':'hidden';
      stageGroup.dataset.phase=t<.45?'unfold':t<.692?'align':t<.836?'hold':'reveal';
    },destroy(){
      holder.append(whole);whole.removeAttribute('opacity');draw(0,s.box);
      fromRoot.style.visibility=saved.src;toRoot.style.visibility=saved.dst;if(answer)answer.style.visibility=saved.answer;
      if(otherWords)for(const {n,before}of otherWords)n.style.visibility=before;
      stageGroup.remove();rim.remove();pointer.remove();clip.remove();
    }};
  };
})();
