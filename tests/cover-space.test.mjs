import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {coverModel} from '../skills/winter-deck/runtime/cover-space/model.mjs';
import {prepareCovers,buildSpace,dimensions} from '../skills/winter-deck/scripts/cover-space.mjs';
import {planEdition,composeEdition} from '../skills/winter-deck/runtime/edition/core.mjs';
import {makeKit,prepareBook,extractEdition,run} from '../skills/winter-deck/scripts/edition.mjs';
const sample=fileURLToPath(new URL('../skills/winter-deck/examples/cover-space.json',import.meta.url));
const root=path.dirname(sample);
const img=fs.readFileSync(path.join(root,'assets/img/studio-register-proof.png'));
const src='data:image/png;base64,'+img.toString('base64');
const make=(values,rule={top:1},patch={})=>({
  measure:'到访',unit:'人次',scope:'演算样本',source:'单元测试，不代表实际到访。',counter:'件',rule,
  items:values.map((value,k)=>({value,id:'k'+k,name:'图版 '+k,cover:src})),...patch
});
const plan=(...args)=>coverModel(make(...args),'{{count}} 件展品');
const wrap=data=>({format:'winter-edition/v2',direction:'print',title:'资料室',folio:'案例',subtitle:'样本',entry:'wall',
 pages:[{id:'wall',type:'cover-space',title:'{{count}} 件展品',data},
        {id:'end',type:'statement',from:'wall',title:'{{total}} 人次',body:'{{count}} 件 / {{conclusion}}。{{scope}}'}]});
