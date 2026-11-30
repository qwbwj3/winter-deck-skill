#!/usr/bin/env node
// Proof the compiler's SVG files as inert images. Uses the project Chrome launcher
// in an isolated profile. No network, no SVG script execution, no npm dependencies.
import {mkdir,mkdtemp,readdir,readFile,writeFile,rm,stat} from 'node:fs/promises';
import path from 'node:path';import os from 'node:os';import{createHash}from'node:crypto';
import{openDeck}from'./playback-browser-session.mjs';
const args=process.argv.slice(2);
const help='node storyboard-proof.mjs <compiled board directory> --out <new proof directory> [--force]\nWrites contact.jpg, one JPEG per frame and cut, and a proof manifest. No timing or aesthetic score.';
if(!args.length||args[0]==='--help'){console.log(help);process.exit(args.length?0:1);}
const root=path.resolve(args[0]);let out,force=false;
for(let i=1;i<args.length;i++){if(args[i]==='--out'&&args[i+1])out=path.resolve(args[++i]);else if(args[i]==='--force')force=true;else throw Error(help);}
if(!out||out===root)throw Error(help);
const files=['contact.svg'];
for(const sub of ['frames','edges']){const names=await readdir(path.join(root,sub)).catch(e=>{if(sub==='edges'&&e.code==='ENOENT')return [];throw e});
 files.push(...names.filter(n=>/^[a-z0-9_-]+\.svg$/i.test(n)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(n=>sub+'/'+n));}
if(files.length<2)throw Error('No compiled frames');
for(const f of [...files.map(f=>f.replace(/\.svg$/,'.jpg')),'proof.json']){if(!force&&await stat(path.join(out,f)).then(()=>true,()=>false))throw Error('Existing proof: '+f+'. Choose a new directory or --force.');}
await mkdir(out,{recursive:true});const tmp=await mkdtemp(path.join(os.tmpdir(),'winter-storyboard-proof-'));
let session;const result=[];
try{
 const blank=path.join(tmp,'driver.html');
 await writeFile(blank,'<!doctype html><meta charset=utf-8><style>*{box-sizing:border-box}html,body{width:100%;height:100%;margin:0;background:#f3f0e7;overflow:hidden}img{width:100vw;height:100vh;display:block;object-fit:fill}</style><img id=p alt=""><script>window.__deck={settle(){}};window.draw=async url=>{p.src=url;await p.decode();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return [p.naturalWidth,p.naturalHeight]}</script>');
 session=await openDeck(blank);const page=session.page;
 for(const f of files){
  const data=await readFile(path.join(root,f));const tag=data.toString('utf8',0,2000).match(/<svg\b[^>]*>/)?.[0];
  const box=tag?.match(/\bviewBox="\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*"/);
  if(!box||!Number(box[1])||!Number(box[2]))throw Error('Invalid artboard: '+f);
  const scale=Math.min(1,3200/+box[1],7200/+box[2]);const w=Math.round(+box[1]*scale),h=Math.round(+box[2]*scale);
  await page.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
  const dimensions=await page.evaluate('draw('+JSON.stringify('data:image/svg+xml;base64,'+data.toString('base64'))+')');
  if(!dimensions.every(n=>n>0))throw Error('Image did not decode: '+f);
  const img=await page.send('Page.captureScreenshot',{format:'jpeg',quality:92});
  const jpg=f.replace(/\.svg$/,'.jpg');const target=path.join(out,jpg);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,Buffer.from(img.data,'base64'));
  result.push({source:f,sha256:createHash('sha256').update(data).digest('hex'),image:jpg,w,h});
 }
 if(session.errors.length)throw Error('Browser errors during capture');
 await writeFile(path.join(out,'proof.json'),JSON.stringify({scope:'Static planning keyframes, not live animation',count:result.length,images:result},null,2)+'\n');console.log(result.length+' keyframe, cut and contact proofs: '+out);
}finally{try{if(session)await session.close();}finally{await rm(tmp,{recursive:true,force:true});}}
