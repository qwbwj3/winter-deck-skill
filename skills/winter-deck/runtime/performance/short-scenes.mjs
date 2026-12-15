import {rect,ld,path,dot,g,type,end,mid,words,base,pad,page,stage,topic,atom} from '../red-fold-11/type.mjs';

// A four-page bench log, distinct from the eleven-scene handover. Colour
// roles can reverse on dark stock. Never letter a navy ticket with black.
const lightness=hex=>{
 const v=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
 return .2126*v[0]+.7152*v[1]+.0722*v[2];
};
const against=(ink,bg)=>{
 const a=lightness(ink),b=lightness(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)
};
const on=(paper,...ink)=>ink.find(x=>against(x,paper)>=4.5)||(lightness(paper)>.179?'#000000':'#FFFFFF');
export function compact(data,colors){
 const {span:s,field:f,selection:b,series=data.title}=data;
 const {paper,accent}=colors,ink=on(paper,colors.ink),light=on(accent,colors.light,paper,ink);
 const accentType=on(paper,accent,ink),reverse=on(ink,paper,light),rec=b.records;
 const selected=rec.filter(r=>r.category===b.category),len=selected.length;
 const pageInk=(i,bg,tint,sub)=>{
   const info=on(bg,sub,tint);
   return [base(bg),g('running-head',[rect(70,54,40,13,info),rect(114,54,13,13,info),
     type(149,75,series,27,1150,tint,'hei',660),end(1527,76,pad(i)+' / 04',27,179,tint,'mono',640),
     ld(70,106,1528,106,tint,1.7,null,{opacity:.63})])]
 };
 const pages=[],shows=[];
 const spec=(p,reading,protection,rest={},note=p.point)=>{
  pages.push(p);shows.push(atom(p.id,note,[topic({label:p.title},reading)],['running-head',...protection],rest))
 };
 // 1. Each panel names its own unit. Do not infer a time of day
 // or invent a date from a duration.
 {
  const [x,y,w,h]=[84,335,1434,450],leaf=w/s.units;
  const art=[pageInk(1,paper,ink,accent),
    type(67,228,s.title,88,1455,ink,'song',725,'headline'),
    type(73,303,s.caption,34,1451,ink,'hei',520,'explain'),
    g('ruler',s.labels.map((label,i)=>{
      const dx=i*leaf+x,r=i%2?26:-26;
      return [path('M'+dx+' '+(470+r)+'l'+leaf+' '+(-2*r)+'v175l-'+leaf+' '+r*2+'Z',accent,{opacity:i%2?.91:1}),
        mid(dx+leaf/2,571,label,64,leaf-12,light,'mono',710),mid(dx+leaf/2,621,s.unit,25,leaf-10,light,'hei',620)]
    })),
    ld(72,808,1526,808,ink,1.6,null,{opacity:.5}),type(72,864,s.spanLabel,32,1433,accentType,'hei',670,'legend')];
  spec(page('span',s.title,s.caption,art,{ruler:[x,y,w,h]}),stage(s.title,[[s.spanLabel,s.caption]]),
    ['legend'],{layouts:[{type:'accordion',object:'ruler',units:s.units,labels:s.labels.slice(),unit:s.unit,color:accent,ink:light,box:[x,y,w,h]}]},s.caption)
 }
 // 2. A single baseline receives the last leaf. Labels always precede
 // values, including the longest allowed “known” and “pending” labels.
 {
  const art=[pageInk(2,ink,reverse,accent),type(68,229,f.title,83,1435,reverse,'song',720,'headline'),
    rect(81,322,1445,404,'#040C10',{opacity:.21}),rect(73,311,1445,403,paper),
    rect(73,311,16,403,accent),ld(791,355,791,666,ink,1.6,null,{opacity:.35}),
    g('known',[type(135,417,f.knownLabel,38,606,ink),type(130,592,f.knownValue,98,605,ink,'hei',685)]),
    type(855,417,f.name,38,610,ink,'hei',590,'observer'),
    ld(850,627,1466,627,accentType,4.8,'field-line'),
    type(849,590,f.value,86,614,accentType,'hei',700,'no-origin'),type(73,831,f.caption,37,1450,reverse,'hei',540,'next-action')];
  spec(page('field',f.title,f.caption,art,{value:[829,450,658,202]}),stage(f.title,[[f.knownLabel,f.knownValue],[f.name,f.value],['下一步',f.caption]]),
   ['known','observer','no-origin'],{},s.unknownLabel+'　'+f.caption)
 }
 const cats=[...new Set(rec.map(r=>r.category))];
 const render=(r,isUnit,x,y,w,h,rotation=0)=>{
   const key=(isUnit?'unit-':'card-')+r.id,accentInk=r.category===b.category?accentType:ink;
   const a={...r,key,w,h,footer:r.category,mark:['circle','square','triangle','diamond','ring','plus'][cats.indexOf(r.category)],
    paper,ink,accent:accentInk,spot:r.category===b.category};
   const border=lightness(paper)>.38?'#000000':'#FFFFFF';
   const item=g(key,[rect(4,7,w,h,'#000000',{opacity:.13}),rect(0,0,w,h,paper,{stroke:border,'stroke-opacity':.31,'stroke-width':1.3}),
     rect(0,0,8,h,accentInk),
     type(24,h*.217,r.id,Math.min(40,h*.163),w*.49,ink,'mono',710),
     end(w-23,h*.213,r.category,Math.min(31,h*.137),w*.36,accentInk,'hei',590),
     ld(25,h*.302,w-21,h*.302,border,1.35,null,{opacity:.36}),
     type(23,h*.605,r.title,Math.min(53,h*.208),w-46,ink,'hei',660),
     type(23,h*.848,r.detail,Math.min(34,h*.145),w-46,ink,'hei',510)],'translate('+x+' '+y+') rotate('+rotation+' '+w/2+' '+h/2+')');
   return {a,item}
 };

 // 3. Use the whole bench. The last row is centred even for five records.
 const grid=(list,unit=false)=>{
   const count=list.length,cols=count<=2?count:count===4?2:3,rows=Math.ceil(count/cols);
   const [x0,y0,rw,rh]=unit?[414,231,1110,575]:[72,329,1455,509];
   const gap=unit?24:37,padY=unit?31:36;
   const w=count===1?Math.min(rw,906):Math.min((rw-gap*(cols-1))/cols,unit?530:631);
   const h=rows===1?Math.min(rh,count===1?369:cols===2?334:305):(rh-padY)/2;
   return list.map((r,i)=>{
     const y=Math.floor(i/cols),x=i%cols,n=Math.min(cols,count-y*cols);
     const ox=x0+(rw-n*w-(n-1)*gap)/2+x*(w+gap),oy=y0+(rh-rows*h-(rows-1)*padY)/2+y*(h+padY);
     return render(r,unit,ox,oy,w,h,unit?0:(i%2?-1:1)*(rows>1?.64:1.25))
   })
 };
 const pile=grid(rec),landed=grid(selected,true),family=(list,units)=>({type:'ticket-bank',mode:units?'units':'pile',cards:list.map(t=>t.a)});
 const practical=r=>[r.id+' · '+r.category,r.title+'　'+r.detail];
 {
   const art=[pageInk(3,ink,reverse,accent),type(69,211,b.title,74,1445,reverse,'song',700,'headline'),
    type(72,284,b.caption,33,1440,reverse,'hei',510,'instruction'),pile.map(t=>t.item)];
   spec(page('pile',b.title,b.caption,art,{records:[71,330,1454,515]}),stage(b.title,[['核对',b.caption],...rec.map(practical)]),[],
     {layouts:[family(pile,false)]},b.caption+'　让大家先看编号和备注，选出“'+b.category+'”的原单。')
 }
 // 4. Units retain the id, category, title and evidence, even at six.
 const countTitle=b.category+'：'+len+' '+b.unit,answer=selected.map(x=>x.id).join('、');
 const rest=cats.filter(label=>label!==b.category).map(label=>label+' '+rec.filter(r=>r.category===label).length+' '+b.unit);
 const footer=rest.length?'另有：'+rest.join('　·　'):len===1?'':'这一批的 '+len+' '+b.unit+' 全在这里。';
 {
   const art=[pageInk(4,accent,light,light),
    type(69,211,b.category,72,1360,light,'song',725,'total-category'),
    g('unit-column',[ld(367,309,367,756,light,2,null,{opacity:.56})]),
    type(58,572,String(len),288,190,light,'number',650,'total'),
    b.unit.length<=2?type(260,569,b.unit,54,87,light,'hei',690,'total-unit'):
     type(77,728,b.unit,53,255,light,'hei',690,'total-unit'),
    landed.map(t=>t.item),
    footer?type(414,857,footer,30,1102,light,'hei',580,'finish'):ld(414,834,1520,834,light,2,'finish',{opacity:.44})];
   const note='在这批记录中，'+answer+'属于“'+b.category+'”，共 '+len+' '+b.unit+'。';
   spec(page('total',countTitle,note,art,{units:[405,238,1125,582]}),
    stage(countTitle,[...selected.map(practical),...(rest.length?[['另有',rest.join('，')]]:[])]),['total-category','total-unit','finish'],
    {layouts:[family(landed,true)]},note)
 }
 const audit=({a:{id,key,category}})=>({id,key,category});
 const cuts=[{from:'span',to:'field',type:'unfold',source:'ruler',target:'field-line',answer:'no-origin',slot:[826,341,665,323],
   spanLabel:s.spanLabel,unknownLabel:s.unknownLabel,ground:paper,textColor:ink,durationMs:3250},
   {from:'field',to:'pile',type:'cut'},
   {from:'pile',to:'total',type:'count',category:b.category,records:pile.map(audit),units:landed.map(audit),resultKey:'total',
   resultKeys:['total-category','total-unit','unit-column','finish'],paperBg:accent,stageBg:ink,durationMs:len>3?3020:2580}];
 const boardCuts=[
  {from:'span',to:'field',kind:'reframe',subject:f.name,fromMark:'ruler',toMark:'value',note:s.unknownLabel},
  {from:'field',to:'pile',kind:'cut',note:'排期核对结束，换到这一批原单。'},
  {from:'pile',to:'total',kind:'reframe',subject:b.category,fromMark:'records',toMark:'units',note:'按编号核对：'+answer+'。'}];
 return {board:{title:data.title,pages,cuts:boardCuts},show:{version:1,title:data.title,pages:shows,cuts}}
}
