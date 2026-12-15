#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {amounts} from '../runtime/rate-center/model.mjs';
import {sections,allItems,special,legacy} from './edition-catalog.mjs';
const dir=fileURLToPath(new URL('../examples/',import.meta.url));
const text=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=f=>JSON.parse(fs.readFileSync(path.join(dir,f+'.json'),'utf8'));
const file=name=>fs.readFileSync(new URL('../runtime/catalog/'+name,import.meta.url),'utf8');
const link=(f,s)=>'<a href="'+text(f)+'" target="_blank" rel="noopener">'+text(s)+' <span>↗</span></a>';
// Independent reading of the same rows. No use of live scene geometry,
// solved labels, interpolation or the 3D camera.
function stationTime(origin,delta,precise){
 const [h,m,s]=origin.split(':').map(Number),n=h*3600+m*60+s+delta,day=Math.floor(n/86400);
 const two=n=>String(n).padStart(2,'0');
 return (day>0?(day===1?'次日 ':'第 '+(day+1)+' 天 '):'')+two(Math.floor(n/3600)%24)+':'+two(Math.floor(n/60)%60)+(precise?':'+two(n%60):'')
}
export function plain(id,b){
 switch(id){
 case 'timefold':return [['记录',...b.segments.map(x=>x+' / '+b.unit),'合计 / '+b.unit],b.records.map(r=>[r.id,r.first,r.extra,Number((r.first+r.extra).toFixed(2))])];
 case 'clocks':return [['批次','加入','入组人数',...b.ages],b.cohorts.map(r=>[r.label,r.start,r.base,...r.values])];
 case 'helix':return [['周期 / '+b.unit,...b.phases],b.cycles.map(r=>[r.label,...r.values])];
 case 'window':return [['参与项','空闲时段（同一时区）'],b.lanes.map(l=>[l.label,l.free.map(q=>q.join('–')).join('、')])];
 case 'pareto':return [['方案',...b.axes.map(a=>a.label+' / '+a.unit+(a.direction==='min'?' ↓':' ↑'))],b.options.map(r=>[r.label,...r.values])];
 case 'conduit':return [['环节','原容量 / '+b.unit,'单项扩充后 / '+b.unit],b.stages.map(s=>{
    const min=s.min??Math.max(.001,Math.round(s.capacity*250)/1000),max=s.max??Math.round(s.capacity*2200)/1000;
    const mul=[1,10,100,1000].find(k=>[s.capacity,min,max].every(x=>Math.abs(x*k-Math.round(x*k))<1e-6))??1000;
    const target=Math.max(s.capacity+1/mul,Math.round(s.capacity*(b.illusionBoost??1.35)*mul)/mul);
    return [s.label,s.capacity,s.id===b.illusionStage?Number(Math.min(target,max).toFixed(3)):s.capacity]
   })];
 case 'sankey':{const name=id=>b.nodes.find(x=>x.id===id).label;return [['从','至','流量 / '+b.unit],b.links.map(l=>[name(l.source),name(l.target),l.value])]}
 case 'lightbox':return [['编号','图上短名','完整名称',b.xLabel+' / '+b.xUnit,b.yLabel+' / '+b.yUnit],b.slides.map(x=>[x.id,x.short,x.name,x.xValue,x.yValue])];
 case 'packing':return [['对象 / '+b.unit,'宽','高','深'],[[b.item,...b.itemSize],[b.space,...b.inside]]];
 case 'globe':return [['代表点','纬度 / °','经度 / °'],b.places.map(p=>[p.label,p.lat,p.lon])];
 case 'clearance':return [['构件 / '+b.unit,'起点 (x, y)','终点 (x, y)','宽','中心标高','厚'],b.runs.map(r=>[r.label,r.start.join(', '),r.end.join(', '),r.width,r.height,r.depth])];
 case 'frontier':return [['条件',...b.axes,'限额'],[...b.constraints.map(c=>[c.label,...c.coef,c.limit]),['每单位贡献 / '+b.unit,...b.gain,'—']]];
 case 'profiles':return [[b.axes.group+' / '+b.axes.unit,...b.xLabels],b.groups.map(r=>[r.name,...r.values])];
 case 'three-mask':return [[b.itemNoun,...b.sets.map(s=>s.label)],b.items.map(r=>[r.label,...b.sets.map(s=>s.members.includes(r.id)?b.passLabel:b.failLabel)])];
 case 'rate-center':{
   // Quantity conversion and percentage precision are different. Use the
   // validated raw groups, never a value from the interactive slider.
   const m=amounts(b),count=m.converted?m.count:m.precise;
   const row=(label,n,total)=>[label,count(total),count(n),m.percent(n/total)+'%'];
   return [['组别',b.whole+' / '+b.unit,b.part+' / '+b.unit,b.rateLabel],
    [...b.groups.map(g=>row(g.label,g.part,g.total)),row('合计',m.part,m.total)]]
 }
 case 'interval-arcs':{
   const seconds=Number(b.origin.split(':')[2]),precise=b.rows.some(r=>(seconds+r.start)%60||(seconds+r.end)%60);
   const at=t=>stationTime(b.origin,t,precise);
   return [[b.noun,...(b.entity?[b.entity.noun]:[]),'开始','结束'],b.rows.map(r=>[r.label,...(b.entity?[r.entityLabel]:[]),at(r.start),at(r.end)])]
 }
 case 'objects':return [['原件位置','要核对的问题','标记'],b.cards.map(c=>[c.title,c.summary,c.focus?.label||c.image.alt])];
 default:throw Error('未登记的原表：'+id);
 }
}
function criterion(id,b){
 switch(id){
  case 'timefold':return '前后两段使用同一单位。把合计与 '+b.limit+' '+b.unit+' 比较。';
  case 'clocks':return '表中是人数。算'+b.measure+'时，每个阶段都除以该批入组人数。';
  case 'helix':return '每列对应同一阶段；读数单位：'+b.unit+'。';
  case 'window':return '试从 '+b.focus+' 开始，需连续 '+b.duration+' 分钟。把各段空闲时间分开看，不能跨中断相加。';
  case 'pareto':return '↑ 越大越好，↓ 越小越好；不预设三项的权重。';
  case 'conduit':return '只扩充“'+b.stages.find(t=>t.id===b.illusionStage).label+'”，其余环节保持不变。';
  case 'sankey':return '起点总量 '+b.totalFlow+' '+b.unit+'。同一笔流量会经过多个环节，不能把全表各行相加当作总量。';
  case 'lightbox':return '横向比较用原数；分界值为 '+b.defaultCutX+' '+b.xUnit+'、'+b.defaultCutY+' '+b.yUnit+'。';
  case 'packing':return '外尺寸对应内净尺寸，按指定方向逐边核对。';
  case 'globe':return '纬度正值向北，经度正值向东；角度差不能直接当里程。';
  case 'clearance':return '本题给定的最小净距：'+b.required+' '+b.unit+'。比较构件外表面，不比较中心线。';
  case 'frontier':return '最后一行是每单位的收益系数，不是一条产能上限。';
  case 'profiles':return b.axes.y+' · 单位：'+b.axes.unit+'。每列对应同一班次。';
  case 'three-mask':return '按表头所列版本查交集。不是设备或兼容性实测。';
  case 'rate-center':return '合计用两组'+b.part+'之和除以两组'+b.whole+'之和。下方只列原始记录和合计，不随试算改变。';
  case 'interval-arcs':return b.zone+'。到结束时刻即不再计入。'+(b.entity?'按'+b.entity.noun+'编号去重。':'只按'+b.noun+'记录计数，不按岗位人数计数。');
  case 'objects':return b.question
 }
}
function material(id,d,key,caption){
 const [cols,rows]=plain(id,d),note=criterion(id,d);
 const context=d.context||d.subtitle||d.question;
 const sources=[d.sourceName,d.method,d.source,d.sources?.map(x=>x.label).join('、'),...(d.cards?.map(x=>x.source?.label)||[])].filter(s=>typeof s==='string'&&s.trim());
 const name=id+'-'+key+'-title';
 return '<section class="ledger" data-source="'+text(key)+'"><div class="tableTitle"><h3 id="'+text(name)+'">'+text(caption)+text(d.title)+'</h3>'+link(key+'.html?gallery=1','放映这道题')+'</div>'+
  (context?'<p>'+text(context)+'</p>':'')+'<p class="criterion">'+text(note)+'</p><div class="scrollHint" hidden>左右滑动看全表</div>'+
  '<div class="table" tabindex="0" role="region" aria-labelledby="'+text(name)+'"><table><thead><tr>'+cols.map(c=>'<th scope="col">'+text(c)+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(row=>'<tr>'+row.map((c,i)=>i?'<td>'+text(c)+'</td>':'<th scope="row">'+text(c)+'</th>').join('')+'</tr>').join('')+
  '</tbody></table></div>'+(sources.length?'<p class="source"><b>来源与范围</b>'+[...new Set(sources)].map(text).join('　')+'</p>':'')+'</section>'
}
export async function buildGallery(dest){
 const exists=name=>fs.existsSync(path.join(dest,name));
 const requireFile=f=>{if(!exists(f))throw Error('缺少同版构建件：'+f);return f};
 const digest=createHash('sha256');
 const noteMark=key=>'<span class="casekey">'+text(key)+'</span>';
 const sectionHTML=sections.map(({title,copy,items},group)=>{
  const cards=items.map(([id,name,q,how,boundary,status])=>{
   const keys=legacy.has(id)?[id]:[id+'-a',id+'-b',...(id==='timefold'?['timefold-australia']:[])];
   const data=keys.map(key=>id==='red-fold'?null:legacy.has(id)?read(id==='objects'?'objects-check':id+'-fixture'):special.has(id)?read(key):read((key==='timefold-australia'?'holdout/':'camera-lab/')+key));
   const names=keys.map((key,i)=>data[i]?.title||['打样交付','夜班巡检'][i]);
   const cases=keys.length===1?['原题']:['A','B','澳洲记录'];
   const idx=String(allItems.findIndex(x=>x[0]===id)+1).padStart(2,'0');
   for(const key of keys)digest.update(fs.readFileSync(path.join(dest,requireFile(key+'.html'))));
   digest.update(JSON.stringify({id,name,q,how,boundary,status,data}));
   const img='posters/'+id+'.jpg';
   const preview=exists(img)?'<a class="thumb" target="_blank" rel="noopener" href="'+keys[0]+'.html?gallery=1" aria-label="放映：'+text(names[0])+'"><img loading="lazy" src="'+img+'" alt="'+text(name)+' · 同版实播"></a>':'';
   const summary='<div class="summary"><div class="meta"><b>'+idx+'</b><span>'+text(name)+'</span><small>'+text(status)+'</small></div>'+
     '<h2>'+text(q)+'</h2><p>'+text(how)+'</p><p class="note">'+text(boundary)+'</p></div>';
   const other=keys.map((key,j)=>'<a target="_blank" rel="noopener" href="'+key+'.html?gallery=1">'+noteMark(cases[j])+'<strong>'+text(names[j])+'</strong><span aria-hidden="true">↗</span></a>').join('');
   const proof=id==='red-fold'?'<p class="template-note">按原话、练习单与讲评逐页核对。这里没有独立的数值原表。</p>':
    '<details class="sheets"><summary>核对原表 <span>'+data.length+' 份</span></summary>'+
    data.map((x,i)=>material(id,x,keys[i],keys.length===1?'':cases[i]+'　')).join('')+'</details>';
   const opinions='<details class="opinion"><summary>记下审片意见 <span class="written" hidden>已记</span></summary><label>判断<select aria-label="'+text(name)+'的审片意见">'+
    '<option value="">暂不判断</option><option>建议保留</option><option>还需修改</option><option>二维更清楚</option><option>不建议保留</option></select></label>'+
    '<textarea aria-label="'+text(name)+'的备注" placeholder="哪一页最难读？哪一步换成平面表更清楚？" rows="3"></textarea></details>';
   return '<article id="'+id+'" data-name="'+text(name)+'">'+preview+summary+proof+'<div class="links">'+other+'</div>'+opinions+'</article>'
  }).join('');
  return '<section id="g'+group+'" class="chapter"><div class="title"><h2>'+text(title)+'</h2><p>'+text(copy)+'</p></div><div class="grid">'+cards+'</div></section>'
 }).join('');
 const originals=['object-theatre','field-notes','signal-room'].map((x,i)=>'<div><b>'+['物体剧场','编辑图录','信号室'][i]+'</b>'+['studio-register','studio-handoff'].map((f,j)=>link(requireFile(f+'__'+x+'.html'),['两色套印','夜班交接'][j])).join('')+'</div>').join('');
 // Opinions concern the actual presentations and their source tables.
 // Adding same-build thumbnails does not change the reviewed material.
 const version=digest.update(sectionHTML.replace(/<a class="thumb" [^>]*><img [^>]*><\/a>/g,'')).digest('hex').slice(0,12);
 const jump=sections.map(s=>'<optgroup label="'+text(s.title)+'">'+s.items.map(([k,n])=>'<option value="'+k+'">'+text(n)+'</option>').join('')+'</optgroup>').join('');
 const body='<div class="top"><div class="place"><a href="../index.html">← 选样</a><b>Winter Deck</b><span>审片库</span></div>'+
  '<label class="jump"><select id="jump" aria-label="按名称找组件"><option value="">查找组件</option>'+jump+'<option value="classic">Classic 和 Studio</option></select></label>'+
  '<div class="notesBar"><button id="load">打开意见</button><input type="file" accept=".json,application/json" hidden id="notes-file"><button id="export">导出意见 <span id="amount">0</span> ↓</button></div></div>'+
  '<div class="changes" hidden id="changes" role="status"><span id="message"></span><button id="accept" hidden>载入这份记录</button><button id="back" hidden>撤回载入</button><button id="stay">关闭</button></div>'+
  '<header><h1>原表里能读出答案吗？</h1><p>先查同一份记录，再看转动、分步或试算多解释了什么。每份演示在新标签打开。</p>'+
  '<small>意见只留在本窗口。关闭前请导出，不会自动更改收录状态。</small></header>'+
  '<nav aria-label="按问题查找">'+sections.map((s,i)=>'<a href="#g'+i+'">'+text(s.title)+'</a>').join('')+'<a href="#classic">Classic 和 Studio</a></nav>'+sectionHTML+
  '<section id="classic" class="chapter"><div class="title"><h2>Classic 和 Studio</h2><p>Classic 按页型查用法。Studio 用同一题看三套做法，选定后固定一个方向。</p></div>'+
  '<div class="originals"><div><b>Classic</b>'+link(requireFile('classic-31.html'),'31 种页型 · 108 步')+'<p>选自多份例题，不是一套完整汇报。</p></div>'+originals+'</div></section>'+
  '<footer>本地审片　/　'+version+'</footer>';
 const html='<!doctype html><html lang="zh-CN" data-build="'+version+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Winter Deck · 审片与原表</title><style>'+file('review.css')+'</style></head><body>'+body+'<script>'+file('review.js')+'</script></body></html>';
 fs.writeFileSync(path.join(dest,'index.html'),html,{flag:'wx'});return version;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 if(process.argv.length!==3)throw Error('node scripts/camera-lab-gallery.mjs <已构建完整组件的目录>');
 console.log(await buildGallery(path.resolve(process.argv[2])));
}
