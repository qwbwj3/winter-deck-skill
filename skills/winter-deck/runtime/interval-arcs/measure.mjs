export function measure(d){
 const need=(cond,m)=>{if(!cond)throw Error(m)};
 for(const key of ['title','context','noun','unit','zone','origin','sourceName','method'])need(typeof d?.[key]==='string'&&d[key].trim(),'缺少 '+key);
 need(/^\d\d:\d\d:\d\d$/.test(d.origin),'时钟原点需要 HH:MM:SS');const [h,m,s]=d.origin.split(':').map(Number);need(h<24&&m<60&&s<60,'时钟原点超出范围');
 if(d.sourceUrl!==undefined){need(typeof d.sourceUrl==='string'&&d.sourceUrl.trim().length>0,'来源地址不可为空');const url=new URL(d.sourceUrl);need(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password,'原始来源需要 http(s)');}
 need(Array.isArray(d.rows)&&d.rows.length>=2&&d.rows.length<=24,'样式适用于2–24条区间；超出请先按业务范围限定');
 need(d.rows.every(r=>r&&typeof r.id==='string'&&/^[A-Za-z][\w-]{0,23}$/.test(r.id)&&typeof r.label==='string'&&r.label.trim()&&Number.isSafeInteger(r.start)&&Number.isSafeInteger(r.end)&&r.start>=0&&r.end>r.start&&r.end<604800),'每条区间须有唯一编号、标签和七日内的正秒长');
 need(new Set(d.rows.map(r=>r.id)).size===d.rows.length&&Math.min(...d.rows.map(r=>r.start))===0,'编号不可重复，原点须为最早开始');
 const times=[...new Set(d.rows.flatMap(r=>[r.start,r.end]))].sort((a,b)=>a-b);
 const segments=times.slice(0,-1).map((a,i)=>({start:a,end:times[i+1],ids:d.rows.filter(r=>r.start<=a&&r.end>a).map(r=>r.id)}));
 // A record is not a person, shop or device. A distinct-object question
 // needs an explicit business key for EVERY row, never a label heuristic.
 const grouped=d.entity!==undefined;
 const text=(s,n)=>typeof s==='string'&&s===s.trim()&&s.length>0&&[...s].length<=n;
 need(d.peakTitle===undefined||text(d.peakTitle,38),'高峰标题请用不超过 38 字的短句');
 if(grouped){
  need(text(d.entity?.noun,12)&&text(d.entity?.unit,6),'请写明按什么对象去重以及它的单位');
  need(d.rows.every(r=>text(r.entityId,64)&&text(r.entityLabel,36)),'按对象计数时，每条记录都要有对象编号和名称');
  const keys=new Map(),names=new Map();
  for(const r of d.rows){
   const id=r.entityId.normalize('NFC'),name=r.entityLabel.normalize('NFC');
   need((keys.get(id)??name)===name&&(names.get(name)??id)===id,'同一对象的编号和名称需一一对应');
   keys.set(id,name);names.set(name,id);
  }
 }else need(d.rows.every(r=>r.entityId===undefined&&r.entityLabel===undefined),'有对象编号，请补充 entity 计数口径；不要把场次当对象数');
 const byId=new Map(d.rows.map(r=>[r.id,r]));
 const count=ids=>grouped?new Set(ids.map(id=>byId.get(id).entityId.normalize('NFC'))).size:ids.length;
 for(const t of segments)t.count=count(t.ids);
 const peak=Math.max(...segments.map(t=>t.count)),peaks=segments.filter(t=>t.count===peak);
 // A change of members is a new inspection stop, but it does not
 // interrupt a continuous period at maximum load.
 const peakWindows=[];
 for(const event of peaks){
  const old=peakWindows.at(-1);
  if(old&&old.end===event.start)old.end=event.end;
  else peakWindows.push({start:event.start,end:event.end})
 }
 const first=peaks[0],last=segments.at(-1),span=times.at(-1),sum=d.rows.reduce((n,r)=>n+r.end-r.start,0);
 need(segments.reduce((v,x)=>v+(x.end-x.start)*x.ids.length,0)===sum,'截面数量的时间积分与原始时长不符');
 return {span,sum,peak,peaks,peakWindows,grouped,peakStart:first.start,peakEnd:first.end,peakAt:(first.start+first.end)/2,peakIds:first.ids,tailStart:last.start,tailEnd:span,tailAt:(last.start+span)/2,tailIds:last.ids,lastIds:d.rows.filter(r=>r.end===span).map(r=>r.id),segments};
}
