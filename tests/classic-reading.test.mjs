import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {averageText,cubeScale,trendDomain,trendWords,ordinaryPct} from '../skills/winter-deck/runtime/classic/readings.mjs';
import {selectPages} from '../skills/winter-deck/scripts/style-sample.mjs';
import {validateDeck} from '../skills/winter-deck/scripts/validate.mjs';
const sample=id=>JSON.parse(readFileSync(new URL('../skills/winter-deck/examples/'+id+'.json',import.meta.url))).pages;
test('Classic: choose real measured geometry, not a projected SVG board',()=>{
 const x={pages:[{component:'media',mode:'cover'},{component:'gauge'},{component:'table'},{component:'share'}]};
 assert.deepEqual(selectPages(x),[1,3]);
 assert.deepEqual(selectPages({pages:x.pages.slice(0,3)}),[1,2]);
});
test('Classic: small changes, loss across zero and equal quantities',()=>{
 assert.equal(trendWords(100,100.2,0,.2).dir,'增长');
 assert.equal(ordinaryPct(100.2,100),'0.2');
 assert.equal(ordinaryPct(0,-100),undefined);
 assert.equal(ordinaryPct(100,0),undefined);
 assert.equal(trendWords(-3,1,1,2).dir,'增长');
 assert.equal(trendWords(12,7,-1,-2).shift,'平均降幅变大');
 for(const [lo,hi] of [[-3,-2],[-1,4],[1,1],[0,0],[1.2,1.21]])for(const start of [undefined,'zero',lo-1]){
   let {min,max}=trendDomain(lo,hi,start);assert.ok(min<=lo&&max>=hi&&max>min);
 }
 assert.equal(averageText(10,3),'约3.33');
 assert.equal(averageText(12000,12),'1,000');
 for(const v of [0,.01,11,1301,1e9])assert.ok(cubeScale(v,0)>0&&v/cubeScale(v,0)<=1300);
});
test('Classic: the retail example reconciles visitors, orders, spend and revenue, including the highlighted cell',()=>{
 const d=sample('paper3-sample'),table=d.find(p=>p.component==='table'),tree=d.find(p=>p.component==='tree');
 assert.equal(table.rows.reduce((s,r)=>s+Number(r.cells[1]),0),640);
 const rates=table.rows.map(r=>parseFloat(r.cells[3]));
 assert.equal(rates[table.highlight[1].row],Math.min(...rates));
 for(const {cells:[,sales,visits,conversion,price]} of table.rows)assert.equal(Math.round(Number(visits)*parseFloat(conversion)/100*Number(price)),Number(sales));
 const branches=tree.root.children;
 assert.equal(Math.round(parseFloat(branches[0].value)*parseFloat(branches[1].value)/100*parseFloat(branches[2].value)),74);
 const work=d.find(p=>p.component==='risks');
 assert.equal(work.order,'input');
 const findings=validateDeck({...work,order:'random',preset:'journal-light'});
 assert.ok(findings.some(f=>f.severity==='失败'&&f.location.includes('order')));
});
test('Classic: a zero denominator and a user-chosen truncated stack cannot silently enter a presentation',()=>{
 const check=page=>validateDeck({preset:'keynote-light',...page,steps:[{title:'一'},{title:'二'},{title:'三'}]});
 assert.ok(check({component:'funnel',stages:[{name:'登记',value:10},{name:'确认',value:0},{name:'签约',value:0}],focus:2}).some(x=>x.location==='focus'&&x.severity==='失败'));
 assert.ok(check({component:'kpi',value:1500,cubeUnit:1}).some(x=>x.location==='cubeUnit'&&x.severity==='失败'));
 assert.ok(check({component:'share',items:[{name:'甲',value:0},{name:'乙',value:0}]}).some(x=>x.severity==='失败'));
});
