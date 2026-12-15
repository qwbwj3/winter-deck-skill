// A free segment is a solid wedge: x = clock, y = uninterrupted minutes
// remaining, z = participant. Projecting along z reveals the lower envelope.
export function makeStudy(b){
 const require=(ok,m)=>{if(!ok)throw Error('会期量尺：'+m)};
 const valid=(s,n)=>typeof s==='string'&&s===s.trim()&&s.length>0&&[...s].length<=n;
 const parse=s=>{require(typeof s==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(s),'统一使用同一天的 HH:MM 时间');return Number(s.slice(0,2))*60+Number(s.slice(-2))};
 const time=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 require(b?.kind==='window'&&[b.title,b.context,b.source].every(x=>valid(x,490)),'需要问题、时间口径和来源');
 require(b.sameClock===true,'必须先把日期、时区、夏令时和缓冲时间换成同一连续时间轴，再确认 sameClock:true');
 const lo=parse(b.start),hi=parse(b.end),duration=b.duration,focus=parse(b.focus);
 require(hi-lo>=90&&hi-lo<=480,'取同一工作日内 90 至 480 分钟的观察窗');
 require(Number.isInteger(duration)&&duration>=5&&duration<=hi-lo,'时长为 5 分钟以上的整分钟，不得长于观察窗');
 require(Array.isArray(b.lanes)&&b.lanes.length>=3&&b.lanes.length<=5,'需要 3–5 名参与者或必要资源');
 const names=new Set(),rows=[];
 const lanes=b.lanes.map(a=>{
   require(a&&valid(a.label,5)&&!names.has(a.label),'每行需要不同的短名（不超过 5 字）');names.add(a.label);
   require(Array.isArray(a.free)&&a.free.length>0&&a.free.length<=5,'每行提供 1–5 个已核实可用的时间段');
   const span=[];
   for(const pair of a.free){
    require(Array.isArray(pair)&&pair.length===2,'时间段应为 [开始,结束]');
    const start=parse(pair[0]),end=parse(pair[1]),prev=span.at(-1);
    require(start>=lo&&end<=hi&&start<end,'空闲段必须为观察窗内的正时段');require(!prev||prev[1]<=start,'各段按时间排列，不可重叠');
    if(prev&&prev[1]===start)prev[1]=end;else span.push([start,end]);
   }
   return {label:a.label,span};
 });
 const available=(lane,minute)=>{const part=lane.span.find(([a,z])=>a<=minute&&minute<z);return part?part[1]-minute:0};
 // Intersect intervals by boundaries. A gap of even one minute splits two meetings.
 const boundaries=Array.from(new Set(lanes.flatMap(l=>l.span.flat()))).sort((a,z)=>a-z);
 const common=[];
 for(let k=1;k<boundaries.length;k++){
    const begin=boundaries[k-1],end=boundaries[k];
    if(lanes.every(l=>available(l,begin)>0)){
      if(common.at(-1)?.[1]===begin)common.at(-1)[1]=end;else common.push([begin,end]);
    }
 }
 require(common.length,'没有共同空闲。直接列占用冲突，不必画这张图。');
 const length=([x,y])=>y-x,maximum=Math.max(...common.map(length)),together=common.reduce((a,x)=>a+length(x),0);
 const parts=lanes.map(l=>available(l,focus)),shortest=Math.min(...parts);
 require(shortest>0&&shortest<duration,'focus 是一个看似全空、却不能连续用足指定时长的起点');
 const limits=lanes.filter((_,i)=>parts[i]===shortest).map(l=>l.label);
 require(new Set(parts).size>1,'各方的剩余时长完全相同，用二维日历即可。');
 const openings=d=>common.filter(x=>length(x)>=d).map(([a,z])=>[a,z-d]);
 const solutionFor=d=>{
   require(Number.isInteger(d)&&d>=5&&d<=hi-lo,'试算时长超出观察范围');
   const starts=openings(d);
   return {starts:starts.map(v=>v.map(time)),count:starts.reduce((sum,[a,z])=>sum+z-a+1,0),maximum,together};
 };
 const solution={...solutionFor(duration),common:common.map(v=>v.map(time)),shortest,limits,parts};
 const spans=a=>a.map(([s,e])=>time(s)+'–'+time(e)).join('、');
 lanes.forEach((l,i)=>rows.push([l.label,spans(l.span),parts[i]+' 分钟',parts[i]>=duration?'可连续用足':'差 '+(duration-parts[i])+' 分钟']));
 rows.push(['共同',spans(common),shortest+' 分钟','最长连续 '+maximum+' 分钟']);
 const startText=solution.starts.map(([a,z])=>a===z?a:a+'–'+z).join('、');
 const lead=limits.join('、');
 const longest=common.find(t=>length(t)===maximum);
 const lastFinish=solution.count?time(parse(solution.starts.at(-1)[1])+duration):'';
 const summary=solution.count?(startText.length>36?'可开始的时间分为 '+solution.starts.length+' 段，见原表。':solution.count===1?'只能在 '+startText+' 开始。':solution.starts.every(([a,z])=>a===z)?'只能在 '+startText+' 开始。':'可在 '+startText+' 开始，时段首尾都算。'):'最长只有 '+maximum+' 分钟，还差 '+(duration-maximum)+' 分钟。分散的空闲时间不能拼在一起。';
 rows.push(['可开始',startText||'无','需要 '+duration+' 分钟','每整分钟试一次，共 '+solution.count+' 个起点']);
 const stops=[
  {label:'看日历',title:b.focus+'，各方都有空',copy:'从 '+b.start+' 到 '+b.end+'，各方都有空的时间分成 '+common.length+' 段。能不能一次空出 '+duration+' 分钟？',method:'俯视各方的日历，竖线标出 '+b.focus+'。色块的左右两端分别是可用的开始和结束时间。',
   camera:{yaw:0,pitch:90,zoom:1.06},metric:{value:together+' 分钟',label:common.length===1?'共同空闲时间':'共同空闲合计，分成 '+common.length+' 段'}},
  {label:'能用多久',title:lead+'到 '+time(focus+shortest)+' 就没空了',copy:'从 '+b.focus+' 开始，大家只能连续空出 '+shortest+' 分钟。要用足 '+duration+' 分钟，还差 '+(duration-shortest)+' 分钟。',method:'斜面高度表示连续可用的分钟数。比较同一时刻各方的剩余时间，最小值决定何时必须结束。',
   camera:{yaw:-20,pitch:29,zoom:.9,target:[-.66,0,0]},metric:{value:shortest+' 分钟',label:b.focus+' 起的共同空闲时间'}},
  {label:'几点开始',title:solution.count?'能连续空出 '+duration+' 分钟':'排不出连续的 '+duration+' 分钟',
   copy:summary+(solution.count?(solution.count===1?'到 ':'最晚到 ')+lastFinish+' 结束。':'最长的一段是 '+time(longest[0])+'–'+time(longest[1])+'。'),method:'粗线取各方共同剩余时间，达到虚线才够。以整分钟为起点，恰好用到结束也算。',
   camera:{yaw:0,pitch:0,zoom:1.07},metric:{value:solution.count+' 个',label:'可选的整分钟起点，不是场次'}}
 ];
 const maxHeight=Math.max(duration,...lanes.flatMap(l=>l.span.map(length)));
 const X=n=>7.64*((n-lo)/(hi-lo)-.5),Y=n=>4.15*(n/maxHeight-.5),Z=i=>4.5*(i/(lanes.length-1)-.5);
 const colors=['#235c84','#176452','#86843a','#654c79','#a96e39'],ink='#193d45',red='#bc5227',gray='#516e78';
 function draw(api,step,t=step){
   const clip=x=>Math.max(0,Math.min(1,x)),top=1-clip(t*2.2),flat=clip((t-1.38)*2.05),mid=1-top-flat;
   const M=api.mark;
   const label=(p,s,o={})=>{if(!M)api.label(p,s,{size:16,weight:660,color:ink,...o})};
   const line=(ps,c,w=1,o={})=>api.line(ps,c,w,o);
   const P=(x,y,z)=>[X(x),Y(y),z];
   lanes.forEach(({label:name,span},i)=>{
     const z=Z(i),shade=colors[i],dz=.354;
     const hot=parts[i]===shortest,tone=hot?'warm':'pen';
     if(M&&top>.01){
       const [x,y]=M.project(P(lo,0,z));
       M.text(x-15,y+8,name,{anchor:'end',size:22,opacity:top,max:Math.max(95,x-M.left-14)});
     }
     line([P(lo,0,z),P(hi,0,z)],gray,1.1,{opacity:.5*(1-flat),layer:-1});
     if(top>.01)label(P(lo,0,z),name,{dx:-12,dy:5,anchor:'end',opacity:top,color:shade});
     for(const [a,e] of span){
       const v=s=>[P(a,0,s),P(a,e-a,s),P(e,0,s)],p=v(z-dz),q=v(z+dz);
       api.face([p[1],p[2],q[2],q[1]],shade,shade,{opacity:.88*(1-flat)+.09});
       api.face([p[0],p[1],q[1],q[0]],shade,shade,{opacity:.6*(1-flat)});
       api.face(q,shade,shade,{opacity:.24*(1-flat)+.025});
       line([p[0],p[1],p[2]],shade,1.65,{opacity:.8-flat*.58});
       line([q[0],q[1],q[2]],shade,1.6,{opacity:.82*(1-flat)});
       line([q[1],q[2]],'#d1ece5',1.7,{opacity:.66*(1-flat)});
       line([q[1],p[1]],shade,2,{opacity:.82*(1-flat)});
       if(M&&top>.01){
         const [x,y]=M.project(P((a+e)/2,0,z)),width= Math.abs(M.project(q[2])[0]-M.project(q[1])[0]);
         const label=time(a)+'–'+time(e),sz=M.small?27:20;
         if(width>=124){
           const color=M.style==='scope'?'#061e28':'#fffef7';
           M.text(x,y+sz*.35,label,{color,halo:0,size:sz,exact:true,weight:730,max:width-15,opacity:top});
         }else if(width>=63){
            for(const [time0,dy] of [[a,-6],[e,21]])M.text(x,y+dy,time(time0),{size:19,exact:true,max:width-8,opacity:top,halo:0,color:M.style==='scope'?'#061e28':'#fffef7'});
          }
       }
       if(top>.01&&(e-a)/(hi-lo)>.15)label(P((a+e)/2,0,z),String(e-a),{color:'#132f35',weight:740,dy:6,opacity:top});
     }
     if(mid>.02){
       const at=P(focus,parts[i],z),base=P(focus,0,z);
       line([base,at],parts[i]===shortest?red:ink,parts[i]===shortest?5:2.5,{opacity:mid,layer:1.3});
       api.dot(at,parts[i]===shortest?red:ink,5,{opacity:mid,layer:1.4});
       // The oblique view needs a clock, a name and an uninterrupted
       // duration per lane. Keep every leader on the actual floor line.
       const mark=P(lo,0,z);
       const opacity=mid*clip(1-Math.abs(t-1)*3.2);
       if(opacity>.01){
         const amount=name+' '+parts[i]+'分';
         if(M){
           const [fx,fy]=M.project(at),tx=M.left+(M.small?114:129),ty=119+303*i/(lanes.length-1);
           M.line([[fx,fy],[tx+107,ty],[tx+64,ty]],'page',4.5,{opacity:opacity*.75});
           M.line([[fx,fy],[tx+107,ty],[tx+64,ty]],tone,1.8,{opacity});
           M.dot(fx,fy,5.4,tone,{stroke:'page',opacity});
           M.tag(tx,ty,name+' · '+parts[i]+'分',{size:23,max:M.small?209:246,opacity,color:tone,border:hot?'warm':'none',weight:hot?760:610});
         }
         line([mark,base],hot?red:shade,1.65,{opacity:.92*opacity,layer:1.25});
         label(mark,amount,{color:hot?red:ink,dy:6,dx:-10,anchor:'end',weight:hot?790:580,size:20,opacity,layer:3});
       }
     }
   });
   if(mid>.02&&Math.abs(t-1)<.31){
     label(P(focus,0,Z(lanes.length-1)),b.focus+' 开始',{dy:34,size:19,color:ink,opacity:mid*clip(1-Math.abs(t-1)*3.2)});
   }
   if(M&&top>.01){
     // Place the candidate time in the gaps, not over the start or end text.
     const px=M.project(P(focus,0,0))[0];
     const yy=lanes.map((_,i)=>M.project(P(focus,0,Z(i)))[1]);
     const pad=26;
     const lines=[[53,yy[0]-pad],...yy.slice(1).map((v,i)=>[yy[i]+pad,v-pad]),[yy.at(-1)+pad,504]];
     for(const [a,z] of lines)if(z>a+2)M.line([[px,a],[px,z]],'warm',3.2,{opacity:top});
     for(const v of yy){
       M.dot(px,v-27,4.7,'warm',{stroke:'page',opacity:top});
       M.dot(px,v+27,4.7,'warm',{stroke:'page',opacity:top});
     }
     M.text(px,38,b.focus,{weight:750,size:25,opacity:top,color:'warm'});
     const [x]=M.project(P(lo,0,0)),[y]=M.project(P(hi,0,0));
     M.text(x,539,b.start,{size:21,opacity:top,color:'muted'});M.text(y,539,b.end,{size:21,opacity:top,color:'muted'});
   }
   if(M&&mid>.1){
      M.text(480,525,'从 '+b.focus+' 开始，还能连用多久？',{size:25,opacity:mid*clip(1-Math.abs(t-1)*2.8),max:815});
   }
   if(!M&&top>.02){
     line([P(focus,0,-2.88),P(focus,0,2.88)],red,2.6,{opacity:top,layer:1.4,dash:'6 4'});
     label(P(focus,0,-2.88),b.focus,{color:red,dy:-6,size:18,opacity:top});
     label(P(lo,0,2.91),b.start,{opacity:top,dy:10});label(P(hi,0,2.91),b.end,{opacity:top,dy:10});
   }
   if(flat>.01){
     line([P(lo,0,0),P(hi,0,0)],gray,1.1,{opacity:flat});
     for(const [a,e] of common){
       const peak=P(a,e-a,0),base=P(a,0,0),end=P(e,0,0);
       api.face([base,peak,end],'#176452','none',{opacity:flat*.30,layer:1.1});
       line([base,peak,end],ink,3.3,{opacity:flat,layer:1.2});
     }
     const threshold=P(lo,duration,0);
     line([threshold,P(hi,duration,0)],red,2,{opacity:flat,layer:1.5,dash:'7 5'});
     label(threshold,duration+' 分',{dx:-12,dy:5,anchor:'end',opacity:flat,color:red});
     for(const [a,z] of openings(duration)){
       const p=P(a,duration,0),q=P(z,duration,0);
       line([p,q],red,6,{opacity:flat,layer:1.75});api.dot(p,red,6,{opacity:flat,layer:2});api.dot(q,red,6,{opacity:flat,layer:2});
     }
     const biggest=common.find(x=>length(x)===maximum);
     const [a,e]=biggest;
     if(M){
       const [left,level]=M.project(threshold),[end,baseline]=M.project(P(hi,0,0));
       M.text(left-13,level+8,duration+' 分',{anchor:'end',color:'warm',size:23,weight:750,max:120,opacity:flat});
       const begin=solution.starts,positions=openings(duration);
       const caption=begin.length?begin.map(([x,z])=>x===z?x:x+'–'+z).join('、'):time(a)+'–'+time(e);
       M.text(480,535,(begin.length?'可开始：':'最长一段：')+(caption.length>35?begin.length+' 段，详见原表':caption),{color:begin.length?'warm':'pen',size:24,opacity:flat,max:820});
       const show=common.length<=4?common:[longest];
       const points=show.map(([u,v])=>({u,v,read:M.project(P(u,v-u,0))})).sort((a,b)=>a.read[0]-b.read[0]);
       const used=[];
       for(const {u,v,read:[x,y]} of points){
         if(used.some(q=>Math.abs(x-q[0])<112&&Math.abs(y-q[1])<55)&&v-u!==maximum)continue;
         const posY=Math.min(y-18,level-26);
         if(level<y-45){
           M.line([[x,y],[x+38,y-30]],'pen',1.6,{opacity:flat});
           M.tag(x+57,y-43,(v-u)+' 分',{size:22,color:'pen',opacity:flat});
         }else{
           M.text(x,posY,(v-u)+' 分',{size:22,opacity:flat,color:v-u===maximum?'green':'pen'});
         }
         used.push([x,y]);
       }
       for(const [u,v]of positions){
         const [x]=M.project(P(u,0,0)),[z]=M.project(P(v,0,0));
         if(v>u&&Math.abs(z-x)>6)M.box(x,level,z-x,Math.max(1,baseline-level),'warm',{opacity:flat*.14});
       }
     }
     label(P(a,maximum,0),maximum+' 分',{dy:-14,opacity:flat,color:ink,size:18});
     if(solution.count){
       const ranges=openings(duration);
       for(const [x,z] of ranges)for(const minute of new Set([x,z]))
         line([P(minute,0,0),P(minute,duration,0)],red,1.6,{opacity:flat,layer:1.65});
       const [x,z]=ranges[0];
       label(P(ranges.length===1?(x+z)/2:(lo+hi)/2,0,0),ranges.length===1?(x===z?time(x):time(x)+'–'+time(z)):ranges.length+' 段可选开始时间',{dy:36,opacity:flat,color:red,size:18});
     }else{
       label(P((a+e)/2,0,0),time(a)+'–'+time(e),{dy:36,opacity:flat,size:18});
     }
   }
 }
 function trialText(n){
   const s=solutionFor(n);
   if(!s.count)return '最长连续 '+s.maximum+' 分钟，还差 '+(n-s.maximum)+' 分钟。';
   const times=s.starts.map(([a,z])=>a===z?a:a+'–'+z).join('、');
   const last=s.starts.at(-1)[1];
   return '可开始：'+times+'（共 '+s.count+' 个整分钟起点）'+(s.count===1?'。结束：':'。最晚结束：')+time(parse(last)+n)+'。';
 }
 return {name:'会期量尺',trialText,trialMax:hi-lo,topic:'计划时长 · '+duration+' 分钟',motionMs:[1220,1420],orientation:'从 '+b.focus+' 开始，所有人和资源都要连续空出 '+duration+' 分钟。',columns:['参与项','连续区间',b.focus+' 起','核对'],rows,stops,draw,solution,solutionFor};
}
