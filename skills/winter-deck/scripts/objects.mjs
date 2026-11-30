#!/usr/bin/env node
// Build editable, data-authored studies with the same offline paper objects.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {imageDimensions} from './media-validation.mjs';

const runtime=fileURLToPath(new URL('../runtime/objects/',import.meta.url));
const digest=v=>createHash('sha256').update(v).digest('hex');
const jsonForScript=v=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const fail=m=>{throw new Error(m)};
const dict=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function keys(o,allowed,name){if(!dict(o))fail(name+' 应是对象。');for(const k of Object.keys(o))if(!allowed.includes(k))fail(name+' 不支持字段 '+k);}
function str(v,key,max=120){if(typeof v!=='string'||!v.trim()||v!==v.trim()||/[\u0000-\u001f\u007f]/u.test(v)||[...v].length>max)fail(key+' 应为至多 '+max+' 个字符的单行非空文字。');return v;}
function external(u,name){str(u,name,2048);let url;try{url=new URL(u)}catch{fail(name+' 需要原作者/活动的公开 HTTP(S) 网址。')}if(!['https:','http:'].includes(url.protocol)||!url.hostname||url.username||url.password)fail(name+' 不允许此协议或带凭据的网址。');return url.href;}
function mimeOf(buf){
  if(buf.length>=33&&buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&buf.toString('ascii',12,16)==='IHDR'){
    let idat=false,end=false;for(let p=8;p+12<=buf.length;){const n=buf.readUInt32BE(p),type=buf.toString('ascii',p+4,p+8);if(p+12+n>buf.length)break;if(type==='IDAT'&&n)idat=true;if(type==='IEND'&&!n){end=true;break}p+=12+n;}return idat&&end?'image/png':null;
  }
  if(buf.length>=4&&buf[0]===0xff&&buf[1]===0xd8&&buf.lastIndexOf(Buffer.from([0xff,0xd9]))>0)return 'image/jpeg';
  if(buf.length>=28&&buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP'&&buf.readUInt32LE(4)+8===buf.length)return 'image/webp';
  return null;
}
// Validate and hydrate the same object the offline scene receives. Crops are always in original-image coordinates.
export function validateObjects(brief,baseDir){
  keys(brief,['version','mode','title','context','question','defaultCard','cards'],'brief');
  if(brief.version!==1)fail('version 必须等于 1。');
  const mode=brief.mode??'combined';if(!['combined','cardset','document'].includes(mode))fail('mode 应为 combined、cardset 或 document。');
  const root=fs.realpathSync(path.resolve(baseDir||'.')),cache=new Map(),ids=new Set();let bytes=0;
  if(!Array.isArray(brief.cards)||(mode==='document'?brief.cards.length!==1:brief.cards.length<2||brief.cards.length>6))fail(mode==='document'?'document 需要一份原件。':'内容卡组需要 2–6 张卡。');
  const loadAsset=(image,key)=>{
    keys(image,['file','alt'],key);const file=str(image.file,key+'.file',255),alt=str(image.alt,key+'.alt',150);
    if(path.isAbsolute(file)||/^(?:[a-z][\w+.-]*:|[\\/])/i.test(file)||file.includes('\\')||file.split('/').includes('..'))fail(key+'.file 只能引用简报目录内的本地相对路径。');
    const full=fs.realpathSync(path.resolve(root,file)),rel=path.relative(root,full);
    if(!rel||rel.startsWith('..'+path.sep)||rel==='..'||path.isAbsolute(rel))fail(key+'.file 越过简报目录。');
    let imageData=cache.get(full);if(!imageData){
      const st=fs.statSync(full);if(!st.isFile()||st.size>12*1024*1024)fail(key+'.file 须为不超过 12 MiB 的图片文件。');
      const data=fs.readFileSync(full),mime=mimeOf(data),size=imageDimensions(data),expected={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'}[path.extname(file).toLowerCase()];
      if(!expected||expected!==mime||!size||size.width*size.height>48000000)fail(key+'.file 须为格式与扩展名相符的 PNG/JPEG/WebP，且不超过 4800 万像素。');
      bytes+=data.length;if(bytes>36*1024*1024)fail('图片原件合计不得超过 36 MiB。');
      imageData={src:'data:'+mime+';base64,'+data.toString('base64'),...size};cache.set(full,imageData);
    }
    return {...imageData,alt};
  };
  const title=str(brief.title,'title',56),context=str(brief.context,'context',64),question=str(brief.question,'question',110);
  const cards=brief.cards.map((c,i)=>{
    const key='cards['+i+']';keys(c,['id','title','kicker','summary','image','focus','source'],key);
    const id=str(c.id,key+'.id',48);if(!/^[\p{L}\p{N}_-]+$/u.test(id)||ids.has(id))fail(key+'.id 须为唯一的短编号，只可用字母、数字、汉字、连字符或下划线。');ids.add(id);
    const card={id,title:str(c.title,key+'.title',55),kicker:str(c.kicker,key+'.kicker',48),summary:str(c.summary,key+'.summary',120)};
    if(c.image!==undefined)card.image=loadAsset(c.image,key+'.image');else if(mode!=='cardset')fail(key+'.image：原件展示需要真实的本地图片。');
    if(c.focus!==undefined){keys(c.focus,['label','note','rect'],key+'.focus');const r=c.focus.rect;
      if(!card.image||!Array.isArray(r)||r.length!==4||!r.every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1)||r[2]<=0||r[3]<=0||r[0]+r[2]>1+1e-12||r[1]+r[3]>1+1e-12)fail(key+'.focus.rect 需要原图内的 [x,y,w,h]（0–1；正宽高、不可越界）。');
      card.focus={rect:r.slice(),label:str(c.focus.label,key+'.focus.label',48),note:str(c.focus.note,key+'.focus.note',130)};
    }else if(mode!=='cardset')fail(key+'.focus：必须指定可核对的原件位置。');
    if(c.source!==undefined){
      keys(c.source,['label','url','license','licenseUrl'],key+'.source');card.source={label:str(c.source.label,key+'.source.label',120),url:external(c.source.url,key+'.source.url')};
      if((c.source.license===undefined)!==(c.source.licenseUrl===undefined))fail(key+'.source 的 license 和 licenseUrl 必须成对填写。');
      if(c.source.license!==undefined){card.source.license=str(c.source.license,key+'.source.license',90);card.source.licenseUrl=external(c.source.licenseUrl,key+'.source.licenseUrl');}
    }
    else if(mode!=='cardset')fail(key+'.source：需要原件出处。');
    return card;
  });
  if(brief.defaultCard!==undefined&&!ids.has(brief.defaultCard))fail('defaultCard 必须是已登记的一张卡。');
  return {version:1,mode,title,context,question,defaultCard:brief.defaultCard??cards[0].id,cards};
}
function noLink(f){if(fs.lstatSync(f,{throwIfNoEntry:false})?.isSymbolicLink())fail('不覆盖符号链接：'+f);}
export function buildObjects(briefPath,outPath,{check=false}={}){
  const brief=validateObjects(JSON.parse(fs.readFileSync(briefPath,'utf8')),path.dirname(path.resolve(briefPath)));
  const info={format:'winter-evidence-objects/v1',mode:brief.mode,cards:brief.cards.length,stops:brief.mode==='combined'?6:3};
  if(check)return info;
  if(!outPath||path.extname(outPath).toLowerCase()!=='.html')fail('--out 需要一个 HTML 文件名。');
  const out=path.resolve(outPath),stamp=out+'.winter-build.json',stampFmt='winter-objects-build/v1';
  if(out===path.resolve(briefPath))fail('不能覆盖输入简报。');
  fs.mkdirSync(path.dirname(out),{recursive:true});noLink(out);noLink(stamp);
  let old;if(fs.existsSync(stamp)){old=JSON.parse(fs.readFileSync(stamp,'utf8'));if(old.format!==stampFmt||!/^([0-9a-f]{64})$/.test(old.sha256))fail('目标旁的构建清单不属于本工具。');}
  if(fs.existsSync(out)&&(!old||digest(fs.readFileSync(out))!==old.sha256))fail('保留已有或已手工更改的 HTML；请换文件名。');
  const read=n=>fs.readFileSync(path.join(runtime,n),'utf8'),slots={DATA:jsonForScript(brief),CSS:read('screen.css'),JS:read('scene.js')+'\n;\n'+read('player.js')};
  if(/<\/script\s*>/i.test(slots.JS)||/<\/style\s*>/i.test(slots.CSS))fail('安装包中有无效结束标记。');
  const html=read('shell.html').replace(/@@(DATA|CSS|JS)@@/g,(_,k)=>slots[k]);fs.writeFileSync(out,html);fs.writeFileSync(stamp,JSON.stringify({format:stampFmt,sha256:digest(html)},null,2)+'\n');
  return {...info,path:out};
}
const usage='node scripts/objects.mjs 简报.json --check | --out 放映.html';
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  const [input,flag,out,...extra]=process.argv.slice(2);
  try{if(input==='--help')console.log(usage);else{if(!input||extra.length||!(flag==='--check'&&out===undefined||flag==='--out'&&out))fail(usage);console.log(JSON.stringify(buildObjects(input,out,{check:flag==='--check'})));}}
  catch(e){console.error('内容卡组与原件：'+e.message);process.exitCode=1;}
}
