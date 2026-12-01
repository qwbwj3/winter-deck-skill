export function amounts(d){
 const need=(v,m)=>{if(!v)throw Error(m)},eq=(x,y)=>Math.abs(x-y)<=1e-9*Math.max(1,Math.abs(x),Math.abs(y));
 for(const k of ['title','context','part','rest','whole','rateLabel','unit','sourceName','method'])need(typeof d?.[k]==='string'&&d[k].trim()&&d[k].length<=1600,'缺少或超长字段：'+k);
 if(d.sourceUrl!==undefined){need(typeof d.sourceUrl==='string'&&d.sourceUrl.trim().length>0,'来源网址不能为空');const url=new URL(d.sourceUrl);need(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password,'来源网址须为 HTTP(S)');}
 need(Number.isFinite(d.factor)&&d.factor>0&&Number.isInteger(d.decimals)&&d.decimals>=0&&d.decimals<=5,'显示单位换算或精度无效');
 need(Array.isArray(d.groups)&&d.groups.length===2&&new Set(d.groups.map(r=>r?.id)).size===2,'需要两个不重复的组');
 for(const r of d.groups)need(r&&typeof r.id==='string'&&/^[a-zA-Z][\w-]{0,35}$/.test(r.id)&&typeof r.label==='string'&&r.label.trim()&&Number.isFinite(r.total)&&r.total>0&&Number.isFinite(r.part)&&r.part>=0&&r.part<=r.total,'每组要有名称、正分母、以及0至分母之间的分子');
 const sum=k=>d.groups.reduce((a,r)=>a+r[k],0),total=sum('total'),part=sum('part'),rest=total-part,rates=d.groups.map(r=>r.part/r.total);
 need(Number.isFinite(total)&&Number.isFinite(total*d.factor)&&Number.isFinite(d.checkTotal)&&Number.isFinite(d.checkPart)&&eq(total,d.checkTotal)&&eq(part,d.checkPart),'两组分项与校验总量不符');
 return{total,part,rest,rate:part/total,naive:(rates[0]+rates[1])/2,rates,weights:d.groups.map(r=>r.total/total)};
}
