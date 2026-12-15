// The three physical axes are independent. A better raw measurement moves
// right (x), up (y), or farther from the opening camera (-z). Neither a
// weighted sum nor the volume of the reference corner determines the result.
const requirePareto=(ok,message)=>{if(!ok)throw Error('三维取舍：'+message);};
const short=(s,n)=>typeof s==='string'&&s.trim()&&[...s.trim()].length<=n;
const withUnit=(v,unit)=>String(v)+(['%','％'].includes(unit)?'':' ')+unit;
const prefers=(axis,x,y)=>axis.direction==='min'?x<y:x>y;
const paRad=Math.PI/180;
const extent=[3.04,1.69,-3.04];
const bound=[3.46,2.06,-3.46];

export function solvePareto(brief){
  requirePareto(brief?.kind==='pareto'&&short(brief.title,120)&&short(brief.context,350)&&short(brief.source,1400),'请写明题名、比较前提和数据来源');
  requirePareto(Array.isArray(brief.axes)&&brief.axes.length===3,'需要三项指标');
  const axes=brief.axes.map(a=>{
    requirePareto(short(a?.label,8)&&short(a.unit,6)&&['min','max'].includes(a.direction),'指标须含短名、原单位和 min 或 max 方向');
    return {label:a.label.trim(),unit:a.unit.trim(),direction:a.direction};
  });
  requirePareto(new Set(axes.map(a=>a.label)).size===3,'指标名称须可区分');
  requirePareto(Array.isArray(brief.options)&&brief.options.length>=3&&brief.options.length<=8,'一页比较 3–8 个离散方案，更多请分组或用表');
  const options=brief.options.map(o=>{
    requirePareto(short(o?.label,6)&&short(o.id,48)&&/^[A-Za-z0-9_-]+$/.test(o.id),'每个方案需有短名和有效 ID');
    requirePareto(Array.isArray(o.values)&&o.values.length===3&&o.values.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e8&&Number(v.toFixed(6))===v),
      '三项都要有原始数字，不能把缺失填成零；最多六位小数，过大请换单位');
    return {id:o.id,label:o.label.trim(),values:o.values.slice()};
  });
  for(const key of ['id','label'])requirePareto(new Set(options.map(o=>o[key])).size===options.length,'方案名称和 ID 都须唯一');
  const get=id=>options.find(o=>o.id===id);
  if(brief.pair!==undefined)requirePareto(Array.isArray(brief.pair)&&brief.pair.length===2&&brief.pair[0]!==brief.pair[1]&&brief.pair.every(get),'pair 要指定两个已有且不同的方案 ID');

  // Exact raw comparisons precede all normalisation. Equality is not a win;
  // one other single option must cover every criterion, not one per column.
  const better=(a,b,j)=>prefers(axes[j],a.values[j],b.values[j]);
  const dominates=(a,b,indices)=>indices.every(j=>!better(b,a,j))&&indices.some(j=>better(a,b,j));
  for(const o of options){
    o.dominators=options.filter(x=>dominates(x,o,[0,1,2])).map(x=>x.id);
    o.frontDominators=options.filter(x=>dominates(x,o,[0,1])).map(x=>x.id);
  }
  const frontier=options.filter(o=>!o.dominators.length).map(o=>o.id);
  const dominated=options.filter(o=>o.dominators.length).map(o=>o.id);
  axes.forEach((axis,j)=>{
    const values=options.map(o=>o.values[j]),lo=Math.min(...values),hi=Math.max(...values);
    axis.best=axis.direction==='min'?lo:hi;
    axis.worst=axis.direction==='min'?hi:lo;
  });
  for(const o of options)o.position=axes.map(({worst,best},j)=>best===worst?0:extent[j]*(2*(o.values[j]-worst)/(best-worst)-1));
  const solution={axes,options,frontier,dominated,pair:null,witness:null,delta:null,fallback:null};
  const decline=why=>({...solution,fallback:why+'，改用二维散点或明细表。'});
  if(axes.some(a=>a.worst===a.best))return decline('至少一项没有差异，转到第三轴不能补充新信息');
  if(new Set(options.map(o=>o.values.join(','))).size!==options.length)return decline('有方案三项数值完全相同，不应错开重合点或强行择一');
  if(!dominated.length)return decline('没有可据三项直接剔除的方案');
  const pairs=brief.pair?[brief.pair]:frontier.flatMap(a=>frontier.map(b=>[a,b]));
  for(const [a,b] of pairs){
    const x=get(a),y=get(b);
    if(!frontier.includes(a)||!frontier.includes(b)||!y.frontDominators.includes(a)||!better(y,x,2))continue;
    const drop=options.find(o=>o.dominators.includes(a));
    if(!drop)continue;
    const sep=Math.hypot(x.position[0]-y.position[0],x.position[1]-y.position[1]);
    if(sep<.38||Math.abs(x.position[2]-y.position[2])<.42)continue;
    return {...solution,pair:[a,b],witness:drop.id,delta:Number(Math.abs(x.values[2]-y.values[2]).toFixed(6))};
  }
  return decline(brief.pair?'这对方案不能清楚展示两项落后、第三项胜出且全表保留的关系':'找不到第三项足以改变初筛结论的清晰对照');
}

