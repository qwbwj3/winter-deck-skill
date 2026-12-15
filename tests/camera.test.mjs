import test from 'node:test';
import assert from 'node:assert/strict';
import {validateDeck} from '../skills/winter-deck/scripts/validate.mjs';
const port={id:'case-A',label:'请求 A',anchor:'visual'};
const sort={kind:'dispatch',title:'选工位',bins:['复核','归档'],items:[{label:'请求 A',bin:0},{label:'请求 B',bin:1}]};
const ok=s=>!validateDeck({title:'测试',direction:'signal-room',scenes:[s]}).some(f=>f.severity==='失败');
test('sorting is explicit: distinct bins, valid integer destinations, real measure anchor',()=>{
 assert.ok(ok(sort));assert.ok(ok({...sort,continuity:{...port,exit:{id:'count',label:'归档',anchor:'measure'}}}));
 for(const bins of [[],['甲'],[' 甲','甲'],['甲','','乙'],['甲','乙','丙','丁','戊']])assert.equal(ok({...sort,bins}),false);
 for(const bin of [-1,2,1.4,'0',null])assert.equal(ok({...sort,items:[{label:'甲',bin}]}),false);
 assert.equal(ok({kind:'journey',title:'去处',items:[{label:'环节'}],continuity:{...port,anchor:'measure'}}),false);
});
test('camera ports are data only; old decks need no handoff metadata',()=>{
 assert.ok(ok({kind:'hero',title:'无关联，直接切'}));
 for(const c of [{...port,id:'x y'},{...port,label:''},{...port,anchor:'body'},{...port,selector:'body'}, {...port,exit:{...port,anchor:'fake'}},{...port,exit:{...port,exit:port}}])
   assert.equal(ok({...sort,continuity:c}),false);
});

test('fields are short text printed only on record layers or stops',()=>{
 const layer={kind:'layers',motif:'record',title:'字段检查',items:[{label:'日期',stamp:'截止日：未说明'}]};
 assert.ok(ok(layer));assert.equal(ok({...layer,motif:'lens'}),false);
 assert.equal(ok({...layer,items:[{label:'日期',stamp:'甲'.repeat(15)}]}),false);
});
