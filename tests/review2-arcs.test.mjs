import {measure} from '../skills/winter-deck/runtime/interval-arcs/measure.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const base={title:'排队',context:'模拟数据',noun:'登记',unit:'条',zone:'本地',origin:'23:59:50',method:'现场演练',sourceName:'样例',rows:[[0,11],[3,14],[8,16],[16,18]].map(([start,end],i)=>({id:'r'+i,label:'订单'+i,start,end}))};
const grouped={...base,entity:{noun:'客户',unit:'位'},rows:base.rows.map((r,i)=>({...r,entityId:'K'+Math.floor(i/2),entityLabel:['甲','乙'][Math.floor(i/2)]}))};
test('distinguish three concurrent orders from two customers, and keep membership changes',()=>{
 assert.equal(measure(base).peak,3);
 const m=measure(grouped);
 assert.equal(m.peak,2);assert.deepEqual(m.peaks.map(t=>[t.start,t.end,t.count,t.ids.length]),[[8,11,2,3],[11,14,2,2]]);
 assert.equal(m.tailStart,16);assert.deepEqual(m.tailIds,['r3']);
});
test('a duplicate label alone cannot opt in; partial and ambiguous ownership are rejected',()=>{
 assert.equal(measure({...base,rows:base.rows.map(r=>({...r,label:'甲'}))}).peak,3);
 for(const patch of [{entityId:''},{entityLabel:'乙'},{entityId:'K1'},{entityLabel:null}])assert.throws(()=>measure({...grouped,rows:grouped.rows.map((r,i)=>i?r:{...r,...patch})}));
 assert.throws(()=>measure({...base,rows:grouped.rows}));
});
test('one-second windows do not move to a half-second or conflate a handoff',()=>{
 const rows=base.rows.map((r,i)=>({...r,start:i*2,end:i*2+1}));
 const m=measure({...base,rows});assert.equal(m.peak,1);assert.equal(m.peaks.length,4);assert.equal(m.peakStart,0);assert.equal(m.peakEnd,1);
 assert.equal(m.segments.filter(t=>t.count===0).length,3);
});
