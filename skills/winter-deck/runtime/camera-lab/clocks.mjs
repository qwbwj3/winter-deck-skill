// An orthographic cohort chart: x = start date + observation age, z = start date.
// With tan(yaw) = dx/dz the projected horizontal coordinate is precisely age.
// Only the camera moves. Ribbons never slide, change scale independently or reorder.
export function makeStudy(b){
  const must=(ok,m)=>{if(!ok)throw Error('双时钟：'+m)};
  const str=(v,n)=>typeof v==='string'&&v.trim().length&&[...v].length<=n;
  must(b?.kind==='clocks'&&[b.title,b.context,b.source].every(x=>str(x,480)),'缺题名、统计口径或来源');
  must(str(b.period,3)&&str(b.measure,12),'请写明等长观察周期和比率名称');
  const series=b.cohorts,A=b.ages,D=b.dates;
  const list=(v,l,u,n)=>Array.isArray(v)&&v.length>=l&&v.length<=u&&new Set(v.map(x=>String(x).trim())).size===v.length&&v.every(x=>str(x,n));
  must(list(A,4,7,7),'请提供 4–7 个一致的观察阶段');
  must(Array.isArray(series)&&series.length>=3&&series.length<=5&&list(series.map(x=>x?.label),3,5,8),'需 3–5 批，名称唯一且不超过八字');
  const N=series.length,M=A.length,L=N+M-1;
  must(list(D,L,L,6),'日期必须连续且不重复，个数为批次加阶段数减一');
  const fmt=n=>String(+n.toFixed(n&&Math.abs(n)<.01?5:2)),near=(a,z)=>Math.abs(a-z)<1e-8;
  const groups=series.map((s,i)=>{
    must(s.start===D[i],'每批依次间隔一个'+b.period+'，起点应对应 dates');
    must(Number.isSafeInteger(s.base)&&s.base>0&&s.base<=1e7,'每批需给出固定正整数基数');
    must(Array.isArray(s.values)&&s.values.length===M&&s.values.every(x=>Number.isInteger(x)&&x>=0&&x<=s.base),'每个阶段均需分子人数，不能以零代替缺失');
    const rates=s.values.map(n=>100*n/s.base);
    const drops=s.values.map((n,k)=>k===0?0:100*(s.values[k-1]-n)/s.base),amount=Math.max(...drops);
    must(amount>=0.01,'每批需要至少一次可量的下降。');
    const peaks=drops.flatMap((x,k)=>near(x,amount)?[k]:[]);
    must(peaks.length===1,'一次以上并列最大降幅，不能指定唯一下降点；请改用表格。');
    return {...s,rates,amount,k:peaks[0],when:i+peaks[0]};
  });
  const mode=k=>{const c=new Map();groups.forEach(g=>c.set(g[k],(c.get(g[k])||0)+1));const count=Math.max(...c.values());return {count,all:count===N,index:[...c].find(([,v])=>v===count)[0]}};
  const date=mode('when'),age=mode('k'),dated=date.all,aged=age.all;
  const byDate=dated?N+' 批都在 '+D[date.index]+' 降得最多':date.count>1?'有 '+date.count+' 批在同一'+b.period+'降得最多':'各批降得最多的日期不同';
  const byAge=aged?'都在加入后的'+A[age.index]+'降得最多':dated?'同在 '+D[date.index]+'，却不是同一阶段':'日期和加入阶段都不完全相同';
  const dx=7.8/(L-1),dz=4.65/(N-1),angle=Math.atan(dx/dz),deg=angle*180/Math.PI;
  const X=j=>dx*(j-(L-1)/2),Z=i=>dz*(i-(N-1)/2),Y=u=>3.45*(u/100-.5);
  const projectAtAge=k=>dx*Math.cos(angle)*(k-(M-1)/2);
  const s1='圆点标出各批'+b.measure+'比上一'+b.period+'降得最多的日期。'+(dated?'这里比的是降幅，不是最低值。':date.count===1?'依次是'+groups.map(g=>D[g.when]).join('、')+'。':'按批次看，分别是'+groups.map(g=>D[g.when]).join('、')+'。');
  const s3=aged?N+' 批的'+b.measure+'都在加入后的'+A[age.index]+'降得最多，分别是'+groups.map(g=>D[g.when]).join('、')+'。':
    dated?N+' 批的'+b.measure+'都在 '+D[date.index]+' 降得最多。当时它们分别处在'+groups.map(g=>A[g.k]).join('、')+'。':
    '各批'+b.measure+'降得最多时，分别处在'+groups.map(g=>A[g.k]).join('、')+'。';
  return {name:'双时钟',topic:b.measure+' · 相邻两'+b.period+'的变化',motionMs:[1210,1220],orientation:'圆点跟着同一批记录，标出各批'+b.measure+'降幅最大的那一'+b.period+'。',columns:['批次','固定基数','阶段','日期',b.measure,'较前期变化'],
   rows:groups.flatMap((g,i)=>g.rates.map((v,k)=>[g.label,String(g.base),A[k],D[i+k],g.values[k]+' / '+g.base+' = '+fmt(v)+'%',k?(v>g.rates[k-1]?'+':'')+fmt(100*(g.values[k]-g.values[k-1])/g.base)+' 个百分点':'—'])),
   solution:{dated,aged,periods:groups.map(g=>g.when),ages:groups.map(g=>g.k),drops:groups.map(g=>g.amount),dx,dz},
   stops:[
    {label:'按日期',title:byDate,copy:s1,method:'每条带子代表一批。圆点标出单期降幅最大的时刻，不是最低点。',camera:{yaw:0,pitch:0,zoom:.895,target:[1.18,0,0]},metric:{value:date.count+' / '+N,label:date.count===1?'同一'+b.period+'最多只对应一批':dated?'都在 '+D[date.index]+' 降得最多':'最大降幅出现在同一'+b.period+'的批次占比（最高）'}},
    {label:'各批起点',title:'每'+b.period+'加入一批',copy:'第一批从 '+D[0]+' 开始，最后一批从 '+D[N-1]+' 开始。同一'+b.period+'，各批经历的时间不同。',method:'分开各批，横向仍然每格一'+b.period+'，纵深按加入顺序排列。',camera:{yaw:-22,pitch:31,zoom:.77,target:[1.16,0,.47]},metric:{value:N+' 批',label:'每批跟踪 '+M+' '+b.period}},
    {label:'按阶段',title:byAge,copy:s3+'仅凭时间不能确定原因。',method:'换到按加入时间对齐的方向，比较各批最大降幅出现的阶段。',camera:{yaw:deg,pitch:0,zoom:1.046,target:[1.18*Math.cos(angle),0,-1.18*Math.sin(angle)]},metric:{value:age.count+' / '+N,label:age.count===1?'同一阶段最多只对应一批':aged?'都在'+A[age.index]+'降得最多':'同一阶段出现最大降幅的批次占比（最高）'}}
   ],
   draw(api,step,t=step){
    const fade=x=>Math.max(0,Math.min(1,x)),a=fade(1-t*2.8),c=fade((t-1.62)*2.62),mid=1-a-c;
    const colors=['#134c51','#527fa1','#86843a','#ae663b','#654c79'],accent='#bd421e',gray='#617068';
    const line=(pts,col,w,o={})=>api.line(pts,col,w,o);
    const label=(p,s,o={})=>api.label(p,s,{color:gray,size:15,weight:650,...o});
    const pt=(i,k)=>[X(i+k),Y(groups[i].rates[k]),Z(i)];
    const R=api.mark,small=R?.small;
    const dates=a,stage=c,opaque=Math.max(a,c),round=mid*fade(1-Math.abs(t-1)*2.4);
    const project=api.project;
    const chartR=R?.right||945;
    if(R&&!R.hero){
      const x=(chartR-103),sx=small?194:202,spacing=N===5?88:94,base=318-(N-1)*spacing/2;
      const modes=stage>dates;

      const colorFor=i=>R.style==='scope'?['#88e6db','#9fc4ff','#ebeb81','#f6b779','#ddafff'][i]:R.style==='block'?['#1135ac','#006674','#73581a','#963913','#6b398a'][i]:colors[i];
      const cmp=Math.max(dates,stage);
      if(cmp>.01){
        R.text(x,small?42:56,'最大单次降幅',{size:21,max:sx,opacity:cmp,color:'pen',weight:680});
        R.text(x,86,'（百分点）',{size:19,max:sx,opacity:cmp,color:'muted',weight:520});
      }
      if(round>.01){
        R.text(x,small?42:56,'加入时间',{size:21,opacity:round,color:'muted'});
        R.text(x,86,'各批起初数量',{size:19,opacity:round,color:'muted',weight:530});
      }
      for(let i=0;i<N;i++){
        const g=groups[i],tone=colorFor(i),y=base+i*spacing,opacity=Math.max(opaque,round);
        if(i>0)R.line([[x-sx*.45,y-(small?39:47)],[x+sx*.45,y-(small?39:47)]],'rule',1,{opacity:.55*opacity});
        const loc=modes?A[g.k]:D[g.when];
        const named=g.label+' · '+loc;
        R.text(x,y-(small?13:9),named,{color:tone,size:20,opacity:cmp,max:sx-2,weight:730});
        R.text(x,y+(small?30:26),fmt(g.amount),{size:26,max:sx-14,opacity:cmp,color:'pen',weight:700});
        R.text(x,y-(small?13:9),g.label+' · '+g.start,{color:tone,size:20,opacity:round,max:sx-2,weight:720});
        R.text(x,y+(small?30:24),fmt(g.base),{size:25,opacity:round,color:'pen'});
      }
      if(opaque>.02){
        const basis=modes?A:D,axis=idx=>modes?[projectAtAge(idx)*Math.cos(angle),-2.05,-projectAtAge(idx)*Math.sin(angle)]:[X(idx),-2.05,0];
        const previous=project(axis(0)),after=project(axis(1)),span=Math.abs(previous[0]-after[0]);
        const uniform=basis.every(k=>new RegExp('^第[0-9]+(?:周|天|月|日|期)$').test(k));
        const denses=basis.some(v=>R.length(v,R.size(19))>span*.86);
        basis.forEach((label,k)=>{
          const [x,y]=project(axis(k)),active=modes?aged&&age.index===k:dated&&date.index===k;
          const long=uniform?label.slice(1,-1):label.replace(/\s+/g,''),cut=long.length>=4&&!/\d{2}/.test(long);
          let dot=cut?Math.ceil(long.length/2):long.length;
          if(long.includes('月'))dot=long.indexOf('月')+1;
          const c=active?'warm':'pen';
          const y0=y+(denses?27:31);
          R.line([[x,y-18],[x,y-8]],c,1.65,{opacity:opaque});
          R.text(x,y0,long.slice(0,dot),{color:c,size:20,max:span*.93,opacity:opaque,weight:active?780:540});
          if(dot<long.length)R.text(x,y0+(small?42:31),long.slice(dot),{color:c,size:19,max:span*.97,opacity:opaque,weight:active?780:540});
        });
        R.text((previous[0]+project(axis(basis.length-1))[0])/2,55,b.measure+' · '+(modes?'按加入阶段':'按日期')+(uniform?'（'+basis[0].slice(-1)+'）':''),{size:25,color:'pen',max:510,opacity:opaque});
      }
    }
    for(const [op,isAge] of [[a,false],[c,true]]){
     if(op<=.005)continue;
     const tick=isAge?A:D, sx=k=>isAge?projectAtAge(k):X(k);
     const toWorld=(x,y)=>isAge?[x*Math.cos(angle),y,-x*Math.sin(angle)]:[x,y,0];
     const start=sx(0),end=sx(tick.length-1);
     for(const n of [0,25,50,75,100]){
       line([toWorld(start,Y(n)),toWorld(end,Y(n))],'#a4aea5',.8,{opacity:op*.72,layer:-1});
       if(R){
         if((!small||n%50===0)&&!R.hero){
           const [x,y]=project(toWorld(start,Y(n)));
           R.text(x-13,y+7,n+'%',{anchor:'end',max:Math.max(48,x-R.left-15),size:19,color:'muted',opacity:op});
         }
       }else label(toWorld(start,Y(n)),n+'%',{dx:-17,dy:5,anchor:'end',opacity:op});
     }
     tick.forEach((v,k)=>{
      const selected=isAge?aged&&age.index===k:dated&&date.index===k;
      if(selected){
        line([toWorld(sx(k),Y(0)),toWorld(sx(k),Y(100))],accent,19,{opacity:op*.13,layer:-.65});
        line([toWorld(sx(k),Y(0)),toWorld(sx(k),Y(100))],accent,1.7,{dash:'5 6',opacity:op,layer:-.5});
      }
      if(!R)label(toWorld(sx(k),-2.30),v,{opacity:op,color:selected?accent:gray,size:15,weight:selected?780:570});
     });
    }
    for(let i=0;i<N;i++){
     const g=groups[i],ink=colors[i], z=Z(i), points=g.rates.map((_,k)=>pt(i,k));
     if(mid>.005){
       const lower=[X(i),Y(0),z];
       for(let k=1;k<M;k++){
         const l=points[k-1],r=points[k];api.face([[l[0],Y(0),z],l,r,[r[0],Y(0),z]],ink,'none',{layer:-.55,opacity:mid*.12});
       }
       for(const k of [0,M-1])line([[X(i+k),Y(0),z],[X(i+k),Y(100),z]],ink,1.15,{opacity:.45*mid,layer:-.6});

       line([[X(i),-1.85,z],[X(i+M-1),-1.85,z]],gray,.85,{layer:-1,opacity:mid*.6});
       line([points[0],[X(i),-1.85,z]],gray,1,{layer:-1,opacity:mid*.55,dash:'3 4'});
       if(!R)label(points[0],g.label,{anchor:'end',dx:-10,dy:4,color:ink,size:16,opacity:mid});
       else{
         const anchorX=R.left+73;
         R.point(lower,g.label,anchorX,215+i*(220/(N-1)),{color:'pen',max:143,opacity:round,size:20});
       }
     }
     for(let k=1;k<M;k++){
       const x=points[k-1],y=points[k],down=p=>[p[0],p[1]-.075,p[2]],behind=p=>[p[0],p[1],p[2]-.095];
       api.face([x,y,down(y),down(x)],ink,ink,{opacity:.96});
       if(k===g.k)line([x,y],ink,8.4,{opacity:.41,layer:.085});
       api.face([x,behind(x),behind(y),y],ink,ink,{opacity:.95});
     }
     line(points,ink,2.3,{layer:.1});
     points.forEach((p,k)=>{api.dot(p,'#f9f6ee',4.2,{layer:.2});api.dot(p,ink,2.7,{layer:.3});});
     const key=points[g.k];
     api.dot(key,'#fff9ea',9.5,{layer:.5});api.dot(key,accent,6.3,{layer:.6});api.dot(key,'#fff9ea',2.1,{layer:.7});
     // Detailed drops belong in the data table; aligned inflections can coincide on screen.
    }
   }};
}
