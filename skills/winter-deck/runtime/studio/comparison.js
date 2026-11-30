// Discrete, zero-based comparisons. Preserve DOM nodes and true lengths even at zero.
(() => {
  const make=(tag,cls,txt,parent)=>{const el=document.createElement(tag);el.className=cls;if(txt!==undefined)el.textContent=txt;parent?.append(el);return el};
  const fmt=n=>new Intl.NumberFormat('zh-CN',{maximumSignificantDigits:12}).format(n);
  function mount(host,s,c) {
    host.replaceChildren(); const view=make('section','wc',undefined,host); view.dataset.direction=c.direction;
    const header=make('header','wc-head',undefined,view);
    if(s.kicker) make('div','wc-kicker',s.kicker,header);
    make('h1','wc-heading',s.title,header);
    if(s.body) make('p','wc-body',s.body,header);
    const read=make('div','wc-reading',undefined,view);
    make('div','wc-focuslabel','',read);
    const line=make('div','wc-measure',undefined,read);make('span','wc-number','',line);make('span','wc-unit',s.unit||'',line);
    make('p','wc-detail','',read);
    read.querySelector('.wc-focuslabel').dataset.cameraAnchor='detail';
    line.dataset.cameraAnchor='measure';
    const plot=make('div','wc-plot',undefined,view);plot.setAttribute('role','list');
    const max=Math.max(...s.items.map(it=>it.value),1e-300);
    // No implied ranking: keep the order and scale that the author supplied.
    s.items.forEach(it=>{
      const row=make('div','wc-row',undefined,plot);row.setAttribute('role','listitem');
      make('span','wc-label',it.label,row);
      const scale=make('span','wc-track',undefined,row);const bar=make('i','wc-bar',undefined,scale);bar.style.setProperty('--portion',String(it.value/max));
      make('span','wc-val',fmt(it.value)+(s.unit||''),row);
    }); update(host,s,c);
  }
  function update(host,s,c){
    const it=s.items[c.step];const q=sel=>host.querySelector(sel);
    q('.wc-focuslabel').textContent=it.label;q('.wc-number').textContent=fmt(it.value);q('.wc-detail').textContent=it.detail||'';
    host.querySelectorAll('.wc-row').forEach((el,i)=>{el.classList.toggle('wc-selected',i===c.step);if(i===c.step){el.setAttribute('aria-current','step');el.dataset.cameraAnchor='visual';}else{el.removeAttribute('aria-current');delete el.dataset.cameraAnchor;}});
  }
  window.WinterComparison={mount,update};
})();
