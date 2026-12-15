import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {annualBrief} from '../skills/winter-deck/runtime/edition/annual.mjs';
import {planEdition,composeEdition} from '../skills/winter-deck/runtime/edition/core.mjs';
import {makeKit,prepareBook,run,extractEdition} from '../skills/winter-deck/scripts/edition.mjs';
import {runAnnual} from '../skills/winter-deck/scripts/annual.mjs';

const {kit,makers}=await makeKit([]);
const base={format:'winter-annual/v1',title:'门店年度汇报',period:'年度抽查',role:'门店运营',venue:'stage',example:true};
const orders='今年订单按时发货率达到了100%，库房在每天晚班交接前都会逐笔核对出库记录，避免遗漏客户临时补单。仅统计三家试点门店的到店自提订单，不含线上订单和其他门店。';
const tickets='我们今年把所有工单都接入了新的排队系统，每周核对等待时间，并且安排了专人跟进处理进度。这里的‘所有’，仅指试点三家门店，线上渠道和其他门店均未纳入。';
const annual=(outline,venue='stage')=>annualBrief({...base,venue,outline});
const plan=b=>planEdition(b,makers);
const chart=()=>{
 const src=JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/annual/support.json',import.meta.url)));
 src.outline='[对比]';src.comparison.result='两组的转接记录';
 const [a,b]=src.comparison.groups;
 a.label='{{a}} 类工单';b.label='{{b}} 类工单';
 return src;
};
const labels=b=>plan(b).pages[1].strips.map(x=>x.label);
const collide=/组名.*(不同|改名|区分|重名|相同)/;

