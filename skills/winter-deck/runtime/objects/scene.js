/* Two reusable physical objects: indexed cards, and an original viewed through a registered
   aperture. All poses are evaluated from a continuous cursor. The SVG nodes and source
   images stay alive on both legs of a trip; no screenshot/slide is ever animated. */
(() => {
  'use strict';
  const ns='http://www.w3.org/2000/svg';
  const edition=document.documentElement.dataset.edition,dark=edition==='scope',blue=edition==='block';
  // Tints belong to the card stock and desk, not to the submitted pixels.
  const ink=blue?'#122451':'#1a322e',muted=blue?'#415579':'#43564f',rule=blue?'#a7b6d1':'#b4b5a4',red=blue?'#193bb9':'#9b311f',
    clay=blue?'#2147d6':dark?'#ab4627':'#ab3822',
    register=dark?'#b8ede4':blue?'#273e87':'#36574e',board=dark?'#19404a':blue?'#dbe2f5':'#e1ded0',
    stock=dark?'#f3f0e4':blue?'#fbfcff':'#fffcf2',edge=blue?'#94a4c7':'#b1a992',bridge=dark?'#a4bebc':blue?'#899bba':'#807e70';
  const sans='-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",Arial,sans-serif',serif=blue||dark?sans:'"Songti SC","Noto Serif CJK SC",Georgia,serif',mono='ui-monospace,Menlo,Consolas,monospace';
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
    function gradient(name,stops,horizontal=false){
      const id=serial+name,g=S(defs,'linearGradient',{id,x1:0,y1:0,x2:horizontal?1:.73,y2:horizontal?0:1});
      for(const [offset,color,opacity=1]of stops)S(g,'stop',{offset,'stop-color':color,'stop-opacity':opacity});
      return 'url(#'+id+')'
    }
    const paper=gradient('paper',[[0,'#fff'],[.35,stock],[.93,blue?'#e9eefa':dark?'#e8e7db':'#f4f0e3'],[1,blue?'#e0e8fa':'#efe9dc']]);
    const edgeBand=gradient('rim',[[0,edge],[.24,blue?'#d3daea':'#e7deca'],[.9,edge],[1,blue?'#697eae':'#8b846e']],true);
    const tab=gradient('ribbon',[[0,clay],[.91,clay],[1,blue?'#0f268f':'#852716']]);
    const matTone=gradient('mat',[[0,blue?'#bbc8e3':'#c5c2b4'],[.1,blue?'#dde5f6':'#e4e1d6'],[1,blue?'#d3dff4':'#dbd9ce']]);
    const cast=S(defs,'filter',{id:serial+'shadow',x:'-21%',y:'-24%',width:'155%',height:'166%'});
    S(cast,'feGaussianBlur',{stdDeviation:10});
    const contact=S(defs,'filter',{id:serial+'contact',x:'-12%',y:'-20%',width:'132%',height:'146%'});
    S(contact,'feGaussianBlur',{stdDeviation:3});
    const ctx=document.createElement('canvas').getContext('2d'),labelCache=new Map();
    // Typeset only when the size/labels change. Keep CJK and Latin word breaks meaningful.
    function label(node,content,w,maxH,maxSize,minSize,opts={}){
      const family=opts.font||sans,wt=opts.weight||600,maxLines=opts.lines||2,s=String(content||'');
      w=Math.max(8,Math.round(w));maxH=Math.max(8,maxH);
      const fitKey=[s,w,rnd(maxH),rnd(maxSize),minSize,maxLines,wt,family,!!opts.balance].join('|');let o=labelCache.get(fitKey);
      if(!o){
        const tokens=[];
        for(const t of s.match(/[A-Za-z0-9_]+(?:[.,:/+–-][A-Za-z0-9_]+)*(?:%|％)?|\s+|[^\s]/gu)||[]){
          if(tokens.length&&(/^[，、。：；！？）》」”’%％,.;!?]$/u.test(t)||/[（《「“‘]$/u.test(tokens.at(-1))))tokens[tokens.length-1]+=t;
          else tokens.push(t)
        }
        let size=Math.max(minSize,Math.round(maxSize)),lines=[],lh=0;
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
        if(lines.length===2&&(opts.balance||ctx.measureText(lines[1]).width<w*.4)){
          let best=null;
          for(let k=1;k<tokens.length;k++){
            const left=tokens.slice(0,k).join('').trim(),right=tokens.slice(k).join('').trim();
            if(!left||!right||/^[，。、：；！？）%]/u.test(right))continue;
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
    function home(i,narrow){
      if(narrow){
        const cols=n<=3?1:2,rows=Math.ceil(n/cols),r=Math.floor(i/cols),inRow=Math.min(cols,n-cols*r);
        const width=cols===1?652:322,h=rows===2?383:259,gap=26;
        return box((720-(width*inRow+(inRow-1)*gap))/2+(width+gap)*(i%cols),
          (900-(h*rows+(rows-1)*gap))/2+(h+gap)*r,width,h)
      }
      const cols=n<=3?n:Math.ceil(n/2),rows=Math.ceil(n/cols),row=Math.floor(i/cols),h=rows===1?478:263;
      const wi=cols===1?598:cols===2?622:462,inRow=Math.min(cols,n-row*cols),gap=cols===2?42:35;
      return box((1600-(wi*inRow+gap*(inRow-1)))/2+(i%cols)*(wi+gap),rows===1?225:190+row*(h+32),wi,h);
    }
    const rail=(i,narrow)=>{
      if(narrow){const w=Math.min(178,(656-(n-1)*14)/n);return box((720-(n*w+(n-1)*14))/2+i*(w+14),725,w,114)}
      const h=Math.min(146,(500-(n-1)*14)/n),y=236+(500-(h*n+(n-1)*14))/2;
      return box(1024,y+i*(h+14),487,h);
    };
    const readRail=C(root,{'data-return-register-label':'','pointer-events':'none'});
    const railRule=L(readRail,{stroke:bridge,'stroke-width':1.5});
    const railTitle=T(readRail,{'font-size':24,fill:register,'font-weight':650},'原来的顺序');
    const railCount=T(readRail,{'text-anchor':'end',fill:register,'font-family':mono,'font-size':22,'font-weight':630});
    const ss=cards.map((c,i)=>{
      const g=C(slots),p=R(g,{'data-slot-id':c.id,fill:board,stroke:bridge,'stroke-dasharray':'8 7',rx:6,'stroke-width':1.7});
      const tag=T(g,{'font-family':mono,fill:register,'font-size':25,'font-weight':650},String(i+1).padStart(2,'0'));
      const name=T(g,{fill:register,'font-size':24,'font-weight':560},c.title);
      return {g,p,tag,name};
    });
    // Several cards may point to different evidence on a single sheet. Give each a
    // distinct preview from that image; opening the same node restores the whole original.
    const preview=cards.map((c,i)=>mode==='combined'&&c.focus&&c.image&&
      cards.some((v,j)=>j!==i&&v.image?.src===c.image.src));
    const nodes=cards.map((card,i)=>{
      const g=C(loose,{'data-card-id':card.id,'aria-label':card.title});
      S(g,'title',{},card.title+' · '+card.summary);
      const base=R(g,{fill:'#0d1718',rx:6,filter:'url(#'+serial+'contact)','pointer-events':'none'});
      const shadow=R(g,{fill:'#0c1415',rx:8,filter:'url(#'+serial+'shadow)','pointer-events':'none'});
      const lip=R(g,{fill:edgeBand,stroke:edge,rx:5,'stroke-width':1.15}),seam=R(g,{fill:'none',stroke:stock,'stroke-width':1.4,rx:4});
      const face=R(g,{'data-card-face':card.id,fill:paper,'stroke-width':1.35,rx:5});
      const spine=R(g,{fill:tab,'pointer-events':'none'}),trim=L(g,{stroke:rule,'stroke-width':1.6});
      const score=L(g,{stroke:rule,'stroke-width':1.4,opacity:.74});
      const id=T(g,{'font-family':mono,'font-weight':680,'text-anchor':'middle'}),kicker=T(g,{fill:muted,'data-kicker':card.id});
      const title=T(g,{'data-head':card.id}),summary=T(g,{fill:muted,'data-summary':card.id});
      const mat=R(g,{'data-stock-id':card.id,fill:matTone,stroke:edge,'stroke-width':1.1});
      // Some records are transparent ink transfers. Only change the sheet
      // behind the original, keeping one SVG image and the same aperture.
      if(card.image&&/^data:image\/(?:png|webp);/i.test(card.image.src)&&typeof Image!=='undefined'&&typeof paperBehind==='function'){
        const sample=new Image();
        sample.onload=()=>{
          const paper=paperBehind(sample);
          if(paper)set(mat,{fill:paper,'data-ink':paper==='#101923'?'light':'dark'})
        };
        sample.src=card.image.src
      }
      const cp=S(defs,'clipPath',{id:serial+'ap-'+i,clipPathUnits:'userSpaceOnUse'}),aperture=R(cp,{});
      const view=C(g,{'clip-path':'url(#'+serial+'ap-'+i+')','data-viewport-id':card.id});
      let image=null,area=null,corners=null,veil=null,halo=null;
      if(card.image){image=S(view,'image',{'data-image-id':card.id,href:card.image.src,x:0,y:0,width:card.image.width,height:card.image.height,preserveAspectRatio:'none',role:'img','aria-label':card.image.alt||card.title});
        if(card.focus){veil=P(view,{fill:'#18201e','fill-rule':'evenodd','pointer-events':'none'});halo=R(view,{fill:'none',stroke:'#fffdf2','stroke-width':5.8,'pointer-events':'none'});area=R(view,{'data-focus-id':card.id,fill:'none',stroke:'#ad3726','stroke-width':2.5});corners=P(view,{stroke:'#a63222','stroke-width':5,fill:'none','stroke-linejoin':'miter'});}
      }
      const inset=R(g,{fill:'none',stroke:'#263e3a','stroke-opacity':.18,'stroke-width':1.3,'pointer-events':'none'});
      const loc=C(g,{'data-locator-id':card.id,'pointer-events':'none'});
      const focusCaption=T(loc,{'font-size':21,'font-weight':560,fill:muted},'核对这一处'),focusName=T(loc,{fill:red});
      // The locator denotes a region. There is only one image node.
      const mOutline=R(loc,{fill:board,stroke:bridge,'stroke-width':1.8}),mView=R(loc,{fill:'#fafaf3','fill-opacity':.88,stroke:muted,'stroke-width':1.5}),
        mFocus=R(loc,{fill:'#bf3f23','fill-opacity':.28,stroke:'#a42e1a','stroke-width':2.4});
      const ticks=P(loc,{fill:'none',stroke:muted,'stroke-width':1.4});
      const error=T(g,{'font-size':26,fill:ink,'text-anchor':'middle','font-weight':630,display:'none'},'这份原件未能显示');
      if(image)image.addEventListener('error',()=>{
        set(g,{'data-image-failed':'true'});set(error,{display:'inline'});set(view,{visibility:'hidden'});
        root.dispatchEvent?.(new CustomEvent('wd-unavailable',{bubbles:true,detail:card.id}))
      });
      // The numbered tab stays in front as the rest of each card folds into
      // a narrower entry. During transit the number is never replaced by a blank.
      g.appendChild(spine);g.appendChild(id);
      return {g,base,shadow,lip,seam,face,spine,trim,score,id,kicker,title,summary,mat,image,area,veil,corners,halo,aperture,view,loc,inset,focusCaption,focusName,mOutline,mView,mFocus,ticks,error};
    });
    let lastSelected=-1;
    function render(index,t,narrow=false){
      index=lim(Math.round(Number(index)||0),0,n-1);t=lim(Number(t)||0,0,5);
      let raised,opened,zoom,cue;
      if(mode==='cardset'){raised=t<=1?t:1-(t-1)/4;opened=zoom=cue=0;}
      else if(mode==='document'){raised=opened=1;const v=lim(t,2,4);zoom=v<=3?sm(2.27,2.95,v):1-sm(3.04,3.82,v);cue=v<=3?sm(2.02,2.23,v):1-sm(3.79,4,v);}
      else if(t<=1){raised=t;opened=zoom=cue=0;}
      else if(t<=2){raised=1;opened=t-1;zoom=cue=0;}
      else if(t<=4){raised=opened=1;zoom=t<=3?sm(2.27,2.95,t):1-sm(3.04,3.82,t);cue=t<=3?sm(2.02,2.23,t):1-sm(3.79,4,t);}
      else{const k=t-4;opened=1-sm(0,.40,k);raised=1-sm(.35,1,k);zoom=cue=0;}
      const rack=lim((raised-.085)/.865),extract=sm(.12,.995,raised),open=sm(.035,.98,opened),isDoc=mode==='document';
      const extracted=narrow?box(40,91,640,528):box(78,216,851,478);
      // Adapt the mount to the source, then move the aperture and image
      // together. A portrait receipt need not float in a landscape void.
      const target=cards[index].image;
      const ratio=target?target.width/target.height:1.7;
      const fullH=narrow?lim(642/ratio+36,350,687):540;
      const fullW=!narrow&&ratio<1.28?lim(540*ratio+40,368,981):981;
      const apH=mix(fullH,687,zoom),apW=mix(fullW,981,zoom);
      const shrink=narrow?0:981-apW;
      const reader=narrow?box(22,(900-apH-143)/2,676,apH+143):box(67+shrink/2,164,1466-shrink,596);
      const railLeft=narrow?35:1025,railRight=narrow?685:1511,ry=narrow?688:205;
      set(railRule,{x1:railLeft,x2:railRight,y1:ry+13,y2:ry+13});
      set(railTitle,{x:railLeft,y:ry,'font-size':narrow?27:24});
      set(railCount,{x:railRight,y:ry});railCount.textContent=String(index+1).padStart(2,'0')+' / '+String(n).padStart(2,'0');
      if(index!==lastSelected){loose.appendChild(nodes[index].g);lastSelected=index}
      set(root,{'data-t':t,'data-selected':cards[index].id,'data-expanded':open,'data-zoom-progress':zoom,'data-cue-progress':cue});
      // A direct diagonal gather makes records cross. First give every sheet
      // its own row, then close the index from the side; transpose for mobile.
      const lane=sm(.01,.54,rack),gather=sm(.48,1,rack);
      set(readRail,{opacity:(isDoc?0:sm(.91,1,rack)*(1-sm(.04,.54,open)))});
      for(let i=0;i<n;i++){
        const active=i===index,c=cards[i],o=nodes[i],h=home(i,narrow),r=rail(i,narrow),sl=mb(h,r,lane),z=ss[i],isImage=!!o.image;
        if(narrow)sl.y=mix(h.y+h.h/2,r.y+r.h/2,gather)-sl.h/2;
        else sl.x=mix(h.x+h.w/2,r.x+r.w/2,gather)-sl.w/2;
        set(z.p,br(sl));set(z.tag,{x:narrow?sl.x+sl.w/2:sl.x+26,y:sl.y+sl.h/2+9,'text-anchor':narrow?'middle':'start','font-size':narrow?34:27});
        set(z.name,{display:narrow?'none':'inline',transform:'translate('+rnd(sl.x+92)+' '+rnd(sl.y+sl.h/2-15)+')'});
        if(!narrow)label(z.name,c.title,r.w-121,40,24,19,{lines:1,weight:540});
        set(z.g,{opacity:isDoc||!active?0:sm(.76,.985,rack)*(1-sm(.06,.6,open))});
        if(!active){set(o.g,{opacity:1-sm(.08,.8,open),'pointer-events':open>.04?'none':'auto'})}
        else{set(o.g,{opacity:1,'pointer-events':'auto'})}
        const rr=!active?lane:0,oo=active?open:0;
        let b=active?mb(mb(h,extracted,extract),reader,oo):sl;
        const lift=active?Math.sin(Math.PI*raised)*(1-open):0;
        // Start with a physical lift; only then does the unselected index compress to one side.
        if(active){b.y-=Math.min(narrow?36:48,Math.max(0,b.y-(narrow?25:176)))*Math.sin(Math.PI*sm(0,.71,raised))*(1-open);}
        const angle=active?(-2.65*lift-.95*extract*(1-open)):0;
        // Orthographic projection of the face as a plane in 3D. The slight banking happens
        // while the card is in transit; source documents settle exactly perpendicular to view.
        const pitch=active?(16*lift+2.8*extract)*(1-open):0,yaw=active?(-14.5*lift-3.8*extract)*(1-open):0;
        const rad=Math.PI/180,px=pitch*rad,py=yaw*rad;
        set(o.g,{transform:'translate('+rnd(b.x+b.w/2)+' '+rnd(b.y+b.h/2)+') rotate('+rnd(angle)+') matrix('+[Math.cos(py),Math.sin(px)*Math.sin(py),0,Math.cos(px),0,0].map(v=>+v.toFixed(7)).join(' ')+') translate('+rnd(-b.w/2)+' '+rnd(-b.h/2)+')','data-plane-pitch':pitch,'data-plane-yaw':yaw});
        const thickness=2.6+3.9*lift+1.8*extract*(active?1-oo:0);
        const shine=active?extract*(1-oo):0;
        set(o.base,{x:.85,y:thickness+2,width:b.w,height:b.h,opacity:dark?.48:.2});
        set(o.shadow,{x:mix(3,18,shine)+9*lift,y:mix(7,25,shine)+10*lift,width:b.w,height:b.h,opacity:(dark?.38:.14)+.12*lift});
        set(o.lip,{x:.8,y:thickness,width:b.w,height:b.h});
        set(o.seam,{x:.4,y:thickness*.6,width:b.w,height:b.h,opacity:.85});
        set(o.face,{x:0,y:0,width:b.w,height:b.h,stroke:active?(raised>.15?edge:clay):edge,'stroke-width':active&&raised<.15?2.5:1.3});
        const tall=h.h>300,stack=narrow&&n<=3,hm=narrow?20:tall?23:16,topH=tall?72:51,bottom=tall?93:65;
        const normal={
          pane:box(hm,topH,h.w-2*hm,h.h-topH-bottom),idX:hm,idY:tall?47:33,idS:tall?27:21,
          kickX:tall?119:99,kickY:tall?47:33,kickW:h.w-(tall?140:121),kickS:tall?25:20,
          title:box(hm,h.h-bottom+12,h.w-2*hm,bottom-20),titleS:tall?45:33
        };
        if(stack&&isImage){
          const pic=h.w*.43;
          Object.assign(normal,{pane:box(hm,hm,pic,h.h-2*hm),idX:pic+43,idY:63,idS:26,
            kickX:pic+128,kickY:63,kickW:h.w-pic-151,kickS:26,
            title:box(pic+43,86,h.w-pic-68,h.h-109),titleS:45})
        }else if(narrow)Object.assign(normal,{idY:36,idS:24,kickX:103,kickY:36,kickS:24,kickW:h.w-127,titleS:36});
        const ep=narrow?
          {pane:box(25,83,590,325),idX:25,idY:55,idS:32,kickX:127,kickY:55,kickW:478,kickS:30,title:box(25,421,591,89),titleS:52}:
          {pane:box(30,78,791,300),idX:30,idY:50,idS:29,kickX:142,kickY:50,kickW:680,kickS:27,title:box(30,391,790,68),titleS:51};
        const fp=narrow?
          {pane:box(17,124,642,apH),idX:23,idY:50,idS:27,kickX:125,kickY:50,kickW:519,kickS:25,title:box(25,60,625,55),titleS:40}:
          {pane:box(26,28,apW,540),idX:1045-shrink,idY:64,idS:26,kickX:1132-shrink,kickY:64,kickW:305,kickS:23,title:box(1045-shrink,87,385,114),titleS:48};
        const limH=r.h>=110,picW=isImage?Math.min(131,r.h*1.14):0,off=isImage?picW+32:21;
        const rp=narrow?
          {pane:box(8,8,r.w-16,r.h-16),idX:r.w/2-29,idY:69,idS:34,kickX:0,kickY:0,kickW:0,kickS:18,title:box(0,0,r.w,32),titleS:18}:
          {pane:box(10,10,Math.max(10,picW),r.h-20),idX:off,idY:limH?42:28,idS:limH?24:19,
           kickX:off+(limH?87:61),kickY:limH?42:28,kickW:r.w-off-(limH?103:84),kickS:limH?21:18,
           title:box(off,limH?55:34,r.w-off-15,r.h-(limH?64:37)),titleS:limH?32:24};
        const pl=(a,b,k)=>({pane:mb(a.pane,b.pane,k),title:mb(a.title,b.title,k),...Object.fromEntries(['idX','idY','idS','kickX','kickY','kickW','kickS','titleS'].map(q=>[q,mix(a[q],b[q],k)]))});
        const q=active?pl(pl(normal,ep,extract),fp,oo):pl(normal,rp,rr),vp=q.pane;
        // A pressed number tab changes stock as it leaves the register. Its
        // shadow lifts independently of the printed face; the original itself
        // receives no colour, texture, outline filter or fake highlight.
        const stampW=q.idS*2.42,stampH=q.idS*1.42,tagX=q.idX,tagY=q.idY-1.074*q.idS;
        const hidden=narrow&&rr>.54;
        const fade=1-Math.min(1,sm(.08,.35,oo)*(1-sm(.69,.94,oo)));
        const crossing=stack&&active&&isImage?1-sm(.02,.15,extract)*(1-sm(.88,.996,extract)):1;
        const trf=rr?1-sm(.008,.13,rr)*(1-sm(.965,1,rr)):fade*crossing;
        const tabAlpha=active?trf:1;
        set(o.spine,{x:tagX,y:tagY,width:stampW,height:stampH,rx:2,fill:active?tab:blue?'#dfe7fc':'#e3e4d9',opacity:tabAlpha});
        set(o.id,{x:tagX+stampW/2,y:q.idY,'font-size':q.idS,fill:active?'#fff':ink,opacity:tabAlpha});
        o.id.textContent=String(i+1).padStart(2,'0');
        set(o.trim,{x1:1026-shrink,y1:30,x2:1026-shrink,y2:566,opacity:oo*oo,display:oo>.01&&!narrow?'inline':'none','pointer-events':'none'});
        const ky=q.kickY-q.kickS;
        set(o.kicker,{transform:'translate('+rnd(q.kickX)+' '+rnd(ky)+')',opacity:trf,display:hidden?'none':'inline'});
        if(!hidden)label(o.kicker,c.kicker,q.kickW,44,q.kickS,Math.min(q.kickS,narrow?19:16),{weight:610,lines:1});
        let tb=q.title;
        if(!isImage){
          const homeText=box(hm,tall?78:57,h.w-2*hm,tall?150:85);
          const pullText=narrow?box(32,100,572,147):box(38,93,775,152);
          tb=active?mb(homeText,pullText,extract):mb(homeText,rp.title,rr);
        }
        const titleSize=isImage?q.titleS:mix(narrow?stack?47:38:tall?56:42,active?(narrow?55:63):rp.titleS,active?extract:rr);
        const maxLines=oo>.96&&narrow||rr>.92&&!limH?1:2;
        set(o.title,{transform:'translate('+rnd(tb.x)+' '+rnd(tb.y)+')',opacity:trf,display:hidden?'none':'inline'});
        const minTitle=rr>.8?17:narrow?26:24;
        const ht=hidden?0:label(o.title,c.title,tb.w,tb.h,titleSize,Math.min(titleSize,minTitle),{weight:670,lines:maxLines,font:serif,balance:true});
        const sx=isImage?1045-shrink:tb.x,sy=isImage?213:tb.y+ht+mix(narrow?25:tall?34:16,narrow?45:39,active?extract:0);
        const sop=isImage?(narrow?0:sm(.84,1,oo)):((narrow&&n>4?sm(.62,.95,active?extract:0):1)*(1-sm(.02,.32,rr)));
        const subMax=isImage?135:b.h-sy-(narrow?22:24);
        const subSize=isImage?25:mix(narrow?29:tall?29:22,narrow?33:32,active?extract:0);
        const canRead=sop>.01&&subMax>(narrow?31:20);
        set(o.summary,{transform:'translate('+rnd(sx)+' '+rnd(sy)+')',opacity:sop,display:canRead?'inline':'none','pointer-events':'none'});
        if(canRead)label(o.summary,isImage?(t<2.02?c.image.alt:c.summary):c.summary,isImage?375:b.w-2*tb.x,subMax,subSize,narrow?23:19,{lines:isImage?4:active&&extract>.8?6:narrow&&n===4?5:3,weight:490});
        set(o.score,{x1:sx,x2:isImage?1410-shrink:b.w-tb.x,y1:sy-(narrow?13:10),y2:sy-(narrow?13:10),opacity:canRead?sop*.88:0});
        const showPic=isImage&&!(narrow&&rr>.53);
        set(o.mat,{...br(vp),display:showPic?'inline':'none'});set(o.aperture,br(vp));
        set(o.inset,{...br(vp),display:showPic?'inline':'none'});
        set(o.view,{display:showPic?'inline':'none'});set(o.error,{x:vp.x+vp.w/2,y:vp.y+vp.h/2,'font-size':Math.min(27,vp.w/11)});
        if(isImage){
          const {width:iw,height:ih}=c.image;const rrct=c.focus?.rect||[0,0,1,1],fx=rrct[0]*iw,fy=rrct[1]*ih,fw=rrct[2]*iw,fh=rrct[3]*ih;
          const orig=fit(vp.w,vp.h,iw,ih),tar=Math.max(orig,Math.min(vp.w/(fw*1.25),vp.h/(fh*1.32)));
          const zoomP=active?zoom:0,crop=preview[i] ? .78*(1-oo) : 0;
          const sc=orig*Math.pow(tar/orig,Math.max(zoomP,crop));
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
            const lo=narrow?0:sm(.8,1,oo);
            set(o.loc,{transform:'translate('+rnd(-shrink)+' 0)',opacity:lo,display:lo>.001&&o.g.dataset.imageFailed!=='true'?'inline':'none'});
            if(lo>.001){
              set(o.focusCaption,{x:1046,y:387});
              set(o.focusName,{transform:'translate(1045 398)'});label(o.focusName,c.focus.label,380,58,31,20,{weight:650,lines:2});
              const ms=Math.min(285/iw,96/ih),mx=1045,my=467,mw=iw*ms,mh=ih*ms;
              set(o.mOutline,{x:mx,y:my,width:mw,height:mh});
              set(o.ticks,{d:'M'+(mx+mw+16)+' '+my+'h11M'+(mx+mw+21)+' '+my+'v'+mh+'M'+(mx+mw+16)+' '+(my+mh)+'h11'});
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
