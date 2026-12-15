// The browser document stays self-contained. History stores page descriptions
// and references only: no image bytes, unpublished backups or editor state
// are serialized into the copy.
function WinterWorkbench({pages,current,restore,save,notify,commit,read,art,scheme,edit,stepTo,phrase}){
 const undo=[],redo=[],objects=pages.map(x=>x.data),snapshot=page=>JSON.stringify(objects[page]);
 let known=objects.map((_,i)=>snapshot(i)),saved=known.slice();
 const $=key=>document.getElementById(key);
 const make=(tag,title,cls)=>{const e=document.createElement(tag);if(title!=null)e.textContent=title;if(cls)e.className=cls;return e};
 const button=(text,fn)=>{let el=make('button',text);el.type='button';el.addEventListener('click',fn);return el};
 const bar=$('editbar'),first=bar.querySelector('button');
 const mini=make('nav',null,'wd-mini'),selector=make('select'),state=make('output');
 mini.setAttribute('aria-label','编辑页面');selector.id='wd-go-page';selector.setAttribute('aria-label','切换要编辑的页');
 const slot=make('div',null,'wd-mini-alert');slot.hidden=true;
 const alerts=$('narrativeNotice'),toast=$('toast');
 $('panelBody').before(slot);
 const stateBox=make('div',null,'wd-last'),action=make('small');action.setAttribute('role','status');
 stateBox.append(action,state);mini.append(selector,stateBox);document.body.append(mini);
 const sync=()=>{
   const current=bar.querySelector('.st'),message=alerts.textContent;
   state.textContent=current.classList.contains('dirty')?'未保存':'已保存';
   state.dataset.dirty=String(current.classList.contains('dirty'));
   slot.hidden=alerts.hidden||!message;slot.textContent=message
 };
 new MutationObserver(sync).observe(bar.querySelector('.st'),{attributes:true,childList:true,characterData:true,subtree:true});
 new MutationObserver(sync).observe(alerts,{attributes:true,childList:true});
 const message=make('div',null,'wd-mini-toast');message.hidden=true;message.setAttribute('role','status');
 document.body.append(message);let expiry;
 function clearResponse(){
   clearTimeout(expiry);
   if(!message.hidden){message.hidden=true;message.textContent=''}
   if(action.textContent)action.textContent=''
 }
 new MutationObserver(()=>{
   clearResponse();
   const change=toast.textContent.match(/^(已撤销|已重做) · 第 /);
   if(change)action.textContent=change[1];
   else{message.textContent=toast.textContent;message.hidden=false}
   expiry=setTimeout(clearResponse,change?1650:3600)
 }).observe(toast,{childList:true});
 // Once the user starts a new edit, an earlier success message is stale.
 for(const type of ['input','change','pointerdown'])document.addEventListener(type,()=>{
   if(document.body.classList.contains('editing')){
     clearResponse();toast.classList.remove('on')
   }
 },true);
 selector.onchange=()=>{
   $('pageNav').querySelector('[data-page="'+selector.value+'"]')?.click();
   $('panel').scrollTop=0
 };
 const compact=matchMedia('(max-width:1160px)'),labels=()=>{
   const exit=bar.querySelector('[data-a=exit]');
   first.textContent=compact.matches?'保存':'保存　⌘S';
   exit.textContent=compact.matches?'返回':'退出　Esc';
   first.title='保存修改 ⌘/Ctrl S';exit.title='退出编辑，返回放映 Esc'
 };
 compact.addEventListener?.('change',labels);labels();
 $('wd-edit-pocket').onclick=()=>{edit(true);$('panel').scrollTop=0};
 sync();
 const back=button('撤销',()=>apply(-1)),forth=button('重做',()=>apply(1)),copy=button('存副本',()=>save(true));
 back.dataset.wd='undo';forth.dataset.wd='redo';copy.dataset.wd='copy';
 back.title='撤销上一次修改 ⌘Z';forth.title='恢复修改 ⇧⌘Z';copy.title='另存一份 HTML，不替换打开的原稿';
 first.before(back,forth,copy);bar.querySelector('.st').setAttribute('aria-live','polite');
 function update(){
  back.disabled=!undo.length;forth.disabled=!redo.length;
  return known.some((d,i)=>d!==saved[i])
 }
 function observe(element=null){
  const {page,step}=current(),next=snapshot(page),prev=known[page];
  if(prev===next)return update();
  const last=undo.at(-1),time=performance.now();
  // One continuous number entry counts as one change, not six keystrokes.
  if(element&&last?.element===element&&last.page===page&&time-last.time<1500&&!redo.length)Object.assign(last,{after:next,time});
  else undo.push({page,step,before:prev,after:next,time,element});
  while(undo.length>60)undo.shift();
  redo.length=0;known[page]=next;return update()
 }
 function apply(direction){
   const src=direction<0?undo:redo,dest=direction<0?redo:undo;
   const entry=src.pop();if(!entry)return;
   const {page,step}=entry,serialized=direction<0?entry.before:entry.after;
   dest.push(entry);known[page]=serialized;
   const pageObject=objects[page];for(const key of Object.keys(pageObject))delete pageObject[key];
   for(const [key,v] of Object.entries(JSON.parse(serialized)))Object.defineProperty(pageObject,key,{value:v,enumerable:true,configurable:true,writable:true});
   restore(page,step,update());notify((direction<0?'已撤销':'已重做')+' · 第 '+(page+1)+' 页');
 }
 function bookmark(){saved=objects.map((_,i)=>snapshot(i));known=saved.slice();update()}
 function download(text,name){
  const a=make('a'),url=URL.createObjectURL(new Blob([text],{type:'text/html;charset=UTF-8'}));
  a.download=name.replace(/\.html?$/i,'')+'-副本.html';a.href=url;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  notify('已请求下载副本，原文件未改。请核对下载的 HTML。');
 }
 document.addEventListener('keydown',event=>{
   if(!document.body.classList.contains('editing')||event.repeat||event.isComposing||event.defaultPrevented)return;
   if(!event.metaKey&&!event.ctrlKey||event.altKey||event.target.closest?.('input,textarea,select,[contenteditable],dialog'))return;
   if(event.key.toLowerCase()==='z'){event.preventDefault();apply(event.shiftKey?1:-1)}
   if(event.key.toLowerCase()==='y'){event.preventDefault();apply(1)}
 });
 // The projected sentence is what most people need to review. Its
 // formula remains editable and is never replaced by the visible value.
 function refreshPhrases(){
   const {page}=current();
   for(const item of $('panelBody').querySelectorAll('.wd-bound')){
     const box=item.querySelector('textarea'),output=item.querySelector('output');
     const val=phrase(page,+item.dataset.beat,item.dataset.field,box.value);
     output.textContent=val||'这一行缺少对应数据，请核对。';
     output.dataset.empty=String(!val)
   }
 }
 function sentences(host,page){
   const re=/^steps\.(\d+)\.(title|body|result|chips)(?:\.\d+)?$/;
   for(const input of host.querySelectorAll('.pb-txt textarea')){
     const fields=re.exec(input.dataset.path);
     if(!fields||!input.value.match(/\{[\w.]+\}/)||+fields[1]>=pages[page].inst.steps)continue;
     const label=input.closest('.pb-txt'),line=make('details',null,'wd-bound'),bar=make('summary');
     const tag=label.querySelector('span').textContent;
     const display=make('output');line.dataset.beat=fields[1];line.dataset.field=fields[2];
     bar.append(make('span',tag),make('em','改句式'),display);
     label.replaceWith(line);label.querySelector('span').textContent='保留花括号里的字段，改数后句子才会跟着变。';
     line.append(bar,label);
     if(+fields[1]===current().step)line.dataset.now='yes'
   }
   refreshPhrases()
 }
 function panel(){
   const host=$('panelBody'),{page,step}=current(),data=objects[page],instance=pages[page].inst;
   const list=[...$('pageNav').querySelectorAll('button[data-page]')];
   selector.replaceChildren(...list.map((b,i)=>{
     const head=b.querySelector('b')?.textContent||String(i+1),name=b.querySelector('span')?.textContent;
     return new Option((b.classList.contains('has-issues')?'! ':'')+head+(name?' ｜ '+name:''),String(i),false,i===page)
   }));
   if($('panel').dataset.working!==String(page))$('panel').scrollTop=0;
   $('panel').dataset.working=String(page);
   const lead=make('section',null,'wd-active');
   let jump=make('div',null,'wd-steps');jump.append(make('strong','第 '+(page+1)+' 页'));
   if(instance.steps>1)for(let i=0;i<instance.steps;i++){
    const b=button((i+1)+'',()=>stepTo(i));b.title='预览本页第 '+(i+1)+' 步';b.setAttribute('aria-label',b.title);b.dataset.wdStep=i;
    if(step===i)b.setAttribute('aria-current','step');jump.append(b)
   }
   lead.append(jump);host.prepend(lead);
   if(data.mode==='evidence'&&typeof data.image==='string'&&art[data.image]){
    const btn=button(data.focus?'核对或重选原图范围':'在原图上标出重点',()=>choose(data));
    btn.className='wd-focus';lead.append(btn)
   }
   if(data.component==='risks'){
    const order=make('select');order.add(new Option('按底稿顺序','input'));order.add(new Option('按影响从高到低','impact'));
    order.value=data.order||'impact';order.setAttribute('aria-label','风险顺序');
    order.onchange=()=>{data.order=order.value;commit();notify('风险顺序已改，请核对逐步标题。')};lead.append(order)
   }
   const values=make('div',null,'wd-measures');
   const row=(label,path,minimum=null)=>{
    let x=read(data,path);if(!Number.isFinite(x))return;
    const line=make('label');line.append(make('span',label));const inp=make('input');
    inp.type='number';inp.required=true;inp.step='any';if(minimum!==null)inp.min=minimum;inp.value=x;inp.dataset.path=path;inp.dataset.wdValue='';line.append(inp);values.append(line)
   };
   const fixed=make('div',null,'wd-specific');
   const role=(label,path,choices)=>{
    const l=make('label'),e=make('select');l.append(make('span',label),e);
    for(const [code,name] of choices)e.add(new Option(name,code));e.value=read(data,path)||'';e.dataset.path=path;
    fixed.append(l)
   };
   const grades=[['high','高'],['mid','中'],['low','低']];
   if(data.component==='gauge')data.items.forEach((d,i)=>{row(d.label+' · 实际','items.'+i+'.value',0);row(d.label+' · 目标','items.'+i+'.target',0)});
   if(data.component==='treemap')data.items.forEach((d,i)=>row(d.label,'items.'+i+'.value',0));
   if(data.component==='sankey')data.links.forEach((d,i)=>row(d.from+' → '+d.to,'links.'+i+'.value',Number.MIN_VALUE));
   if(data.component==='radar')data.series.forEach((v,i)=>data.axes.forEach((d,j)=>row((v.name||'第 '+(i+1)+' 组')+' · '+d,'series.'+i+'.values.'+j,0)));
   if(data.component==='risks')data.items.forEach((d,i)=>role(d.risk+' · 影响','items.'+i+'.impact',grades));
   if(data.component==='forces')for(const [key,d] of Object.entries(data.forces))role(d.title+' · 压力','forces.'+key+'.level',[['','不标等级'],...grades]);
   for(const ch of host.querySelectorAll('input[type=number]')){
    ch.required=true;if(data.component==='funnel')ch.step='any'
   }
   for(const ch of host.querySelectorAll('.pb-txt textarea')){
     const path=ch.dataset.path,wrap=ch.closest('.pb-txt');
     if(!wrap)continue;
     if(/^(?:rows\.\d+\.tones\.\d+|links\.\d+\.(from|to)|items\.\d+\.(impact|tone|better)|forces\.[a-z]+\.level|rows\.\d+\.better|template)$/.test(path)){wrap.hidden=true;wrap.style.display='none';continue}
     const parts=path.split('.'),title=wrap.querySelector('span'),last=parts.at(-1);
     const type={role:'职责',owner:'负责人',risk:'风险',action:'行动',likelihood:'可能性',due:'期限',tag:'标记',note:'附注',by:'出处',quote:'原话',presenter:'汇报人',date:'日期',venue:'场合',detail:'补充',icon:'标识',ask:'请决定',askLabel:'决定栏标题',value:'数值',delta:'变化量',deltaLabel:'比较口径',short:'简写',operator:'关系符',better:'方向',number:'章节编号'};
     if(type[last])title.textContent=(Number.isInteger(+parts.at(-2))?'第 '+(+parts.at(-2)+1)+' 项 · ':'')+type[last];
     if(data.component==='table'&&parts[0]==='rows'&&parts[2]==='cells')title.textContent='第 '+(+parts[1]+1)+' 行 · '+data.columns[+parts[3]];
     if(data.component==='sankey'&&parts[0]==='columns')title.textContent='第 '+(+parts[1]+1)+' 列 · 节点 '+(+parts[2]+1);
     if(data.component==='quote'&&parts[0]==='lines')title.textContent='第 '+(+parts[1]+1)+' 行';
     if(data.component==='roadmap'&&parts[0]==='lanes')title.textContent=data.lanes[parts[1]].name+' · '+(parts[2]==='name'?'工作组':'事项 '+(+parts[3]+1));
   }
   for(const group of [fixed,values])if(group.children.length)lead.append(group);
   const recommendation=make('p','','wd-callout');
   recommendation.hidden=true;lead.append(recommendation);
   if(data.component==='sankey')lead.append(make('p','改节点名称会同步更新连线。分支金额改动后，请核对各段合计。','wd-help'));
   if(data.component==='table'&&data.highlight?.length>1){
      const focus=host.querySelector('select[data-control=focus]');
      const hint=focus?.parentNode?.querySelector('span');if(hint)hint.textContent='首个重点行（修改会替换原有重点）'
   }
   const currentTitle=host.querySelector('textarea[data-path="steps.'+step+'.title"]');
   if(currentTitle)currentTitle.closest('.pb-txt')?.classList.add('wd-current-step');
   sentences(host,page);
   arrangePictures(data,step,host);
   if(!host.querySelector('textarea[data-path=notes]')&&typeof data.notes!=='object'&&data.steps?.[0]?.notes==null){
     const label=make('label',null,'pb-txt');let e=make('textarea');e.dataset.path='notes';e.rows=3;
     e.value=data.notes||'';e.placeholder='按 N 查看，不在演示正面显示。';label.append(make('span','本页讲稿（第一步）'),e);host.append(label)
   }
   if(data.steps?.[step]&&step>0&&data.steps[step].notes==null){
      const field=make('label',null,'pb-txt'),area=make('textarea');area.dataset.path='steps.'+step+'.notes';area.rows=3;area.placeholder='仅在演讲者窗口显示';
      field.append(make('span','第 '+(step+1)+' 步讲稿'),area);host.append(field)
   }
   const id=$('pageNav').querySelector('.on');
   if(id){const a=id.getBoundingClientRect(),nav=$('pageNav');if(a.top<6||a.bottom>innerHeight-6)nav.scrollTop=Math.max(0,id.offsetTop-innerHeight*.3)}
   update()
 }
 function choose(page){
   const dialog=make('dialog',null,'wd-crop'),head=make('section'),caption=make('strong','在原图上拖出要放大的范围。');
   const cancel=button('取消',()=>dialog.close()),clear=button('只放全图',()=>{delete page.focus;dialog.close();commit()}),confirm=button('使用这个范围',()=>{if(!selected)return;page.focus=selected;dialog.close();commit();stepTo(1)});
   const stage=make('div'),img=make('img'),rect=make('i');
   let selected=page.focus?{...page.focus}:null;
   const region=([x,y,w,h])=>({x,y,w,h});
   const display=(item=selected)=>{
    confirm.disabled=!selected;rect.hidden=!item;
    if(item)Object.assign(rect.style,{left:100*item.x+'%',top:100*item.y+'%',width:100*item.w+'%',height:100*item.h+'%'})
   };
   bindPhotoRegion(stage,{
     minimum:.006,canStart:()=>dialog.open&&img.complete&&!!img.naturalWidth,
     preview:p=>display(p?region(p):selected),cancel:()=>display(),
     apply:p=>{selected=region(p);display()}
   });
   dialog.addEventListener('keydown',ev=>ev.stopPropagation());
   dialog.onclose=()=>dialog.remove();
   head.append(caption,cancel,clear,confirm);stage.append(img,rect);dialog.append(head,stage);
   document.body.append(dialog);img.src=art[page.image];mountPaper(img);img.alt=page.caption||'原图';img.draggable=false;display();dialog.showModal();
 }
 function inspectPicture(url,title,caption){
   const dialog=make('dialog',null,'wd-imageView'),head=make('section'),dismiss=button('关闭',()=>dialog.close()),pic=make('img'),frame=make('div');
   const fit=button('按原尺寸看',()=>{
    const actual=frame.classList.toggle('actual');fit.textContent=actual?'看全图':'按原尺寸看';
    fit.setAttribute('aria-pressed',String(actual));frame.scrollLeft=frame.scrollTop=0
   });
   fit.setAttribute('aria-pressed','false');head.append(make('strong',title),fit,dismiss);
   pic.alt=caption;pic.src=url;mountPaper(pic);frame.append(pic);
   dialog.append(head,frame,make('p',caption));dialog.setAttribute('aria-label','核对图片');
   dialog.addEventListener('keydown',e=>e.stopPropagation());
   for(const k of ['click','touchstart','touchend'])dialog.addEventListener(k,e=>e.stopPropagation());
   dialog.onclose=()=>dialog.remove();document.body.append(dialog);dialog.showModal();dismiss.focus()
 }
 function pictureNote(path,message,error=false){
   const target=[...$('panelBody').querySelectorAll('[data-img]')].find(n=>n.dataset.img===path);
   if(!target)return;
   const box=target.closest('.pb-img'),row=box.querySelector('.wd-picture-note');
   if(!row)return;
   row.textContent=message;row.dataset.error=String(error);row.hidden=false;
   if(error)row.setAttribute('role','alert');else row.setAttribute('role','status');
   const rect=box.getBoundingClientRect();
   const area=$('panel').getBoundingClientRect();
   if(rect.bottom>area.bottom||rect.top<area.top)box.scrollIntoView({block:'nearest',behavior:'instant'});
   return true
 }
 function arrangePictures(data,step,host){
   for(const block of host.querySelectorAll('.pb-img')){
    const btn=block.querySelector('button[data-img]'),path=btn.dataset.img,target=read(data,path),group=block.querySelector('div'),img=block.querySelector('img');
    const kind=path.split('.'),n=Number(kind[1]),row=Number.isInteger(n)?data[kind[0]][n]:data;
    const dark=scheme()==='dark',slot=target?.slot,paired=!slot&&target&&typeof target==='object';
    const ref=paired?target[scheme()]:target,url=slot?'':art[ref],legend=group.querySelector('b'),label=group.querySelector('span');
    const part=kind[0]==='paragraphs'?'第 '+(n+1)+' 段':kind[0]==='images'?'第 '+(n+1)+' 张':kind[0]==='items'?'第 '+(n+1)+' 位':data.mode==='evidence'?'核对原图':data.mode==='cover'?'封面图片':'本页图片';
    const describe=row.caption||row.alt||row.name||'';
    const scope=paired?(dark?'仅深色版':'仅浅色版'):'深浅共用';
    legend.textContent=slot?slot:part;
    if(!slot&&describe)group.insertBefore(make('small',describe),label);
    if(Number.isInteger(n)&&['images','paragraphs'].includes(kind[0])){
      block.dataset.shown=String(step===n);
      if(step!==n){const go=button('看这一步',()=>stepTo(n));go.className='wd-inspect';group.append(go)}
    }
    label.textContent=slot?part+' · 待补图':scope;
    btn.textContent=slot?'补图':'换图';
    btn.setAttribute('aria-label',(slot?'补入 '+slot:'替换'+part+' · '+scope));
    if(url){
     const name=String(ref).split('/').at(-1).replace(/^\d{10,}-/,'');
     img.alt=describe||part;img.decoding='async';
     const original=button('',()=>inspectPicture(url,part+'　·　'+scope,name+'　'+img.naturalWidth+' × '+img.naturalHeight));
     original.className='wd-photo-link';
     original.setAttribute('aria-label','看原图 · '+part);img.replaceWith(original);original.append(img);
     const size=()=>{
       mountPaper(img);
       const m=url.split(',',1)[0].split('/')[1]?.split(';')[0]?.toUpperCase()||'';
       const bytes=3*(url.length-url.indexOf(',')-1)/4-(url.endsWith('==')?2:url.endsWith('=')?1:0);
       const weight=bytes<1048576?Math.ceil(bytes/1024)+' KB':(bytes/1048576).toFixed(1)+' MB';
       label.textContent=scope+(data.focus&&path==='image'?' · 已标记':'')+'\n'+img.naturalWidth+' × '+img.naturalHeight+' · '+m+' · '+weight;
       original.title='点开看原图：'+name;original.append(make('i','查看原图'))
     };
     img.onerror=()=>{label.textContent='未能显示，需重新配图'};
     if(img.complete&&img.naturalWidth)size();else img.onload=size
    }else{
     img.removeAttribute('src');img.replaceWith(make('strong',slot?'待补':'未载入','wd-blank-pic'))
    }
    const note=make('p','','wd-picture-note');note.hidden=true;block.append(note)
   }
 }

 return {panel,observe,bookmark,download,apply,pictureNote,refreshPhrases}
}
// Scale the actual WebGL stage to the available preview. Do not squeeze
// it to a single pixel when the two desktop rails cannot both fit.
function winterEditRect(active,w,h){
 const body=document.body,compact=active&&w<=1160,stacked=compact&&w<700;
 body.dataset.workarea=compact?(stacked?'column':'split'):'desktop';
 if(!compact)return {left:active?220:0,right:active?520:0,top:active?72:0,bottom:0};
 const bar=54,row=46,top=bar+row;
 const right=stacked?0:Math.max(360,Math.min(460,Math.round(w*.44)));
 const preview=stacked?Math.min(Math.ceil(w*9/16),Math.max(0,Math.floor(h*.295)),Math.max(0,h-top-220)):0;
 body.style.setProperty('--wd-panel',right+'px');body.style.setProperty('--wd-trial',preview+'px');
 body.dataset.trial=stacked&&preview<65?'off':'on';
 return {left:0,right,top,bottom:stacked?Math.max(0,h-top-Math.max(1,preview)):0}
}
