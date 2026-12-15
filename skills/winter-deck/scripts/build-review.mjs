#!/usr/bin/env node
// Build every player and the selector from the same checked-out tree, never from prior demo HTML.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {kinds,buildCameraLab} from './camera-lab.mjs';
import {prepareBook,makeKit,chooserDocument} from './edition.mjs';
import {runAnnual} from './annual.mjs';
import {buildRedFold} from './red-fold.mjs';
import {buildObjects} from './objects.mjs';
import {special,legacy,standalone,allItems} from './edition-catalog.mjs';
import {buildGallery} from './camera-lab-gallery.mjs';
const root=fileURLToPath(new URL('..',import.meta.url)),sk=root;
const examples=path.join(sk,'examples'),json=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function runAt(relative,params,cwd){
  const r=spawnSync(process.execPath,[path.join(root,relative),...params],{cwd,timeout:120000,encoding:'utf8',maxBuffer:512*1024});
  if(r.error||r.status!==0)throw Error((r.error?.message||'')+'\n'+r.stderr+'\n'+r.stdout.slice(-900));
}
function checksum(dir){
 const walk=d=>fs.readdirSync(d,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>{
   const f=path.join(d,e.name);if(e.isSymbolicLink())throw Error('审片目录不能含软链接');
   return e.isDirectory()?walk(f):[f];
 });
 const files={};
 for(const f of walk(dir)){
   const rel=path.relative(dir,f).split(path.sep).join('/');
   if(rel==='review-manifest.json')continue;
   if(!/\.(?:html|jpg|json)$/.test(rel))throw Error('意外文件：'+rel);
   files[rel]=createHash('sha256').update(fs.readFileSync(f)).digest('hex');
 }
 return files;
}
export async function buildReview(dest,{posters}={}){
 dest=path.resolve(dest);
 if(fs.existsSync(dest)&&(fs.lstatSync(dest).isSymbolicLink()||fs.readdirSync(dest).length))throw Error('审片目录必须为空，请另建一轮。');
 const library=path.join(dest,'v2-pro');fs.mkdirSync(library,{recursive:true});
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'winter-review-'));
 const write=(f,txt)=>fs.writeFileSync(f,txt,{flag:'wx'});
 try{
   const {kit,makers}=await makeKit(),books=[];
   for(const id of standalone)books.push(await prepareBook(json(path.join(examples,'edition',id+'.json')),makers));
   write(path.join(dest,'index.html'),chooserDocument(kit,books,{catalog:true}));
   await runAnnual(['desk','--out',path.join(dest,'annual.html')]);
   for(const kind of kinds)for(const v of ['a','b']){
     const id=kind+'-'+v;
     await buildCameraLab(path.join(examples,'camera-lab',id+'.json'),path.join(library,id+'.html'));
   }
   await buildCameraLab(path.join(examples,'holdout/timefold-australia.json'),path.join(library,'timefold-australia.html'));
   for(const engine of special)for(const v of ['a','b']){
     const id=engine+'-'+v,mod=await import(new URL('./'+engine+'.mjs',import.meta.url));
     write(path.join(library,id+'.html'),mod.renderOffline(json(path.join(examples,id+'.json'))).html);
   }
   for(const id of legacy){
     if(id==='objects'){buildObjects(path.join(examples,'objects-check.json'),path.join(library,'objects.html'));continue}
     const inset={id,type:'exhibit',engine:id,data:json(path.join(examples,id+'-fixture.json'))};
     const one=await prepareBook({format:'winter-edition/v2',title:'原件',subtitle:'逐页核对',folio:'旧稿',pages:[inset]},makers);
     write(path.join(library,id+'.html'),one.attachments[id]);
   }
   for(const [v,name] of [['a','brief'],['b','holdout']]){
     const dir=path.join(tmp,'red-'+v);
     buildRedFold(path.join(examples,'red-fold-11',name+'.json'),dir);
     fs.copyFileSync(path.join(dir,'presentation.html'),path.join(library,'red-fold-'+v+'.html'));
   }
   const test=path.join(tmp,'classic');
   runAt('scripts/classic-proof.mjs',['--out',test],root);
   // Remove trailing spaces in the bundled GLSL lines of this one repo fixture.
   // The original engine and authoring templates are never reformatted in place.
   const classic=fs.readFileSync(path.join(test,'out','classic-31-qa.html'),'utf8');
   write(path.join(library,'classic-31.html'),classic.replace(/[\t ]+$/gm,''));
   const studio=path.join(tmp,'studio');
   fs.mkdirSync(studio);
   fs.cpSync(path.join(examples,'assets'),path.join(studio,'assets'),{recursive:true});
   for(const ref of ['studio-register','studio-handoff']){
     fs.copyFileSync(path.join(examples,ref+'.json'),path.join(studio,ref+'.json'));
     for(const style of ['object-theatre','field-notes','signal-room']){
       runAt('scripts/build.mjs',[ref+'.json','--direction',style],studio);
       fs.copyFileSync(path.join(studio,'out',ref+'__'+style+'.html'),path.join(library,ref+'__'+style+'.html'));
     }
   }
   if(posters){
     fs.mkdirSync(path.join(library,'posters'));
     for(const [id] of allItems)fs.copyFileSync(path.join(posters,id+'.jpg'),path.join(library,'posters',id+'.jpg'));
   }
   await buildGallery(library);
   const files=checksum(dest);
   const manifest={format:'winter-review/v2',status:'review-only',directions:Object.keys(kit.directions),examples:standalone,study:kinds,units:allItems.map(([id])=>id),files};
   write(path.join(dest,'review-manifest.json'),JSON.stringify(manifest,null,2)+'\n');
   return manifest;
 } finally {fs.rmSync(tmp,{recursive:true,force:true})}
}
export async function reviewCLI(args){
 if(args.length===1&&args[0]==='--help'){console.log('node scripts/build-review.mjs <新审片目录> [--posters <同版实播图目录>]');return}
 const [dest,key,posters,...extra]=args;
 if(!dest||extra.length||key&&key!=='--posters'||key&&!posters)throw Error('node scripts/build-review.mjs <新审片目录> [--posters <本轮实播封面目录>]');
 const m=await buildReview(dest,{posters});console.log('样章 '+m.examples.length+' · 条目 '+m.units.length+' · 方向 '+m.directions.length+' · 清单 '+Object.keys(m.files).length+' 份。');
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await reviewCLI(process.argv.slice(2));
