import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {buildProfiles,validateProfiles} from '../skills/winter-deck/scripts/profiles.mjs';
const fixture=new URL('../skills/winter-deck/examples/profiles-fixture.json',import.meta.url);
const input=()=>JSON.parse(fs.readFileSync(fixture,'utf8'));
const src=fs.readFileSync(new URL('../skills/winter-deck/runtime/profiles/scene.js',import.meta.url),'utf8');
function matrix(G,X){
 const b=input();delete b.xTicks;b.xLabels=Array.from({length:X},(_,i)=>'批'+(i+1));
 b.groups=Array.from({length:G},(_,g)=>({name:'品类'+(g+1),values:b.xLabels.map((_,h)=>((g*17+h*11)%29)*.25)}));
 b.focus={a:G-1,b:0,aPoints:[0,X-1],bPoints:[2,3],compare:X-1};return b;
}
test('brief accepts an independent four-line / twelve-shift study and both size boundaries',()=>{
 assert.match(input().context,/合成/);for(const b of [input(),matrix(3,6),matrix(10,48)])assert.deepEqual(validateProfiles(b).groups,b.groups);
});
test('reject ambiguous rows, invalid focus, unsafe links and inconsistent numerators',()=>{
 for(const alter of [
  b=>b.groups[1].values.pop(),b=>b.groups[0].values[0]=null,b=>b.groups[0].values[0]=-1,
  b=>b.groups[0].values[0]=Infinity,b=>b.xLabels[3]=b.xLabels[0],b=>b.focus.a=b.focus.b,
  b=>b.focus.bPoints=[0,12],b=>b.focus.aPoints=[0,0],b=>b.xTicks=[2,4,1],b=>b.views.pop(),
  b=>b.sources=[{label:'x',url:'javascript:alert(1)'}],b=>b.sources=[{label:'x',url:'https://name:pw@example.org/'}],
  b=>b.groups[0].n=3,b=>Object.assign(b.groups[1],{n:2,counts:Array(12).fill(999)}),
  b=>b.groups[0].image='/not-an-input',b=>b.xLabels[0]='a\n b'
 ]){const b=input();alter(b);assert.throws(()=>validateProfiles(b))}
 const b=input();b.groups[1].n=2;b.groups[1].counts=b.groups[1].values.map(v=>2*v);assert.deepEqual(validateProfiles(b).groups,b.groups);
});
test('single-file build escapes user text; never replaces foreign, edited, or symlinked files',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'profiles-test-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const f=path.join(dir,'study.json'),out=path.join(dir,'study.html'),b=input();
 b.title='文字 </script><script>alert(1)</script>';fs.writeFileSync(f,JSON.stringify(b));
 assert.deepEqual(buildProfiles(f,'',{check:true}),{format:'winter-profiles/v1',groups:4,samples:12,stops:4});
 fs.writeFileSync(out,'handwritten');assert.throws(()=>buildProfiles(f,out));assert.equal(fs.readFileSync(out,'utf8'),'handwritten');
 fs.unlinkSync(out);buildProfiles(f,out);const html=fs.readFileSync(out,'utf8'),script=html.match(/<script type="application\/json" id="profiles-data">([\s\S]*?)<\/script>/)[1];
 assert.equal(JSON.parse(script).title,b.title);assert.ok(!html.includes(b.title));
 assert.ok(!/<(?:script|link|img|iframe)\b[^>]*(?:src|href)=/i.test(html));assert.ok(!html.includes('@@'));
 buildProfiles(f,out);assert.equal(fs.readFileSync(out,'utf8'),html);
 fs.appendFileSync(out,'hand-edited');assert.throws(()=>buildProfiles(f,out));assert.ok(fs.readFileSync(out,'utf8').endsWith('hand-edited'));
 fs.unlinkSync(out);fs.symlinkSync(f,out);assert.throws(()=>buildProfiles(f,out));assert.equal(JSON.parse(fs.readFileSync(f,'utf8')).title,b.title);
});
// Exercise the renderer itself, not its projection helper. Read the actual "d" attribute in a tiny SVG DOM.
class Element {
 constructor(tag,width){this.tag=tag;this.width=width;this.children=[];this.attrs=new Map();this.dataset={}}
 appendChild(el){if(el.parent)el.parent.children=el.parent.children.filter(x=>x!==el);el.parent=this;this.children.push(el);return el}
 replaceChildren(){this.children=[]}
 setAttribute(k,v){this.attrs.set(k,String(v))}
 getAttribute(k){return this.attrs.get(k)??null}
 getBoundingClientRect(){return {width:this.width}}
 *all(){yield this;for(const c of this.children)yield* c.all()}
}
function mount(b,width){
 const svg=new Element('svg',width),ctx={window:{},document:{createElementNS:(_,tag)=>new Element(tag,width)}};
 vm.runInNewContext(src,ctx);return{api:ctx.window.ProfileScene.mount(svg,validateProfiles(b)),svg};
}
const curves=svg=>[...svg.all()].filter(n=>n.attrs.has('data-ridge-group')).sort((a,b)=>+a.getAttribute('data-ridge-group')-b.getAttribute('data-ridge-group'));
const points=path=>[...path.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(m=>[+m[1],+m[2]]);
const close=(a,b,eps=.025)=>assert.ok(Math.abs(a-b)<=eps,`${a} versus ${b}`);
test('each actual plotted vertex follows its source value through a persistent camera, and shares one final scale',()=>{
 for(const [G,X,width] of [[3,6,390],[4,12,1280],[10,48,1280]]){
  const b=matrix(G,X),{api,svg}=mount(b,width),paths=curves(svg),read=g=>points(paths[g].getAttribute('d'));
  assert.equal(paths.length,G);
  const first=paths[0],start=first.getAttribute('d');api.render(.5);const midway=first.getAttribute('d');api.render(1);
  assert.notEqual(midway,start);assert.notEqual(first.getAttribute('d'),midway);
  assert.equal(first,curves(svg)[0]);
  assert.ok([...svg.all()].filter(n=>n.attrs.has('data-value')).length===G*X);
  for(const n of [...svg.all()].filter(n=>n.attrs.has('data-value')))assert.equal(+n.getAttribute('data-value'),b.groups[+n.getAttribute('data-group')].values[+n.getAttribute('data-x')]);
  api.render(3);assert.equal(+svg.dataset.azimuth,0);assert.equal(+svg.dataset.elevation,0);
  const all=paths.map((_,i)=>read(i)),ref=all[0];const slope=(ref[1][1]-ref[0][1])/(b.groups[0].values[1]-b.groups[0].values[0]);assert.ok(slope<0);
  for(let g=0;g<G;g++){assert.equal(all[g].length,X);const vis=+paths[g].parent.getAttribute('opacity');assert.equal(vis,g===b.focus.a||g===b.focus.b?1:0);
   all[g].forEach(([x,y],j)=>{close(x,ref[0][0]+j*(ref[X-1][0]-ref[0][0])/(X-1));close(y,ref[0][1]+slope*(b.groups[g].values[j]-b.groups[0].values[0]),.055)})}
  for(const n of [...svg.all()].filter(n=>n.attrs.has('data-annotation-x')))assert.equal(+n.getAttribute('data-annotation-x'),b.focus.compare);
  assert.notEqual(paths[b.focus.b].getAttribute('stroke-dasharray'),'none');
 }
});
test('flat inputs, identical comparison curves, and very small nonzero scales produce visible finite paths',()=>{
 for(const fill of [0,1e-12,1e12]){
  const b=matrix(3,6);for(const g of b.groups)g.values.fill(fill);const {svg,api}=mount(b,390);
  for(const stop of [0,1.5,3]){api.render(stop);for(const p of curves(svg))assert.equal(points(p.getAttribute('d')).length,6)}
  const paths=curves(svg),last=paths[0].parent.parent.children.at(-1);assert.equal(last.getAttribute('data-section'),String(b.focus.b));
 }
});
test('changing one measurement moves that vertex and leaves the other 47 at their original coordinates',()=>{
 const b=input(),before=mount(b,1200);before.api.render(3);
 b.groups[0].values[5]+=1;const after=mount(b,1200);after.api.render(3);
 const p=curves(before.svg).map(n=>points(n.getAttribute('d'))),q=curves(after.svg).map(n=>points(n.getAttribute('d')));
 for(let g=0;g<p.length;g++)for(let i=0;i<p[g].length;i++){
  if(g===0&&i===5){assert.equal(p[g][i][0],q[g][i][0]);assert.ok(q[g][i][1]<p[g][i][1])}
  else assert.deepEqual(q[g][i],p[g][i]);
 }
});

import {profileGap,profileViews} from '../skills/winter-deck/runtime/profiles/numbers.mjs';
test('precise differences, point and peak wording, and a minimal outline without handwritten views',()=>{
 assert.equal(profileGap(2.71292e-6,2.71291e-6),'0.00000000001');
 assert.equal(profileGap(1.4,1.4),'0');assert.equal(profileGap(.1,.3),'0.2');
 const b=input();delete b.views;delete b.dynamic;
 const simple=validateProfiles(b);assert.equal(simple.views.length,4);
 assert.match(profileViews(simple)[3],/17 件.*28 件.*相差 11 件/);
 b.views=['先看两条线','{{aPoint1}}，{{aPeak}}','{{bPoint1}}，{{bPeak}}','{{gap}}'];b.dynamic=true;
 const view=profileViews(validateProfiles(b));
 assert.match(view[1],/班04 26 件，班04最多。/);assert.match(view[2],/27 件，班09最多，28 件。/);
 b.views[3]='{{aPoint1}}'.repeat(17);b.groups[0].name='甲线';b.xLabels[3]='第四次装配抽检结束时';
 assert.throws(()=>validateProfiles(b),/180/);
});
