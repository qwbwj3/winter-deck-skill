#!/usr/bin/env node
// Local inventory only. This is an index of responsibilities, NOT a score,
// a list of accepted items, or a count of new 3D models.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
const local=fileURLToPath(new URL('../skills/winter-deck/',import.meta.url));
export async function surfaces(root=local){
 root=path.resolve(root);
 const file=k=>path.join(root,k),load=k=>fs.readFileSync(file(k),'utf8'),read=k=>JSON.parse(load(k)),mod=n=>import(pathToFileURL(file('scripts/'+n+'.mjs')));
 const eq=(a,b,tag)=>assert.deepEqual([...a].sort(),[...b].sort(),tag);
 const list=(code,rx)=>JSON.parse(code.match(rx)[1].replaceAll("'",'"'));
 const m=read('runtime/manifest.json'),entries=[];
 function add(family,id,source,entry,related=[]){
   const key=family+'-'+id;
   assert(!entries.some(s=>s.key===key),'duplicate '+key);
   for(const f of [source,entry,...related])assert(fs.statSync(file(f)).isFile(),key+' '+f);
   entries.push({key,family,id,source,entry,related})
 }
 // The legacy renderer has a different namespace than the newer data engines.
 const runtime=load('runtime/runtime.js');
 const register=runtime.slice(runtime.lastIndexOf('"compare-bars":'),runtime.indexOf('/*! Bundled three.js')).split('});})();')[0];
 const classic=[...register.matchAll(/(?:^|,)"?([a-z-]+)"?:[\w$]+/g)].map(v=>v[1]);
 eq(classic,m.components,'Classic runtime / manifest');
 eq(fs.readdirSync(file('runtime/presets')).filter(f=>f.endsWith('.json')).map(f=>f.slice(0,-5)),m.presets,'preset files');
 for(const id of classic)add('Classic',id,'runtime/runtime.js','scripts/build.mjs',['runtime/classic/art.js','runtime/classic/art.css','runtime/classic/stage-layout.mjs','runtime/classic/stage.css',...(id==='compare-bars'?['runtime/classic-facts.mjs']:[]),...(['share','kpi'].includes(id)?['runtime/classic/chart-plate.mjs']:[]),...(id==='trend'?['runtime/classic/trend-layout.mjs','runtime/classic/readings.mjs']:[]),...(id==='tree'?['runtime/classic/tree-layout.mjs','runtime/classic/tree.css']:[])]);
 const studio=await mod('studio-schema');
 eq(studio.KINDS,m.studio.scenes,'studio schema');eq(studio.DIRECTIONS,m.studio.directions,'studio looks');
 for(const id of studio.KINDS)add('Studio',id,'runtime/studio/'+(['comparison','dispatch'].includes(id)?id:'art')+'.js','scripts/studio-build.mjs',['runtime/studio/player.js','runtime/studio/art.css']);
 const camera=load('runtime/studio/camera.js'),timed=[...camera.match(/duration=\{([^}]+)\}/)[1].matchAll(/(\w+):\d+/g)].map(a=>a[1]);
 assert(camera.includes("mode:'cut'"));eq(['cut',...timed],m.studio.camera.modes,'camera');
 for(const id of m.studio.camera.modes)add('Studio动作',id,'runtime/studio/'+(id==='tally'?'count-bridge':'camera')+'.js','scripts/studio-build.mjs',['runtime/studio/camera.css']);
 const core=load('runtime/edition/core.mjs'),native=new Set([...core.matchAll(/p\.type==='([a-z-]+)'/g)].map(a=>a[1]));
 const embedded=list(core,/const modules=(\[[^\]]+\])/);
 eq(native,m.edition.native,'edition renderers');eq(embedded,m.edition.embedded,'insets');
 eq(Object.keys(read('runtime/edition/directions.json')),m.edition.directions,'edition looks');
 assert(load('runtime/edition/play.js').includes('function '+m.edition.opening+'('));
 for(const id of [m.edition.opening,...native]){
   const player=id==='cover-space'?'runtime/cover-space/view.js':id==='contribution'?'runtime/edition/contribution.mjs':'runtime/edition/play.js';
   add('Edition',id,player,id==='cover-space'?'scripts/cover-space.mjs':'scripts/edition.mjs',['runtime/edition/core.mjs','runtime/edition/composition.js'])
 }
 const {kinds}=await mod('camera-lab');
 eq([...m.cameraLab.previous,...m.cameraLab.recovered,...m.cameraLab.new],kinds,'studies');
 eq(fs.readdirSync(file('runtime/camera-lab')).filter(f=>f.endsWith('.mjs')&&f!=='audience.mjs').map(f=>f.slice(0,-4)),kinds,'study sources');
 for(const id of kinds)add('空间',id,'runtime/camera-lab/'+id+'.mjs','scripts/camera-lab.mjs',['runtime/camera-lab/audience.mjs']);
 for(const id of embedded){
   const at='runtime/'+id+'/',player=id==='lightbox'?'app.js':'player.js';
   const parts=fs.readdirSync(file(at)).filter(f=>/\.(m?js|html|css)$/.test(f)&&!f.startsWith('pair.')&&f!==player);
   add('互动',id,at+player,'scripts/'+id+'.mjs',parts.sort().map(f=>at+f))
 }
 const red=await mod('red-fold'),brief=await mod('perform-layouts');
 const actualShots=new Set();
 for(const [id,family,construct] of [['red-fold-11','红折尺',red.makeRedFold],['short-4','短演出',brief.fromBrief]]){
   const t=m.templates[id],{board,show}=construct(read(t.input));
   const ids=pages=>pages.map(p=>p.id);
   assert.equal(t.pages,board.pages.length);assert.deepEqual(ids(board.pages),t.pageIds);assert.deepEqual(ids(show.pages),t.pageIds);
   assert.equal(show.pages.reduce((n,p)=>n+(p.steps?.length||1),0),t.stops,id+' stops');
   for(const c of show.cuts)actualShots.add(c.type);
   for(const [i,p]of board.pages.entries()){
     const where=id==='red-fold-11'?'runtime/red-fold-11/'+(i<6?'lead':'tail')+'-scenes.mjs':'runtime/performance/short-scenes.mjs';
     add(family,p.id,where,'scripts/'+t.script,['runtime/performance/player.js'])
   }
 }
 const shots=list(load('scripts/performance-schema.mjs'),/shotTypes=new Set\((\[[^\]]+\])/);
 eq(actualShots,shots,'exercise coverage');eq(m.performance.shots,shots,'shot registry');
 eq(shots.filter(k=>k!=='cut'),fs.readdirSync(file('runtime/performance/shots')).filter(f=>f.endsWith('.js')).map(f=>f.slice(0,-3)),'shot scripts');
 for(const id of shots)add('演出动作',id,'runtime/performance/'+(id==='cut'?'player.js':'shots/'+id+'.js'),'scripts/perform.mjs');
 for(const [id,o] of Object.entries(m.operations))add('工具',id,o.source,o.entry,o.related);
 const names=[...new Set(entries.map(x=>x.family))];
 return {version:m.version,byFamily:Object.fromEntries(names.map(k=>[k,entries.filter(e=>e.family===k).length])),entries}
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 if(process.argv[2]==='--help')console.log('node scripts/surface-index.mjs [本地 winter-deck 目录]；输出构建入口与实际实现，不作收录判断。');
 else console.log(JSON.stringify(await surfaces(process.argv[2]),null,2))
}
