// Studio decks intentionally use a distinct schema; classic presets/pages are not converted.
import { realpathSync, statSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {comparisonText} from '../runtime/studio/comparison-text.mjs';
import { imageDimensions } from './media-validation.mjs';

export const DIRECTIONS = Object.freeze(['object-theatre', 'field-notes', 'signal-room']);
export const KINDS = Object.freeze(['hero', 'layers', 'journey', 'evidence', 'comparison', 'dispatch', 'closing']);
const numbered = new Set(['layers', 'journey', 'evidence', 'comparison', 'dispatch']);
const record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
export const isStudio = (d) => record(d) && (Object.hasOwn(d, 'scenes') || Object.hasOwn(d, 'direction'));
const mimes = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
export function studioImage(ref, root) {
  if (typeof ref !== 'string' || !ref.trim() || /^(?:[a-z][a-z\d+.-]*:|\/)/i.test(ref)
    || /[\\\0]/.test(ref) || ref.split('/').some(s => !s || s === '..') || !mimes[path.extname(ref).toLowerCase()])
    throw Error('应为项目内 PNG / JPEG / WebP 相对路径');
  const parent = realpathSync(root), file = realpathSync(path.resolve(parent, ref));
  const rel = path.relative(parent, file);
  if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel) || !statSync(file).isFile())
    throw Error('图片不在工作目录内或不是普通文件');
  const data = readFileSync(file);
  if (!imageDimensions(data)) throw Error('文件不是可识别的 PNG / JPEG / WebP 图片');
  const mime = data[0] === 137 ? 'image/png' : data[0] === 255 ? 'image/jpeg' : 'image/webp';
  if (mime !== mimes[path.extname(ref).toLowerCase()]) throw Error('图片格式与扩展名不符');
  return { mime, data };
}

