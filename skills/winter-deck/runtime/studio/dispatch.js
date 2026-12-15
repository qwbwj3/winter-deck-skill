/* Original CSS-3D sorting table: the destination, visible paper and reading column
   always derive from the same item. No timers advance the presentation. */
(() => {
  const state = new WeakMap();
  const el = (tag,cls,txt,par) => {
    const n=document.createElement(tag);n.className=cls;
    if(txt!==undefined)n.textContent=txt;if(par)par.append(n);return n;
  };
  const seq=i=>String(i+1).padStart(2,'0');
  function mount(host,scene,ctx){
    const old=state.get(host);old?.flight?.cancel();
    const root=el('section','wd-sort');root.dataset.direction=ctx.direction;root.dataset.bins=String(scene.bins.length);
    const head=el('header','wd-sort-head',undefined,root);
    if(scene.kicker)el('p','wd-sort-kicker',scene.kicker,head);
    el('h1','wd-sort-title',scene.title,head);
    if(scene.body)el('p','wd-sort-body',scene.body,head);
    const graphic=el('figure','wd-sort-figure',undefined,root);
    const platform=el('div','wd-sort-platform',undefined,graphic);
    platform.style.setProperty('--bins',scene.bins.length);
    const world=el('div','wd-sort-world',undefined,platform);
    el('div','wd-sort-rack',undefined,world);const slots=[];
    scene.bins.forEach((name,i)=>{
      const tray=el('div','wd-sort-tray',undefined,world);
      tray.style.setProperty('--i',i);tray.dataset.bin=i;tray.setAttribute('aria-hidden','true');
      el('div','wd-sort-base',undefined,tray);
      const shadows=el('div','wd-sort-stack',undefined,tray);
      el('div','wd-sort-lip',undefined,tray);
      el('b','wd-sort-rail-name',seq(i)+' / '+name,tray);
      slots.push({tray,shadows});
    });
    const card=el('div','wd-sort-slip',undefined,world);card.dataset.cameraAnchor='visual';
    const slipId=el('span','wd-sort-stamp','',card);
    const slipTitle=el('strong','wd-sort-slip-title','',card);
    const slipFact=el('span','wd-sort-slip-fact','',card);
    el('i','wd-sort-bars',undefined,card);
    const legend=el('figcaption','wd-sort-legend',undefined,graphic);legend.style.setProperty('--bins',scene.bins.length);
    const keys=scene.bins.map((name,i)=>{const k=el('button','wd-sort-key',undefined,legend);k.type='button';
      el('span','wd-sort-category',name,k);el('b','wd-sort-bin-count','0',k);el('small','wd-sort-receipts','',k);
      k.onclick=()=>{
        const active=state.get(host)?.step;
        const box=el('dialog','wd-sort-drawer',undefined,root),bar=el('header','',undefined,box);
        const cards=scene.items.map((it,n)=>({it,n})).filter(o=>o.n<=active&&o.it.bin===i);
        el('strong','',name+' · '+cards.length+' 条',bar);
        const close=el('button','','关闭',bar);close.type='button';close.onclick=()=>box.close();
        if(!cards.length)el('p','','到这一条为止，还没有记录归入这里。',box);
        cards.forEach(({it,n})=>{
          const cell=el('article','',undefined,box);
          el('span','',seq(n),cell);el('b','',it.label,cell);
          if(it.detail)el('p','',it.detail,cell);
        });
        box.onclose=()=>box.remove();box.onkeydown=e=>{if(e.key!=='Escape')e.stopPropagation()};box.showModal();close.focus();
      };return k;});
    const read=el('aside','wd-sort-read',undefined,root);
    const meta=el('div','wd-sort-meta','',read);
    const label=el('h2','wd-sort-label','',read);label.dataset.cameraAnchor='detail';
    const detail=el('p','wd-sort-detail','',read);
    const dest=el('p','wd-sort-dest','',read);
    host.replaceChildren(root);
    state.set(host,{root,card,slipId,slipTitle,slipFact,keys,slots,meta,label,detail,dest,step:null,flight:null});
    update(host,scene,ctx);
  }
  function update(host,scene,ctx){
    const s=state.get(host);if(!s){mount(host,scene,ctx);return;}
    const item=scene.items[ctx.step],i=item.bin,n=scene.bins.length;
    const prev=s.step==null?null:s.step;
    // seq converts a zero-based position, not the already one-based record count.
    const progress=seq(ctx.step)+' / '+String(scene.items.length).padStart(2,'0');
    // The exact center in table coordinates. Transform is in the unrotated world's
    // axes; perspective and occlusion are supplied by the shared CSS-3D rig.
    const move=(lane,y,z,angle)=>'translate3d(calc('+lane+' * var(--lane)), '+y+'%, '+z+'px) rotateZ('+angle+'deg)';
    const end=move(i,0,24,-1.35);
    const reverse=prev!==null&&prev>ctx.step;
    const animate=prev!==null&&prev!==ctx.step&&!ctx.reduced&&!ctx.seek&&s.card.animate;
    const departing=animate&&reverse?s.card.cloneNode(true):null;
    s.ghost?.remove();s.ghost=null;
    s.flight?.cancel();s.card.style.transform=end;
    s.card.dataset.bin=i;s.card.dataset.itemIndex=String(ctx.step);s.card.dataset.itemLabel=item.label;s.slipId.textContent=progress;s.slipTitle.textContent=item.label;s.slipFact.textContent=item.detail||'';
    s.meta.textContent='记录 '+progress;s.label.textContent=item.label;
    s.detail.textContent=item.detail||'';s.dest.textContent='归入'+(/[a-z0-9]$/i.test(scene.bins[i])?' ':'')+'「'+scene.bins[i]+'」';
    s.keys.forEach((k,j)=>{k.dataset.active=String(j===i);s.slots[j].tray.dataset.active=String(j===i);
      const archived=scene.items.slice(0,ctx.step).map((row,k)=>({row,k})).filter(v=>v.row.bin===j);
      const count=archived.length;
      const value=k.querySelector('.wd-sort-bin-count');
      value.textContent=String(count+(j===i?1:0));
      const entries=archived.map(({k})=>seq(k));if(i===j)entries.push(seq(ctx.step));
      k.querySelector('.wd-sort-receipts').textContent=entries.length?entries.join('  '):'—';
      k.title='查看已归入「'+scene.bins[j]+'」的记录';
      k.setAttribute('aria-label',scene.bins[j]+'，'+entries.length+' 条。查看记录');
      s.slots[j].tray.style.setProperty('--depth',count);
      value.setAttribute('aria-label',scene.bins[j]+'：'+value.textContent+' 条已分拣');
      if(j===i)k.dataset.cameraAnchor='measure';else delete k.dataset.cameraAnchor;
      s.slots[j].shadows.replaceChildren(...archived.map(({row,k:idx},k)=>{
        const sheet=el('i','wd-sort-parked');sheet.dataset.itemIndex=String(idx);sheet.dataset.itemLabel=row.label;
        sheet.style.setProperty('--z',(3+2*k)+'px');sheet.style.setProperty('--offset',(k*1.1)+'%');sheet.style.setProperty('--fan',Math.min(21,(count-k-(i===j?0:1))*4.7)+'%');
        el('span','wd-sort-archive-id',seq(idx),sheet);
        el('strong','wd-sort-archive-label',row.label,sheet);
        el('i','wd-sort-bars',undefined,sheet);
        return sheet;
      }));
    });
    // The new receipt never impersonates the previous one by leaving its tray.
    // On reverse lift the actual departing slip; the old stack is visible underneath.
    if(animate){
      const lane=reverse?scene.items[prev].bin:i;
      const feed=move(lane,-23,59,3.2);
      if(reverse){
        departing.className='wd-sort-slip wd-sort-departing';
        departing.removeAttribute('data-camera-anchor');departing.removeAttribute('data-item-index');
        departing.setAttribute('aria-hidden','true');s.card.parentElement.append(departing);s.ghost=departing;
        s.flight=departing.animate([{transform:move(lane,0,24,-1.35),opacity:1},{transform:feed,opacity:.88,offset:.60},{transform:move(lane,-36,66,5),opacity:0}],
          {duration:400,easing:'ease-out',fill:'both'});
        s.flight.finished.then(()=>departing.remove(),()=>departing.remove());
      }else{
        s.flight=s.card.animate([{opacity:0,transform:move(lane,-36,72,5)},{opacity:1,transform:feed,offset:.29},{opacity:1,transform:end}],
          {duration:535,easing:'cubic-bezier(.17,.60,.18,1)'});
      }
      const dest=s.keys[lane];
      dest.animate([{opacity:.68,transform:'translateY(-3px)'},{opacity:1,transform:'none'}],{duration:280,delay:reverse?110:260,fill:'backwards',easing:'ease-out'});
    }
    s.step=ctx.step;
  }
  window.WinterDispatch={mount,update};
})();
