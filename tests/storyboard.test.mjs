import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildBoard,loadBoard} from '../skills/winter-deck/scripts/storyboard.mjs';
import {storyboardData} from '../skills/winter-deck/scripts/storyboard-art.mjs';
import {contactSheet,edgeSheet} from '../skills/winter-deck/scripts/storyboard-sheet.mjs';
const fixture=fileURLToPath(new URL('../skills/winter-deck/examples/storyboard-other.json',import.meta.url));
const root=path.dirname(fixture),clone=()=>JSON.parse(fs.readFileSync(fixture,'utf8'));
const node=(tag,attrs={},text)=>({tag,attrs,...(text===undefined?{}:{text})});
function isolated(overrides={}){
 const a={id:'one',title:'起点',point:'从证据中找到物体',frame:{nodes:[node('rect',{width:1600,height:900,fill:'white'})]},marks:{item:[100,120,200,85]}};
 const b={...structuredClone(a),id:'two',title:'终点'};
 return {title:'另题',pages:[a,b],cuts:[{from:'one',to:'two',kind:'match',subject:'物体',fromMark:'item',toMark:'item',note:'从证据走向解释'}],...overrides};
}
test('independent wayfinding brief renders offline overview, all frames/cuts, and both own and bundled motifs',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'winter-story-'));
 try{
  const info=buildBoard(fixture,tmp);assert.equal(info.pages,3);assert.equal(info.cuts,2);
  const get=k=>fs.readFileSync(path.join(tmp,k),'utf8');
  assert.match(get('frames/01.svg'),/出站厅/);assert.match(get('frames/03.svg'),/现场检查 \/ 交付/);
  assert.match(get('contact.svg'),/路口放大/);assert.match(get('board.html'),/storyboard-data/);
  const model=JSON.parse(get('board.html').match(/<script id="storyboard-data" type="application\/json">([\s\S]+?)<\/script>/)[1]);
  assert.equal(model.cuts[0].parts.length,3);assert.equal(model.cuts[1].parts.length,2);
  assert(model.cuts[0].parts[1].crop[2]<1600);assert.equal(model.cuts[0].parts[1].caption,'移交对象 · 源页局部');
  assert.strictEqual(model.cuts[0].parts[1].art,model.pages[0].art);
  assert.match(get('edges/01.svg'),/源页局部/);assert.doesNotMatch(get('edges/02.svg'),/中段构想/);
  assert.doesNotMatch(get('board.html'),/<script\b[^>]+\bsrc=|<link\b[^>]+\bhref=/);
  const old=get('frames/01.svg');fs.writeFileSync(path.join(tmp,'frames','01.svg'),old+'hand edit');
  assert.throws(()=>buildBoard(fixture,tmp),/保留现有或已手改/);assert.equal(get('frames/01.svg'),old+'hand edit');
 }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
