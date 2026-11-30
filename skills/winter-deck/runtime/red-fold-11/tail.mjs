// Native paper compositions and camera anchor IDs are owned by the template.
// Each worksheet value is filled once, reused by the handoff and final ledger.
import {readFileSync} from 'node:fs';
const art=JSON.parse(readFileSync(new URL('./tail-art.json',import.meta.url),'utf8'));
const fail=m=>{throw Error('red-fold-11 / tail: '+m);};
const plain=o=>o&&typeof o==='object'&&!Array.isArray(o);
function keys(o,list,k){if(!plain(o))fail(k+' 需为对象');for(const q of Object.keys(o))if(!list.includes(q))fail(k+'.'+q+' 不是支持字段');}
function str(v,max,w){if(typeof v!=='string'||!v.trim()||[...v].length>max||/[\p{Cc}\p{Cf}]/u.test(v))fail(w+' 必须为 1–'+max+' 字单行纯文字');return v.trim();}
function img(v,w){if(v===undefined)return;str(v,240,w);if(v.startsWith('/')||v.includes('\\')||v.includes(':')||/[?#]/.test(v)||v.split('/').some(x=>!x||x==='.'||x==='..')||!/[.](?:png|webp|jpe?g)$/i.test(v))fail(w+' 只接受项目内相对 PNG、JPEG 或 WebP 文件');}
function fields(o,s,extra=[],k=''){keys(o,[...Object.keys(s),...extra],k);for(const f in s)str(o[f],s[f],k+'.'+f);}
const size=s=>[...s].reduce((a,c)=>a+(/\s/.test(c)?.33:/[A-Za-z0-9]/.test(c)?.68:/[\u0000-\u007f]/.test(c)?.46:1.02),0);
const J=v=>JSON.parse(JSON.stringify(v));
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
  fields(a,{id:6,subject:13,quote:110,type:9,task:17,owner:10,due:8},i<2?['excerpt','quoteImage']:[],'practice.records['+i+']');
  if(!/^[A-Za-z0-9][A-Za-z0-9._-]{0,5}$/.test(a.id))fail('记录 id 限1–6位字母、数字、点、横线或下划线');
  if(a.excerpt!==undefined){str(a.excerpt,32,'excerpt');if(!a.quote.includes(a.excerpt))fail('excerpt 必须连续摘自同记录的 quote');}
  if(i<2&&!a.excerpt&&!a.quoteImage&&[...a.quote].length>32)fail('长引文需要提供32字以内的 excerpt 或图片');img(a.quoteImage,'practice.records.quoteImage');
  // Two outer rows use the canvas' shared ledger motif: it has an exact typographic budget.
  if(i!==1&&(size(a.task)>13.4||size(a.type)>6.4||size(a.owner)>6.0||size(a.due)>5.8))fail('外侧两行的 task/type/owner/due 过长；写短名，长解释放 quote 或 notes');
 });if(new Set(p.records.map(a=>a.id)).size!==3)fail('三条练习记录的 id 不可重复');
 fields(e,{title:20,subtitle:50,ask:46},[],'closing');
 if(d.notes!==undefined){if(!Array.isArray(d.notes)||d.notes.length!==5)fail('notes 应有5条，对应07–11页');d.notes.forEach((a,i)=>str(a,1600,'notes['+i+']'));}
}
const named=(o,key)=>key.split('.').reduce((a,i)=>Object.hasOwn(a,i)?a[i]:fail('未知版式字段 '+key),o);
function fontFit(a,t,w){const n=Number(a['font-size']);if(Number.isFinite(n)&&size(t)*n>w)a['font-size']=Math.max(10,Math.floor(w/size(t)));}
function makeNode(el,ctx) {
 const n={...el};
 if(n.slot){n.text=named(ctx,n.slot);n.attrs={...n.attrs};fontFit(n.attrs,n.text,n.maxWidth);delete n.slot;delete n.maxWidth;}
 if(n.quoteSlot){const o=named(ctx,n.quoteSlot.replace(/\.quote$/,'')),a=n.attrs;delete n.quoteSlot;
  if(o.quoteImage){n.tag='image';n.attrs={...a,href:o.quoteImage};}
  else{const {x,y,width,height}=a;n.tag='text';n.text=o.excerpt||o.quote;n.attrs={x:x+8,y:y+height*.66,fill:'#292A23','font-size':Math.round(Math.min(height*.53,37)),'font-family':'Songti SC, STSong, Noto Serif CJK SC, Georgia, serif','font-weight':560};fontFit(n.attrs,n.text,width-16);}
 }
 if(n.children)n.children=n.children.map(x=>makeNode(x,ctx));
 if(n.with)n.with=Object.fromEntries(Object.entries(n.with).map(([k,v])=>[k,typeof v==='string'&&v.startsWith('@')?named(ctx,v.slice(1)):v]));
 return n;
}
export function makeTail(input,shared={}){
 validate(input);const {rules,check,practice,closing}=input,[r0,r1,r2]=practice.records;
 const ctx={...input,r0,r1,r2,timer:String(practice.minutes).padStart(2,'0')+':00',timeDetail:practice.minutes+' 分钟，整理三行',exerciseFoot:'三条输入：'+practice.records.map(r=>r.id).join(' / ')+'。',reviewSlug:r1.id+'  /  '+practice.columns[1],dueLine:practice.columns[2]+'：'+r1.due,sourceLine0:r0.id+'  /  '+r0.type,sourceLine1:r1.id+'  /  '+r1.type,proofLabel:r1.id+' 原文',sourceTrail:practice.records.map(r=>r.id).join('   /   ')+'　·　'+practice.sourceTag,blankTitle:r1.id+'   '+practice.columns[1],returnFoot:'归回工作表的 '+r1.id+' 行'};
 const nativeFrame=f=>({nodes:f.nodes.map(n=>makeNode(n,ctx))});
 const titles=[rules.headline,check.title,practice.sheetTitle,practice.reviewTitle,closing.title];
 const points=[rules.intro,check.answer,ctx.timeDetail,practice.contrast,closing.subtitle];
 const brief=['规则','辨别','练习','回填','交付'];
 const pages=art.pages.map((p,i)=>({id:p.id,title:titles[i],short:brief[i],point:points[i],marks:J(p.marks),frame:nativeFrame(p.frame)}));
 const copy=rules.lines.map((l,i)=>String(i+1)+'. '+l.text).join('\n')+'\n'+rules.foot;
 const exercises=practice.records.map(r=>r.id+' ｜ '+r.quote).join('\n');
 const notes=input.notes||[rules.intro,'先分开两栏判断，再揭示结论：'+check.answer,'暂停 '+practice.minutes+' 分钟。交出三条记录后再看讲评。','先找 '+r1.id+' 的原话，再把 '+r1.owner+' 写入空栏。',closing.ask];
 const tags=(...ls)=>ls.map(label=>({label}));
 const steps=[
   [{label:rules.lines[0].tag},{label:rules.lines[1].tag+' / '+rules.lines[2].tag,show:['format-instruction']},{label:rules.lines[3].tag,show:['format-instruction','check-instruction']}],
   [{label:check.leftLabel+' / '+check.rightLabel},{label:'核对原句',show:['unclaimed-answer']}],tags(practice.headline),tags(practice.reviewTitle),tags(closing.title)];
 const shows=pages.map((p,i)=>({id:p.id,notes:notes[i],steps:steps[i]}));
 shows[0].material={label:'复制四条规则',text:copy};
 shows[2].material={label:'复制练习材料',text:practice.sheetTitle+'\n'+practice.sourceTag+'\n\n'+exercises+'\n\n请交出三行：编号｜'+practice.columns[0]+'｜事项｜'+practice.columns[1]+'｜'+practice.columns[2]+'。另列一项需要追问的问题。'};
 const cuts=[{from:'06',to:'07',type:'cut'},
 {from:'07',to:'08',type:'carry',source:'owner-rule',target:'not-assigned',style:'inspect',durationMs:1850,via:{source:'via-arrival',target:'via-departure'}},
 {from:'08',to:'09',type:'cut'},
 {from:'09',to:'10',type:'carry',source:'owner-slot',target:'verified-owner',style:'write',durationMs:1970,proof:'verb-original',via:{source:'via-arrival',target:'via-arrival'}},
 {from:'10',to:'11',type:'carry',source:'verified-owner',target:'ledger-owner',style:'match',durationMs:1710,via:{source:'via-arrival',target:'via-arrival'}}];
 const bcuts=[{kind:'cut',note:'计数落稳后进入规则页。'},
 {kind:'reframe',fromMark:'rule',toMark:'question',subject:rules.guard,note:check.answer},
 {kind:'cut',note:'收起上一例，换一份待填的工作底稿。'},
 {kind:'reframe',fromMark:'blank-owner',toMark:'owner',subject:r1.id+' / '+practice.columns[1],note:practice.contrast},
 {kind:'match',fromMark:'owner',toMark:'row2',subject:r1.owner,note:closing.subtitle}];
 const boardCuts=cuts.map(({from,to},i)=>({from,to,...bcuts[i],...(art.mids[from]?{mid:nativeFrame(art.mids[from])}:{})}));
 return{pages,shows,cuts,boardCuts};
}
