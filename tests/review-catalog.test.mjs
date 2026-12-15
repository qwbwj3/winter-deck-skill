import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read} from 'node:fs';
import {allItems,legacy,special,standalone} from '../scripts/edition-catalog.mjs';
import {plain} from '../scripts/camera-lab-gallery.mjs';
import {kinds} from '../skills/winter-deck/scripts/camera-lab.mjs';
const src=id=>JSON.parse(read(new URL('../skills/winter-deck/examples/'+id+'.json',import.meta.url)));
test('清单与 Skill 出口同版，研究件、交互、模板不能重复计数',()=>{
 const m=JSON.parse(read(new URL('../skills/winter-deck/runtime/manifest.json',import.meta.url)));
 const p=JSON.parse(read(new URL('../package.json',import.meta.url)));
 assert.equal(m.version,p.version);assert.deepEqual(m.edition.examples,standalone);
 assert.deepEqual([...m.cameraLab.previous,...m.cameraLab.recovered,...m.cameraLab.new],kinds);
 assert.deepEqual(new Set(m.edition.embedded),new Set([...legacy,...special]));
 assert.equal(allItems.length,18);assert.equal(new Set(allItems.map(x=>x[0])).size,allItems.length);
 assert.equal(m.proReview.lightbox,'interactive-layout-candidate');
 assert.equal(m.rateCenter.countsAs3D,false);assert.equal(m.intervalArcs.defaultRecommend,false);
 assert.equal(m.templates['red-fold-11'].stops,22);
});
test('同题对照的 30 张普通表由原简报生成，不由镜头文案反推',()=>{
 let count=0;
 for(const [id] of allItems){
   if(id==='red-fold')continue;
   const cases=legacy.has(id)?[id==='objects'?'objects-check':id+'-fixture']:['a','b'].map(v=>(special.has(id)?'':'camera-lab/')+id+'-'+v);
   if(id==='timefold')cases.push('holdout/timefold-australia');
   for(const c of cases){
     const [head,rows]=plain(id,src(c));count++;
     assert.ok(head.length>=2,c);assert.ok(rows.length>=2,c);
     for(const row of rows){assert.equal(row.length,head.length,c);for(const cell of row)assert.ok(typeof cell==='string'&&cell.trim()||Number.isFinite(cell),c+' '+String(cell))}
   }
 }
 assert.equal(count,30);
 const table=plain('timefold',src('camera-lab/timefold-a'))[1];assert.deepEqual(table.find(x=>x[0]==='A07'),['A07',9,34,43]);
 const grid=plain('lightbox',src('lightbox-a'))[1];assert.deepEqual(grid.filter(r=>r[1]==='AI 编辑器'||r[1]==='会议纪要').map(r=>r[3]).sort((a,b)=>a-b),[.4,38]);
});
test('原表的时间来自起点和每段边界，跨日时不倒退，不把场次暗改成门店',()=>{
 const base=src('interval-arcs-fixture'),[head,rows]=plain('interval-arcs',base);
 assert.deepEqual(head,['工序','开始','结束']);
 assert.deepEqual(rows[4],['图注核查','09:06:30','09:13:00']);
 assert.deepEqual(rows.at(-1),['确认交稿','09:28:00','09:30:30']);
 const d={...base,origin:'23:59:10',noun:'直播',rows:[{start:0,end:50,label:'一播',entityLabel:'同店'},{start:20,end:300,label:'二播',entityLabel:'同店'}]};
 assert.deepEqual(plain('interval-arcs',d)[0],['直播','开始','结束']);
 d.entity={noun:'门店',unit:'家'};
 assert.deepEqual(plain('interval-arcs',d)[1],[['一播','同店','23:59:10','次日 00:00:00'],['二播','同店','23:59:30','次日 00:04:10']]);
 d.origin='23:59:00';d.rows=[{start:0,end:120,label:'夜班',entityLabel:'乙店'}];
 assert.equal(plain('interval-arcs',d)[1][0].at(-1),'次日 00:01')
});
test('比率原表显示真实分母，件数精度不能合并不同百分比，金额与件数不混用',()=>{
 const d=src('rate-center-fixture');
 assert.deepEqual(plain('rate-center',d)[1],[['甲批','40','36','90.00%'],['乙批','10','6','60.00%'],['合计','50','42','84.00%']]);
 const small={...d,checkTotal:200000,checkPart:100001,unit:'千件',factor:.001,decimals:3,groups:[{id:'a',label:'甲',total:100000,part:50000},{id:'b',label:'乙',total:100000,part:50001}]};
 const table=plain('rate-center',small)[1];
 assert.equal(table[0][1],'100.000');assert.equal(table[1][2],'50.001');assert.equal(Number.parseFloat(table[2][3]),50.0005);assert.notEqual(table[0][3],table[1][3]);
 const model=src('conduit-b'),rates=plain('conduit',model)[1];
 assert.deepEqual(rates[1],['工位装配',300,420]);assert.equal(Math.min(...rates.map(x=>x[2])),180)
});
