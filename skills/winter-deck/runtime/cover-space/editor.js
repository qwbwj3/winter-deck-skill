// No editing state is serialized: the model owns each item's id, never its
// position in a ranked row. Reordering must not swap pictures between people.
function roomFields(data,escape){
 const {items,measure,unit}=data;
 const table={...data,items:items.map(({cover,...s})=>s)};
 const line=(key,label,value,n=1)=>'<label>'+escape(label)+'<textarea rows="'+n+'" data-room="'+key+'">\n'+escape(value)+'</textarea></label>';
 return '<details class="roomEdit" open><summary>核对原图和读数 · '+items.length+' '+escape(data.counter)+'</summary>'+
   '<p>按原稿顺序列出。更改读数会重新计算；换图不改文字或数字。</p>'+
   '<div class="roomRows">'+items.map((r,i)=>'<section data-slot="'+r.id+'"><div class="roomPhoto">'+
      '<img alt="" src="'+r.cover+'"><input type="file" hidden accept=".png,.jpg,.jpeg,.webp">'+
      '<button type="button" data-replace aria-label="更换第 '+(i+1)+' 张原图">更换原图</button><button type="button" data-revert hidden>取消换图</button></div>'+
      '<div class="roomInfo">'+line('name',(i+1)+'　名称',r.name)+line('date','日期或批次',r.date)+
      '<label>'+escape(measure)+'（'+escape(unit)+'）<input type="text" inputmode="decimal" data-room="value" value="'+r.value+'"></label></div><output role="status"></output></section>').join('')+'</div>'+
   '<small>更换本地 JPG、PNG 或 WebP，单张最多 5 MiB。仅在本机读取；另存时包含图片本身，不包含本机路径。</small></details>'+
   '<details class="roomScope"><summary>标题、分组名称和来源</summary>'+
   line('focusTitle','聚焦时的标题（空白用自动标题）',data.focusTitle)+line('depthTitle','逐项比较的标题（空白用自动标题）',data.depthTitle)+
   line('byline','副题（空白随统计范围）',data.byline)+
   (data.labels?line('left','第一组',data.labels[0])+line('right','第二组',data.labels[1]):'<p>分组名称随数量更新。如要另起名字，可在整段材料中加 labels。</p>')+
   line('scope','统计范围',data.scope,2)+line('source','来源',data.source,2)+'</details>'+
   '<details class="roomJSON"><summary>高级：调整取数规则、顺序和配色</summary>'+
   '<p>逐项改动已同步到这里。直接编辑整段后，将以这里为准；仍按原编号配图。请保留每个 id，增删作品需从源文件重新构建。</p>'+
   '<textarea class="jsonEdit" name="gallery" aria-label="作品展材料" rows="12" spellcheck="false">'+escape(JSON.stringify(table,null,2))+'</textarea></details>';
}
function roomEdits(editor,page){
 const raw=editor.querySelector('[name=gallery]');
 if(!raw)return null;
 const area=editor.querySelector('.roomEdit'),scope=editor.querySelector('.roomScope');
 const source=new Map(page.data.items.map(r=>[r.id,r.cover])),changes=new Map(),tasks=new Map(),rejects=new Map();
 const nodes=[...area.querySelectorAll('[data-slot]')],fields=[...editor.querySelectorAll('[data-room]')];
 let invalid=null,locked=false;
 const hasWork=()=>{editor.toggleAttribute('data-draft-image',Boolean(changes.size||tasks.size||rejects.size))};
 function reflect(){
   if(locked)return;
   invalid=null;
   const d=JSON.parse(raw.defaultValue);
   for(const x of fields){
     x.removeAttribute('aria-invalid');if(x.value===x.defaultValue)continue;
     const slot=x.closest('[data-slot]'),k=x.dataset.room,s=x.value,n=s.trim();
     const obj=slot?d.items[nodes.indexOf(slot)]:d;
     if(k==='left'||k==='right')obj.labels[k==='left'?0:1]=s;
     else if(k==='value'){
       if(!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(n)||!Number.isFinite(+n)){
         x.setAttribute('aria-invalid','true');invalid??=x;continue;
       }
       obj.value=+n;
     }else if(!n&&['date','focusTitle','depthTitle','byline'].includes(k))delete obj[k];
     else obj[k]=s;
   }
   raw.value=JSON.stringify(d,null,2);
   const area=editor.querySelector('.roomJSON');
   if(invalid&&area.open)area.open=false;
 }
 editor.addEventListener('input',e=>{if(e.target.hasAttribute('data-room'))reflect()});
 // A handwritten JSON edit may assign any new order to the same identifiers.
 // Don't copy stale rows back from an earlier version.
 raw.addEventListener('beforeinput',e=>{
   if(tasks.size||rejects.size||invalid){e.preventDefault();alertRow()}
 });
 raw.addEventListener('input',()=>{
   if(tasks.size||rejects.size||invalid){alertRow();return}
   locked=true;
   for(const x of editor.querySelectorAll('[data-room],[data-replace],[data-revert]'))x.disabled=true;
   scope.hidden=true;area.open=false;area.querySelector('summary').textContent='已切换到整段材料，应用后可继续逐项修改';
 });
 function alertRow(){
   const problem=invalid||rejects.keys().next().value||tasks.keys().next().value;
   area.open=true;problem?.scrollIntoView({block:'center'});
   editor.querySelector('#error').textContent='请先核对标记的读数，或完成、取消当前换图。';
 }
 async function choose(file,id,row){
   if(!file||locked)return;
   const token={},status=row.querySelector('output');
   const tell=msg=>{status.textContent=msg;editor.dispatchEvent(new Event('input'));hasWork()};
   tasks.set(row,token);rejects.delete(row);row.querySelector('[data-revert]').hidden=false;
   tell('正在读取图片…');
   try{
     if(file.size>5*1024*1024)throw Error('单张原图上限为 5 MiB，请压缩后再换。');
     if(!/\.(png|jpe?g|webp)$/i.test(file.name))throw Error('文件名须以 .jpg、.jpeg、.png 或 .webp 结尾。');
     const rawData=new Uint8Array(await file.arrayBuffer());
     const {mime}=coverSize(stillMeta(rawData,'新图',file.name.split('.').pop()),'新图');
     const uri=await new Promise((res,rej)=>{
       const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(Error('图片读取失败。'));
       r.readAsDataURL(new Blob([rawData],{type:'image/'+mime}));
     });
     const img=new Image();img.src=uri;
     try{await img.decode()}catch{throw Error('无法显示这张图片，请重新导出。')}
     if(tasks.get(row)!==token)return;
     tasks.delete(row);changes.set(id,uri);row.querySelector('img').src=uri;
     tell('已选新图 · '+img.naturalWidth+' × '+img.naturalHeight+'，待应用。');
   }catch(e){
     if(tasks.get(row)!==token)return;
     tasks.delete(row);rejects.set(row,e.message);
     tell(e.message+' 这张图未采用，请重选或取消换图。');
   }
 }
 for(const row of nodes){
   const id=row.dataset.slot,file=row.querySelector('input[type=file]'),cancel=row.querySelector('[data-revert]');
   row.querySelector('[data-replace]').onclick=()=>file.click();
   file.onchange=()=>{const next=file.files[0];file.value='';choose(next,id,row)};
   cancel.onclick=()=>{
     tasks.delete(row);changes.delete(id);rejects.delete(row);cancel.hidden=true;
     row.querySelector('img').src=source.get(id);row.querySelector('output').textContent='已恢复原图。';
     editor.dispatchEvent(new Event('input'));hasWork();
   };
 }
 return ()=>{
   if(invalid||rejects.size||tasks.size){
     alertRow();
     if(invalid){invalid.focus();throw Error('标记处需要非负数字。未登记不等于零。')}
     throw Error(rejects.size?'有图片未能更换。重选或取消换图后再应用。':'图片还在读取，请稍后应用。');
   }
   if(!changes.size&&raw.value===raw.defaultValue)return page.data;
   const d=JSON.parse(raw.value);
   if(!Array.isArray(d?.items)||d.items.length!==source.size||!d.items.every(x=>source.has(x?.id))||new Set(d.items.map(x=>x.id)).size!==source.size)
     throw Error('请保留原稿的每个作品 id 各一次。可调整顺序，不可增删或重复。');
   if(d.items.some(x=>Object.hasOwn(x,'cover')))throw Error('整段材料里不需要 cover 字段。请用「更换原图」选取文件。');
   d.items=d.items.map(r=>({...r,cover:changes.get(r.id)??source.get(r.id)}));
   return d;
 };
}
function roomBudget(pages){
 let bytes=0,pixels=0;
 for(const p of pages)if(p.type==='cover-space')for(const r of p.data.items){
   const comma=r.cover.indexOf(','),mime=r.cover.slice(11,r.cover.indexOf(';'));
   const data=atob(r.cover.slice(comma+1));
   if(data.length>5*1024*1024)throw Error(r.name+'：请先压缩到 5 MiB 以内。');
   const b=new Uint8Array(data.length);
   for(let i=0;i<b.length;i++)b[i]=data.charCodeAt(i);
   const meta=coverSize(stillMeta(b,r.name,mime),r.name);
   pixels+=meta.width*meta.height;bytes+=data.length;
   if(bytes>17*1024*1024||pixels>55e6)throw Error('请先压缩原图。整稿图片上限为 17 MiB、5500 万像素。');
 }
}
createCoverSpace.fields=roomFields;
createCoverSpace.edit=roomEdits;
createCoverSpace.budget=roomBudget;
