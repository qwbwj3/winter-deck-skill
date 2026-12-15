import {coverModel} from '../cover-space/model.mjs';
import {presentStudy} from '../camera-lab/audience.mjs';
// One wire format shared by the Node builder, proof book and offline player.
// No remote resources and no executable content from a JSON brief.
export function planEdition(brief,makers){
  const need=(ok,msg)=>{if(!ok)throw Error(msg)};
  const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const short=(v,n=100)=>typeof v==='string'&&v.trim().length>0&&[...v].length<=n;
  const allowed=(v,keys,loc)=>{for(const k of Object.keys(v))need(keys.includes(k),loc+'：未识别字段 '+k)};
  need(obj(brief)&&brief.format==='winter-edition/v2','需要 winter-edition/v2 简报。');
  allowed(brief,['format','title','subtitle','folio','edition','cover','direction','pages','notes','venue','entry'],'整稿');
  need(brief.venue===undefined||['stage','review'].includes(brief.venue),'未知演示场合');
  need(short(brief.title,46)&&brief.title.split('\n').length<=3,'标题须为 1–3 行、总长不超过 46 字');
  need(short(brief.subtitle,90)&&short(brief.folio,32),'需要一句副题和简短的主题分类');
  need(brief.edition===undefined||short(brief.edition,35),'版次或署名过长');
  need(brief.direction===undefined||['print','scope','block'].includes(brief.direction),'未识别的美术方向');
  need(Array.isArray(brief.pages)&&brief.pages.length>=1&&brief.pages.length<=36,'正文需要 1–36 页');
  const seen=new Map(),pages=[],models=new Map(),pagesById=new Map();
  const modules=['objects','conduit','sankey','lightbox','three-mask','profiles','rate-center','interval-arcs'];
  for(const [i,p] of brief.pages.entries()){
    const loc='正文第 '+(i+1)+' 页';
    need(obj(p)&&typeof p.id==='string'&&/^[a-z][a-z0-9-]{0,36}$/.test(p.id)&&p.id!=='cover'&&!seen.has(p.id),loc+'：id 需要唯一的英文短名');
    need(p.notes===undefined||typeof p.notes==='string'&&p.notes.length<=3000,loc+'：备注须为文字');
    need(p.kicker===undefined||short(p.kicker,30),loc+'：短题过长');
    need(p.title===undefined||short(p.title,62),loc+'：标题过长');
    need(p.verbatim===undefined||typeof p.verbatim==='boolean',loc+'：verbatim 必须是布尔值');
    const keys=['id','type','kicker','title','notes','verbatim'];let count=1,bindings={};
    if(p.type==='study'){
      allowed(p,[...keys,'data','screen','body'],loc);
      need(obj(p.data)&&typeof p.data.kind==='string'&&Object.hasOwn(makers,p.data.kind),loc+'：不支持的图形类型');
      need(short(p.data.title,72)&&short(p.data.source,1400)&&short(p.data.context,380),loc+'：每张研究图均需题目、统计口径和来源');
      need(!['screen','body','verbatim'].some(k=>Object.hasOwn(p.data,k)),loc+'：Edition 的 screen、body 和 verbatim 应放在页对象，不放在 data 内');
      const m=presentStudy(makers[p.data.kind](p.data),p.data,p,loc);count=m.stops.length;models.set(p.id,m);
    }else if(p.type==='exhibit'){
      allowed(p,[...keys,'engine','data'],loc);
      need(modules.includes(p.engine)&&obj(p.data)&&short(p.data.title,100),loc+'：独立组件缺少标识、数据或标题');
      const headingLimit=p.engine==='profiles'?52:p.engine==='objects'?56:62;
      if(p.title!==undefined){
        need(short(p.title,headingLimit),loc+'：该互动页的标题最多 '+headingLimit+' 字。');
        if(['profiles','objects'].includes(p.engine))need(p.title===p.title.trim()&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(p.title),loc+'：标题请用一行，去掉首尾空白。')
      }
      count=p.engine==='profiles'?4:p.engine==='objects'&&(p.data.mode??'combined')==='combined'?6:3;
    }else if(p.type==='change'){
      allowed(p,[...keys,'before','after','evidence'],loc);
      need(short(p.title,52)&&short(p.before,80)&&short(p.after,80)&&(p.evidence===undefined||short(p.evidence,100)),loc+'：填写改动前后的原话与可选依据');
      count=2;
    }else if(p.type==='cover-space'){
      allowed(p,[...keys,'data'],loc);
      bindings=coverModel(p.data,p.title,loc);
      count=bindings.steps.length;
    }else if(p.type==='contribution'){
      allowed(p,[...keys,'data','result'],loc);
      const d=p.data;
      need(obj(d)&&short(p.title,62)&&short(p.result,80),loc+'：需要数量标题与结果标题');
      allowed(d,['scope','source','measure','unit','counter','groups'],loc);
      need(short(d.scope,64)&&short(d.source,1400)&&short(d.measure,12)&&short(d.unit,6)&&short(d.counter,5),loc+'：补齐统计范围、来源、指标与单位');
      need(Array.isArray(d.groups)&&d.groups.length===2,loc+'：只能比两组互不重复的记录');
      const groups=d.groups.map(g=>{
        need(obj(g)&&short(g.label,32)&&Array.isArray(g.values)&&g.values.length>=1&&g.values.length<=48,loc+'：每组填写名称与 1–48 笔记录');
        allowed(g,['label','values'],loc);
        need(g.values.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999),loc+'：每笔须为 0 至 999999999 的整数，缺测不填 0');
        return {...g,sum:g.values.reduce((a,b)=>a+b,0)};
      });
      const [a,b]=groups,diff=a.sum-b.sum,total=a.sum+b.sum,fmt=x=>x.toLocaleString('en-US');
      bindings={count:a.values.length+b.values.length,a:a.values.length,b:b.values.length,
        total:fmt(total),left:fmt(a.sum),right:fmt(b.sum),delta:fmt(Math.abs(diff)),
        versus:diff===0?'和':'比',relation:diff>0?'还多':diff<0?'少':'一样多',unit:d.unit,counter:d.counter,measure:d.measure,
        comparison:diff===0?'两组合计相同':'第一组比第二组'+(diff>0?'多':'少')+' '+fmt(Math.abs(diff))+' '+d.unit};
      count=2;
    }else if(p.type==='receipt'){
      allowed(p,[...keys,'from','record','body','intro'],loc);
      need(p.intro===undefined||short(p.intro,150),loc+'：开场说明过长');
      const source=seen.get(p.from);
      need(source?.data?.kind==='timefold'&&source.type==='study',loc+'：需引用前面的工时折带页');
      const item=source.data.records.find(d=>d.id===p.record);
      need(item,loc+'：在引用的原始记录中找不到 '+p.record);
      const total=+(item.first+item.extra).toFixed(2);
      bindings={record:item.id,first:item.first,extra:item.extra,total,limit:source.data.limit,over:Math.max(0,+(total-source.data.limit).toFixed(2)),unit:source.data.unit};
      need(short(p.title,48)&&short(p.body,150),loc+'：补齐本页的问题和说明');count=2;
    }else if(p.type==='statement'){
      allowed(p,[...keys,'body','from','stop'],loc);
      need(short(p.title,56)&&(short(p.body,180)||(p.verbatim&&p.body===undefined)),loc+'：需要标题和正文');
      const collection=pagesById.get(p.from)?.collection;
      if(collection)need(p.stop===undefined||p.stop===4,loc+'：作品展引用使用结果镜头，stop 留空或填 4');
      else if(p.from!==undefined)need(models.has(p.from)&&Number.isInteger(p.stop)&&models.get(p.from).stops[p.stop],loc+'：读数必须指向前页的有效停点');
      else need(p.stop===undefined,loc+'：没有读数来源，不填 stop');
      if(collection)bindings={...collection.format,conclusion:collection.conclusion,scope:pagesById.get(p.from).data.scope};
      else if(p.from){
        const model=models.get(p.from),metric=model.stops[p.stop].metric;
        bindings={...model.values,metric:metric.value,label:metric.label};
        if(seen.get(p.from).data.kind==='window'){
          const first=model.solution.starts[0],last=model.solution.starts.at(-1);
          bindings.duration=seen.get(p.from).data.duration;
          if(first&&last){bindings.firstStart=first[0];bindings.lastStart=last[1];}
        }
      }
    }else if(p.type==='decide'){
      allowed(p,[...keys,'items'],loc);
      need(short(p.title,56)&&Array.isArray(p.items)&&p.items.length>=2&&p.items.length<=4&&p.items.every(x=>obj(x)&&short(x.head,22)&&short(x.body,84)),loc+'：填 2–4 个短标题及行动说明');
      count=p.items.length;
    }else throw Error(loc+'：未知页面类型 '+String(p.type));
    seen.set(p.id,p);const compiled={...p,count};
    if(p.type==='study'){
      const m=models.get(p.id);
      compiled.title=m.heading;
      compiled.notes=m.notes;
    }
    if(p.type==='cover-space'){
      compiled.title=bindings.title;
      compiled.collection=bindings;
    }
    if(p.type==='contribution'){
      const fill=str=>{if(p.verbatim)return str;const shown=str.replace(/\{\{([^{}]+)\}\}/g,(_,k)=>{
        need(Object.hasOwn(bindings,k),loc+'：无此读数 '+k);
        return String(bindings[k]);
      });
      need(!/\{\{|\}\}/.test(shown),loc+'：读数占位符不完整；原样展示请用 verbatim');return shown;};
      // A calculated comparison can identify each side by name. Preserve
      // literal titles, long names and self-referential old templates.
      const [firstName,secondName]=p.data.groups.map(g=>fill(g.label).trim());
      if(!p.verbatim&&p.result.includes('{{comparison}}')&&
         firstName.length+secondName.length<=18&&!p.data.groups.some(g=>g.label.includes('{{comparison}}'))){
        const specific=bindings.delta==='0'?firstName+'和'+secondName+'一样多':firstName+'比'+secondName+(bindings.relation==='还多'?'多':'少')+' '+bindings.delta+' '+bindings.unit;
        const generic=bindings.comparison;bindings.comparison=specific;
        if([...fill(p.result)].length>50||[...fill(p.title)].length>46)bindings.comparison=generic;
      }
      compiled.title=fill(p.title);compiled.result=fill(p.result);
      if(p.notes)compiled.notes=fill(p.notes);
      compiled.totals=bindings;
      compiled.strips=p.data.groups.map(g=>({...g,label:fill(g.label),sum:g.values.reduce((a,b)=>a+b,0)}));
      // Only the audience-facing names are comparable. Never rewrite either
      // the saved templates or the strings used in the legend and source table.
      const names=compiled.strips.map(g=>g.label.normalize('NFC').replace(/[\s\u200b\u2060]+/gu,''));
      need(names.every(Boolean),loc+'：组名不能只有空白，请改名后再试。');
      need(names[0]!==names[1],loc+'：两个组名显示后相同或仅有空白差异（“'+compiled.strips[0].label+'”）。请给其中一组改名，写明各自代表什么。');
      need(short(compiled.title,46)&&short(compiled.result,50)&&compiled.strips.every(g=>short(g.label,28)),loc+'：展开读数后标题或组名过长，请精简');
    }
    if(!p.verbatim&&(p.type==='receipt'||p.type==='statement')){
      for(const key of ['title','body','notes','intro'])if(p[key])compiled[key]=p[key].replace(/\{\{([^{}]+)\}\}/g,(_,field)=>{
        need(Object.hasOwn(bindings,field),loc+'：读数 '+field+' 不存在，请检查关联页、结论或口径');
        return String(bindings[field]);
      });
    }
    if(p.type==='receipt'||p.type==='statement'){
      if(!p.verbatim)need(![compiled.title,compiled.body,compiled.notes,compiled.intro].some(t=>t&&/\{\{|\}\}/.test(t)),loc+'：读数占位符不完整；原样展示请用 verbatim');
      need(short(compiled.title,80)&&(short(compiled.body,210)||(p.verbatim&&compiled.body===undefined))&&(!compiled.notes||compiled.notes.length<=3000),loc+'：读数展开后文字过长，请拆页');
    }
    pages.push(compiled);pagesById.set(p.id,compiled);
  }
  need(brief.entry===undefined||pagesById.get(brief.entry)?.type==='cover-space','起始页须引用本稿的作品展。');
  const hero=brief.cover||pages.find(p=>p.type==='study')?.id;
  need(brief.cover===undefined||models.has(brief.cover),'封面主图只能引用实际存在的 study 页');
  const cover={id:'cover',type:'cover',count:1,title:brief.title,notes:brief.notes||''};
  need(typeof cover.notes==='string'&&cover.notes.length<=3000,'封面备注过长');
  pages.unshift(cover);
  const beats=pages.flatMap((p,page)=>Array.from({length:p.count},(_,step)=>({page,step,id:p.id})));
  // Headers may be revised, not arbitrary HTML or scene data. Touch only
  // the inert JSON record of an attachment compiled by this distribution.
  // Keep the original title in the brief so clearing a page title restores it.
  function bindInset(markup,page){
    if(typeof markup!=='string')return '';
    const block=({'profiles':'profiles-data','interval-arcs':'arcb','objects':'objects-data'})[page.engine]||'brief';
    const match=markup.match(new RegExp('<script\\b[^>]*\\bid="'+block+'"[^>]*>','i'));
    if(!match||!/\btype="application\/json"/i.test(match[0]))throw Error('这一页缺少可读的原始记录，请从简报重新构建。');
    const start=match.index+match[0].length,end=markup.indexOf('<'+'/script>',start);
    if(end<0)throw Error('本页原始记录不完整，请从简报重新构建。');
    const tail=markup.slice(end+9);
    if(!/<script\b/i.test(tail)||!tail.includes('WinterScene')||!/<\/body\s*>\s*<\/html\s*>\s*$/i.test(tail))throw Error('这一页缺少放映程序，请下载简报重新构建。');
    const record=JSON.parse(markup.slice(start,end)),title=page.title||page.data.title;
    if(record.title===title)return markup;
    record.title=title;
    const data=JSON.stringify(record).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
    return markup.slice(0,start)+data+markup.slice(end)
  }
  function savedInsets(attachments){
    const dst={};
    for(const p of pages){
      if(p.type!=='exhibit')continue;
      const view=bindInset(attachments[p.id],p);
      if(!view)throw Error('缺少“'+(p.title||p.data.title)+'”的原件。请先下载简报，再用随包程序重建。');
      dst[p.id]=view
    }
    return dst
  }
  return {pages,models,hero,pagesById,beats,bindInset,savedInsets};
}