test('all adjacent edges and positive in-bounds marked source & landing are required',()=>{
 for(const mutate of [
  o=>o.cuts.pop(),o=>{o.cuts[0].to='missing';},o=>{o.cuts[0].fromMark='absent';},
  o=>{o.pages[0].marks.item=[1599,2,4,5];},o=>{o.pages[0].marks.item=[0,0,2,0];},
  o=>{o.pages[1].id='one';},o=>{o.cuts[0].kind='cut';},o=>{o.pages[0].title='';}
 ]){const d=isolated();mutate(d);assert.throws(()=>storyboardData(d,root));}
});
test('authored middle is really rendered; entry and exit may differ from the still shown on the wall',()=>{
 const d=isolated();d.pages[0].exit={nodes:[node('text',{x:50,y:50},'离场稿')]};d.pages[1].entry={nodes:[node('text',{x:50,y:50},'落点稿')]};
 d.cuts[0].mid={nodes:[node('text',{x:40,y:80},'物体中段')]};const b=storyboardData(d,root);
 assert.doesNotMatch(contactSheet(b),/离场稿|落点稿|物体中段/);
 const e=edgeSheet(b.cuts[0]);for(const t of ['离场稿','落点稿','物体中段','设计帧'])assert(e.includes(t));
});
test('local artwork only, typed drawing grammar, no unresolved paint references or motif cycles',()=>{
 for(const bad of [node('script'),node('image',{href:'https://example.org/photo.png'}),node('image',{href:'../portrait.png'}),node('rect',{onclick:'doThing()'}),node('rect',{fill:'url(#missing)'}),node('rect',{fill:'url(https://example.org/style)'}),{use:'unknown'},{use:'a'}]){
  const d=isolated();d.motifs={a:{nodes:[{use:'a'}]}};d.pages[0].frame.nodes=[bad];assert.throws(()=>storyboardData(d,root));
 }
 const o=isolated();o.pages[0].frame.nodes=[node('text',{x:100,y:100},'A & B < C')];assert.match(storyboardData(o,root).pages[0].frame.svg,/A &amp; B &lt; C/);
});
test('each reused gradient gets its own id; image is genuinely embedded, not linked to source tree',()=>{
 const o=isolated();o.motifs={swatch:{nodes:[{tag:'defs',children:[{tag:'linearGradient',attrs:{id:'gold'},children:[node('stop',{offset:0,'stop-color':'{{shade}}'})]}]},node('rect',{width:250,height:150,fill:'url(#gold)'})]}};
 o.pages[0].frame.nodes=[{use:'swatch',with:{shade:'red'}},{use:'swatch',with:{shade:'blue'},attrs:{transform:'translate(300 0)'}},node('image',{x:10,y:250,width:300,height:150,href:'assets/img/studio-register-proof.png'})];
 const b=storyboardData(o,root);assert.match(b.pages[0].frame.svg,/href="data:image\/png;base64,/);
 const sheet=contactSheet(b),ids=[...sheet.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,2);assert.equal(new Set(ids).size,ids.length);
 for(const id of ids)assert(sheet.includes('url(#'+id+')'));assert.doesNotMatch(sheet,/\.png"/);
});

import {proofBoard} from '../skills/winter-deck/scripts/storyboard-proof.mjs';
import {padded} from '../skills/winter-deck/scripts/storyboard-sheet.mjs';

test('a full-width receipt is a real detail in the handoff; entry, exit and cropped region stay distinct',()=>{
 const b=isolated(),mark=[71,312,1460,414];b.pages[0].marks.item=mark;
 b.pages[0].exit={nodes:[node('text',{x:60,y:80},'上方标题不该挤进原件'),node('text',{x:110,y:430},'移交这一行')]};
 const [x,y,w,h]=padded(mark);
 assert(x<=mark[0]&&y<=mark[1]&&x+w>=mark[0]+mark[2]&&y+h>=mark[1]+mark[3]);
 assert(y>100&&h<500&&w<=1600);
 const output=edgeSheet(storyboardData(b,root).cuts[0]);
 const slices=Array.from(output.matchAll(/<svg x="[^"]+" y="[^"]+" width="([^"]+)" height="([^"]+)" viewBox="([^"]+)"/g));
 assert.equal(slices.length,3);
 assert.equal(slices[1][3],[x,y,w,h].join(' '));
 assert(Math.abs(Number(slices[1][1])/Number(slices[1][2])-w/h)<.0001);
 for(const r of [[0,0,10,10],[1574,879,26,21],[580,0,173,900],[0,0,1600,900]]){
  const [a,b,c,d]=padded(r);
  assert(a>=0&&b>=0&&a+c<=1600.001&&b+d<=900.001);
  assert(a<=r[0]&&b<=r[1]&&a+c>=r[0]+r[2]&&b+d>=r[1]+r[3])
 }
});
test('25-page print books retain full order in 8+8+9, reject a hand change and shrink cleanly',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'winter-contact-'));
 try{
  const src=path.join(tmp,'input.json'),out=path.join(tmp,'out'),d=isolated();
  d.pages=Array.from({length:25},(_,i)=>({...d.pages[0],id:'n'+i,title:'翻到《交接第'+(i+1)+'页》',short:'名册 «'+(i+1)+'»',point:'对照原件 #'+(i+1)}));
  d.cuts=d.pages.slice(1).map((p,i)=>({from:d.pages[i].id,to:p.id,kind:'cut',note:'不必连带。'}));
  fs.writeFileSync(src,JSON.stringify(d));buildBoard(src,out);
  const sets=path.join(out,'sets'),parts=fs.readdirSync(sets).sort();
  const sheets=parts.map(x=>fs.readFileSync(path.join(sets,x),'utf8'));
  const nums=sheets.map(s=>[...s.matchAll(/«(\d+)»/g)].map(m=>Number(m[1])));
  assert.deepEqual(nums.map(a=>a.length),[8,8,9]);assert.deepEqual(nums.flat(),d.pages.map((_,i)=>i+1));
  fs.appendFileSync(path.join(sets,parts[1]),'小组批注');
  assert.throws(()=>buildBoard(fixture,out),/保留现有或已手改/);
  assert(fs.readFileSync(path.join(out,'contact.svg'),'utf8').includes('«25»'));
  fs.writeFileSync(path.join(sets,parts[1]),sheets[1]);buildBoard(fixture,out);
  assert.deepEqual(fs.readdirSync(sets),[]);assert(!fs.existsSync(path.join(out,'edges','24.svg')))
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
test('proof stage fails before starting the browser for missing/changed source or an occupied output',async()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'winter-proof-refuse-'));
 try{
  const out=path.join(tmp,'source'),dest=path.join(tmp,'paper');buildBoard(fixture,out);
  const options={sessionFor:()=>assert.fail('should not launch')};
  fs.mkdirSync(dest);fs.writeFileSync(path.join(dest,'contact.jpg'),'reviewer');
  await assert.rejects(proofBoard(out,dest,options),/已有校样/);
  const edited=path.join(out,'frames','02.svg');fs.appendFileSync(edited,'批注');
  await assert.rejects(proofBoard(out,dest,{...options,force:true}),/原件已变更/);
  fs.unlinkSync(edited);await assert.rejects(proofBoard(out,dest,options),/分镜缺少/);
  assert.equal(fs.readFileSync(path.join(dest,'contact.jpg'),'utf8'),'reviewer')
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
});
test('live-only prompt is checked but suppressed on paper; the real answer stays on paper',()=>{
 const b=isolated(),nodes=b.pages[0].frame.nodes;
 nodes.push({...node('text',{x:50,y:75},'先猜'),liveOnly:true,inkWidth:200},node('text',{x:50,y:75},'再核对'));
 const paper=storyboardData(b,root).pages[0].frame.inner;
 const live=storyboardData(b,root,{live:true}).pages[0].frame.inner;
 assert.match(paper,/display="none">先猜/);assert.match(paper,/75">再核对/);assert.doesNotMatch(live,/display="none"/);
 assert.match(live,/data-ink-width="200"/);
 nodes.at(-2).inkWidth=-5;assert.throws(()=>storyboardData(b,root),/inkWidth/);
 nodes.at(-2).liveOnly='no';assert.throws(()=>storyboardData(b,root),/liveOnly/)
});
