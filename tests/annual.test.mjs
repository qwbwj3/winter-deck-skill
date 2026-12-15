import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import {annualBrief} from '../skills/winter-deck/runtime/edition/annual.mjs';
import {projectStrips} from '../skills/winter-deck/runtime/edition/contribution.mjs';
import {planEdition,composeEdition} from '../skills/winter-deck/runtime/edition/core.mjs';
import {makeKit,extractEdition,prepareBook,chooserDocument} from '../skills/winter-deck/scripts/edition.mjs';
import {runAnnual} from '../skills/winter-deck/scripts/annual.mjs';
const fixture=id=>JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/annual/'+id+'.json',import.meta.url)));
const {kit,makers}=await makeKit([]);
const minimal={format:'winter-annual/v1',title:'交接记录',role:'前台',period:'十一月',venue:'review',example:false};
const build=x=>planEdition(annualBrief(x),makers);
test('short outline keeps the first words, order, repeated titles, exclusions and literal inline tokens',()=>{
 const outline='门店交接\n先留原单。\n不包括加盟店。\n\n异常情况\n{{数量}} 不代表人次，A & B。\n\n门店交接';
 const b=annualBrief({...minimal,outline}),raw=structuredClone(b);
 const p=planEdition(b,makers);assert.deepEqual(b,raw);
 assert.deepEqual(p.pages.slice(1).map(p=>p.title),['门店交接','异常情况','门店交接']);
 assert.equal(p.pages[1].body,'先留原单。\n不包括加盟店。');
 assert.equal(p.pages[2].body,'{{数量}} 不代表人次，A & B。');assert.equal(p.pages[3].body,undefined);
 assert.ok(!p.pages.some(x=>x.type==='contribution'||x.data));assert.doesNotMatch(JSON.stringify(b),/提升|年度|客户服务组/);
});
test('stage splits by sentence without truncating, extrapolating or dropping exceptions',()=>{
 const body='已经登记的记录保留交接时间和下一位接手人。'.repeat(9)+'\n未登记的外部记录除外。';
 const review=build({...minimal,outline:'处理范围\n'+body}),stage=build({...minimal,venue:'stage',outline:'处理范围\n'+body});
 assert.ok(stage.pages.length>review.pages.length);
 for(const draft of [review,stage])assert.equal(draft.pages.slice(1).map(x=>x.body).join(''),body);
 assert.throws(()=>build({...minimal,outline:'范围\n'+'甲'.repeat(181)}),/截断|换行/);
 assert.throws(()=>build({...minimal,outline:Array(37).fill('报修').join('\n\n')}),/36/);
 assert.throws(()=>build({...minimal,outline:'只有标题',autoMetrics:true}),/不支持/);
});
test('no measurements: preserve the change, its evidence, and an explicit unknown as plain text',()=>{
 const x=build(fixture('design'));const p=x.pages.find(p=>p.type==='change');
 assert.equal(p.before,'采购在群里翻文件，看哪一版发得最晚。');assert.match(p.after,/签样单/);assert.match(p.evidence,/印刷文件/);
 assert.ok(x.pages.every(q=>!q.data));assert.match(x.pages[3].body,/查不到/);
 const noProof=build({...minimal,outline:'录入方式\n原来：现场登记。\n现在：线上填写。'});
 assert.equal(noProof.pages[1].evidence,undefined);assert.equal(noProof.pages[1].count,2);
});
test('one data change reverses the claim; equality and a zero record do not invent a winner or a sliver',()=>{
 const src=fixture('support'),get=()=>build(src).pages[2],p=get();
 assert.deepEqual(p.strips.map(g=>g.sum),[76,41]);assert.equal(p.totals.total,'117');assert.match(p.result,/还多/);
 src.comparison.groups[0].values=[0,1];assert.match(get().result,/少/);
 src.comparison.groups[0].values=[0,41];const tie=get();assert.match(tie.result,/和其余 8 类加起来一样多/);
 assert.equal(tie.totals.delta,'0');
 const empty=projectStrips(tie.strips,1)[0][0];assert.equal(empty.side[1][0],empty.side[0][0]);
 src.comparison.groups[1].values=[0];src.comparison.groups[0].values=[0];
 assert.equal(get().totals.total,'0');assert.ok(!JSON.stringify(projectStrips(get().strips,1)).includes('null'));
});
test('two orientations independently encode count and sum; all intermediate seam anchors survive reversal',()=>{
 const p=build(fixture('support')).pages[2],start=projectStrips(p.strips,0),end=projectStrips(p.strips,1);
 const len=(row,face)=>row.reduce((s,q)=>s+q[face][1][0]-q[face][0][0],0);
 assert.equal(len(start[0],'face')/len(start[1],'face'),2/8);
 assert.ok(Math.abs(len(end[1],'side')/len(end[0],'side')-41/76)<1e-10);
 for(const row of start)for(const q of row)assert.equal(q.side[1][0],q.side[0][0]);
 for(const row of end)for(const q of row)assert.equal(q.face[1][0],q.face[0][0]);
 for(let i=0;i<=100;i++)for(const row of projectStrips(p.strips,i/100)){
   row.forEach((q,k)=>{
     if(k)assert.deepEqual(q.face[0],row[k-1].side[1]);
     for(const [x,y] of Object.values(q).flat()){assert.ok(x>=0&&x<1000.00001);assert.ok(y>=0&&y<=200)}
   });
 }
 assert.deepEqual(start,projectStrips(p.strips,0));
});
test('no chart without explicit placement; reject missing, negative and ambiguous inputs',()=>{
 for(const value of [null,undefined,-1,'12',1.5,Infinity,1e11]){
   const x=fixture('support');x.comparison.groups[0].values[0]=value;assert.throws(()=>build(x),/整数/);
 }
 for(const change of [x=>delete x.comparison,x=>x.outline='提交了设计稿',x=>x.comparison.groups[0].label=x.comparison.groups[1].label,
   x=>x.comparison.source='',x=>x.comparison.groups[0].values=[],x=>x.comparison.result='{{stale}}',x=>x.outline+='\n\n[对比]']){
   const x=fixture('support');change(x);assert.throws(()=>build(x));
 }
});
test('three professions × two venues × three directions can reopen from one HTML with no runtime request or link to other examples',async()=>{
 for(const id of ['support','design','operations'])for(const venue of ['review','stage']){
   const b=annualBrief({...fixture(id),venue}),book=await prepareBook(b,makers);
   for(const dir of ['print','block','scope']){
    const html=composeEdition(kit,book,dir);
    assert.deepEqual(extractEdition(html),{...b,direction:dir});
    assert.equal(composeEdition(kit,{brief:extractEdition(html)},dir),html);
    assert.doesNotMatch(html,/<script[^>]+\bsrc=|<link[^>]+href=|<img[^>]+src="https?:/i);
    if(id!=='design')assert.doesNotMatch(html,/哪一版能下厂/);
   }
 }
});
test('offline desk preserves author files; HTML-like copy is data, not markup',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'annual-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'desk.html');await runAnnual(['desk','--out',file]);
 const h=fs.readFileSync(file,'utf8');assert.match(h,/用我的内容/);assert.doesNotMatch(h,/\bfetch\(|XMLHttpRequest/);
 new vm.Script(h.split('</script><script>')[1].split('</script>')[0]);
 await assert.rejects(runAnnual(['desk','--out',file]),/exist/);
 const b=annualBrief({...minimal,outline:'工单\n</script><b>样本</b>'});
 const html=chooserDocument(kit,[await prepareBook(b,makers)]);assert.doesNotMatch(html,/<b>样本/);
});

test('word processor trailing lines do not demote before/after to plain prose, and a bare marker needs its own paragraph',()=>{
 const draft=build({...minimal,outline:'\r\n  \r\n退货登记\r\n原来：签收就上架。\r\n现在：验完才上架。\r\n依据：可查验收单。\r\n  \r\n'});
 assert.equal(draft.pages[1].type,'change');assert.equal(draft.pages[1].evidence,'可查验收单。');
 const part=build({...minimal,outline:'如何写 [对比] 标记\n【不要改】{{name}}\n'});
 assert.equal(part.pages[1].body,'【不要改】{{name}}');
 const x=fixture('support');x.comparison.result='本组 {{left}';assert.throws(()=>build(x),/占位符/);
});
test('a dominant record at either end cannot leave the plot even during the 3D turn',()=>{
 for(const j of [0,23,47]){
  const raw=fixture('support'),[a,b]=raw.comparison.groups;a.values=Array(48).fill(0);a.values[j]=999999999;b.values=[1];
  const p=build(raw).pages[2];
  for(let i=0;i<=100;i++)for(const row of projectStrips(p.strips,i/100)){
    for(const q of row)for(const [x,y] of Object.values(q).flat())assert.ok(x>=-1e-6&&x<=1000.00001&&y>=0&&y<=200);
  }
  a.values.fill(999999999);const p2=build(raw).pages[2];assert.equal(p2.totals.left,'47,999,999,952');assert.equal(p2.totals.delta,'47,999,999,951');
 }
});
test('continuation pages preserve the condition of a dependent result, not just every character',()=>{
 for(const venue of ['stage','review']){
  const sample={...fixture('operations'),venue},logical=sample.outline.split('\n\n')[2].split('\n').slice(1).join('\n');
  const pages=build(sample).pages.filter(p=>p.title==='为什么还有对不上的单子？');
  assert.equal(pages.map(p=>p.body).join(''),logical);
  assert.ok(pages.some(p=>p.body.includes('按签收时间看，仓里已经有货；按可售时间看，当天还不能出库。')));
  const dependent=pages.find(p=>p.body.includes('这种情况'));
  assert.match(dependent.body,/门店直接把鞋交给维修点/);
  assert.match(dependent.body,/不能把没查到的记录当作丢失/);
  for(const p of pages)assert.doesNotMatch(p.body.trimStart(),/^(这种情况|其中|但是|因此|对此|不过)/);
 }
});
test('even a forced break must not orphan pronouns, close quotes or separate a warning from its condition',()=>{
 const first='门店退货要先按箱查验，签收只确认外箱到仓，并不能说明货物可以上架。';
 const limited='如果货物没有经过仓库，就要去门店核对原单。这种情况不能按货物丢失处理。';
 const txt=first.repeat(2)+'\n'+limited+'\n'+'主管写下“签收不是验收。请先核对货号。”并在单上签了名字。';
 const d=build({...minimal,venue:'stage',outline:'退货登记\n'+txt});
 const chunks=d.pages.slice(1).map(p=>p.body);
 assert.equal(chunks.join(''),txt);
 assert.ok(chunks.some(s=>s.includes(limited)));assert.ok(chunks.some(s=>s.includes('“签收不是验收。请先核对货号。”')));
 assert.ok(chunks.every(s=>!/^(\s*[”’]|这种情况)/u.test(s)));
 const bound='退货标签上有明确日期和验收人，缺一不可。'.repeat(3)+'若记录不全，暂时留在待检区。'+'因此不能提前认定为可售库存。';
 const parts=build({...minimal,venue:'stage',outline:'库存核对\n'+bound}).pages.slice(1);
 assert.equal(parts.map(p=>p.body).join(''),bound);assert.ok(parts.some(p=>p.body.includes('待检区。因此')));
});
