import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {buildRateCenter} from '../skills/winter-deck/scripts/rate-center.mjs';
import {amounts} from '../skills/winter-deck/runtime/rate-center/model.mjs';
const published=new URL('../skills/winter-deck/examples/rate-center-fixture.json',import.meta.url);
const fixture=()=>JSON.parse(fs.readFileSync(published,'utf8'));
const temp=fn=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'winter-rate-center-'));try{fn(dir)}finally{fs.rmSync(dir,{recursive:true,force:true})}};
const embed=file=>JSON.parse(fs.readFileSync(file,'utf8').match(/<script\b[^>]*id="brief"[^>]*>([\s\S]*?)<\/script>/)[1]);
test('independent denominators shift the pooled rate without altering either group rate',()=>{
  const d=fixture(),m=amounts(d);
  assert.equal(m.naive,.75);assert.equal(m.rate,.84);assert.deepEqual(m.weights,[.8,.2]);
  const group=d.groups[1];d.checkTotal+=group.total;d.checkPart+=group.part;group.total*=2;group.part*=2;
  const changed=amounts(d);assert.deepEqual(changed.rates,m.rates);assert.equal(changed.naive,.75);assert.equal(changed.rate,.8);
  d.checkTotal++;assert.throws(()=>amounts(d));
});
test('offline build embeds a source-free fictional brief as data, not HTML; validates before creating output',()=>temp(dir=>{
  const d=fixture();delete d.sourceUrl;d.title='演练 </script> & <b>\u2028附注';
  const input=path.join(dir,'brief.json'),out=path.join(dir,'deck.html');fs.writeFileSync(input,JSON.stringify(d));
  const info=buildRateCenter(input,undefined,{check:true});assert.equal(info.stops,3);assert.deepEqual(fs.readdirSync(dir),['brief.json']);
  buildRateCenter(input,out);const rendered=fs.readFileSync(out,'utf8');assert.deepEqual(embed(out),d);assert.ok(!rendered.includes(d.title));
  fs.writeFileSync(out,'preserve this edit');assert.throws(()=>buildRateCenter(input,out));assert.equal(fs.readFileSync(out,'utf8'),'preserve this edit');
  d.groups[0].total=0;fs.writeFileSync(input,JSON.stringify(d));assert.throws(()=>buildRateCenter(input,path.join(dir,'invalid.html')));
  assert.ok(!fs.existsSync(path.join(dir,'invalid.html')));
}));

test('close, identical, extreme and converted rates are not assigned opposite claims',()=>{
 const d=fixture();
 d.groups[0].total=100000;d.groups[0].part=80000;d.groups[1].total=200000;d.groups[1].part=160001;
 d.checkTotal=300000;d.checkPart=240001;
 const x=amounts(d);
 assert.equal(x.percent(x.rate),'80.00033');assert.equal(x.percent(x.naive),'80.00025');
 assert.equal(x.percent(x.delta),'0.00008');
 assert.equal(x.percent(6661/8000,3),'83.263');
 d.groups[1].part=160000;d.checkPart=240000;
 const y=amounts(d);assert(y.sameRatio);assert.equal(y.delta,0);assert.equal(y.digits,2);
 assert.equal(y.percent(.00000001),'＜0.01');assert.equal(y.percent(.99999999),'＞99.99');
 d.groups[1].label=' 甲 批 ';assert.throws(()=>amounts(d),/显示名称/);
 const z=fixture();z.factor=.1;
 const u=amounts(z);assert(!u.converted);assert.equal(u.count(42),'≈4');assert.equal(u.precise(42),'4.2');
});