// Serializes only the chosen direction and the model implementations used by this brief.
// This function is included verbatim in both the offline selector and the saved player.
export function composeEdition(kit,book,direction,proof=false){
  const json=x=>JSON.stringify(x).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  const clean=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  if(book.brief.direction&&book.brief.direction!==direction)throw Error('已选定的方向不可被静默替换。');
  if(!['print','scope','block'].includes(direction)||!Object.hasOwn(kit.directions,direction))throw Error('请先选择样张。');
  const d=kit.directions[direction],brief={...book.brief,direction};
  const models={};for(const page of brief.pages)if(page.type==='study')models[page.data.kind]=kit.models[page.data.kind];
  const bundle={insets:brief.pages.some(p=>p.type==='exhibit'&&p.engine==='interval-arcs')?kit.insets:'',directions:{[direction]:d},common:kit.common,models,core:kit.core,renderer:kit.renderer,player:kit.player};
  // A copied/exported book can still contain valid JSON when one of its
  // diagrams is truncated or belongs to a different page. Check accidental
  // damage, not provenance: this is not an authenticity signature.
  const stamp=text=>{
    let n=2166136261;
    for(let i=0;i<text.length;i++)n=Math.imul(n^text.charCodeAt(i),16777619);
    return text.length+':'+(n>>>0)
  };
  if(brief.pages.some(p=>p.type==='exhibit')){
    bundle.insetMarks=Object.fromEntries(Object.entries(book.attachments||{}).map(([k,v])=>[k,typeof v==='string'?stamp(v):'']))
  }
  const scene=brief.pages.some(p=>p.type==='cover-space')?(book.space||kit.space):null;
  if(!scene&&brief.pages.some(p=>p.type==='cover-space'))throw Error('当前构建不含作品展渲染器，请使用整合版重新构建。');
  if(scene&&(/<\/script\s*>/i.test(scene.js)||/<\/style\s*>/i.test(scene.css)))throw Error('作品展模块含有非法结束标记。');
  const mk=Object.entries(models).map(([id,src])=>JSON.stringify(id)+':(()=>{'+src+'\n;return makeStudy})()').join(',\n');
  // Saved files can be changed outside the editor. Recheck the embedded
  // data before wiring up navigation/export; report an invalid file visibly.
  const openBook=(validate,makers,stamp)=>{
    try{
      const brief=JSON.parse(document.getElementById('edition-data').textContent);
      return {brief,plan:validate(brief,makers),stamp};
    }catch(error){
      const stage=document.getElementById('stage');
      stage.className='page';stage.setAttribute('role','alert');
      stage.textContent='无法放映。'+error.message+' 请修正原始简报后重新生成。原文件未更改。';
      document.getElementById('transport').hidden=true;
    }
  };
  const boot='(()=>{"use strict";const makers={'+mk+'};\nconst makePlan='+kit.core+';\nconst drawPlate='+kit.renderer+';\nconst renderBook='+composeEdition.toString()+';\nconst opening=('+openBook.toString()+')(makePlan,makers,'+stamp.toString()+');if(!opening)return;\n'+kit.player+'\n})();';
  if(/<\/script\s*>/i.test(boot)||/<\/style\s*>/i.test(d.css+kit.common))throw Error('放映模块含有非法结束标记。');
  // Save the editor's immutable shell in typed script blocks so export never serializes a live iframe or transient edit controls.
  return '<!doctype html><html lang="zh-CN" data-style="'+direction+'"'+(proof?' data-proof="true"':'')+'><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="color-scheme" content="'+d.scheme+'"><title>'+clean(brief.title.replace(/\n/g,''))+'</title><style>'+kit.common+'\n'+d.css+'</style>'+(scene?'<style id="winter-space-css">'+scene.css+'</style>':'')+'</head><body><main id="stage"></main><footer id="transport"></footer><dialog id="sheet"></dialog><script type="application/json" id="edition-data">'+json(brief)+'<'+'/script><script type="application/json" id="edition-attachments">'+json(book.attachments||{})+'<'+'/script><script type="application/json" id="edition-kit">'+json(bundle)+'<'+'/script>'+(scene?'<script id="winter-space-js">'+scene.js+'<'+'/script>':'')+'<script>'+boot+'<'+'/script></body></html>';
}
