import {c,face,rect,ld,path,dot,g,pic,pad,measure,type,end,mid,words,base,stamp,stack,cutline,tick,page,stage,topic,atom,live} from './type.mjs';

// Receipts, not slide screenshots: these same nodes become the objects on stage.
export function front(input,shared,status){
 const {stamp:edition,span:t,source:e,groups:cats,records:raw,focusGroup:focus}=input;
 const perGroup=cats.map((_,j)=>raw.filter(r=>r.group===j)),chosen=perGroup[focus],first=perGroup[0][0];
 const name=r=>'record-'+r.id,unit=r=>'unit-'+r.id,tracked=raw[0].id===first.id,ref=e.origin;
 const lead=first.id,field=t.field,duration=t.units+(['工作日','自然日','月'].includes(t.unit)?' 个':'')+t.unit;
 const quote=e.quotation.replace('{span}',duration),series=shared.series;
 const label=cats[focus],units=Array.from({length:t.units},(_,i)=>String(i+1));
 const groups=['circle','square','triangle'],deck=[],shows=[],cuts=[],boardCuts=[];
 const add=(p,s)=>{
  const art=[];
  if(e.quoteImage&&['03','04'].includes(p.id))art.push({key:p.id==='03'?'quote-meaning':'quote-image',title:lead+' · '+ref,text:quote});
  if(e.summaryImage&&p.id==='03')art.push({key:'empty-summary',title:e.summary,text:e.summaryLine});
  if(art.length)s.sources=art;
  deck.push(p);s.protect.push('running-head');shows.push(s)
 };
 const across=(i,shot,kind,origin,landing,subject,note,art)=>{
   const from=pad(i),to=pad(i+1);cuts.push({from,to,...shot});
   boardCuts.push({from,to,kind,fromMark:origin,toMark:landing,subject,note,...(art?{mid:{nodes:art.flat(9).filter(Boolean)}}:{})})
 };
 const carry=(style,source,target,ms,same=false)=>({type:'carry',style,source,target,via:{source:'via-arrival',target:same?'via-arrival':'via-departure'},durationMs:ms});
 const corner=(i,dark=false)=>stamp(i,series,edition,dark);
 const dark=c.dark,white=c.paper,red=c.red;
 const ticket=(r,asUnit,j)=>{
  const key=asUnit?unit(r):name(r);
  return {id:r.id,key,category:cats[r.group],title:r.title,detail:r.detail,mark:groups[r.group],
    w:asUnit?518:438,h:asUnit?302:224,paper:(asUnit?['#FFF9EB','#F4EDDB']:['#F9F3E3','#F9F1DF','#F5EFDE','#FDF7E8','#F7EFDB'])[j],
    ink:c.ink,accent:[c.red,'#1D544B',c.clay][r.group],footer:cats[r.group]}
 };
 const proof=(key,x,y,w,h,short=false)=>{
  const fill=c.ivory,body=e.quoteImage?(
   key==='quote-image'
    ?[pic(x+20,y+5,w*.314,h-10,e.quoteImage),
      ld(x+w*.35,y+8,x+w*.35,y+h-8,c.edge),
      words(null,x+w*.37,y+h*.5+12,quote,43,w*.606,c.ink,'song',705,2,1.2)]
    :pic(x+20,y+11,w-40,h-22,e.quoteImage)):
    words(null,x+32,y+h*.5+(short?13:16),quote,short?48:54,w-64,c.ink,'song',720,short?3:2,1.28);
  return g(key,[rect(x,y,w,h,fill),rect(x,y,7,h,red),body])
 };
 const truth=field+'：'+status,suffix=['小时','分钟'].includes(t.unit)?'时刻':'日期';
 const row=(title,labels)=>stage(title,labels);
 // 01. The question leads. Each leaf is a duration unit, not a calendar cell.
 {
  const title=shared.title,question='单上写了'+duration+'，能确定'+field+'吗？';
  const note='先听大家怎么答。'+ref+'的“'+duration+'”说的是'+t.subject+'用时。';
  const shape=[94,352,1412,411],box=measure(title)>35?[94,412,1412,349]:shape;
  const flat=1412/units.length;
  const art=[base(),corner(1),words('question',73,250,title,91,1065,c.ink,'song',740,measure(title)>35?3:2,1.19),
    g('period',[ld(1200,144,1200,309,c.edge,2),type(1234,188,t.subject,31,277,c.dim),
      type(1230,281,duration,71,297,red,'hei',760)]),
    g('paper-ruler',units.map((v,i)=>{
     const x=94+i*flat,u=i%2?17:-17;
     return [path('M'+x+' '+(475+u)+'l'+flat+' '+(-2*u)+'v175l-'+flat+' '+2*u+'Z',i%2?c.red:c.rouge),
       mid(x+flat/2,595,v,64,flat-10,c.paper,'mono',680)]
    })),ld(75,795,1525,795,c.soft,1.7),
    g('docket',[type(76,853,lead,31,186,red,'mono',710),type(286,853,first.title,33,668,c.ink,'hei',640),
      end(1522,852,ref,28,488,c.dim)])];
  const mark={span:box,end:[1214,355,300,392]};
  add(page('01',title,question,art,mark),atom('01',note,
    [topic({label:question},row(title,[[t.subject,duration],[lead,first.title],['来源',ref]]))],['period','docket'],
    {layouts:[{type:'accordion',object:'paper-ruler',units:t.units,labels:units,unit:t.stamp,unitText:t.unit,color:'#BB402B',ink:'#FFF3D3',box,
      foldAngles:units.map((_,j)=>(j%2?-1:1)*[28,39,36,33][Math.floor(j/2)%4])}]}))
 }
 // 02. Keep the issuing team and the date in distinct fields.
 {
  const title='能填'+field+'了吗？',point=first.title+'由'+e.owner+'承接，'+truth+'。';
  const note='先核对事项和承接人。'+ref+'写的是用时；'+field+'还要看'+e.right+'。';
  const art=[base(dark),corner(2,true),type(70,240,title,92,1360,white,'song',740),
    stack(75,325,1450,438),
    ld(112,421,1490,421,c.edge,2),type(120,389,ref,32,918,c.ink,'hei',650,'source'),
    g('origin',[end(1276,390,'编号',25,100,c.dim),end(1487,393,lead,37,197,red,'mono',690,'origin-id')]),
    type(120,492,'事项',31,485,c.dim),type(702,492,'承接人',31,325,c.dim),
    type(1115,492,field,31,361,c.dim,'hei',670,'field'),ld(663,459,663,620,c.edge),ld(1075,459,1075,620,c.edge),
    words('job',117,581,first.title,53,516,c.ink,'hei',690,2,1.15),type(700,587,e.owner,53,335,c.ink,'hei',680,'assigned'),
    type(1114,587,status,59,367,red,'hei',710,'deadline-value'),
    ld(1114,614,1487,614,red,4.5,'deadline-rule'),
    cutline(83,1517,660),dot(75,660,12,dark),dot(1525,660,12,dark),
    g('stub',[type(118,727,t.subject+'用时',30,510,c.dim),
      type(698,728,duration,39,325,c.ink,'hei',710),type(1113,728,'查'+e.right,29,367,c.dim)])];
  add(page('02',title,point,art,{due:[1098,446,401,187],record:[1289,344,211,61]}),atom('02',note,
    [topic({label:truth},row(title,[[lead,first.title],['承接人',e.owner],[t.subject+'用时',duration],[field,status],['原件',ref]]))],
    ['origin','assigned','field','deadline-value','stub','source','job']))
  across(1,{type:'unfold',source:'paper-ruler',target:'deadline-rule',answer:'deadline-value',slot:[1093,436,418,204],durationMs:3250,
    spanLabel:t.subject+'需要'+duration+'。',unknownLabel:'只知道用时，还不能填'+field+'。',ground:c.paper,textColor:c.ink},
    'reframe','end','due',duration+'与'+field,'折尺展平，最后一节落在待核对的'+field+'下方。')
 }

 // 03. One source at a time. A status is not an appointment.
 {
  const title='要查'+field+'，该看哪张单？',point=e.right+'原文是“'+status+'”。';
  const note=e.left+'：'+e.leftVerdict+'先读'+ref+'里的整句话，不要只摘数字。再对照'+e.summary+'的“'+field+'”栏。';
  const ask=field+'定了吗？';
  const art=[base(),corner(3),type(69,223,title,76,1447,c.ink,'song',720),
    g('origin',[rect(74,305,796,66,c.ink),type(103,349,e.left,32,172,white),
      end(834,350,lead,32,204,c.pale,'mono',690,'origin-id')]),
    stack(74,371,796,376),
    type(108,427,ref,27,724,c.dim,'hei',610,'letterhead'),ld(107,449,837,449,c.edge),
    proof('quote-meaning',101,472,743,241,true),
    path('M899 523h91m-23 -19 24 19-24 19','none',{stroke:red,'stroke-width':4.5,'stroke-linecap':'round'}),
    g('second-form',[rect(1020,305,504,66,'#DED8C4'),type(1049,349,e.right,32,432,c.ink),
      rect(1020,371,504,376,'#EBE5D6'),ld(1049,449,1491,449,c.edge,2),type(1049,427,e.summary,27,444,c.dim)]),
    live(g('waiting',[words(null,1051,602,ask,45,442,c.dim,'song',620,2,1.3)])),
    g('empty-summary',[rect(1020,464,504,283,c.ivory),rect(1020,747,504,4,red),
      e.summaryImage?[pic(1030,476,484,169,e.summaryImage),type(1052,711,e.summaryLine,36,446,red)]:
       [type(1052,553,e.summaryLine,42,447,red,'hei',700),
        ld(1051,584,1491,584,red,2),words(null,1052,675,'还没有确定的'+suffix+'。',32,441,c.ink,'hei',510,2)]]),
    g('finding',[type(74,839,t.subject+'用时：'+duration,32,751,c.dim),end(1525,839,'核对'+field+'，还要看'+e.right+'。',30,660,c.dim)])];
  const one=[[lead,first.title],[ref,quote],[e.left,e.leftVerdict]];
  add(page('03',title,point,art,{record:[608,311,244,55],body:[100,470,745,245]}),atom('03',note,
   [topic({label:'看'+e.left,notes:'请大家在原句里找到用时和前提。'},row(title,[...one,[e.right,ask]])),
    topic({label:'查'+e.right,hide:['waiting'],show:['empty-summary'],notes:point},row(title,[...one,[e.summary,e.summaryLine]]))],
    ['origin','letterhead','quote-meaning','empty-summary','second-form','finding','waiting']))
  across(2,carry('match','origin-id','origin-id',1800,true),'match','record','record',lead+' 的来源',
    '把同一个编号从登记单带回原件。',[base(),stack(195,249,1210,389),type(263,355,ref,39,1056,c.dim),
     ld(260,388,1340,388,c.edge,2),type(257,548,lead,124,578,red,'mono',730,'via-arrival'),
     end(1332,532,first.title,59,473,c.ink,'song',720)])
 }
 // 04. Put the actual condition before the ruler. Never synthesize an end.
 {
  const title=duration+'是'+t.subject+'用时，不是'+field+'。',start='起算时刻：另行核对';
  const note='逐格对照：一格代表 1 '+t.unit+'。先核实从何时起算，再向'+e.right+'核对'+field+'。';
  const unitW=1410/units.length,ruler=units.map((v,i)=>{
    const x=96+i*unitW,ink='#FFF5D9';
    return [rect(x,592,unitW+0.5,105,i%2?'#A62F21':red),ld(x,592,x,697,c.pale,1.8),
      ...Array.from({length:9},(_,j)=>ld(x+unitW*(j+1)/10,593,x+unitW*(j+1)/10,j===4?621:607,'#FFC9A9',1.4)),
      mid(x+unitW/2,676,v,44,unitW-11,ink,'mono',590)]
  });
  const art=[base(),corner(4),type(69,219,title,77,1452,c.ink,'song',730),
    g('whole-promise',[stack(75,269,1450,271),type(112,322,ref,27,891,c.dim),end(1484,323,lead,31,245,red,'mono',680),
      proof('quote-image',108,351,1374,160),ld(114,339,1487,339,c.edge)]),
    live(g('condition',[type(81,713,'从什么时候开始算？',54,1030,c.dim,'song',620),ld(78,752,1522,752,c.edge,2)])),
    g('read-window',[ruler,ld(96,733,1507,733,c.edge,1.9),type(92,819,start,43,740,c.ink,'hei',620),
      end(1508,819,truth,48,648,red,'hei',700)])];
  add(page('04',title,truth,art,{promise:[107,350,1375,162]}),atom('04',note,
   [topic({label:'先看完整条件'},row(title,[[lead,quote],['核对','从什么时候开始算？']])),
    topic({label:'一格是 1 '+t.unit,show:['read-window'],hide:['condition']},
      row(title,[[lead,quote],[t.subject+'用时',duration],['起算时刻','另行核对'],[field,status]]))],
   ['whole-promise','read-window']))
  across(3,carry('inspect','quote-meaning','quote-image',2170,true),'reframe','body','promise',ref+'中的原句',
    '把条件和时长一起放大，不拆掉前半句。',
    [base(dark),type(162,243,ref,38,937,white),end(1436,242,lead,37,260,c.pale,'mono',690),
     proof('via-arrival',158,294,1282,300)])
 }


 const sizes=cats.map((_,i)=>'pile-size-'+i);
 const cardArt=(r,j,isUnit,x,y,key)=>{
  const a=ticket(r,isUnit,j),{w,h,accent}=a;
  return g(key||a.key,[stack(0,0,w,h,a.paper),rect(0,0,8,h,accent),type(25,46,r.id,32,w*.47,accent,'mono',700),
    end(w-25,44,a.category,23,w*.42,accent,'hei',660),ld(25,64,w-25,64,c.edge,2),
    words(null,24,isUnit?139:119,r.title,isUnit?42:32,w-48,c.ink,'hei',680,2,1.15),
    words(null,24,isUnit?231:181,r.detail,isUnit?28:22,w-48,c.dim,'hei',490,2,1.2)],
   'translate('+x+' '+y+')');
 };
 const x0=80,xstep=500;
 const slots=perGroup.flatMap((pile,k)=>pile.map((r,n)=>cardArt(r,raw.indexOf(r),false,x0+xstep*k,294+250*n)));
 const brk=cats.map((_,i)=>'breakdown-'+i),all='breakdown-3',other=cats.map((_,i)=>i).filter(i=>i!==focus);
 // 05. A record may be the original docket without being the first item
 // handed in. In that case land on its stub, never on a still-hidden ticket.
 {
  const title='五条记录，分别到哪一步了？',point='按原来的顺序登记。只点出“'+label+'”的编号。';
  const art=[base(dark),corner(5,true),type(72,186,title,62,1042,white,'song',740),
     g('prior-id',[rect(1120,126,408,76,dark),end(1284,176,'刚查过',26,165,'#BED0C5'),end(1524,180,lead,35,218,c.pale,'mono',700)]),
     cats.map((name,k)=>{
       const x=x0+xstep*k;
       return g('category-'+k,[ld(x,220,x+438,220,k===focus?'#FEAB86':'#94A99B',2),
        type(x,269,name,35,315,k===focus?'#FFB797':white,'hei',670),
        end(x+438,266,String(perGroup[k].length)+' 条',26,86,white,'hei',610,sizes[k])])
     }),slots,
     g('seek',[type(82,660,'要找的是',29,312,'#B4C5BC'),type(79,748,label,60,425,c.pale,'song',720)]),
     ld(76,807,1526,807,'#76877C',1.5),
     raw.map((r,i)=>live(g('routed-'+i,[type(76,863,r.id,30,179,c.pale,'mono',700),
       type(289,861,r.detail,31,940,white,'hei',560),end(1524,861,'第 '+(i+1)+' 条，共 5 条',25,241,'#C6D2C5')]),i!==raw.length-1))];
  const steps=raw.map((r,i)=>topic({label:r.id+' · '+r.title,notes:r.detail,
    show:[...raw.slice(0,i+1).map(name),'routed-'+i]},row(r.id+'　'+r.title,
     [[cats[r.group],r.detail],['要找的类别',label],['已登记',raw.slice(0,i+1).map(z=>z.id).join('、')]])));
  const mark={promise:tracked?[80,294,438,224]:[1105,119,421,76],pair:[x0+xstep*focus-12,280,467,500]};
  const note='依次看编号、事项和原文。'+lead+'是刚才查过的单子，'+(tracked?'由它开始。':'排第 '+(raw.indexOf(first)+1)+' 个登记。');
  add(page('05',title,point,art,mark),atom('05',note,steps,
    ['prior-id','seek',name(first),...cats.map((_,i)=>'category-'+i),...raw.map((_,i)=>'routed-'+i)],
    {layouts:[{type:'ticket-bank',mode:'pile',cards:raw.map((r,j)=>ticket(r,false,j)),fixedKeys:sizes}]}));
  across(4,carry('insert','quote-image',tracked?name(first):'prior-id',2200),
   'match','promise','promise',lead+' 的原单',note,
   [base(),g('via-departure',[stack(219,189,1162,502),type(272,296,lead,69,418,red,'mono',710),
     end(1320,288,first.title,54,610,c.ink,'song',680),cutline(274,1321,346),
     type(271,635,ref,33,670,c.dim),end(1320,635,e.owner,33,316,c.dim),
     proof('via-arrival',272,383,1051,190)])])
 }
 // 06. First a physical count. Then pull the rest of the batch into a
 // reconciliation sheet, not a tiny second copy of the answer under a 2.
 {
  const title=label+'：'+chosen.length+' 条',point=chosen.map(r=>r.id).join('、')+'，各有一个编号。';
  const rows=[focus,other[1],other[0]],unitArt=chosen.map((r,i)=>cardArt(r,i,true,446+549*i,339));
  const echo=raw.map(r=>({key:'listed-'+r.id,source:'05',id:r.id,part:'title'}));
  const panels=rows.map((j,k)=>{
    const x=75+493*k;
    return g(brk[j],[stack(x,327,460,382,c.ivory),
      type(x+30,402,cats[j],42,276,c.ink,'hei',680),end(x+428,402,perGroup[j].length+' 条',38,124,red,'hei',695),
      ld(x+29,437,x+427,437,red,2.5),
      perGroup[j].map((r,pos)=>{
        const y=497+pos*123;
        return [pos===1&&cutline(x+31,x+428,y-42),type(x+29,y,r.id,26,403,c.dim,'mono',590),
          type(x+29,y+52,r.title,34,403,c.ink,'hei',680,'listed-'+r.id)]
      })])
  });
  const art=[base(red),corner(6,true),
    live(g('arrival',[g('unit-heading',[type(73,247,label,90,905,c.ivory,'song',730)]),
      type(64,596,String(chosen.length),314,265,c.ivory,'number',665,'class-total'),
      type(286,585,'条',62,121,c.ivory,'hei',665,'unit-category'),unitArt,
      g('unit-proof',[ld(75,754,1520,754,c.pale,2),
       type(77,827,'还要核对另外两类：'+cats[rows[1]]+'、'+cats[rows[2]]+'。',35,1417,white,'hei',620)])])),
    live(g('second-check',[type(74,234,'再查一类：'+cats[rows[1]],75,1425,white,'song',720),
     rect(1062,328,459,384,'#792619',{opacity:.38}),type(1095,433,'还没核对',33,325,c.pale),
     type(1095,570,cats[rows[2]],52,378,white,'hei',690)])),
    panels,
    g(all,[type(73,237,'三类合计',77,821,white,'song',720),
      end(1525,244,raw.length+' 条',94,333,c.ivory,'hei',735),
      ld(75,768,1520,768,c.pale,1.8),type(75,842,'按提交顺序',28,235,c.pale),
      end(1525,842,raw.map(r=>r.id).join('   /   '),32,1183,c.ivory,'mono',590)])];
  const steps=rows.map((k,i)=>{
    const group=rows.slice(0,i+1);
    const sub=group.map(j=>[cats[j]+' · '+perGroup[j].length+' 条',perGroup[j].map(r=>r.id+'　'+r.title).join('\n')]);
    const show=i===0?['arrival']:group.map(j=>brk[j]).concat(i===2?[all]:['second-check']);
    return topic({label:i===0?title:i===1?'再核对'+cats[k]:'三类合计 '+raw.length+' 条',
      notes:i===0?point:i===1?'另外核对'+perGroup[k].map(z=>z.id).join('、')+'。':'三类的编号加起来，这一批共 '+raw.length+' 条。',show},
      row(i===0?title:i===1?'再查一类：'+cats[k]:'三类合计 '+raw.length+' 条',
       i===0?chosen.map(r=>[r.id,r.title+'　'+r.detail]):sub))
  });
  add(page('06',title,point,art,{pair:[438,326,1087,335]}),
    atom('06','先清点“'+label+'”的原单，再把另外两类对回这五条记录。',steps,
      ['unit-heading','unit-category','unit-proof','second-check'],
      {echo,layouts:[{type:'ticket-bank',mode:'units',cards:chosen.map((r,i)=>ticket(r,true,i)),fixedKeys:['class-total',...brk,all]}]}));
  const payload=(r,opt)=>({id:r.id,category:cats[r.group],key:opt?unit(r):name(r)});
  across(5,{type:'count',durationMs:2680,category:label,records:raw.map(r=>payload(r,false)),units:chosen.map(r=>payload(r,true)),
     resultKey:'class-total',resultKeys:['unit-category','unit-proof','unit-heading'],sourceResultKeys:sizes,
     paperBg:red,stageBg:dark,mid:{x:800,y:451,width:506,gap:88,tilt:4}},
    'reframe','pair','pair',label+'的两个编号','从同一栏取出原单。保留编号，落下后才显示数量。',
    [base(dark),type(291,220,label,52,849,white,'song',700),chosen.map((r,i)=>cardArt(r,i,true,240+595*i,291))])
 }

 return {pages:deck,shows,cuts,boardCuts};
}
