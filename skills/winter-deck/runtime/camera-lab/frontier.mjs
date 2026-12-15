// Non-negative continuous variables; bounded convex polygon; linear objective.
// All renderer coordinates derive from the solved polygon, not a hand-drawn chart.
const fail=m=>{throw new Error('收益斜面：'+m)};
// Positive unit conversions must not turn a bounded system into an unbounded
// one. Convert each decimal inequality to its own integer row. Determinants,
// feasibility, active constraints and optimal ties are then exact for the
// decimal inputs. Only the final drawing receives floating point coordinates.
function asIntegers(values){
  const digits=values.map(v=>{
    const [mantissa,exp='0']=String(v).split('e');
    return [BigInt(mantissa.replace('.','')),(mantissa.split('.')[1]?.length||0)-Number(exp)];
  });
  const places=Math.max(0,...digits.map(v=>v[1]));
  return {row:digits.map(([v,p])=>v*10n**BigInt(places-p)),scale:10n**BigInt(places)};
}
function quotient(n,d){
  const value=Number(n)/Number(d);
  if(!Number.isFinite(value)||(n!==0n&&value===0))fail('超出图面读数精度，请更换单位');
  return value;
}
function solveExact(b){
  if(!b||b.kind!=='frontier'||![b.title,b.context,b.source,b.unit].every(x=>typeof x==='string'&&x.trim())||!Array.isArray(b.axes)||b.axes.length!==2||!b.axes.every(x=>typeof x==='string'&&x.trim()&&x.length<=16))fail('需要题名、来源、单位和两个变量名');
  const pair=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e5);
  if(!pair(b.gain)||b.gain.some(x=>x<=0))fail('目标系数必须是两个有限正数');
  if(!Array.isArray(b.constraints)||b.constraints.length<2||b.constraints.length>10)fail('填写 2–10 道约束');
  const C=b.constraints.map(c=>{
    if(!c||!pair(c.coef)||c.coef.every(n=>n===0)||!Number.isFinite(c.limit)||Math.abs(c.limit)>1e7||typeof c.label!=='string'||!c.label.trim())fail('约束字段或系数无效');
    return [...asIntegers([...c.coef,c.limit]).row,c.label.trim()];
  }).concat([[-1n,0n,0n,b.axes[0]+'非负'],[0n,-1n,0n,b.axes[1]+'非负']]);
  if(b.axes[0].trim()===b.axes[1].trim() || new Set(C.map(c=>c[3])).size!==C.length)fail('变量名及约束标签须可区分');
  const recession=[[1n,0n],[0n,1n],...C.flatMap(([a,b])=>[[b,-a],[-b,a]])];
  if(recession.some(([x,y])=>C.every(([a,b])=>a*x+b*y<=0n)))fail('模型没有有限封闭边界');
  const {row:[p,q],scale}=asIntegers(b.gain);
  const points=[];
  for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++){
    const [a,u,c]=C[i],[d,e,f]=C[j];
    let det=a*e-u*d,x=c*e-u*f,y=a*f-c*d;
    if(!det)continue;
    if(det<0n){det=-det;x=-x;y=-y;}
    if(C.some(([a,b,c])=>a*x+b*y>c*det)||points.some(v=>v.x*det===x*v.det&&v.y*det===y*v.det))continue;
    const value=p*x+q*y;
    const active=C.filter(([a,b,c])=>a*x+b*y===c*det).map(c=>c[3]);
    const vertex={x:quotient(x,det),y:quotient(y,det),value:quotient(value,det*scale),active};
    points.push({x,y,det,value,vertex});
  }
  if(points.length<3)fail('需有非零面积的可行域');
  const cmp=(a,b)=>a.value*b.det-b.value*a.det;
  points.sort((a,b)=>cmp(a,b)>0n?-1:cmp(a,b)<0n?1:0);
  if(!cmp(points[0],points[1]))fail('最高点不唯一，不用单顶点版式');
  const ranked=points.map(p=>p.vertex);
  if(ranked[0].value-ranked[1].value<=64*Number.EPSILON*ranked[0].value)fail('最高点与次高顶点太近，当前精度不能可靠区分');
  // Sort in the normalised drawing plane to avoid numerical collapse when the
  // two variables use very different units.
  const vertices=[...ranked],sx=Math.max(...vertices.map(v=>v.x)),sy=Math.max(...vertices.map(v=>v.y));
  if(!sx||!sy)fail('需有非零面积的可行域');
  const cx=vertices.reduce((s,p)=>s+p.x/sx,0)/vertices.length,cy=vertices.reduce((s,p)=>s+p.y/sy,0)/vertices.length;
  const angle=v=>Math.atan2(v.y/sy-cy,v.x/sx-cx);
  vertices.sort((a,b)=>angle(a)-angle(b));
  const difference=quotient(cmp(points[0],points[1]),points[0].det*points[1].det*scale);
  return {vertices,ranked,difference};
}
export function solveFrontier(b){
  const {vertices,ranked}=solveExact(b);
  return {vertices,ranked};
}
export function makeStudy(b){
  const {vertices:P,ranked:[best,next],difference}=solveExact(b), [ax,ay]=b.axes, [p,q]=b.gain;
  // Retain enough significant digits to distinguish close vertices, rather
  // than rounding a small but positive difference to “0”.
  const groups=[P.map(v=>v.x),P.map(v=>v.y),P.map(v=>v.value)];
  const digits=[5,7,9,11,13,15].find(n=>groups.every(v=>new Set(v.map(z=>z.toPrecision(n))).size===new Set(v).size));
  if(!digits)fail('当前精度下顶点读数无法区分，请更换计量单位');
  const fmt=value=>{
    const v=Number(value.toPrecision(digits));
    return v && (Math.abs(v)<1e-5||Math.abs(v)>=1e8) ? String(v) :
      v.toLocaleString('zh-CN',{maximumSignificantDigits:digits});
  };
  const secondCount=P.filter(v=>v.value===next.value).length;
  const xmax=Math.max(...P.map(p=>p.x)), ymax=Math.max(...P.map(p=>p.y)), w=5.65,d=4.55,h=3.05,fl=-1.46;
  const X=x=>w*(x/xmax-.5),Z=y=>d*(.5-y/ymax),Y=g=>fl+h*g/best.value;
  const at=(v,top)=>[X(v.x),top?Y(v.value):fl,Z(v.y)],iso=lv=>{
    const out=[];for(let i=0;i<P.length;i++){
      const a=P[i],z=P[(i+1)%P.length];if((a.value<lv)===(z.value<lv))continue;
      const f=(lv-a.value)/(z.value-a.value);
      out.push([X(a.x+(z.x-a.x)*f),Y(lv)+.006,Z(a.y+(z.y-a.y)*f)]);
    }return out;
  };
  const yaw=Math.atan2(q*ymax/d,p*xmax/w)*180/Math.PI,coord=v=>'('+fmt(v.x)+'，'+fmt(v.y)+')';
  const theta=yaw*Math.PI/180;
  const dx=(X(best.x)-X(next.x))*Math.cos(theta)-(Z(best.y)-Z(next.y))*Math.sin(theta);
  const dy=h*difference/best.value;
  // Reference SVG units, not an artificial gap between the two vertices.
  const separation=Math.hypot(dx,dy)*79*1.12;
  const closeProjection=separation<12;
  const note=closeProjection?'前两名在图上几乎重合，差 '+fmt(difference)+' '+b.unit+'，请以明细为准。':'';
  const cols=['组合 · '+ax+' / '+ay,'目标值（'+b.unit+'）','碰到的边界'];
  const measure=b.unit==='点'?'得分':'收益';
  const finish=style=>{
    const cols=style==='scope'?['#224856','#40898e','#62cdc2','#d0f9e5']:style==='block'?['#2849b3','#4375e5','#77a0fd','#bdd6ff']:['#285952','#498b7a','#75b69b','#cce1b5'];
    return '<linearGradient id="wd-surface" x1="0" y1="1" x2=".58" y2="0">'+cols.map((v,i)=>'<stop offset="'+i/3+'" stop-color="'+v+'"/>').join('')+'</linearGradient>';
  };
  const commonMax=P.some(o=>o.x===xmax&&o.y===ymax);
  const point0=commonMax?'两项可以同时取到各自的上限。':'但两项不能同时取到各自的上限。';
  return {name:'收益斜面',topic:'两项组合 · 允许取小数',finish,orientation:ax+'和'+ay+'一起变化，比较同一组条件下的'+measure+'。',motionMs:[1180,1400],columns:cols,rows:[...P].sort((a,b)=>b.value-a.value).map(v=>[coord(v),fmt(v.value),v.active.join('、')]),
    stops:[
      {label:'可行组合',title:'着色区内都能选',copy:ax+' 最多 '+fmt(xmax)+'，'+ay+' 最多 '+fmt(ymax)+'。'+point0,method:'俯视时横轴是'+ax+'，纵轴是'+ay+'。轮廓含边界，区域外至少一项不满足。',camera:{yaw:0,pitch:90,zoom:1.08},metric:{value:b.constraints.length+' 条',label:'同时生效的限制，另要求两项都不小于零'}},
      {label:'比'+measure,title:'斜面越高，'+measure+'越高',copy:ax+' 每增加 1，'+measure+'增加 '+fmt(p)+' '+b.unit+'；'+ay+' 每增加 1，增加 '+fmt(q)+' '+b.unit+'。',method:'每条横纹连接'+measure+'相同的位置。这里只比较各顶点，内部也有可行组合。',camera:{yaw:-27,pitch:24,zoom:1.05},metric:{value:fmt(difference)+' '+b.unit,label:secondCount>1?'最高点与并列次高的 '+secondCount+' 个顶点的差额':'最高点与次高顶点的差额'}},
      {label:'最优组合',title:ax+' '+fmt(best.x)+'，'+ay+' '+fmt(best.y),copy:'这组分配刚好达到'+best.active.join('和')+'。两项都允许取小数。'+note,method:'沿等值线观察，斜面投影成为一条直线。最高端对应最优顶点。',camera:{yaw,pitch:0,zoom:1.12},metric:{value:fmt(best.value)+' '+b.unit,label:'在给定条件下的最高'+measure}}],
    draw(api,step,t=step){
      const M=api.mark,light=M?.style==='scope';
      const ink='#153f37',gold='#bc5227',paper='#f7f4eb',grid='#c6cabc', muted='#5c7066';
      // Grids stop at the axes' maxima and use the same physical coordinates as the roof.
      for(let i=0;i<=5;i++){
        const u=i/5;api.line([[X(xmax*u),fl-.02,Z(0)],[X(xmax*u),fl-.02,Z(ymax)]],grid,.9);
        api.line([[X(0),fl-.02,Z(ymax*u)],[X(xmax),fl-.02,Z(ymax*u)]],grid,.9);
      }
      const bot=P.map(v=>at(v,0)),top=P.map(v=>at(v,1));
      api.face(bot,'#d2e1ce','#618a74',{layer:-.4,opacity:light?.36:.65});
      // Draw the open-sided roof with plumb lines rather than opaque walls hiding vertices.
      P.forEach((v,i)=>api.line([bot[i],top[i]],v===best?gold:'#53806b',v===best?2.6:1.4,{dash:v===best?'':'4 5',opacity:.9}));
      api.face(top,'#8db19b',ink,{layer:.1});
      if(M)api.face(top,'url(#wd-surface)','none',{layer:.11,opacity:.95,flat:true});
      for(let i=1;i<16;i++){let a=iso(best.value*i/16);if(a.length===2)api.line(a,i%4===0?'#ecf7ea':'#d3efdb',i%4===0?2.1:1.3,{layer:.15,opacity:i%4===0?.83:.50})}
      api.line([...top,top[0]],ink,3.25,{layer:.2});
      if(M)api.line([...top,top[0]],'#e4f0df',1.0,{layer:.21,opacity:.74});P.forEach((v,i)=>api.dot(top[i],v===best&&step>0?gold:ink,v===best&&step>0?6.5:3.5,{layer:v===best&&step>0 ? .31 : .3}));
      if(M){
        if(M.hero)return;
        const u=Math.min(2,Math.max(0,t)),fade=(a,z)=>Math.max(0,Math.min(1,(u-a)/(z-a))),plan=1-fade(.04,.32),side=fade(.58,.94)*(1-fade(1.15,1.50)),result=fade(1.64,1.98);
        const peak=at(best,1),runner=at(next,1),bottom=at(best,0);
        const numeral=fmt(best.value)+' '+b.unit;
        if(plan>.012){
          // Endpoint values are maxima of each variable, not a feasible pair.
          const n0=M.project([X(0),fl,Z(0)]),rx=M.project([X(xmax),fl,Z(0)]),uy=M.project([X(0),fl,Z(ymax)]);
          const zero=n0[1],axis=n0[0];
          M.line([uy,n0,rx],'pen',2.4,{opacity:plan});
          M.text(axis-14,zero+21,'0',{opacity:plan,anchor:'end',size:19});
          M.text(rx[0],rx[1]+29,fmt(xmax),{opacity:plan,color:'pen',size:19});
          M.text(uy[0]-12,uy[1]+8,fmt(ymax),{opacity:plan,anchor:'end',size:19});
          M.text((rx[0]+axis)/2,zero+49,ax+' →',{opacity:plan,size:24,max:370});
          const ly=M.project([X(0),fl,Z(ymax*.48)]);
          M.text(ly[0]-22,ly[1],ay+' ↑',{opacity:plan,anchor:'end',size:23,max:Math.max(100,ly[0]-M.left-28)});
          const k=P.indexOf(best),neighbors=[P[(k+P.length-1)%P.length],P[(k+1)%P.length]];
          const refs=neighbors.map(v=>({edge:best.active.find(s=>v.active.includes(s)),v})).filter(t=>t.edge);
          refs.map(pair=>{
            const p=at(pair.v,true),mid=peak.map((n,i)=>(n+p[i])/2);
            return {...pair,mid,loc:M.project(mid)};
          }).sort((u,v)=>u.loc[0]-v.loc[0]).forEach(({edge,v,mid,loc},i)=>{
            api.line([peak,at(v,true)],'#195f59',4,{layer:.39,opacity:plan});
            M.point(mid,edge,i?M.right-112:Math.max(M.left+115,loc[0]-82),i?Math.max(115,loc[1]-52):45,{color:'cool',border:'cool',opacity:plan,size:21,max:224});
          });
        }
        if(side>.01){
          const a=M.project(peak),z=M.project(runner),dir=a[0]<z[0]?-1:1;
          M.point(peak,numeral,dir<0?M.left+113:M.right-113,55,{weight:760,size:27,opacity:side,color:'warm',border:'warm',max:226});
          if(!closeProjection)M.point(runner,fmt(next.value)+' '+b.unit,dir<0?M.right-113:M.left+113,118,{size:24,opacity:side,color:'pen',border:'pen',max:218});
          if(!M.small){
            M.text(480,542,'高度表示'+(b.unit==='点'?'得分':'收益')+'，同一条横纹上的值相同',{opacity:side,color:'muted',size:20,max:770});
          }
        }
        if(result>.012){
          const [x,y]=M.project(peak),[bx,by]=M.project(bottom);


          M.line([[M.left+41,by],[x,by]],'rule',1.8,{opacity:result});
          M.line([[x,y],[x,by]],'warm',3.2,{opacity:result});
          M.dot(x,y,7,'warm',{stroke:'page',weight:2,opacity:result});
          M.tag(x,y-34,numeral,{color:'warm',border:'warm',opacity:result,size:28,weight:760,max:270});
          if(!closeProjection){
            M.point(runner,fmt(next.value)+' '+b.unit,Math.min(x-209,M.project(runner)[0]-69),Math.max(158,M.project(runner)[1]-47),{opacity:result,size:22,color:'pen',max:222});
          }
          // The projection is not a timeline. Tie the high end to its actual inputs.
          M.tag(bx,by+40,coord(best),{color:'warm',size:23,weight:700,opacity:result,max:294});
          const recon=fmt(best.x)+' × '+fmt(p)+' + '+fmt(best.y)+' × '+fmt(q);
          const exact=asIntegers([best.x,p,best.y,q,best.value].map(z=>Number(z.toPrecision(digits))));
          const [A,B,C,D,E]=exact.row,eq=A*B+C*D===E*exact.scale;
          M.text(480,516,recon+(eq?' = ':' ≈ ')+numeral,{size:26,opacity:result,weight:660,max:Math.min(765,M.right-M.left-22)});
        }
        return;
      }
      if(step===0){
        api.label([X(xmax*.57),fl,Z(0)+.25],ax+' →',{dy:21,size:18,weight:670,color:ink});
        api.label([X(0)-.12,fl,Z(ymax*.53)],ay+' ↑',{anchor:'end',dx:-9,size:18,weight:670,color:ink});
        api.label([X(0),fl,Z(0)],'0',{anchor:'end',dx:-8,dy:16,color:muted});
        api.label([X(xmax),fl,Z(0)],fmt(xmax),{dy:22,color:muted});
        api.label([X(0),fl,Z(ymax)],fmt(ymax),{anchor:'end',dx:-8,dy:5,color:muted});
        // Label the actual two *edge segments* incident to the optimum, not a detached legend.
        const k=P.indexOf(best), others=[P[(k+P.length-1)%P.length],P[(k+1)%P.length]];
        for(let j=0;j<others.length;j++){
          const v=others[j],edge=best.active.find(s=>v.active.includes(s));if(!edge)continue;
          const b1=at(best,1),b2=at(v,1),m=b1.map((n,i)=>(n+b2[i])/2),side=m[0]>(X(0)+X(xmax))*.5?1:-1;
          const a=[m[0]+side*.19,m[1],m[2]-.32],b0=[a[0]+side*.27,a[1],a[2]];
          api.line([b1,b2],ink,3.5,{layer:.39});api.line([m,a,b0],ink,1.1,{layer:.4});
          api.label(b0,edge,{anchor:side>0?'start':'end',dx:side*5,dy:-3,size:16,color:ink});
        }
      }else if(step===1){
        api.label(at(best,1),fmt(best.value),{dy:-15,color:gold,weight:750,size:23});
        api.label(at(next,1),fmt(next.value),{dy:-11,dx:-14,anchor:'end',weight:650,size:18,color:ink});
      }else{
        const base=at(best,0),peak=at(best,1);
        api.line([base,peak],gold,2.4,{layer:.4,dash:'5 4'});
        api.dot(base,paper,4,{layer:.5});api.label(base,coord(best),{dy:23,size:18,weight:650,color:ink});
        api.label(peak,fmt(best.value)+' '+b.unit,{dy:-15,size:23,color:gold,weight:750});
        if(!closeProjection){
          const crowded=separation<Math.max(40,(fmt(best.value).length+b.unit.length+1)*11);
          api.label(at(next,1),fmt(next.value),{dy:crowded?-4:-12,dx:crowded?-32:-10,anchor:'end',size:17,color:ink});
        }
      }
    }};
}
