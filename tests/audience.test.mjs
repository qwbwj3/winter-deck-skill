import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {makeKit,prepareBook,chooserDocument,extractEdition} from '../skills/winter-deck/scripts/edition.mjs';
import {planEdition,composeEdition} from '../skills/winter-deck/runtime/edition/core.mjs';
import {presentStudy} from '../skills/winter-deck/runtime/camera-lab/audience.mjs';
import {comparisonText} from '../skills/winter-deck/runtime/studio/comparison-text.mjs';
import {barFacts} from '../skills/winter-deck/runtime/classic-facts.mjs';
import {validateDeck} from '../skills/winter-deck/scripts/validate.mjs';
import {amounts} from '../skills/winter-deck/runtime/rate-center/model.mjs';
import {buildModel} from '../skills/winter-deck/runtime/lightbox/model.mjs';
const root=new URL('../skills/winter-deck/',import.meta.url);
const get=name=>JSON.parse(fs.readFileSync(new URL('examples/'+name+'.json',root)));
const {kit,makers}=await makeKit();
const plan=b=>planEdition(b,makers);
test('18 studies: orientation instructions stay off stage; data and geometry remain shared',()=>{
 for(const kind of Object.keys(makers))for(const suffix of ['a','b']){
  const b=get('camera-lab/'+kind+'-'+suffix),model=makers[kind](b),shown=presentStudy(model,b,b);
  assert.equal(shown.draw,model.draw);assert.equal(shown.stops.length,3);
  for(const s of shown.stops)assert.doesNotMatch(s.title+s.copy,/大圆平面|最短一根|斜面高度|沿各行收正|沿同一条半径|镜头降到|同一把尺上|沿纵深|前后还占/);
 }
});
test('copy and reading visibility are independent; literal titles, whitespace and hand text survive HTML / selector / extract',async()=>{
 const b=get('edition/meeting'),p=b.pages[0];p.verbatim=true;p.title=' 排期：{{duration}} 不是变量 ';p.body='请先看客服的排班。';
 p.screen=[{}, {title:'  客服先走\n不是全员离席 ',copy:'我的原话。',hide:['metric','copy']},{}];
 const before=structuredClone(b),m=plan(b).models.get(p.id);
 assert.equal(m.heading,p.title);assert.equal(m.stops[1].title,p.screen[1].title);assert.equal(m.stops[1].copy,'');assert.equal(m.stops[1].hideMetric,true);
 assert.equal(m.stops[0].title,'');assert.equal(m.stops[0].copy,p.body);assert.equal(m.stops[1].metric.value,'15 分钟');
 const book=await prepareBook(b,makers),html=composeEdition(kit,book,'print'),back=extractEdition(html);
 assert.deepEqual(back.pages,b.pages);assert.deepEqual(b,before);
 assert.equal(composeEdition(kit,{brief:back},'print'),html);
 const choice=chooserDocument(kit,[book]);new vm.Script(choice.split('</script><script>')[1].split('</script>')[0]);
 delete p.screen[1].hide;assert.equal(plan(b).models.get(p.id).stops[1].copy,'我的原话。');
 delete p.screen;delete p.verbatim;delete p.body;delete p.title;
 assert.equal(plan(b).models.get(p.id).stops[1].title,'客服到 10:05 就没空了');
});
test('45 → 60 → 61: update title, presenter notes and linked claim, reject a nonexistent start',()=>{
 const b=get('edition/meeting'),p=b.pages[0];p.screen=[{}, {copy:'{{focus}} 起只剩 {{metric}}。先没空的是{{limits}}。'}];
 const original=p.data.title;p.data.duration=60;const next=plan(b);
 assert.match(next.pages[1].title,/60/);assert.match(next.pages[2].title,/10:40/);
 assert.equal(next.models.get(p.id).stops[1].copy,'09:50 起只剩 15 分钟。先没空的是客服。');
 assert.equal(p.data.title,original);
 p.data.duration=61;assert.throws(()=>plan(b),/lastStart/);b.pages.splice(1,1);
 const none=plan(b).models.get(p.id).stops[2];assert.match(none.title,/排不出/);assert.match(none.copy,/还差 1 分钟/);
});
test('actual sample size is not hard-coded: four late records become three and A07 receipt still follows the row',()=>{
 const b=get('edition/thursday'),items=b.pages[1].data.records;
 items.find(x=>x.id==='A10').extra=1;
 items.find(x=>x.id==='A07').extra=42;
 const q=plan(b);assert.match(q.pages[3].body,/42 分钟.*51 分钟/);
 assert.match(q.pages[4].title,/3 件超时/);assert.match(q.models.get('queue').stops[2].title,/3 件超时/);
 assert.doesNotMatch(q.pages[4].body,/四成/);
});
test('reject a malformed screen or a missing dynamic fact instead of silently discarding words',()=>{
 for(const bad of [[{x:'x'}],[{hide:['number']}],[{copy:' '}],[{title:'{{durationX}}'}],[{}, {}, {}, {}],null]){
  const b=get('edition/meeting');b.pages[0].screen=bad;assert.throws(()=>plan(b));
 }
 const b=get('edition/meeting');b.pages[0].data.screen=[{}];assert.throws(()=>plan(b),/data/);
});
test('Studio: an author can keep literals; a dynamic claim follows a changed winner, tie, and all-zero case',()=>{
 const p=get('studio-handoff').scenes[2],show=()=>comparisonText(p);
 assert.match(show().title,/交班最多/);
 p.items[1].value=1;assert.match(show().title,/报修最多/);assert.match(show().items[1].detail,/1 张/);
 p.items[1].value=2;assert.match(show().title,/报修、交班并列最多/);
 p.items.forEach(i=>i.value=0);assert.match(show().title,/各项均为零/);
 p.title='{{bogus}}';assert.throws(show,/bogus/);p.dynamic=false;assert.equal(show().title,p.title);
});
test('Classic: down is better, higher cost is the focus, ties count as passing, no forced percentage breakdown',()=>{
 const p={component:'compare-bars',preset:'journal-light',unit:'分钟',better:'down',target:{value:20},
   items:[{name:'A',value:12},{name:'B',value:22.5,reason:'等材料'},{name:'C',value:20}],steps:[{title:'{pass} 项达标'},{title:'{focus.reason}'},{title:'{vsTarget}'}]};
 const f=barFacts(p,'target');assert.equal(f.fi,1);assert.equal(f.pass,2);assert.equal(f.gap,2.5);assert.equal(f.vsTarget,'比目标高 2.5分钟');
 assert.deepEqual(validateDeck(p).filter(x=>x.severity==='失败'),[]);
 p.items[1].value=20;assert.equal(barFacts(p).vsTarget,'刚好达到目标');
 p.items[2].value=10;p.items[1].value=18;assert.equal(barFacts(p).vsTarget,'比目标低 2分钟');
});
test('Classic: wrong decomposition does not inherit the old conclusion; rounding must be explicit',()=>{
 const d=get('mix-review'),p=d.pages[2];p.preset='journal-light';
 assert.ok(barFacts(p).validParts);assert.deepEqual(barFacts(p).roundedParts,{total:39.1,gap:39.2});delete p.breakdownRounding;
 assert.equal(barFacts(p).roundedParts,null);
 assert.ok(validateDeck(p).some(x=>x.severity==='失败'&&x.message.includes('拆分合计')));
 p.items[3].breakdown[2].value=2.6;assert.ok(barFacts(p).validParts);assert.equal(barFacts(p).roundedParts,null);
 p.items[3].value=75;assert.ok(!barFacts(p).validParts);
 p.items[3].value=.001;assert.ok(validateDeck(p).some(x=>x.message.includes('非零值')));
});
test('large integer rate checks are exact; ambiguous batch names and invisible ratios are rejected',()=>{
 const d=get('rate-center-fixture');d.groups[0].total=1e9;d.checkTotal=1e9+d.groups[1].total+1;
 assert.throws(()=>amounts(d),/不符/);d.checkTotal--;assert.equal(amounts(d).part,d.checkPart);
 d.groups[1].label=d.groups[0].label;assert.throws(()=>amounts(d),/相同/);
});
test('a constant series at the upper domain limit still has finite scatter coordinates',()=>{
 const d=get('lightbox-b');for(const s of d.slides)s.yValue=1e12;delete d.yDomain;delete d.defaultCutY;
 const model=buildModel(d);assert.ok(model.slides.every(x=>Number.isFinite(x.sy)&&x.sy>=0&&x.sy<=1));
});
import {validateProfiles} from '../skills/winter-deck/scripts/profiles.mjs';
import {profileViews as describe} from '../skills/winter-deck/runtime/profiles/numbers.mjs';
test('profiles: a raw value edit changes both the two-point readout and the shift comparison while author text stays literal by default',()=>{
 const fixture=get('profiles-fixture');
 assert.match(describe(validateProfiles(fixture))[3],/相差 11 件/);
 fixture.groups[2].values[8]=17;const words=describe(validateProfiles(fixture));assert.match(words[3],/相差 0 件/);assert.match(words[2],/班08最多/);
 fixture.groups[2].values[9]=27;assert.match(describe(fixture)[2],/并列最高/);
 fixture.views[0]='{{notAvailable}}';assert.throws(()=>validateProfiles(fixture),/占位符/);fixture.dynamic=false;assert.equal(describe(fixture)[0],fixture.views[0]);
});
test('linked titles reflect a new destination, route hemisphere, team count and a different maximum drop',()=>{
 const ocean=get('edition/ocean');ocean.pages[0].data=structuredClone(ocean.pages[2].data);
 const m=plan(ocean);assert.match(m.pages[1].title,/悉尼到圣地亚哥.+向南/);assert.doesNotMatch(m.pages[2].title,/东京/);
 const meeting=get('edition/meeting');meeting.pages[0].data.lanes.pop();assert.match(plan(meeting).pages[1].title,/3 人/);
 const calendar=get('edition/clock');const rows=calendar.pages[0].data;
 assert.match(plan(calendar).pages[1].notes,/W5/);
 rows.dates[4]='端午';assert.match(plan(calendar).pages[1].notes,/端午/);
});
test('a hand-authored checkable fact fails closed when its premise disappears',()=>{
 const b=get('edition/australia');const m=plan(b);
 assert.match(m.pages[3].body,/5 小时的有 4 个/);
 b.pages[0].data.records[0].first=2;
 assert.throws(()=>plan(b),/commonFirst/);
 const meet=get('edition/meeting');meet.pages[1].body='{{firstStart} 不完整';assert.throws(()=>plan(meet),/占位符/);
});
test('the editable title of an inset is compiled into the scene, not just an iframe caption',async()=>{
 const old=get('profiles-fixture'),orig=JSON.stringify(old),page={id:'shift',engine:'profiles',type:'exhibit',data:old,title:'这一班要复查几件？'};
 const brief={...get('edition/product'),pages:[page]},book=await prepareBook(brief,makers);
 const data=JSON.parse(book.attachments.shift.match(/<script[^>]+id="profiles-data"[^>]*>([\s\S]*?)<\/script>/)[1]);
 assert.equal(data.title,page.title);assert.equal(JSON.stringify(old),orig);assert.deepEqual(extractEdition(composeEdition(kit,book,'print')).pages,[page]);
});
test('Classic rejects a false tie from display rounding, a hidden target, and an inactive inconsistent breakdown',()=>{
 const b={component:'compare-bars',preset:'journal-light',unit:'分',decimals:1,target:{value:18.04},items:[{name:'甲',value:18},{name:'乙',value:19}],steps:[{title:'考核分'},{title:'{pass} 项达标'},{title:'{vsTarget}'}]};
 const bad=pattern=>assert.ok(validateDeck(b).some(i=>i.severity==='失败'&&pattern.test(i.message)));
 bad(/同一个值/);b.target.value=.01;bad(/显示成零/);
 b.target.value=20;b.items[1].breakdown=[{name:'缺项',value:3}];b.breakdownBase='target';bad(/拆分合计/);
 b.items[1].breakdown[0].value=1;assert.ok(!validateDeck(b).some(i=>i.severity==='失败'));
});

