export function amounts(d){
 const need=(v,m)=>{if(!v)throw Error(m)},eq=(x,y)=>Number.isSafeInteger(x)&&Number.isSafeInteger(y)?x===y:Math.abs(x-y)<=4*Number.EPSILON*Math.max(Math.abs(x),Math.abs(y));
 for(const k of ['title','context','part','rest','whole','rateLabel','unit','sourceName','method'])need(typeof d?.[k]==='string'&&d[k].trim()&&d[k].length<=1600,'缺少或超长字段：'+k);
 if(d.sourceUrl!==undefined){need(typeof d.sourceUrl==='string'&&d.sourceUrl.trim().length>0,'来源网址不能为空');const url=new URL(d.sourceUrl);need(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password,'来源网址须为 HTTP(S)');}
 need(Number.isFinite(d.factor)&&d.factor>0&&Number.isInteger(d.decimals)&&d.decimals>=0&&d.decimals<=5,'显示单位换算或精度无效');
 need(Array.isArray(d.groups)&&d.groups.length===2&&new Set(d.groups.map(r=>r?.id)).size===2,'需要两个不重复的组');
 for(const r of d.groups)need(r&&typeof r.id==='string'&&/^[a-zA-Z][\w-]{0,35}$/.test(r.id)&&typeof r.label==='string'&&r.label.trim()&&Number.isFinite(r.total)&&r.total>0&&Number.isFinite(r.part)&&r.part>=0&&r.part<=r.total,'每组要有名称、正分母、以及0至分母之间的分子');
 const visible=x=>x.normalize('NFC').replace(/[\s\u200b-\u200d\u2060]+/gu,'');
 need(d.groups.every(g=>visible(g.label))&&visible(d.groups[0].label)!==visible(d.groups[1].label),'两组的显示名称不能相同或仅有空格差异');
 const sum=k=>d.groups.reduce((a,r)=>a+r[k],0),total=sum('total'),part=sum('part'),rest=total-part,rates=d.groups.map(r=>r.part/r.total);
 need(Number.isFinite(total)&&Number.isFinite(total*d.factor)&&Number.isFinite(d.checkTotal)&&Number.isFinite(d.checkPart)&&eq(total,d.checkTotal)&&eq(part,d.checkPart),'两组分项与校验总量不符');
 need(d.groups.every(g=>g.total/total>0&&g.total/total<1&&(g.part===0||g.part/g.total>0)),'两组量级差超过可表示范围，请改用原数表');
 // A positive quantity must not disappear into a displayed 0 (e.g. 0 ÷ 0 = 84%).
 need(d.groups.every(g=>[g.total,g.part].every(x=>x===0||x*d.factor>=.5/10**d.decimals)),'显示精度会把正数写成 0，请增加 decimals 或改用更小的显示单位');
 const rate=part/total,naive=(rates[0]+rates[1])/2,weights=d.groups.map(r=>r.total/total);
 const delta=(weights[0]-.5)*(rates[0]-rates[1]);
 const sameRatio=eq(rates[0],rates[1]),sameWeight=eq(weights[0],weights[1]);
 // Add precision only when showing the agreed number of decimals would
 // merge unlike rates, or turn a nonzero / incomplete rate into 0 / 100.
 const points=[...rates,naive,rate];let digits=2;
 const formats=[];
 const fixed=(x,n)=>(formats[n]??=new Intl.NumberFormat('en-US',{minimumFractionDigits:n,maximumFractionDigits:n,useGrouping:false})).format(Number((x*100).toPrecision(15)));
 const rounded=(x,n)=>+fixed(x,n);
 const conflict=n=>points.some((x,i)=>{const s=rounded(x,n);return x>0&&s===0||x<1&&s===100||
   points.some((y,j)=>i<j&&!eq(x,y)&&s===rounded(y,n))});
 while(digits<5&&conflict(digits))digits++;
 const percent=(x,n=digits)=>{
   const s=fixed(x,n);
   if(+s===0&&x>0)return '＜'+(10**-n).toFixed(n);
   if(+s===100&&x<1)return '＞'+(100-10**-n).toFixed(n);
   return s;
 };
 const tiny=!sameRatio&&percent(rates[0])===percent(rates[1]);
 const show=x=>(x*d.factor).toLocaleString('zh-CN',{minimumFractionDigits:d.decimals,maximumFractionDigits:d.decimals});
 const exact=x=>eq(x*d.factor,Number(show(x).replace(/,/g,'')));
 const count=x=>(exact(x)?'':'≈')+show(x);
 const precise=x=>(x*d.factor).toLocaleString('zh-CN',{maximumSignificantDigits:15,minimumFractionDigits:d.decimals});
 const converted=[total,part,...d.groups.flatMap(g=>[g.part,g.total])].every(exact);
 return{total,part,rest,rate,naive,rates,weights,sameRatio,sameWeight,delta:sameRatio||sameWeight?0:delta,
   digits,percent,count,precise,tiny,converted};

}
