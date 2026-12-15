import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {fromBrief} from '../skills/winter-deck/scripts/perform-layouts.mjs';
import {preparePerformance} from '../skills/winter-deck/scripts/performance-schema.mjs';
import {makeRedFold} from '../skills/winter-deck/scripts/red-fold.mjs';
import {storyboardData} from '../skills/winter-deck/scripts/storyboard-art.mjs';

const folder=fileURLToPath(new URL('../skills/winter-deck/examples/',import.meta.url));
const sample=(name='red-fold-11/brief')=>JSON.parse(fs.readFileSync(folder+name+'.json','utf8'));
const render=({board,show})=>preparePerformance(board,show,folder);
function native(nodes,key){
  for(const n of nodes){if(n.key===key)return n;const inner=n.children&&native(n.children,key);if(inner)return inner}
}
test('折尺引用的是本单；提交次序不同，镜头不能飞向还藏着的那张票',()=>{
 const d=sample(),r=d.lead.records;r.unshift(r.pop());
 const {board,show}=makeRedFold(d),cut=show.cuts[3],stop=show.pages[4].steps[0];
 assert.equal(stop.show[0],'record-M05');assert.equal(cut.target,'prior-id');
 assert.ok(!stop.show.includes('record-M01'));assert(!stop.hide?.includes(cut.target));
 assert.match(JSON.stringify(native(board.pages[4].frame.nodes,cut.target)),/M01/);
 const draw=storyboardData(board,folder);
 assert(!draw.pages[4].entry.inner.includes('data-object="record-M01"'));
 assert(draw.pages[4].entry.inner.includes('data-object="record-M05"'));
 assert(draw.pages[5].entry.inner.includes('data-object="class-total"'));
 assert(!draw.pages[5].entry.inner.includes('data-object="breakdown-3"'));
 assert(!draw.pages[2].entry.inner.includes(d.lead.source.summaryLine));
 assert(draw.pages[2].frame.inner.includes(d.lead.source.summaryLine))
});
test('题目和答案分开：移动中、窄屏、练习包只给当前可读的材料',()=>{
 for(const key of ['brief','holdout']){
  const d=sample('red-fold-11/'+key),{board,show}=makeRedFold(d),live=render({board,show});
  const answer=d.tail.check.answer,r=d.tail.practice.records[1],c=live.cuts;
  assert.ok(!JSON.stringify(board.cuts[6].mid).includes(answer));
  assert(!JSON.stringify(live.pages[7].steps[0]).includes(answer));
  assert(JSON.stringify(live.pages[7].steps[1].reading.lines).includes(answer));
  assert(!JSON.stringify(board.pages[7].entry).includes(answer));
  const material=live.pages[8].material.text;
  for(const record of d.tail.practice.records)assert.ok(material.includes(record.quote));
  assert(!material.includes(d.tail.closing.ask));assert(!material.includes(d.tail.practice.contrast));
  assert.ok(live.pages[9].steps[0].reading.lines.some(v=>v[1]===r.quote));
  assert.ok(c[8].viaArt.replace(/<[^>]*>/g,'').includes(r.quote));
  assert.equal(c[8].proof,'verb-original');assert.ok(live.pages[9].fixedTextKeys.includes('assignment'))
 }
});
test('恢复 v1 只改一面的票名时，按编号补齐；遇到两种改法不合并',()=>{
 const a=fromBrief(sample('live-quality-brief'));
 // Two captions, followed by the five real id/title/detail triples;
 // serials are locked, so Q02 is editable cell 4 (zero-based).
 const [pile,total]=a.show.pages.slice(2);
 const source=render(a);
 assert.equal(source.pages[2].editableCount,12);assert.equal(source.pages[3].editableCount,6);
 pile.edits={'4':'重测外径'};const changed=render(a);
 assert.equal(changed.pages[3].edits[0],'重测外径');
 assert(!total.edits);assert.deepEqual(pile.edits,{'4':'重测外径'});
 total.edits={0:'另查底座'};assert.throws(()=>render(a),/Q02.*两种改法/);
 delete pile.edits;const backward=render(a);assert.equal(backward.pages[2].edits[4],'另查底座');
 assert(!backward.pages[2].edits[6])
});
test('新图层必须可追溯：拒绝越界折尺开口、未知保护名和失配摘录',()=>{
 for(const [mutate,pattern]of [
  [s=>s.cuts[0].slot=[40,878,600,300],/slot/],
  [s=>s.pages[0].protect.push('unknown'),/protect/],
  [s=>s.pages[5].echo[0].id='none',/echo/],
  [s=>s.pages[5].echo[0].source='11',/echo/],
  [s=>s.pages[5].echo[0].part='due',/摘录/],
  [s=>s.pages[5].steps[0].reading.lines=[['一个字段']],/reading/],
  [s=>s.pages[1].sources=[{key:'none',title:'文件',text:'摘要'}],/sources/]
 ]){const a=makeRedFold(sample());mutate(a.show);assert.throws(()=>render(a),pattern)}
});
test('反转明暗与长编号：确认每个原件仍有独立字段，6 份在两排而不是挤成6列',()=>{
 const d=sample('live-quality-brief');
 d.palette={paper:'#15253B',ink:'#F4F3E5',accent:'#7BE8D0',light:'#1B2733'};
 d.selection.records=Array.from({length:6},(_,i)=>({id:'QC-ASSEMBLY-220'+i,title:'复核接口和装配位置',detail:'记录在左侧工位检验单上。',category:'需复检'}));
 const a=fromBrief(d),live=render(a);
 for(const i of [2,3]){
  const cards=live.pages[i].layouts[0].cards;
  assert.equal(cards.length,6);assert(cards.every(c=>c.ink===d.palette.ink&&c.w>=350));
  assert.equal(new Set(cards.map(c=>native(a.board.pages[i].frame.nodes,c.key).attrs.transform.match(/translate\([^ ]+ ([^)]+)\)/)[1])).size,2)
 }
 assert.equal(live.cuts[2].units.length,6)
});
