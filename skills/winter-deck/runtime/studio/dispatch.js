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
    const root=el('section','wd-sort');root.dataset.direction=ctx.direction;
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
    const keys=scene.bins.map((name,i)=>{const k=el('div','wd-sort-key',undefined,legend);el('small','',seq(i),k);el('span','',name,k);el('b','wd-sort-bin-count','0',k);return k;});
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
    // The exact center in table coordinates. Transform is in the unrotated world's
    // axes; perspective and occlusion are supplied by the shared CSS-3D rig.
    const move=(lane,y,z,angle)=>'translate3d(calc('+lane+' * var(--lane)), '+y+'%, '+z+'px) rotateZ('+angle+'deg)';
    const end=move(i,0,22,-2);
    const from=s.flight && s.flight.playState==='running'?getComputedStyle(s.card).transform:null;
    s.flight?.cancel();s.card.style.transform=end;
    s.card.dataset.bin=i;s.card.dataset.itemIndex=String(ctx.step);s.card.dataset.itemLabel=item.label;s.slipId.textContent=seq(ctx.step)+' / '+seq(scene.items.length);s.slipTitle.textContent=item.label;s.slipFact.textContent=item.detail||'';
    s.meta.textContent='记录 '+seq(ctx.step)+' / '+seq(scene.items.length);s.label.textContent=item.label;
    s.detail.textContent=item.detail||'';s.dest.textContent='归入：'+scene.bins[i];
    s.keys.forEach((k,j)=>{k.dataset.active=String(j===i);s.slots[j].tray.dataset.active=String(j===i);
      const archived=scene.items.slice(0,ctx.step).map((row,k)=>({row,k})).filter(v=>v.row.bin===j);
      const count=archived.length;
      const value=k.querySelector('.wd-sort-bin-count');
      value.textContent=String(count+(j===i?1:0));
      value.setAttribute('aria-label',scene.bins[j]+'：'+value.textContent+' 条已分拣');
      if(j===i)k.dataset.cameraAnchor='measure';else delete k.dataset.cameraAnchor;
      s.slots[j].shadows.replaceChildren(...archived.map(({row,k:idx},k)=>{
        const sheet=el('i','wd-sort-parked');sheet.dataset.itemIndex=String(idx);sheet.dataset.itemLabel=row.label;
        sheet.style.setProperty('--z',(3+2*k)+'px');sheet.style.setProperty('--offset',(k*2)+'%');
        el('span','wd-sort-archive-id',seq(idx),sheet);return sheet;
      }));
    });
    // Enter from the feed lane only when advancing to a different record within the
    // sorter. An incoming cross-layout camera already directs attention on mount.
    if(prev!==null && prev!==ctx.step && !ctx.reduced && s.card.animate){
      const start=from||move(scene.items[prev].bin,-12,54,1);
      s.flight=s.card.animate([{transform:start},{transform:move((i+(scene.items[prev].bin))/2,-35,76,2),offset:.42},{transform:end}],
        {duration:680,easing:'cubic-bezier(.22,.70,.2,1)'});
    }
    s.step=ctx.step;
  }
  window.WinterDispatch={mount,update};
})();
