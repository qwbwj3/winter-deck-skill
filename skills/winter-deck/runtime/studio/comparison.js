// Discrete, zero-based comparisons. Preserve DOM nodes and true lengths even at zero.
(() => {
  const make=(tag,cls,txt,parent)=>{const el=document.createElement(tag);el.className=cls;if(txt!==undefined)el.textContent=txt;parent?.append(el);return el};
  const fmt=n=>new Intl.NumberFormat('zh-CN',{maximumSignificantDigits:15}).format(n);
  function mount(host,s,c) {
    host.replaceChildren(); const view=make('section','wc',undefined,host); view.dataset.direction=c.direction;
    const header=make('header','wc-head',undefined,view);
    if(s.kicker) make('div','wc-kicker',s.kicker,header);
    const title=make('h1','wc-heading',s.title,header);if([...s.title].length>20)view.dataset.heading='long';
    if(s.body) make('p','wc-body',s.body,header);
    const read=make('div','wc-reading',undefined,view);
    make('div','wc-focuslabel','',read);
    const line=make('div','wc-measure',undefined,read);make('span','wc-number','',line);make('span','wc-unit',s.unit||'',line);
    make('p','wc-detail','',read);
    read.querySelector('.wc-focuslabel').dataset.cameraAnchor='detail';
    line.dataset.cameraAnchor='measure';
    const plot=make('div','wc-plot',undefined,view);plot.setAttribute('role','list');
    const values=s.items.map(it=>it.value), max=Math.max(...values)||1;
    const chars=t=>[...t].reduce((m,k)=>m+(/[ -~]/.test(k)?.55:1),0);
    const wide=Math.max(...s.items.map(it=>chars(it.label))), units=chars(s.unit||'');
    const figures=Math.max(...values.map(n=>chars(fmt(n))));
    view.style.setProperty('--wc-fig',String(Math.max(2,figures)));
    view.style.setProperty('--wc-end',Math.max(3.4,Math.min(11,figures+units+1.2))+'em');
    view.style.setProperty('--wc-start',Math.max(3.2,Math.min(8,wide+.65))+'em');
    view.dataset.shape=wide>7||figures+units>7.5?'long':'normal';
    view.dataset.size=String(s.items.length);
    if(Math.max(...values)===0)view.dataset.empty='true';
    if(max>=2&&max<=6&&values.every(Number.isInteger)){
      view.dataset.discrete='true';plot.style.setProperty('--wc-part',(100/max)+'%');
    }
    // No implied ranking: keep the order and scale that the author supplied.
    s.items.forEach(it=>{
      const row=make('div','wc-row',undefined,plot);row.setAttribute('role','listitem');
      make('span','wc-label',it.label,row);
      const scale=make('span','wc-track',undefined,row);const bar=make('i','wc-bar',undefined,scale);bar.style.setProperty('--portion',String(it.value/max));
      make('span','wc-val',fmt(it.value)+(s.unit||''),row);row.dataset.zero=String(it.value===0);
    }); update(host,s,c);
  }
  function update(host,s,c){
    const it=s.items[c.step];const q=sel=>host.querySelector(sel);
    const view=q('.wc'),was=view.dataset.step;view.dataset.step=String(c.step);
    if(was!==undefined&&!c.reduced&&!c.seek){
      const read=q('.wc-reading');
      read.getAnimations().forEach(a=>a.cancel());
      read.animate([{opacity:.18,transform:'translateY('+(c.backward?-7:7)+'px)'},{opacity:1,transform:'none'}],{duration:300,easing:'ease-out'});
    }
    q('.wc-focuslabel').textContent=it.label;q('.wc-number').textContent=fmt(it.value);q('.wc-detail').textContent=it.detail||'';
    host.querySelectorAll('.wc-row').forEach((el,i)=>{el.classList.toggle('wc-selected',i===c.step);if(i===c.step){el.setAttribute('aria-current','step');el.dataset.cameraAnchor='visual';}else{el.removeAttribute('aria-current');delete el.dataset.cameraAnchor;}});
  }
  window.WinterComparison={mount,update};
})();