test('a total is readable on its own: both durations have names, units and a threshold',()=>{
 for(const [letter,names] of [['a',['处理 9 分钟','排队 34 分钟','合计 43 分钟','超过时限 13 分钟']],['b',['运输 19 小时','备货 7.5 小时','合计 26.5 小时','超过时限 2.5 小时']]]){
  const data=get('camera-lab/timefold-'+letter),m=makers.timefold(data);
  for(const term of names)assert.ok(m.stops[2].copy.includes(term),term);
  data.segments=['检测','等待'];data.records.find(r=>r.id===data.focus).extra+=1;
  const changed=makers.timefold(data).stops[2].copy;
  assert.match(changed,/检测.+等待/);assert.doesNotMatch(changed,/排队|备货|运输|处理/);
  assert.ok(changed.includes(letter==='a'?'合计 44 分钟':'合计 27.5 小时'));
 }
});
test('displayed route lengths reconcile with the independently computed gap after rounding',()=>{
 for(const letter of ['a','b']){
  const g=makers.globe(get('camera-lab/globe-'+letter)),stop=g.stops[1];
  const nums=[...stop.copy.matchAll(/([0-9][\d,.]*) 公里/g)].map(m=>Number(m[1].replaceAll(',','')));
  assert.equal(nums.length,2);assert.equal(Math.round(nums[1]-nums[0]),parseInt(stop.metric.value.replaceAll(',',''),10));
  assert.ok(stop.title.includes(letter==='a'?'北':'南'));
  if(letter==='b'){assert.deepEqual(nums,[11346.6,12783.3]);assert.ok(g.rows.some(row=>row.join(' ').includes('12,783.3 − 11,346.6')))}
 }
});
test('the clock explanation names the rate, the shared date or stage and the other three or four observations',()=>{
 for(const l of ['a','b']){
   const b=get('camera-lab/clocks-'+l),m=makers.clocks(b),text=m.stops[2].copy;
   assert.ok(text.includes(b.measure));
   for(const i of m.solution.periods)assert.ok(text.includes(b.dates[i]));
   for(const i of m.solution.ages)assert.ok(text.includes(b.ages[i]));
   assert.match(text,/不能确定原因/);
 }
});