test('the actual two annual claims keep their original scope and spelling on one screen in both venues',()=>{
 for(const [title,body] of [['订单履约',orders],['工单接入',tickets]])for(const venue of ['stage','review']){
  const brief=annual(title+'\n'+body,venue);
  assert.equal(brief.pages.length,1);
  const [p]=brief.pages;
  assert.equal(p.title,title);assert.equal(p.body,body);assert.equal(p.verbatim,true);
  assert.equal(plan(brief).pages[1].body,body);
 }
});
test('natural limits, quoted quantifiers, clause boundaries and soft/hard line wraps are not new results',()=>{
 const lead='我们把所有报修单接入了值班台。为避免重复派单，每晚交班前由两名值班同事核对来电、转派和维修单号，修改记录保留在同一张表里。';
 for(const line of ['仅统计三家门店提交的维修申请。','只统计试点门店提交的申请，不含线上业务。','这里的“所有”仅指本季度试点门店的记录。','仅指门店提交的申请，不包含外部渠道。','范围说明：仅纳入直营门店，线上订单另算。','限制及例外：\n只接入试点柜台，外包业务不在本次范围内。','注：以上数据仅覆盖三家试点门店。','（不含网络渠道以及其他分店的申请。）','统计口径：试点区内，外包和网络渠道除外。','这里的‘所有’，\n仅指试点门店；其他门店均未纳入。']){
  for(const sep of ['','\n','\r\n','\n\n','\r\n \r\n']){
   const raw=lead+sep+line,brief=annual('报修接入\n'+raw);
   assert.equal(brief.pages.length,1,line+' / '+JSON.stringify(sep));
   assert.equal(brief.pages[0].body,raw.replace(/\r\n?/g,'\n'));
  }
 }
});
test('a qualification can precede the result or sit beyond a bridging sentence; ordinary headings stay separate',()=>{
 const scope='本次只统计三家试点门店提交的到店订单，不含线上渠道及异地业务。';
 const claim='今年订单按时发货率达到 100%。';
 const via='为此，库房每晚交接时逐笔核对当天出库记录，并在交班前再次检查临时补单。';
 for(const body of [scope+'\n'+claim+via,claim+via+'；'+scope,claim+'\n'+via+'\n\n'+scope]){
  const b=annual('订单履约\n'+body+'\n\n下一步\n下月核对线上待办。');
  assert.deepEqual(b.pages.map(p=>p.title),['订单履约','下一步']);
  assert.equal(b.pages[0].body,body);
 }
});
test('notes are not new headings, but a new question about scope is still a separate section',()=>{
 const first='今年订单按时发货率为100%。'+'每日交班前逐笔核对每家门店上传的出库和补单记录。'.repeat(2);
 for(const note of ['本指标只涵盖三个仓库。','这里说的“全部”是指三家门店。','适用条件：只对试点门店有效。','其他门店除外。','其中，其他门店未纳入。','例外：\n异地调货的单子另计。','提示：只统\n计三家试点门店。']){
  const raw=first+'\n\n'+note;
  const pages=annual('订单履约\n'+raw+'\n\n统计范围扩大以后，怎么比较？\n明年改用同店记录。').pages;
  assert.deepEqual(pages.map(p=>p.title),['订单履约','统计范围扩大以后，怎么比较？'],note);
  assert.equal(pages[0].body,raw);
 }
});
test('if the claim and its limits cannot be kept together, request an edit without changing the input',()=>{
 const src={...base,outline:'本期结果\n按时率达到 100%。'+'交班前核对订单备注和补单记录。'.repeat(12)+'仅统计试点门店，不含线上渠道。'};
 const before=structuredClone(src);assert.throws(()=>annualBrief(src),/同屏|同页/);assert.deepEqual(src,before);
 const annualInput=chart();annualInput.outline+=' \n\n仅统计试点门店，不含其他渠道。';
 assert.throws(()=>annualBrief(annualInput),/统计范围|同屏/);
});
test('validate the two printed names after expansion, without mutating source, amounts or earlier valid draft',()=>{
 const original=annualBrief(chart()),changed=structuredClone(original);
 assert.deepEqual(labels(original),['2 类工单','8 类工单']);
 changed.pages[0].data.groups[1].values=[21,20];
 const copy=structuredClone(changed);assert.throws(()=>plan(changed),collide);
 assert.deepEqual(changed,copy);assert.deepEqual(labels(original),['2 类工单','8 类工单']);
 const [a,b]=changed.pages[0].data.groups;
 for(const v of ['{{b}}类工单',' 2  类工单 ','2\u00a0类工单','2\u3000类 工单','2\t类\n工单','2\u200b类工单','{{b}} {{counter}}工单']){
  b.label=v;assert.throws(()=>plan(changed),collide,v);
 }
 b.label='\u200b\u2060';assert.throws(()=>plan(changed),/组名/);
 a.label='{{left}} 件';b.label='{{right}} 件';b.values=[35,41];
 assert.throws(()=>plan(changed),collide);
});
test('two different names stay legal for equal counts, ties, zeros, reversed totals and literal braces',async()=>{
 const b=annualBrief(chart()),p=b.pages[0],[a,c]=p.data.groups;
 a.label='登录 {{a}} 类';c.label='退款 {{b}} 类';
 for(const [v,relation] of [[[21,20],'还多'],[[35,41],'一样多'],[[40,41],'少'],[[0,0],'还多']]){
  c.values=v;assert.deepEqual(labels(b),['登录 2 类','退款 2 类']);
  assert.equal(plan(b).pages[1].totals.relation,relation);
  for(const direction of ['print','scope','block']){
   const book=await prepareBook(b,makers),html=composeEdition(kit,book,direction),saved=extractEdition(html);
   assert.deepEqual(saved.pages,b.pages);assert.deepEqual(labels(saved),labels(b));
  }
 }
 p.verbatim=true;a.label='{{a}} 类工单';c.label='{{b}} 类工单';
 assert.deepEqual(labels(b),['{{a}} 类工单','{{b}} 类工单']);
});
test('CLI check, both selectors and builders reject display collisions without writing or replacing an existing file',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'winter-annual-scope-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const f=name=>path.join(dir,name),src=chart();src.comparison.groups[1].values=[21,20];
 fs.writeFileSync(f('work.json'),JSON.stringify(src));fs.writeFileSync(f('bad.json'),JSON.stringify(annualBrief(src)));
 fs.writeFileSync(f('good.html'),'earlier valid file');
 for(const [fn,args] of [[run,['check',f('bad.json')]],[run,['build',f('bad.json'),'--direction','block','--out',f('good.html')]],[run,['samples',f('bad.json'),'--out',f('bad.html')]],[runAnnual,['samples',f('work.json'),'--out',f('bad.html')]],[runAnnual,['brief',f('work.json'),'--out',f('result.json')]]]){
  await assert.rejects(fn(args),collide);
 }
 assert.equal(fs.readFileSync(f('good.html'),'utf8'),'earlier valid file');assert.equal(fs.existsSync(f('bad.html')),false);assert.equal(fs.existsSync(f('result.json')),false);
});
