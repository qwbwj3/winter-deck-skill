// Bind only declared, safe SVG object keys, never user-supplied selectors or JavaScript.
import {storyboardData,rectOK} from './storyboard-art.mjs';
const keyRx=/^[A-Za-z0-9_][A-Za-z0-9._-]{0,99}$/;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const must=(v,msg)=>{if(!v)throw Error(msg)};
const key=(v,where)=>must(typeof v==='string'&&keyRx.test(v),where+' 不是合法对象名');
const words=(v,where)=>must(typeof v==='string'&&v.trim()&&v.length<=50000,where+' 不能为空或超过50000字符');
const shotTypes=new Set(['cut','carry','unfold','count']);
function pathNode(frame,p,loc){
 must(Array.isArray(p)&&p.length>0&&p.length<=50,loc+' 需要从 frame.nodes 起的非空 0 基索引路径');
 let a=frame.nodes,n;
 for(const i of p){must(Array.isArray(a)&&Number.isInteger(i)&&i>=0&&i<a.length,loc+' 节点路径不存在：'+p.join('.'));n=a[i];a=n.children;}
 return n;
}
// Walk only *compiler-emitted* markup, whose tags/attributes and escaped text are
// constrained by the drawing grammar. Model the post-mount editable text ordinals
// without running a browser or evaluating authored code.
function nativeTextInfo(inner,layouts,locked){
 const fixed=new Set(locked),replace=new Map(),stack=[],ink=new Map(),slots=new Map();let count=0;
 for(const l of layouts){
   if(l.type==='accordion')fixed.add(l.object);
   if(l.type==='ticket-bank'){
    for(const k of l.fixedKeys||[])fixed.add(k);
    for(const c of l.cards)replace.set(c.key,1+(String(c.detail||'').trim()?1:0));
   }
 }
 for(const m of inner.matchAll(/<([^<>]+)>|([^<>]+)/g)){
  const tag=m[1],parent=stack.at(-1);
  if(!tag){if(!parent)continue;const str=m[2];if(str.trim())parent.hasText=true;for(const a of stack)if(a.key)ink.set(a.key,(ink.get(a.key)||'')+str);continue;}
  if(tag[0]==='/'){const n=stack.pop();if(n&&!n.skip&&!n.children&&n.hasText&&['text','tspan'].includes(n.tag))count++;continue;}
  const name=tag.split(/\s/,1)[0],k=/ data-object="([^"]+)"/.exec(tag)?.[1];
  if(parent)parent.children++;
  const blocked=!!parent?.skip||name==='defs'||fixed.has(k),rep=replace.has(k);
  if(rep&&!blocked){slots.set(k,{title:count,...(replace.get(k)>1?{detail:count+1}:{})});count+=replace.get(k);}
  stack.push({tag:name,key:k,skip:blocked||rep,children:0,hasText:false});
 }
 return {count,ink,slots,fixed:[...fixed]};
}
// SVG identifiers must not collide when two authored pages coexist in one SVG during a shot.
function scopeSVG(svg,i){
 return svg.replace(/\b(id|href)="(#?)sb-([A-Za-z0-9_.-]+)"/g,(_m,k,hash,v)=>k+'="'+hash+'p'+i+'-sb-'+v+'"')
   .replace(/url\(#sb-([A-Za-z0-9_.-]+)\)/g,(_m,v)=>'url(#p'+i+'-sb-'+v+')');
}
export function preparePerformance(input,show,base,bank={}){
 must(object(show)&&show.version===1,'show.version 必须等于 1');
 must(Array.isArray(show.pages)&&show.pages.length===input.pages?.length,'导演稿页面数须与分镜一致');
 const b=structuredClone(input);b.motifs={...bank,...b.motifs};
 for(const [i,sp] of show.pages.entries()){
  const p=b.pages[i],loc='show.pages['+i+']';must(object(sp)&&sp.id===p.id,loc+' 页码标识或顺序与分镜不符');
  if(sp.bindings!==undefined){must(object(sp.bindings),loc+'.bindings 应为对象');for(const[k,route]of Object.entries(sp.bindings)){
    key(k,loc);const n=pathNode(p.frame,route,loc+'.bindings.'+k);must(n.key===undefined||n.key===k,loc+' 已绑定其他物体名：'+k);n.key=k;
  }}
 }
 const compiled=storyboardData(b,base,{live:true});
 const slots=[];
 const pages=compiled.pages.map((p,i)=>{
   const sp=show.pages[i],loc='show.pages['+i+']',names=new Set(p.frame.objects),steps=sp.steps??[{label:p.short}];
   if(sp.notes!==undefined)words(sp.notes,loc+'.notes');
   if(sp.material!==undefined){must(object(sp.material),loc+' 材料需为 {label,text}');words(sp.material.label,loc+'.material.label');words(sp.material.text,loc+'.material.text');}
   must(Array.isArray(steps)&&steps.length>0&&steps.length<=120,loc+' steps 需为非空数组(≤120)');
   for(const[j,s]of steps.entries()){
     must(object(s),loc+' 步骤无效');words(s.label,loc+'.steps['+j+'].label');if(s.notes!==undefined)words(s.notes,loc+'.steps['+j+'].notes');
     if(s.reading!==undefined){
       const r=s.reading;
       must(object(r)&&Array.isArray(r.lines)&&r.lines.length>=1&&r.lines.length<=40,loc+' reading.lines 需要1–40行');
       words(r.title,loc+'.reading.title');
       for(const item of r.lines){must(Array.isArray(item)&&item.length===2,loc+' reading.lines 每行是 [标签,正文]');item.forEach(s=>words(s,loc+'.reading.lines'));}
     }
     for(const prop of ['show','hide'])if(s[prop]!==undefined){
       must(Array.isArray(s[prop])&&new Set(s[prop]).size===s[prop].length,loc+' '+prop+' 不是独立的对象名数组');
       for(const k of s[prop])must(names.has(k),loc+' 步骤引用了不存在的对象：'+k);
     }
     must(!s.show?.some(k=>s.hide?.includes(k)),loc+' 同一步不可同时显示和隐藏同一物体');
   }
   const layouts=sp.layouts??[];
   must(Array.isArray(layouts)&&layouts.length<=40,loc+'.layouts 应为数组');
   const need=(k,l)=>must(typeof k==='string'&&names.has(k),loc+' '+l+' 未绑定对象：'+k);
   const groups=new Set([...p.frame.inner.matchAll(/<g data-object="([^"]+)"/g)].map(m=>m[1]));
   const color=(v,label)=>must(typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v),loc+' '+label+' 须为 #RRGGBB');
   for(const layout of layouts){
    must(object(layout),loc+' layout 无效');key(layout.type,loc+'.layout.type');
    if(layout.type==='accordion'){
     need(layout.object,'accordion.object');must(groups.has(layout.object),loc+' accordion.object 必须指向原生 g 容器');
     if(layout.unitText!==undefined)must(typeof layout.unitText==='string'&&layout.unitText.trim()&&layout.unitText.length<=12,loc+' accordion.unitText 限1–12字');
     if(layout.unit!==undefined)must(typeof layout.unit==='string',loc+' accordion.unit 要求文本');
     must(Number.isInteger(layout.units)&&layout.units>=2&&layout.units<=16,loc+' accordion.units 要求 2–16');
     must(Array.isArray(layout.box)&&layout.box.length===4&&layout.box.every(Number.isFinite)&&layout.box[2]>0&&layout.box[3]>0,loc+' accordion.box 应为 [x,y,w,h]，尺寸须为正');
     if(layout.labels!==undefined)must(Array.isArray(layout.labels)&&layout.labels.length===layout.units&&layout.labels.every(v=>typeof v==='string'&&v.trim()&&[...v.trim()].length<=14),loc+' accordion.labels 必须每格一个文本');
     if(layout.foldAngles!==undefined)must(Array.isArray(layout.foldAngles)&&layout.foldAngles.length===layout.units&&layout.foldAngles.every(v=>Number.isFinite(v)&&Math.abs(v)<=63),loc+' accordion.foldAngles 每格一项且绝对值≤63');
     for(const col of ['color','ink'])if(layout[col]!==undefined)color(layout[col],col);
    }else if(layout.type==='ticket-bank'){
     must(['pile','units'].includes(layout.mode)&&Array.isArray(layout.cards)&&layout.cards.length>0&&layout.cards.length<=20,loc+' ticket-bank 需要 mode(pile/units) 和 1–20 张票');
     if(layout.fixedKeys!==undefined){must(Array.isArray(layout.fixedKeys),loc+' fixedKeys 需为数组');for(const k of layout.fixedKeys)need(k,'fixedKeys');}
     const keys=new Set(),ids=new Set();
     for(const v of layout.cards){must(object(v),loc+' ticket 无效');need(v.key,'ticket.key');must(groups.has(v.key),loc+' ticket.key 必须指向原生 g 容器');for(const col of ['paper','ink','accent'])if(v[col]!==undefined)color(v[col],col);words(v.id,loc+' ticket.id');words(v.category,loc+' ticket.category');must(!keys.has(v.key)&&!ids.has(v.id),loc+' 一页同个票组中票据 ID/key 不能重复');keys.add(v.key);ids.add(v.id);}
    }else throw Error(loc+' 不支持版式 '+layout.type);
   }
   const locked=Array.isArray(show.cuts)?show.cuts.filter(c=>c?.type==='count'&&c.to===p.id).map(c=>c.resultKey).filter(k=>typeof k==='string'):[];
   if(sp.protect!==undefined){
    must(Array.isArray(sp.protect)&&sp.protect.length<=100,loc+' protect 需要原文对象名的数组');
    for(const k of sp.protect){need(k,'protect');locked.push(k);}
   }
   if(sp.sources!==undefined){
    must(Array.isArray(sp.sources)&&sp.sources.length<=40,loc+' sources 需是最多40个原件说明');
    for(const item of sp.sources){
     must(object(item),loc+' 原件说明须含对象名、标题和文字');
     need(item.key,'sources.key');words(item.title,loc+' 原件标题');words(item.text,loc+' 原件文字')
    }
   }
   if(sp.echo!==undefined){
     const kset=new Set();
     must(Array.isArray(sp.echo)&&sp.echo.length<=20,loc+' echo 需是最多 20 个票据摘录');
     for(const t of sp.echo){
       must(object(t)&&['title','detail'].includes(t.part)&&!kset.has(t.key),loc+' 票据摘录须逐一指定唯一对象和字段');
       need(t.key,'echo.key');kset.add(t.key);locked.push(t.key);
       const source=show.pages.slice(0,i).find(q=>q.id===t.source);
       const hits=(source?.layouts||[]).filter(l=>l.type==='ticket-bank').flatMap(l=>l.cards).filter(c=>c.id===t.id);
       must(hits.length===1&&typeof hits[0][t.part]==='string'&&p.frame.inner.includes('<text data-object="'+t.key+'"'),loc+' echo 需要前页唯一原单和本页文字对象');
     }
   }
   const info=nativeTextInfo(p.frame.inner,layouts,locked);
   slots.push(info.slots);
   if(sp.edits!==undefined){
    must(object(sp.edits),loc+' edits 应为文字索引→字符串');
    for(const [n,v]of Object.entries(sp.edits))must(/^(?:0|[1-9]\d*)$/.test(n)&&Number(n)<info.count&&typeof v==='string'&&v.length<=50000,loc+' edits 的文字索引超界或内容无效：'+n);
   }
   // Actual SVG is synthesized from the validated graphics DSL. No rendered screenshot input.
   return {id:p.id,title:p.title,point:p.point,marks:p.marks,objects:[...names],art:scopeSVG(p.frame.inner,i),notes:sp.notes||'',material:sp.material,...(sp.echo?{echo:sp.echo}:{}),...(sp.sources?{sources:sp.sources}:{}),edits:sp.edits?{...sp.edits}:undefined,fixedTextKeys:info.fixed,editableCount:info.count,steps,layouts};
 });
 must(Array.isArray(show.cuts)&&show.cuts.length===pages.length-1,'show.cuts 需完整覆盖所有真实页界');
 const cuts=show.cuts.map((c,i)=>{
   const a=pages[i],b2=pages[i+1],loc=a.id+' → '+b2.id;
   must(object(c)&&c.from===a.id&&c.to===b2.id,loc+' 导演换场不相邻/顺序不符');
   must(shotTypes.has(c.type),loc+' 不支持的镜头：'+c.type);
   must(!Object.hasOwn(c,'viaArt'),loc+' 不接受传入的 viaArt；只使用已校验分镜中的原生 mid 图层');
   if(c.via!==undefined){
    must(c.type==='carry'&&object(c.via)&&Object.keys(c.via).every(k=>k==='source'||k==='target'),loc+' via 仅用于 carry，需 source/target 两个 mid 对象名');
    const m=compiled.cuts[i].mid;must(m,loc+' 缺少分镜的 mid 设计姿态');
    for(const k of ['source','target'])must(typeof c.via[k]==='string'&&m.objects.includes(c.via[k]),loc+' 中段的 '+k+' 对象未绑定：'+c.via[k]);
   }
   if(c.durationMs!==undefined)must(Number.isFinite(c.durationMs)&&c.durationMs>=120&&c.durationMs<=8000,loc+' 时长必须为120–8000ms');
   const ref=(p,k,f)=>must(typeof k==='string'&&p.objects.includes(k),loc+' '+f+' 未绑定对象：'+k);
   if(c.type==='carry'||c.type==='unfold'){
    ref(a,c.source,'source');ref(b2,c.target,'target');
    if(c.type==='unfold'){
     if(c.slot!==undefined)must(rectOK(c.slot),loc+' 折尺落点 slot 应是画布内 [x,y,w,h]');
     for(const k of ['spanLabel','unknownLabel'])if(c[k]!==undefined)must(typeof c[k]==='string',loc+' '+k+' 需为文本');
     for(const k of ['ground','textColor','color'])if(c[k]!==undefined)must(typeof c[k]==='string'&&/^#[0-9a-f]{6}$/i.test(c[k]),loc+' '+k+' 须为 #RRGGBB');
     must(a.layouts.some(l=>l.type==='accordion'&&l.object===c.source),loc+' unfold 需要源页的真实折尺对象');if(c.answer!==undefined)ref(b2,c.answer,'answer');}
    else {if(c.style!==undefined)must(['match','insert','inspect','write'].includes(c.style),loc+' carry.style 无效');if(c.proof!==undefined)ref(b2,c.proof,'proof');}
   }
   if(c.type==='count'){
    words(c.category,loc+' count.category');
    for(const [prop,page] of [['records',a],['units',b2]]){
     const rows=c[prop];must(Array.isArray(rows)&&rows.length>0&&rows.length<=(prop==='units'?6:20),loc+' count.'+prop+' 数量无效');
     const ids=new Set(),keys=new Set();for(const r of rows){must(object(r),loc+' 票据无效');words(r.id,loc+' id');words(r.category,loc+' category');ref(page,r.key,'count.'+prop);
      must(!ids.has(r.id)&&!keys.has(r.key),loc+' count.'+prop+' 出现重复 ID/key');ids.add(r.id);keys.add(r.key);}
    }
    for(const [page,mode,rows] of [[a,'pile',c.records],[b2,'units',c.units]]){
     const physical=page.layouts.filter(l=>l.type==='ticket-bank'&&l.mode===mode).flatMap(l=>l.cards);
     must(physical.length===rows.length&&rows.every(r=>physical.some(v=>v.id===r.id&&v.category===r.category&&v.key===r.key)),loc+' 镜头票据须与实际 '+mode+' 版式中的编号、类别及对象完全对应');
    }
    const pick=c.records.filter(r=>r.category===c.category);must(pick.length===c.units.length&&c.units.every(u=>u.category===c.category&&pick.some(r=>r.id===u.id)),loc+' 来源记录的 ID 和数量必须与目标单位一一对应');
    // v1 HTML edited only the visible copy. When the same pair of sources
    // still agrees, recover a one-sided edit by identity, never by guessing
    // from similar wording. Two incompatible user edits need reconciliation.
    const cards=p=>p.layouts.filter(l=>l.type==='ticket-bank').flatMap(l=>l.cards);
    for(const u of c.units){
      const r=pick.find(x=>x.id===u.id),origin=cards(a).find(x=>x.key===r.key),dest=cards(b2).find(x=>x.key===u.key);
      const left=slots[i].get(r.key),right=slots[i+1].get(u.key);
      for(const field of ['title','detail']){
        if(!left||!right||left[field]===undefined||right[field]===undefined||origin[field]!==dest[field])continue;
        const x=a.edits?.[left[field]],y=b2.edits?.[right[field]];
        if(x===undefined&&y===undefined)continue;
        must(x===undefined||y===undefined||x===y,loc+' 的 '+r.id+' 在原单和点算页有两种改法，请核对后再合并');
        (a.edits??={})[left[field]]=x??y;
        (b2.edits??={})[right[field]]=x??y
      }
    }
    ref(b2,c.resultKey,'resultKey');const fixedNum=nativeTextInfo(compiled.pages[i+1].frame.inner,b2.layouts,b2.fixedTextKeys).ink.get(c.resultKey)?.trim();
    must(typeof fixedNum==='string'&&/^\d+$/.test(fixedNum)&&Number(fixedNum)===pick.length,loc+' 画面上的实际总数须与被计数的票据完全一致');
    if(c.resultKeys!==undefined){must(Array.isArray(c.resultKeys),loc+' resultKeys 需为数组');for(const k of c.resultKeys)ref(b2,k,'resultKeys');}
    // A previously approved still may already print the answer in a small source legend.
    // Keep the source structure, but withhold those marked subtotals at every stop and on reverse.
    if(c.sourceResultKeys!==undefined){
     const ks=c.sourceResultKeys;must(Array.isArray(ks)&&new Set(ks).size===ks.length,loc+' sourceResultKeys 需要不重复的源页对象名');for(const k of ks){ref(a,k,'sourceResultKeys');must(!c.records.some(r=>r.key===k),loc+' 不能把原始票据作为小计隐藏');}
     a.steps=a.steps.map(s=>({...s,show:(s.show||[]).filter(k=>!ks.includes(k)),hide:[...new Set([...(s.hide||[]),...ks])]}));
    }
   }
   return c.via?{...c,viaArt:scopeSVG(compiled.cuts[i].mid.inner,"mid"+i)}:c;
 });
 if(show.title!==undefined)words(show.title,'show.title');
 return {format:'winter-deck-live/v1',title:show.title||compiled.title,pages,cuts};
}
