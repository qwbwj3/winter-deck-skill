(()=>{
 const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)],node=(tag,css,text)=>{
   const e=document.createElement(tag);if(css)e.className=css;if(text!=null)e.textContent=String(text);return e
 },put=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str};
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const m=globalThis.WinterLightboxModel.buildModel(JSON.parse($('brief').textContent));
 const measure=m.metric,fmt=m.fmtNumber,table=$('glassTable'),byId=new Map(m.slides.map(s=>[s.id,s]));
 const xRead=s=>measure(s.xValue,m.xUnit),yRead=s=>measure(s.yValue,m.yUnit);
 const metricTitle=(label,unit)=>unit==='M$'?label+'（百万美元）':label+'（'+unit+'）';
 const labelX=metricTitle(m.xLabel,m.xUnit),labelY=metricTitle(m.yLabel,m.yUnit);
 const modes=['grid','scatter','rank'],modeButtons=all('nav button[data-mode]'),choice=[$('selectA'),$('selectB')];
 const short=s=>s.short,fullName=s=>s.frame+' · '+s.name,full=s=>fullName(s)+'　'+m.xLabel+' '+xRead(s)+'，'+m.yLabel+' '+yRead(s);
 const shortCount=new Map();
 const measureType=document.createElement('canvas').getContext?.('2d');
 if(measureType)measureType.font='680 100px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
 const widthMemo=new Map(),glyphs=t=>{
   if(!widthMemo.has(t)){
     const w=measureType?measureType.measureText(t).width/100:Array.from(t).reduce((n,c)=>n+(/[^\x20-\x7e]/.test(c)?1:/[A-Zmw]/.test(c)?.78:.6),0);
     if(widthMemo.size>640)widthMemo.clear();
     widthMemo.set(t,w)
   }
   return widthMemo.get(t)
 };
 for(const s of m.slides)shortCount.set(s.short,(shortCount.get(s.short)||0)+1);
 const nameOf=s=>shortCount.get(s.short)>1?s.short+' '+s.frame:s.short;
 const q=new URLSearchParams(location.search),embedded=q.get('embed')==='1'||window.self!==window.top;
 const hash=()=>!embedded&&/^#[123]$/.test(location.hash)?+location.hash[1]-1:0;
 const reduced=window.matchMedia?.('(prefers-reduced-motion:reduce)');
 $('back').hidden=embedded||!(q.get('gallery')==='1'||q.get('from')==='gallery'||document.referrer.includes('index.html'));
 document.title=m.title;put('title',m.title);put('source',m.source);put('series',m.subtitle);
 $('example').hidden=!m.example||/(模拟|训练数据|教学数据|演练|演示数据)/.test(m.subtitle);
 document.body.dataset.length=[...m.title].length>22?'long':'normal';
 put('xCap',labelX+(m.xScale==='log'?' · 对数刻度':'')+' →');put('yCap','↑ '+labelY);
 put('lblCutX',labelX);put('lblCutY',labelY);
 let step=hash(),category='all',cx=m.defaultCutX,cy=m.defaultCutY,pair=[...m.heroPair],slot=0,visible=m.slides,cls=m.baseClass;
 let page=0,pages=1,perPage=m.count,ranked=m.rank(),order=[],hover=null,shown=[],coincident=[],moving=null,measuredW=0,measuredH=0;
 document.body.dataset.many=String(m.categories.length>4);
 const groups=['darkhorse','giant','flat','graveyard'];
 const bounds=k=>(k==='giant'||k==='graveyard'?'≥ ':'< ')+measure(cx,m.xUnit)+'，'+m.yLabel+(k==='darkhorse'||k==='giant'?' ≥ ':' < ')+measure(cy,m.yUnit);
 const shape=(row,tag)=>{const tr=node('tr');row.forEach(t=>tr.appendChild(node(tag,'',t)));return tr};
 const colNames=['编号','记录','类别',labelX,labelY];
 document.querySelector('thead').appendChild(shape(colNames,'th'));
 function source(subset=null,key=null){
   const body=document.querySelector('tbody'),items=subset??m.slides;
   body.replaceChildren();const ranks=new Map(ranked.map(x=>[x.id,x.rank]));
   for(const s of items){
     const tr=shape([s.frame,s.name,s.catLabel,fmt(s.xValue),fmt(s.yValue)],'td');
     tr.dataset.id=s.id;
     for(const [i,td]of Array.from(tr.children).entries())td.dataset.key=colNames[i];
     if(s.note)tr.children[1].appendChild(node('small','note',s.note));
     const j=pair.indexOf(s.id);
     if(j>=0&&pair.length===2){
       tr.dataset.slot=j?'B':'A';tr.children[0].appendChild(node('b','choiceMark',tr.dataset.slot))
     }
     if(step===2&&ranks.has(s.id))tr.children[1].appendChild(node('small','place','当前排名 '+ranks.get(s.id)));
     body.appendChild(tr);
   }
   put('ledgerTitle',key?m.xLabel+' '+bounds(key):m.subtitle);
   put('ledgerHint',(subset?'本组 '+items.length+' 条':'全部 '+m.count+' 条')+' · 保留原始编号和顺序');
   $('allData').hidden=!subset;
   if(!$('ledger').open)$('ledger').showModal();
   $('tableBox').scrollTop=0;$('ledger').scrollTop=0;
 }
 $('allData').onclick=()=>source();$('data').onclick=()=>source();
 const filters=[{id:'all',label:'全部'},...m.categories].map(c=>{
   const button=node('button','cat-btn');button.type='button';button.dataset.cat=c.id;
   const count=m.subset(c.id).length;
   if(c.id!=='all'){
     const i=node('i','swatch');i.style.setProperty('--color',c.color);button.appendChild(i);button.disabled=!count;
   }
   button.appendChild(node('span','',c.label));button.title=c.label+' · '+count+' 条记录';
   button.onclick=()=>{
     if(!count||c.id===category)return;
     category=c.id;visible=m.subset(category);ranked=m.rank(category);
     const matching=pair.filter(id=>visible.some(r=>r.id===id));
     pair=category==='all'&&matching.length<2?[...m.heroPair]:[...new Set([...matching,...visible.map(s=>s.id)])].slice(0,2);
     hover=null;slot=0;page=0;compact(false);options();render(true,'filter');
   };
   $('catFilters').appendChild(button);return button;
 });
 $('catFilters').hidden=m.categories.length===1;
 function options(){
   for(const selector of choice){
     selector.replaceChildren();
     for(const s of visible){
       const opt=node('option','',s.frame+' '+s.short);opt.value=s.id;opt.title=s.name;selector.appendChild(opt);
     }
   }
 }
 function pick(id,index){
   if(!visible.some(s=>s.id===id)||visible.length<2)return;
   const prior=pair.indexOf(id),to=index??slot;
   if(index==null&&prior!==-1){slot=1-prior;info();return}
   if(prior!==-1)pair[prior]=pair[to];pair[to]=id;slot=1-to;
   if(step!==1){
     const i=order.indexOf(id);if(i>=0)page=Math.floor(i/perPage);
   }
   hover=null;render(false)
 }
 choice.forEach((el,i)=>el.onchange=()=>pick(el.value,i));
 $('btnHeroPair').onclick=()=>{
   pair=category==='all'?[...m.heroPair]:visible.slice(0,2).map(s=>s.id);
   slot=0;hover=null;page=0;render(false)
 };
 const modal=(dialog,button)=>{
   $(button).onclick=()=>$(dialog).close();
   $(dialog).addEventListener?.('click',e=>{if(e.target!==$(dialog))return;const r=e.target.getBoundingClientRect();
     if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()})
 };
 modal('ledger','closeLedger');modal('selection','closeMatch');
 function matches(items,shared){
   if(!items.length)return;
   const body=$('matchList');body.replaceChildren();
   put('matchTitle',items.length+' 条'+(shared?'记录落在同一点':'相邻记录'));
   put('matchHow',shared?m.xLabel+' '+xRead(items[0])+'，'+m.yLabel+' '+yRead(items[0])+'。按编号选择。':'位置很近。请按编号和原数选择。');
   for(const s of items){
     const row=node('div','match'),label=node('div','',fullName(s));
     label.appendChild(node('small','',s.catLabel+'　'+xRead(s)+' · '+yRead(s)));row.appendChild(label);
     ['A','B'].forEach((k,i)=>{
       const button=node('button','',pair[i]===s.id?'已选 '+k:'放入 '+k);button.type='button';button.dataset.record=s.id;button.dataset.side=k;
       button.setAttribute('aria-label',s.frame+' '+s.short+' 放入 '+k);
       button.onclick=()=>{$('selection').close();pick(s.id,i)};row.appendChild(button)
     });
     body.appendChild(row)
   }
   $('selection').showModal();$('selection').scrollTop=0
 }
 function near(s){
   const point=shown.find(q=>q.s===s);if(step!==1||!point)return[s];
   const radius=table.clientWidth<540?14:11;
   return shown.filter(q=>Math.hypot(point.x-q.x,point.y-q.y)<radius).map(q=>q.s);
 }
 $('ties').onclick=()=>{const entries=coincident.flatMap(x=>x.items);matches(entries,coincident.length===1)};
 function playCard(s){
   if(moving)finish();
   const items=near(s);
   if(items.length>1)matches(items,items.every(q=>q.xValue===s.xValue&&q.yValue===s.yValue));
   else pick(s.id)
 }
 const frames=m.slides.map(s=>{
   const e=node('button','slide');e.type='button';e.dataset.id=s.id;e.title=full(s);
   e.style.setProperty('--color',s.color);
   const stamp=node('span','stamp'),no=node('span','no',s.frame),name=node('span','name',s.short);
   const film=node('span','film'),x=node('span','x-value'),y=node('span','y-value');
   const pin=node('span','pin'),flag=node('span','qty');
   stamp.append(no,name);film.append(x,y);e.append(stamp,film,pin,flag);
   e.onclick=()=>playCard(s);
   e.onpointerenter=e.onfocus=()=>{if(!moving){hover=s.id;info()}};
   e.onpointerleave=e.onblur=()=>{if(hover===s.id){hover=null;info()}};
   table.appendChild(e);return{s,e,stamp,no,name,film,x,y,pin,flag}
 });
 function info(){
   const r=byId.get(hover),single=visible.length===1;
   const line=step===0?'按编号排列':step===1?'点数字查名单':m.yLabel+(m.yOrder==='asc'?'从小到大':'从大到小');
   const hit=r&&step===1?near(r):[];
   put('glassStatus',r?(hit.length>1?hit.length+' 条记录在这一带，点开可逐条核对。':full(r)):
     single?full(visible[0]):line+' · 下一条作 '+(slot?'B':'A'));
   put('sampleCount',(category==='all'?'共 '+m.count:visible.length+' / '+m.count)+' 条');
   $('ties').hidden=!coincident.length||step!==1;
   $('switch').hidden=visible.length<2;
   if(coincident.length)put('ties','重合 '+coincident.reduce((s,k)=>s+k.items.length,0)+' 条 ↗')
 }
 const oneLine=(e,k,str)=>{const q=node('div','pair-reading');q.append(node('span','',k),node('strong','',str));e.appendChild(q)};
 function readings(){
   const both=pair.length===2;
   $('loupePair').hidden=$('btnHeroPair').hidden=!both;
   put('pairTitle',both?'两条对照':'所选记录');
   put('btnHeroPair',category==='all'?'恢复初选':'恢复本组前两条');
   if(both){
     pair.forEach((id,i)=>{
       const r=byId.get(id),select=choice[i];select.value=r.id;select.title=r.name;
       const col=$(i?'readB':'readA');col.replaceChildren();
       oneLine(col,m.xLabel,xRead(r));oneLine(col,m.yLabel,yRead(r));
       if(step===2)oneLine(col,'当前排名','第 '+ranked.find(x=>x.id===id).rank+' 名')
     });
     const compare=m.compare(...pair);
     put('loupeDelta',compare.x.text+'\n'+compare.y.text);
   }else put('loupeDelta',visible.length===1?full(visible[0])+'。本类只有这一条，无法两两对照。':'当前没有记录。');
   info()
 }
 const clusterName=key=>m.quadrants[key].supplied?m.quadrants[key].title:m.xLabel+' '+bounds(key);
 function summary(){
   const n=visible.length,first=ranked[0],leaders=ranked.filter(r=>r.rank===1);
   if(!first)return;
   const label=(value,axis='y')=>measure(value,m[axis+'Unit']);
   $('thresholds').hidden=$('defaults').hidden=step!==1;
   if(step===0){
     const xs=visible.map(r=>r.xValue),ys=visible.map(r=>r.yValue);
     const spread=(a,axis='y')=>{
       const l=Math.min(...a),h=Math.max(...a);return l===h?'均为 '+label(l,axis):label(l,axis)+' – '+label(h,axis)
     };
     put('phase',m.yLabel);put('bannerVal',spread(ys));put('bannerSub',m.xLabel+'：'+spread(xs,'x')+'。');
     put('viewName',m.xLabel+' · '+m.yLabel);
   }else if(step===1){
     const buckets=cls.buckets,counts=cls.counts;
     put('viewName','分界与记录');
     const lower=m.yOrder==='asc'&&cy!==m.yMin;
     put('phase',m.yLabel+(lower?' < ':' ≥ ')+label(cy));
     const total=lower?counts.flat+counts.graveyard:counts.giant+counts.darkhorse,highlight=m.focusQuadrant;
     const atInitial=cy===m.defaultCutY&&cx===m.defaultCutX;
     const candidates=highlight?buckets[highlight]:[];
     if(highlight){
       put('phase',atInitial?clusterName(highlight):m.xLabel+' '+bounds(highlight));
       put('bannerVal',candidates.length+' / '+n+' 条');
       put('bannerSub',candidates.length?candidates.slice(0,4).map(nameOf).join('、')+(candidates.length>4?' 等':''):'没有记录符合这两项条件。')
     }else{
       put('bannerVal',total+' / '+n+' 条');
       const group=lower?counts.flat:counts.giant;
       put('bannerSub',!total?'没有记录符合这个条件。':
         '其中 '+group+' 条的'+m.xLabel+(lower?'低于 ':'达到 ')+label(cx,'x')+'。')
     }
     const area=$('bands');area.replaceChildren();area.appendChild(node('span','axes',m.xLabel));
     for(const t of ['< ','≥ '])area.appendChild(node('span','col',t+fmt(cx)));
     for(const [j,group]of [['≥ ',groups.slice(0,2)],['< ',groups.slice(2)]]){
       area.appendChild(node('span','row',j+fmt(cy)));
       for(const k of group){
         const b=node('button','band',String(counts[k]));b.type='button';b.dataset.group=k;
         b.title=(atInitial&&m.quadrants[k].supplied?clusterName(k)+'　':'')+m.xLabel+' '+bounds(k)+' · '+counts[k]+' 条';
         b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(highlight===k));
         b.disabled=!counts[k];b.onclick=()=>source(buckets[k],k);area.appendChild(b)
       }
     }
   }else{
     put('viewName',m.yLabel+'排名 · '+(m.yOrder==='asc'?'从小到大':'从大到小'));
     put('phase',leaders.length>1?leaders.length+' 条并列第 1 名':nameOf(byId.get(first.id))+' · 第 1 名');
     put('bannerVal',label(first.value));
     const missing=category!=='all'?[]:m.categories.filter(c=>!visible.some(r=>r.category===c.id)).map(c=>c.label);
     put('bannerSub',leaders.length===n?(n===1?'本类仅有 1 条。':'本组所有记录的'+m.yLabel+'相同。'+(missing.length?missing.join('、')+'没有记录。':'')):
       leaders.length>1?leaders.slice(0,4).map(x=>nameOf(byId.get(x.id))).join('、')+(leaders.length>4?' 等。':'。'):'原编号 '+fullName(byId.get(first.id))+'。'+(ranked.some((r,i)=>i&&r.rank===ranked[i-1].rank)?'数值相同的记录并列。':''))
   }
   $('bannerVal').dataset.wide=String($('bannerVal').textContent.length>16);
 }


 // A measured point is never nudged. Draw numeric scales on the same
 // transforms as the data, and move only the caption on its leader.
 function ticks(lo,hi,log,n){
   if(log){
     const a=[lo],step=(Math.log(hi)-Math.log(lo))/(n-1);
     for(let i=1;i<n-1;i++){
       const raw=Math.exp(Math.log(lo)+step*i),v=Number(raw.toPrecision(1));
       if(v>a.at(-1)&&v<hi)a.push(v)
     }
     return [...a,hi]
   }
   return Array.from({length:n},(_,i)=>i===0?lo:i===n-1?hi:Number((lo+(hi-lo)*i/(n-1)).toPrecision(12))).filter((v,i,a)=>!i||v>a[i-1]);
 }
 function axes(W,H){
   const host=$('ruler');host.replaceChildren();
   const widest=Math.max(...[m.xMin,m.xMax,m.yMin,m.yMax,cx,cy].map(v=>fmt(v).length));
   const xs=ticks(m.xMin,m.xMax,m.xScale==='log',W>570?5:W<300&&widest>7?2:3);
   const ys=ticks(m.yMin,m.yMax,false,H>290?5:3);
   const draw=(values,dir)=>{
     let last=-1e5;const horiz=dir==='x',span=horiz?W:H;
     for(const [i,v]of values.entries()){
       const ratio=horiz?m.left(v):m.top(v),pos=(horiz?ratio:1-ratio)*span;
       const space=horiz?clamp(10+Math.max(...values.map(t=>fmt(t).length))*7.4,36,125):21;
       if(i&&i!==values.length-1&&(pos-last<space||(horiz?.94:.91)*span-pos<space))continue;
       last=pos;const e=node('span','tick '+dir);
       e.style[horiz?'left':'top']=100*ratio+'%';e.dataset.tick=String(v);
       e.appendChild(node('span','tickNumber',fmt(v)));host.appendChild(e)
     }
   };
   draw(xs,'x');draw(ys,'y');
   const x=cls.cutNx*W,y=cls.cutNy*H;
   $('crossV').style.left=x+'px';$('crossH').style.top=y+'px';
   put('tagCutX',fmt(cx));put('tagCutY',fmt(cy));
   const limit=Math.min(.45*W,fmt(cx).length*4.35+9);
   $('tagCutX').style.left=clamp(x,limit,W-limit)+'px';
   $('tagCutY').style.top=y+'px';
   $('yCap').dataset.side=cls.cutNx<.53?'right':'left';$('xCap').dataset.side=cls.cutNy>.6?'left':'right';
 }
 function callouts(W,H,dot){
   const host=$('leaders');host.replaceChildren();
   if(pair.length<2)return;
   const taken=[],font=clamp(W*.019,11,18),h=font*1.55+3;
   for(const [i,id]of pair.entries()){
     const p=shown.find(v=>v.s.id===id);if(!p)continue;
     const tag=i?'B':'A',s=p.s,content=nameOf(s);
     const rough=t=>Array.from(t).reduce((n,c)=>n+(/[^\x20-\x7e]/.test(c)?1:.6),0);
     const words=W<300||rough(content)*font>W*.32?s.frame:content;
     let label=tag+'　'+words,wide=clamp(Math.ceil(rough(label)*font+16),42,W*.46);
     const opts=[];
     // Keep true positions. On a crowded sheet label the pair A/B without names.
     for(let pass=0;pass<2&&!opts.length;pass++){
       if(pass){wide=h;label=tag}
       for(const dy of [-h-17,17,-h-40,42,-h-72,75,-h-110,109,136,-h-138,-h*.5]){
         for(let dx of [-wide*.5,9,-wide-9,31,-wide-31,63,-wide-63,91,-wide-91]){
           const x=clamp(p.x+dx,W*.06+3,W*.94-wide-3),y=clamp(p.y+dy,H*.09+1,H*.91-h-2);
           if(taken.some(r=>x<r.x+r.w+4&&x+wide>r.x-4&&y<r.y+r.h+4&&y+h>r.y-4))continue;
           if(shown.some(q=>{const gap=(q.stack>1?dot+5:dot*.58)+3;
              return q.x>x-gap&&q.x<x+wide+gap&&q.y>y-gap&&q.y<y+h+gap}))continue;
           const ex=clamp(p.x,x,x+wide),ey=clamp(p.y,y,y+h);
           const dist=Math.hypot(ex-p.x,ey-p.y),lnx=ex-p.x,lny=ey-p.y;
           let crossed=false;
           for(const b of taken){
             for(let j=1;j<=9;j++){const xx=p.x+lnx*j*.1,yy=p.y+lny*j*.1;
               if(xx>b.x-3&&xx<b.x+b.w+3&&yy>b.y-3&&yy<b.y+b.h+3)crossed=true}
           }
           opts.push({x,y,w:wide,h,ex,ey,cost:dist+(crossed?290:0)+(i===0?dy>0:dy<0)*7});
         }
       }
     }
     const o=opts.sort((a,b)=>a.cost-b.cost)[0];if(!o)continue;
     taken.push(o);
     const line=node('span','link'),chip=node('span','datum-label',label),dx=o.ex-p.x,dy=o.ey-p.y;
     Object.assign(line.style,{left:p.x+'px',top:p.y+'px',width:Math.hypot(dx,dy)+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)'});
     line.dataset.slot=chip.dataset.slot=tag;chip.dataset.label=id;
     Object.assign(chip.style,{left:o.x+'px',top:o.y+'px',width:o.w+'px',height:h+'px',fontSize:font+'px'});
     host.append(line,chip)
   }
 }
 const ink=c=>{
   const a=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255);
   return a[0]*.21+a[1]*.72+a[2]*.07>.61?'#0a2527':'#fff'
 };
 // Range thumbs must stay on the same track while the number of
 // decimal places changes. Reserve the ruler and the field once per axis.
 const spanDigits=(lo,hi,current)=>{
   const places=clamp(3-Math.floor(Math.log10(hi-lo)),0,17);
   const sample=Math.max(Math.abs(lo),Math.abs(hi))*.87651;
   return Math.max(...[lo,hi,current,Number((lo<0?-sample:sample).toFixed(places))].map(v=>fmt(v).length));
 };
 const digitsX=spanDigits(m.xMin,m.xMax,m.defaultCutX),digitsY=spanDigits(m.yMin,m.yMax,m.defaultCutY);
 function layout(){
   const mode=modes[step],rank=step===2,scatter=step===1;
   table.className='glass-table mode-'+mode;
   $('glassOverlay').hidden=$('axisNames').hidden=!scatter;
   const yWidth=Math.max(digitsY,fmt(cy).length>6?fmt(cy).length:0);
   $('bezel').dataset.precise=String(yWidth>6);
   document.body.dataset.precision=String(Math.max(digitsX,digitsY,fmt(cx).length,fmt(cy).length)>6);
   $('bezel').style.setProperty('--right',Math.max(32,11+Math.min(118,yWidth*8))+'px');
   const W=measuredW=table.clientWidth,H=measuredH=table.clientHeight;if(!W||!H)return;
   order=rank?ranked.map(x=>x.id):visible.map(s=>s.id);
   const count=visible.length,stampMap=new Map(order.map((id,i)=>[id,i]));
   const tiny=W<490,pad=tiny?6:11,w=W-pad*2,h=H-pad*2;
   const headSize=Math.max(...visible.map(s=>glyphs(rank?nameOf(s):s.short))),valSize=Math.max(...visible.map(s=>glyphs(yRead(s))));
   const longest=Math.max(valSize,...visible.map(s=>glyphs(xRead(s))));
   const minW=rank?Math.max(tiny?147:193,Math.min(tiny?310:355,(headSize+valSize)*(tiny?12:13.35)+(tiny?55:80))):
     Math.max(tiny?100:120,Math.min(tiny?187:232,Math.max(headSize*(tiny?12.2:14)+(tiny?41:48),longest*(tiny?11.6:13.4)+27)));
   const minH=rank?tiny?29:32:tiny?65:67;
   const maxC=Math.max(1,Math.min(rank?5:8,Math.floor(w/minW))),maxR=Math.max(1,Math.floor(h/minH));
   perPage=scatter?count:Math.min(count,maxC*maxR);pages=Math.max(1,Math.ceil(count/perPage));
   page=clamp(page,0,pages-1);
   const base=page*perPage,end=Math.min(count,base+perPage);
   // A partial final sheet keeps the same pitches as the first one.
   const cols=rank?clamp(Math.max(perPage>=8&&w>690?2:1,Math.ceil(perPage/maxR)),1,maxC):
     clamp(Math.round(Math.sqrt(perPage*w/Math.max(h,1)/1.63)),Math.ceil(perPage/maxR),Math.min(perPage,maxC));
   const rows=Math.ceil(perPage/cols),sw=w/cols,sh=h/rows;
   const cw=rank?Math.min(470,sw-(tiny?5:11)):Math.min(tiny?200:304,sw*.947,sh*2.45);
   const ch=rank?Math.min(58,sh*.91):Math.min(tiny?118:151,sh*.91,cw*.82);
   const dot=clamp(Math.min(W,H)/30,tiny?9:11,19);
   const font=rank?clamp(Math.min(ch*.51,(cw-12)/(headSize+valSize+5.66)),11.8,22):clamp(Math.min(cw/6.5,(ch-5)/4.41,(cw-9)/(headSize+2.56)),11.5,24);
   const boundHi=Math.max(0,m.yMax),boundLo=Math.min(0,m.yMin),baseline=(0-boundLo)/(boundHi-boundLo)*100;
   table.style.setProperty('--base-line',baseline+'%');
   const orderHint='第 '+(base+1)+' 至 '+end+' 条，共 '+count+' 条';
   $('groups').hidden=pages===1;$('sampleCount').hidden=pages!==1;
   put('groupRange',(base+1)+'–'+end+' / '+count);
   $('groupPrev').disabled=page===0;$('groupNext').disabled=page===pages-1;
   table.setAttribute('aria-label',scatter?'两项原值分布':orderHint);
   table.classList.toggle('smallSheet',cw<130||ch<69);table.classList.toggle('tightRank',cw<176||ch<31);
   table.style.setProperty('--dot',dot+'px');
   const buckets=new Map();
   for(const r of visible){
     const key=r.xValue+'|'+r.yValue;
     if(!buckets.has(key))buckets.set(key,{items:[]});
     buckets.get(key).items.push(r)
   }
   coincident=[...buckets.values()].filter(v=>v.items.length>1);shown=[];
   for(const f of frames){
     const {s,e}=f,j=stampMap.get(s.id);
     e.hidden=j===undefined;
     if(e.hidden)continue;
     const off=!scatter&&(j<base||j>=end);
     e.dataset.off=String(off);e.setAttribute('aria-hidden',String(off));e.tabIndex=off?-1:0;
     const i=j-base,selected=pair.length===2?pair.indexOf(s.id):-1;
     if(selected>=0)e.dataset.slot=f.pin.textContent=selected?'B':'A';
     else{delete e.dataset.slot;f.pin.textContent=''}
     e.setAttribute('aria-pressed',String(selected>=0));
     e.dataset.quadrant=cls.statusMap[s.id];
     e.dataset.emphasis=String(scatter&&m.focusQuadrant===e.dataset.quadrant);
     e.style.setProperty('--onMark',ink(s.color));
     const group=buckets.get(s.xValue+'|'+s.yValue),k=group.items.length;
     e.dataset.stack=String(k);
     const top=group.items.find(r=>r.id===pair[0])??group.items.find(r=>r.id===pair[1])??group.items[0];
     e.dataset.front=String(top.id===s.id);
     e.setAttribute('aria-label',full(s)+(scatter&&k>1?'；此处共有 '+k+' 条':''));
     f.flag.textContent=scatter&&k>1&&top.id===s.id?String(k):'';
     f.no.textContent=rank?String(ranked[j].rank):s.frame;
     f.name.textContent=rank?nameOf(s):short(s);
     f.x.textContent=xRead(s);f.y.textContent=yRead(s);
     const col=rank?Math.floor(i/rows):i%cols,row=rank?i%rows:Math.floor(i/cols);
     const x=scatter?s.sx*W:pad+(col+.5)*sw,y=scatter?s.sy*H:pad+(row+.5)*sh;
     const css=(k,v)=>e.style.setProperty(k,v+'px');
     css('--x',x);css('--y',y);css('--w',cw);css('--h',ch);css('--fs',font);
     const maxLine=longest;
     const windowH=ch-2-2*clamp(font*.31,3,9)-font*1.45;
     css('--vf',clamp(Math.min((cw-2*clamp(font*.31,3,9)-6)/Math.max(2,maxLine+.95),(windowH-4)/2.4,font*1.04),10.9,24));
     e.dataset.size=String(Math.max(xRead(s).length,yRead(s).length));
     if(rank){
       const end=(s.yValue-boundLo)/(boundHi-boundLo)*100;
       e.style.setProperty('--from',Math.min(end,baseline)+'%');
       e.style.setProperty('--span',Math.abs(end-baseline)+'%')
     }
     if(off)continue;
     shown.push({...f,x,y,stack:k});
   }
   if(scatter){axes(W,H);callouts(W,H,dot)}
   for(let i=0;i<2;i++){
     const link=$(i?'toB':'toA'),active=pair[i],where=order.indexOf(active);
     link.disabled=pages===1||where<0;
     link.title=link.disabled?(i?'对照 B':'对照 A'):'定位到 '+byId.get(active).name;
     link.setAttribute('aria-label',link.title);
     link.dataset.elsewhere=String(!link.disabled&&Math.floor(where/perPage)!==page);
   }
   info()
 }

 // The frames are the records. They retract to their own ink dots, travel,
 // and only then open in the new reading order. Capture an interrupted pose
 // before cancelling it so that reversal starts where the audience saw it.
 const waiters=[];
 function finish(){
   const previous=moving;moving=null;
   if(previous)for(const a of previous.effects)a.cancel();
   document.body.dataset.moving='false';
   for(const done of waiters.splice(0))done(getState());
 }
 function capture(){
   const map=new Map();
   for(const {e,s}of shown){
     const rect=e.getBoundingClientRect?.();if(rect?.width>0&&rect.height>0)map.set(s.id,rect)
   }
   return map
 }
 function change(from,reason){
   if(!from?.size||!shown[0]?.e.animate||reduced?.matches)return;
   const motion=moving={effects:[]};document.body.dataset.moving='true';
   const add=(el,keys,duration)=>{const a=el.animate(keys,{duration,easing:'linear',fill:'both'});motion.effects.push(a)};
   const fly=reason==='mode',scatter=step===1,rects=capture();
   const unit=fly?970:430;
   const translate=(x,y,sx=1,sy=sx)=>'translate(calc(-50% + '+x+'px),calc(-50% + '+y+'px)) scale('+sx+','+sy+')';
   for(const [i,item]of shown.entries()){
     const {s,e}=item,r=rects.get(s.id);if(!r)continue;
     const prior=from.get(s.id),w=r.width,h=r.height,active=pair.includes(s.id);
     const delay=(active?1:1+(i%7))*(fly?14:6),ms=unit+delay;
     if(!prior||!fly){
       const dx=prior?(prior.left+prior.width/2)-(r.left+w/2):0,dy=prior?(prior.top+prior.height/2)-(r.top+h/2):4;
       add(e,[{transform:translate(dx,dy,prior?Math.min(1,prior.width/w):.92),opacity:prior?.5:0,easing:'cubic-bezier(.2,.74,.32,1)'},{transform:translate(0,0),opacity:1}],ms);continue
     }
     const dx=(prior.left+prior.width/2)-(r.left+w/2),dy=(prior.top+prior.height/2)-(r.top+h/2);
     const d=active?16:11,t=delay/ms,t1=t+.2,t2=t+.704;
     const marker=active?(s.id===pair[0]?'var(--a)':'var(--b)'):s.color;
     const small={background:marker,borderRadius:'50%',boxShadow:'none',borderColor:'transparent',color:'transparent',opacity:active?1:.78};
     const at=(u,x,y)=>({...small,offset:u,transform:translate(x,y,d/w,d/h)});

     const isDot=prior.width<40&&prior.height<40;
     const frame=(rw,rh,x,y,radius)=>({transform:translate(x,y,rw/w,rh/h),
       borderRadius:(radius*w/rw)+'px / '+(radius*h/rh)+'px',boxShadow:'none',borderColor:'transparent'});
     const initial={...frame(prior.width,prior.height,dx,dy,isDot?prior.width/2:3),
       background:isDot?marker:active?marker:'#d5ddd8',opacity:active?1:.9};
     const sample=(u,x,y)=>({...small,...frame(d*1.45,d*1.22,x,y,3),offset:u});
     add(e,[{...initial,offset:0},{...initial,offset:t,easing:'cubic-bezier(.32,.09,.3,.94)'},...(isDot?[]:[sample(t+.133,dx,dy)]),{...at(t1,dx,dy),easing:'cubic-bezier(.45,.08,.21,.95)'},{...at(t2,0,0),easing:'cubic-bezier(.21,.73,.2,1)'},...(scatter?[]:[{...sample(t2+.035,0,0),easing:'cubic-bezier(.21,.73,.2,1)'}]),{transform:translate(0,0),opacity:1,offset:1}],ms);
     if(!scatter)for(const n of [item.stamp,item.film,item.pin])add(n,[{opacity:0},{opacity:0,offset:t2+.085},{opacity:1}],ms);
   }
   if(step===1){
     add($('glassOverlay'),[{opacity:0},{opacity:.59,offset:.73},{opacity:1}],unit+100);
     add($('axisNames'),[{opacity:0},{opacity:0,offset:.28},{opacity:1,offset:.72},{opacity:1}],unit+100);
     add($('leaders'),[{opacity:0},{opacity:0,offset:.735},{opacity:1}],unit+100)
   }
   Promise.all(motion.effects.map(a=>a.finished.catch(()=>{}))).then(()=>{if(moving===motion)finish()})
 }
 function render(animated=false,reason=''){
   const from=animated&&!reduced?.matches?capture():null;
   if(moving)finish();
   cls=m.classify(cx,cy,category);
   Object.assign(document.body.dataset,{step:String(step),mode:modes[step],visible:String(visible.length)});
   modeButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===step)));
   for(const b of filters)b.setAttribute('aria-pressed',String(b.dataset.cat===category));
   $('prev').disabled=step===0;$('next').disabled=step===2;
   summary();syncControls();readings();layout();change(from,reason)
 }
 function compact(on){
   document.body.dataset.compare=String(on);
   $('switch').setAttribute('aria-expanded',String(on));
   put('switch',on?(step===1?'看分组':'看概况'):'两条对照')
 }
 $('switch').onclick=()=>compact(document.body.dataset.compare!=='true');
 function go(i,opt={}){
   if(!Number.isInteger(i)||i<0||i>=3)return false;
   if(i===step){if(opt.immediate&&moving)finish();return true}
   hover=null;step=i;page=0;compact(false);$('cutError').hidden=true;
   render(!opt.immediate,'mode');
   const panel=document.querySelector('aside');panel.scrollTop=0;
   if(!embedded&&opt.hash!==false)try{history.replaceState(null,'','#'+(i+1))}catch{}
   return true
 }
 function turn(j){
   if(!Number.isInteger(j)||j<0||j>=pages||j===page)return;
   page=j;hover=null;render(true,'page')
 }
 $('toA').onclick=()=>turn(Math.floor(order.indexOf(pair[0])/perPage));$('toB').onclick=()=>turn(Math.floor(order.indexOf(pair[1])/perPage));
 $('groupNext').onclick=()=>turn(page+1);$('groupPrev').onclick=()=>turn(page-1);
 function setCut(k,v){
   const isX=k==='X',lo=isX?m.xMin:m.yMin,hi=isX?m.xMax:m.yMax;
   const n=Number(v),input=$('valCut'+k);
   if(String(v).trim()===''||!Number.isFinite(n)||n<lo||n>hi){
     const label=isX?m.xLabel:m.yLabel,unit=isX?m.xUnit:m.yUnit;
     input.value=String(isX?cx:cy);input.setAttribute('aria-invalid','true');
     put('cutError',label+'请填 '+measure(lo,unit)+' 至 '+measure(hi,unit)+'，已保留原值。');
     $('cutError').hidden=false;return false
   }
   if(isX)cx=n;else cy=n;
   $('cutError').hidden=true;hover=null;render(false);return true
 }
 function syncControls(){
   for(const [k,value] of [['X',cx],['Y',cy]]){
     const slider=$('slCut'+k),field=$('valCut'+k),isX=k==='X';
     field.value=String(value);field.setAttribute('aria-invalid','false');
     slider.value=String(isX&&m.xScale==='log'?m.xToNorm(value):value);
     slider.setAttribute('aria-valuetext',measure(value,isX?m.xUnit:m.yUnit))
   }
 }
 for(const [k,lo,hi] of [['X',m.xMin,m.xMax],['Y',m.yMin,m.yMax]]){
   const slider=$('slCut'+k),field=$('valCut'+k),log=k==='X'&&m.xScale==='log';
   field.min=String(lo);field.max=String(hi);slider.min=String(log?0:lo);slider.max=String(log?1:hi);slider.step='any';
   field.setAttribute('aria-label',$('lblCut'+k).textContent+' 分界值');
   slider.oninput=()=>{
     const f=+slider.value;
     const raw=!log?f:f<1e-10?lo:f>1-1e-10?hi:Math.exp(Math.log(lo)+f*(Math.log(hi)-Math.log(lo)));
     const places=Math.min(17,Math.max(0,3-Math.floor(Math.log10(hi-lo))));
     const next=log?Number(raw.toPrecision(4)):Number(raw.toFixed(places));
     setCut(k,raw===hi||raw===lo?raw:clamp(next,lo,hi))
   };
   field.onchange=()=>setCut(k,field.value);
   field.onkeydown=e=>{if(e.key==='Enter')field.blur();else if(e.key==='Escape'){field.value=String(k==='X'?cx:cy);field.blur()}};
   field.addEventListener?.('wheel',e=>{if(field===document.activeElement)field.blur()},{passive:true})
 }
 $('defaults').onclick=()=>{cx=m.defaultCutX;cy=m.defaultCutY;$('cutError').hidden=true;render()};
 modeButtons.forEach((b,i)=>b.onclick=()=>go(i));$('prev').onclick=()=>go(step-1);$('next').onclick=()=>go(step+1);
 window.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||$('ledger').open||$('selection').open||e.target?.isContentEditable||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;
   if(e.key===' '&&e.target?.tagName==='BUTTON')return;
   const k=e.key;
   if(['ArrowRight','ArrowDown','PageDown',' ','ArrowLeft','ArrowUp','PageUp','Home','End','1','2','3'].includes(k)){
     e.preventDefault();if(e.repeat)return;
     const dest=k==='Home'?0:k==='End'?2:/^[123]$/.test(k)?+k-1:step+(['ArrowRight','ArrowDown','PageDown',' '].includes(k)?1:-1);go(dest)
   }
 });
 if(!embedded)window.addEventListener('hashchange',()=>go(hash(),{immediate:true,hash:false}));
 const getState=()=>({index:step,stop:step,count:3,mode:modes[step],pair:[...pair],category,visible:visible.length,cutX:cx,cutY:cy,counts:{...cls.counts},page,pages,perPage,
   plotted:shown.map(t=>t.s.id),coincident:coincident.map(u=>u.items.map(s=>s.id)),moving:!!moving});
 const settle=()=>moving?new Promise(r=>waiters.push(r)):Promise.resolve(getState());
 window.WinterLightbox=Object.freeze({go,getState,settle});
 window.WinterScene=Object.freeze({get index(){return step},get state(){return getState()},count:3,go});
 window.__deck=Object.freeze({go,state:getState,stepCount:3,settle:()=>{if(moving)finish();return getState()}});
 const relayout=()=>{if(moving)finish();layout()};
 if(window.ResizeObserver){
   const ro=new ResizeObserver(()=>{if(table.clientWidth!==measuredW||table.clientHeight!==measuredH)relayout()});
   ro.observe(table)
 }else window.addEventListener('resize',relayout);
 reduced?.addEventListener('change',()=>{if(moving&&reduced.matches)finish()});
 compact(false);options();render();
})();
