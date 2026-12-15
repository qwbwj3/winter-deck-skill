#!/usr/bin/env node
// 用实际内容出样章；浏览器启动、GPU 检查、退出清理由 snap 统一负责。
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, realpathSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HERE = path.dirname(fileURLToPath(import.meta.url));
// These five use measured 3D geometry. SVG boards run inside the same
// player, but should not pose as the three-dimensional half of a comparison.
const THREE = new Set(['compare-bars', 'funnel', 'trend', 'share', 'kpi']);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function selectPages(deck, specified) {
  const pages = deck.pages || [deck];
  let indices;
  if (specified) indices = specified.split(',').map(n => Number(n) - 1);
  else {
    const text = pages.findIndex(p => !(p.component === 'media' && p.mode === 'cover') && !THREE.has(p.component));
    const second = pages.findIndex((p,i) => i!==text && !(p.component === 'media' && p.mode==='cover'));
    const three = pages.findIndex(p => THREE.has(p.component));
    indices = [text, three<0?second:three].filter(i => i >= 0);
    if (!indices.length) indices = [0];
  }
  if (!indices.length || indices.length > 2 || new Set(indices).size !== indices.length || indices.some(i => !Number.isInteger(i) || i < 0 || i >= pages.length)) throw new Error('--pages 需为 1～2 个不重复的有效页码（从 1 开始）');
  return indices;
}
// 在构建副本里压缩截图接口为每页最后一步，不改源码、不推算各组件的步数。
export function sampleHook(count) {
  return `<script>addEventListener('load',()=>{const d=window.__deck;if(!d)return;const total=d.steps,go=d.go.bind(d);const ends=[];for(let i=0;i<total;i++){go(i);const m=document.querySelector('.pgno').textContent.match(/(\\d+)\\s*\\//);if(m)ends[Number(m[1])-1]=i;}if(ends.length!==${count + 1})throw Error('样章页码映射失败');window.__deck={steps:${count},intro:()=>d.intro(),settle:s=>d.settle(s),go:i=>go(ends[i+1])};});</script>`;
}
export function collage(cards) {
 const caption=c=>c.familyName+' · '+(c.scheme==='dark'?'深色':'浅色');
 return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>样章 · 同题比较</title>
<style>
 *{box-sizing:border-box;margin:0}body{background:#eeeae3;color:#24241f;font:16px/1.5 "PingFang SC","Microsoft YaHei",sans-serif}
 main{max-width:1920px;margin:auto;padding:18px 22px 14px}
 h1{font-size:24px;letter-spacing:-.03em;line-height:1.3}
 .title{display:flex;gap:12px;align-items:center;justify-content:space-between;margin-bottom:13px;flex-wrap:wrap}
 .hint{font-size:15px;color:#514f45}#pick{font-weight:750}
 .shelf{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px 20px}
 article{min-width:0;border-top:1px solid #978e7d;padding:0 0 6px;position:relative}
 header{display:flex;justify-content:space-between;align-items:center;padding:8px 0;gap:8px}
 header b{font-size:19px;font-weight:740}
 button{font:inherit;color:inherit;background:none;border:0;padding:6px 11px;cursor:pointer}
 button.use{border:1px solid #908878;border-radius:3px;font-size:14px;line-height:1.2}
 button.use[aria-pressed=true]{background:#264e41;color:white;border-color:#264e41}
 button:focus-visible{outline:3px solid #e06f24;outline-offset:3px}
 .picture{padding:0;width:100%;display:block;position:relative;color:white}
 .picture+.picture{margin-top:6px}
 .picture:after{content:'放大 ↗';display:block;position:absolute;top:6px;right:6px;background:#141817df;padding:5px 10px;opacity:0;transition:opacity .14s}
 .picture:hover:after,.picture:focus-visible:after{opacity:1}
 img{display:block;aspect-ratio:16/9;object-fit:contain;width:100%;background:#101419}
 dialog{position:fixed;background:#151812;color:white;border:0;padding:14px;width:min(96vw,158vh);max-width:none;margin:auto;max-height:98dvh}
 dialog::backdrop{background:#070807dc}
 dialog img{max-height:calc(94vh - 102px)}
 dialog nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:9px;padding-top:10px}
 dialog button{border:1px solid #fff6;border-radius:3px}
 #mention{margin-right:auto;font-size:17px}
 @media(max-width:1100px){.shelf{grid-template-columns:repeat(2,minmax(0,1fr))}}
 @media(max-width:600px){main{padding:14px}.shelf{grid-template-columns:minmax(0,1fr)}.title{gap:5px}dialog{width:100vw;padding:8px}#mention{width:100%}.hint{font-size:14px}}
 @media(prefers-reduced-motion:reduce){*{transition:none!important}}
</style></head><body><main>
<div class="title"><h1>同一份内容，先看版式</h1><span class="hint" id="pick" aria-live="polite">点图放大，对照同一页。选定后记下样式名。</span></div>
<div class="shelf">${cards.map((c,k)=>`<article data-preset="${esc(c.id)}"><header><b>${esc(caption(c))}</b><button class="use" aria-pressed="false">选这版</button></header>${c.images.map((img,i)=>`<button class="picture" data-page="${i}" aria-label="放大${esc(caption(c))}，第 ${i+1} 张"><img alt="${esc(caption(c))} · 样张 ${i+1}" src="data:image/png;base64,${esc(img)}"></button>`).join('')}</article>`).join('')}</div>
<dialog aria-label="放大比较"><img alt="当前放大样章"><nav><strong id="mention"></strong><button id="prev">← 上一版</button><button id="next">下一版 →</button><button id="select">选这版</button><button id="done">关闭</button></nav></dialog>
<!-- Retain the legacy screenshot API; the examples above are actual bitmap captures. -->
<canvas width="1" height="1" style="position:absolute;left:0;top:0;opacity:0;pointer-events:none"></canvas>
</main><script>
const cards=[...document.querySelectorAll('article')],dialog=document.querySelector('dialog'),by=id=>document.getElementById(id);
let index=0,page=0;
function choose(k){
 cards.forEach((c,i)=>{const b=c.querySelector('.use');b.setAttribute('aria-pressed',String(i===k));b.textContent=i===k?'已选':'选这版'});
 const text=cards[k].querySelector('b').textContent+'  /  '+cards[k].dataset.preset;
 by('pick').textContent='已选：'+text+'。此选择只在当前样章里标记。';
 if(dialog.open)dialog.close();
}
function update(delta=0){
 index=(index+delta+cards.length)%cards.length;
 const card=cards[index],img=card.querySelectorAll('img')[page];
 dialog.querySelector('img').src=img.src;dialog.querySelector('img').alt=img.alt;
 by('mention').textContent=card.querySelector('b').textContent+' · 样张 '+(page+1);
}
cards.forEach((card,i)=>{
 card.querySelector('.use').onclick=()=>choose(i);
 card.querySelectorAll('.picture').forEach(button=>button.onclick=()=>{index=i;page=Number(button.dataset.page);update();dialog.showModal()})
});
by('done').onclick=()=>dialog.close();by('prev').onclick=()=>update(-1);by('next').onclick=()=>update(1);by('select').onclick=()=>choose(index);
dialog.onkeydown=event=>{if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();update(event.key==='ArrowLeft'?-1:1)}};
document.querySelector('canvas').getContext('webgl2');window.__dbg={go(){},advance(){},intro(){}};
</script></body></html>`;
}

function run(script, args) {
  execFileSync(process.execPath, [script, ...args], { cwd: process.cwd(), stdio: 'inherit', env: { ...process.env, SNAP_WINDOW: '0' } });
}
export function main(args) {
  if (args.includes('--help')) { console.log('用法：node <SKILL>/scripts/style-sample.mjs <deck.json> [--pages 2,3] [--out 目录] [--prepare | --assemble]\n默认选首张非封面图文页和首张带读数的三维页，生成八预设 4×2 样章对照图；需要本机 Chrome/Edge。'); return; }
  if (args.includes('--self-test')) {
    assert.deepEqual(selectPages({pages:[{component:'media',mode:'cover'},{component:'points'},{component:'compare-bars'}]}), [1,2]);
    assert.throws(() => selectPages({pages:[{}]}, '0'));
    assert.throws(() => selectPages({pages:[{}]}, '1,1'));
    assert(collage([{familyName:'测试<',scheme:'light',id:'x',images:[]}]).includes('测试&lt;'));
    console.log('样章离线自测通过（选页、非法参数、标签转义；未启动浏览器）'); return;
  }
  let stageOnly=false,finishOnly=false;let input, specified, out = path.resolve('.tmp/style-sample');
  for(let i=0;i<args.length;i++) {
    if(args[i]==='--prepare')stageOnly=true;else if(args[i]==='--assemble')finishOnly=true;else if (['--pages','--out'].includes(args[i])) { const k=args[i]; const v=args[++i]; if(!v || v.startsWith('--'))throw Error(k+' 缺少值'); if(k==='--pages')specified=v;else out=path.resolve(v); }
    else if (!input && !args[i].startsWith('-')) input=args[i];else throw Error('参数无效：'+args[i]);
  }
  if(stageOnly&&finishOnly)throw Error('分步制作时请先 --prepare，截图完成后再 --assemble。');if(!input)throw Error('请指定 deck JSON');
  const deck=JSON.parse(readFileSync(input,'utf8')), indices=selectPages(deck,specified), pages=deck.pages||[deck];
  // 分发包读取 manifest；源码读取显式分发名单。
  const packaged=existsSync(path.join(ROOT,'runtime/manifest.json'));
  const manifest=packaged?JSON.parse(readFileSync(path.join(ROOT,'runtime/manifest.json'),'utf8')):null;
  const ids=packaged?manifest.presetMetadata.map(p=>p.id):JSON.parse(readFileSync(path.join(ROOT,'tools/release-presets.json'),'utf8'));
  assert.equal(ids.length,8,'必须有八个分发预设');
  mkdirSync(out,{recursive:true});
  const cards=[];
  const cover=pages.find(p=>p.component==='media'&&p.mode==='cover')||{component:'media',mode:'cover',title:'风格样章'};
  for(const id of ids) {
    const preset=JSON.parse(readFileSync(path.join(ROOT,packaged?'runtime/presets':'presets',id+'.json'),'utf8'));
    const source=path.join(out,id+'.json');
    if(finishOnly){
      const plan=JSON.parse(readFileSync(source,'utf8'));
      if(JSON.stringify(plan.pages)!==JSON.stringify([cover,...indices.map(i=>pages[i])])||plan.preset!==id)throw Error('底稿变过，请重新做样章：'+id);
      const images=indices.map((_,i)=>readFileSync(path.join(out,id,'step-'+(i+1)+'.png')));
      for(const img of images)if(img.length<24||img.toString('ascii',1,4)!=='PNG')throw Error('需要实际 PNG 样张：'+id);
      cards.push({...preset,images:images.map(img=>img.toString('base64'))});continue
    }
    writeFileSync(source,JSON.stringify({...deck,preset:id,presets:ids,pages:[cover,...indices.map(i=>pages[i])]},null,2));
    run(packaged?path.join(HERE,'build.mjs'):path.join(ROOT,'build.mjs'),[source]);
    const built=path.resolve('out',id+'.html');
    const html=path.join(out,id+'.html');
    const content=readFileSync(built,'utf8'), end=content.lastIndexOf('</body>');
    if(end<0)throw Error('构建产物缺少 body 结束标签');
    writeFileSync(html,content.slice(0,end)+sampleHook(indices.length)+content.slice(end));
    if(stageOnly)continue;
    const shots=path.join(out,id);
    run(path.join(HERE,'snap.mjs'),[html,'--out',shots,'--w','1600','--h','900']);
    const report=JSON.parse(readFileSync(path.join(shots,'report.json'),'utf8'));
    if(!report.cleanup?.processTreeExited || !report.cleanup?.profileRemoved)throw Error(id+' 浏览器退出清理未确认');
    cards.push({...preset,images:indices.map((_,i)=>readFileSync(path.join(shots,`step-${i+1}.png`)).toString('base64'))});
  }
  if(stageOnly){console.log('已备好八份 HTML。用获准的浏览器逐一截图，再用 --assemble 拼版。');return}
  // 4 列、深浅各一行。每格同时展示所选 1～2 页。
  cards.sort((a,b)=>(a.scheme==='dark'?0:1)-(b.scheme==='dark'?0:1)||ids.indexOf(a.id)-ids.indexOf(b.id));
  const html=path.join(out,'style-sample.html');writeFileSync(html,collage(cards));
  const height=100+2*(66+indices.length*240)+16;
  if(!finishOnly)run(path.join(HERE,'snap.mjs'),[html,'--out',path.join(out,'collage'),'--w','1760','--h',String(height),'--steps','1']);
  if(!finishOnly)copyFileSync(path.join(out,'collage/step-1.png'),path.join(out,'style-sample.png'));
  writeFileSync(path.join(out,'sample.json'),JSON.stringify({input:path.resolve(input),pages:indices.map(i=>i+1),presets:ids},null,2));
  console.log(finishOnly?'可选样章：'+html:'样章对照图：'+path.join(out,'style-sample.png'));
}
if(process.argv[1] && realpathSync(process.argv[1])===fileURLToPath(import.meta.url))try{main(process.argv.slice(2));}catch(e){console.error('样章生成失败：'+e.message);process.exitCode=1;}
