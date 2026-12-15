// Review notes are personal reading aids, not approvals. No persistence
// on the machine and no remote storage. The file is the portable copy.
(()=>{
 'use strict';
 const by=id=>document.getElementById(id),all=Array.from(document.querySelectorAll('article')),revision=document.documentElement.dataset.build;
 const messages=by('changes'),accept=by('accept'),back=by('back');
 let fresh=null,before=null,dirty=false,serial=0;
 const state=item=>({id:item.id,name:item.dataset.name,judgment:item.querySelector('.opinion select').value,comment:item.querySelector('.opinion textarea').value});
 const hasNote=x=>!!(x.judgment||x.comment.trim());
 const collect=()=>all.map(state).filter(hasNote);
 const count=()=>{
  let n=0;
  for(const item of all){const active=hasNote(state(item));item.querySelector('.written').hidden=!active;if(active)n++}
  by('amount').textContent=String(n)
 };
 function tell(text){
   by('message').textContent=text;messages.hidden=!text;
   accept.hidden=!fresh;back.hidden=!before
 }
 function change(evt){
  if(!evt.target.closest('.opinion'))return;
  before=fresh=null;dirty=true;serial++;tell('');count()
 }
 document.addEventListener('input',change);document.addEventListener('change',change);
 by('stay').onclick=()=>{fresh=before=null;tell('')};
 function restore(rows){
   const patch=new Map(rows.map(row=>[row.id,row]));
   for(const item of all){
    const info=patch.get(item.id);
    item.querySelector('.opinion select').value=info?.judgment||'';
    item.querySelector('.opinion textarea').value=info?.comment||''
   }
   count()
 }
 function check(input){
  if(!input||input.format!=='winter-review-notes/v1'||!Array.isArray(input.entries))throw Error('请打开从审片库导出的意见文件。');
  if(input.revision!==revision)throw Error('这份意见来自另一版审片稿。请回到原版查看，当前记录没有改变。');
  const actual=new Map(all.map(el=>[el.id,el])),seen=new Set();
  for(const row of input.entries){
    const item=actual.get(row?.id);
    if(!item||row?.name!==item.dataset.name||seen.has(row.id)||typeof row.comment!=='string'||typeof row.judgment!=='string'||![...item.querySelector('.opinion select').options].some(o=>o.value===row.judgment))
      throw Error('记录里有未知项目、重复条目或不支持的判断。没有替换已有意见。');
    seen.add(row.id)
  }
  return input.entries.filter(hasNote)
 }
 by('load').onclick=()=>by('notes-file').click();
 by('notes-file').onchange=async e=>{
  const f=e.target.files[0],ticket=++serial;if(!f)return;
  fresh=before=null;
  try{
   if(f.size>8*1024*1024)throw Error('意见文件超过 8 MiB。请先检查是否选成了放映稿。');
   let raw;
   try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())}catch{throw Error('意见文件不能按 UTF-8 读取。没有替换已有记录。')}
   const data=JSON.parse(raw);if(ticket!==serial)return;
   fresh=check(data);
   tell('将载入 '+fresh.length+' 条意见。'+(collect().length?'会替换当前记录，载入后可以撤回。':'只填入审片意见，不改变演示和收录状态。'))
  }catch(e){if(ticket===serial)tell(e instanceof SyntaxError?'文件内容不完整。请重新选择导出的 JSON，当前记录还在。':e.message)}
  finally{e.target.value=''}
 };
 accept.onclick=()=>{
   if(!fresh)return;
   before={entries:all.map(state),dirty};const n=fresh.length;
   restore(fresh);fresh=null;dirty=false;
   tell('已载入 '+n+' 条。再次改写前可以撤回。')
 };
 back.onclick=()=>{
   if(!before)return;restore(before.entries);dirty=before.dirty;before=null;
   tell('已恢复打开文件前的记录。')
 };
 by('export').onclick=()=>{
   const entries=collect();
   const data={format:'winter-review-notes/v1',revision,scope:'仅记录试读意见，不改变收录状态。',entries};
   const payload=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json;charset=utf-8'});
   if(payload.size>8*1024*1024){tell('备注过长，无法在审片台重开。请先把长文另存为文档。');return}
   const u=URL.createObjectURL(payload),a=document.createElement('a');a.href=u;a.download='WinterDeck-审片意见-'+revision+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);
   dirty=false;fresh=null;tell('已请求下载 '+entries.length+' 条意见，请在下载目录核对文件。')
 };
 addEventListener('beforeunload',e=>{if(dirty&&collect().length){e.preventDefault();e.returnValue=''}});
 by('jump').onchange=e=>{
   const id=e.target.value;if(id&&by(id)){
     if(location.hash!=='#'+id)location.hash=id;
     by(id).scrollIntoView({block:'start',behavior:'instant'})
   }
 };
 function track(){
  const id=location.hash.slice(1);
  by('jump').value=all.some(el=>el.id===id)||id==='classic'?id:''
 }
 addEventListener('hashchange',track);track();count();
 // An optional one-row view keeps columns and values together without
 // restating any figures. It reads the actual table, not a second dataset.
 function receipt(wrap){
   const table=wrap.querySelector('table'),heading=table.tHead.rows[0],lines=[...table.tBodies[0].rows];
   if(!lines.length||heading.cells.length<2)return;
   const holder=document.createElement('div');
   holder.className='lineProof';
   holder.innerHTML='<button class="oneRow" type="button" aria-expanded="false">逐行核对</button><div class="inspectRow" hidden><div class="rowSwitch"><button type="button" aria-label="上一行">←</button><select aria-label="选择核对行"></select><button type="button" aria-label="下一行">→</button></div><dl aria-live="polite"></dl></div>';
   const show=holder.querySelector('.oneRow'),panel=holder.querySelector('.inspectRow'),pick=holder.querySelector('select'),[prev,next]=panel.querySelectorAll('button'),pairs=panel.querySelector('dl');
   lines.forEach((row,i)=>pick.add(new Option((i+1)+' / '+lines.length+'　'+row.cells[0].textContent,String(i))));
   const read=i=>{
    pick.value=String(i);prev.disabled=!i;next.disabled=i===lines.length-1;
    pairs.replaceChildren();
    for(const [n,cell] of [...lines[i].cells].entries()){
      const key=document.createElement('dt'),value=document.createElement('dd');
      key.textContent=heading.cells[n].textContent;value.textContent=cell.textContent;pairs.append(key,value)
    }
   };
   const hint=wrap.previousElementSibling;
   pick.onchange=()=>read(+pick.value);
   prev.onclick=()=>read(Math.max(0,+pick.value-1));
   next.onclick=()=>read(Math.min(lines.length-1,+pick.value+1));
   show.onclick=()=>{
     const open=panel.hidden;
     if(open)read(+pick.value);
     panel.hidden=!open;wrap.hidden=open;
     show.setAttribute('aria-expanded',String(open));show.textContent=open?'返回整表':'逐行核对';
     if(open)hint.hidden=true;else horizontal(wrap)
   };
   wrap.parentElement.insertBefore(holder,hint)
 }
 function horizontal(wrap){
    const el=wrap.previousElementSibling;
    if(!el||!el.classList.contains('scrollHint'))return;
    const width=wrap.scrollWidth-wrap.clientWidth;
    el.hidden=width<2||wrap.clientWidth===0;
    const start=wrap.scrollLeft<2,end=wrap.scrollLeft>=width-2;
    el.textContent=start?'右侧还有数据，向左滑动看全表 →':end?'← 已到最后一列，向右滑动返回':'← 左右滑动看全表 →';
    wrap.classList.toggle('shifted',!start)
 }
 const ro=window.ResizeObserver?new ResizeObserver(entries=>entries.forEach(x=>horizontal(x.target))):null;
 for(const wrap of document.querySelectorAll('.table')){
   receipt(wrap);
   wrap.addEventListener('scroll',()=>horizontal(wrap),{passive:true});ro?.observe(wrap)
 }
 for(const details of document.querySelectorAll('.sheets')){
   details.addEventListener('toggle',()=>{
     if(!details.open)return;
     for(const wrap of details.querySelectorAll('.table'))horizontal(wrap)
   })
 }
})();
