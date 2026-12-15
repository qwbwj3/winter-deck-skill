import test from 'node:test';
import assert from 'node:assert/strict';
import {planEdition} from '../skills/winter-deck/runtime/edition/core.mjs';
import {makeStudy as globe} from '../skills/winter-deck/runtime/camera-lab/globe.mjs';
import {makeStudy as schedule} from '../skills/winter-deck/runtime/camera-lab/window.mjs';

const frame={format:'winter-edition/v2',folio:'示例',title:'交接记录',subtitle:'按班次统计'};
const one=(a,b)=>planEdition({...frame,pages:[{type:'contribution',id:'count',title:'{{count}} 班',result:'{{comparison}}',data:{measure:'回收量',unit:'件',counter:'班',scope:'一个站点',source:'试算',groups:[{label:'白班',values:a},{label:'晚班',values:b}]}}]},{}).pages[1];
test('A calculated headline tracks the named cohorts through reversal, ties and zeros',()=>{
 assert.equal(one([0,0],[4]).result,'白班比晚班少 4 件');
 assert.equal(one([10,0],[4,6]).result,'白班和晚班一样多');
 assert.equal(one([9,7],[4,2,0]).result,'白班比晚班多 10 件');
 assert.equal(one([0,0],[0]).result,'白班和晚班一样多');
});
test('Two isolated start times are not one continuous window',()=>{
 const m=schedule({kind:'window',sameClock:true,context:'同一天',source:'模拟',title:'一起开会',start:'14:00',end:'17:00',duration:30,focus:'14:25',lanes:[{label:'甲',free:[['14:00','14:45'],['15:00','15:30'],['16:00','17:00']]},{label:'乙',free:[['14:10','15:40'],['16:20','16:50']]},{label:'丙',free:[['14:15','14:50'],['15:00','15:30'],['16:00','16:30']]}]});
 assert.deepEqual(m.solution.starts,[['14:15','14:15'],['15:00','15:00']]);
 assert.match(m.stops[2].copy,/14:15、15:00/);assert.doesNotMatch(m.stops[2].copy,/两端|时段首尾/);
});
test('The latitude labels and the gap printed beside them agree after rounding',()=>{
 const m=globe({kind:'globe',source:'模拟',context:'同一时刻',title:'两座观测站',places:[{label:'甲',lat:51,lon:158},{label:'乙',lat:49,lon:-87}]});
 const last=m.stops[2],a=Number(last.title.match(/([\d.]+)°N/)[1]),b=Number(last.copy.match(/([\d.]+)°N/)[1]);
 assert.equal((a-b).toFixed(1)+'°',last.metric.value);
});