const {makers,kit}=await makeKit([]);
function dir(t){
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'wd-gallery-test-'));
 t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;
}
test('the real training packet runs unsorted, has a zero and ties, uses input IDs, and reverses the result',()=>{
 const {brief,count}=prepareCovers(sample);
 const p=planEdition(brief,makers),v=p.pages[1].collection;
 assert.equal(count,8);assert.equal(p.pages.length,3);assert.equal(p.beats.length,7);
 assert.deepEqual(v.series.map(t=>t.id),['clock','line','lift','align','fasten','downtime','verify','accept']);
 assert.deepEqual(v.totals,[279,577]);assert.equal(v.sign,-1);assert.equal(v.difference,-298);
 assert.match(v.conclusion,/少 298 人次/);
 assert.notEqual(v.theme.hot,v.theme.cold);assert.equal(v.series.filter(t=>t.value===0).length,1);
 assert.ok(brief.pages[0].data.items.every(r=>r.cover.startsWith('data:image/')));
});
test('two input orders select by value, not array positions; ties do not fabricate an uncontested winner',()=>{
 const d=make([2,88,88,12,33],{top:1});
 const first=coverModel(d,'展示');
 assert.equal(first.series[0].id,'k1');assert.equal(first.ambiguous,true);
 assert.doesNotMatch(first.focus,/最高/);assert.match(first.ruleText,/原材料顺序/);
 const batch=coverModel({...d,rule:{top:1,ties:'include'}},'全部并列');
 assert.equal(batch.a,2);assert.equal(batch.b,3);
 assert.deepEqual(batch.totals,[176,47]);assert.equal(batch.difference,129);
 assert.throws(()=>plan([7,7,7],{top:2,ties:'include'}),/并列/);
 assert.equal(coverModel({...d,items:[...d.items].reverse()},'重排').series[0].id,'k2');
});
test('true ties, an all-zero cohort, tiny nonzero values and decimal inputs retain their exact arithmetic',()=>{
 const drawn=plan([12,9,3]);
 assert.equal(drawn.sign,0);assert.match(drawn.conclusion,/一样多/);
 const zero=plan([0,0,0,0]);assert.equal(zero.sumMax,0);assert.equal(zero.total,0);
 const huge=plan([1e12,0,1],{top:1});assert.equal(huge.max,1e12);
 assert.equal(huge.difference,999999999999);assert.deepEqual(huge.totals,[1e12,1]);
 const decimal=plan([.1,.2,.3],{top:1},{digits:1});
 assert.equal(decimal.sign,0);assert.equal(decimal.format.total,'0.6');
 for(const m of [1,3,11,23,31]){
   const data=plan(Array.from({length:32},(_,i)=>(i*47)%31),{top:m});
   assert.equal(data.a,m);assert.equal(data.total,465);assert.equal(data.series.length,32);
   const g=data.series.filter(x=>x.g===0);assert.equal(g.at(-1).preceding+g.at(-1).value,data.totals[0]);
 }
});
test('no empty groups, duplicate IDs, invalid themes, fractional counts, or deceptive expanded display names',()=>{
 const bad=[x=>x.items.pop(),x=>x.rule.top=0,x=>x.rule.top=3,x=>x.rule.ids=['k0'],x=>x.rule={ids:['k0','k0']},
  x=>x.rule={ids:['miss']},x=>x.theme={hot:'red;display:none'},x=>x.counter='',x=>x.items[0].name='  ',
  x=>x.items[0].value=null,x=>x.items[0].value=-1,x=>x.items[0].value=.0001,x=>x.items[0].value=NaN,
  x=>x.items[0].value=Infinity,x=>x.items[1].id=x.items[0].id,x=>x.items[1].id=' ',
  x=>x.items[0].cover='http://example.org/photo.png',x=>x.items[0].cover='data:image/svg+xml;base64,QUFBQUFBQUFB',
  x=>x.labels=['共 {{a}} 件','共1件'],x=>x.labels=['x\u200by','x y'],x=>x.labels=['\u200b','X'],
  x=>x.labels=['é','e\u0301'],x=>x.byline='{{missing}}',x=>x.scale=0,x=>x.items=Array(33).fill(x.items[0])];
 for(const change of bad){const d=make([7,4,3]);change(d);assert.throws(()=>coverModel(d,'画廊'),undefined,String(change))}
});
test('subsequent ordinary statements track edits; wrong start page or unrelated stop cannot silently pass',()=>{
 const b=wrap(make([180,80,65,35]));
 const p=planEdition(b,makers);
 assert.equal(p.pages[2].title,'360 人次');assert.match(p.pages[2].body,/一样多/);
 b.pages[0].data.items[2].value=70;
 const q=planEdition(b,makers);
 assert.equal(q.pages[2].title,'365 人次');assert.match(q.pages[2].body,/少 5/);
 assert.equal(b.pages[1].title,'{{total}} 人次');
 b.entry='end';assert.throws(()=>planEdition(b,makers),/起始/);b.entry='wall';
 b.pages[1].stop=2;assert.throws(()=>planEdition(b,makers),/结果/);
});
test('missing, remote, outside, broken and symlinked images all fail before writing; identical input files stay intact',async t=>{
 const home=dir(t),inside=path.join(home,'in');fs.mkdirSync(inside);
 const file=path.join(inside,'test.json'),out=path.join(home,'blocked.html'),b=wrap(make([21,13,8]));
 fs.writeFileSync(path.join(inside,'sample.png'),img);fs.writeFileSync(path.join(home,'secret.png'),img);
 fs.writeFileSync(path.join(inside,'not.png'),'not an image');
 const paths=['../secret.png','not.png','missing.jpg','https://example.org/test.png','data:text/plain;base64,U29tZQ==','','/etc/passwd'];
 if(process.platform!=='win32'){fs.symlinkSync(path.join(home,'secret.png'),path.join(inside,'other.png'));paths.push('other.png')}
 for(const bad of paths){
  b.pages[0].data.items[0].cover=bad;fs.writeFileSync(file,JSON.stringify(b));
  await assert.rejects(buildSpace(file,out));assert.equal(fs.existsSync(out),false);
 }
 b.pages[0].data.items[0].cover='sample.png';fs.writeFileSync(file,JSON.stringify(b));
 fs.writeFileSync(out,'on-stage edits');await assert.rejects(buildSpace(file,out));
 assert.equal(fs.readFileSync(out,'utf8'),'on-stage edits');
 const header=Buffer.from(img);header.writeUInt32BE(100000,16);
 assert.throws(()=>dimensions(header));
 assert.equal(dimensions(img).width,1420);
});
test('selection, standard build, extract, save and rebuild retain the exact same embedded material; no external payload',async t=>{
 const d=dir(t),dest=path.join(d,'first.html'),data=path.join(d,'again.json'),next=path.join(d,'again.html');
 await buildSpace(sample,dest);const content=fs.readFileSync(dest,'utf8');
 assert.equal(Array.from(content.matchAll(/<script(.*?)>([\s\S]*?)<\/script>/g)).filter(m=>m[1].includes('id="winter-space-js"')).length,1);
 assert.equal((content.split("</head>")[0].match(/<style id="winter-space-css"/g)||[]).length,1);
 assert.doesNotMatch(content,/<(?:img|video|script|audio)\b[^>]*\bsrc=["'](?:file:|https?:|\/\/)/i);
 assert.doesNotMatch(content,/WebGL.*?:\/\/localhost|<video\b|<audio\b|three\.module\.js/);
 assert.equal(extractEdition(content).pages[0].data.items.length,8);
 await run(['extract',dest,'--out',data]);await run(['build',data,'--out',next]);
 assert.equal(fs.readFileSync(next,'utf8'),content);
 const request=JSON.parse(fs.readFileSync(sample));delete request.direction;
 const src=path.join(d,'unset.json'),selector=path.join(d,'samples.html');
 fs.copyFileSync(path.join(root,'assets/img/coffee-dark.jpg'),path.join(d,'teaching.jpg'));
 request.pages[0].data.items.forEach(x=>x.cover='teaching.jpg');
 fs.writeFileSync(src,JSON.stringify(request));
 await buildSpace(src,selector,{samples:true});const s=fs.readFileSync(selector,'utf8');
 assert.ok(s.includes('createSpaceThree'));assert.ok(s.includes('id="proof-kit"'));
});
test('ordinary books do not load Three, while an authored title or name cannot inject code into the HTML',async()=>{
 const plain=wrap(make([3,2,1]));delete plain.entry;plain.pages=[{id:'info',type:'statement',title:'说明',body:'原话'}];
 const b=await prepareBook(plain,makers);assert.ok(!b.space);
 assert.doesNotMatch(composeEdition(kit,b,'print'),/function createSpaceThree\(/);
 const x=wrap(make([3,2,1]));x.pages[0].data.items[1].name='</script><script>oops()</script>';
 const html=composeEdition(kit,await prepareBook(x,makers),'print');
 assert.equal(extractEdition(html).pages[0].data.items[1].name,x.pages[0].data.items[1].name);
 assert.doesNotMatch(html,/<script>oops\(\)<\/script>/);
 for(const hit of html.matchAll(/<script(.*?)>([\s\S]*?)<\/script>/g)){
  if(hit[1].includes('application/json'))continue;
  assert.doesNotThrow(()=>new Function(hit[2]));
 }
});

test('the public weekend sample distinguishes registrations from actual attendance, keeps 22 original pictures and sums correctly',()=>{
 const {brief,count}=prepareCovers(path.join(root,'weekend-posters.json'));
 assert.equal(count,22);assert.equal(brief.direction,undefined);
 assert.equal(new Set(brief.pages[0].data.items.map(t=>t.cover)).size,22);
 const plan=planEdition(brief,makers),g=plan.pages[1].collection;
 assert.deepEqual(g.totals,[1105,757]);assert.equal(g.difference,348);
 assert.match(plan.pages[2].body,/未扣除缺席/);
 assert.match(plan.pages[2].title,/1,862 人次/);
});
test('mislabeled stills cannot sneak back in through a downloaded book, and a bad extension is not silently fixed',async t=>{
 const packet=wrap(make([5,3,0]));
 packet.pages[0].data.items[0].cover=src.replace('image/png','image/jpeg');
 await assert.rejects(prepareBook(packet,makers),/格式不符/);
 const base=dir(t),file=path.join(base,'typed.json'),copy=wrap(make([8,5,3]));
 copy.pages[0].data.items[0].cover='first.jpg';
 fs.writeFileSync(path.join(base,'first.jpg'),img);fs.writeFileSync(file,JSON.stringify(copy));
 assert.throws(()=>prepareCovers(file),/格式不符/);
 assert.throws(()=>dimensions(img.subarray(0,img.length-8)),/结构不完整/);
});
