import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync as read,rmSync,writeFileSync as write,existsSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {makeKit,prepareBook,extractEdition,chooserDocument,run} from '../skills/winter-deck/scripts/edition.mjs';
import {planEdition,composeEdition} from '../skills/winter-deck/runtime/edition/core.mjs';
import {drawPlate} from '../skills/winter-deck/runtime/edition/plate.mjs';
import {kinds} from '../skills/winter-deck/scripts/camera-lab.mjs';
import {standalone} from '../scripts/edition-catalog.mjs';
const {kit,makers}=await makeKit();
const get=f=>JSON.parse(read(new URL('../skills/winter-deck/examples/'+f+'.json',import.meta.url)));
const story=(id='thursday')=>get('edition/'+id);
const temp=t=>{const d=mkdtempSync(path.join(os.tmpdir(),'winter-edition-'));t.after(()=>rmSync(d,{recursive:true,force:true}));return f=>path.join(d,f)};
const parseScript=(s,k)=>JSON.parse(s.split('id="'+k+'"')[1].split('</script>')[0].replace(/^[^>]*>/,''));
const boot=s=>s.split('</script><script>')[1].split('</script>')[0];
test('no implicit full-deck style; choosing, exporting, extracting and rebuilding are stable',async t=>{
 const f=temp(t),src=f('source.json'),html=f('picked.html'),copy=f('recovered.json'),next=f('again.html'),book=story();
 write(src,JSON.stringify(book));await assert.rejects(run(['build',src,'--out',html]),/选样/);assert.equal(existsSync(html),false);
 const sample=f('samples.html');await run(['samples',src,'--out',sample]);assert.throws(()=>extractEdition(read(sample,'utf8')),/选样/);
 await run(['build',src,'--direction','scope','--out',html]);await run(['extract',html,'--out',copy]);
 assert.deepEqual(JSON.parse(read(copy)),{...book,direction:'scope'});
 await run(['build',copy,'--out',next]);assert.deepEqual(read(html),read(next));
 await assert.rejects(run(['build',copy,'--direction','print','--out',f('wrong.html')]),/静默/);
 await assert.rejects(run(['samples',copy,'--out',f('again-sample.html')]),/选定/);
 write(next,'manual');await assert.rejects(run(['build',copy,'--out',next]),/exist/i);assert.equal(read(next,'utf8'),'manual');
});
test('all review stories compile in all three directions with only the selected native models, illustrations and data',async()=>{
 for(const name of standalone){
   const src=story(name),input=JSON.stringify(src),book=await prepareBook(src,makers);
   const plan=planEdition(src,makers);
   assert.equal(plan.beats.length,book.count);
   assert.equal(plan.pages.length,src.pages.length+1);
   for(const d of ['print','scope','block']){
     const h=composeEdition(kit,book,d);
     assert.equal(JSON.stringify(src),input);
     assert.deepEqual(extractEdition(h),{...src,direction:d});
     const b=parseScript(h,'edition-kit');
     assert.deepEqual(Object.keys(b.directions),[d]);
     assert.deepEqual(Object.keys(b.models).sort(),[...new Set(src.pages.filter(x=>x.type==='study').map(x=>x.data.kind))].sort());
     assert.doesNotMatch(h,/<script\b[^>]*\bsrc=|<link\b[^>]*\bstylesheet|<iframe\b[^>]*\bsrc\s*=/i);
     new vm.Script(boot(h));
   }
 }
});
test('camera, record, statement and actions are separate stoppable units; dependent copy updates when a row changes',()=>{
 const b=story(),m=planEdition(b,makers);
 assert.equal(m.beats.length,12);assert.deepEqual(m.beats.map(x=>x.page),[0,1,1,1,2,2,2,3,3,4,5,5]);
 assert.match(m.pages[3].body,/34.+9.+43/);
 b.pages[1].data.records.find(x=>x.id==='A07').extra=42;
 const p=planEdition(b,makers);assert.match(p.pages[3].body,/42.+9.+51/);assert.ok(b.pages[2].body.includes('{{total}}'));
 const sched=story('meeting');sched.pages[0].data.duration=60;const s=planEdition(sched,makers);
 assert.ok(s.pages[2].title.includes('10:40'));assert.match(s.pages[2].body,/60/);
 sched.pages[0].data.duration=61;assert.throws(()=>planEdition(sched,makers),/lastStart|firstStart/);
});
test('invalid reference, spoofed markup, duplicate names, unknown model and fake script path do not become executable',async()=>{
 for(const f of [
   b=>b.pages[1].id=b.pages[0].id,b=>b.pages[0].data.kind='constructor',b=>b.pages[0].id='cover',
   b=>b.pages[2].record='noitem',b=>b.pages[2].from='week',b=>b.pages[3].stop=3,
   b=>b.pages[2].body='{{newTotal}}',b=>b.cover='actions',b=>b.direction='night',b=>b.html='anything',
   b=>b.pages[0]={id:'a',engine:'../../fs',type:'exhibit',data:{title:'路径'}},
   b=>b.pages[0].srcdoc='<script></script>'
 ]){const s=story();f(s);await assert.rejects(prepareBook(s,makers))}
 const j=story();j.title='</title><script>bad()</script>';j.pages[1].data.source='</script><img src=x onerror=bad()>\\';j.notes='a\u2028b\u2029c';
 const book=await prepareBook(j,makers);
 for(const h of [composeEdition(kit,book,'print'),chooserDocument(kit,[book])]){
   assert.doesNotMatch(h,/<script>bad\(|<img src=x/);new vm.Script(boot(h));
 }
 assert.deepEqual(extractEdition(composeEdition(kit,book,'print')),{...j,direction:'print'});
});
test('same orthographic geometry in each direction, bind real SVG points and escape label contents',()=>{
 for(const id of kinds)for(const ab of ['a','b']){
   const b=get('camera-lab/'+id+'-'+ab),m=makers[id](b);
   for(const pos of [0,.38,1,1.55,2]){
     const views=['print','block','scope'].map(k=>{
       const node={dataset:{}};drawPlate(node,m,id,pos,k,false,true);assert.doesNotMatch(node.innerHTML,/NaN|Infinity|undefined/);
       return [...node.innerHTML.matchAll(/\b(?:points|cx|cy|x|y)="([^"]+)"/g)].map(x=>x[1]);
     });
     assert.ok(views[0].length>6);assert.deepEqual(views[0],views[1]);assert.deepEqual(views[0],views[2]);
   }
 }
 const fake={stops:[0,1].map(()=>({camera:{pitch:0,yaw:0}})),draw(api){api.label([0,0,0],'</text><img>')}};
 const node={dataset:{}};drawPlate(node,fake,'timefold',0,'scope');assert.ok(node.innerHTML.includes('&lt;img&gt;'));assert.doesNotMatch(node.innerHTML,/<img>/);
});
test('all eight inset adapters provide exactly their own raw data and use the same stop contract',async()=>{
 const list=['profiles','three-mask','rate-center','interval-arcs','conduit','sankey','lightbox','objects'];
 const pages=list.map((engine,i)=>({id:engine,type:'exhibit',engine,data:i===7?story('evidence').pages[0].data:get(engine+(i<4?'-fixture':'-b'))}));
 const b={...story('product'),pages},book=await prepareBook(b,makers);
 assert.equal(book.count,1+4+3*6+6);
 assert.deepEqual(Object.keys(book.attachments),list);
 for(const name of list){assert.match(book.attachments[name],/WinterScene/)}
 assert.deepEqual(extractEdition(composeEdition(kit,book,'scope')).pages,pages);
});
test('a user-facing selector has real slide samples, never injects an unverified iframe from an imported brief',async()=>{
 const p=await prepareBook(story(),makers),h=chooserDocument(kit,[p]);
 assert.match(h,/放大试讲/);assert.equal(parseScript(h,'proof-kit').catalog,false);assert.match(h,/导入简报/);
 assert.throws(()=>composeEdition(kit,p,'bad'),/选择/);assert.throws(()=>composeEdition(kit,{...p,brief:{...p.brief,direction:'block'}},'print'),/静默/);
 assert.match(composeEdition(kit,p,'scope',true),/^<!doctype html><html lang="zh-CN" data-style="scope" data-proof="true">/);
});

test('embedded local edits must not depend on sandboxed form submission or widening the sandbox',async()=>{
 const book=await prepareBook(story(),makers),h=composeEdition(kit,book,'print'),p=parseScript(h,'edition-kit').player;
 assert.doesNotMatch(p,/\.onsubmit|<form id="edit"|requestSubmit\(/);
 assert.match(p,/type="button" data-apply/);assert.match(p,/wd:'edited',brief/);
 const choose=chooserDocument(kit,[book]);assert.doesNotMatch(choose,/allow-scripts allow-downloads allow-forms/);
});

test('editing an exhibit question changes only its text, and clearing restores the stored question',async()=>{
 const data=get('interval-arcs-fixture'),page={id:'load',type:'exhibit',engine:'interval-arcs',data};
 const b={format:'winter-edition/v2',title:'现场',subtitle:'换班',folio:'试讲',pages:[page]};
 const original=await prepareBook(b,makers),plan=planEdition(b,makers);
 const changed=structuredClone(b);changed.pages[0].title='哪一班先满？ $& < 5 </script>';
 const fix=planEdition(changed,makers).savedInsets(original.attachments);
 const record=parseScript(fix.load,'arcb');
 assert.deepEqual(record,{...data,title:changed.pages[0].title});
 assert.equal(fix.load.includes(changed.pages[0].title),false);
 assert.deepEqual(fix,(await prepareBook(changed,makers)).attachments);
 assert.deepEqual(plan.savedInsets(fix),original.attachments);
 assert.throws(()=>plan.savedInsets({}),/缺少/);
 assert.throws(()=>plan.savedInsets({load:fix.load.replace(/<script>[\s\S]*?<\/script>/g,'')}),/放映程序/);
 const html=composeEdition(kit,{brief:changed,attachments:fix},'block');
 assert.deepEqual(extractEdition(html).pages[0].data,data);
 assert.equal(extractEdition(html).pages[0].title,changed.pages[0].title);
 assert.notDeepEqual(parseScript(html,'edition-kit').insetMarks,
   parseScript(composeEdition(kit,original,'block'),'edition-kit').insetMarks);
});
