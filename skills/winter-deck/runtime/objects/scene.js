/* Two reusable physical objects: indexed cards, and an original viewed through a registered
   aperture. All poses are evaluated from a continuous cursor. The SVG nodes and source
   images stay alive on both legs of a trip; no screenshot/slide is ever animated. */
(() => {
  'use strict';
  const ns='http://www.w3.org/2000/svg', ink='#272a25', muted='#68675b', rule='#c6c3b5', red='#ae422e', paper='#fffcf2', board='#e7e2d4';
  const sans='-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",Arial,sans-serif', serif='"Songti SC","Noto Serif CJK SC",Georgia,serif',mono='ui-monospace,Menlo,Consolas,monospace';
  let uid=0;
  const lim=(n,a=0,b=1)=>Math.max(a,Math.min(n,b)), mix=(a,b,t)=>a+(b-a)*t;
  const sm=(a,b,n)=>{const t=lim((n-a)/(b-a));return t*t*(3-2*t)};
  const rnd=n=>Math.round(n*1000)/1000;
  const S=(p,type,attrs={},text)=>{const e=document.createElementNS(ns,type);set(e,attrs);if(text!=null)e.textContent=text;p.append(e);return e};
  function set(e,attrs){for(const [k,v] of Object.entries(attrs)){const s=typeof v==='number'?String(rnd(v)):String(v);if(e.getAttribute(k)!==s)e.setAttribute(k,s)}return e}
  const C=(p,a={})=>S(p,'g',a),R=(p,a)=>S(p,'rect',a),L=(p,a)=>S(p,'line',a),P=(p,a)=>S(p,'path',a);
  const T=(p,a,txt)=>S(p,'text',{'font-family':sans,fill:ink,...a},txt);
  const box=(x,y,w,h)=>({x,y,w,h}), mb=(a,b,t)=>box(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.w,b.w,t),mix(a.h,b.h,t));
  const br=b=>({x:b.x,y:b.y,width:Math.max(.01,b.w),height:Math.max(.01,b.h)});
  const fit=(a,b,c,d)=> Math.min(a/c,b/d);
  function mount(svg,brief){
    const mode=brief.mode||'combined',cards=brief.cards,n=cards.length,serial='wd-obj-'+(++uid)+'-',defs=S(svg,'defs'),root=C(svg,{'data-object-scene':'','font-family':sans});
    const stem=serial+'film';
    const grad=S(defs,'linearGradient',{id:stem,x1:0,y1:0,x2:1,y2:1,gradientUnits:'objectBoundingBox'});
    S(grad,'stop',{offset:0,'stop-color':'#fffdf7'});S(grad,'stop',{offset:1,'stop-color':'#f3efe4'});
    const ctx=document.createElement('canvas').getContext('2d'),labelCache=new Map();
    // Typeset only when the size/labels change. Keep CJK and Latin word breaks meaningful.
    function label(node,content,w,maxH,maxSize,minSize,opts={}){
      const family=opts.font||sans,wt=opts.weight||600,maxLines=opts.lines||2,s=String(content||'');
      w=Math.max(8,Math.round(w));maxH=Math.max(8,maxH);
      const fitKey=[s,w,rnd(maxH),rnd(maxSize),minSize,maxLines,wt,family,!!opts.balance].join('|');let o=labelCache.get(fitKey);
      if(!o){
        const tokens=s.match(/[A-Za-z0-9_]+(?:[./+–-][A-Za-z0-9_]+)*|\s+|[^\s]/gu)||[];let size=Math.max(minSize,Math.round(maxSize)),lines=[],lh=0;
        if(opts.balance&&s){
          ctx.font=wt+' '+size+'px '+family;
          const one=ctx.measureText(s).width, snug=Math.floor(size*w/Math.max(1,one));
          // Never leave a large display title with one lonely glyph on its second line.
          if(one>w&&snug>=size*.78&&snug>=minSize)size=snug;
        }
        while(true){
          ctx.font=wt+' '+size+'px '+family;lines=[];let line='';
          for(const token of tokens){
            if(token.trim()===''&&line==='')continue;
            if(line&&ctx.measureText(line+token).width>w){lines.push(line.trimEnd());line=token.trimStart()}
            else line+=token;
          }
          if(line)lines.push(line.trimEnd());lh=size*1.19;
          if((lines.length<=maxLines&&lines.length*lh<=maxH&&lines.every(t=>ctx.measureText(t).width<=w+1))||size<=minSize)break;size-=1;
        }
        if(lines.length>maxLines){lines=lines.slice(0,maxLines);let last=lines[maxLines-1];while(last&&ctx.measureText(last+'…').width>w)last=Array.from(last).slice(0,-1).join('');lines[maxLines-1]=last+'…'}
        if(opts.balance&&lines.length===2&&ctx.measureText(lines[1]).width<w*.37){
          let best=null;
          for(let k=1;k<tokens.length;k++){
            const left=tokens.slice(0,k).join('').trim(),right=tokens.slice(k).join('').trim();
            if(!left||!right||/^[，。、：；！？）]/u.test(right))continue;
            const a=ctx.measureText(left).width,b=ctx.measureText(right).width,delta=Math.abs(a-b);
            if(a<=w&&b<=w&&(!best||delta<best.delta))best={delta,left,right};
          }
          if(best)lines=[best.left,best.right];
        }
        lines=lines.map(l=>{if(ctx.measureText(l).width<=w)return l;let bits=Array.from(l);while(bits.length&&ctx.measureText(bits.join('')+'…').width>w)bits.pop();return bits.join('')+'…'});
        o={size,lh,lines};if(labelCache.size>850)labelCache.clear();labelCache.set(fitKey,o);
      }
      set(node,{'font-family':family,'font-size':o.size,'font-weight':wt});
      const textKey=o.lines.join('\u241e');
      if(node.__textKey!==textKey){node.replaceChildren(...o.lines.map(line=>{const t=document.createElementNS(ns,'tspan');t.textContent=line;return t}));node.__textKey=textKey}
      Array.from(node.children).forEach((t,j)=>set(t,{x:0,y:o.size+j*o.lh}));
      return o.lines.length*o.lh;
    }
    const slots=C(root,{'data-card-register':''}), loose=C(root,{'data-card-collection':''});
    const home=(i)=>{
      const cols=n<=3?n:Math.ceil(n/2), rows=Math.ceil(n/cols), row=Math.floor(i/cols),h=rows===1?416:247;
      const wi=cols===1?598:cols===2?580:448;const inRow=Math.min(cols,n-row*cols),gap=cols===2?39:32;
      return box((1600-(wi*inRow+gap*(inRow-1)))/2+(i%cols)*(wi+gap),rows===1?240:180+row*(h+29),wi,h);
    };
    const rail=i=>{const h=Math.min(133,(460-(n-1)*12)/n),y=250+(460-(h*n+(n-1)*12))/2;return box(1025,y+i*(h+12),475,h)};
    const extracted=box(92,201,814,496),reader=box(67,164,1466,596);
    const readRail=C(root,{'data-return-register-label':'','pointer-events':'none'});
    L(readRail,{x1:1025,y1:221,x2:1500,y2:221,stroke:rule,'stroke-width':1.3});
    T(readRail,{x:1025,y:209,'font-size':22,fill:muted,'font-weight':600},'卡片原位');
    T(readRail,{x:1500,y:208,'text-anchor':'end',fill:muted,'font-family':mono,'font-size':17},String(n).padStart(2,'0')+'  /  INDEX');
    const ss=cards.map((c,i)=>{const g=C(slots),p=R(g,{'data-slot-id':c.id,fill:'#e6e1d3',stroke:'#b8af9f','stroke-dasharray':'8 6',rx:3,'stroke-width':1.5});
      const tag=T(g,{'font-family':mono,fill:red,'font-size':22,'font-weight':650},String(i+1).padStart(2,'0'));
      const name=T(g,{fill:muted,'font-size':22,'font-weight':550},'原位');return {g,p,tag,name};
    });
    const nodes=cards.map((card,i)=>{
      const g=C(loose,{'data-card-id':card.id,'aria-label':card.title});S(g,'title',{},card.title);
      const shadow=R(g,{fill:'#65573e',rx:5,'pointer-events':'none'}), edge=R(g,{fill:'#c3bba8',stroke:'#a9a28e',rx:3,'stroke-width':1});
      const face=R(g,{'data-card-face':card.id,fill:'url(#'+stem+')',stroke:'#afa998','stroke-width':1.5,rx:3});
      const spine=R(g,{fill:red,'pointer-events':'none'}),trim=L(g,{stroke:rule,'stroke-width':1.2});
      const id=T(g,{'font-family':mono,'font-weight':650,fill:red}), kicker=T(g,{fill:muted}),title=T(g,{}),summary=T(g,{fill:muted});
      const mat=R(g,{fill:'#e9e6dc',stroke:'#d7d1c2','stroke-width':1});
      const cp=S(defs,'clipPath',{id:serial+'ap-'+i,clipPathUnits:'userSpaceOnUse'}),aperture=R(cp,{});
      const view=C(g,{'clip-path':'url(#'+serial+'ap-'+i+')','data-viewport-id':card.id});
      let image=null,area=null,corners=null,veil=null,halo=null;
      if(card.image){image=S(view,'image',{'data-image-id':card.id,href:card.image.src,x:0,y:0,width:card.image.width,height:card.image.height,preserveAspectRatio:'none',role:'img','aria-label':card.image.alt||card.title});
        if(card.focus){veil=P(view,{fill:'#18201e','fill-rule':'evenodd','pointer-events':'none'});halo=R(view,{fill:'none',stroke:'#fffdf2','stroke-width':5.8,'pointer-events':'none'});area=R(view,{'data-focus-id':card.id,fill:'none',stroke:'#ad3726','stroke-width':2.5});corners=P(view,{stroke:'#a63222','stroke-width':5,fill:'none','stroke-linejoin':'miter'});}
      }
      const loc=C(g,{'data-locator-id':card.id,'pointer-events':'none'}),focusCaption=T(loc,{'font-size':20,'font-weight':600,fill:muted},'原件定位'),focusName=T(loc,{fill:red});
      // This map represents the outline of the source, not a second instance of its pixels.
      const mOutline=R(loc,{fill:'none',stroke:'#a8a394','stroke-width':1.3}),mView=R(loc,{fill:'#a94632','fill-opacity':.08,stroke:ink,'stroke-width':1.3}),mFocus=R(loc,{fill:'#ad412c','fill-opacity':.23,stroke:red,'stroke-width':1.8});
      return {g,shadow,edge,face,spine,trim,id,kicker,title,summary,mat,image,area,veil,corners,halo,aperture,view,loc,focusCaption,focusName,mOutline,mView,mFocus};
    });
    let lastSelected=-1;
    function render(index,t){
      index=lim(Math.round(Number(index)||0),0,n-1);t=lim(Number(t)||0,0,5);
      let raised,opened,zoom,cue;
      if(mode==='cardset'){raised=t<=1?t:1-(t-1)/4;opened=zoom=cue=0;}
      else if(mode==='document'){raised=opened=1;const v=lim(t,2,4);zoom=v<=3?sm(2.27,2.95,v):1-sm(3.04,3.82,v);cue=v<=3?sm(2.02,2.23,v):1-sm(3.79,4,v);}
      else if(t<=1){raised=t;opened=zoom=cue=0;}
      else if(t<=2){raised=1;opened=t-1;zoom=cue=0;}
      else if(t<=4){raised=opened=1;zoom=t<=3?sm(2.27,2.95,t):1-sm(3.04,3.82,t);cue=t<=3?sm(2.02,2.23,t):1-sm(3.79,4,t);}
      else{const k=t-4;opened=1-sm(0,.40,k);raised=1-sm(.35,1,k);zoom=cue=0;}
      const rack=sm(.21,.93,raised),extract=sm(.08,.98,raised),open=sm(0,1,opened),isDoc=mode==='document';
      if(index!==lastSelected){loose.appendChild(nodes[index].g);lastSelected=index}
      set(root,{'data-t':t,'data-selected':cards[index].id,'data-expanded':open,'data-zoom-progress':zoom,'data-cue-progress':cue});
      set(readRail,{opacity:(isDoc?0:rack*(1-sm(.04,.54,open)))});
      for(let i=0;i<n;i++){
        const active=i===index,c=cards[i],o=nodes[i],h=home(i),r=rail(i),sl=mb(h,r,rack),z=ss[i],isImage=!!o.image;
        set(z.p,br(sl));set(z.tag,{x:sl.x+21,y:sl.y+sl.h/2+8});set(z.name,{x:sl.x+83,y:sl.y+sl.h/2+8});
        set(z.g,{opacity:isDoc?0:(1-sm(.04,.8,open))});
        if(!active){set(o.g,{opacity:1-sm(.08,.8,open),'pointer-events':open>.04?'none':'auto'})}
        else{set(o.g,{opacity:1,'pointer-events':'auto'})}
        const rr=!active?rack:0,oo=active?open:0;
        let b=active?mb(mb(h,extracted,extract),reader,oo):sl;
        const lift=active?Math.sin(Math.PI*raised)*(1-open):0;
        // Start with a physical lift; only then does the unselected index compress to one side.
        if(active){b.y-=Math.min(58,b.y-153)*Math.sin(Math.PI*sm(0,.75,raised))*(1-open);}
        const angle=active?(-1.8*lift-1.3*extract*(1-open)):0;
        // Orthographic projection of the face as a plane in 3D. The slight banking happens
        // while the card is in transit; source documents settle exactly perpendicular to view.
        const pitch=active?(12*lift+5*extract)*(1-open):0,yaw=active?(-10*lift-6*extract)*(1-open):0;
        const rad=Math.PI/180,px=pitch*rad,py=yaw*rad;
        set(o.g,{transform:'translate('+rnd(b.x+b.w/2)+' '+rnd(b.y+b.h/2)+') rotate('+rnd(angle)+') matrix('+[Math.cos(py),Math.sin(px)*Math.sin(py),0,Math.cos(px),0,0].map(v=>+v.toFixed(7)).join(' ')+') translate('+rnd(-b.w/2)+' '+rnd(-b.h/2)+')','data-plane-pitch':pitch,'data-plane-yaw':yaw});
        set(o.shadow,{x:mix(2,9,active?raised:0),y:mix(4,15,active?raised:0)*(1-.65*oo),width:b.w,height:b.h,opacity:(.14+.08*lift)*(1-.55*rr)});
        set(o.edge,{x:1,y:mix(2.5,6.8,active?raised:0)*(1-.55*oo),width:b.w,height:b.h});
        set(o.face,{x:0,y:0,width:b.w,height:b.h,stroke:active?(raised>.15?'#9d9585':'#ad7864'):'#b7b19f'});
        const tall=h.h>300,hm=tall?23:17,topH=tall?64:45,bottom=tall?84:58;
        const normal={
          pane:box(hm,topH,h.w-2*hm,h.h-topH-bottom),idX:hm,idY:tall?40:29,idS:tall?24:19,
          kickX:tall?109:91,kickY:tall?40:29,kickW:h.w-(tall?130:108),kickS:tall?22:17,
          title:box(hm,h.h-bottom+13,h.w-2*hm,bottom-22),titleS:tall?40:31
        };
        const ep={pane:box(32,71,750,316),idX:32,idY:43,idS:25,kickX:127,kickY:43,kickW:644,kickS:23,title:box(32,402,748,75),titleS:46};
        const fp={pane:box(26,28,981,540),idX:1048,idY:66,idS:25,kickX:1122,kickY:66,kickW:308,kickS:19,title:box(1048,89,377,132),titleS:47};
        const limH=r.h>=105,rp={pane:box(9,8,Math.min(117,r.h*1.12),r.h-16),idX:limH?153:112,idY:limH?40:27,idS:limH?20:17,kickX:limH?216:166,kickY:limH?38:26,kickW:244,kickS:limH?16:13,title:box(limH?153:112,limH?49:32,limH?307:346,r.h-(limH?58:37)),titleS:limH?28:22};
        if(!isImage){rp.idX=20;rp.kickX=85;rp.kickW=r.w-103;}
        const pl=(a,b,k)=>({pane:mb(a.pane,b.pane,k),title:mb(a.title,b.title,k),...Object.fromEntries(['idX','idY','idS','kickX','kickY','kickW','kickS','titleS'].map(q=>[q,mix(a[q],b[q],k)]))});
        const q=active?pl(pl(normal,ep,extract),fp,oo):pl(normal,rp,rr),vp=q.pane;
        set(o.spine,{x:0,y:0,width:active?5:2,height:b.h,opacity:active?.94:.14});
        set(o.trim,{x1:1019,y1:30,x2:1019,y2:566,opacity:oo*oo,display:oo>.01?'inline':'none','pointer-events':'none'});
        set(o.id,{x:q.idX,y:q.idY,'font-size':q.idS,fill:active?red:muted});o.id.textContent=String(i+1).padStart(2,'0')+' /';
        const ky=q.kickY-q.kickS;set(o.kicker,{transform:'translate('+rnd(q.kickX)+' '+rnd(ky)+')'});
        label(o.kicker,c.kicker||c.id,q.kickW,31,q.kickS,13,{weight:600,lines:1});
        let tb=q.title;
        if(!isImage){
          tb=box(mix(hm,36,active?extract:0),mix(h.h*.25,113,active?extract:0),b.w-2*mix(hm,36,active?extract:0),b.h*.34);
          if(!active&&rr>0)tb=mb(tb,box(20,35,r.w-44,r.h-39),rr);
        }
        set(o.title,{transform:'translate('+rnd(tb.x)+' '+rnd(tb.y)+')'});
        label(o.title,c.title,tb.w,tb.h,!isImage?mix(q.titleS,q.titleS+15,1-rr):q.titleS,16,{weight:650,lines:2,font:serif,balance:true});
        const sx=isImage?1048:tb.x,sy=isImage?240:tb.y+tb.h+5;
        const sop=isImage?sm(.77,1,oo)*(c.summary?1:0):(1-rr);
        set(o.summary,{transform:'translate('+rnd(sx)+' '+rnd(sy)+')',opacity:sop,display:sop>.001?'inline':'none','pointer-events':'none'});
        if(sop>.001)label(o.summary,c.summary,isImage?370:b.w-2*tb.x,isImage?100:b.h-(tb.y+tb.h+28),isImage?24:mix(24,31,active?extract:0),16,{lines:3,weight:460});
        set(o.mat,{...br(vp),display:isImage?'inline':'none'});set(o.aperture,br(vp));
        if(isImage){
          const {width:iw,height:ih}=c.image;const rrct=c.focus?.rect||[0,0,1,1],fx=rrct[0]*iw,fy=rrct[1]*ih,fw=rrct[2]*iw,fh=rrct[3]*ih;
          const orig=fit(vp.w,vp.h,iw,ih),tar=Math.max(orig,Math.min(vp.w/(fw*1.25),vp.h/(fh*1.32)));
          const zoomP=active?zoom:0,sc=orig*Math.pow(tar/orig,zoomP);
          const clampOffset=(f,a,k)=>k<=a?(a-k)/2:lim(f,a-k,0);
          const tx=clampOffset(vp.w/2-(fx+fw/2)*tar,vp.w,iw*tar);
          const ty=clampOffset(vp.h/2-(fy+fh/2)*tar,vp.h,ih*tar);
          // Interpolate in scale space so a registered detail stays on its approach path.
          const k=tar>orig+.000001?(sc-orig)/(tar-orig):zoomP;
          const ix=vp.x+mix((vp.w-iw*orig)/2,tx,k), iy=vp.y+mix((vp.h-ih*orig)/2,ty,k);
          set(o.image,{transform:'translate('+rnd(ix)+' '+rnd(iy)+') scale('+sc.toFixed(7)+')'});
          if(active)set(root,{'data-camera-scale':sc,'data-camera-full-scale':orig,'data-source-width':iw,'data-source-height':ih});
          if(o.area){
            const ax=ix+fx*sc,ay=iy+fy*sc,aw=fw*sc,ah=fh*sc,cu=active?cue:0;
            const bb=box(ax,ay,aw,ah);set(o.halo,{...br(bb),opacity:cu*.92});set(o.area,{...br(bb),opacity:cu*.94});
            const ex=ax+aw,ey=ay+ah,len=Math.min(22,aw*.2,ah*.2);
            const dl='M'+ax+' '+(ay+len)+'V'+ay+'h'+len+' M'+(ex-len)+' '+ay+'h'+len+'v'+len+' M'+ex+' '+(ey-len)+'v'+len+'h-'+len+' M'+(ax+len)+' '+ey+'h-'+len+'v-'+len;
            set(o.corners,{d:dl,opacity:cu});const outer='M'+vp.x+' '+vp.y+'h'+vp.w+'v'+vp.h+'h-'+vp.w+'Z';
            set(o.veil,{d:outer+'M'+ax+' '+ay+'h'+aw+'v'+ah+'h-'+aw+'Z',opacity:cu*(.18-.10*zoomP)});
            const lo=sm(.78,1,oo);set(o.loc,{opacity:lo,display:lo>.001?'inline':'none'});if(lo>.001){
              set(o.focusCaption,{x:1048,y:378});
              set(o.focusName,{transform:'translate(1048 389)'});label(o.focusName,c.focus.label,380,75,31,18,{weight:650,lines:2});
              const ms=Math.min(193/iw,81/ih),mx=1048,my=476,mw=iw*ms,mh=ih*ms;set(o.mOutline,{x:mx,y:my,width:mw,height:mh});
              const vx=lim((vp.x-ix)/sc,0,iw),vy=lim((vp.y-iy)/sc,0,ih),vx2=lim((vp.x+vp.w-ix)/sc,0,iw),vy2=lim((vp.y+vp.h-iy)/sc,0,ih);
              set(o.mView,{x:mx+vx*ms,y:my+vy*ms,width:(vx2-vx)*ms,height:(vy2-vy)*ms});set(o.mFocus,{x:mx+fx*ms,y:my+fy*ms,width:fw*ms,height:fh*ms});
            }
          }else set(o.loc,{opacity:0,display:'none'});
        }else set(o.loc,{opacity:0,display:'none'});
      }
    }
    render(0,mode==='document'?2:0);
    return {render,destroy(){root.remove();defs.remove()}};
  }
  window.WinterObjectsScene=Object.freeze({mount});
})();
