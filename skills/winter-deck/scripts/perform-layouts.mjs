#!/usr/bin/env node
// Four data-authored layouts; every caller uses the same accordion and ticket-bank as a bespoke director board.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL}from'node:url';import {buildPerformance} from './perform.mjs';
const S='PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif',F='Songti SC, Georgia, serif',M='Menlo, Consolas, monospace';
const named=(key,tag,attrs={},text,children)=>({...key&&{key},tag,attrs,...text!==undefined&&{text},...children&&{children}});
const rect=(x,y,width,height,fill)=>named(null,'rect',{x,y,width,height,fill});
const text=(x,y,s,size,fill,font=S,weight=500,key=null)=>named(key,'text',{x,y,fill,'font-size':size,'font-family':font,'font-weight':weight},s);
const rule=(x1,y1,x2,y2,stroke,width=1,key=null)=>named(key,'line',{x1,y1,x2,y2,stroke,'stroke-width':width});
const g=(key,x,y,rot=0)=>named(key,'g',{transform:'translate('+x+' '+y+') rotate('+rot+')'},undefined,[]);
const assert=(v,m)=>{if(!v)throw Error(m)};
const str=(v,p,max=90)=>{assert(typeof v==='string'&&v.trim()&&[...v].length<=max,p+' 需要 1–'+max+' 个字符');return v;};
export function fromBrief(d){
 str(d.title,'title',48);const s=d.span,f=d.field,b=d.selection;
 assert(s&&f&&b,'需要 span/field/selection');assert(Number.isInteger(s.units)&&s.units>=2&&s.units<=16,'单位数为 2–16');
 assert(Array.isArray(s.labels)&&s.labels.length===s.units&&s.labels.every(x=>typeof x==='string'&&x.length<=7),'每个单位需要一个短标签');
 for(const [o,keys]of [[s,['title','caption','unit','spanLabel','unknownLabel']],[f,['title','name','value','knownLabel','knownValue','caption']],[b,['title','category','caption','unit']]])for(const k of keys)str(o[k],k,['name','value','knownValue','knownLabel','category'].includes(k)?12:k==='unit'?4:k==='title'?16:44);
 const rec=b.records;assert(Array.isArray(rec)&&rec.length>=1&&rec.length<=6,'1–6 个真实独立项目');
 for(const r of rec){assert(/^[A-Za-z0-9_-]{1,16}$/.test(r.id),'使用简短唯一的项目 id');str(r.category,'category',10);str(r.title,'title',12);str(r.detail,'detail',17);}
 assert(new Set(rec.map(r=>r.id)).size===rec.length,'项目 id 不可重用');
 const selected=rec.filter(r=>r.category===b.category);assert(selected.length,'选中类别没有记录');
 const colors={ink:'#1C2625',paper:'#F3F0E7',accent:'#386B68',light:'#F4E9CD',...d.palette};assert(Object.values(colors).every(c=>/^#[\da-f]{6}$/i.test(c)),'只接受六位色值');
 const{ink,paper,accent,light}=colors,series=d.series?str(d.series,'series',40):d.title;
 const scene=(id,title,point,nodes)=>({id,title,short:title,point,frame:{nodes},marks:{}});
 const strip=scene('span',s.title,s.caption,[rect(0,0,1600,900,paper),text(75,83,series,28,ink,M),rule(72,113,1526,113,ink),text(66,279,s.title,104,ink,F,650),text(75,352,s.caption,33,ink),g('ruler',0,0)]);
 const form=scene('field',f.title,f.caption,[rect(0,0,1600,900,ink),text(80,140,f.title,80,paper,F,600),rect(75,265,1450,443,paper),text(130,350,f.knownLabel,41,ink),text(125,565,f.knownValue,91,ink,S,650),rule(820,318,820,651,ink),text(898,350,f.name,41,ink),rule(896,575,1436,575,accent,3,'field-line'),text(899,549,f.value,78,accent,F,600,'no-origin'),text(80,814,f.caption,36,paper)]);
 const cards=[],rnodes=[rect(0,0,1600,900,ink),text(80,87,series,27,paper,M),text(74,210,b.title,82,paper,F,610),text(79,275,b.caption,32,paper)];
 const cats=[...new Set(rec.map(x=>x.category))];
 rec.forEach((r,i)=>{
   const cols=Math.min(3,rec.length),w=cols===1?530:cols===2?500:416,x=cols===1?494:cols===2?196+(i%cols)*656:88+(i%cols)*491,y=340+Math.floor(i/cols)*252;
   const key='card-'+r.id;rnodes.push(g(key,x,y,i%2?2:-2));
   cards.push({...r,key,w,h:202,footer:r.category,mark:cats.indexOf(r.category)%2?'triangle':'circle',paper,accent});
 });
 const records=scene('pile',b.title,b.caption,rnodes);
 const len=selected.length,gutter=3,x0=478,totalW=1030,cw=(totalW-gutter*(len-1))/len;
 const countTitle=b.category+'：'+len+' '+b.unit;
 const unodes=[rect(0,0,1600,900,accent),text(75,85,series,27,light,M),text(73,220,b.category,88,light,F,650),text(60,655,String(len),340,light,F,600,'total'),text(84,754,b.unit,55,light),text(480,754,'每一联都保留来源编号。',35,light,S,500,'finish')];
 const units=selected.map((r,i)=>{const key='unit-'+r.id;unodes.push(g(key,x0+i*(cw+gutter),358));return{...r,key,w:cw,h:240,footer:r.category,mark:'triangle',paper,accent};});
 const count=scene('total',countTitle,'只数 '+b.category+' 的原始项目。',unodes);
 const pages=[strip,form,records,count],cuts=pages.slice(1).map((p,i)=>({from:pages[i].id,to:p.id,kind:'cut',note:'放映配置指定此页边界的实时画法。'}));
 const spec=(p,extra={})=>({id:p.id,notes:p.point,...extra});
 const show={version:1,title:d.title,pages:[
  spec(strip,{layouts:[{type:'accordion',object:'ruler',units:s.units,labels:s.labels.slice(),unit:s.unit,color:accent,ink:light,box:[145,394,1270,389]}]}),spec(form),
  spec(records,{layouts:[{type:'ticket-bank',mode:'pile',cards}]}),
  spec(count,{layouts:[{type:'ticket-bank',mode:'units',cards:units}]})],
  cuts:[{from:'span',to:'field',type:'unfold',source:'ruler',target:'field-line',answer:'no-origin',spanLabel:s.spanLabel,unknownLabel:s.unknownLabel,ground:paper,textColor:ink,durationMs:2520},
   {from:'field',to:'pile',type:'cut'},
   {from:'pile',to:'total',type:'count',category:b.category,records:cards.map(({id,category,key})=>({id,category,key})),units:units.map(({id,category,key})=>({id,category,key})),resultKey:'total',resultKeys:['finish'],paperBg:accent,stageBg:ink,durationMs:2230}]};
 return {board:{title:d.title,pages,cuts},show};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const [brief,flag,dest]=process.argv.slice(2);const usage='node perform-layouts.mjs <brief.json> --out <new-directory>';
 try{if(brief==='--help'){console.log(usage)}else{if(!brief||flag!=='--out'||!dest)throw Error(usage);const {board,show}=fromBrief(JSON.parse(fs.readFileSync(brief,'utf8')));
 const dir=path.resolve(dest);if(fs.existsSync(dir)&&fs.readdirSync(dir).length)throw Error('请提供新的空目录，保留已有作品');fs.mkdirSync(dir,{recursive:true});
 for(const [n,o]of Object.entries({board,show}))fs.writeFileSync(path.join(dir,n+'.json'),JSON.stringify(o,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(buildPerformance(path.join(dir,'board.json'),path.join(dir,'show.json'),path.join(dir,'presentation.html'))));}}
 catch(e){console.error(e.message);process.exitCode=1;}
}
