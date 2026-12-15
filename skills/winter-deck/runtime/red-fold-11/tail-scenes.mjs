import {c,rect,ld,path,dot,g,pic,pad,type,end,mid,words,base,stamp,stack,cutline,tick,page,stage,topic,atom,live} from './type.mjs';

// The three input records, signed evidence and final ledger share the same data.
// A forward shot may pose a question. It must not answer a later stop.
export function back(input,shared,p){
 const {rules:q,check:b,closing:closing}=input,series=shared.series;
 const {records:rec,columns:cols,sheetTitle,sourceTag}=p;
 const [r0,r1,r2]=rec,[column,who,date]=cols;
 const {ink,dark,dim,paper,red,ivory,edge,pale}=c;
 const deck=[],shows=[],cuts=[],boardCuts=[];
 const add=(v,s)=>{
  const art=[];
  if(v.id==='08'&&b.quoteImage)art.push({key:'case-original',title:b.sourceTag,text:b.quote});
  if(v.id==='10'){
   if(r1.quoteImage)art.push({key:'verb-original',title:label(r1),text:r1.quote});
   if(r0.quoteImage)art.push({key:'comparison',title:label(r0),text:r0.quote});
  }
  if(art.length)s.sources=art;
  deck.push(v);if(v.id!=='07')s.protect.push('running-head');shows.push(s)
 };
 const intro=(i,tag,night=false)=>stamp(i,series,tag,night);
 const notes=(i,fallback)=>input.notes?.[i-7]||fallback;
 const cut=(i,note)=>{const ends={from:pad(i),to:pad(i+1)};cuts.push({...ends,type:'cut'});boardCuts.push({...ends,kind:'cut',note})};
 const carry=(i,style,source,target,ms,kind,fromMark,toMark,subject,note,art,proof)=>{
   const from=pad(i),to=pad(i+1);
   cuts.push({from,to,type:'carry',style,source,target,durationMs:ms,via:{source:'via-arrival',target:style==='inspect'?'via-departure':'via-arrival'},...(proof?{proof}:{})});
   boardCuts.push({from,to,kind,fromMark,toMark,subject,note,mid:{nodes:art.flat(8).filter(Boolean)}});
 };
 const display=(r,x,y,w,h,size,showSource=false)=>{
   const text=r.quote;
   if(!r.quoteImage)return words(null,x,y+h*.5+size*.28,text,size,w,ink,'song',670,text.length>54?4:3,1.2);
   // A scan can be a crop. Preserve the signed transcription beside it.
   if(showSource)return [pic(x,y,w*.37,h,r.quoteImage),
      words(null,x+w*.401,y+h*.5+size*.23,text,size,w*.58,ink,'song',660,4,1.19)];
   return pic(x,y,w,h,r.quoteImage)
 };
 const label=r=>r.id+' · '+r.subject;
 // 07. Bind the four rules to a ruled pad. Keep the last sentence intact:
 // a guard by itself would drop the instruction for an unknown date.
 cut(6,'五条记录核对完，换到交接规则。');
 {
  const head=q.headline,items=q.lines;
  const lines=items.map(({tag,text},i)=>{
    const y=163+i*145;
    return [
     ld(639,y-24,1480,y-24,i===3?red:edge,i===3?2:1.4),
     type(645,y+54,pad(i+1),24,63,i===3?red:dim,'mono',600),
     type(718,y+54,tag,30,136,i===3?red:dim,'hei',650),
     words(i===3?'owner-rule':null,880,y+55,text,36,594,i===3?red:ink,'hei',i===3?685:590,2,1.38)]
  });
  const art=[base(),rect(0,0,560,900,dark),ld(561,0,561,900,'#324D42',7),
    rect(568,0,10,900,'#AD9F83',{opacity:.24}),rect(584,0,3,900,'#9F9173',{opacity:.27}),
    g('byline',[rect(73,55,9,29,'#FF987F'),type(104,81,series,25,409,paper),ld(73,109,505,109,'#94A297',2),
     end(1492,82,'07 / 11',24,122,dim,'mono',600)]),
    words('head',72,313,head,head.length<=9?54:62,432,paper,'song',730,4,1.2),
    words('intro',75,604,q.intro,29,421,'#D1DBCF','hei',500,5,1.51),
    type(118,819,'点「材料」查看完整规则',25,380,pale),path('M72 798h26v24H72ZM79 792h26v24','none',{stroke:pale,'stroke-width':2}),
    g('first-instruction',lines[0]),g('format-instruction',[lines[1],lines[2]]),
    g('check-instruction',[lines[3],ld(640,720,1480,720,red,2),
      words(null,644,800,q.foot,32,838,ink,'song',650,2,1.32)]),
    g('next-lines',[1,2,3].flatMap(i=>[ld(639,139+i*145,1480,139+i*145,edge),ld(882,221+i*145,1480,221+i*145,'#DACFB7',1.2)]))];
  // Avoid false blank rules behind an arriving sentence, in print as well as live.
  art[art.length-1]=live(art.at(-1));
  const copy=items.map((l,i)=>(i+1)+'. '+l.tag+'：'+l.text).join('\n')+'\n'+q.foot;
  const steps=[1,3,4].map((n,i)=>{
    const rows=items.slice(0,n).map(l=>[l.tag,l.text]);
    if(i===2)rows.push(['提醒',q.foot]);
    return topic({label:i===1?items[1].tag+'、'+items[2].tag:items[n-1].tag,
      notes:i===1?items[1].text+items[2].text:items[n-1].text,
      ...(i?{show:i===2?['format-instruction','check-instruction']:['format-instruction'],hide:['next-lines']}:{} )},stage(head,rows))
  });
  add(page('07',head,q.intro,art,{rule:[868,583,625,120]}),atom('07',notes(7,q.intro),steps,
    ['byline','first-instruction','format-instruction','check-instruction'],{material:{label:'复制四条规则',text:copy}}))
 }

 // 08. Neither the intermediate shot nor the first stop contains the verdict.
 {
  const title=b.title,sheet=b.sourceTag;
  const art=[base(dark),intro(8,sheet,true),type(72,220,title,74,1449,paper,'song',735),
    stack(75,280,1450,235),rect(75,280,11,235,red),
    g('case-original',[display(b,125,304,1343,186,57,true)]),
    ld(74,589,711,589,'#759788',2),ld(777,589,1524,589,'#F9A682',2.5),
    g('known',[type(77,644,b.leftLabel,33,581,'#B7D4C9'),type(76,749,b.who,63,613,ivory,'hei',700),
      type(78,831,b.leftNote,28,604,'#C4D7CD','hei',500)]),
    type(779,645,b.rightLabel,33,721,pale,'hei',650,'not-assigned'),
    live(g('question',[type(779,753,'谁接手？',65,702,ivory,'song',710),ld(780,801,1520,801,'#84988A',1.5)])),
    g('unclaimed-answer',[words(null,775,764,b.answer,58,747,pale,'hei',710,2,1.16)])];
  const head=[[sheet,b.quote],[b.leftLabel,b.who+' · '+b.leftNote]];
  const steps=[
   topic({label:b.leftLabel+'和'+b.rightLabel,notes:'先请大家指出谁说了这句话，再问谁接了这个任务。'},stage(title,[...head,[b.rightLabel,'谁接手？']])),
   topic({label:'核对原句',show:['unclaimed-answer'],hide:['question'],notes:b.answer},stage(title,[...head,[b.rightLabel,b.answer]]))];
  add(page('08',title,b.answer,art,{question:[760,580,762,92]}),atom('08',
   notes(8,'只根据这一条发言判断。区分发言人和接手人。'),steps,
   ['case-original','known','not-assigned','unclaimed-answer']));
  carry(7,'inspect','owner-rule','not-assigned',2010,'reframe','rule','question',q.guard,
    '用问题带出下一条原话。观众先答，不提前揭晓。',
    [base(),stack(222,213,1156,470),
     words('via-arrival',295,356,q.lines[3].text,53,995,red,'song',700,2),
     cutline(294,1294,463),type(295,588,b.leftLabel,50,424,ink),
     path('M766 547h74m-18-15 18 15-18 15','none',{stroke:dim,'stroke-width':4}),
     type(876,588,b.rightLabel,50,406,ink,'hei',690,'via-departure')])
 }
 // 09. Record IDs and topics are given, all three decision columns are blank.
 // The exercise packet contains original quotes only, never the solution.
 cut(8,'换一份材料，先自行整理。');
 {
  const timer=pad(p.minutes)+':00',guide='打开「材料」，按原话填完三行，另列一个要追问的问题。';
  const notes9='留 '+p.minutes+' 分钟，按 H 或点「材料」打开三条原话。先分清谁接下了哪件事，最后核对期限。';
  const exercises=rec.map(r=>r.id+'　'+r.subject+'\n'+r.quote).join('\n\n');
  const text=sheetTitle+'\n'+sourceTag+'\n\n'+exercises+'\n\n请交出三行：编号｜'+cols[0]+'｜事项｜'+who+'｜'+date+'。另列一项需要追问的问题。';
  const art=[base(),intro(9,sourceTag),type(72,223,sheetTitle,70,1060,ink,'song',725),
   g('time',[end(1216,202,'练习用时',27,162,dim),end(1527,229,timer,75,289,red,'mono',700)]),
   type(76,298,guide,32,1435,dim,'hei',540),
   stack(76,365,1447,434,ivory),
   g('field-headings',[rect(76,365,1447,74,ink),
     type(110,414,'编号',28,120,paper),type(301,414,'事项',28,342,paper),
     type(715,414,column,28,189,paper),type(967,414,who,28,229,paper),type(1262,414,date,28,225,paper)]),
   rec.map((r,i)=>{
     const y=439+i*120;
     return g('entry-'+i,[i===1&&rect(76,y,1447,120,'#F9E7CF'),i>0&&ld(76,y,1523,y,edge),
       type(109,y+73,r.id,34,161,i===1?red:ink,'mono',680),
       type(301,y+73,r.subject,35,373,ink,'hei',635),ld(715,y+77,912,y+77,c.soft,1.9),
       ld(967,y+77,1194,y+77,i===1?red:c.soft,i===1?4:1.9,i===1?'owner-slot':null),
       ld(1262,y+77,1491,y+77,c.soft,1.9)])
   }),type(76,873,p.headline,26,675,dim,'hei',590),end(1524,872,'H　打开材料',24,422,dim,'hei',540)];
  const reading=stage(sheetTitle,[['练习',p.minutes+' 分钟 · '+guide],...rec.map(r=>[r.id,r.subject]),['填写',cols.join('、')]]);
  add(page('09',sheetTitle,guide,art,{'blank-owner':[950,572,261,92]}),
    atom('09',notes(9,notes9),[topic({label:p.headline},reading)],['entry-0','entry-1','entry-2','time','field-headings'],
      {material:{label:'复制练习材料',text}}))
 }

 // 10. Move a blank rule, read the signed promise, only then write its owner.
 {
  const title=p.reviewTitle,task=r1.task,due=date+'：'+r1.due;
  const note='请在 '+r1.id+' 找到“'+task+'”和说话人的署名。把 '+r1.owner+' 填进这一行。';
  const art=[base(),intro(10,sourceTag),type(72,222,title,73,1446,ink,'song',730),
    stack(75,276,862,340),g('proof',[type(113,348,r1.id,42,200,red,'mono',700),
      type(354,340,'原话',26,240,dim),end(897,341,r1.type,28,265,dim),ld(112,371,897,371,edge,2),
      g('verb-original',[display(r1,109,388,786,208,47,true)])]),
    g('assignment',[rect(975,276,550,340,dark),type(1011,342,who,30,457,'#B5D7C9'),
      type(1009,439,r1.owner,64,475,c.ivory,'hei',700,'verified-owner'),ld(1011,459,1482,459,'#FC9776',3.5),
      type(1010,523,task,35,479,paper,'hei',615),type(1010,586,due,31,482,pale,'hei',560)]),
    g('comparison',[ld(76,686,1525,686,c.soft,2),
      type(78,753,r0.id,29,166,c.dim,'mono',680),
      type(290,752,r0.type,28,385,c.dim),
      r0.quoteImage?[pic(77,765,262,112,r0.quoteImage),
         words(null,358,830,r0.excerpt||r0.quote,31,397,c.dim,'song',640,2,1.23)]:
        words(null,77,832,r0.excerpt||r0.quote,36,675,c.dim,'song',630,2,1.22),
      ld(793,730,793,852,c.edge,2)]),
    words('contrast',853,810,p.contrast,47,658,red,'hei',690,2,1.23)];
  const reading=stage(title,[[r1.id,r1.quote],[who,r1.owner],['事项',r1.task],[date,r1.due],[r0.id,r0.quote],['核对',p.contrast]]);
  add(page('10',title,p.contrast,art,{owner:[995,351,502,120]}),
    atom('10',notes(10,note),[topic({label:title},reading)],['proof','assignment','comparison','contrast']));
  carry(9,'write','owner-slot','verified-owner',Math.min(5300,2370+Array.from(r1.quote).length*47),'reframe','blank-owner','owner',r1.id+' 的'+who,note,
   [base(),stack(163,150,1274,592),
    type(221,249,r1.id,49,251,red,'mono',680),type(503,246,r1.subject,43,822,ink,'hei',630),
    ld(221,287,1381,287,c.edge,2),
    words(null,221,428,r1.quote,53,1140,ink,'song',700,r1.quote.length>54?4:3,1.21),
    type(221,655,who,36,398,dim),ld(662,659,1382,659,red,4,'via-arrival')],'verb-original')
 }

 // 11. Do not turn “未说明” into a date when the author asked for a blank
 // date column. In legacy briefs it remains a marginal note, outside the grid.
 {
  const title=closing.title,blank=/留空|空着|不填/u.test(q.lines[3].text+' '+closing.subtitle);
  const empty=r=>blank&&/^未(?:说明|注明|提供)$/.test(r.due),missing=rec.filter(empty);
  const foot=missing.map(r=>r.id+' '+date+'：'+r.due).join('；');
  const art=[base(),intro(11,sourceTag),type(71,204,title,74,1449,ink,'song',730),
    type(76,275,closing.subtitle,32,1440,dim,'hei',540),
    stack(76,329,1447,405),g('field-headings',[rect(76,329,1447,78,ink),
      type(107,381,'编号',28,140,paper),type(293,381,'事项',28,350,paper),
      type(785,381,column,28,191,paper),type(1024,381,who,28,223,paper),type(1308,381,date,28,191,paper)]),
    rec.map((r,i)=>{
      const y=407+109*i,tone=i===1?red:ink;
      return g('line-'+i,[i===1&&rect(76,y,1447,109,'#F8E1C7'),i===1&&rect(76,y,8,109,red),i!==0&&ld(76,y,1523,y,edge),
        type(107,y+67,r.id,33,163,tone,'mono',670),type(293,y+67,r.task,33,451,ink,'hei',610),
        type(785,y+67,r.type,31,213,ink,'hei',565),
        type(1024,y+67,r.owner,i===1?41:32,250,tone,'hei',i===1?730:575,i===1?'ledger-owner':null),
        empty(r)?ld(1308,y+72,1497,y+72,c.soft,2):type(1308,y+67,r.due,32,195,dim,'hei',600)])
    }),
    g('follow-up',[type(76,838,'待追问',28,125,red),type(231,840,closing.ask,39,foot?925:1283,ink,'song',710),
      ...(missing.length?[ld(1189,780,1189,856,edge,2),words(null,1220,817,missing.map(r=>r.id+' '+date+'留空').join('；'),22,301,dim,'hei',530,2),
        end(1521,860,missing.map(r=>r.due).join('、'),24,301,red,'hei',600)]:[])])];
  const reading=stage(title,[...rec.map(r=>[r.id+' · '+r.type,r.task+'。'+who+'：'+r.owner+'。'+date+'：'+r.due+(empty(r)?'（日期栏留空）':'')]),['待追问',closing.ask]]);
  add(page('11',title,closing.subtitle,art,{row2:[1011,529,275,86]}),atom('11',
    notes(11,closing.ask+(foot?'　'+foot+'。':'')),[topic({label:title},reading)],
    ['line-0','line-1','line-2','field-headings','follow-up']));
  carry(10,'match','verified-owner','ledger-owner',1900,'match','owner','row2',r1.owner,
   r1.id+' 的'+who+'与上一页一致。',[base(),stack(164,270,1272,361),
     type(223,372,r1.id,45,263,red,'mono',690),type(503,371,r1.task,46,863,ink,'hei',630),
     cutline(222,1379,418),type(223,550,who,39,380,dim),type(656,555,r1.owner,77,712,red,'hei',710,'via-arrival')])
 }
 return {pages:deck,shows,cuts,boardCuts};
}
