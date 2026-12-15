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
  // One transaction can update a linked count page. Revert the whole transaction,
  // including replaced image bytes; serialized files contain current assets only.
  const done=[],again=[];
  let savedText=source.textContent,editingAt=-1;
  const checkpoint=()=>({at,scenes:deck.scenes.slice(),assets:{...assets}});
  function track(){
    source.textContent=safeJson(deck);srcAssets.textContent=safeJson(assets);
    dirty=source.textContent!==savedText;
    act('undo').disabled=!done.length;act('redo').disabled=!again.length;
    byId('desk').dataset.modified=dirty?'yes':'no';
  }
  function restore(other,reverse){
    if(!other.length||busy||editor.open||note.open)return;
    reverse.push(checkpoint());const prev=other.pop();
    deck.scenes=prev.scenes;Object.keys(assets).forEach(k=>delete assets[k]);Object.assign(assets,prev.assets);
    track();go(prev.at,true);notice(reverse===again?'已撤回本次修改':'已重做本次修改');
  }
  function commitScene(updated,image=null,adjacent=null){
    done.push(checkpoint());if(done.length>40)done.shift();again.length=0;
    if(image)assets[image.ref]=image.uri;
    deck.scenes[index]=updated;
    if(adjacent)deck.scenes[index+1]=adjacent;
    const refs=new Set(deck.scenes.map(s=>s.image).filter(Boolean));
    for (const key of Object.keys(assets))if(!refs.has(key))delete assets[key];
    track();go(at,true);
  }
  // Only a previously exact, explicitly connected dispatch → comparison pair
  // can be synchronized. A coincidentally matching label is never a join key.
  function updateCounts(original,updated){
    const to=deck.scenes[index+1],out=original.continuity?.exit||original.continuity;
    if(to?.kind!=='comparison'||out?.anchor!=='measure'||to.continuity?.id!==out.id||to.continuity?.anchor!=='measure')return null;
    const old=original.bins.map((_,i)=>original.items.filter(it=>it.bin===i).length);
    const totals=updated.bins.map((_,i)=>updated.items.filter(it=>it.bin===i).length);
    if(totals.every((n,i)=>old[i]===n&&original.bins[i]===updated.bins[i]))return null;
    const exact=to.items.length===old.length&&new Set(to.items.map(it=>it.label)).size===old.length&&to.items.every(it=>it.value===old[original.bins.indexOf(it.label)]);
    const clone=exact?{...to,items:to.items.map(it=>{
      const j=original.bins.indexOf(it.label);
      return {...it,label:updated.bins[j],value:totals[j]};
    })}:null;
    const result=clone&&comparisonText(clone),key=JSON.stringify(updated);
    if(reviewed!==key||!byId('review-check').checked){
      reviewed=key;byId('review-check').checked=false;byId('sync-counts').checked=false;
      byId('sync-box').hidden=!clone;
      byId('review-result').textContent='本页分拣结果\n'+updated.bins.map((b,i)=>b+'：'+totals[i]+' 条').join('\n')+
        (result?'\n\n如同步下一页，结果是：\n'+[result.title,result.body,...result.items.map(it=>it.label+' '+it.value+(result.unit||'')+'　'+(it.detail||'')),result.notes].filter(Boolean).join('\n'):'\n\n下页并非一一对应的旧合计，请另行核对。');
      byId('comparison-review').hidden=false;byId('comparison-review').scrollIntoView({block:'center'});
      throw Error('分类或小计变了。先核对文字与数字，再勾选确认。');
    }
    return clone&&byId('sync-counts').checked?clone:null;
  }
  let previewSeq=0,verifyFocus=null;
  const pictureCache=new WeakMap();
  function imageData(file){
    if(!pictureCache.has(file))pictureCache.set(file,readLocalPicture(file,assets));
    return pictureCache.get(file)
  }
  function focusEditor(scene,idx){
    const ui=byId('proof-tools'),src=form.elements.namedItem('image'),proof=scene.kind==='evidence';
    ui.hidden=byId('image-editor').hidden;ui.replaceChildren();src.onchange=null;verifyFocus=null;
    const token=++previewSeq;if(ui.hidden)return;
    const append=(tag,box=ui,words='')=>{const n=document.createElement(tag);if(words)n.textContent=words;box.append(n);return n};
    const old=assets[scene.image],filename=s=>(s||'').split('/').at(-1).replace(/^\d{10,}-/,'');
    const field=n=>form.elements.namedItem('focus-'+n);
    const title=n=>form.elements.namedItem('label-'+n).value;
    const caption=append('p');caption.className='wd-source';
    const prompt=append('p'),choose=append('select');
    choose.setAttribute('aria-label','在原图上定位哪一处');choose.hidden=!proof;
    const sheet=append('div');sheet.className='wd-proof-board';sheet.dataset.proof=String(proof);
    const photo=append('img',sheet);photo.alt='本页原图';photo.draggable=false;
    const mark=append('i',sheet);mark.hidden=true;
    const status=append('p');status.setAttribute('role','status');
    const keep=append('button');keep.type='button';keep.hidden=true;keep.className='wd-reuse';
    const clear=append('button',ui,'取消换图，恢复原图与原选框');clear.type='button';clear.hidden=true;clear.className='wd-revert';
    let srcFile=null,working=false,invalid=false,base=[],before=null,checked=new Set();
    const coords=i=>field(i).value.trim().split(/[,，\s]+/).map(Number);
    const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
    const needs=i=>srcFile&&proof&&!checked.has(i)&&same(coords(i),base[i]);
    const update=()=>{
      if(!proof)return;
      const rows=scene.items.map((_,i)=>i);
      for(const i of rows){
        const text=(i+1)+'　'+title(i)+(srcFile?(needs(i)?' · 待定位':' · 已核对'):'');
        if(choose.options[i].text!==text)choose.options[i].text=text
      }
      const next=rows.find(i=>needs(i));
      if(srcFile&&!working&&!invalid)byId('editor-status').textContent=next===undefined?'已逐处定位，请核对原话和讲稿。':'新图还没有应用，第 '+(next+1)+' 处待核对。';
      prompt.textContent=srcFile?(next===undefined?'各处都已定位。应用前再看一遍标题、说明与讲稿。':'新图还要核对 '+rows.filter(needs).length+' 处。虚线是旧位置，请在图上拖框或确认沿用。'):'选一处，在原图上拖框。每个选框对应上面一项说明。'
    };
    const render=()=>{
      if(working||invalid||!photo.getAttribute('src'))return;
      update();
      const dimensions=photo.naturalWidth?'原图 '+photo.naturalWidth+' × '+photo.naturalHeight:'';
      if(!proof){status.textContent=dimensions;return}
      const i=+choose.value,f=coords(i);
      const valid=f.length===4&&f.every(Number.isFinite)&&f[0]>=0&&f[1]>=0&&f[2]>0&&f[3]>0&&f[0]+f[2]<=1+1e-12&&f[1]+f[3]<=1+1e-12;
      mark.hidden=!valid;keep.hidden=!valid||!needs(i);
      if(!valid){status.textContent='选框超出原图或没有面积。请重新拖框。';return}
      mark.dataset.review=String(!!needs(i));keep.textContent='第 '+(i+1)+' 处仍在这里，沿用这个范围';
      Object.assign(mark.style,{left:f[0]*100+'%',top:f[1]*100+'%',width:f[2]*100+'%',height:f[3]*100+'%'});
      if(dimensions)status.textContent=dimensions+'　/　'+(needs(i)?'旧位置':'选框')+' '+Math.round(photo.naturalWidth*f[2])+' × '+Math.round(photo.naturalHeight*f[3])+' 像素';
    };
    if(proof)scene.items.forEach((it,n)=>{
      choose.add(new Option((n+1)+'　'+it.label,n,n===idx,n===idx));
      field(n).oninput=()=>{choose.value=String(n);checked.delete(n);render()};
      form.elements.namedItem('label-'+n).oninput=update
    });
    choose.onchange=render;photo.onload=()=>{mountPaper(photo);render()};
    keep.onclick=()=>{
      checked.add(+choose.value);const next=scene.items.findIndex((_,i)=>needs(i));if(next!==-1)choose.value=String(next);
      render();clearReview()
    };
    const unchanged=()=>{
      srcFile=null;working=invalid=false;checked.clear();clear.hidden=true;sheet.hidden=!old;
      if(old){caption.textContent='当前图片 · '+filename(scene.image);photo.src=old}
      else{caption.textContent='当前未配图';photo.removeAttribute('src')}
      status.textContent='';render()
    };
    const reset=()=>{
      src.value='';
      if(proof&&before)before.forEach((f,i)=>{field(i).value=f});
      before=null;base=[];
      unchanged();byId('editor-status').textContent='已取消换图，其他文字未改。'
    };
    clear.onclick=reset;
    src.onchange=async()=>{
      const f=src.files[0];if(!f){reset();return}
      if(proof){
        before??=scene.items.map((_,i)=>field(i).value);
        base=scene.items.map((_,i)=>coords(i))
      }
      srcFile=f;working=true;invalid=false;checked.clear();keep.hidden=true;clear.hidden=false;mark.hidden=true;
      sheet.hidden=true;caption.textContent='正在读取 · '+f.name;prompt.textContent=status.textContent='';
      try{
        const {uri,bytes}=await imageData(f);
        if(token!==previewSeq||src.files[0]!==f)return;
        working=false;sheet.hidden=false;
        caption.textContent='待换入 · '+f.name+' · '+(bytes<1048576?Math.ceil(bytes/1024)+' KB':(bytes/1048576).toFixed(1)+' MB');
        if(proof)choose.value=String(idx);
        photo.src=uri;render();byId('editor-status').textContent=proof?'原图还没替换。请逐处核对标记和文字。':'保留原始文件，不压缩。应用后记得另存。'
      }catch(e){
        if(token===previewSeq&&src.files[0]===f){working=false;invalid=true;caption.textContent='未换入 · '+f.name;status.textContent=e.message;byId('editor-status').textContent=e.message}
      }
    };
    verifyFocus=f=>{
      if(!editor.open||token!==previewSeq||f!==srcFile||src.files[0]!==f||working||invalid)throw Error('当前图片已改变或尚未读完，请重新核对。');
      if(!proof)return;
      const next=scene.items.findIndex((_,i)=>needs(i));
      if(next!==-1){
        choose.value=String(next);render();choose.focus({preventScroll:true});
        throw Error('新图的第 '+(next+1)+' 处“'+title(next)+'”还未确认。请拖出新范围，或确认沿用虚线框。')
      }
    };
    unchanged();
    if(!proof)return;
    bindPhotoRegion(sheet,{
      canStart:()=>editor.open&&!working&&!invalid&&photo.complete&&!!photo.naturalWidth,
      preview:box=>{
        if(!box){render();return}
        const [x,y,w,h]=box;mark.hidden=false;mark.dataset.review='false';
        Object.assign(mark.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'})
      },
      apply:([x,y,w,h])=>{
        const round=n=>Math.round(n*10000),a=round(x),b=round(y);
        field(+choose.value).value=[a,b,round(x+w)-a,round(y+h)-b].map(n=>n/10000).join(', ');
        checked.add(+choose.value);render();clearReview()
      },
      cancel:render
    })
  }

  function notice(message) {
    const task=byId('wd-notice'),bar=byId('desk');
    task.textContent=message;bar.dataset.history='yes';
    clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{
      task.textContent=dirty?'有修改未另存。':''
    },3200);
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
    const scene=comparisonText(deck.scenes[index]);
    const boundary=(index===oldIndex+1 && oldStep===counts[oldIndex]-1 && step===0) ||
      (index===oldIndex-1 && oldStep===0 && step===counts[index]-1);
    const reason=old<0?'initial':reduced.matches?'reduced':reset?'refresh':!syncHash?'seek':oldIndex===index?'inside':
      Math.abs(oldIndex-index)!==1?'non-adjacent':!boundary?'skipped-stop':'';
    const transfer=WinterCamera.take(host,oldIndex,index,deck.scenes[oldIndex],scene,reason,oldStep,step);
    const ctx={direction:deck.direction,index,total:counts.length,step,stepCount:counts[index], nextScene:deck.scenes[index+1],previous:deck.scenes[index-1],
      asset:ref => Object.hasOwn(assets,ref) ? assets[ref] : '', backward:at<old,reduced:reduced.matches,seek:!syncHash};
    host.dataset.scene=String(index+1); host.dataset.step=String(step+1);
    const art=scene.kind==='dispatch'?window.WinterDispatch:scene.kind==='comparison'?window.WinterComparison:window.WinterArt;
    if (reset || oldIndex!==index) {
      if (scene.kind==='comparison'||scene.kind==='dispatch') window.WinterArt.release(host);
      art.mount(host,scene,ctx);
    }
    else art.update(host,scene,ctx);
    WinterCamera.run(host,transfer);
    if(!transfer&&old>=0&&oldIndex!==index&&!reset&&syncHash&&!ctx.reduced){
      // An unrelated page cuts directly to its own readable heading. No flying
      // duplicate or opaque screen; a short rule marks the new chapter.
      const line=host.querySelector('.wa-kicker,.wc-kicker,.wd-sort-kicker');
      if(line?.animate)line.animate([{opacity:.68},{opacity:1}],{duration:165,easing:'ease-out'});
    }
    byId('cursor').textContent = (index+1)+' / '+counts.length + (counts[index]>1 ? ' · '+(step+1)+'/'+counts[index] : '');
    byId('slide-status').textContent='第 '+(index+1)+' 页，'+scene.title+'，第 '+(step+1)+' 步';
    byId('note-location').textContent=scene.title;
    byId('note-content').textContent=scene.notes || '本页没有备注。按 E 可添加。';
    act('prev').disabled=at===0; act('next').disabled=at===beats.length-1;
    const hash='#'+(index+1)+'.'+(step+1);
    if (syncHash && location.hash!==hash) {
      try { history.replaceState(null,'',hash); } catch { location.hash=hash; }
    }
  }
  const goPage = offset => go(startOf(cap(index+offset,counts.length)));
  const onHash = () => {
    if(editor.open||document.querySelector('dialog[open]')){
      history.replaceState(null,'','#'+(index+1)+'.'+(step+1));return;
    }
    go(hashBeat(),false,false);
  };
  window.addEventListener('hashchange',onHash);
  // A page is editable without making rendered art contenteditable or losing labels to innerHTML.
  function field(parent,key,labelText,value,multiline=false) {
    const label=document.createElement('label'), input=document.createElement(multiline?'textarea':'input');
    label.textContent=labelText; input.name=key; input.value=value??'';
    if (multiline) input.rows=2;
    if (/^label-|^focus-/.test(key)) input.required=true;
    label.append(input); parent.append(label);
  }
  let reviewed=null;
  function clearReview(){reviewed=null;byId('review-check').checked=false;byId('sync-counts').checked=false;byId('sync-box').hidden=true;byId('comparison-review').hidden=true}
  form.addEventListener('input',e=>{if(!['review-check','sync-counts'].includes(e.target.id))clearReview()});
  function openEditor() {
    clearReview();
    const scene=deck.scenes[index];editingAt=at;
    for (const k of ['title','kicker','body','notes']) form.elements.namedItem(k).value=scene[k] || '';
    const box=byId('item-editor'); box.replaceChildren(); form.elements.namedItem('image').value='';
    byId('image-editor').hidden=!scene.image && scene.kind!=='evidence' && scene.kind!=='hero' && scene.kind!=='closing';
    byId('editor-status').textContent=scene.dynamic?'{{maximum}} 跟随最高项和并列变化，{{max}} 是最高值，条目说明可用 {{value}}。':'应用只更改本次放映。要保留修改，请保存 HTML 副本。';
    if (scene.kind==='dispatch')scene.bins.forEach((b,j)=>{field(box,'bin-name-'+j,'类别 '+(j+1),b);form.elements.namedItem('bin-name-'+j).required=true;});
    if (scene.kind==='comparison') field(box,'unit','数值单位',scene.unit);
    (scene.items||[]).forEach((item,i)=>{
      const group=document.createElement('fieldset'),legend=document.createElement('legend');
      legend.textContent=(i+1)+'　'+item.label; group.append(legend); box.append(group);
      field(group,'label-'+i,'名称',item.label); field(group,'detail-'+i,'说明',item.detail,true);
      if(scene.kind==='dispatch'){
        const label=document.createElement('label'),select=document.createElement('select');
        label.textContent='归入哪一类';select.name='bin-'+i;scene.bins.forEach((b,j)=>select.add(new Option(b,j,false,j===item.bin)));
        label.append(select);group.append(label);
      }
      if(scene.motif==='record'&&['layers','journey'].includes(scene.kind))field(group,'stamp-'+i,'印在记录表面的字段（选填，最多 14 字）',item.stamp);
      if (scene.kind==='layers') field(group,'color-'+i,'图层语义色（留空沿用方向色，或 #RRGGBB）',item.color);
      if (scene.kind==='comparison') {
        field(group,'value-'+i,'数值',item.value);
        const n=form.elements.namedItem('value-'+i); n.type='text';n.inputMode='decimal';n.required=true; // Wheel navigation must not step a focused amount.
      }
      if (scene.kind==='evidence') field(group,'focus-'+i,'选框的左、上、宽、高（也可在下方拖框）',item.focus.join(', '));
    });
    focusEditor(scene,step);
    const mode=({hero:'封面',closing:'收尾',evidence:'原图查验',layers:'拆开看',journey:'步骤',dispatch:'分拣',comparison:'数值比较'})[scene.kind];
    byId('edit-title').textContent='第 '+(index+1)+' 页 · '+mode;
    editor.showModal();editor.scrollTop=0;form.elements.namedItem('title').focus({preventScroll:true});
  }
  function value(k) {
    const raw=form.elements.namedItem(k).value;
    return /^(title|body|notes|kicker|detail-|label-)/.test(k)?raw:raw.trim();
  }
  function optional(obj,key,v) { if (v) obj[key]=v; else delete obj[key]; }
  async function applyEditor() {
    if(at!==editingAt)throw Error('放映页已变化，请取消后重新打开编辑。');
    const original=deck.scenes[index], updated=JSON.parse(JSON.stringify(original));
    updated.title=value('title');
    if (!updated.title.trim()) throw Error('标题不能为空');
    for (const k of ['kicker','body','notes']) optional(updated,k,value(k));
    if(updated.kind==='dispatch'){
      updated.bins=updated.bins.map((_,j)=>value('bin-name-'+j));
      if(updated.bins.some(b=>!b||[...b].length>20)||new Set(updated.bins).size!==updated.bins.length)throw Error('类别名应各不相同，且为 1–20 字');
    }
    if (updated.kind==='comparison') optional(updated,'unit',value('unit'));
    for (const [i,item] of (updated.items||[]).entries()) {
      item.label=value('label-'+i); if (!item.label.trim()) throw Error('名称不能为空');
      optional(item,'detail',value('detail-'+i));
      if(updated.motif==='record'&&['layers','journey'].includes(updated.kind)){
        const stamp=value('stamp-'+i);if([...stamp].length>14||/[\r\n]/.test(stamp))throw Error('记录表面字段应不超过14字且为单行');
        optional(item,'stamp',stamp);
      }
      if(updated.kind==='dispatch'){
        const slot=Number(value('bin-'+i));if(!Number.isInteger(slot)||slot<0||slot>=updated.bins.length)throw Error('请指定上方已有的类别');item.bin=slot;
      }
      if (updated.kind==='layers') {
        const color=value('color-'+i);
        if (color && !/^#[0-9a-f]{6}$/i.test(color)) throw Error('第 '+(i+1)+' 层请填写六位色值，例如 #D94D34');
        optional(item,'color',color);
      }
      if (updated.kind==='comparison') {
        const raw=value('value-'+i);
        const n=/^[+]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)?Number(raw):NaN;
        if (!Number.isFinite(n) || n<0) throw Error('数值必须为非负有限数字');
        item.value=n;
      }
      if (updated.kind==='evidence') {
        const parts=value('focus-'+i).split(/[,，\s]+/),f=parts.map(Number);
        if (parts.some(p=>!p) || f.length!==4 || !f.every(n=>Number.isFinite(n)&&n>=0&&n<=1) ||
            f[2]<=0 || f[3]<=0 || f[0]+f[2]>1+1e-12 || f[1]+f[3]>1+1e-12) throw Error('第 '+(i+1)+' 处选框应在原图内。请在图上重新拖框。');
        item.focus=f;
      }
    }
    if(updated.kind==='comparison'){
      const shown=comparisonText(updated);
      if(original.unit!==updated.unit||updated.items.some((item,i)=>item.value!==original.items[i].value||item.label!==original.items[i].label)){
        const key=JSON.stringify(updated);
        if(reviewed!==key||!byId('review-check').checked){
          reviewed=key;byId('review-check').checked=false;
          byId('review-result').textContent=[shown.title,shown.body,...shown.items.map(it=>it.label+' '+it.value+(shown.unit||'')+' · '+(it.detail||'')),shown.notes].filter(Boolean).join('\n');
          byId('comparison-review').hidden=false;
          byId('comparison-review').scrollIntoView({block:'nearest'});
          throw Error('数据已变。占位符已重算，手写文字不自动改。核对上方结果并勾选，再应用。');
        }
      }
    }
    const linked=updated.kind==='dispatch'?updateCounts(original,updated):null;
    const file=form.elements.namedItem('image').files[0];
    const image=file?await imageData(file):null;
    if(image){verifyFocus?.(file);updated.image=image.ref}
    const changed=JSON.stringify(original)!==JSON.stringify(updated);
    if(changed)commitScene(updated,image,linked);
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
    savedText=source.textContent;dirty=false;byId('desk').dataset.modified='no';notice('已请求另存，请核对下载的副本。');
  }
  async function complete(save) {
    if (busy || !form.reportValidity()) return; busy=true;
    const lock=[...form.querySelectorAll('input:not([type=file]),select,textarea')].filter(e=>!e.disabled);
    for(const el of lock)el.disabled=true;
    for (const b of form.querySelectorAll('button')) b.disabled=true;
    try {
      const changed=await applyEditor();
      if (save) saveCopy();
      else if (changed) notice('已应用，要保留请另存副本。');
      editor.close();
    } catch(e) { byId('editor-status').textContent=e.message;byId('editor-status').scrollIntoView({block:'nearest'}); }
    finally { busy=false; for (const b of form.querySelectorAll('button')) b.disabled=false;for(const el of lock)el.disabled=false }
  }
  form.addEventListener('submit',e=>{e.preventDefault();void complete(false);});
  act('save').addEventListener('click',()=>{void complete(true);});
  act('cancel').addEventListener('click',()=>editor.close());
  editor.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  act('edit').addEventListener('click',openEditor);
  act('undo').onclick=()=>restore(done,again);
  act('redo').onclick=()=>restore(again,done);
  act('save-now').onclick=()=>saveCopy();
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
    if((e.ctrlKey||e.metaKey)&&!editor.open&&!note.open&&(key==='z'||key==='y')){
      e.preventDefault();if(key==='y'||e.shiftKey)restore(again,done);else restore(done,again);return;
    }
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
  savedText=safeJson(deck);track();go(hashBeat(),true);
  window.__deck=Object.freeze({steps:beats.length,go,settle});
  window.WinterStudio=Object.freeze({state,serialize});
})();