export function makeStudy(brief){
  const solution=solvePareto(brief);
  requirePareto(!solution.fallback,solution.fallback);
  const {options,axes,pair,frontier,witness,delta}=solution;
  const get=id=>options.find(o=>o.id===id),a=get(pair[0]),b=get(pair[1]),c=get(witness);
  const [x,y,z]=axes;
  const caption=axis=>axis.label+' / '+axis.unit+(axis.direction==='max'?' ↑':' ↓');
  const value=(o,i)=>withUnit(o.values[i],axes[i].unit);
  const thirdDelta=withUnit(delta,['%','％'].includes(z.unit)?'个百分点':z.unit);
  const qualifier=axis=>axis.direction==='max'?'高':'低';
  const shown=o=>o.label+' '+value(o,0)+'、'+value(o,1);
  const nWins=[0,1].filter(i=>a.values[i]!==b.values[i]).length;
  const uniqueBest=b.values[2]===z.best&&options.filter(o=>o.values[2]===z.best).length===1;
  const defence=uniqueBest?b.label+'的'+z.label+'为 '+value(b,2)+'，全表最'+qualifier(z)+'。':
    '逐项核对，没有其他方案三项都不输'+b.label+'、且至少一项更好。';
  // A second, symmetric counterexample: a survivor may lie inside the
  // side-view frame solely because that view now hides the first criterion.
  const hidden=options.find(o=>frontier.includes(o.id)&&prefers(x,o.values[0],a.values[0])&&
    !prefers(y,o.values[1],a.values[1])&&!prefers(z,o.values[2],a.values[2]));
  const blindSpot=hidden?hidden.label+'虽在框里，但'+x.label+'比'+a.label+qualifier(x)+'。':'再核对全部三项，';
  const comparison=a.values.every((v,i)=>v!==c.values[i])?
    a.label+'三项都优于'+c.label+'。':
    a.label+'的三项指标都不输'+c.label+'，至少有一项更好。';
  const dense=options.length>5||options.some(o=>[...o.label].length>4);
  const deleted=solution.dominated.map(id=>get(id).label);
  const thirdName=z.label;

  const stops=[
    {label:'先比两项',title:'能先排除'+b.label+'吗？',
      copy:'只比'+x.label+'和'+y.label+'：'+shown(a)+'；'+shown(b)+'。'+a.label+(nWins===2?'两项都更好。':'一项更好，另一项持平。'),method:'越往右，'+x.label+'越'+qualifier(x)+'；越往上，'+y.label+'越'+qualifier(y)+'。框内仅表示在前两项上不占优。',
      camera:{yaw:0,pitch:0,zoom:1.12},metric:{value:nWins+' / 2',label:a.label+'在前两项中的优势项'}},
    {label:z.label.length<6?'再看'+z.label:'再比第三项',title:b.label+'的'+z.label+'更'+qualifier(z),
      copy:a.label+'是 '+value(a,2)+'，'+b.label+'是 '+value(b,2)+'。如果忽略'+z.label+'，就会错过'+b.label+'的优势。',method:'橙线连接第三项的两个实际读数。',
      camera:{yaw:35,pitch:-16,zoom:.88},metric:{value:thirdDelta,label:b.label+'的'+z.label+'比'+a.label+qualifier(z)}},
    {label:'三项一起比',title:deleted.length>1?'可先排除 '+deleted.length+' 项':'保留'+b.label+'，可去掉'+c.label,
      copy:defence+blindSpot+comparison,audience:deleted.length>1?defence+'可去掉'+deleted.join('、')+'。它们各自都有三项不差、至少一项更好的替代方案。':defence+(hidden?hidden.label+'的'+x.label+'比'+a.label+qualifier(x)+'，也要保留。':'')+comparison,method:'即使一个方案在侧面落在框内，仍须回查第一项。比较全部三项，不能把投影当成综合排名。',
      camera:{yaw:90,pitch:0,zoom:1.12},metric:{value:frontier.length+' / '+options.length,label:'保留的方案 · 不代表排名'}}
  ];
  const columns=['方案',...axes.map(caption),'三项同时比较'];
  const rows=options.map(o=>[o.label,...o.values.map(String),o.dominators.length?'可替代它的有：'+o.dominators.map(id=>get(id).label).join('、'):'保留，未排优先顺序']);
  if(dense){
    for(const [j,st]of stops.entries()){
      const c=st.camera,theta=c.yaw*paRad;
      c.zoom=j===1?.66:.87;
      const offset=144/(c.zoom*79);
      c.target=[offset*Math.cos(theta),0,-offset*Math.sin(theta)];
    }
  }
  const finish=style=>{
    const palette=style==='scope'?[['#82d7dc','#398494'],['#63a7bf','#217183'],['#548a95','#336373']]:
      style==='block'?[['#7696f0','#3157cd'],['#474dc7','#82b3ff'],['#8cc7ee','#2039cc']]:
        [['#74b2a7','#3c786e'],['#477c83','#98c9bb'],['#b3cfbd','#45756c']];
    return palette.map((c,i)=>'<linearGradient id="wd-axis-'+i+'" x1="0" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="'+c[0]+'"/><stop offset="1" stop-color="'+c[1]+'"/></linearGradient>').join('');
  };
  return {name:'三维取舍',topic:'三项比较 · 不算总分',motionMs:[1360,1340],orientation:a.label+'与'+b.label+'，还要比较'+thirdName+'。',finish,columns,rows,stops,solution,
    draw(api,step,t=step){drawComparison(api,t,stops,solution,a,b,c);}
  };
}

