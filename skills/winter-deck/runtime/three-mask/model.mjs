export function intersection(d){
 const need=(ok,msg)=>{if(!ok)throw Error(msg)},txt=(s,n=2000)=>typeof s==='string'&&s.trim().length>0&&s.length<=n,ident=x=>typeof x==='string'&&/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(x);
 for(const k of ['title','context','itemNoun','unit','passLabel','failLabel','method'])need(txt(d?.[k]),'缺少或超长字段：'+k);
 need(Array.isArray(d.sources)&&d.sources.length>0&&d.sources.length<=10,'需要真实、可追溯的来源');for(const s of d.sources){need(txt(s?.label,180)&&(txt(s.url,2500)!==txt(s.record,600)),'来源需要名称，以及网址或可核对的内部记录说明。');if(s.logoData!==undefined)need(typeof s.logoData==='string'&&s.logoData.length<=145000&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(s.logoData),'署名标识只许小型本地PNG');if(s.url!==undefined){const u=new URL(s.url);need(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password,'外部来源须为 HTTP(S)')}else need(txt(s.record,600),'请填写可核对的内部记录说明');}
 need(Array.isArray(d.items)&&d.items.length>=6&&d.items.length<=18,'此构图适用于 6–18 个明确编号的项目');need(Array.isArray(d.sets)&&d.sets.length===3,'需要三份名单');
 const visible=s=>s.normalize('NFC').replace(/[\s\u200b-\u200d\u2060]+/gu,'');
 need(visible(d.passLabel)!==visible(d.failLabel),'两种结果的字样必须能区分。');
 const known=new Set();for(const q of d.items){need(ident(q?.id)&&txt(q.label,100)&&!known.has(q.id)&&(!('short'in q)||txt(q.short,30)),'项目 ID 不可重复，须有名称');known.add(q.id)}
 const keys=new Set(),ss=d.sets.map(q=>{need(ident(q?.id)&&!keys.has(q.id)&&txt(q.label,110)&&(!('short'in q)||txt(q.short,35))&&Array.isArray(q.members),'名单需要独立 ID、名称与记录');keys.add(q.id);const ids=new Set(q.members);need(ids.size===q.members.length&&q.members.every(id=>known.has(id)),'名单含重复项或未知项目，不能自动补洞');return ids});
 need(new Set(d.sets.map(x=>visible(x.label))).size===3,'三份名单的名称需要有区别。');
 const items=d.items.map(q=>{const flags=ss.map(s=>s.has(q.id));return {...q,flags,count:flags.filter(Boolean).length,missing:d.sets.filter((_,i)=>!flags[i]).map(s=>s.id)};});
 const all=items.filter(q=>q.count===3).map(q=>q.id),near=items.filter(q=>q.count===2).map(q=>q.id);
 need(all.length>0&&near.length>0,'此样式需要至少一项共同项以及一项恰差一份的记录；否则改用清单或简单矩阵');need(near.includes(d.focus),'默认焦点须是恰好缺一份的项目');
 return {items,all,near,membershipCount:ss.reduce((n,s)=>n+s.size,0),sizes:ss.map(s=>s.size)};
}
