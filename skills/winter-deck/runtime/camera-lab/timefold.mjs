// Two sequential, non-overlapping durations share one physical scale.
// +X = first measured segment; -Z = the previously hidden segment.
// Looking with yaw 45° turns screen x into (first + extra) / sqrt(2).
export function makeStudy(b){
  const ok=(v,m)=>{if(!v)throw Error('工时折带：'+m)};
  const clean=(v,n)=>typeof v==='string'&&v.trim().length>0&&[...v].length<=n;
  ok(b?.kind==='timefold'&&[b.title,b.context,b.source].every(v=>clean(v,480)),'缺标题、计时口径或来源');
  ok(Array.isArray(b.segments)&&b.segments.length===2&&b.segments.every(v=>clean(v,8))&&b.segments[0]!==b.segments[1],'需要两段不同名称');
  ok([undefined,'deadline','reference'].includes(b.limitType),'limitType 只能是 deadline 或 reference');
  const reference=b.limitType==='reference',threshold=reference?'参照':'全程时限';
  const [part,extra]=b.segments,unit=b.unit;
  const valid=n=>Number.isFinite(n)&&n>=0&&n<=1e6&&n===Number(n.toFixed(2));
  ok(clean(unit,5)&&valid(b.limit)&&b.limit>0,'单位或时限错误');
  ok(b.overlap===false,'必须确认同一口径的两段不重叠（overlap:false）');
  ok(Array.isArray(b.records)&&b.records.length>=5&&b.records.length<=14,'选取 5–14 条可以逐件核对的原始记录');
  const seen=new Set(), plus=(x,y)=>Math.round((x+y)*100)/100;
  const data=b.records.map((r,i)=>{
    ok(r&&clean(r.id,6)&&r.id===r.id.trim()&&!seen.has(r.id.trim()),'缺失、重复或过长的记录 ID');
    seen.add(r.id.trim());ok(valid(r.first)&&valid(r.extra),'缺失或负时长不能当成零');
    const total=plus(r.first,r.extra);
    return {...r,id:r.id.trim(),total,late:total>b.limit,index:i};
  }).sort((a,z)=>z.total-a.total||a.index-z.index);
  const focus=b.focus===undefined?data.find(r=>r.first<=b.limit&&r.late):data.find(r=>r.id===b.focus);
  const hidden=data.filter(r=>r.late&&r.first<=b.limit),late=data.filter(r=>r.late);
  ok(focus&&hidden.includes(focus),'“讲哪一条”请选择只算第一段不超过'+(reference?'参照':'时限')+'、两段加起来却超过的记录。');
  ok(data.some(r=>!r.late),'请选择在界线两侧都有记录的样本');
  const N=data.length, fmt=n=>String(Number(n.toFixed(2))), dur=n=>fmt(n)+' '+unit;
  const f0=Math.max(...data.map(r=>r.first)),M=Math.max(data[0].total,b.limit),mult=7.45/M;
  const x=n=>n*mult,Y=i=>(.5-i/(N-1))*4.45,W=Math.min(.26,2.51/(N-1));
  const h=data.indexOf(focus);
  const intro=b.context.trim().match(/^([^。！？\n]{1,34}[。！？])/u)?.[1]||'';
  const waits=data.filter(d=>d.extra===Math.max(...data.map(it=>it.extra)));
  const longest=waits.length===1?(waits[0].id===focus.id?'这条记录的'+extra+'时间最长。':extra+'最长的是 '+waits[0].id+'，用了 '+dur(waits[0].extra)+'。'):'';
  const stops=[
    {label:[...part].length<=5?part:'单段',title:reference?'先看'+part+'，'+(late.length===hidden.length?'都没超过参照':(late.length-hidden.length)+' 条超过参照'):late.length===hidden.length?'只看'+part+'，都没超过时限':'只看'+part+'，有 '+(late.length-hidden.length)+' 条超时',
     copy:intro+part+'最长 '+dur(f0)+'。'+threshold+'是 '+dur(b.limit)+'，还要算上'+extra+'。',method:'按全程耗时降序排列，正面只看第一段，虚线标出参照值。',metric:{value:dur(focus.first),label:focus.id+' · 只计'+part},
     camera:{yaw:0,pitch:0,zoom:Math.min(1.08,7.10/Math.max(.1,x(Math.max(f0,b.limit)))),target:[x(Math.max(f0,b.limit))/2+.14,0,0]}},
    {label:[...extra].length<=5?extra:'另一段',title:focus.id+' 还要算上'+extra,
     copy:part+'用了 '+dur(focus.first)+'，'+extra+'用了 '+dur(focus.extra)+'。'+longest,method:'转向侧面，展开另一段。只有两段没有重叠、单位一致时才可以相加。',metric:{value:dur(focus.extra),label:focus.id+' · '+extra},
     camera:{yaw:30,pitch:26,zoom:.88,target:[x(f0)*.49,0,-x(Math.max(...data.map(r=>r.extra)))*.44]}},
    {label:'合计',title:'全程有 '+late.length+(reference?' 条超过参照':' 条超时'),method:'转到 45°，两段投影用同一比例相加。',copy:focus.id+'：'+part+' '+dur(focus.first)+'，'+extra+' '+dur(focus.extra)+'，合计 '+dur(focus.total)+'，超过'+(reference?'参照值':'时限')+' '+dur(plus(focus.total,-b.limit))+'。只算'+part+'会漏掉 '+hidden.length+' 条。',
     metric:{value:late.length+' / '+N,label:'超过 '+dur(b.limit)+'的记录'},camera:{yaw:45,pitch:0,zoom:1.09,target:[x(M)*.32,0,-x(M)*.18]}}
  ];
  function draw(api,step,t=step){
    const M=api.mark;
    const clamp=v=>Math.min(1,Math.max(0,v)),expose=clamp(t*2.3),sum=clamp((t-1.44)*2),head=1-clamp(t*2.45);
    const ink='#203d3a',accent='#b63821',soft='#9ab0a8',deep='#164e51';
    const face=(ps,c,op,stroke=c)=>api.face(ps,c,stroke,{opacity:op,layer:heroLayer});
    let heroLayer=0;
    const flat=(p,text,o)=>api.label(p,text,{color:ink,weight:670,size:16,...o});
    const line=(p,c,w,o)=>api.line(p,c,w,o);
    for(let i=N-1;i>=0;i--){
      const d=data[i],v=Y(i),za=-x(d.extra),a=x(d.first),front=[0,v,0],corner=[a,v,0],end=[a,v,za],hero=i===h;
      heroLayer=hero?.27:0;
      const main=hero?deep:'#65908b',endInk=d.late?accent:ink;
      const p=(X,Y,Z)=>[X,Y,Z];
      const bodyInk=hero?'#144c4d':'#4e8982',great=hero?'#c87525':'#d7a865';
      const still=Math.max(head,sum),turn=1-still;
      const visible=hero?1:.94-turn*.60;
      const inkB=hero?'#ea8d35':'#e7bb78';
      if(d.first>0){
        face([p(0,v-W/2,0),p(a,v-W/2,0),p(a,v+W/2,0),p(0,v+W/2,0)],main,visible);
        line([[0,v+W*.46,0],[a,v+W*.46,0]],'#d0e4dc',hero?2.4:1.35,{opacity:visible*.72,layer:hero?.33:.06});
        line([[0,v-W*.48,0],[a,v-W*.48,0]],bodyInk,hero?2:1.3,{opacity:visible*.94,layer:hero?.34:.06});
      }
      if(d.extra>0){
        face([p(a,v-W/2,0),p(a,v-W/2,za),p(a,v+W/2,za),p(a,v+W/2,0)],inkB,visible,'none');
        line([[a,v-W*.46,0],[a,v-W*.46,za]],great,hero?2.4:1.4,{opacity:visible*expose,layer:.12});
        line([[a,v+W*.47,0],[a,v+W*.47,za]],'#fff2ce',1.65,{opacity:visible*expose*.86,layer:.12});
        line([[a,v-W/2,0],[a,v+W/2,0]],'#fbf6ed',2.2,{opacity:expose,layer:.25});
      }
      // A tiny fold seam stays on the measured elbow, not on an arbitrary
      // screen column. A zero-length leg never receives a visible minimum.
      if(hero&&d.first>0&&d.extra>0)line([[a,v-W*.52,0],[a,v+W*.52,0]],'#81411e',1.2,{opacity:turn,layer:.41});
      if(M){
        const [left,level]=M.project(front),[k0,k1]=M.project(corner),[ex,ey]=M.project(end);
        const large=hero?25:21,hot=hero?'cool':'muted';
        const yLabel=level+(M.small?10:7);
        if(still>.01){
          const isSum=sum>head,num=isSum?d.total:d.first;
          const late=num>b.limit,atLimit=num===b.limit;
          const col=late?'warm':hero?'cool':'pen';
          const x0=M.cap(left-20,M.left+56,238);
          M.text(x0,yLabel,d.id,{size:large,max:Math.max(50,x0-M.left),weight:hero?780:570,anchor:'end',opacity:still,color:hot});
          const ty=isSum?ey:level,tx=isSum?ex:k0;
          const nx=M.right-17,nval=fmt(num);
          const labelSz=M.small&&N>11?25:large;
          const start=nx-M.length(nval,labelSz)-12;
          if(tx+9<start-10)M.line([[tx+10,ty],[start,ty]],'rule',1.2,{dash:'2 5',opacity:still*.60});
          if(late&&num>0)M.line([[tx,ty-8],[tx,ty+8]],'warm',4.2,{opacity:still});
          if(atLimit)M.dot(tx,ty,4.5,'page',{opacity:still,stroke:'pen'});
          M.text(nx,ty+(M.small?10:7),nval,{size:labelSz,exact:M.small&&N>11,anchor:'end',max:103,weight:hero?780:late?715:530,opacity:still,color:col});
        }
        if(hero&&turn>.01){
          const op=turn*clamp(1-Math.abs(t-1)*1.95);
          M.point(front,d.id,M.left+73,M.cap(level+40,78,502),{border:'cool',opacity:op,color:'cool',size:23,max:155});
          const firstTag=part+' '+dur(d.first),extraTag=extra+' '+dur(d.extra);
          const pA=[a/2,v,0],pB=[a,v,za*.68];
          M.point(pA,firstTag,323,M.cap(level+103,106,487),{color:'cool',border:'cool',size:24,opacity:op,max:287});
          M.point(pB,extraTag,693,M.cap(ey-77,58,384),{color:'warm',border:'warm',size:24,opacity:op,max:295});
          M.dot(k0,k1,5,'page',{stroke:'pen',opacity:op});
        }
        continue;
      }
      if(hero&&expose>.01)line([front,corner,end],ink,1.4,{layer:.3,opacity:expose*(1-sum),dash:'4 4'});
      if(head>.01||sum>.01||hero)flat(front,d.id,{dx:-14,dy:5,anchor:'end',size:hero?19:15,color:hero?deep:ink,opacity:hero?1:Math.max(head,sum)});
      if(sum>.01){
        if(d.late)line([[a,v-W/2,za],[a,v+W/2,za]],accent,4,{layer:1,opacity:sum});
        flat(end,fmt(d.total),{dx:11,dy:5,anchor:'start',color:endInk,opacity:sum});
      }
      if(hero){
        if(head>.01)flat(corner,dur(d.first),{dx:9,dy:5,anchor:'start',color:deep,opacity:head});
        if(1-Math.max(head,sum)>.05){
          api.dot(end,accent,4,{layer:1,opacity:1-Math.max(head,sum)});
          flat(end,'+ '+dur(d.extra),{dx:10,dy:4,anchor:'start',color:accent,opacity:1-Math.max(head,sum)});
        }
      }
    }
    for(const [visible,Yaw] of [[head,0],[sum,45]]){
      if(visible<.001)continue;
      const q=Yaw?x(b.limit)*.5:x(b.limit),z=Yaw?-q:0;
      line([[q,-2.53,z],[q,2.54,z]],accent,1.7,{layer:.7,dash:'5 5',opacity:visible});
      if(!M)flat([q,2.53,z],dur(b.limit),{dy:-3,opacity:visible,color:accent,weight:750});
      if(M){
        const [tx]=M.project([q,2.53,z]);
        M.tag(tx,42,(reference?'参照 ':'时限 ')+dur(b.limit),{opacity:visible,weight:700,color:'warm',size:22,max:256});
      }
    }
    if(M){
      const visible=Math.max(head,sum);
      if(visible>.01){
        const amount=sum>head?part+' + '+extra+' · 合计':part;
        if(sum>head&&part.length<=5&&extra.length<=5){
          const na=part+' + '+extra+'（'+unit+'）',x0=480-M.length(na,M.size(23))/2;
          const after=x0+M.length(part,M.size(23));
          M.text(x0,539,part,{opacity:visible,color:'cool',anchor:'start',size:23});
          M.text(after,539,' + ',{opacity:visible,color:'pen',anchor:'start',size:23});
          const bx=after+M.length(' + ',M.size(23));
          M.text(bx,539,extra,{opacity:visible,color:'warm',anchor:'start',size:23});
          M.text(bx+M.length(extra,M.size(23)),539,'（'+unit+'）',{opacity:visible,color:'pen',anchor:'start',size:23});
        }else M.text(480,539,amount+'（'+unit+'）',{opacity:visible,color:'pen',size:23,max:735});
        const [xo]=M.project([0,0,0]);M.text(xo-20,45,'记录',{opacity:visible,anchor:'end',size:20,max:100,color:'muted'});
      }
    }
  }
  return {name:'工时折带',topic:'按全程时长排列 · '+unit,motionMs:[1160,1360],orientation:part+'和'+extra+'都要计入全程。',stops,columns:['记录',part+' / '+unit,extra+' / '+unit,'全程 / '+unit,'超出 / '+unit],
    rows:data.map(d=>[d.id,fmt(d.first),fmt(d.extra),fmt(d.total),d.late?fmt(plus(d.total,-b.limit)):'—']),draw,
    solution:{count:N,firstLate:late.length-hidden.length,hidden:hidden.map(d=>d.id),late:late.map(d=>d.id),ranked:data.map(d=>d.id)}};
}
