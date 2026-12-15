// Authored as a self-contained function: the lab compiler embeds the exact same model in its offline player.
export function makeStudy(brief) {
  if (!brief || brief.kind !== 'packing') throw Error('需要 packing 简报。');
  for (const key of ['title','context','source','item','space','unit']) {
    if (typeof brief[key] !== 'string' || !brief[key].trim()) throw Error('缺少 '+key+'。');
  }
  const readSize = key => {
    const a = brief[key];
    if (!Array.isArray(a) || a.length !== 3 || !a.every(n => Number.isFinite(n) && n>=0.001 && n<=1e7 && Math.abs(n*1e3-Math.round(n*1e3))<1e-5)) throw Error(key+' 须给出三项正数，按宽、高、深排列；数值范围 0.001–10⁷，至多三位小数。');
    return a.map(n=>Math.round(n*1000)/1000);
  };
  const C = readSize('inside'), A = readSize('itemSize'), B = [A[2],A[1],A[0]];
  const rnd = n => Math.round(n * 1000) / 1000;
  const gap = v => C.map((n,k)=>rnd(n-v[k]));
  const ga = gap(A), gb = gap(B), fits = gb.every(n=>n>=0);
  // This composition specifically explains a disagreement between the front projection and actual depth.
  if (ga[0]<0 || ga[1]<0 || ga[2]>=0 || A[2]<=A[0]) throw Error('此版需原向宽和高不超限、深度超限；且横转能缩短深度。');
  const names = ['宽','高','深'];
  const u = brief.unit;
  const f = n => String(rnd(n)), val = n => f(n)+' '+u;
  const sign = n => n<0?'−'+f(-n):n===0?'0':'+'+f(n);
  const totalGap = (n,k) => names[k]+(n<0?'缺 ':'剩 ')+val(Math.abs(n));
  const gr = ga.map((n,i)=>[names[i], val(C[i]), val(A[i]), sign(n), val(B[i]), sign(gb[i])]);
  const failAxis = gb.indexOf(Math.min(...gb));
  const faults = [0,2].filter(k=>gb[k]<0);
  const both=faults.length===2, tied=both && gb[0]===gb[2];
  const failLabel=tied?'转向后宽、深各缺':both?'较大缺口在'+names[failAxis]+'度上':'转向后'+names[failAxis]+'度还差';
  const resultAxis = fits ? 2 : failAxis;
  const changedDepth = gb[2];
  const status = fits?'横转后能放下':'横转仍放不下';
  const stops = [
    {label:'正面看宽高', title:'正面看，宽和高都够',copy:brief.item+'宽 '+val(A[0])+'、高 '+val(A[1])+'。'+brief.space+'还剩 '+val(ga[0])+' 的宽度。深度够吗？',method:'从同一底角对齐。正面只能核对宽、高，不能据此确认能放下。',camera:{yaw:0,pitch:0,zoom:1},metric:{value:val(ga[1]),label:brief.space+'剩余高度'}},
    {label:'侧面看深度', title:'这样摆，前面会凸出来',copy:brief.space+'只有 '+val(C[2])+' 深，'+brief.item+'需要 '+val(A[2])+'。换个方向能放下吗？',method:'侧面红色斜纹标出超过净深的部分。',camera:{yaw:90,pitch:0,zoom:1},metric:{value:val(-ga[2]),label:'超出'+brief.space+'的深度'}},
    {label:'转 90° 再比',title:status,copy:fits
      ? '横转后，'+gb.map((n,k)=>totalGap(n,k)).join('，')+'。只核对摆好后的尺寸，不代表能直接搬进去。'
      : '横转后，'+(changedDepth>=0?'深度够了，但宽度还超出 '+val(-gb[0]):gb[0]<0?'宽度还差 '+val(-gb[0])+'，深度还差 '+val(-changedDepth):'深度还差 '+val(-changedDepth))+'。两种摆法都放不下。',camera:{yaw:37,pitch:27,zoom:0.99},metric:{value:val(Math.abs(gb[resultAxis])),label:fits?'转向后还剩的深度':failLabel}}
  ];
  // Same datum corner (left, bottom, rear) for the model and both orthographic calipers.
  const scale = Math.min(6.9/Math.max(C[0],C[2],A[0],A[2]),4.1/Math.max(C[1],A[1]));
  if(fits&&gb.some(v=>v===0))stops[2].copy+='余量为零表示贴边，不留操作间隙。';
  if(-ga[2]*scale*79<2)stops[1].copy=brief.space+'净深 '+val(C[2])+'，物件深 '+val(A[2])+'。差距在图上过小，请直接读标注。';
  if(!fits&&faults.some(i=>-gb[i]*scale*79*.55<2))stops[2].copy+='细小缺口见标注。';
  // Frame the union, not just the cubby. A deep item can otherwise run
  // off screen at yaw=90. Both orientations retain one datum and scale.
  const midX=Math.max(C[0],A[0],B[0])/2,midZ=Math.max(C[2],A[2],B[2])/2;
  const p=(x,y,z)=>[(x-midX)*scale,(y-C[1]/2)*scale,(z-midZ)*scale];
  if(Math.min(...A,...C)*scale*79<2)throw Error('物件与净框比例差距太大，窄边在画面上不足 2 像素，改用尺寸对照表。');
  if([...brief.item].length>18||[...brief.space].length>18||[...brief.unit].length>8)throw Error('物件、空间或单位名称过长；请提供图上短名，原名保留在说明。');
  const W=C[0], H=C[1], D=C[2], U=1/scale;
  const dark='#344c4b', frame='#3a5a61', lightFrame='#8d9b9f', red='#9d352c', hatch='#962d24', green='#176452';
  // Use one rigid rectangular envelope, not a morphed pair of unrelated boxes.
  // The front-face stamp follows the same surface. Hide the cubby during
  // the explanatory turn: this is not a collision-free insertion simulation.
  const finish=style=>{
    const night=style==='scope',blue=style==='block';
    const swatches={
      front:night?['#9ad9cd','#599d9b','#327477']:blue?['#aabfff','#547bdf','#2442ad']:['#97bcb4','#608c86','#376561'],
      side:night?['#366d77','#27525f','#153441']:blue?['#4260c4','#263b91','#182869']:['#456362','#294544','#192d30'],
      top:night?['#c1f0e5','#90caba','#488486']:blue?['#e6ecff','#b3c5ff','#88a5f8']:['#dcece3','#b0cdc2','#789d93'],
      rail:night?['#c6e6f1','#6596a3','#395866']:['#f3f0df','#a7afb0','#667779'],
      stamp:['#ffd89a','#f7b976','#bd6a32'],shell:['#60757a','#253c41','#102027'],
      coil:['#1b2b31','#516369','#16262e'],dome:['#faf8ee','#e1e1d9','#8d9ca0']
    };
    return Object.entries(swatches).map(([key,cs])=>{
      const radial=['coil','dome'].includes(key),tag=radial?'radialGradient':'linearGradient';
      return '<'+tag+' id="wd-pack-'+key+'" '+(radial?'cx="42%" cy="38%" r="62%"':'x1="0%" y1="0%" x2="84%" y2="100%"')+'>'+
       cs.map((color,i)=>'<stop offset="'+[0,.53,1][i]+'" stop-color="'+color+'"/>').join('')+'</'+tag+'>';
    }).join('');
  };
  const swatch=id=>'url(#wd-pack-'+id+')';
  const form=brief.form??'envelope';
  if(!['envelope','speaker','pallet'].includes(form))throw Error('form 只可选 envelope、speaker 或 pallet；不确定形状时用外廓。');
  if(form!=='envelope')for(const s of stops)s.method=(s.method||'')+' 外观仅表示朝向，不是实物复刻；尺寸按外廓计算。';
  const draw=(api,step,t=step)=>{
    if(!Number.isFinite(t))t=step;
    const clip=x=>Math.min(1,Math.max(0,x)),ease=x=>clip(x)**2*(3-2*clip(x));
    const q=ease((t-1.09)/.78),transition=q>0&&q<1,turned=q===1,m=turned?B:A;
    const [w,h,d]=m;
    const a=q*Math.PI/2,cs=Math.cos(a),sn=Math.sin(a);
    const point=([x,y,z])=>p((x-A[0]*.5)*cs+(z-A[2]*.5)*sn+(A[0]+(A[2]-A[0])*q)*.5,y,
      -(x-A[0]*.5)*sn+(z-A[2]*.5)*cs+(A[2]+(A[0]-A[2])*q)*.5);
    const line=(a,b,col,width=1.4,opts={})=>api.line([p(...a),p(...b)],col,width,opts);
    const face=(pts,col,stroke=dark,opts={})=>api.face(pts.map(a=>p(...a)),col,stroke,opts);
    const txt=(pt,s,opts={})=>api.label(p(...pt),s,{size:19,weight:650,color:frame,...opts});
    const body=(pts,id,opts={})=>api.face(pts.map(point),swatch(id),'#243e40',{strokeWidth:.85,...opts});
    const [X,Y,Z]=A;
    // The first six faces are the measured boundary. Coatings and emblems
    // lie on it; no protruding foot, knob, or fictional mounting allowance.
    if(!turned){
      body([[0,0,0],[X,0,0],[X,0,Z],[0,0,Z]],'side');
      body([[0,0,0],[X,0,0],[X,Y,0],[0,Y,0]],'side');
      body([[0,0,0],[0,0,Z],[0,Y,Z],[0,Y,0]],'side');
      body([[0,0,Z],[X,0,Z],[X,Y,Z],[0,Y,Z]],form==='speaker'?'shell':'front');
      body([[X,0,0],[X,0,Z],[X,Y,Z],[X,Y,0]],'side');
      body([[0,Y,0],[X,Y,0],[X,Y,Z],[0,Y,Z]],'top');
    }else{
      face([[0,0,0],[w,0,0],[w,0,d],[0,0,d]],swatch('side'),'#243e40');
      face([[0,0,0],[w,0,0],[w,h,0],[0,h,0]],swatch('side'),'#243e40');
      face([[0,0,0],[0,0,d],[0,h,d],[0,h,0]],swatch('side'),'#243e40');
      face([[0,0,d],[w,0,d],[w,h,d],[0,h,d]],swatch('side'),'#243e40');
      face([[w,0,0],[w,0,d],[w,h,d],[w,h,0]],swatch(form==='speaker'?'shell':'front'),'#243e40');
      face([[0,h,0],[w,h,0],[w,h,d],[0,h,d]],swatch('top'),'#243e40');
    }
    const view=api.camera||{yaw:t<=1?90*t:90-53*(t-1),pitch:t<=1?0:27*(t-1)};
    const dy=view.yaw*Math.PI/180-a,front=Math.cos(dy),side=Math.sin(dy);
    const panel=(x,y,z,width,height,plane='front')=>{
      const dx=plane==='side'?0:width,dy=plane==='top'?0:height,dz=plane==='side'?width:plane==='top'?height:0;
      return [[x,y,z],[x+dx,y,z+(plane==='side'?dz:0)],[x+dx,y+dy,z+dz],[x,y+dy,z+(plane==='top'?dz:0)]];
    };
    const coat=(pts,col,l=.12,opacity=1,stroke='none',strokeWidth=.7)=>api.face(pts.map(point),col,stroke,{flat:true,layer:l,opacity,strokeWidth});
    const glint=(u,v,col,opacity=.7,width=1.3)=>api.line([point(u),point(v)],col,width,{layer:.19,opacity});
    const amber=swatch('stamp'),edge=Math.min(X,Y,Z)*.025;
    if(front>.006){
      const frontPanel=(x,y,dx,dy)=>panel(X*x,Y*y,Z,X*dx,Y*dy);
      coat(panel(edge,edge,Z,X-2*edge,Y-2*edge),'none',.1,.67,'#cbddda',1.1);
      glint([0,Y,Z],[X,Y,Z],'#f6ffef',.78,1.6);
      glint([edge,edge,Z],[edge,Y-edge,Z],'#e9f8ee',.46);
      if(form==='speaker'){
        const circle=(x,y,r,c,l,stroke='none',w=.8)=>coat(Array.from({length:52},(_,i)=>[x+Math.cos(i*Math.PI/26)*r,y+Math.sin(i*Math.PI/26)*r,Z]),c,l,1,stroke,w);
        const radius=Math.min(X*.398,Y*.261);
        for(const [y,r] of [[Y*.345,radius],[Y*.768,radius*.47]]){
          circle(X/2,y,r,'#142126',.16,'#859da0',1.5);
          circle(X/2,y,r*.92,swatch('coil'),.17,'#0a1216',2);
          circle(X/2,y,r*.79,y>Y*.6?'#131e24':swatch('dome'),.18,'#070f13',1.4);
          circle(X/2,y,r*.36,swatch(y>Y*.6?'coil':'dome'),.19,'#869699');
        }
      }else if(form==='pallet'){
        for(let i=0;i<2;i++)coat(frontPanel(.11+i*.43,.22,.34,.54),'#112429',.18,.9,'#d4deda');
      }else{
        // A single brass registration strip identifies the original front.
        coat(frontPanel(.10,.13,.33,.087),amber,.15);
        for(let i=0;i<9;i++)coat(frontPanel(.126+i*.031,.142,.012,.04+(i%3)*.01),'#513723',.16,.9);
        for(let i=0;i<3;i++)coat(frontPanel(.11,.77+i*.018,.78,.008),'#d9f6ec',.15,.32);
      }
    }
    if(Math.abs(side)>.008){
      const x=side<0?0:X;
      for(let q of [.06,.94]){
        glint([x,Y*.05,Z*q],[x,Y*.95,Z*q],'#0c2129',.65,2.5);
        glint([x,Y*.05,Z*(q-.005)],[x,Y*.95,Z*(q-.005)],'#c8d7cb',.56,1);
      }
      glint([x,Y,0],[x,Y,Z],'#efffee',.7,1.4);
      coat(panel(x,Y*.078,Z*.08,Z*.84,Y*.026,'side'),'#0d232b',.13,.5);
      if(form==='pallet')for(let i=0;i<2;i++)coat(panel(x,Y*.22,Z*(.12+i*.44),Z*.32,Y*.54,'side'),'#12272b',.15,.98,'#b0c4c1');
    }
    if(view.pitch>.08){
      for(let i=0;i<(form==='pallet'?5:2);i++){
        const xx=form==='pallet'?X*(.15+i*.175):X*(.08+i*.84);
        glint([xx,Y,0],[xx,Y,Z],'#203e42',.46,form==='pallet'?3:1);
        glint([xx+X*.005,Y,0],[xx+X*.005,Y,Z],'#eaf9f1',.87);
      }
      const ex=Math.min(X,Z)*.12;
      coat([[X*.5-ex,Y,Z*.76],[X*.5+ex,Y,Z*.76],[X*.5,Y,Z*.76+ex]],'#294947',.16,.72);
    }
    if(transition)return;
    // Clip the frame against the opaque item along camera rays. A dashed back edge must
    // not cross the solid top face and impersonate another usable-space boundary.
    const camera=api.camera??{yaw:t<=1?90*t:90-53*(t-1),pitch:t<=1?0:27*(t-1)};
    const rad=Math.PI/180, ca=camera.yaw*rad, cb=camera.pitch*rad;
    const eye=[Math.sin(ca)*Math.cos(cb),Math.sin(cb),Math.cos(ca)*Math.cos(cb)];
    const cageLine=(a,b,col,width,opts)=>{
      const e=Math.min(...m)*1e-7, delta=b.map((v,i)=>v-a[i]);
      let lo=0,hi=1;
      // lo..hi is the parameter interval for which a positive-length ray towards the
      // viewer enters the open item. Each slab supplies affine lower/upper ray bounds.
      const cut=(c,d)=>{
        if(Math.abs(d)<1e-12){if(c>0)hi=-1;}
        else if(d>0)hi=Math.min(hi,-c/d);
        else lo=Math.max(lo,-c/d);
      };
      const lowers=[[0,0]],uppers=[];
      for(let i=0;i<3;i++){
        const k=eye[i],base=a[i],slope=delta[i];
        if(Math.abs(k)<1e-10){cut(e-base,-slope);cut(base-m[i]+e,slope);continue;}
        const x=[(e-base)/k,-slope/k], y=[(m[i]-e-base)/k,-slope/k];
        lowers.push(k>0?x:y);uppers.push(k>0?y:x);
      }
      for(const l of lowers)for(const u of uppers)cut(l[0]-u[0],l[1]-u[1]);
      if(lo>=hi){line(a,b,col,width,opts);return;}
      const at=k=>a.map((v,i)=>v+k*delta[i]);
      if(lo>1e-6)line(a,at(lo),col,width,opts);
      if(hi<1-1e-6)line(at(hi),b,col,width,opts);
    };
    // Box outlines only: a frame, not a solid wall.
    const vb=[[0,0,0],[W,0,0],[W,H,0],[0,H,0]], vf=vb.map(([x,y])=>[x,y,D]);
    for(let i=0;i<4;i++){
      // Double-lit cabinet rim. Its inside edge, not the material highlight,
      // is the measured clearance. The original clipping still occludes it.
      cageLine(vf[i],vf[(i+1)%4],'#2f4448',6.3,{layer:0.41,opacity:.93});
      cageLine(vf[i],vf[(i+1)%4],'#ccdad7',3.4,{layer:0.42,opacity:.89});
      cageLine(vb[i],vb[(i+1)%4],lightFrame,1.1,{dash:'5 4',layer:0.4});
      cageLine(vb[i],vf[i],lightFrame,1.35,{layer:0.4});
      cageLine(vf[i],vf[(i+1)%4],frame,1.05,{layer:0.45});
    }
    // Explicit boundary plane and cropped hatch on the violating *visible side*.
    // Hatching covers exactly the protruding part; do not magnify the gap itself.
    if(t>.36){
      // A turn may exceed both width and depth. Hatch both real slabs
      // instead of hiding the second one behind the largest shortfall.
      for(const over of (turned?faults:[2])){
        const alpha=turned?1:Math.min(1,(t-.36)/.45);
        const start=C[over], end=m[over], ex=end-start;
        const wall=(v,y)=>over===2?[w,y,v]:[v,y,d];
        const top=(v,other)=>over===2?[other,h,v]:[v,h,other];
        const other=over===2?w:d;
        face([wall(start,0),wall(end,0),wall(end,h),wall(start,h)],'#e58772','none',{opacity:alpha*.95,layer:.53});
        face([top(start,0),top(end,0),top(end,other),top(start,other)],'#e59b82','none',{opacity:alpha*.9,layer:.54});
        // The outer end belongs entirely to the overhanging slab. Keep it a light coral
        // so the dark stripe remains the exact width/depth, not an exaggerated proxy.
        const cap=over===0?[[w,0,0],[w,0,d],[w,h,d],[w,h,0]]:[[0,0,d],[w,0,d],[w,h,d],[0,h,d]];
        face(cap,'#dc8f73',dark,{opacity:alpha*.95,layer:turned&&both ? .525 : .55});
        const pitch=Math.max(U*.15,h/18);
        // In surface coords: x in [0,ex], y in [0,h], hatch lines y-x=k.
        for(let k=-ex+pitch/2;k<h;k+=pitch) {
          const v0=Math.max(0,-k),v1=Math.min(ex,h-k);
          if(v1>v0)line(wall(start+v0,k+v0),wall(start+v1,k+v1),hatch,1.45,{opacity:alpha,layer:.56});
        }
        line(wall(start,0),wall(start,h),red,2.6,{opacity:alpha,layer:.59});
        line(top(start,0),top(start,other),red,2.2,{opacity:alpha,layer:.59});
      }
    }
    const dim=(a,b,text,col,dx,dy,tick=[0,0.055*U,0],anchor='middle')=>{
      const opts={layer:1};
      line(a,b,col,1.5,opts);
      for(const q of [a,b])line(q.map((v,i)=>v-tick[i]),q.map((v,i)=>v+tick[i]),col,1.8,opts);
      txt(a.map((v,i)=>(v+b[i])/2),text,{dx,dy,color:col,anchor,layer:2});
    };
    if(t>.12&&t<.88)return;
    if(t<.43){
      // Net frame's two visible dimensions; separate the product label from caliper text.
      dim([0,-.32*U,D],[W,-.32*U,D],'净宽 '+val(W),frame,0,21);
      dim([W+.32*U,0,D],[W+.32*U,H,D],'净高 '+val(H),frame,10,4,[.055*U,0,0],'start');
      if(form!=='speaker'&&form!=='pallet')txt([w*.5,h*.57,d],brief.item,{color:dark,weight:700,size:21,anchor:'middle'});
    }else if(t<1.55){
      dim([W,H+.36*U,0],[W,H+.36*U,D],'净深 '+val(D),frame,0,-9);
      dim([w,-.32*U,0],[w,-.32*U,d],'物件深 '+val(d),dark,0,23);
      if(t>.73){
        // The narrow side of a flat pallet leaves little room at screen left on a phone.
        // Lead UP from the actual center of the excess, not into the outer viewport margin.
        // Separate both labels even if the item is just below the cubby.
        // Starting from its own top could put “over” on the net-depth scale.
        const zOver=(d+D)/2, end=[w,H+.926*U,zOver];
        line([w,h,zOver],end,red,1.2,{layer:1});
        txt(end,'超出 '+val(-ga[2]),{color:red,dy:-6,anchor:'middle',size:20});
      }
    }else{
      for(const i of (fits?[resultAxis]:faults)){
        const c=C[i], v=m[i], a=i===2?[w,h,D]:[W,h,d], b=[w,h,d];
        const mid = a.map((n,k)=>(n+b[k])/2);
        const stem=mid.slice();stem[1]+=.69*U;
        const rightCap=b2=>api.dot(p(...b2),fits?green:red,3.1,{layer:1});
        // The endpoints mark the literal difference; the raised text is a leader, never a scaled proxy.
        line(a,b,fits?green:red,3,{layer:1});rightCap(a);rightCap(b);
        line(mid,stem,fits?green:red,1.3,{layer:1});
        const side=both?(i===0?-1:1):0;
        txt(stem,(c>=v?names[i]+'余 ':'超出净'+names[i]+' ')+val(Math.abs(c-v)),{dx:side*8,dy:-6,color:fits?green:red,anchor:side<0?'end':side>0?'start':'middle',size:20});
      }
    }
  };
  return {name:'转向装箱',baseHeight:H*scale/2,orientation:brief.item+'\n宽 '+val(A[0])+'　高 '+val(A[1])+'\n深 '+val(A[2]),topic:brief.item+' · '+brief.space+'尺寸核对',motionMs:[1250,1790],stops,draw,finish,columns:['方向','格内净尺寸','原向外廓','原向余量','横转外廓','横转余量'],rows:gr};
}
