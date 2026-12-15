import test from 'node:test';import assert from'node:assert/strict';import fs from'node:fs';import os from'node:os';import path from'node:path';import{fileURLToPath}from'node:url';
import{fromBrief}from'../skills/winter-deck/scripts/perform-layouts.mjs';import{preparePerformance}from'../skills/winter-deck/scripts/performance-schema.mjs';import{buildPerformance}from'../skills/winter-deck/scripts/perform.mjs';import{recoverPerformance}from'../skills/winter-deck/scripts/perform-recover.mjs';import{readEmbeddedJson}from'../skills/winter-deck/scripts/extract.mjs';
const root=fileURLToPath(new URL('../skills/winter-deck/',import.meta.url)),read=f=>JSON.parse(fs.readFileSync(f,'utf8')),brief=read(path.join(root,'examples/live-quality-brief.json'));
test('four live compositions derive geometry, records, units and the answer from a different brief',()=>{
 let {board,show}=fromBrief(brief);const p=preparePerformance(board,show,root,{});
 assert.equal(p.pages.length,4);assert.equal(p.pages[0].layouts[0].units,5);
 assert.deepEqual(p.cuts[2].units.map(u=>u.id),['Q02','Q03','Q05']);assert.match(p.pages[3].art,/>3<\/text>/);
 const m=structuredClone(brief);m.selection.category='已通过';m.span.units=2;m.span.labels=['A','B'];
 ({board,show}=fromBrief(m));const n=preparePerformance(board,show,root,{});
 assert.equal(n.pages[0].layouts[0].units,2);assert.equal(n.cuts[2].units.length,2);
});
test('reject making a count from a missing, duplicated or unrelated physical source',()=>{
 for(const adjust of [c=>c.units.pop(),c=>c.units.push(c.units[0]),c=>c.units[0].category='另一类',c=>c.units[0].id='不存在',c=>c.resultKey='no-such-node']){
  const {board,show}=fromBrief(brief);adjust(show.cuts[2]);assert.throws(()=>preparePerformance(board,show,root,{}));
 }
 const {board,show}=fromBrief(brief);show.pages[0].layouts[0].labels.pop();assert.throws(()=>preparePerformance(board,show,root,{}));
});
test('offline HTML round trip: recover only text/notes from the identical art; protect edited exports',t=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'wd-perform-'));t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const {board,show}=fromBrief(brief),b=path.join(temp,'board.json'),s=path.join(temp,'show.json'),f=path.join(temp,'deck.html'),save=path.join(temp,'saved.html'),rec=path.join(temp,'restored.json');
 fs.writeFileSync(b,JSON.stringify(board));fs.writeFileSync(s,JSON.stringify(show));buildPerformance(b,s,f);
 const html=fs.readFileSync(f,'utf8'),base=readEmbeddedJson(html,'live-data');assert.equal(base.format,'winter-deck-live/v1');assert(!/<script\b[^>]*\bsrc=/.test(html));
 base.pages[0].notes='讲师修改过的备注';base.pages[0].edits={'0':'工作台抬头（修订）'};
 fs.writeFileSync(save,html.replace(/(<script\b[^>]*id="live-data"[^>]*>)[\s\S]*?(<\/script>)/i,(_,a,b)=>a+JSON.stringify(base).replace(/</g,'\\u003c')+b));
 recoverPerformance(save,b,s,rec);assert.equal(read(rec).pages[0].edits[0],'工作台抬头（修订）');
 const f2=path.join(temp,'rebuilt.html');buildPerformance(b,rec,f2);assert.equal(readEmbeddedJson(fs.readFileSync(f2,'utf8'),'live-data').pages[0].notes,'讲师修改过的备注');
 assert.throws(()=>recoverPerformance(save,b,s,rec));fs.appendFileSync(f,'<!-- user note -->');assert.throws(()=>buildPerformance(b,s,f));
 board.pages[0].frame.nodes[0].attrs.fill='#ffffff';fs.writeFileSync(b,JSON.stringify(board));assert.throws(()=>recoverPerformance(save,b,s,path.join(temp,'incompatible.json')));
});
test('a designed intermediate consists of verified native objects, never caller-supplied SVG HTML',()=>{
 const {board,show}=fromBrief(brief);const mid={nodes:[{tag:'text',key:'mid-text',attrs:{x:80,y:400},text:'核对'},{tag:'line',key:'mid-field',attrs:{x1:200,y1:400,x2:800,y2:400}}]};
 board.cuts[1].mid=mid;board.cuts[1].kind='reframe';board.cuts[1].subject='工单';board.pages[1].marks.m=[40,40,400,200];board.pages[2].marks.n=[70,300,320,180];board.cuts[1].fromMark='m';board.cuts[1].toMark='n';
 show.cuts[1]={...show.cuts[1],type:'carry',source:'field-line',target:'card-Q01',style:'write',via:{source:'mid-field',target:'mid-text'}};
 const built=preparePerformance(board,show,root,{});assert.match(built.cuts[1].viaArt,/data-object="mid-text"/);
 show.cuts[1].via.target='missing';assert.throws(()=>preparePerformance(board,show,root,{}));
 show.cuts[1].via.target='mid-text';show.cuts[1].viaArt='user-provided markup';assert.throws(()=>preparePerformance(board,show,root,{}));
});

test('a source legend cannot announce the result before the actual tickets move',()=>{
 const {board,show}=fromBrief(brief);const page=board.pages[2],c=show.cuts[2];
 page.frame.nodes.push({tag:'text',key:'early-tally',attrs:{x:100,y:820},text:'×3'});
 show.pages[2].steps=[{label:'先分组',show:['early-tally']},{label:'请判断'}];
 c.sourceResultKeys=['early-tally'];const prepared=preparePerformance(board,show,root,{});
 assert(prepared.pages[2].steps.every(s=>s.hide.includes('early-tally')&&!s.show.includes('early-tally')));
 assert.deepEqual(show.pages[2].steps[0].show,['early-tally'],'do not mutate original source');
 c.sourceResultKeys=['card-Q02'];assert.throws(()=>preparePerformance(board,show,root,{}));
 c.sourceResultKeys=['missing'];assert.throws(()=>preparePerformance(board,show,root,{}));
});
