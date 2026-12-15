// Shared by Node, the Edition selector, exported decks and single-study pages.
// Leave source data and model-owned geometry untouched. A hidden line retains
// its raw wording, and a blank override never turns into an accidental reset.
export function presentStudy(model,data,page,loc='研究页'){
  const check=(ok,msg)=>{if(!ok)throw Error(loc+'：'+msg)};
  const short=(x,n)=>typeof x==='string'&&!!x.trim()&&[...x].length<=n;
  const values={},sol=model.solution;
  if(data.kind==='window'){
    Object.assign(values,{people:data.lanes.length,duration:data.duration,focus:data.focus,shortest:sol.shortest,
      startCount:sol.count,maximum:sol.maximum,together:sol.together,
      limits:sol.limits.join('、'),ranges:sol.starts.map(([l,r])=>l===r?l:l+'–'+r).join('、')||'无'});
    if(sol.count){values.firstStart=sol.starts[0][0];values.lastStart=sol.starts.at(-1)[1]}
  }else if(data.kind==='timefold'){
    const totals=new Map(),first=new Set();
    for(const r of data.records){
      const sum=Math.round((r.first+r.extra)*100)/100;
      first.add(r.first);totals.set(sum,(totals.get(sum)||0)+1);
    }
    if(first.size===1)values.commonFirst=[...first][0];
    const focused=data.focus??sol.hidden[0];
    Object.assign(values,{focus:focused,distinct:totals.size,distribution:[...totals.entries()].sort((a,b)=>b[0]-a[0]).map(([sum,n])=>sum+' '+data.unit+'的有 '+n+' 个').join('，')});
    Object.assign(values,{count:sol.count,late:sol.late.length,hidden:sol.hidden.length,
      limit:data.limit,unit:data.unit,part:data.segments[0],extraName:data.segments[1]});
  }else if(data.kind==='globe'){
    values.bend=model.bend;values.origin=data.places[0].label;values.destination=data.places[1].label;
  }else if(data.kind==='clocks'){
    values.measure=data.measure;values.count=data.cohorts.length;
    values.dateResult=sol.dated?'都在 '+data.dates[sol.periods[0]]+' 降得最多':'降幅最大的日期并不相同';
    values.ageResult=sol.aged?'都在'+data.ages[sol.ages[0]]+'降得最多':'降幅最大的阶段并不相同';
  }else if(data.kind==='helix'){
    values.count=data.cycles.length;values.unit=data.unit;
  }else if(data.kind==='packing'){
    values.item=data.item;values.space=data.space;values.unit=data.unit;
  }else if(data.kind==='clearance'){
    values.required=data.required;values.unit=data.unit;
  }else if(data.kind==='pareto'){
    values.first=sol.options.find(o=>o.id===sol.pair[0]).label;
    values.alternative=sol.options.find(o=>o.id===sol.pair[1]).label;
    values.excluded=sol.options.find(o=>o.id===sol.witness).label;
    values.count=sol.options.length;values.kept=sol.frontier.length;
  }
  check(page.verbatim===undefined||typeof page.verbatim==='boolean','verbatim 必须为布尔值');
  const exact=!!page.verbatim;
  function fill(str,limit,vars=values){
    check(short(str,limit),'文案为空或超过 '+limit+' 字');
    if(exact)return str;
    const result=str.replace(/\{\{([^{}]+)\}\}/g,(_,name)=>{
      check(Object.hasOwn(vars,name)&&vars[name]!==undefined,'没有可用读数 '+name+'，请改写或核对数据');
      return String(vars[name]);
    });
    check(!/\{\{|\}\}/.test(result),'读数占位符不完整；原样展示双花括号请用 verbatim');
    check(short(result,limit),'读数展开后超过 '+limit+' 字，请精简或拆页');
    return result;
  }
  const {screen=[],body}=page;
  check(Array.isArray(screen)&&screen.length<=model.stops.length,'screen 需要按镜头顺序提供，不多于 '+model.stops.length+' 项');
  if(body!==undefined)fill(body,150);
  const stops=model.stops.map((st,i)=>{
    const o=screen[i]===undefined?{}:screen[i];
    check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>['title','copy','hide'].includes(k)),'第 '+(i+1)+' 步只接受 title、copy、hide');
    const {hide=[]}=o;
    check(Array.isArray(hide)&&hide.every(k=>['title','copy','metric'].includes(k))&&new Set(hide).size===hide.length,'hide 仅能列出 title、copy、metric');
    const vars={...values,metric:st.metric.value,label:st.metric.label};
    let title=o.title===undefined?(exact?'':st.title):fill(o.title,60,vars);
    let copy=o.copy===undefined?(body!==undefined?fill(body,150):exact?'':st.audience??st.copy):fill(o.copy,150,vars);
    if(hide.includes('title'))title='';
    if(hide.includes('copy'))copy='';
    return {...st,title,copy,hideMetric:hide.includes('metric'),autoTitle:st.title,autoCopy:st.audience??st.copy,vars};
  });
  // Projection-aware annotation. One ruler for single pages and bound books.
  // Models supply data and actual projected anchors, never markup from a brief.
  function lettering({project,hero=false,small=false,style='print',width=960,put}) {
    const ink=style==='scope'?{pen:'#edf7f6',muted:'#bbd3db',page:'#092533',warm:'#ffb36b',cool:'#91ddf5',green:'#78e5bd',rule:'#689394',white:'#122c34'}:
      style==='block'?{pen:'#11244a',muted:'#2a4467',page:'#f5f7fb',warm:'#ad3014',cool:'#1f49cf',green:'#125a53',rule:'#6982ac',white:'#ffffff'}:
      {pen:'#172c31',muted:'#40585e',page:'#faf7ed',warm:'#9f331d',cool:'#155771',green:'#116348',rule:'#859690',white:'#ffffff'};
    const round=x=>+(+x).toFixed(2),safe=v=>String(v).replace(/[<>&"']/g,k=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[k]));
    const color=c=>ink[c]||c||ink.pen;
    const out=(tag,opts,text)=>{
      if(hero||opts.opacity<=.012)return;
      const attrs=Object.entries(opts).filter(([,v])=>v!==undefined).map(([k,v])=>k+'="'+safe(v)+'"').join(' ');
      put('<'+tag+' '+attrs+'>'+(text==null?'':safe(text))+'</'+tag+'>');
    };
    const left=(960-width)/2+15,right=960-left,cap=(n,a,b)=>Math.min(b,Math.max(a,n));
    const size=(s=23)=>small?Math.max(30,s):s;
    const length=(v,sz)=>[...String(v)].reduce((a,c)=>a+(c.codePointAt(0)>255?1:/[ .,:]/.test(c)?.34:.63),0)*sz;
    const text=(x,y,v,o={})=>{
      const sz=o.exact?o.size:size(o.size),halo=o.halo??4;
      const pos=o.anchor||'middle',width=length(v,sz),usable=Math.min(o.max||right-left,width*1.05),factor=pos==='start'?0:pos==='end'?1:.5;
      const tx=o.fixed?x:cap(x,left+usable*factor,right-usable*(1-factor));
      out('text',{x:round(tx),y:round(y),fill:color(o.color),'font-size':sz,'text-anchor':pos,'font-weight':o.weight||640,
        'textLength':width>usable?round(usable):undefined,'lengthAdjust':width>usable?'spacingAndGlyphs':undefined,
        'style':'font-family:var(--sans,PHT,system-ui,sans-serif);stroke:'+(halo?color(o.back||'page'):'none')+';stroke-width:'+halo+'px;paint-order:stroke;stroke-linejoin:round;',
        opacity:o.opacity},v);
    };
    const line=(points,c='pen',w=2,o={})=>out('polyline',{points:points.map(([x,y])=>round(x)+','+round(y)).join(' '),stroke:color(c),fill:'none','stroke-width':w,'stroke-dasharray':o.dash,'stroke-linecap':'round','stroke-linejoin':'round',opacity:o.opacity});
    const box=(x,y,w,h,c='page',o={})=>out('rect',{x:round(x),y:round(y),width:round(Math.max(0,w)),height:round(Math.max(0,h)),rx:o.radius||0,fill:color(c),stroke:color(o.stroke||'none'),'stroke-width':o.weight||1.5,opacity:o.opacity});
    const dot=(x,y,r,c,o={})=>out('circle',{cx:round(x),cy:round(y),r,fill:color(c),stroke:color(o.stroke||'none'),'stroke-width':o.weight||2,opacity:o.opacity});
    const tag=(x,y,v,o={})=>{
      const sz=size(o.size),h=sz+15,w=Math.min(right-left,Math.min(o.max||600,length(v,sz)+24)),cx=cap(x,left+w/2,right-w/2),cy=cap(y,12+h/2,548-h/2);
      box(cx-w/2,cy-h/2,w,h,o.back||'page',{opacity:o.opacity,radius:o.radius??3,stroke:o.border||'none'});
      text(cx,cy+.34*sz,v,{...o,anchor:'middle',max:w-18,halo:0});return [cx,cy,w,h];
    };
    const point=(v,title,x,y,opts={})=>{
      const [a,b]=project(v),c=opts.color||'pen',op=opts.opacity,ox=cap(x,left+5,right-5),oy=cap(y,30,530);
      if(a<left-10||a>right+10||b<0||b>560)return;
      line([[a,b],[ox,oy]],'page',4,{opacity:op});
      line([[a,b],[ox,oy]],c,1.8,{opacity:op});
      dot(a,b,4.4,c,{stroke:'page',opacity:op});
      tag(ox,oy,title,opts);
    };
    return {small,hero,style,left,right,project,text,line,box,dot,tag,point,ink,cap,length,size};
  }
  return {...model,stops,values,lettering,heading:fill(page.title??data.title,120),
    notes:page.notes?fill(page.notes,3000):''};
}