// Projection is used only to place text in a clear gap. The option centres,
// reference planes and the two ends of the orange ruler are fixed in world space.
function drawComparison(api,t,stops,solution,a,b,c){
  const {axes,options}=solution,M=api.mark,dense=!!M&&(options.length>5||options.some(o=>[...o.label].length>4));
  const mix=(u,v,w)=>u+w*(v-u),clamp=n=>Math.min(1,Math.max(0,n));
  const smooth=n=>{const s=clamp(n);return s*s*(3-2*s);};
  const k=t<=1?0:1,prop=key=>mix(stops[k].camera[key],stops[k+1].camera[key],clamp(t-k));
  const cam=api.camera||{yaw:prop('yaw'),pitch:prop('pitch'),zoom:prop('zoom')};
  const ya=cam.yaw*paRad,pi=cam.pitch*paRad,scale=79*(cam.zoom??1);
  const right=[Math.cos(ya),0,-Math.sin(ya)],up=[-Math.sin(ya)*Math.sin(pi),Math.cos(pi),-Math.cos(ya)*Math.sin(pi)];
  const dot=(u,v)=>u.reduce((s,x,i)=>s+x*v[i],0);
  const project=api.project||((p)=>[480+dot(p,right)*scale,280-dot(p,up)*scale]);
  const shift=(p,dx,dy)=>p.map((v,i)=>v+(right[i]*dx-up[i]*dy)/scale);
  const ink='#164e51',muted='#546a69',screen='#65908b',accent='#bd421e',paper='#f9f6ee';
  const front=1-smooth(t/.42),side=smooth((t-1.58)/.42),mid=1-front-side;
  const [X,Y,Z]=bound,origin=[-X,-Y,-Z],lead=a.position;
  const set=(p,i,v)=>p.map((n,j)=>i===j?v:n);
  const line=(points,col,width,layer,opacity=1,dash='')=>{if(opacity>.005)api.line(points,col,width,{layer,opacity,dash});};
  const point=(v,col,r,layer,opacity=1)=>api.dot(v,col,r,{layer,opacity});
  const compact=typeof matchMedia==='function'&&matchMedia('(max-width:760px),(max-height:530px)').matches;
  const boxes=[];
  const widthOf=text=>[...text].reduce((n,c)=>n+(/[^\x00-\x7f]/.test(c)?32:c===' '?10:19),0)+6;
  function fixed(p,text,dx,dy,anchor,opacity){
    if(opacity<=.005)return;
    const [x,y]=project(p),w=widthOf(text),left=x+dx-(anchor==='start'?0:anchor==='end'?w:w*.5);
    if(!M&&(left<18||left+w>942||y+dy<30||y+dy>550))return;
    boxes.push([left,y+dy-25,left+w,y+dy+9]);
    if(M)M.text(x+dx,y+dy,text,{color:'muted',size:21,max:dense?398:566,anchor,weight:600,opacity});
    else api.label(p,text,{anchor,dx,dy,color:muted,size:17,weight:580,layer:6,opacity});
  }

  // Orthogonal scales share one true "worse" corner. No projection changes the
  // direction of a criterion; larger screen x and larger y are always better.
  for(let i=0;i<3;i++){
    const tip=set(origin,i,bound[i]);
    line([origin,tip],muted,1.6,-4);
    for(const s of [-1,1]){
      const pt=set(origin,i,s*extent[i]),perp=i===1?0:1;
      line([set(pt,perp,origin[perp]-.055),set(pt,perp,origin[perp]+.055)],muted,1.6,-4);
      const val=s<0?axes[i].worst:axes[i].best;
      if(i===1)fixed(pt,String(val),-13,6,'end',front+side);
      else fixed(pt,String(val),0,31,'middle',i===0?front:side);
    }
  }
  const axisTitle=j=>axes[j].label+' / '+axes[j].unit+' · 越'+(axes[j].direction==='max'?'高':'低')+'越好';
  fixed(set(origin,1,Y),axisTitle(1),0,-32,'start',front+side);
  fixed(set(origin,0,0),axisTitle(0),0,48,'middle',front);
  fixed(set(origin,2,0),axisTitle(2),0,48,'middle',side);

  // Three adjoining faces are the limits of the "no better than A" region,
  // not a filled score box. Orthographic front: only the x/y boundary has
  // area. Exact side: only the z/y boundary has area. All faces remain put.
  let faceNo=0;
  for(const [i,j,alpha] of [[0,1,.25],[2,1,.23],[0,2,.16]]){
    const u=set(lead,i,origin[i]),v=set(lead,j,origin[j]),corner=set(u,j,origin[j]);
    const tint=M?'url(#wd-axis-'+faceNo+')':screen;
    api.face([lead,u,corner,v],tint,screen,{opacity:alpha,layer:-3,flat:true});faceNo++;
    for(let n=1;n<5;n++){
      const level=mix(origin[i],lead[i],n/5);
      line([set(lead,i,level),set(v,i,level)],screen,.75,-2,.35);
    }
    line([u,lead,v],ink,2.35,-1,.92);
    if(M)line([shift(u,1.1,-1.1),shift(lead,1.1,-1.1),shift(v,1.1,-1.1)],'#c8eee6',1.1,-1.04,.76);
    line([u,corner,v],screen,1,-1,.65,'3 5');
  }
  // The apparent 2D location of the challenger on the reference plane
  // coincides with the real point only in the first view.
  const foot=set(b.position,2,lead[2]);
  line([foot,b.position],paper,M?8:6,.1);
  line([foot,b.position],accent,3,.2);
  line([set(foot,1,foot[1]-.105),set(foot,1,foot[1]+.105)],accent,2,.3);
  point(foot,accent,5.5,.4);point(foot,paper,3.4,.5);

  if(M){
    // The flat comparison now has a measurable footprint: the lead and
    // alternative drop to their own coordinates, not the edge of the page.
    for(const choice of [a,b]){
      const pt=choice.position,col=choice===a?ink:accent;
      line([set(pt,0,-X),pt,set(pt,1,-Y)],col,1.9,-.45,.77*front,'6 6');
      line([set(pt,1,-Y),pt],col,1.6,-.4,.80*side,'6 5');
    }
    line([lead,foot],ink,2.2,-.25,mid*.90,'5 6');
    if(mid>.05){
      // The open circle borrows the reference's third reading. It is a
      // measurement origin, never a sixth option or a fabricated score.
      for(let i=1;i<5;i++){
        const x=foot.map((x,j)=>mix(x,b.position[j],i/5));
        line([shift(x,0,-4),shift(x,0,4)],accent,2,.71,mid*.93);
      }
    }
  }
  // Every point uses the same small eight-faced locator; magnitude never
  // changes its radius. Outlines and the labelled table also work without hue.
  const diameter=M?(dense?.44:.41):.37;
  for(const o of options){
    const p=o.position,inkColor=o===a?ink:o===b?accent:muted;
    const vertices=[0,1,2].map(j=>[-1,1].map(s=>set(p,j,p[j]+s*diameter/2)));
    for(const sx of [0,1])for(const sy of [0,1])for(const sz of [0,1]){
      const poly=[vertices[0][sx],vertices[1][sy],vertices[2][sz]];
      const lit=(sx+2*sy+sz)%3,kind=o===a?'a':o===b?'b':'minor';
      const facets=M?(M.style==='scope'?{a:['#92f3da','#47baa7','#297e8c'],b:['#ffcc74','#ff9632','#bf6234'],minor:['#7799a9','#436f88','#5a8da3']}:
        {a:['#307173','#154e55','#0b3545'],b:['#ef8c45','#c44820','#883025'],minor:['#789190','#486464','#374f56']}):null;
      api.face(poly,facets?facets[kind][lit]:inkColor,paper,{layer:1,opacity:o===a||o===b?1:.79,strokeWidth:.94,flat:!!M});
    }
    point(p,paper,4.1,1.3);
    point(p,inkColor,2.1,1.4);
    const [x,y]=project(p);
    boxes.push([x-17,y-17,x+17,y+17]);
    if(o.dominators.length&&side>.005&&!dense){
      point(p,paper,9,1.5,side);
      for(const sign of [1,-1])line([shift(p,-10,sign*10),shift(p,10,-sign*10)],muted,1.8,1.6,side);
    }
  }
  // The full measurement, not just its endpoints, must remain unobscured.
  // This is especially important in the final side view where an ordinary
  // left-aligned label would land precisely across the horizontal ruler.
  const protect=(p,q,pad)=>{
    const [x,y]=project(p),[u,v]=project(q);
    const count=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/8));
    for(let j=0;j<=count;j++){
      const k=mix(x,u,j/count),l=mix(y,v,j/count);
      boxes.push([k-pad,l-pad,k+pad,l+pad]);
    }
  };
  protect(foot,b.position,7);
  for(let i=0;i<3;i++)protect(lead,set(lead,i,origin[i]),3);
  for(let i=0;i<3;i++)protect(origin,set(origin,i,bound[i]),3);


  // Leave a generous 32-unit mobile type envelope in the 960 × 560 drawing.
  // Only the caption may move. Long offsets are tethered back to the real point.
  function tag(p,text,color,where='near',opacity=1,weight=650){
    if(opacity<=.005)return;
    const [x,y]=project(p),w=widthOf(text),h=40;
    const side=x>620?-1:1,d=w/2+26;
    const near=[[side*d,0],[-side*d,0],[0,-46],[0,46]];
    const above=[[0,-46],[0,46],...near.slice(0,2)];
    const candidates=where==='above'?above:near;
    for(const gap of [27,49,75,96]){
      for(const sign of [-1,1])for(const dir of [side,-side]){
        if(gap>=49)candidates.push([dir*d*.6,sign*gap]);
        candidates.push([dir*d,sign*gap]);
      }
    }
    for(const v of [0,-48,48,-92,92])for(const sign of [side,-side])candidates.push([sign*(d+28),v]);
    for(const [dx,dy] of candidates){
      const l=x+dx-w/2,r=l+w,u=y+dy-h/2,v=u+h;
      if(l<(M?M.left+2:32)||r>(dense?625:M?M.right-2:928)||u<8||v>553||boxes.some(([x0,y0,x1,y1])=>!(l>x1+3||r<x0-3||u>y1+3||v<y0-3)))continue;
      boxes.push([l,u,r,v]);
      const cx=Math.max(l,Math.min(r,x))-x,cy=Math.max(u,Math.min(v,y))-y;
      if(Math.hypot(cx,cy)>28){
        line([p,shift(p,cx,cy)],color,1,.85,opacity*.77);
      }
      if(M)M.text(x+dx,y+dy+8,text,{size:weight>=700?23:20,max:w,color:color===accent?'warm':color===ink?'cool':'muted',weight,opacity});
      else api.label(p,text,{anchor:'middle',dx,dy:dy+7,size:compact?(weight>=700?32:29):18,color,weight,opacity,layer:6});
      return true;
    }
    return false;
  }
  if(M&&!M.hero&&!dense){
    const head=1-smooth(t/.32);
    if(head>.02)M.text(846,67,'未比'+axes[2].label,{color:'warm',opacity:head,anchor:'end',size:22,max:241});
    const tail=smooth((t-1.65)/.35);
    if(tail>.02)M.text(844,65,'回查全部三项',{color:'warm',opacity:tail,anchor:'end',size:21,max:230});
    if(head>.02||tail>.02)boxes.push([601,38,891,86]);
  }
  if(dense&&!M.hero){
    const x=chartRight(),head=options.length>6?51:67,gap=Math.min(70,428/(options.length-1));
    function chartRight(){return M.right-147}
    M.text(x+18,35,side>.5?'三项初筛':'方案对照',{size:22,max:237,color:'muted'});
    M.line([[x-114,53],[x+147,53]],'rule',1.3);
    // The numbered badges are a key, not the data points. Relax *all* the
    // badge centres together. A single offset on the later point used to
    // hide a third neighbour while the plane travelled through edge-on.
    const radius=M.small?17:15,pad=radius+5,sep=pad*2;
    const centre=options.map(o=>{
      const [px,py]=project(o.position);
      return {px,py,x:px,y:py,mass:(o===a||o===b) ? .38 : 1};
    });
    const confine=p=>{
      p.x=M.cap(p.x,M.left+pad,x-142-pad);
      p.y=M.cap(p.y,31,mid>.3?458:503);
    };
    centre.forEach(confine);
    for(let n=0;n<26;n++){
      let moved=false;
      for(let i=1;i<centre.length;i++)for(let j=0;j<i;j++){
        const u=centre[i],v=centre[j];
        let dx=u.x-v.x,dy=u.y-v.y,d=Math.hypot(dx,dy);
        if(d>=sep-.03)continue;
        if(d<.05){dx=i%2?.8:-.8;dy=j%2?-.6:.6;d=1}
        const step=(sep-d)/(d*(u.mass+v.mass));
        u.x+=step*dx*u.mass;u.y+=step*dy*u.mass;
        v.x-=step*dx*v.mass;v.y-=step*dy*v.mass;
        confine(u);confine(v);moved=true;
      }
      if(!moved)break;
    }
    for(const [i,{px,py,x:x0,y:y0}] of centre.entries()){
      const shade=options[i]===b?'warm':options[i]===a?'cool':'muted';
      if(Math.hypot(px-x0,py-y0)>radius){
        M.line([[px,py],[x0,y0]],'page',4.8);
        M.line([[px,py],[x0,y0]],shade,2);
        M.dot(px,py,3.8,shade,{stroke:'page',weight:1.4});
      }
    }
    for(const [i,o]of options.entries()){
      const {x:x0,y:y0}=centre[i],isLead=o===a,hot=o===b,remove=side>.6&&o.dominators.length;
      const shade=hot?'warm':isLead?'cool':'muted';
      const y=head+43+i*gap;
      boxes.push([x0-pad,y0-pad,x0+pad,y0+pad]);
      M.dot(x0,y0,radius,'page',{stroke:shade,weight:2.8});
      M.text(x0,y0+(M.small?9:7),String(i+1),{size:M.small?24:20,exact:true,halo:0,color:shade,weight:760});
      M.text(x-113,y,String(i+1),{size:20,weight:650,anchor:'start',color:shade});
      M.text(x-72,y,o.label,{size:22,anchor:'start',max:side>.6?149:(t>.48&&t<1.54&&(isLead||hot)?134:194),color:shade,weight:isLead||hot?760:550});
      if(remove)M.text(x+142,y,'去掉',{color:'warm',anchor:'end',max:51,size:19,weight:760});
      else if(side>.6)M.text(x+142,y,'留',{color:'green',anchor:'end',size:19,weight:650});
      else if(t>.48&&t<1.54&&(isLead||hot))M.text(x+142,y,withUnit(o.values[2],axes[2].unit),{color:shade,max:71,anchor:'end',size:20,weight:720});
    }
    M.line([[x-141,28],[x-141,533]],'rule',1.5);
  }
  if(!dense)for(const o of [a,b,c,...options.filter(o=>o!==a&&o!==b&&o!==c)]){
    const primary=o===a||o===b, color=o===b?accent:o===a?ink:muted;
    const text=o.label+(primary&&t>.5?' '+withUnit(o.values[2],axes[2].unit):M&&side>.65&&o.dominators.length?' · 去掉':'');
    if(!tag(o.position,text,color,primary?'above':'near',primary?1:1-mid*.24,primary?740:580))
      tag(o.position,o.label,color);
  }
  // Axis names are attached to the three real ends when the full corner opens.
  if(M&&!M.hero&&mid>.075){
    const delta=withUnit(solution.delta,['%','％'].includes(axes[2].unit)?'个百分点':axes[2].unit);
    const txt=b.label+' · '+axes[2].label+(axes[2].direction==='max'?'高 ':'低 ')+delta;
    M.text(dense?315:480,519,txt,{size:25,opacity:smooth((mid-.1)/.7),color:'warm',max:dense?516:774});
    boxes.push([40,487,dense?620:905,553]);
  }
  if(mid>.005)for(const j of [2,1,0])tag(set(origin,j,bound[j]),axes[j].label+(axes[j].direction==='max'?' ↑':' ↓'),muted,'near',mid,570);
}
