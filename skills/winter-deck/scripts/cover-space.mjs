#!/usr/bin/env node
/** Read only local image files under the materials directory. No downloads or browser dependencies. */
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {readJsonBrief,writeOfflineHtml} from './offline-html.mjs';
import {prepareBook,makeKit,chooserDocument} from './edition.mjs';
import {composeEdition} from '../runtime/edition/core.mjs';
const limit=24*1024*1024;
import {stillMeta,coverSize} from '../runtime/photo-meta.mjs';
export function dimensions(b,where='封面',format=''){
 return coverSize(stillMeta(b,where,format),where);
}
export function prepareCovers(file){
 const b=readJsonBrief(file,limit,'输入文件过大，最多 24 MiB。');
 const root=fs.realpathSync(path.dirname(file));let bytes=0,pixels=0,count=0;
 if(!Array.isArray(b?.pages))throw Error('需要 winter-edition/v2 格式简报。');
 for(const p of b.pages)if(p?.type==='cover-space'){
  if(!Array.isArray(p.data?.items)||p.data.items.length>32)throw Error('每页需要 3–32 件作品。');
  for(const r of p.data.items){
   const key=p.id+' / '+(r?.id||'未知作品');const src=r?.cover;
   if(!src||typeof src!=='string')throw Error(key+'：缺少封面。');
   let bytesImage;
   if(src.startsWith('data:')){
     if(!/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/]+={0,2}$/.test(src))throw Error(key+'：内嵌封面不合法。');
     bytesImage=Buffer.from(src.split(',')[1],'base64');
   }else{
     if(/[:\\\x00-\x1f]/.test(src)||path.isAbsolute(src)||src.split('/').includes('..'))throw Error(key+'：必须使用本地材料目录内的相对路径，不允许网址或跨目录。');
     let full;try{full=fs.realpathSync(path.resolve(root,src))}catch{throw Error(key+'：找不到封面 '+src)}
     if(!full.startsWith(root+path.sep)||!/\.(jpe?g|png|webp)$/i.test(full))throw Error(key+'：图片必须在材料目录内。');
     const st=fs.statSync(full);if(!st.isFile()||st.size>5*1024*1024)throw Error(key+'：请控制单张图在 5 MiB 以内。');
     bytesImage=fs.readFileSync(full);
   }
   const type=src.startsWith('data:')?src.slice(11,src.indexOf(';')):path.extname(src).slice(1);
   const {width,height,mime}=dimensions(bytesImage,key,type);pixels+=width*height;bytes+=bytesImage.length;
   if(bytesImage.length>5*1024*1024||bytes>17*1024*1024||pixels>55e6)throw Error(key+'：请等比压缩后再构建，整稿图片最多 17 MiB / 5500 万像素。');
   r.cover='data:image/'+mime+';base64,'+bytesImage.toString('base64');count++;
  }
 }
 if(!count)throw Error('没有找到 cover-space 作品展页。');
 if(Buffer.byteLength(JSON.stringify(b,null,2)+'\n')>limit)throw Error('内嵌图片后稿件超过 24 MiB，请压缩封面。');
 return {brief:b,bytes,count};
}
export async function buildSpace(file,out,{check=false,samples=false}={}){
 const {brief,bytes,count}=prepareCovers(file);
 if(!samples&&!check&&!brief.direction)throw Error('请在简报中指定 direction，或先选样。');
 if(samples&&brief.direction)throw Error('选样文件不应已经指定 direction。');
 const {kit,makers}=await makeKit(samples?undefined:brief.pages.filter(p=>p.type==='study').map(p=>p.data.kind),samples||!brief.direction?undefined:[brief.direction]);
 const book=await prepareBook(brief,makers);
 if(!check){
   if(!out||!out.endsWith('.html')||path.resolve(file)===path.resolve(out))throw Error('请填写新文件的 .html 路径。');
   const html=samples?chooserDocument(kit,[book]):composeEdition(kit,book,brief.direction);
   writeOfflineHtml(path.resolve(out),html);
 }
 return {pages:brief.pages.length+1,stops:book.count,images:count,bytes,output:check?undefined:out};
}
const usage='node scripts/cover-space.mjs build|samples 输入.json --out 新文件.html  或  node scripts/cover-space.mjs check 输入.json';
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const [mode,file,flag,out,...extra]=process.argv.slice(2);
 try{
  if(mode==='--help')console.log(usage);
  else if(!['build','samples','check'].includes(mode)||!file||extra.length||(mode==='check'?flag:flag!=='--out'||!out))throw Error(usage);
  else console.log(JSON.stringify(await buildSpace(file,out,{check:mode==='check',samples:mode==='samples'})));
 }catch(err){console.error('Winter Deck：'+err.message);process.exitCode=1}
}
