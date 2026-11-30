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
