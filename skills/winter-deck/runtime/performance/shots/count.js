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
  const luma=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);
  function readable(bg,fg) {
    const a=luma(bg),b=luma(fg);if((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5)return fg;
    return a<.179?'#FFFFFF':'#000000';
  }
  function buildCard(group,spec,units){
    const id=String(spec.id),category=String(spec.category),title=String(spec.title||id);
    const w=rectDims(spec.w,400,42,1500),h=rectDims(spec.h,220,35,880);
    const mark=spec.mark||'triangle',paper=paperColor(spec.paper,units?'#F8EFDA':'#F1EADA');
    const ink=readable(paper,paperColor(spec.ink,'#1D201D')),accent=readable(paper,paperColor(spec.accent,'#A64736'));
    group.replaceChildren();
    group.dataset.recordId=id;group.dataset.recordCategory=category;group.dataset.ticketMode=units?'units':'pile';
    const defs=svg(group,'defs');const gid='wt-paper-'+(++gradSerial);
    const gradient=svg(defs,'linearGradient',{id:gid,x1:'0%',y1:'0%',x2:'98%',y2:'35%'});
    const stops=['0%','5%','41%','100%'].map(offset=>svg(gradient,'stop',{offset}));
    const ss=[.27,.14,.055].map((opacity,i)=>part(group,'shadow-'+i,'path',{fill:'#0B1111',opacity}));
    const body=part(group,'paper','path',{fill:'url(#'+gid+')',stroke:colorMix(paper,ink,.28),'stroke-width':1});
    const fold=part(group,'ear','path',{fill:colorMix(paper,ink,.23)}),stripe=part(group,'spine','rect',{x:0,y:0,fill:accent});
    const code=part(group,'id','text',{'font-family':MONO,'font-weight':700,fill:ink},id);
    const upper=part(group,'rule','line',{stroke:ink,'stroke-width':1.6,opacity:.35});
    // A seal distinguishes a category; it must not imply “approved” or
    // “unknown” when the source did not say so.
    const seal=part(group,'seal','g',{stroke:accent,'stroke-width':3.4,fill:'none'});
    const outlines={square:'M-15 -15h30v30h-30Z',triangle:'M0 -18L17 13H-17Z',diamond:'M0 -18L18 0L0 18L-18 0Z',plus:'M-16 0H16 M0-16V16'};
    if(outlines[mark])svg(seal,'path',{d:outlines[mark]});else svg(seal,'circle',{r:16});
    if(mark==='ring')svg(seal,'circle',{r:7});
    if(spec.markText)svg(seal,'text',{x:0,y:6,'text-anchor':'middle','font-family':SANS,'font-size':16,'font-weight':700,fill:accent,stroke:'none'},spec.markText);
    const heading=part(group,'title','text',{'font-family':SANS,'font-weight':685,fill:ink},title);
    const detail=part(group,'detail','text',{'font-family':SANS,'font-weight':515,fill:ink},String(spec.detail||''));
    for(const n of [heading,detail])n.setAttribute('data-live-cell','');
    const foot=part(group,'foot','text',{'font-family':SANS,'text-anchor':'end','font-weight':650,fill:accent},String(spec.footer||category));
    const unit=part(group,'unit','path',{fill:'none',stroke:accent,'stroke-width':2,'stroke-dasharray':'4 6'});
    for(const fixed of [code,unit,seal,foot])fixed.setAttribute('data-live-fixed','');
    const state={group,stops,ss,body,fold,stripe,code,upper,seal,heading,detail,foot,unit,
      width:w,height:h,units,spec:{...spec,id,category,title,paper},ink,accent};
    shapes.set(group,state);
    group._setTicket=()=>{
      const title=heading.textContent,description=detail.textContent;
      group.setAttribute('aria-label',[id,title,category,description].join(' · '));
      state.names=[title,description];
      const common=spec.commonAspect||w/h;
      state.labels=[lines(title,common*.85/.155),lines(description,common*.85/.103)];
      drawCard(state,w,h,units?1:0,0,null);
    };
    group._setTicket();
    return state;
  }
  const em=(s,mono=false)=>Array.from(s).reduce((n,c)=>n+(/[\x20-\x7e]/.test(c)?mono?.618:/[WwMm@%&]/.test(c)?.95:/[liI .,()<>！|]/.test(c)?.36:.655:1.024),0);
  const fit=(s,sz,w,mono=false)=>Math.min(sz,w/Math.max(.3,em(s,mono)));
  const breaker=Intl.Segmenter?new Intl.Segmenter('zh-CN',{granularity:'word'}):null;
  function lines(s,limit){
    const a=Array.from(s);if(a.length<2||em(s)<=limit*1.155)return [s];
    const breaks=breaker?new Set([...breaker.segment(s)].map(o=>o.index)):null;
    let best=-1,score=Infinity;
    for(let i=1;i<a.length;i++){
      if(/[（“「]/.test(a[i-1])||/[。？！：；、，）」”]/.test(a[i])||/[A-Z\d]/i.test(a[i-1])&&/[A-Z\d]/i.test(a[i]))continue;
      const diff=Math.abs(em(a.slice(0,i).join(''))-em(a.slice(i).join('')))
       +(breaks&&!breaks.has(a.slice(0,i).join('').length)?7:0)+(a[i]==='奖'?6:0)
       -(/[，、：；]/.test(a[i-1])?3.95:0);
      if(diff<score){score=diff;best=i}
    }
    return best<1?[s]:[a.slice(0,best).join(''),a.slice(best).join('')]
  }
  // Text nodes retain one editable ordinal; their children are type runs.
  function setInk(n,lines,x,y,h,w,max){
    const sz=Math.min(max,h/(lines.length===1?1.16:2.48),...lines.map(t=>fit(t,max,w)));
    A(n,{x,y:y+.32*sz,'font-size':sz});
    if(lines.length===1){if(n.children.length||n.textContent!==lines[0])n.textContent=lines[0];return}
    if(n.children.length!==lines.length){n.replaceChildren();for(let i=0;i<lines.length;i++)svg(n,'tspan')}
    lines.forEach((s,i)=>{const run=n.children[i];word(run,s);A(run,{x,y:y+(i-.5)*sz*1.21+.32*sz})})
  }

  function drawCard(s,w,h,u,lift,target){
    const paper=colorMix(s.spec.paper,target?.spec.paper||s.spec.paper,u);
    const dark=luma(paper)<.3,clr=readable(paper,u<.5?s.ink:target?.ink||s.ink);
    const color=readable(paper,u<.5?s.accent:target?.accent||s.accent);
    const met=[colorMix(paper,'#211A11',.067),paper,colorMix(paper,'#FFFFFF',dark?.033:.13),colorMix(paper,dark?'#010718':'#B3966D',.097)];
    s.stops.forEach((n,i)=>A(n,{'stop-color':met[i]}));
    const d=bodyPath(w,h,u);A(s.body,{d});
    s.ss.forEach((n,i)=>A(n,{d,transform:'translate('+rounded((i+1)*(1.1+lift*3.6))+' '+rounded((i+1)*(3.2+lift*5.3))+')'}));
    const scale=Math.min(w/418,h/234),m=clamp(w*.061,6,42),column=w-2*m;
    const foldW=(1-u)*Math.min(24,w*.058,h*.105);
    A(s.fold,{d:'M'+rounded(w-foldW)+' 0v'+rounded(foldW)+'h'+rounded(foldW)+'Z',opacity:.89*(1-u)});
    A(s.stripe,{x:2+u*3,y:0,width:Math.min(12,8*scale)*(1-u*.7),height:h,opacity:1-u*.55,fill:color});
    const unit=String(u>.56?target?.spec.footer||s.spec.footer||s.spec.category:s.spec.footer||s.spec.category);
    // Reserve a column for both the seal and the category. A long serial
    // never extends into that space on a narrow unit.
    const codeWidth=column*clamp(.45+(.018*(s.spec.id.length-5)),.4,.59),sig=Math.min(19*scale,column*.058),right=w-m-4;
    const cy=h*.151,codeSize=fit(s.spec.id,Math.min(38*scale,h*.162,55),codeWidth,true);
    A(s.code,{x:m,y:cy+.34*codeSize,'font-size':codeSize,fill:clr});
    A(s.upper,{x1:m,y1:h*.293,x2:w-m,y2:h*.293,stroke:clr});
    const cx=right-sig;
    A(s.seal,{transform:'translate('+rounded(cx)+' '+rounded(cy)+') scale('+rounded(sig*.046)+')',stroke:color});
    word(s.foot,unit);
    const fsize=fit(unit,Math.min(25.5*scale,39),Math.max(6,column-codeWidth-2*sig-20));
    A(s.foot,{x:cx-sig-8*scale,y:cy+fsize*.34,'font-size':fsize,fill:color});
    A(s.unit,{d:'M'+m+' '+rounded(h*.942)+'H'+(w-m),opacity:u*.37,stroke:color});
    const [big,small]=s.labels;
    A(s.heading,{fill:clr});A(s.detail,{fill:clr});
    const area=h*(lerp(s.exposed||1,1,u)-.29);
    setInk(s.heading,big,m,h*.29+area*.304,area*.496,column,Math.min(68,44*scale));
    setInk(s.detail,small,m,h*.29+area*.72,area*.32,column,Math.min(41,26.2*scale));
  }

  function layout(ctx){
    const {root,layout:L}=ctx;
    if(!L||!Array.isArray(L.cards))return;
    for(const fixedKey of L.fixedKeys||[])ctx.object(root,fixedKey)?.setAttribute('data-live-fixed','');
    const path=ctx.cuts?.find(k=>k.type==='count'&&(L.mode==='pile'?k.from:k.to)===ctx.page.id);
    const peer=path&&ctx.pages.find(n=>n.id===(L.mode==='pile'?path.to:path.from));
    const linked=peer?.layouts.filter(l=>l.type==='ticket-bank').flatMap(l=>l.cards)||[];
    const ratio=c=>rectDims(c.w,400,42,1500)/rectDims(c.h,220,35,880);
    const made=[];
    L.cards.forEach(c=>{
      const g=ctx.object(root,c.key);if(!g||g.tagName.toLowerCase()!=='g')return;
      const mate=linked.find(k=>k.id===c.id&&k.category===c.category);
      // The same identifier keeps the same line breaks throughout a transfer,
      // even where the receiving paper has a different aspect ratio.
      const commonAspect=mate?Math.min(ratio(c),ratio(mate)):ratio(c);
      made.push(buildCard(g,{...c,commonAspect},L.mode==='units'));
    });
    // Respect deliberately overlapped legacy stacks. Measure the covered
    // area in ticket coordinates, before a hidden page has a screen CTM.
    if(L.mode!=='pile')return;
    const matrix=node=>{
      let m=new DOMMatrix();
      for(let e=node;e&&e!==root;e=e.parentNode){
        const t=e.transform?.baseVal;if(!t)continue;
        for(let j=t.numberOfItems-1;j>=0;j--){
          const a=t.getItem(j).matrix;
          m=new DOMMatrix([a.a,a.b,a.c,a.d,a.e,a.f]).multiply(m)
        }
      }
      return m
    };
    const cards=made.map(s=>({s,m:matrix(s.group)}));
    for(const {s,m} of cards){
      let safe=1;
      for(const other of cards){
        if(s===other.s||!(s.group.compareDocumentPosition(other.s.group)&Node.DOCUMENT_POSITION_FOLLOWING))continue;
        const toLocal=m.inverse().multiply(other.m);
        const a=new DOMPoint(0,0).matrixTransform(toLocal),b=new DOMPoint(other.s.width,0).matrixTransform(toLocal);
        if(b.x<=a.x)continue;
        const l=Math.max(0,a.x),r=Math.min(s.width,b.x);if(r-l<.28*s.width)continue;
        const y=x=>a.y+(x-a.x)*(b.y-a.y)/(b.x-a.x);
        const exposed=Math.min(y(l),y(r))/s.height;
        if(exposed>.58&&exposed<.98)safe=Math.min(safe,exposed-.012)
      }
      if(safe<1){s.exposed=safe;s.group.dataset.exposed=rounded(safe);s.group._setTicket()}
    }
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
    delete layer.dataset.countState;
    if(!v){
      layer.dataset.countState='rejected';
      return {render(t){fromRoot.style.visibility=t<.5?'visible':'hidden';toRoot.style.visibility=t<.5?'hidden':'visible';}};
    }
    const items=v.items, N=items.length,srcStyle=fromRoot.getAttribute('style'),dstStyle=toRoot.getAttribute('style');
    const waiting=[...new Set([v.number,...(c.resultKeys||[]).map(k=>ctx.object(toRoot,k)).filter(Boolean)])].map(el=>[el,el.getAttribute('style')]);
    const stage=svg(layer,'g',{'data-count-phase':'background','pointer-events':'none'});
    const shade=svg(stage,'path',{fill:paperColor(c.stageBg,'#202423')});
    const wipe=svg(stage,'path',{fill:paperColor(c.paperBg,'#C4442D')});
    const caption=svg(stage,'g',{},null),bg=paperColor(c.stageBg,'#202423'),flash=readable(bg,'#FCF2DA');
    svg(caption,'rect',{x:77,y:62,width:Math.min(1446,em(c.category)*42+68),height:78,fill:bg});
    svg(caption,'text',{x:107,y:116,'font-family':SANS,'font-size':fit(c.category,42,1360),'font-weight':680,fill:flash},c.category);
    const rig=svg(layer,'g',{'data-count-rig':'original-paper','pointer-events':'none','data-count-category':c.category});
    // Geometry is expressed in the same 1600×900 authoring space as the rest of the show.
    const mid=c.mid||{}, rows=N>3?2:1,cols=Math.ceil(N/rows);
    const mx=rectDims(mid.x,800,160,1440),my=rectDims(mid.y,448,150,750),gap=rectDims(mid.gap,N===2?80:48,10,140);
    const width=rectDims(mid.width,Math.min(445,(1405-(cols-1)*gap)/cols),80,550);
    items.forEach((it,j)=>{
      const col=j%cols,row=Math.floor(j/cols),lastCount=(row===rows-1?N-row*cols:cols);
      const mw=width,mh=Math.min(rows===2?226:315,Math.max(rows===2?217:252,mw*it.from.h/it.from.w));
      it.middle={x:mx+(col-(lastCount-1)/2)*(width+gap),y:my+(row-(rows-1)/2)*(mh+47)+(rows===1?(j%2?25:-25):0),
        w:mw,h:mh,angle:rows===2?(col%2?2:-2):((j%2?1:-1)*rectDims(mid.tilt,6,0,15))};
      it.destNode.style.visibility='hidden';it.srcNode.style.visibility='visible';it.srcNode.style.opacity='1';
      it.srcNode.dataset.travellingRecord=it.id;rig.appendChild(it.srcNode);
    });
    const stationary=[...fromRoot.querySelectorAll('text,image')].filter(n=>!n.closest('[data-record-id],defs,[data-stop-hidden]')).map(n=>[n,n.style.opacity]);
    let destroyed=false;
    function render(t){
      for(const [n,original] of stationary)n.style.opacity=t<=.02?original:String((1-phase(t,.02,.123))*Number(original||1));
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
        const u=phase(t,.48,.783);place(it.srcNode,it.s,po,u,Math.sin(Math.PI*t),it.d);
        it.srcNode.dataset.countUnit=String(j+1);it.destNode.style.visibility='hidden';
      });
      const reveal=phase(t,.835,.967);
      waiting.forEach(([el])=>{el.style.opacity=String(reveal);el.style.visibility=reveal<=0?'hidden':'visible';});
    }
    function destroy(){
      if(destroyed)return;destroyed=true;
      for(const [n,original]of stationary)n.style.opacity=original;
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