export function validateStudio(deck, { root = process.cwd() } = {}) {
  const result = [], images = new Map();
  const fail = (location, message) => result.push({ severity: '失败', location, message });
  const warn = (location, message) => result.push({ severity: '警告', location, message });
  const string = (v,p,limit,required=false) => {
    if (v === undefined && !required) return;
    if (typeof v !== 'string' || (required && !v.trim())) { fail(p,'应为' + (required?'非空':'')+'文本'); return; }
    if (limit && [...v].length>limit) warn(p,'共有 '+[...v].length+' 个字符；放映时建议控制在 '+limit+' 以内，或在目标屏幕检查换行');
  };
  if (!record(deck)) { fail('deck','应为对象'); return result; }
  if (!DIRECTIONS.includes(deck.direction)) fail('direction','需先选制作方向：'+DIRECTIONS.join(' / '));
  for (const k of ['pages','component','preset','presets']) if (Object.hasOwn(deck,k)) fail(k,'Studio 与经典页型/预设不能混写');
  string(deck.title,'title',70,true);
  if (!Array.isArray(deck.scenes) || !deck.scenes.length) { fail('scenes','至少要有一个场景'); return result; }
  for (const [i,s] of deck.scenes.entries()) {
    const p='scenes['+i+']';
    if (!record(s)) { fail(p,'场景应为对象'); continue; }
    if (!KINDS.includes(s.kind)) fail(p+'.kind','应为 '+KINDS.join(' / '));
    if (s.motif !== undefined && !['lens','module','folio','record'].includes(s.motif)) fail(p+'.motif','应为 lens / module / folio / record');
    if (s.continuity!==undefined) {
      const port=(c,loc,entry)=>{
        if (!record(c)){fail(loc,'镜头接力应为 {id,label,anchor}');return;}
        if (Object.keys(c).some(k=>!['id','label','anchor',...(entry?['exit']:[])].includes(k))) fail(loc,'存在不支持的镜头字段');
        if (typeof c.id!=='string'|| !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(c.id)) fail(loc+'.id','1–64 位英文字母、数字、下划线或短横线，以字母或数字开头');
        if (typeof c.label!=='string'||!c.label.trim()||[...c.label].length>32||/[\r\n]/.test(c.label)) fail(loc+'.label','请输入 1–32 字的单行主物体名');
        if (!['visual','detail','measure'].includes(c.anchor) || (c.anchor==='measure' && !['dispatch','comparison'].includes(s.kind)))
          fail(loc+'.anchor','选 visual / detail；measure 仅用于 comparison 或 dispatch 的类别计数');
        if(entry && c.exit!==undefined)port(c.exit,loc+'.exit',false);
      };
      port(s.continuity,p+'.continuity',true);
    }
    if (s.kind==='dispatch') {
      if (!Array.isArray(s.bins)||s.bins.length<2||s.bins.length>4||s.bins.some(b=>typeof b!=='string'||!b.trim()||[...b].length>20)||new Set(s.bins.map(b=>typeof b==='string'?b.trim():b)).size!==s.bins.length)
        fail(p+'.bins','需要 2–4 个不同的非空类别名，各 ≤20 字');
    } else if(s.bins!==undefined) fail(p+'.bins','bins 仅用于 dispatch');
    string(s.title,p+'.title',34,true); string(s.kicker,p+'.kicker',36);
    if (s.kind==='comparison') string(s.unit,p+'.unit',10);
    else if (s.unit!==undefined) fail(p+'.unit','单位仅用于 comparison');
    string(s.body,p+'.body',96); string(s.notes,p+'.notes');
    if (s.kind==='evidence' && !s.image) fail(p+'.image','证据页需要原始本地图像，不能用示意图冒充');
    if (s.image!==undefined && !['hero','evidence','closing'].includes(s.kind)) fail(p+'.image','此场景用结构/路径/比较表达内容；整图请用 hero、evidence 或 closing');
    if (s.image!==undefined) {
      if (!images.has(s.image)) {
        try { studioImage(s.image,root); images.set(s.image,''); }
        catch (e) { images.set(s.image, e.code === 'ENOENT' ? '图片不存在：'+s.image : e.message); }
      }
      if (images.get(s.image)) fail(p+'.image',images.get(s.image));
    }
    if(s.dynamic!==undefined){
      if(s.kind!=='comparison'||typeof s.dynamic!=='boolean')fail(p+'.dynamic','只支持 comparison 的布尔值');
      else if(s.dynamic)try{comparisonText(s)}catch(e){fail(p+'.dynamic',e.message)}
    }
    if (!numbered.has(s.kind)) {
      if (s.items!==undefined) fail(p+'.items','该场景仅一拍；不要添加会被忽略的条目');
      continue;
    }
    const minItems=s.kind==='comparison'?2:1;
    if (!Array.isArray(s.items) || s.items.length < minItems || s.items.length > 6) { fail(p+'.items','场景需含 '+minItems+'～6 个条目，每项一个停点'); continue; }
    s.items.forEach((v,j) => {
      const q=p+'.items['+j+']';
      if (!record(v)) { fail(q,'应为条目对象'); return; }
      string(v.label,q+'.label',20,true); string(v.detail,q+'.detail',84);
      if(v.stamp!==undefined && (!['layers','journey'].includes(s.kind)||s.motif!=='record'||typeof v.stamp!=='string'||!v.stamp.trim()||[...v.stamp].length>14||/[\r\n]/.test(v.stamp)))
        fail(q+'.stamp','仅 record 的 layers / journey 可在立体表面印 1–14 字的单行字段');
      if (s.kind==='dispatch' && (!Number.isInteger(v.bin)||v.bin<0||v.bin>=(s.bins?.length||0))) fail(q+'.bin','必须是实际类别的零起始整数索引');
      if (s.kind!=='dispatch' && v.bin!==undefined) fail(q+'.bin','bin 仅用于 dispatch');
      if (v.color!==undefined && (s.kind!=='layers' || typeof v.color!=='string' || !/^#[0-9a-f]{6}$/i.test(v.color)))
        fail(q+'.color','仅 layers 可用语义色；格式为 #RRGGBB');
      if (s.kind==='comparison' && !(Number.isFinite(v.value) && v.value>=0)) fail(q+'.value','必须为非负有限数字（含 0），不接受字符串');
      if (s.kind === 'evidence' || v.focus!==undefined) {
        const f=v.focus;
        if (s.kind!=='evidence') fail(q+'.focus','聚焦框仅限 evidence 场景');
        else if (!Array.isArray(f) || f.length!==4 || !f.every(n=>Number.isFinite(n)&&n>=0&&n<=1)
          || f[2]<=0 || f[3]<=0 || f[0]+f[2]>1+1e-12 || f[1]+f[3]>1+1e-12)
          fail(q+'.focus','需给原图内的 [x,y,w,h] 比例，w/h 非零，右边与下边不越界');
      }
    });
  }
  return result;
}
