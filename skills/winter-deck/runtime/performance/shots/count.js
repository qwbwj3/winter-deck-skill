/* A ledger object has an identity before it has a value.
   ticket-bank builds real SVG paper, ink, serials and seals. The count shot moves
   the ORIGINAL <g> and its ORIGINAL text nodes. Destination placeholders stay
   invisible until those sheets have arrived; the numeral is the last reveal. */
(() => {
  'use strict';
  const NS='http://www.w3.org/2000/svg',SANS='PingFang SC, Microsoft YaHei, sans-serif',MONO='Menlo, Consolas, monospace';
  const shapes=new WeakMap(); let gradSerial=0;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const ease=t=>t*t*(3-2*t);
  const phase=(p,a,b)=>ease(clamp((p-a)/(b-a)));
  const rounded=n=>+(Number(n).toFixed(3));
  const A=(el,props)=>{for(const [k,v] of Object.entries(props)){const q=typeof v==='number'?String(rounded(v)):String(v);if(el.getAttribute(k)!==q)el.setAttribute(k,q);}return el;};
  const svg=(parent,tag,props={},text)=>{const el=document.createElementNS(NS,tag);A(el,props);if(text!=null)el.textContent=text;if(parent)parent.appendChild(el);return el};
  const part=(par,name,tag,props={},text)=>svg(par,tag,{'data-ticket-part':name,...props},text);
  const word=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
  const rectDims=(n,f,lo,hi)=>Number.isFinite(n)?clamp(n,lo,hi):f;
  const paperColor=(c,f)=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)?c:f;
  function colorMix(a,b,t){let s='#';for(const i of [1,3,5])s+=Math.round(lerp(parseInt(a.slice(i,i+2),16),parseInt(b.slice(i,i+2),16),t)).toString(16).padStart(2,'0');return s;}
  function bodyPath(w,h,u){
    // Both outlines have the same changing vertices: corner fold opens, perforations emerge.
    const lip=clamp(Math.min(w,h)*.113,10,28)*(1-u),teeth=20,tooth=Math.min(4,w*.009)*u;
    const p=['M0 0','H'+rounded(w-lip),'L'+rounded(w)+' '+rounded(lip)];
    for(let i=1;i<=teeth;i++)p.push('L'+rounded(w-(i%2)*tooth)+' '+rounded(lip+(h-lip)*i/teeth));
    p.push('H0');for(let i=teeth-1;i>=0;i--)p.push('L'+rounded((i%2)*tooth)+' '+rounded(h*i/teeth));
    return p.join(' ')+'Z';
  }
  function buildCard(group,spec,units){
    const id=String(spec.id),category=String(spec.category),title=String(spec.title||id);
    const w=rectDims(spec.w,400,42,1500),h=rectDims(spec.h,220,35,880);
    const mark=spec.mark||'triangle',paper=paperColor(spec.paper,units?'#F8EFDA':'#F1EADA'),
      ink=paperColor(spec.ink,'#1D201D'),accent=paperColor(spec.accent,mark==='square'?'#383C36':'#A64736');
    group.replaceChildren();
    group.dataset.recordId=id;group.dataset.recordCategory=category;group.dataset.ticketMode=units?'units':'pile';
    group.setAttribute('aria-label',id+' '+title+' '+category);
    const defs=svg(group,'defs');const gid='wt-paper-'+(++gradSerial);
    const gradient=svg(defs,'linearGradient',{id:gid,x1:'0%',y1:'0%',x2:'100%',y2:'20%'});
    const stops=['0%','41%','100%'].map(offset=>svg(gradient,'stop',{offset}));
    const ss=[.21,.12,.065].map((opacity,i)=>part(group,'shadow-'+i,'path',{fill:'#261F1B',opacity}));
    const body=part(group,'paper','path',{fill:'url(#'+gid+')',stroke:'#C6BDA9','stroke-width':1.1});
    const fold=part(group,'ear','path',{fill:'#C4BBA7'}),stripe=part(group,'spine','rect',{x:0,y:0,fill:mark==='circle'?accent:'#6B685F'});
    const code=part(group,'id','text',{'font-family':MONO,'font-weight':700,fill:ink},id);
    const upper=part(group,'rule','line',{stroke:'#79766A','stroke-width':1.15});
    const seal=part(group,'seal','g',{stroke:accent,'stroke-width':2.9,fill:'none'});
    if(mark==='square'){svg(seal,'rect',{x:-18,y:-18,width:36,height:36});svg(seal,'path',{d:'M-10 -4H10 M-10 5H10'});}
    else if(mark==='circle'){svg(seal,'circle',{r:21});svg(seal,'path',{d:'M-8 0l6 7 13-15','stroke-width':3.7});}
    else{svg(seal,'path',{d:'M0 -23L22 17H-22Z'});svg(seal,'text',{x:0,y:9,'text-anchor':'middle','font-family':'Georgia,serif','font-size':24,'font-weight':700,fill:accent,stroke:'none'},spec.markText??'?');}
    const heading=part(group,'title','text',{'font-family':SANS,'font-weight':650,fill:ink},title);
    const detail=part(group,'detail','text',{'font-family':SANS,'font-weight':500,fill:'#554F46'},String(spec.detail||''));
    const lower=part(group,'foot-rule','line',{stroke:'#918B7C','stroke-width':1,opacity:.7});
    const foot=part(group,'foot','text',{'font-family':units?SANS:MONO,fill:'#686054'},String(spec.footer||''));
    const unit=part(group,'unit','text',{'font-family':MONO,'font-weight':600,'text-anchor':'end',fill:ink},units?'1':'');
    for(const fixed of [code,unit,seal,foot])fixed.setAttribute('data-live-fixed','');
    const state={group,stops,ss,body,fold,stripe,code,upper,seal,heading,detail,lower,foot,unit,
      width:w,height:h,units,spec:{...spec,id,category,title,paper},ink,accent};
    shapes.set(group,state);drawCard(state,w,h,units?1:0,0,null);
    return state;
  }
  function fit(str,size,w){ // avoid stretching type; reduce only when a long label exceeds its face.
    const n=[...str].reduce((a,c)=>a+(/[\x00-\x7f]/.test(c)?.57:1),0);
    return n>0?Math.min(size,w/n):size;
  }
  function drawCard(s,w,h,u,lift,target){
    const paper=colorMix(s.spec.paper,target?.spec.paper||s.spec.paper,u);
    const met=[colorMix(paper,'#9D927D',lerp(.16,.03,u)),colorMix(paper,'#FFF9EE',lerp(.59,.09,u)),colorMix(paper,'#C8B69D',lerp(.22,.04,u))];
    s.stops.forEach((n,i)=>A(n,{'stop-color':met[i]}));
    const d=bodyPath(w,h,u);A(s.body,{d});
    s.ss.forEach((n,i)=>A(n,{d,transform:'translate('+rounded((i+1)*(2+lift*3))+' '+rounded((i+1)*(4+lift*4))+')'}));
    const base=Math.min(w/405,h/229),m=Math.max(8,26*base),typ=Math.min(w/405,h/229);
    const px=f=>Math.max(6,f*typ);
    const foldW=(1-u)*Math.min(27,w*.08);
    A(s.fold,{d:'M'+rounded(w-foldW)+' 0v'+rounded(foldW)+'h'+rounded(foldW)+'Z',opacity:.68*(1-u)});
    A(s.stripe,{y:0,width:Math.max(0,7*base*(1-u)),height:h,opacity:.87*(1-u)});
    A(s.code,{x:m,y:h*lerp(.201,.198,u),'font-size':px(lerp(34,33,u))});
    A(s.upper,{x1:m,y1:h*lerp(.273,.28,u),x2:w-m,y2:h*lerp(.273,.28,u)});
    A(s.seal,{transform:'translate('+rounded(w-m*1.65)+' '+rounded(h*.168)+') scale('+rounded(.74*typ)+')'});
    A(s.heading,{x:m,y:h*lerp(.548,.52,u),'font-size':fit(s.spec.title,px(lerp(42,32.5,u)),w-m*1.8)});
    A(s.detail,{x:m,y:h*.765,'font-size':fit(String(s.spec.detail||''),px(24),w-2*m),opacity:(1-u)*(1-u)});
    A(s.lower,{x1:m,y1:h*(.810+u*.045),x2:w-m,y2:h*(.810+u*.045)});
    const alt=target?.spec.footer||s.spec.footer||'';word(s.foot,u>.62?alt:String(s.spec.footer||''));
    A(s.foot,{x:m,y:h*.942,'font-family':u>.62?SANS:MONO,'font-size':px(lerp(16.3,18.5,u))});
    word(s.unit,u>.67?'1':'');A(s.unit,{x:w-m,y:h*.945,'font-size':px(20),opacity:phase(u,.67,.94)});
  }
  function layout(ctx){
    const {root,layout:L}=ctx;
    if(!L||!Array.isArray(L.cards))return;
    for(const fixedKey of L.fixedKeys||[])ctx.object(root,fixedKey)?.setAttribute('data-live-fixed','');
    L.cards.forEach(c=>{const g=ctx.object(root,c.key);if(g&&g.tagName.toLowerCase()==='g')buildCard(g,c,L.mode==='units');});
  }
  // Convert the source group into top-level scene coordinates and retain its local axes.
  function pose(g,s,svgRoot){
    const cm=g.getScreenCTM(),sm=svgRoot.getScreenCTM();if(!cm||!sm)return null;
    const m=sm.inverse().multiply(cm);const x=m.a*s.width*.5+m.c*s.height*.5+m.e,y=m.b*s.width*.5+m.d*s.height*.5+m.f;
    const sx=Math.hypot(m.a,m.b),sy=Math.hypot(m.c,m.d);
    if(![x,y,sx,sy].every(Number.isFinite)||sx<.00001||sy<.00001)return null;
    return {x,y,w:s.width*sx,h:s.height*sy,angle:Math.atan2(m.b,m.a)*180/Math.PI};
  }
  const place=(g,s,p,u,lift,dest)=>{
    const w=p.w,h=p.h;
    A(g,{transform:'translate('+rounded(p.x)+' '+rounded(p.y)+') rotate('+rounded(p.angle)+') translate('+rounded(-w/2)+' '+rounded(-h/2)+')'});
    drawCard(s,w,h,u,lift,dest);
  };
  const mixPose=(a,b,p)=>Object.fromEntries(['x','y','w','h','angle'].map(k=>[k,lerp(a[k],b[k],p)]));
  const restore=(el,k,v)=>v==null?el.removeAttribute(k):el.setAttribute(k,v);
  function valid(ctx){
    const {cut:c,fromRoot:src,toRoot:dst}=ctx;
    if(!c||typeof c.category!=='string'||!c.category.trim()||!Array.isArray(c.records)||!Array.isArray(c.units)||c.units.length<1||c.units.length>6)return null;
    const srcSet=new Set(c.records.map(e=>e.id)),dstSet=new Set(c.units.map(e=>e.id));
    if(srcSet.size!==c.records.length||dstSet.size!==c.units.length)return null;
    // Check against live model state / ink, not only metadata supplied on the cut.
    const current=[...src.querySelectorAll('[data-record-id]')];
    if(current.length!==c.records.length)return null;
    const pick=c.records.filter(v=>v.category===c.category);
    if(pick.length!==c.units.length||!pick.every(e=>dstSet.has(e.id)))return null;
    const allGood=c.records.every(e=>{const el=ctx.object(src,e.key),s=shapes.get(el);return s&&!s.units&&s.spec.id===e.id&&s.spec.category===e.category&&s.code.textContent===e.id;});
    if(!allGood)return null;
    const number=ctx.object(dst,c.resultKey);if(!number || !/^\d+$/.test(number.textContent.trim()) || +number.textContent.trim()!==pick.length)return null;
    const items=c.units.map(u=>{
      const a=pick.find(e=>e.id===u.id),srcNode=ctx.object(src,a.key),destNode=ctx.object(dst,u.key);
      const s=shapes.get(srcNode),d=shapes.get(destNode);
      if(!d?.units||d.spec.id!==u.id||d.spec.category!==c.category||u.category!==c.category||d.code.textContent!==u.id||s.heading.textContent!==d.heading.textContent)return null;
      const from=pose(srcNode,s,ctx.svg),to=pose(destNode,d,ctx.svg);if(!from||!to)return null;
      return {srcNode,destNode,s,d,from,to,id:u.id,home:srcNode.parentNode,next:srcNode.nextSibling,transform:srcNode.getAttribute('transform'),srcStyle:srcNode.getAttribute('style'),destStyle:destNode.getAttribute('style')};
    });
    return items.every(Boolean)?{items,number}:null;
  }
  function shot(ctx){
    const {cut:c,fromRoot,toRoot,layer}=ctx,v=valid(ctx);
    if(!v){
      layer.dataset.countState='rejected';
      return {render(t){fromRoot.style.visibility=t<.5?'visible':'hidden';toRoot.style.visibility=t<.5?'hidden':'visible';}};
    }
    const items=v.items, N=items.length,srcStyle=fromRoot.getAttribute('style'),dstStyle=toRoot.getAttribute('style');
    const waiting=[...new Set([v.number,...(c.resultKeys||[]).map(k=>ctx.object(toRoot,k)).filter(Boolean)])].map(el=>[el,el.getAttribute('style')]);
    const stage=svg(layer,'g',{'data-count-phase':'background','pointer-events':'none'});
    const shade=svg(stage,'path',{fill:paperColor(c.stageBg,'#202423')});
    const wipe=svg(stage,'path',{fill:paperColor(c.paperBg,'#C4442D')});
    const caption=svg(stage,'text',{x:83,y:105,'font-family':SANS,'font-size':43,'font-weight':630,fill:'#F3EFE3'},c.category);
    const rig=svg(layer,'g',{'data-count-rig':'original-paper','pointer-events':'none','data-count-category':c.category});
    // Geometry is expressed in the same 1600×900 authoring space as the rest of the show.
    const mid=c.mid||{}, rows=N>3?2:1,cols=Math.ceil(N/rows);
    const mx=rectDims(mid.x,800,160,1440),my=rectDims(mid.y,448,150,750),gap=rectDims(mid.gap,N===2?80:48,10,140);
    const width=rectDims(mid.width,Math.min(445,(1405-(cols-1)*gap)/cols),80,550);
    items.forEach((it,j)=>{
      const col=j%cols,row=Math.floor(j/cols),lastCount=(row===rows-1?N-row*cols:cols);
      const mw=width,mh=Math.min(rows===2?190:285,mw*it.from.h/it.from.w);
      it.middle={x:mx+(col-(lastCount-1)/2)*(width+gap),y:my+(row-(rows-1)/2)*(mh+47)+(rows===1?(j%2?25:-25):0),
        w:mw,h:mh,angle:rows===2?(col%2?2:-2):((j%2?1:-1)*rectDims(mid.tilt,6,0,15))};
      it.destNode.style.visibility='hidden';it.srcNode.style.visibility='visible';it.srcNode.style.opacity='1';
      it.srcNode.dataset.travellingRecord=it.id;rig.appendChild(it.srcNode);
    });
    let destroyed=false;
    function render(t){
      const terrain=phase(t,.235,.81),edge=lerp(2390,-820,terrain);
      const matteEdge=lerp(2390,-820,phase(t,.045,.445));
      const srcOn=t<.455,dstOn=t>=.817;
      fromRoot.style.visibility=srcOn?'visible':'hidden';toRoot.style.visibility=dstOn?'visible':'hidden';
      // When both layouts are hidden, only the two live sheets and their actual categorical context remain.
      // The other records are left on the table, then covered by a moving graphite
      // sheet. They never vanish together at a single frame or dissolve under the sum.
      shade.setAttribute('visibility',dstOn?'hidden':'visible');
      A(shade,{d:'M'+rounded(matteEdge+350)+' -5H1605V905H'+rounded(matteEdge-380)+'Z'});
      wipe.setAttribute('visibility',dstOn?'hidden':'visible');A(wipe,{d:'M'+rounded(edge+350)+' -5H1605V905H'+rounded(edge-380)+'Z'});
      caption.style.opacity=String(phase(t,.38,.46)*(1-phase(t,.62,.73)));
      rig.dataset.progress=String(rounded(t));rig.dataset.reveal=t<.835?'count-hidden':'count-visible';
      items.forEach((it,j)=>{
        // Keep every serial readable in the inspection pose before allowing it to become a unit.
        const into=phase(t,.035+j*.014,.43+j*.009),land=phase(t,.53+j*.013,.809+j*.004);
        const po=land>0?mixPose(it.middle,it.to,land):mixPose(it.from,it.middle,into);
        po.y-=Math.sin(Math.PI*into)*38*(1-land);
        const u=phase(t,.29,.775);place(it.srcNode,it.s,po,u,Math.sin(Math.PI*t),it.d);
        it.srcNode.dataset.countUnit=String(j+1);it.destNode.style.visibility='hidden';
      });
      const reveal=phase(t,.835,.967);
      waiting.forEach(([el])=>{el.style.opacity=String(reveal);el.style.visibility=reveal<=0?'hidden':'visible';});
    }
    function destroy(){
      if(destroyed)return;destroyed=true;
      // Reverse order restores each original sibling slot even when two selected papers were neighbours.
      for(const it of [...items].reverse()){
        it.home.insertBefore(it.srcNode,it.next?.parentNode===it.home?it.next:null);
        restore(it.srcNode,'transform',it.transform);restore(it.srcNode,'style',it.srcStyle);restore(it.destNode,'style',it.destStyle);
        delete it.srcNode.dataset.travellingRecord;delete it.srcNode.dataset.countUnit;
        drawCard(it.s,it.s.width,it.s.height,0,0,null);
      }
      waiting.forEach(([el,style])=>restore(el,'style',style));
      restore(fromRoot,'style',srcStyle);restore(toRoot,'style',dstStyle);stage.remove();rig.remove();
    }
    return {render,destroy};
  }
  (window.WinterLiveLayouts||={})['ticket-bank']=layout;
  (window.WinterLiveShots||={}).count=shot;
})();
