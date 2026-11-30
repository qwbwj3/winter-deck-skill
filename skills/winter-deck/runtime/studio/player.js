// Studio has one authoritative scene/beat cursor. No timers or queued navigation.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const template = byId('studio-ui');
  document.body.insertBefore(template.content.cloneNode(true),template);
  const source = byId('slide-data'), srcAssets = byId('deck-assets');
  const deck = JSON.parse(source.textContent), assets = JSON.parse(srcAssets.textContent);
  const host = byId('stage'), form = byId('edit-form');
  const note = byId('notes-dialog'), editor = byId('edit-dialog');
  const act = name => document.querySelector('[data-action="'+name+'"]');
  const counts = deck.scenes.map(s => s.items?.length || 1);
  const beats = counts.flatMap((n,i) => Array.from({length:n}, (_,j) => [i,j]));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  let at = -1, index = -1, step = -1, noticeTimer, busy = false, dirty = false;
  document.title = deck.title;
  byId('deck-name').textContent = deck.title;
  const safeJson = v => JSON.stringify(v).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
  const cap = (n,max) => Math.max(0,Math.min(max - 1,n));
  const startOf = i => counts.slice(0,i).reduce((a,b) => a+b,0);
  function notice(message) {
    byId('wd-notice').textContent = message;
    clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { byId('wd-notice').textContent=''; },3200);
  }
  function hashBeat() {
    const m = /^#(\d+)(?:\.(\d+))?$/.exec(location.hash);
    if (!m) return 0;
    const i=cap(+m[1]-1,counts.length);
    return startOf(i)+cap(+(m[2]||1)-1,counts[i]);
  }
  function go(n, reset = false, syncHash = true) {
    if (!Number.isFinite(n)) return;
    const target=cap(Math.trunc(n),beats.length), old=at, oldIndex=index, oldStep=step;
    if (target===at && !reset) return;
    at=target; [index,step]=beats[at];
    const scene=deck.scenes[index];
    const boundary=(index===oldIndex+1 && oldStep===counts[oldIndex]-1 && step===0) ||
      (index===oldIndex-1 && oldStep===0 && step===counts[index]-1);
    const reason=old<0?'initial':reduced.matches?'reduced':reset?'refresh':!syncHash?'seek':oldIndex===index?'inside':
      Math.abs(oldIndex-index)!==1?'non-adjacent':!boundary?'skipped-stop':'';
    const transfer=WinterCamera.take(host,oldIndex,index,deck.scenes[oldIndex],scene,reason,oldStep,step);
    const ctx={direction:deck.direction,index,total:counts.length,step,stepCount:counts[index], nextScene:deck.scenes[index+1],
      asset:ref => Object.hasOwn(assets,ref) ? assets[ref] : '', backward:at<old,reduced:reduced.matches,seek:!syncHash};
    host.dataset.scene=String(index+1); host.dataset.step=String(step+1);
    const art=scene.kind==='dispatch'?window.WinterDispatch:scene.kind==='comparison'?window.WinterComparison:window.WinterArt;
    if (reset || oldIndex!==index) {
      if (scene.kind==='comparison'||scene.kind==='dispatch') window.WinterArt.release(host);
      art.mount(host,scene,ctx);
    }
    else art.update(host,scene,ctx);
    WinterCamera.run(host,transfer);
    byId('cursor').textContent = (index+1)+' / '+counts.length + (counts[index]>1 ? ' · '+(step+1)+'/'+counts[index] : '');
    byId('slide-status').textContent='第 '+(index+1)+' 页，'+scene.title+'，第 '+(step+1)+' 步';
    byId('note-location').textContent=scene.title;
    byId('note-content').textContent=scene.notes || '这一页没有讲者备注。';
    act('prev').disabled=at===0; act('next').disabled=at===beats.length-1;
    const hash='#'+(index+1)+'.'+(step+1);
    if (syncHash && location.hash!==hash) {
      try { history.replaceState(null,'',hash); } catch { location.hash=hash; }
    }
  }
  const goPage = offset => go(startOf(cap(index+offset,counts.length)));
  const onHash = () => go(hashBeat(),false,false);
  window.addEventListener('hashchange',onHash);
  // A page is editable without making rendered art contenteditable or losing labels to innerHTML.
  function field(parent,key,labelText,value,multiline=false) {
    const label=document.createElement('label'), input=document.createElement(multiline?'textarea':'input');
    label.textContent=labelText; input.name=key; input.value=value??'';
    if (multiline) input.rows=2;
    if (/^label-|^focus-/.test(key)) input.required=true;
    label.append(input); parent.append(label);
  }
  function openEditor() {
    const scene=deck.scenes[index];
    for (const k of ['title','kicker','body','notes']) form.elements.namedItem(k).value=scene[k] || '';
    const box=byId('item-editor'); box.replaceChildren(); form.elements.namedItem('image').value='';
    byId('image-editor').hidden=!scene.image && scene.kind!=='evidence' && scene.kind!=='hero' && scene.kind!=='closing';
    byId('editor-status').textContent='应用只更改本次放映。要保留修改，请保存 HTML 副本。';
    if (scene.kind==='dispatch')scene.bins.forEach((b,j)=>{field(box,'bin-name-'+j,'类别 '+(j+1),b);form.elements.namedItem('bin-name-'+j).required=true;});
    if (scene.kind==='comparison') field(box,'unit','数值单位',scene.unit);
    (scene.items||[]).forEach((item,i)=>{
      const group=document.createElement('fieldset'),legend=document.createElement('legend');
      legend.textContent='停点 '+(i+1); group.append(legend); box.append(group);
      field(group,'label-'+i,'名称',item.label); field(group,'detail-'+i,'说明',item.detail,true);
      if(scene.kind==='dispatch'){
        const label=document.createElement('label'),select=document.createElement('select');
        label.textContent='送往类别';select.name='bin-'+i;scene.bins.forEach((b,j)=>select.add(new Option(b,j,false,j===item.bin)));
        label.append(select);group.append(label);
      }
      if(scene.motif==='record'&&['layers','journey'].includes(scene.kind))field(group,'stamp-'+i,'印在记录表面的字段（选填，最多 14 字）',item.stamp);
      if (scene.kind==='layers') field(group,'color-'+i,'图层语义色（留空沿用方向色，或 #RRGGBB）',item.color);
      if (scene.kind==='comparison') {
        field(group,'value-'+i,'数值',item.value);
        const n=form.elements.namedItem('value-'+i); n.type='number';n.min=0;n.step='any';n.required=true;
      }
      if (scene.kind==='evidence') field(group,'focus-'+i,'原图聚焦区域 x, y, w, h（0–1）',item.focus.join(', '));
    });
    editor.showModal(); form.elements.namedItem('title').focus();
  }
  async function imageData(file) {
    if (!/\.(?:png|jpe?g|webp)$/i.test(file.name)) throw Error('请选择 PNG、JPEG 或 WebP');
    const data=await file.arrayBuffer(), b=new Uint8Array(data);
    const mime=b[0]===137 && b[1]===80 && b[2]===78 && b[3]===71 ? 'image/png' :
      b[0]===255 && b[1]===216 && b[2]===255 ? 'image/jpeg' :
      b[0]===82 && b[1]===73 && b[2]===70 && b[3]===70 && b[8]===87 && b[9]===69 && b[10]===66 && b[11]===80 ? 'image/webp':'';
    if (!mime) throw Error('图片内容不是支持的格式');
    const uri=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(Error('无法读取图片'));r.readAsDataURL(new Blob([data],{type:mime}));});
    const img=new Image(); img.src=uri; try { await img.decode(); } catch { throw Error('无法解码图片'); }
    const stem=file.name.replace(/\.[^.]+$/,'').replace(/[^\p{L}\p{N}._-]+/gu,'-').slice(0,80)||'image';
    const ext=mime.split('/')[1].replace('jpeg','jpg');
    let serial=Date.now(), ref;
    do { ref='edited/'+(serial++)+'-'+stem+'.'+ext; } while (Object.hasOwn(assets,ref));
    return {ref,uri};
  }
  function value(k) { return form.elements.namedItem(k).value.trim(); }
  function optional(obj,key,v) { if (v) obj[key]=v; else delete obj[key]; }
  async function applyEditor() {
    const original=deck.scenes[index], updated=JSON.parse(JSON.stringify(original));
    updated.title=value('title');
    if (!updated.title) throw Error('标题不能为空');
    for (const k of ['kicker','body','notes']) optional(updated,k,value(k));
    if(updated.kind==='dispatch'){
      updated.bins=updated.bins.map((_,j)=>value('bin-name-'+j));
      if(updated.bins.some(b=>!b||[...b].length>20)||new Set(updated.bins).size!==updated.bins.length)throw Error('类别名应各不相同，且为 1–20 字');
    }
    if (updated.kind==='comparison') optional(updated,'unit',value('unit'));
    for (const [i,item] of (updated.items||[]).entries()) {
      item.label=value('label-'+i); if (!item.label) throw Error('停点名称不能为空');
      optional(item,'detail',value('detail-'+i));
      if(updated.motif==='record'&&['layers','journey'].includes(updated.kind)){
        const stamp=value('stamp-'+i);if([...stamp].length>14||/[\r\n]/.test(stamp))throw Error('记录表面字段应不超过14字且为单行');
        optional(item,'stamp',stamp);
      }
      if(updated.kind==='dispatch'){
        const slot=Number(value('bin-'+i));if(!Number.isInteger(slot)||slot<0||slot>=updated.bins.length)throw Error('请指定有效收件位');item.bin=slot;
      }
      if (updated.kind==='layers') {
        const color=value('color-'+i);
        if (color && !/^#[0-9a-f]{6}$/i.test(color)) throw Error('停点 '+(i+1)+' 的语义色应为 #RRGGBB');
        optional(item,'color',color);
      }
      if (updated.kind==='comparison') {
        const n=form.elements.namedItem('value-'+i).valueAsNumber;
        if (!Number.isFinite(n) || n<0) throw Error('数值必须为非负有限数字');
        item.value=n;
      }
      if (updated.kind==='evidence') {
        const parts=value('focus-'+i).split(/[,，\s]+/),f=parts.map(Number);
        if (parts.some(p=>!p) || f.length!==4 || !f.every(n=>Number.isFinite(n)&&n>=0&&n<=1) ||
            f[2]<=0 || f[3]<=0 || f[0]+f[2]>1+1e-12 || f[1]+f[3]>1+1e-12) throw Error('停点 '+(i+1)+' 的焦点必须是原图内的四个比例');
        item.focus=f;
      }
    }
    const file=form.elements.namedItem('image').files[0];
    if (file) { const {ref,uri}=await imageData(file); assets[ref]=uri;updated.image=ref; }
    const changed=JSON.stringify(original)!==JSON.stringify(updated);
    if (changed) {
      deck.scenes[index]=updated; dirty=true;
      const references=new Set(deck.scenes.map(s=>s.image).filter(Boolean));
      for (const key of Object.keys(assets)) if (!references.has(key)) delete assets[key];
      source.textContent=safeJson(deck); srcAssets.textContent=safeJson(assets); go(at,true);
    }
    return changed;
  }
  function serialize() {
    // Serialize only authored template/style/script elements, not browser extension DOM or live art.
    const out=document.implementation.createHTMLDocument(deck.title);
    out.documentElement.lang='zh-CN'; out.documentElement.dataset.direction=deck.direction;
    out.body.dataset.direction=deck.direction;
    const m=out.createElement('meta'); m.name='viewport'; m.content='width=device-width, initial-scale=1, viewport-fit=cover';out.head.append(m);
    const utf=out.createElement('meta'); utf.setAttribute('charset','utf-8'); out.head.prepend(utf);
    const scheme=out.createElement('meta');scheme.name='color-scheme';scheme.content='dark light';out.head.append(scheme);
    const copy=(parent,node)=>parent.append(out.importNode(node,true));
    for (const id of ['deck-fonts','studio-css']) copy(out.head,byId(id));
    for (const id of ['studio-ui','slide-data','deck-assets','studio-runtime']) copy(out.body,byId(id));
    return '<!DOCTYPE html>\n'+out.documentElement.outerHTML;
  }
  function saveCopy() {
    const a=document.createElement('a'),blob=new Blob([serialize()],{type:'text/html;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    a.href=url; a.download=(deck.title.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_').slice(0,100)||'winter-deck')+'.html';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    dirty=false;notice('已请求下载 HTML 副本');
  }
  async function complete(save) {
    if (busy || !form.reportValidity()) return; busy=true;
    for (const b of form.querySelectorAll('button')) b.disabled=true;
    try {
      const changed=await applyEditor();
      if (save) saveCopy();
      else if (changed) notice('已应用；要保留请保存 HTML 副本');
      editor.close();
    } catch(e) { byId('editor-status').textContent=e.message; }
    finally { busy=false; for (const b of form.querySelectorAll('button')) b.disabled=false; }
  }
  form.addEventListener('submit',e=>{e.preventDefault();void complete(false);});
  act('save').addEventListener('click',()=>{void complete(true);});
  act('cancel').addEventListener('click',()=>editor.close());
  editor.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  act('edit').addEventListener('click',openEditor);
  act('prev').addEventListener('click',()=>go(at-1)); act('next').addEventListener('click',()=>go(at+1));
  act('notes').addEventListener('click',()=>note.showModal()); act('close-notes').addEventListener('click',()=>note.close());
  async function full() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
      else notice('此浏览器不提供网页全屏，请使用系统放映模式。');
    } catch { notice('浏览器未允许全屏，仍可在当前窗口放映。'); }
  }
  act('full').addEventListener('click',full);
  window.addEventListener('keydown',e=>{
    if (e.defaultPrevented || e.altKey || e.isComposing) return;
    const key=e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key==='s') { e.preventDefault();if(editor.open)void complete(true);else saveCopy();return; }
    if (e.ctrlKey || e.metaKey || editor.open) return;
    if (note.open) { if(key==='n'){e.preventDefault();note.close();} return; }
    if (e.target.closest?.('input,textarea,select,[contenteditable=true]')) return;
    if (key===' ' && e.target.closest?.('button')) return;
    switch(key){
      case 'arrowright': case 'arrowdown': case ' ': e.preventDefault();go(at+(e.shiftKey?-1:1));break;
      case 'arrowleft': case 'arrowup': e.preventDefault();go(at-1);break;
      case 'pageup':e.preventDefault();goPage(-1);break;
      case 'pagedown':e.preventDefault();goPage(1);break;
      case 'home':e.preventDefault();go(0);break;
      case 'end':e.preventDefault();go(beats.length-1);break;
      case 'n':e.preventDefault();if(!e.repeat)note.showModal();break;
      case 'e':e.preventDefault();if(!e.repeat)openEditor();break;
      case 'f':e.preventDefault();if(!e.repeat)void full();break;
    }
  });
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
  function state(){return {direction:deck.direction,index,step,stepCount:counts[index],total:counts.length,at,steps:beats.length};}
  function settle(){
    // Commit target styles first, then finish finite CSS/Web Animations for deterministic checks.
    WinterCamera.cancel();host.getBoundingClientRect();
    for(const a of host.getAnimations({subtree:true})) {if(Number.isFinite(a.effect?.getComputedTiming().endTime))try{a.finish();}catch{}}
    return Promise.all([...host.querySelectorAll('img')].map(i=>i.decode?.().catch(()=>{})));
  }
  go(hashBeat(),true);
  window.__deck=Object.freeze({steps:beats.length,go,settle});
  window.WinterStudio=Object.freeze({state,serialize});
})();
