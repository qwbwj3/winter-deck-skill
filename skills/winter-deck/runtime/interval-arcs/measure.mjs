export function measure(d){
 const need=(cond,m)=>{if(!cond)throw Error(m)};
 for(const key of ['title','context','noun','unit','zone','origin','sourceName','method'])need(typeof d?.[key]==='string'&&d[key].trim(),'缺少 '+key);
 need(/^\d\d:\d\d:\d\d$/.test(d.origin),'时钟原点需要 HH:MM:SS');const [h,m,s]=d.origin.split(':').map(Number);need(h<24&&m<60&&s<60,'时钟原点超出范围');
 if(d.sourceUrl!==undefined){need(typeof d.sourceUrl==='string'&&d.sourceUrl.trim().length>0,'来源地址不可为空');const url=new URL(d.sourceUrl);need(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password,'原始来源需要 http(s)');}
 need(Array.isArray(d.rows)&&d.rows.length>=2&&d.rows.length<=24,'样式适用于2–24条区间；超出请先按业务范围限定');
 need(d.rows.every(r=>r&&/^[A-Za-z][\w-]{0,23}$/.test(r.id)&&typeof r.label==='string'&&r.label.trim()&&Number.isSafeInteger(r.start)&&Number.isSafeInteger(r.end)&&r.start>=0&&r.end>r.start&&r.end<604800),'每条区间须有唯一编号、标签和七日内的正秒长');
 need(new Set(d.rows.map(r=>r.id)).size===d.rows.length&&Math.min(...d.rows.map(r=>r.start))===0,'编号不可重复，原点须为最早开始');
 const times=[...new Set(d.rows.flatMap(r=>[r.start,r.end]))].sort((a,b)=>a-b);
 const segments=times.slice(0,-1).map((a,i)=>({start:a,end:times[i+1],ids:d.rows.filter(r=>r.start<=a&&r.end>a).map(r=>r.id)}));
 const peak=Math.max(...segments.map(t=>t.ids.length)),first=segments.find(t=>t.ids.length===peak),last=segments.at(-1),span=times.at(-1),sum=d.rows.reduce((n,r)=>n+r.end-r.start,0);
 need(segments.reduce((v,x)=>v+(x.end-x.start)*x.ids.length,0)===sum,'截面数量的时间积分与原始时长不符');
 return {span,sum,peak,peakStart:first.start,peakEnd:first.end,peakAt:(first.start+first.end)/2,peakIds:first.ids,tailStart:last.start,tailEnd:span,tailAt:(last.start+span)/2,tailIds:last.ids,lastIds:d.rows.filter(r=>r.end===span).map(r=>r.id),segments};
}
