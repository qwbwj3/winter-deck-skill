// Two horizontal, rectangular external envelopes. The local x-axis bisects
// their headings; the final physical cut z=0 passes through the true crossing.
export function makeStudy(brief) {
  const fail=m=>{throw Error('交叉净距：'+m);};
  const text=(v,key,n)=>{if(typeof v!=='string'||!v.trim()||v.length>n)fail(key+' 无效');return v.trim();};
  const num=(v,key)=>{if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>1e9)fail(key+' 须为有限数值');return v;};
  const xy=(p,key)=>{if(!Array.isArray(p)||p.length!==2)fail(key+' 需要两个平面坐标');return p.map(v=>num(v,key));};
  if(!brief||brief.kind!=='clearance')fail('kind 应为 clearance');
  [ ['title',100],['context',180],['source',700] ].forEach(([k,n])=>text(brief[k],k,n));
  const unit=text(brief.unit,'unit',9), min=num(brief.required,'required');
  if(min<0)fail('最小净距不能小于 0');
  if(!Array.isArray(brief.runs)||brief.runs.length!==2)fail('须恰有两条水平构件');
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1], cross=(a,b)=>a[0]*b[1]-a[1]*b[0], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const runs=brief.runs.map((r,i)=>{
    if(!r||typeof r!=='object')fail('缺少构件参数');
    const label=text(r.label,'构件名',20), a=xy(r.start,'起点'), b=xy(r.end,'终点'), width=num(r.width,'宽度'), h=num(r.height,'中心标高'), d=num(r.depth,'厚度');
    const v=sub(b,a), len=Math.hypot(...v);
    if(len<=0||width<=0||d<=0||width>=len)fail('需要两端分开、宽度小于长度的正宽厚构件');
    return {label,a,b,width,h,d,u:v.map(x=>x/len),v,len,i};
  });
  const [a,b]=runs;
  if(a.label===b.label)fail('构件名应可区分');
  // Keep only genuine interior crossings. Acute angles closer to parallel are
  // impractical for this particular transverse section, not nonexistent clashes.
  const angle=Math.atan2(Math.abs(cross(a.u,b.u)),Math.abs(dot(a.u,b.u)))*180/Math.PI;
  if(angle<24-1e-9)fail('锐夹角至少 24°，近乎平行的关系不适用');
  const ba=sub(b.a,a.a), den=cross(a.v,b.v);
  const fa=cross(ba,b.v)/den, fb=cross(ba,a.v)/den;
  if([fa,fb].some(v=>v<=1e-6||v>=1-1e-6))fail('中心线须在两个有限线段内部真实相交');
  const p=[a.a[0]+fa*a.v[0],a.a[1]+fa*a.v[1]];
  const s=dot(a.u,b.u)<-1e-8?-1:1;
  const bis=[a.u[0]+b.u[0]*s,a.u[1]+b.u[1]*s];
  const norm=Math.hypot(...bis), ex=bis.map(x=>x/norm),ez=[-ex[1],ex[0]];
  const world=q=>{const v=sub(q,p);return [dot(v,ex),dot(v,ez)];};
  const ord=[...runs].sort((u,v)=>u.h-v.h); const [low,high]=ord;
  // Keep the measurement independent of the datum. A tolerance tied to
  // |height| would silently turn a real clearance into contact after translation.
  // The decimal scale includes one extra digit for an odd half-thickness.
  const numbers=[min,...runs.flatMap(r=>[r.h,r.d])];
  const parts=n=>{
    const [v,exp='0']=String(n).split('e');
    return [BigInt(v.replace('.','')),(v.split('.')[1]?.length||0)-Number(exp)];
  };
  const places=1+Math.max(0,...numbers.map(n=>parts(n)[1]));
  const ticks=n=>{const [v,e]=parts(n);return v*10n**BigInt(places-e);};
  const decimal=n=>{
    const digits=String(n<0n?-n:n).padStart(places+1,'0');
    return (n<0n?'-':'')+(digits.slice(0,-places)+'.'+digits.slice(-places)).replace(/0+$/,'').replace(/\.$/,'');
  };
  const size=n=>Number(decimal(n));
  const datum=ticks(low.h);
  for(const r of runs){
    const center=ticks(r.h),half=ticks(r.d)/2n;
    r.bottom=center-half;r.top=center+half;
    r.heightText=decimal(center);r.h=size(center-datum);
    r.lo=size(r.bottom-datum);r.hi=size(r.top-datum);
    if(!(r.hi>r.lo))fail('厚度超出可表示精度，请换用局部坐标或合适单位');
  }
  const signed=high.bottom-low.top;
  const gap=size(signed),margin=size(signed-ticks(min));
  const common=(high.top<low.top?high.top:low.top)-(high.bottom>low.bottom?high.bottom:low.bottom);
  const overlap=common>0n?size(common):0;
  const f=n=>String(n),dim=n=>f(n)+' '+unit;
  const yCenter=(Math.min(a.lo,b.lo)+Math.max(a.hi,b.hi))/2;
  const theme=[
    {top:'#d15738',front:'#9d3829',side:'#ad422d',end:'#843024',edge:'#723325',cut:'#dd7150',hatch:'#963e2d'},
    {top:'#6c8990',front:'#46636e',side:'#516e78',end:'#3e555e',edge:'#334d55',cut:'#94acaf',hatch:'#47646c'}
  ];
  for(const r of runs){
    r.paint=theme[r===high?0:1];
    const px=-r.u[1]*r.width/2,pz=r.u[0]*r.width/2;
    r.poly=[[r.a[0]+px,r.a[1]+pz],[r.b[0]+px,r.b[1]+pz],[r.b[0]-px,r.b[1]-pz],[r.a[0]-px,r.a[1]-pz]].map(world);
  }
  const all=runs.flatMap(r=>r.poly);
  const scale=Math.min(4.75/Math.max(...all.map(p=>Math.abs(p[0]))),2.55/Math.max(...all.map(p=>Math.abs(p[1]))),2.35/Math.max(...runs.flatMap(r=>[Math.abs(r.hi-yCenter),Math.abs(r.lo-yCenter)])));
  if(!Number.isFinite(scale)||scale<=0)fail('尺寸范围无法投影');
  const y=v=>(v-yCenter)*scale;
  for(const r of runs){r.poly=r.poly.map(q=>q.map(v=>v*scale));r.yl=y(r.lo);r.yh=y(r.hi);}
  const cap=(poly,z,keepLow)=>{
    const out=[];if(!poly.length)return out;
    for(let i=0;i<poly.length;i++){
      const a=poly[i], b=poly[(i+1)%poly.length], inside=p=>keepLow?p[1]<=z:p[1]>=z;
      if(inside(a))out.push(a);
      if(inside(a)!==inside(b)){const v=(z-a[1])/(b[1]-a[1]);out.push([a[0]+(b[0]-a[0])*v,z]);}
    }
    return out;
  };
  const xRange=(poly,z)=>{
    const cut=cap(poly,z,true).filter(p=>Math.abs(p[1]-z)<1e-7);
    return cut.length?[Math.min(...cut.map(p=>p[0])),Math.max(...cut.map(p=>p[0]))]:null;
  };
  const smooth=(a,b,t)=>{let s=Math.max(0,Math.min(1,(t-a)/(b-a)));return s*s*(3-2*s);};
  const elev=Math.max(a.hi,b.hi)-Math.min(a.lo,b.lo), cf=Math.max(...runs.flatMap(r=>xRange(r.poly,0).map(Math.abs)));
  const finalZoom=Math.min(2.23,Math.max(1,2.05/(.42+elev*scale/2)),Math.max(1,3.6/(cf+.7)));
  const crossLabel='交点 P', crossStyle={color:'#334a4b',size:16,weight:650};
  const stops=[
    {label:'找交叉处',title:'从上面看，两件交叉',copy:high.label+'和'+low.label+'在这里交叉。要看它们会不会碰到，得看上下相隔多远。',
      method:'两条中心线的水平投影夹角是 '+f(Math.round(angle*10)/10)+'°，俯视相交不等于实体相交。',camera:{yaw:0,pitch:90,zoom:1.01},metric:{label:'题目要求的最小间隙',value:dim(min)}},
    {label:'比高度',title:low.h===high.h?'两件的中心等高':high.label+'在上，'+low.label+'在下',
      copy:low.h===high.h?'两件的中心等高，还要看两件各有多厚。':'两件各有一半厚度伸向中间，分别占 '+dim(high.d/2)+' 和 '+dim(low.d/2)+'。',
      method:'中心高度之差减去两个半厚度，才是相对两面的间距。',camera:{yaw:20,pitch:24,zoom:1.08},metric:{label:'两个中心的高度差，不是间隙',value:dim(high.h-low.h)}},
    {label:'量间隙',title:gap<0?'两件在这里相交了':gap===0?(margin<0?'两面接触，间隙不足':'两面刚好接触'):margin<0?'没碰到，但间隙不足':margin===0?'间隙刚好达到要求':'间隙满足要求，多出 '+dim(margin),
      method:'在交叉处量上件底面与下件顶面的高度差。负数表示两面的位置已反过来。',copy:gap<0?'实际重叠厚度为 '+dim(overlap)+'。'+(min?'要留出 '+dim(min)+' 的间隙，还差 ':'要让两件刚好分开，还差 ')+dim(-margin)+'。':
        high.label+'底面 '+decimal(high.bottom)+' '+unit+'，'+low.label+'顶面 '+decimal(low.top)+' '+unit+'。'+(margin<0?'离要求的 '+dim(min)+' 还差 '+dim(-margin)+'。':margin===0?'要求也是 '+dim(min)+'，没有余量。':'要求至少留 '+dim(min)+'。'),
      camera:{yaw:0,pitch:0,zoom:finalZoom,target:[0,(y(low.hi)+y(high.lo))/2*.45,0]},metric:{label:gap<0?high.label+'底面 − '+low.label+'顶面':'两面之间的实际间隙',value:dim(gap)}}
  ];
  if(gap<0 && common!==-signed)stops[2].method+='一层完全包住另一层时，实际重叠厚度不等于表面间距的绝对值。';
  if(gap!==0&&Math.abs(gap)*scale*finalZoom*79<1)stops[2].copy+='两面在图上过近，请以标注读数为准。';
  const rows=runs.map(r=>[r.label,r.a.map(f).join(', '),r.b.map(f).join(', '),f(r.width),f(r.d),r.heightText,decimal(r.bottom)+' – '+decimal(r.top)]);
  function draw(api,step,t){
    const at=Number.isFinite(t)?t:step, section=smooth(1.05,1.94,at), head=1-smooth(.08,.85,at), side=smooth(1.53,1.98,at);
    const lerpAngle=(key)=>{const v=Math.max(0,Math.min(2,at)),k=Math.min(1,Math.floor(v));return (stops[k].camera[key]*(1-(v-k))+stops[k+1].camera[key]*(v-k))*Math.PI/180;};
    const yaw=api.camera?api.camera.yaw*Math.PI/180:lerpAngle('yaw'), pitch=api.camera?api.camera.pitch*Math.PI/180:lerpAngle('pitch');
    const eyeX=Math.sin(yaw)*Math.cos(pitch),eyeZ=Math.cos(yaw)*Math.cos(pitch);
    const startMax=Math.max(...runs.flatMap(r=>r.poly.map(p=>p[1])))+.05, cut=startMax*(1-section);
    const yy=(q,h)=>[q[0],h,q[1]], ink='#324e56',M=api.mark;
    const above=Math.sin(pitch)>=0;

    const ln=(p,c,w=1,o={})=>api.line(p,c,w,o);
    // Small cross marks on the datum are locators, deliberately not a numbered grid.
    const base=Math.min(...runs.map(r=>r.yl))-.25;
    if(at<1.5){
      const op=(1-smooth(.6,1.5,at))*.45;
      for(let xx=-4;xx<=4;xx++)for(let zz=-2;zz<=2;zz++){
        if(!xx&&!zz)continue;
        ln([[xx-.055,base,zz],[xx+.055,base,zz]],'#929788',.8,{opacity:op,layer:-1});
        ln([[xx,base,zz-.055],[xx,base,zz+.055]],'#929788',.8,{opacity:op,layer:-1});
      }
    }
    // The two finite solids can penetrate each other. Sorting their surface
    // centres (or lots of little tiles) tears holes through the nearer surface.
    // Split a face and its ink by the other face's plane; keep the fragments
    // back-to-front in the same observation frame, including the engraved cut.
    const eye=[eyeX,Math.sin(pitch),eyeZ],polygons=[],atPlane=(n,k,v)=>n[0]*v[0]+n[1]*v[1]+n[2]*v[2]-k;
    function addFace(points,normal,color,lines=[]){
      if(atPlane(normal,0,eye)<1e-9)return;
      const q={points,normal,color,lines,k:atPlane(normal,0,points[0])};polygons.push(q);
      return q;
    }
    const L=(a,b,c,w=1,o={})=>({points:[a,b],c,w,o});
    function splitOn(q,pivot,sgn){
      const dist=v=>sgn*atPlane(pivot.normal,pivot.k,v);
      const crossAt=(a,b,da,db)=>a.map((v,j)=>v+(b[j]-v)*da/(da-db));
      const out=[],a=q.points;
      for(let i=0;i<a.length;i++){
        const u=a[i],v=a[(i+1)%a.length],du=dist(u),dv=dist(v);
        if(du>=-1e-9)out.push(u);
        if((du< -1e-9&&dv>1e-9)||(du>1e-9&&dv< -1e-9))out.push(crossAt(u,v,du,dv));
      }
      if(out.length<3)return null;
      const lines=[];
      for(const line of q.lines){
        const [u,v]=line.points,du=dist(u),dv=dist(v);
        if(du< -1e-9&&dv< -1e-9)continue;
        lines.push({...line,points:[du>=-1e-9?u:crossAt(u,v,du,dv),dv>=-1e-9?v:crossAt(u,v,du,dv)]});
      }
      return {...q,points:out,lines};
    }
    function order(list){
      if(list.length<2)return list;
      const [plane,...rest]=list,front=[],back=[],same=[plane];
      for(const q of rest){
        const d=q.points.map(v=>atPlane(plane.normal,plane.k,v));
        const before=d.some(v=>v< -1e-9),after=d.some(v=>v>1e-9);
        if(before&&after){
          const a=splitOn(q,plane,-1),b=splitOn(q,plane,1);
          if(a)back.push(a);if(b)front.push(b);
        }else if(before)back.push(q);else if(after)front.push(q);else same.push(q);
      }
      return [...order(back),...same,...order(front)];
    }
    for(const r of runs){
      const c=r.paint,hull=cap(r.poly,cut,true);
      if(hull.length<3)continue;
      const rim=r===high?'#ffcc9f':'#c2dce1',wallLight=r===high?'#ed8657':'#80a5ac';
      const surface=hull.map(q=>yy(q,above?r.yh:r.yl)),roof=addFace(surface,[0,above?1:-1,0],above?c.top:c.end,[]);
      if(roof&&at>.62&&at<1.89){
        const mark=xRange(r.poly,0);
        const amount=smooth(.62,.97,at)*(1-smooth(1.48,1.89,at));
        const h=above?r.yh:r.yl;
        roof.lines.push(L([mark[0],h,0],[mark[1],h,0],'#faf1cc',1.85,{opacity:amount,dash:'6 4'}));
      }
      for(let i=0;i<hull.length;i++){
        const p=hull[i],q=hull[(i+1)%hull.length],len=Math.hypot(q[0]-p[0],q[1]-p[1]);
        if(len<1e-8)continue;
        const isCut=section>.0001&&Math.abs(p[1]-cut)<1e-7&&Math.abs(q[1]-cut)<1e-7;
        const normal=[-(q[1]-p[1])/len,0,(q[0]-p[0])/len],dot=atPlane(normal,0,eye);
        if(roof){
          const e=(point,a)=>yy([point[0]-normal[0]*a,point[1]-normal[2]*a],above?r.yh:r.yl);
          roof.lines.push(L(e(p,0),e(q,0),dot>.001?rim:c.edge,1.4,{opacity:.87}));
          if(len>r.width*scale*1.25&&!isCut){
            const width=Math.min(.03,r.width*scale*.055);
            roof.lines.push(L(e(p,width),e(q,width),rim,1.6,{opacity:.62}));
            if(above)roof.lines.push(L(e(p,width*2),e(q,width*2),c.edge,.85,{opacity:.42}));
          }
        }
        if(dot<1e-8)continue;
        const panel=isCut?c.cut:len<r.width*scale*1.01?c.end:q[1]>p[1]?c.side:c.front;
        const wall=addFace([yy(p,r.yl),yy(q,r.yl),yy(q,r.yh),yy(p,r.yh)],normal,panel);
        const h=r.yh-r.yl;
        if(isCut&&side>.01){
          const l=Math.min(p[0],q[0]),right=Math.max(p[0],q[0]),rep=Math.max(.064,.139/finalZoom);
          for(let x=l-h;x<right;x+=rep){
            const x0=Math.max(l,x),x1=Math.min(right,x+h);
            if(x1-x0>1e-6)wall.lines.push(L([x0,r.yl+(x0-x),cut],[x1,r.yl+(x1-x),cut],c.hatch,1.3,{opacity:side*.76}));
          }
        }else if(h>.09){
          for(const [pos,color,w,opacity] of [[.12,c.end,2,.42],[.85,wallLight,2,.45],[.94,wallLight,3,.78]]){
            const h0=r.yl+h*pos;wall.lines.push(L(yy(p,h0),yy(q,h0),color,w,{opacity}));
          }
        }
        wall.lines.push(L(yy(p,r.yh),yy(q,r.yh),rim,1.75),L(yy(p,r.yl),yy(q,r.yl),c.edge,1.5),L(yy(p,r.yl),yy(p,r.yh),c.edge,1.1));
      }
      if(at<1.7){
        const centre=(i,j)=>r.poly[i].map((v,k)=>(v+r.poly[j][k])/2);
        const ends=[centre(0,3),centre(1,2)],sign=r===high?-1:1;
        const chosen=ends.sort((a,b)=>sign*(b[0]-a[0]))[0];
        const anchor=[chosen[0]*.70,above?r.yh:r.yl,chosen[1]*.70],op=1-smooth(1.09,1.46,at);
        if(M){
          const [,y0]=api.project(anchor),upper=r===high;
          const spot=upper?M.left+142:M.right-142;
          const yt=upper?Math.max(44,Math.min(111,y0-80)):Math.max(47,Math.min(130,y0-83));
          M.point(anchor,r.label,spot,yt,{color:upper?'warm':'cool',border:upper?'warm':'cool',opacity:op,max:M.small?274:308,size:24});
        }else api.label(anchor,r.label,{dy:5,anchor:'middle',color:c.edge,size:18,weight:700,opacity:op});
      }
    }
    // Give the two real halves of each member a persistent common boundary
    // at the measurement plane. As the front half is cut away, the exact
    // back vertices (and their highlights) survive, rather than being
    // re-created on what was one long face at the previous angle.
    const sectionPlane={normal:[0,0,1],k:0};
    const halves=polygons.flatMap(face=>{
      const zs=face.points.map(p=>p[2]);
      if(Math.min(...zs)<-1e-8&&Math.max(...zs)>1e-8)return [splitOn(face,sectionPlane,-1),splitOn(face,sectionPlane,1)].filter(Boolean);
      return [face];
    });
    const partsInView=order(halves);
    partsInView.forEach((panel,i)=>{
      const layer=-.92+i*.85/partsInView.length;
      api.face(panel.points,panel.color,panel.color,{layer,strokeWidth:.75});
      for(const {points,c,w,o}of panel.lines)ln(points,c,w,{...o,layer:layer+.01/partsInView.length});
    });

    if(head>.001){
      const h=Math.max(a.yh,b.yh)+.008,w=.155;
      // Use a drafting cross, not an artificial node/ball occupying the joint.
      ln([[-w,h,0],[w,h,0]],'#fff9e4',2,{layer:1,opacity:head});
      ln([[0,h,-w],[0,h,w]],'#fff9e4',2,{layer:1,opacity:head});
      if(M)M.point([0,h,0],'交叉处',480,83,{size:23,opacity:head,weight:720});
      else{
        ln([[0,h,0],[.29,h,-.57],[.66,h,-.57]],'#293e40',1,{layer:1,opacity:head});
        api.label([.66,h,-.57],crossLabel,{...crossStyle,dx:4,dy:-3,anchor:'start',opacity:head});
      }
    }
    if(at>.6&&at<1.8){
      const op=smooth(.6,1,at)*(1-smooth(1.22,1.8,at));
      ln([[0,y(low.h),0],[0,y(high.h),0]],ink,1.6,{opacity:op,dash:'5 4',layer:1});
      [low,high].forEach(r=>api.dot([0,y(r.h),0],r.paint.edge,4,{opacity:op,layer:1}));
      if(M&&op>.01){
        const p1=M.project([0,y(high.h),0]),p2=M.project([0,y(low.h),0]);
        const reach=131;
        for(const [x,y0]of [p1,p2]){
          M.line([[x,y0],[x+reach+12,y0]],'page',3,{opacity:op});
          M.line([[x,y0],[x+reach+12,y0]],'pen',1.4,{dash:'4 6',opacity:op});M.dot(x,y0,4,'pen',{stroke:'page',opacity:op});
        }
        const xx=p1[0]+reach;
        M.line([[xx,p1[1]],[xx,p2[1]]],'page',5,{opacity:op});
        M.line([[xx,p1[1]],[xx,p2[1]]],'pen',2,{opacity:op});
        M.tag(xx+83,(p1[1]+p2[1])/2,dim(high.h-low.h),{opacity:op,size:25});
      }
    }
    if(side>.001){
      const l=y(low.hi),h=y(high.lo), cutR=runs.map(r=>xRange(r.poly,0)), right=Math.min(cutR[0][1],cutR[1][1]);
      const xm=Math.max(.48,right+.48), col=gap<0?'#a03729':ink, z=.008;
      // Extend from the same point P to a dimension line outside the hatch.
      [l,h].forEach(v=>{
        ln([[0,v,z],[xm+.10,v,z]],col,1.1,{layer:1,opacity:side,dash:'4 3'});
        ln([[xm-.075,v-.042,z],[xm+.075,v+.042,z]],col,1.8,{layer:1,opacity:side});
      });
      ln([[xm,l,z],[xm,h,z]],col,2,{layer:1,opacity:side});
      if(!M)api.label([xm,(l+h)/2,z],dim(gap),{dx:12,dy:-5,anchor:'start',weight:750,color:col,size:22,opacity:side});
      if(gap<0){
        const left=Math.max(cutR[0][0],cutR[1][0]),hi=y(Math.min(high.hi,low.hi)),lo=y(Math.max(high.lo,low.lo));
        if(hi>lo&&right>left)api.face([[left,lo,z],[right,lo,z],[right,hi,z],[left,hi,z]],'#ac2632','#7d2023',{opacity:side*.72,layer:1});
      }
      if(M){
        const [cx,cy]=M.project([xm,(l+h)/2,z]);
        const card=gap<0?'重叠 '+dim(overlap):gap===0?'两面接触':'间隙 '+dim(gap);
        const xx=M.cap(cx+114,595,M.right-122);
        const mass=gap<0?'warm':margin<0?'warm':'green';
        const mid=gap<0||Math.abs(h-l)*79*finalZoom<48?cy-66:cy;
        M.line([[cx,cy],[xx-58,mid]],'page',5,{opacity:side});
        M.line([[cx,cy],[xx-58,mid]],mass,2,{opacity:side});
        M.tag(xx,mid,card,{color:mass,border:mass,opacity:side,size:27,weight:720,max:280});
        for(const r of [high,low]){
          const top=r===high,which=top?r.yl:r.yh;
          const x=cutR[r.i][0];
          const val=top?'底面 '+decimal(r.bottom):'顶面 '+decimal(r.top);
          const y0=top?69:487;
          M.point([x,which,z],r.label+' · '+val+' '+unit,285,y0,{color:top?'warm':'cool',size:23,opacity:side,max:482,border:top?'warm':'cool'});
        }
        return;
      }
      const left=runs.map(r=>[r,xRange(r.poly,0)[0]]);
      left.forEach(([r,x])=>{
        const top=r===high, h=top?r.yh:r.yl;
        api.label([x,h,z],r.label,{dx:-4,dy:top?-11:24,anchor:'end',color:r.paint.edge,size:17,weight:670,opacity:side});
      });
    }
  }
  return {name:'交叉净距',topic:'交叉处的间隙',orientation:high.label+'与'+low.label+(min?'之间，要留出 '+dim(min)+'。':'可以接触，不能重叠。'),motionMs:[1190,1410],stops,rows,columns:['构件（'+unit+'）','起点 x, z','终点 x, z','宽度','厚度','中心标高','底面至顶面'],draw,
    solution:{crossing:p,angle,low:low.label,high:high.label,gap,margin,overlap}};
}
