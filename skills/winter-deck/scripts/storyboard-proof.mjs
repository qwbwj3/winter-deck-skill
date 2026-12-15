#!/usr/bin/env node
// Decode the compiler's SVG output as inert images. The standard runner uses
// a separate browser profile. A host may instead provide an isolated session.
import {mkdir,mkdtemp,readdir,readFile,writeFile,rm,lstat} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {openDeck} from './playback-browser-session.mjs';
const help='node storyboard-proof.mjs <分镜输出目录> --out <新校样目录> [--force]\n输出总览、逐页、换页及分册 JPEG 和一份来源清单。仅为静态分镜，不是动画录像。';
const digest=data=>createHash('sha256').update(data).digest('hex');
const stat=f=>lstat(f).catch(e=>{if(e.code!=='ENOENT')throw e;return null});
const sections=['frames','edges','sets'];
const image=f=>f.replace(/\.svg$/,'.jpg');
async function checked(base,name){
 let file=base;
 for(const part of ['.',...name.split('/')]){
  file=path.join(file,part);
  if((await stat(file))?.isSymbolicLink())throw Error('请用实际目录或文件：'+name)
 }
 return file
}
async function sources(root){
 const files=['contact.svg'];
 for(const dir of sections){
  const entries=await readdir(await checked(root,dir)).catch(e=>{
    if(dir!=='frames'&&e.code==='ENOENT')return [];throw e
  });
  files.push(...entries.filter(n=>/^[a-z0-9_-]+\.svg$/i.test(n))
    .sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(n=>dir+'/'+n))
 }
 if(!files.some(s=>s.startsWith('frames/')))throw Error('没有可用的逐页分镜。请先用 storyboard.mjs 构建。');
 const stamp=await checked(root,'storyboard-build.json');
 let made;
 if(await stat(stamp)){
  const meta=JSON.parse(await readFile(stamp,'utf8'));
  if(meta.format!=='winter-deck-storyboard/v1'||!meta.files||typeof meta.files!=='object')throw Error('分镜清单损坏，请另存后重新构建。');
  made=meta.files;
  for(const file of Object.keys(made))if(file.endsWith('.svg')&&!files.includes(file))throw Error('分镜缺少 '+file+'，请重新构建。')
 }
 const records=[];
 for(const name of files){
   // With a manifest don't import unrelated drawings from a previous job.
   if(made&&!Object.hasOwn(made,name)){
     if(name==='contact.svg')throw Error('清单没有登记总览。');
     continue
   }
   const file=await checked(root,name),bytes=await readFile(file),sha256=digest(bytes);
   if(made&&sha256!==made[name])throw Error('原件已变更：'+name+'。请核对原稿，重新生成分镜后再做校样。');
   const tag=bytes.toString('utf8',0,2000).match(/<svg\b[^>]*>/)?.[0];
   const box=tag?.match(/\bviewBox="\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*"/);
   const width=Number(box?.[1]),height=Number(box?.[2]);
   if(!(width>0&&height>0&&Number.isFinite(width+height)))throw Error('无法识别画布尺寸：'+name);
   const scale=Math.min(1,3200/width,7200/height);
   records.push({source:name,sha256,image:image(name),w:Math.max(1,Math.round(width*scale)),h:Math.max(1,Math.round(height*scale))})
 }
 if(!records.some(x=>x.source.startsWith('frames/')))throw Error('清单没有登记主画面。');
 return records
}

export async function proofBoard(input,destination,{force=false,sessionFor=openDeck,tempRoot=os.tmpdir()}={}){
 const root=path.resolve(input),out=path.resolve(destination);
 if(root===out)throw Error('校样与原件必须放在两个目录。');
 const records=await sources(root);
 for(const f of [...records.map(x=>x.image),'proof.json']){
   const item=await stat(await checked(out,f));
   if(item&&(!item.isFile()||!force))throw Error('已有校样：'+f+'。请选用新目录，需要覆盖时才加 --force。')
 }
 const tmp=await mkdtemp(path.join(tempRoot,'winter-storyboard-proof-'));
 let session;
 try{
  const blank=path.join(tmp,'driver.html');
  await writeFile(blank,'<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:"><style>*{box-sizing:border-box}html,body{width:100%;height:100%;margin:0;background:#f3f0e7;overflow:hidden}img{width:100vw;height:100vh;display:block;object-fit:contain}</style><img id="sheet" alt=""><script>window.__deck={settle(){}};window.draw=async url=>{const img=document.getElementById("sheet");img.src=url;await img.decode();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return [img.naturalWidth,img.naturalHeight]}</script>');
  session=await sessionFor(blank);
  const page=session.page;
  for(const r of records){
   const data=await readFile(path.join(root,r.source));
   if(digest(data)!==r.sha256)throw Error('导出时原件有变：'+r.source);
   await page.send('Emulation.setDeviceMetricsOverride',{width:r.w,height:r.h,deviceScaleFactor:1,mobile:false});
   const dimensions=await page.evaluate('draw('+JSON.stringify('data:image/svg+xml;base64,'+data.toString('base64'))+')');
   if(!dimensions.every(n=>n>0))throw Error('图片无法显示：'+r.source);
   const img=await page.send('Page.captureScreenshot',{format:'jpeg',quality:92,fromSurface:true});
   const target=await checked(out,r.image),jpg=Buffer.from(img.data,'base64');
   await mkdir(path.dirname(target),{recursive:true});await writeFile(target,jpg,{flag:force?'w':'wx'});
   r.imageSha256=digest(jpg)
  }
  if(session.errors.length)throw Error('截图过程有浏览器错误，请检查原件。');
  const manifest={scope:'Static planning keyframes, not live animation',count:records.length,images:records};
  await writeFile(path.join(out,'proof.json'),JSON.stringify(manifest,null,2)+'\n',{flag:force?'w':'wx'});
  return manifest
 }finally{try{if(session)await session.close()}finally{await rm(tmp,{recursive:true,force:true})}}
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const args=process.argv.slice(2);
 if(!args.length||args[0]==='--help'){console.log(help);process.exitCode=args.length?0:1}
 else try{
  let out,force=false;
  for(let i=1;i<args.length;i++){if(args[i]==='--out'&&args[i+1])out=args[++i];else if(args[i]==='--force')force=true;else throw Error(help)}
  if(!out)throw Error(help);
  const result=await proofBoard(args[0],out,{force});
  console.log('已输出 '+result.count+' 张静态校样：'+out)
 }catch(e){console.error('校样未完成：'+e.message);process.exitCode=1}
}
