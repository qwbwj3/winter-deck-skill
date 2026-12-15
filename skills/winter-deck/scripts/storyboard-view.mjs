import {readFileSync} from 'node:fs';
const part=name=>readFileSync(new URL('../runtime/storyboard/'+name,import.meta.url),'utf8');
import {xml} from './storyboard-art.mjs';
import {padded,marks,kindName} from './storyboard-sheet.mjs';
const json=o=>JSON.stringify(o).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
export function reviewHTML(board){
  const arts=[],byContent=new Map();
  const key=f=>{let i=byContent.get(f.inner);if(i===undefined){i=arts.length;arts.push(f.inner);byContent.set(f.inner,i);}return i;};
  const view={title:board.title,subtitle:board.subtitle,pages:board.pages.map(p=>({id:p.id,num:p.num,title:p.title,short:p.short,point:p.point,art:key(p.frame)})),cuts:board.cuts.map(e=>({
    from:e.a.num,to:e.b.num,name:kindName(e.kind),kind:e.kind,subject:e.subject,note:e.note,parts:[
      {art:key(e.a.exit),caption:'离场 · '+e.a.short,mark:e.origin?marks(e.origin):''},
      ...(e.kind==='cut'?[]:[e.mid?{art:key(e.mid),caption:'中段构想 · 设计帧'}:{art:key(e.a.exit),crop:padded(e.origin),caption:'移交对象 · 源页局部'}]),
      {art:key(e.b.entry),caption:'落点 · '+e.b.short,mark:e.landing?marks(e.landing):''}]})),arts};
  // Templates stay in the Skill. Both text and native art ship inside one
  // offline review document; only the scalable assets shown on screen get
  // a local blob URL.
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';script-src 'unsafe-inline';img-src data: blob:;base-uri 'none';form-action 'none'">
<title>${xml(board.title)} · 分镜校样</title>
<style>${part('review.css')}</style></head><body>
<header>
 <a href="#overview" id="logo" title="回到整稿"><i aria-hidden="true"></i>分镜校样</a>
 <span class="crumb" title="${xml(board.title)}">${xml(board.title)}</span>
 <nav class="tabs" aria-label="审阅视图"><a id="tab-overview" href="#overview">总览</a><a id="tab-page" href="#page-01">逐页</a>${board.cuts.length?'<a id="tab-cut" href="#cut-01">前后怎么接</a>':''}</nav>
</header>
<main>
 <div id="overview"><section class="headinfo${Array.from(board.title).length>30?' large':''}" id="intro">
  <div><h1>${Array.from(board.title).length>30?xml(board.title).replace(/([？！。])(?=\S)/gu,'$1<br>'):xml(board.title)}</h1>${board.subtitle?'<p class="sub">'+xml(board.subtitle)+'</p>':''}</div>
  <div class="count"><b>${board.pages.length}</b> 页${board.cuts.length?'　/　<b>'+board.cuts.length+'</b> 次换页':''}</div>
 </section>
 <section class="overview" id="sheets" aria-label="选择要看的画面"></section></div>
 <section id="detail" hidden></section>
</main>
<footer id="foot"><span>静态分镜 · 点画面查看大图和前后页</span><span>WINTER DECK</span></footer>
<dialog id="zoom" aria-labelledby="zoomtitle">
 <div class="zd"><strong id="zoomtitle"></strong><button id="close" type="button">关闭</button></div>
 <div id="mat" tabindex="0"><img alt="" draggable="false"></div>
 <nav class="zd" aria-label="大图操作"><button id="zl" type="button">← 上一张</button><button id="zm" type="button">放大细看</button><span id="za"></span><button id="zr" type="button">下一张 →</button></nav>
</dialog>
<script id="storyboard-data" type="application/json">${json(view)}</script><script>${part('review.js')}</script></body></html>`;
}
