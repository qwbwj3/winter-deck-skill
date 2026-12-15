import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {buildIntervalArcs} from '../skills/winter-deck/scripts/interval-arcs.mjs';
import {measure} from '../skills/winter-deck/runtime/interval-arcs/measure.mjs';
const command=fileURLToPath(new URL('../skills/winter-deck/scripts/interval-arcs.mjs',import.meta.url));
const clean=fn=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'winter-arc-test-'));try{fn(dir);}finally{fs.rmSync(dir,{recursive:true,force:true});}};
function fixture(){
  return {title:'制作室记录',context:'虚构示例',zone:'当地',origin:'09:15:00',sourceName:'本地排练单',method:'演示数据，以秒计。',noun:'片段',unit:'段',
    rows:[['A',0,8],['B',2,5],['C',5,10],['D',15,20]].map(([id,start,end])=>({id,label:'工序 '+id,start,end}))};
}
const inputAt=(d,b)=>{const f=path.join(d,'brief.json');fs.writeFileSync(f,JSON.stringify(b));return f;};
const embedded=s=>JSON.parse(s.match(/<script id="arcb" type="application\/json">([\s\S]*?)<\/script>/)[1]);

test('a handoff at the same second keeps two active; choose the first tied membership, preserve the gap and final item',()=>{
  const b=fixture(),m=measure(b);
  assert.deepEqual([m.span,m.peak,m.peakStart,m.peakEnd,m.peakIds,m.tailIds],[20,2,2,5,['A','B'],['D']]);
  assert.deepEqual(m.segments.find(x=>x.start===5).ids,['A','C']);
  assert.deepEqual(m.segments.find(x=>x.start===10).ids,[]);
  assert.throws(()=>measure({...b,sourceUrl:'file:///local-record'}));
});

test('render embeds the editable input as text, includes three native views, and a changed interval changes the peak',()=>clean(dir=>{
  const b=fixture();b.title='排练手记：<标注> 与 </script> \u2028 后记';
  const inp=inputAt(dir,b),out=path.join(dir,'first.html'),original=buildIntervalArcs(inp,out);
  const html=fs.readFileSync(out,'utf8');
  assert.deepEqual(embedded(html),b);
  assert.equal(html.includes(b.title),false);
  assert.equal(original.stops,3);assert.equal(original.peak,2);
  b.rows[3].start=3;
  const edited=buildIntervalArcs(inputAt(dir,b),path.join(dir,'second.html'));
  assert.equal(edited.peak,3);assert.deepEqual(edited.peakIds,['A','B','D']);
  assert.equal(embedded(fs.readFileSync(edited.path,'utf8')).rows[3].start,3);
}));

test('CLI validation has no output side effects; writes only a new destination',()=>clean(dir=>{
  const b=fixture(),inp=inputAt(dir,b),before=fs.readFileSync(inp);
  const cli=(...args)=>spawnSync(process.execPath,[command,...args],{encoding:'utf8'});
  const checked=cli(inp,'--check');assert.equal(checked.status,0,checked.stderr);
  assert.equal(JSON.parse(checked.stdout).peak,2);assert.deepEqual(fs.readdirSync(dir),['brief.json']);
  assert.notEqual(cli(inp,'--out',inp).status,0);assert.deepEqual(fs.readFileSync(inp),before);
  const dest=path.join(dir,'sub','show.html');assert.equal(cli(inp,'--out',dest).status,0);
  fs.writeFileSync(dest,'手工保留的放映稿');
  assert.notEqual(cli(inp,'--out',dest).status,0);assert.equal(fs.readFileSync(dest,'utf8'),'手工保留的放映稿');
  assert.notEqual(cli(inp,'--unknown').status,0);
}));

test('a change of membership need not split the interval at full load',()=>{
  const d=fixture(),m=measure(d);
  assert.deepEqual(m.peaks.map(r=>[r.start,r.end,r.ids]),[[2,5,['A','B']],[5,8,['A','C']]]);
  assert.deepEqual(m.peakWindows,[{start:2,end:8}]);
  d.rows.push({id:'E',label:'补班',start:16,end:17});
  assert.deepEqual(measure(d).peakWindows,[{start:2,end:8},{start:16,end:17}]);
  const assigned={...d,entity:{noun:'门店',unit:'家'},rows:d.rows.map((row,i)=>({
    ...row,entityId:i<3?'same':'other'+i,entityLabel:i<3?'东区店':'门店 '+i
  }))};
  const result=measure(assigned);
  assert.equal(result.peak,2);
  assert.deepEqual(result.peakWindows,[{start:16,end:17}]);
  assert.deepEqual(result.segments[1].ids,['A','B']);
  assert.equal(result.segments[1].count,1);
  delete assigned.rows[0].entityId;
  assert.throws(()=>measure(assigned),/对象编号和名称/);
});
