import {back} from './tail-scenes.mjs';
const fail=m=>{throw Error('red-fold-11 / tail: '+m);};
const plain=o=>o&&typeof o==='object'&&!Array.isArray(o);
function keys(o,list,k){if(!plain(o))fail(k+' 需为对象');for(const q of Object.keys(o))if(!list.includes(q))fail(k+'.'+q+' 不是支持字段');}
function str(v,max,w){if(typeof v!=='string'||!v.trim()||[...v].length>max||/[\p{Cc}\p{Cf}]/u.test(v))fail(w+' 必须为 1–'+max+' 字单行纯文字');return v.trim();}
function img(v,w){if(v===undefined)return;str(v,240,w);if(v.startsWith('/')||v.includes('\\')||v.includes(':')||/[?#]/.test(v)||v.split('/').some(x=>!x||x==='.'||x==='..')||!/[.](?:png|webp|jpe?g)$/i.test(v))fail(w+' 只接受项目内相对 PNG、JPEG 或 WebP 文件');}
function fields(o,s,extra=[],k=''){keys(o,[...Object.keys(s),...extra],k);for(const f in s)str(o[f],s[f],k+'.'+f);}
const size=s=>[...s].reduce((a,c)=>a+(/\s/.test(c)?.33:/[A-Za-z0-9]/.test(c)?.68:/[\u0000-\u007f]/.test(c)?.46:1.02),0);
function validate(d){
 keys(d,['rules','check','practice','closing','notes'],'tail');const {rules:q,check:c,practice:p,closing:e}=d;
 fields(q,{headline:22,intro:55,guard:18,foot:44},['lines'],'rules');
 if(!Array.isArray(q.lines)||q.lines.length!==4)fail('rules.lines 必须有4条');q.lines.forEach((l,i)=>fields(l,{tag:6,text:31},[],'rules.lines['+i+']'));
 if(!q.lines[3].text.includes(q.guard))fail('guard 必须逐字摘自第4条规则');
 fields(c,{title:32,who:10,leftLabel:9,rightLabel:9,leftNote:24,answer:22,quote:54,sourceTag:30},['quoteImage'],'check');img(c.quoteImage,'check.quoteImage');
 fields(p,{headline:13,sheetTitle:24,sourceTag:30,reviewTitle:22,contrast:23},['minutes','columns','records'],'practice');
 if(!Number.isInteger(p.minutes)||p.minutes<1||p.minutes>59)fail('minutes 必须是1–59分钟');
 if(!Array.isArray(p.columns)||p.columns.length!==3)fail('columns 依次填分类、承接、期限三列名');p.columns.forEach((a,i)=>str(a,6,'practice.columns['+i+']'));
 if(!Array.isArray(p.records)||p.records.length!==3)fail('records 必须为三条练习记录');p.records.forEach((a,i)=>{
  fields(a,{id:6,subject:13,quote:110,type:9,task:17,owner:10,due:8},i===1?['excerpt','quoteImage','taskLead']:i===0?['excerpt','quoteImage']:[],'practice.records['+i+']');
  if(!/^[A-Za-z0-9][A-Za-z0-9._-]{0,5}$/.test(a.id))fail('记录 id 限1–6位字母、数字、点、横线或下划线');
  if(a.excerpt!==undefined){str(a.excerpt,32,'excerpt');if(!a.quote.includes(a.excerpt))fail('excerpt 必须连续摘自同记录的 quote');}
  if(i<2&&!a.excerpt&&!a.quoteImage&&[...a.quote].length>32)fail('长引文需要提供32字以内的 excerpt 或图片');img(a.quoteImage,'practice.records.quoteImage');
  // Two outer rows use the canvas' shared ledger motif: it has an exact typographic budget.
  if(i!==1&&(size(a.task)>13.4||size(a.type)>6.4||size(a.owner)>6.0||size(a.due)>5.8))fail('外侧两行的 task/type/owner/due 过长；写短名，长解释放 quote 或 notes');
 });if(new Set(p.records.map(a=>a.id)).size!==3)fail('三条练习记录的 id 不可重复');
 fields(e,{title:20,subtitle:50,ask:46},[],'closing');
 if(d.notes!==undefined){if(!Array.isArray(d.notes)||d.notes.length!==5)fail('notes 应有5条，对应07–11页');d.notes.forEach((a,i)=>str(a,1600,'notes['+i+']'));}
}
// 第 10 页的特写和第 11 页的台账必须来自同一条承诺，而不是从另一个动作推断。
function checkedReview(p){
 const r=p.records[1];
 const speaker=r.quote.match(/^([^：:]+)[：:]/u)?.[1].trim();
 if(speaker!==r.owner)fail('第 2 条只适用于署名的本人承诺：quote 以“承接人：”开头，不能把接收结果的人当承接人');
 const clause=r.quote.slice(r.quote.search(/[：:]/u)+1).trim().split(/[，。！？；,;!?]/u)[0].trim();
 // 明示任务起点，避免把“补录复测值”悄悄缩成“复测值”。旧材料最少也要对上原句末尾。
 const exactTask=r.taskLead===undefined ? clause.endsWith(r.task) : clause===str(r.taskLead,14,'taskLead')+r.task;
 if(!exactTask || (r.excerpt!==undefined && !r.excerpt.includes(r.task)))
  fail('第 2 条 taskLead + task 必须逐字还原首句承诺，所选 excerpt 也须包含完整 task');
 if(!['未说明','未注明','未提供'].includes(r.due) && !r.quote.includes(r.due))
  fail('第 2 条期限或签发状态必须有本条 quote 原文；未提及请写“未说明”');
 const parts=p.reviewTitle.split('{task}');
 if(parts.length>2 || (parts.length===1 && !p.reviewTitle.includes(r.task)))
  fail('reviewTitle 请用“谁负责{task}？”或逐字包含第 2 条的完整 task');
 const reviewTitle=str(parts.join(r.task),22,'展开后的 reviewTitle');
 return {...p,reviewTitle};
}
export function makeTail(input,shared={}){
 validate(input);
 return back(input,shared,checkedReview(input.practice));
}
