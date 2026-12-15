// Preserve the count's provenance: one actual sorted sheet becomes one equal bar unit.
// Coordinates are captured from the visible model on each side of an authored boundary.
(() => {
  'use strict';
  const rect=n=>{
    if(!n)return null;
    const r=n.getBoundingClientRect();
    return [r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>=2&&r.height>=2?
      {x:r.left,y:r.top,w:r.width,h:r.height}:null;
  };
  const lerp=(a,b,t)=>a+(b-a)*t;
  const bound=(v,l,h)=>Math.max(l,Math.min(h,v));
  const flat='polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)';
  // getBoundingClientRect supplies the bounds, not the corners, of a tilted sheet.
  // Four zero-size markers inherit the parent's actual perspective matrix.
  function poly(n,r){
    const xy=[[0,0],[1,0],[1,1],[0,1]];
    const marks=xy.map(([x,y])=>{const e=document.createElement('span');
      e.style.cssText='position:absolute!important;display:block!important;width:0!important;height:0!important;min-width:0!important;min-height:0!important;inset:auto!important;margin:0!important;padding:0!important;border:0!important;pointer-events:none!important;';
      e.style.setProperty('left',x*100+'%','important');e.style.setProperty('top',y*100+'%','important');
      n.append(e);return e;});
    try{
      const pts=marks.map(e=>e.getBoundingClientRect()).map(p=>[100*(p.left-r.x)/r.w,100*(p.top-r.y)/r.h]);
      return pts.every(p=>p.every(Number.isFinite))?
        'polygon('+pts.map(p=>p.map(v=>bound(v,0,100).toFixed(2)+'%').join(' ')).join(',')+')':flat;
    }finally{marks.forEach(e=>e.remove());}
  }
  function capture(root,scene,step){
    if(!root||!scene)return null;
    if(scene.kind==='dispatch'){
      const current=root.querySelector('.wd-sort-slip[data-item-index]'),i=Number(current?.dataset.itemIndex);
      if(!Number.isInteger(i)||i!==scene.items.length-1||(Number.isInteger(step)&&i!==step))return null;
      const active=scene.items[i],bin=active.bin;
      const tray=root.querySelector('.wd-sort-tray[data-bin="'+bin+'"][data-active="true"]');
      if(!tray || current?.dataset.bin!==String(bin))return null;
      const group=scene.items.map((v,k)=>({v,k})).filter(o=>o.k<=i&&o.v.bin===bin);
      if(!group.length||group.length>6)return null;
      const parked=[...tray.querySelectorAll('.wd-sort-parked[data-item-index]')];
      if(group.length!==parked.length+1)return null;
      const sheets=[];
      for(const {v,k} of group){
        const node=k===i?current:parked.find(el=>el.dataset.itemIndex===String(k));
        if(!node||node.dataset.itemLabel!==v.label)return null;
        const r=rect(node);if(!r)return null;
        sheets.push({index:k,label:v.label,r,poly:poly(node,r),node,color:getComputedStyle(node).backgroundColor});
      }
      return {kind:'dispatch',name:scene.bins[bin],sheets,ink:getComputedStyle(current).color};
    }
    if(scene.kind==='comparison'){
      const rows=[...root.querySelectorAll('.wc-row')],row=root.querySelector('.wc-selected'),i=rows.indexOf(row),val=scene.items[i];
      if(i<0||!val||(Number.isInteger(step)&&i!==step)||!Number.isSafeInteger(val.value)||val.value<1||val.value>6)return null;
      const node=row.querySelector('.wc-bar'),r=rect(node);
      if(!r||row.querySelector('.wc-label')?.textContent!==val.label)return null;
      const color=getComputedStyle(root.querySelector('.wc')||root).getPropertyValue('--wc-hot').trim()||
        getComputedStyle(node).backgroundColor;
      return {kind:'comparison',name:val.label,value:val.value,unit:scene.unit,r,color,node};
    }
    return null;
  }
  function matches(from,to){
    if(!from||!to||from.kind===to.kind)return false;
    const d=from.kind==='dispatch'?from:to,c=from.kind==='comparison'?from:to;
    return d.kind==='dispatch'&&c.kind==='comparison'&&d.name===c.name&&d.sheets.length===c.value&&
      // An amount, duration or percentage is not a count of receipts.
      !/(?:%|％|元|小时|分钟|秒|公里|千瓦|公斤|千克|公升|米|升|毫|吨|时长|万元|率|kg|MB|kWh|[¥$€￥])/iu.test(c.unit||'');
  }
  function play(layer,from,to,ctx={}){
    if(!matches(from,to)||!layer?.isConnected||!Element.prototype.animate)return [];
    const rev=from.kind==='comparison',d=rev?to:from,c=rev?from:to;
    const host=rect(layer);if(!host)return [];
    const stack=document.createElement('div');stack.className='wd-count-bridge';stack.dataset.countDirection=rev?'split':'combine';
    stack.dataset.countCategory=d.name;stack.setAttribute('aria-hidden','true');layer.append(stack);
    layer.dataset.shot='count-units';
    const duration=ctx.duration||950, tween={duration,fill:'both',direction:rev?'reverse':'normal'};
    const animations=[],N=d.sheets.length,bar={x:c.r.x-host.x,y:c.r.y-host.y,w:c.r.w,h:c.r.h};
    // Fan the actual records into reading order, then compress their faces into a
    // ruler along the actual filled bar. The intermediate positions aren't data marks.
    const cols=Math.min(N,host.w<580?Math.min(2,N):Math.min(3,N)),rows=Math.ceil(N/cols);
    const gap=bound(host.w*.012,6,16),mw=bound((host.w*.82-gap*(cols-1))/cols,84,198);
    const mh=bound(host.h*.102,35,76),fanW=cols*mw+(cols-1)*gap,fanH=rows*mh+(rows-1)*gap;
    const avg=d.sheets.reduce((s,p)=>({x:s.x+(p.r.x-host.x+p.r.w/2)/N,y:s.y+(p.r.y-host.y+p.r.h/2)/N}),{x:0,y:0});
    const fx=bound(lerp(avg.x,bar.x+bar.w/2,.58)-fanW/2,4,host.w-fanW-4);
    // Leave the scene heading above the pockets; the old and new paragraphs never fly.
    // Keep the open records clear of neighbouring chart rows — hovering over the
    // next category at mid-shot suggests the wrong provenance.
    const idealFanY=lerp(avg.y,bar.y+bar.h/2,.49)-fanH/2;
    const above=bar.y-fanH-gap;
    const fy=bound(above>=60?Math.min(idealFanY,above):Math.min(bar.y+bar.h+gap,(host.h-fanH)*.52),55,host.h-fanH-4);
    function wa(target,frames){
      const animation=target.animate(frames,tween);animations.push(animation);return animation;
    }
    const loc=(r,o,clip,bg,grip='0px')=>({offset:o,left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px',clipPath:clip,backgroundColor:bg,borderRadius:grip,easing:'cubic-bezier(.34,.08,.23,1)'});
    const hide=el=>{if(el)wa(el,[{opacity:0,offset:0},{opacity:0,offset:1}]);};
    hide(c.node);
    const reading=c.node.closest('.wc')?.querySelector('.wc-reading');
    // The unit cannot be stranded after its number departs.
    if(reading)wa(reading,[{opacity:0,offset:0},{opacity:0,offset:.79},{opacity:1,offset:.97},{opacity:1,offset:1}]);
    const head=document.createElement('div');head.className='wd-count-category';
    head.textContent=d.name+' · '+N+' 条记录';
    Object.assign(head.style,{left:(fx+fanW*.5)+'px',top:Math.max(5,fy-48)+'px'});
    stack.append(head);wa(head,[{opacity:0,offset:0},{opacity:0,offset:.28},{opacity:1,offset:.39},{opacity:1,offset:.61},{opacity:0,offset:.72},{opacity:0,offset:1}]);
    d.sheets.forEach((p,j)=>{
      hide(p.node);
      const u=document.createElement('div');u.className='wd-count-unit';u.dataset.countUnit='';u.dataset.itemIndex=p.index;u.dataset.itemLabel=p.label;u.dataset.unitPosition=String(j+1);u.dataset.unitOf=String(N);stack.append(u);
      // Use only source text. If its first token is an actual record code use it;
      // if not, put the source's label on the slip with no invented business ID.
      const match=/^([A-Za-z]{1,4}[-_]?\d{1,7})[\s\u3000:：·/—-]+(.+)$/.exec(p.label);
      const face=document.createElement('div');face.className='wd-count-face';face.style.color=d.ink;u.append(face);
      const id=document.createElement('b');id.className='wd-count-id';
      id.textContent=match?match[1]:String(p.index+1).padStart(2,'0');face.append(id);
      const t=document.createElement('span');t.textContent=match?match[2]:p.label;face.append(t);
      const a={x:p.r.x-host.x,y:p.r.y-host.y,w:p.r.w,h:p.r.h};
      const mid={x:fx+(j%cols)*(mw+gap),y:fy+Math.floor(j/cols)*(mh+gap),w:mw,h:mh};
      const segment={x:bar.x+j*bar.w/N,y:bar.y,w:bar.w/N,h:bar.h};
      u.dataset.endX=String(c.r.x+j*c.r.w/N);u.dataset.endWidth=String(c.r.w/N);
      const paper=p.color&&p.color!=='rgba(0, 0, 0, 0)'?p.color:'#e9dcbd';
      wa(u,[loc(a,0,p.poly,paper),loc(a,.045+j*.013,p.poly,paper),
        loc(mid,.326+j*.011,flat,'#f4e7c8','3px'),loc(mid,.602+j*.008,flat,'#f4e7c8','3px'),
        loc(segment,.92-j*.008,flat,c.color),loc(segment,1,flat,c.color)]);
      wa(face,[{opacity:0,offset:0},{opacity:0,offset:.11},{opacity:1,offset:.31},
        {opacity:1,offset:.62},{opacity:0,offset:.78},{opacity:0,offset:1}]);
      const seam=document.createElement('i');seam.className='wd-count-seam';u.append(seam);
      wa(seam,[{opacity:0,offset:0},{opacity:0,offset:.62},{opacity:j===0?0:.45,offset:.86},{opacity:0,offset:1}]);
    });
    return animations;
  }
  window.WinterCountBridge=Object.freeze({capture,matches,play});
})();
