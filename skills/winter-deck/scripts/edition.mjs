#!/usr/bin/env node
import { readFileSync as read,writeFileSync as write,mkdtempSync,rmSync,statSync } from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {stillMeta,coverSize} from '../runtime/photo-meta.mjs';
import {coverModel} from '../runtime/cover-space/model.mjs';
import {planEdition,composeEdition} from '../runtime/edition/core.mjs';
import {readJsonBrief,writeOfflineHtml,escapeJsonForScript} from './offline-html.mjs';
import {kinds} from './camera-lab.mjs';
import {annualBrief} from '../runtime/edition/annual.mjs';
import {presentStudy} from '../runtime/camera-lab/audience.mjs';
import {projectStrips} from '../runtime/edition/contribution.mjs';
import {drawPlate} from '../runtime/edition/plate.mjs';

const rt=new URL('../runtime/edition/',import.meta.url),code=name=>read(new URL(name,rt),'utf8');
const usage='node scripts/edition.mjs samples|build|check|extract 输入 [--direction print|scope|block] [--out 新文件]';
const single=(input)=>{
 const b=readJsonBrief(input,24*1024*1024,'含内嵌作品图的简报需小于 24 MiB。');
 if(statSync(input).size>2*1024*1024&&!(Array.isArray(b.pages)&&b.pages.some(x=>x?.type==='cover-space')))throw Error('单份简报需小于 2 MiB。');
 return b;
};
function sceneCode(){
 const part=n=>code('../cover-space/'+n);
 return {css:part('style.css'),js:'window.WinterCoverSpace=(()=>{"use strict";\n'+part('three-r170.js')+'\n'+part('view.js')+'\n'+stillMeta.toString()+'\n'+coverSize.toString()+'\n'+part('editor.js')+'\nreturn createCoverSpace;})();'};
}
const ids=['print','scope','block'];
export async function makeKit(required=kinds,directions=ids){
 const makers={},models={},art={};
 for(const name of new Set(required)){
   if(!kinds.includes(name))throw Error('无法载入该组件：'+name);
   const file=new URL('../runtime/camera-lab/'+name+'.mjs',import.meta.url);
   makers[name]=(await import(file.href)).makeStudy;
   models[name]=read(file,'utf8').replace(/^export (?=(?:const|function)\b)/gm,'');
 }
 const catalog=JSON.parse(code('directions.json'));
 for(const key of directions){
   if(!ids.includes(key))throw Error('请选择有效的方向：'+ids.join(' / '));
   art[key]={...catalog[key],css:code(key+'.css')};
 }
 return {kit:{directions:art,insets:code('insets-legacy.css'),common:code('base.css')+'\n'+code('contribution.css')+'\n'+code('annual.css')+'\n'+code('composition.css'),models,core:'((presentStudy,coverModel)=>('+planEdition.toString()+'))('+presentStudy.toString()+','+coverModel.toString()+')',renderer:drawPlate.toString(),player:projectStrips.toString()+'\n'+code('editor.js')+'\n'+code('composition.js')+'\n'+code('step-names.js')+'\n'+code('play.js')},makers};
}
async function buildInset(p){
 // Inputs cannot supply file paths or executable HTML. Only trusted local renderers named in planEdition are called.
 const mod=await import(new URL('./'+p.engine+'.mjs',import.meta.url));
 if(p.engine==='objects')return mod.renderObjectInset(p.data).html;
 if(['lightbox','conduit','sankey'].includes(p.engine))return mod.renderOffline(p.data).html;
 const build=mod[{'profiles':'buildProfiles','three-mask':'buildThreeMask','rate-center':'buildRateCenter','interval-arcs':'buildIntervalArcs'}[p.engine]];
 if(typeof build!=='function')throw Error('组件尚无离线构建器：'+p.engine);
 const tmp=mkdtempSync(path.join(tmpdir(),'winter-scene-'));
 try{
   const input=path.join(tmp,'brief.json'),output=path.join(tmp,'view.html');write(input,JSON.stringify(p.data));
   await build(input,output);return read(output,'utf8');
 } finally {rmSync(tmp,{recursive:true,force:true})}
}
export async function prepareBook(brief,makers){
 const plan=planEdition(brief,makers),attachments={};
 // A downloaded inline brief must pass the same preflight as local files.
 // Otherwise using edition.mjs build directly would skip the image limits.
 let bytes=0,pixels=0;
 for(const p of brief.pages)if(p.type==='cover-space')for(const item of p.data.items){
   const tag=p.id+' / '+item.id,uri=item.cover;
   const buf=Buffer.from(uri.slice(uri.indexOf(',')+1),'base64');
   const {width,height}=coverSize(stillMeta(buf,tag,uri.slice(11,uri.indexOf(';'))),tag);
   bytes+=buf.length;pixels+=width*height;
   if(buf.length>5*1024*1024||bytes>17*1024*1024||pixels>55e6)
     throw Error(tag+'：请压缩封面。单张最多 5 MiB，整稿最多 17 MiB、5500 万像素。');
 }
 if(bytes&&Buffer.byteLength(JSON.stringify(brief,null,2)+'\n')>24*1024*1024)
   throw Error('整稿大于 24 MiB，无法完整重建，请精简后再试。');
 for(const page of brief.pages)if(page.type==='exhibit')attachments[page.id]=await buildInset(page.title?{...page,data:{...page.data,title:page.title}}:page);
 return {brief,attachments,count:plan.beats.length,...(brief.pages.some(p=>p.type==='cover-space')?{space:sceneCode()}:{})};
}
// JSON from the browser is subject to the same limits as prepareBook.
// This runs only on an exhibition-capable proof desk, never in the player.
async function checkImportedCovers(brief){
 let count=0,area=0;
 for(const p of brief.pages)if(p.type==='cover-space')for(const item of p.data.items){
  const url=item.cover,where=item.id||p.title;
  const match=/^data:image\/(png|jpeg|webp);base64,/i.exec(url);
  if(!match)throw Error(where+'：请选择含本地作品图的完整简报。');
  let bytes;
  try{bytes=Uint8Array.from(atob(url.slice(match[0].length)),s=>s.charCodeAt(0))}catch{throw Error(where+'：图片内容不完整。')}
  const {width,height}=coverSize(stillMeta(bytes,where,match[1]),where);
  count+=bytes.length;area+=width*height;
  if(bytes.length>5*1024*1024||count>17*1024*1024||area>55e6)
   throw Error(where+'：请压缩封面。单张最多 5 MiB，整稿最多 17 MiB、5500 万像素。');
  const img=new Image();img.src=url;
  try{await img.decode()}catch{throw Error(where+'：图像不能打开，请更换原件。')}
 }
 if(count&&new TextEncoder().encode(JSON.stringify(brief,null,2)+'\n').length>24*1024*1024)
  throw Error('展开后整份简报超过 24 MiB，请压缩原图再试。')
}
export function chooserDocument(kit,books,{catalog=false,annual=null}={}){
 if(books.some(b=>b.space)){
   kit={...kit,space:books.find(b=>b.space).space};
   books=books.map(({space,...rest})=>rest);
 }
 const photos=kit.space?[stillMeta,coverSize,checkImportedCovers].map(f=>f.toString()).join('\n')+'\n':'';
 const app=photos+code('step-names.js')+'\n'+code('choose.js')+'\n'+(annual?annualBrief.toString()+'\n'+code('annual-ui.js'):'home();'),css=code('choose.css')+(annual?code('annual-ui.css'):'');
 const modelJS=Object.entries(kit.models).map(([name,s])=>JSON.stringify(name)+':(()=>{'+s+'\n;return makeStudy})()').join(',\n');
 const js='(()=>{"use strict";const composeEdition='+composeEdition.toString()+';const validate='+kit.core+';const makers={'+modelJS+'};\n'+app+'\n})();';
 if(/<\/script\s*>/i.test(js))throw Error('选样程序含非法闭合标签');
 return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Winter Deck 2.0 · 选样</title><style>'+css+'</style></head><body><main id="desk"></main><dialog id="viewer"></dialog><script id="proof-kit" type="application/json">'+escapeJsonForScript({kit,books,catalog,annual})+'</script><script>'+js+'</script></body></html>';
}
export function extractEdition(html){
 if(!/^<!doctype html><html lang="zh-CN" data-style="(print|scope|block)">/i.test(html.trimStart()))throw Error('请使用已确认方向的放映稿，不能从选样台提取。');
 const data=html.match(/<script type="application\/json" id="edition-data">([\s\S]*?)<\/script>/);
 if(!data)throw Error('请使用已确认方向的放映稿，不能从选样台提取。');
 const brief=JSON.parse(data[1]);
 if(!brief||brief.format!=='winter-edition/v2'||!html.trimStart().startsWith('<!doctype html><html lang="zh-CN" data-style="'+brief.direction+'">'))throw Error('简报方向与稿件不一致。');
 return brief;
}
export async function run(args){
 const [mode,file,...tail]=args;if(mode==='--help')return {usage};
 if(!['samples','build','check','extract'].includes(mode)||!file)throw Error(usage);
 const opts={};for(let k=0;k<tail.length;k+=2){const flag=tail[k],v=tail[k+1];if(!['--direction','--out'].includes(flag)||!v||v.startsWith('--')||opts[flag])throw Error(usage);opts[flag]=v;}
 const output=opts['--out'],direction=opts['--direction'];
 if(mode!=='build'&&direction)throw Error('选样时不预设方向；仅 build 接受 --direction。');
 if(mode==='check'&&output)throw Error(usage);
 if(mode!=='check'&&(!output||path.resolve(output)===path.resolve(file)||path.extname(output).toLowerCase()!==(mode==='extract'?'.json':'.html')))throw Error('请提供不同于原件的输出文件：'+usage);
 if(mode==='extract'){if(statSync(file).size>64*1024*1024)throw Error('文件过大');const brief=extractEdition(read(file,'utf8'));writeOfflineHtml(path.resolve(output),JSON.stringify(brief,null,2)+'\n');return {mode,output}}
 const j=single(file);
 const dir=direction||j.direction;
 if(mode==='samples'&&j.direction)throw Error('这份简报已选定方向。要重新选样，请另存一份不含 direction 的副本。');
 if(mode==='build'&&!dir)throw Error('整稿尚未选样：先 samples 给用户看，用所选 --direction 构建。');
 if(direction&&j.direction&&direction!==j.direction)throw Error('原稿已选定另一方向。请另存新简报再选，不能静默换风格。');
 const {kit,makers}=await makeKit(mode==='samples'?kinds:(j.pages||[]).filter(x=>x.type==='study').map(x=>x.data?.kind),mode==='build'?[dir]:ids);
 const book=await prepareBook(j,makers);
 if(mode!=='check')writeOfflineHtml(path.resolve(output),mode==='samples'?chooserDocument(kit,[book]):composeEdition(kit,book,dir));
 return {mode,title:j.title,pages:j.pages.length+1,stops:book.count,direction:mode==='build'?dir:undefined,output};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 try{console.log(JSON.stringify(await run(process.argv.slice(2))))}catch(error){console.error('Winter Deck: '+error.message);process.exitCode=1;}
}
