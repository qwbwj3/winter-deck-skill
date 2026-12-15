// Data, unit and narrator bindings are shared between the browser and CLI.
// No DOM or external package is required. Keep the function self-contained.
export function coverModel(data, headline, loc='作品展'){
  const need=(v,why)=>{if(!v)throw Error(loc+'：'+why)};
  const dict=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  const ok=(x,n=42)=>typeof x==='string'&&x.trim()&&[...x].length<=n;
  const fields=(v,list)=>{need(dict(v),'需要对象');for(const k of Object.keys(v))need(list.includes(k),'未知字段 '+k)};
  fields(data,['measure','unit','counter','scope','source','items','rule','theme','focusTitle','depthTitle','byline','scale','labels','digits','resultUnit']);
  const d=data,u=d.unit,m=d.measure,c=d.counter;
  need(ok(headline,54)&&ok(u,8)&&ok(m,12)&&ok(c,4),'请填写标题、指标、单位与量词');
  need(ok(d.scope,80)&&ok(d.source,1400),'请填写范围与来源');
  const n=d.items?.length;
  need(Array.isArray(d.items)&&n>=3&&n<=32,'每页使用 3–32 件作品。过多请拆成多页。');
  for(const key of ['focusTitle','depthTitle','byline'])if(d[key]!==undefined)need(ok(d[key],36),'短题过长或为空：'+key);
  if(d.scale!==undefined)need(Number.isFinite(d.scale)&&d.scale>0,'刻度间距须为正数');
  const rule=d.rule;fields(rule,['top','ids','ties','order']);
  need(('top'in rule)!==('ids'in rule),'突出规则需二选一：top 或 ids');
  need(!('order'in rule)||['rank','input'].includes(rule.order),'顺序只能是 rank / input');
  need(!('ties'in rule)||('top'in rule&&['input','include'].includes(rule.ties)),'并列策略须为 input 或 include');
  const palette={bg:'#0b0c10',hot:'#ffbc67',cold:'#a9cde7',ink:'#f7f1e5',...(d.theme||{})};
  fields(palette,['bg','hot','cold','ink']);
  need(d.theme===undefined||dict(d.theme),'主题需为对象');
  need(Object.values(palette).every(v=>/^#[a-f0-9]{6}$/i.test(v)),'主题色使用六位十六进制颜色');
  const digits=d.digits??0;
  need(Number.isInteger(digits)&&digits>=0&&digits<=3,'小数位数须为 0–3');
  const z=10**digits,ids=new Set(),format=new Intl.NumberFormat('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});
  const entries=d.items.map((item,i)=>{
    fields(item,['id','name','date','value','cover']);
    const {id,name,date,value,cover}=item;
    need(/^[a-zA-Z0-9][a-zA-Z0-9_\-]{0,47}$/.test(id)&&typeof id==='string'&&!ids.has(id),'第 '+(i+1)+' 条缺少唯一的 id');
    ids.add(id);
    need(ok(name,34),'第 '+(i+1)+' 条名称须为 1–34 字');
    need(date===undefined||ok(date,24),'日期或批次须为简短文字');
    need(typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=1e12&&Math.abs(value*z-Math.round(value*z))<1e-5,'第 '+(i+1)+' 条数据无效：需要 0 至一万亿、与 digits 一致的数。缺测请勿填 0。');
    need(typeof cover==='string'&&cover.length<7*1024*1024&&/^data:image\/(?:webp|png|jpeg);base64,[a-zA-Z0-9+/]{12,}={0,2}$/.test(cover),'第 '+(i+1)+' 条缺少有效的内嵌封面。请使用 cover-space.mjs 打包本地图片。');
    return {id,name,date,value,units:Math.round(value*z),index:i,display:format.format(value)};
  });
  const ranked=entries.slice().sort((a,b)=>b.units-a.units||a.index-b.index);
  let selected,ambiguous=false;
  if('top'in rule){
    need(Number.isInteger(rule.top)&&rule.top>0&&rule.top<n,'top 必须留出另一组');
    const v=ranked[rule.top-1].units;
    ambiguous=ranked[rule.top].units===v&&rule.ties!=='include';
    selected=new Set((rule.ties==='include'?ranked.filter(t=>t.units>=v):ranked.slice(0,rule.top)).map(t=>t.id));
  }else{
    need(Array.isArray(rule.ids)&&rule.ids.length&&rule.ids.every(x=>ids.has(x))&&new Set(rule.ids).size===rule.ids.length,'ids 需要有效且不重复的作品编号');
    selected=new Set(rule.ids);
  }
  need(selected.size<n,'两组都需要作品；若全部并列，可指定 ids 或 ties:"input"');
  const order=rule.order==='input'?entries:ranked;
  const group=[order.filter(x=>selected.has(x.id)),order.filter(x=>!selected.has(x.id))];
  const [a,b]=group.map(v=>v.length),sums=group.map(v=>v.reduce((s,t)=>s+t.units,0));
  need(Number.isSafeInteger(sums[0]+sums[1]),'总数超出精确范围，请换用更大单位。');
  const fmt=t=>format.format(t/z);
  const total=sums[0]+sums[1],diff=sums[0]-sums[1],sign=Math.sign(diff);
  const bind={a,b,count:n,unit:u,counter:c,measure:m,total:fmt(total),left:fmt(sums[0]),right:fmt(sums[1]),delta:fmt(Math.abs(diff))};
  const fill=t=>{const result=t.replace(/\{\{([^{}]+)\}\}/g,(_,k)=>{need(Object.hasOwn(bind,k),'未知占位符 '+k);return bind[k]});
    need(!result.includes('{{')&&!result.includes('}}'),'占位符不完整');return result};
  const labels=d.labels??[a+' '+c,'其余 '+b+' '+c];
  need(Array.isArray(labels)&&labels.length===2&&labels.every(x=>ok(x,30)),'请提供两组短名');
  const names=labels.map(x=>fill(x).trim());
  const printed=names.map(x=>x.normalize('NFC').replace(/[\s\u200b\u2060]+/gu,''));
  need(names.every(x=>ok(x,18))&&printed.every(Boolean)&&printed[0]!==printed[1],'两组显示名须有区别，且不超过 18 字');
  const title=fill(headline);
  const focus=fill(d.focusTitle??(rule.top&&!ambiguous?m+'最高的 '+a+' '+c:'选中的 '+a+' '+c));
  const depth=fill(d.depthTitle??('每'+c+'的'+m));
  need([title,focus,depth].every(v=>ok(v,36)),'展开的标题超过 36 字，请精简');
  const byline=fill(d.byline??d.scope);
  need(ok(byline,80),'统计范围过长，请保留简短副题');
  if(d.resultUnit!==undefined)need(ok(d.resultUnit,10),'结果单位最多 10 字');
  const conclusion=names[0]+(sign===0?'和':'比')+names[1]+(sign===0?'一样多':(sign===1?'多':'少')+' '+bind.delta+' '+(d.resultUnit||u));
  const series=group.flatMap((list,g)=>{let cum=0;return list.map((item,i)=>{
    const t={...item,g,local:i,preceding:cum/z};cum+=item.units;return t;
  })});
  const peak=ranked[0].value,scaleSum=Math.max(...sums)/z;
  const ruleText=(rule.top?'按'+m+'从高到低选前 '+rule.top+' '+c+(rule.ties==='include'?'，含边界并列':'，同值按原材料顺序取满'):'按材料指定编号分组');
  return {title,focus,depth,byline,measure:m,unit:u,counter:c,theme:palette,n,a,b,format:bind,labels:names,series,groupSize:[a,b],max:peak,sumMax:scaleSum,
    totals:sums.map(v=>v/z),total:total/z,difference:diff/z,sign,conclusion,ruleText,ambiguous,
    steps:['作品展','聚焦','逐件读数','合并比较','结果']};
}
