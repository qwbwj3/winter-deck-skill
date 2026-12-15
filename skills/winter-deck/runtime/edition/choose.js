// A representative proof only. Picking another page changes the sample,
// not the manuscript; no presentation is locked until an explicit choice.
const root=document.getElementById('desk'),viewer=document.getElementById('viewer'),$=s=>document.querySelector(s);
const {kit,books,catalog,annual}=JSON.parse(document.getElementById('proof-kit').textContent);
const directions=Object.entries(kit.directions),esc=x=>String(x??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
let index=0,proofSet,targets=[],tab=0,observations=[],current=null,dirty=false,locked=false,chosen=null;
const book=()=>books[index],send=(f,msg)=>f?.contentWindow?.postMessage(msg,'*');
const padPage=n=>String(n).padStart(2,'0'),heading=p=>p?.title||p?.data?.title||p?.kicker||'正文';
const neat=s=>String(s).replace(/\r?\n/g,' ');
const logo=label=>'<div class="logo"><svg aria-hidden="true" width="29" height="21" viewBox="0 0 33 24"><path d="M1 22L8 2H14L7 22ZM11 22L18 2H24L17 22ZM21 22L28 2H33L27 22Z" fill="currentColor"/></svg>Winter Deck <small>'+esc(label)+'</small></div>';
const disconnect=()=>{observations.forEach(x=>x.disconnect());observations=[]};
const fileStem=x=>String(x).replace(/[\\/:*?"<>|\n\r\u0000-\u001f]/g,'').trim().slice(0,65)||'Winter Deck';
const warn=e=>{const target=$('#alert');if(!target)return;target.textContent=e?.message||String(e||'');if(e){target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'})}};
let fullPlan,previewBody='',pinned='',pendingOuter=null,unapplied=false,timer=0,requestId=0,selectionId=0;
function snippet(src,focus=''){
  const b=src.brief,pages=b.pages,hero=b.cover||pages.find(x=>x.type==='study')?.id;
  const body=pages.find(x=>x.id===focus)||pages.find(x=>x.id===b.entry)||pages.find(x=>x.id===hero)||pages.find(x=>x.type==='cover-space')||pages.find(x=>x.type==='contribution')||pages.find(x=>x.type==='change')||pages.find(x=>x.type==='exhibit')||pages[0];
  const end=pages.slice().reverse().find(x=>x.type==='decide'||x.type==='statement');
  const ids=new Set();
  // Include the origin of a receipt or quoted result, not a manufactured
  // standalone page with its dependencies severed.
  function add(id){
    if(!id||ids.has(id))return;
    const row=pages.find(x=>x.id===id);if(!row)return;
    ids.add(id);if(row.from)add(row.from)
  }
  add(body.id);add(hero);add(b.entry);add(end?.id);
  const pair=pages.find(x=>x.type==='change');
  if(!focus||b.venue)add(pair?.id);
  // The artwork printed on the first page is itself an excerpt. When a
  // later page is requested, keep the actual source of that excerpt.
  const space=pages.find(x=>x.type==='cover-space');
  if(!hero)add(space?.id);
  if(!hero&&!space){
    const note=b.venue&&pages.find(x=>x.type==='change'&&[...x.before].length<=46&&x.before.split('\n').length<=3);
    add(note?note.id:pages[0].id)
  }
  const part={brief:{...b,pages:pages.filter(x=>ids.has(x.id))},attachments:Object.fromEntries(Object.entries(src.attachments||{}).filter(([id])=>ids.has(id)))};
  delete part.brief.direction;
  const plan=validate(part.brief,makers);
  const goal=(p,step=0)=>plan.beats.findIndex(b=>b.id===p.id&&b.step===step);
  let choices=[['封面',0],['内容页',goal(body,Math.min(1,plan.pagesById.get(body.id).count-1))]];
  if(body.type==='cover-space')choices=[['封面',0],...plan.pagesById.get(body.id).collection.steps.map((v,i)=>[v,goal(body,i)])];
  if(body.type==='contribution')choices=[['封面',0],['数量',goal(body,0)],['结果',goal(body,1)]];
  if(body.type==='change')choices=[['封面',0],['改动前',goal(body,0)],['前后对比',goal(body,1)]];
  if(focus){
    // When the author chooses a particular page, compare every beat, not
    // just the poster shot picked for the initial tour.
    const names=body.type==='study'?plan.models.get(body.id).stops.map(x=>x.label):
      body.type==='exhibit'?insetNames(body):body.type==='decide'?body.items.map(x=>x.head):
      body.type==='receipt'?['只看一段','恢复全程']:body.type==='change'?['改动前','前后对比']:[];
    if(names.length)choices=[['封面',0],...names.map((name,i)=>[name,goal(body,i)])]
  }
  if(!focus&&pair&&pair.id!==body.id)choices.push(['前后对比',goal(pair,1)]);
  if(!focus&&end&&end.id!==body.id)choices.push([end===pages.at(-1)?'结尾页':'判断页',goal(end,plan.pagesById.get(end.id).count-1)]);
  if(choices.some(t=>t[1]<0))throw Error('找不到对应页，请检查简报里引用的原页。');
  return {...part,plan,choices,body:body.id}
}
function sampleKit(s){
 const order=s.plan.pages.map(p=>fullPlan.pages.findIndex(t=>t.id===p.id)+1);
 if(order.some(x=>!x))throw Error('试讲页与原稿不匹配，请重新打开简报。');
 return {...kit,player:'const originalBookPages='+JSON.stringify({order,total:fullPlan.pages.length})+';\n'+kit.player}
}
function card(id,d,i){
  return '<article class="candidate" data-id="'+id+'">'+
   '<div class="cardline"><h2>'+esc(d.name)+'</h2><span class="tints" aria-hidden="true"><i></i><i></i><i></i></span></div>'+
   '<button class="sample" data-enlarge="'+id+'" aria-label="放大'+esc(d.name)+'样张"><span class="sheet"></span></button>'+
   '<div class="caption"><b>'+esc(d.role)+'</b><p>'+esc(d.line)+'</p></div>'+
   '<div class="cardActions"><button data-enlarge="'+id+'">放大试讲 <span aria-hidden="true">↗</span></button><button data-use="'+id+'" class="primary" aria-label="选用'+esc(d.name)+'生成整稿">选用这套 <span aria-hidden="true">→</span></button></div></article>';
}
function fit(box,frame){
 const resize=()=>{const w=box.getBoundingClientRect().width;frame.style.transform='scale('+(w/1360)+')'};
 const observer=new ResizeObserver(resize);observer.observe(box);observations.push(observer);resize()
}
function showPage(plan,position){
 const beat=plan.beats[position],page=plan.pages[beat?.page];if(!page)return '';
 const n=fullPlan.pages.findIndex(x=>x.id===page.id)+1;
 if(page.type==='cover')return '整稿第 1 页　封面';
 const words=page.type==='contribution'&&beat.step?page.result:heading(page);
 return '整稿第 '+n+' 页'+(page.count>1?' · 第 '+(beat.step+1)+' 步':'')+'　'+neat(words)
}
function activate(which){
 if(!targets[which])return;
 tab=which;
 for(const el of root.querySelectorAll('.compare button[data-view]'))el.setAttribute('aria-pressed',String(+el.dataset.view===tab));
 const pos=targets[tab][1];
 const text=showPage(proofSet.plan,pos),split=text.indexOf('　'),number=document.createElement('span'),headline=document.createElement('b');
 number.textContent=split<0?text:text.slice(0,split+1);
 headline.textContent=split<0?'':text.slice(split+1);
 $('#currentPage').replaceChildren(number,headline);
 for(const frame of root.querySelectorAll('.sheet iframe'))send(frame,{wd:'navigate',position:pos,instant:true})
}
function setupSwipe(){
 const shelf=$('.shelf'),tabs=Array.from(root.querySelectorAll('[data-look]')),items=Array.from(shelf.querySelectorAll('.candidate'));
 let posted=0;
 const sync=()=>{
   posted=0;const a=shelf.getBoundingClientRect();
   const near=items.map(card=>Math.abs(card.getBoundingClientRect().left-a.left));
   const first=near.indexOf(Math.min(...near));
   tabs.forEach((t,i)=>t.setAttribute('aria-pressed',String(first===i)))
 };
 const move=i=>{shelf.scrollTo({left:Math.max(0,items[i].getBoundingClientRect().left-shelf.getBoundingClientRect().left+shelf.scrollLeft),behavior:'instant'});sync()};
 shelf.addEventListener('scroll',()=>{if(!posted)posted=requestAnimationFrame(sync)},{passive:true});
 tabs.forEach((t,i)=>t.onclick=()=>move(i));sync()
}
function changeProof(page='',initial=0){
 const src=book(),chosenProof=snippet(src,page);
 const proofKit=sampleKit(chosenProof);
 const pages=directions.map(([id])=>composeEdition(proofKit,chosenProof,id,true));
 disconnect();proofSet=chosenProof;targets=chosenProof.choices;tab=Math.min(initial,targets.length-1);previewBody=chosenProof.body;pinned=page;
 $('#proofPage').value=page;
 $('.compare').innerHTML=targets.map(([t],i)=>'<button type="button" data-view="'+i+'" aria-pressed="'+(i===tab)+'">'+esc(t)+'</button>').join('');
 for(const [i,[id,d]]of directions.entries()){
  const box=root.querySelector('[data-id="'+id+'"] .sheet'),f=document.createElement('iframe');
  f.title=d.name+'小样';f.setAttribute('sandbox','allow-scripts');f.tabIndex=-1;f.setAttribute('aria-hidden','true');
  f.onload=()=>{if(f.isConnected&&tab!==0)send(f,{wd:'navigate',position:targets[tab][1],instant:true})};
  f.srcdoc=pages[i];box.replaceChildren(f);fit(box,f)
 }
 activate(tab);warn('')
}
function home(which='',initial=0){
 const b=book().brief;
 fullPlan=validate(b,makers);document.title=neat(b.title)+' · 选样 · Winter Deck';
 root.dataset.mode='choose';
 const pick=books.length>1?'<div class="pick"><label for="topic">换一份简报</label><select id="topic">'+books.map(({brief:x},i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>'+esc(neat(x.title))+'</option>').join('')+'</select></div>':'';
 const options=fullPlan.pages.slice(1).map((page,i)=>'<option value="'+esc(page.id)+'">'+padPage(i+2)+'　'+esc(neat(heading(page)))+'</option>').join('');
 root.innerHTML='<div class="bar">'+logo('同题试讲')+'<div class="headActions">'+
  (annual?'<button id="backAnnual">← 修改工作底稿</button>':'')+(catalog?'<a href="annual.html">写汇报</a><a href="v2-pro/index.html">看组件</a>':'')+
  '<button id="bring" '+(annual?'hidden':'')+'>导入简报</button><input type="file" hidden accept=".json,application/json" id="file"></div></div>'+
  '<header class="intro"><div class="ident"><p class="byline">'+esc(b.folio)+'<span>整稿 '+fullPlan.pages.length+' 页</span></p><h1 class="'+(Array.from(b.title).length>25?'long':'')+'">'+esc(b.title)+'</h1></div>'+pick+'</header>'+
  '<p role="alert" id="alert"></p>'+
  '<section class="testbar" aria-label="指定试讲页"><div class="bar2"><div class="compare" aria-label="同步比较样张"></div><label class="sourcePick"><span>换一页试讲</span><select id="proofPage"><option value="">封面和代表页</option>'+options+'</select></label></div>'+
  '<div id="currentPage" aria-live="polite"></div></section>'+
  '<div class="look" aria-label="切换预览，不会选定风格">'+directions.map(([key,d])=>'<button data-look="'+key+'">'+esc(d.name)+'</button>').join('')+'</div>'+
  '<section class="shelf">'+directions.map(([id,d],i)=>card(id,d,i)).join('')+'</section>'+
  '<footer><span>选定后生成整稿。放大试讲时可用左右箭头翻看。</span><button id="json" class="quiet">下载这份简报 ↓</button></footer>';
 if(annual)$('#backAnnual').onclick=()=>openAnnual(currentInput);
 if($('#topic'))$('#topic').onchange=e=>{index=+e.target.value;selectionId++;home()};
 $('#bring').onclick=()=>$('#file').click();$('#file').onchange=loadFile;
 $('#json').onclick=()=>downloadBrief(book().brief);
 $('#proofPage').onchange=e=>{try{changeProof(e.target.value,1)}catch(err){e.target.value=pinned;warn(err)}};
 changeProof(which,initial);setupSwipe()
}

function storeFile(filename,body,mime){
 const link=document.createElement('a'),url=URL.createObjectURL(new Blob([body],{type:mime+';charset=utf-8'}));
 link.download=filename;link.href=url;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),45000)
}
function downloadBrief(brief,kind='简报'){
 storeFile(fileStem(brief.title)+'-'+kind+'.json',JSON.stringify(brief,null,2)+'\n','application/json')
}
async function loadFile(e){
 const src=e.target,file=src.files[0],mine=++selectionId;if(!file)return;
 try{
   if(file.size>(kit.space?24:2)*1024*1024)throw Error(kit.space?'作品展简报须小于 24 MiB。':'简报须小于 2 MiB。');
   let raw;
   try{raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}catch{throw Error('简报应为 UTF-8 编码的 JSON。原来的样张还在。')}
   const b=JSON.parse(raw);
   if(mine!==selectionId||!src.isConnected)return;
   if(!b||typeof b!=='object')throw Error('这不是简报。请选用从选样台下载的简报 JSON。');
   if(b.format==='winter-annual/v1')throw Error('这是汇报工作底稿。请在汇报试讲台点「打开底稿」，不要把底稿当成简报。');
   if(b.direction)throw Error('这份简报已经选定风格。要重选，请从原始底稿重新出样，或只在简报副本中移除 direction。');
   if(Array.isArray(b.pages)&&b.pages.some(p=>p?.type==='cover-space')&&!kit.space)throw Error('这里没有作品展播放器。请用随包的 cover-space.mjs samples 构建。');
   if(Array.isArray(b.pages)&&b.pages.some(p=>p?.type==='exhibit'))throw Error('这份简报含独立互动页。请用随包的 edition.mjs samples 出样，浏览器不载入外部脚本。');
   const plan=validate(b,makers),entry={brief:b,attachments:{},count:plan.beats.length};
   if(!Array.isArray(b.pages)||!b.pages.some(p=>p.type==='cover-space')){
    if(file.size>2*1024*1024)throw Error('普通简报须小于 2 MiB。');
   }else{
     if(typeof checkImportedCovers!=='function')throw Error('请从完整的作品展样章打开。');
     await checkImportedCovers(b)
   }
   if(mine!==selectionId||!src.isConnected)return;
   // Validate the representative page and the minimum set of source
   // records before replacing anything on the current desk.
   snippet(entry);
   const old=index;books.push(entry);index=books.length-1;
   try{home()}catch(err){books.pop();index=old;home();throw err}
 }catch(error){
   if(mine===selectionId)warn(error instanceof SyntaxError?'这份 JSON 没有读完整。请重新选择下载的简报文件，原来的样张还在。':error)
 }finally{src.value=''}
}
const screen=()=>viewer.querySelector('iframe');
function choiceNote(msg=''){
 const tip=$('#choice-alert');if(!tip)return;
 tip.textContent=msg;tip.hidden=!msg
}
function downloadChoice(kind){
 if(!chosen||!current||!locked||!['html','json'].includes(kind))return;
 try{
   const out=kind==='html'?composeEdition(kit,{brief:chosen,attachments:validate(chosen,makers).savedInsets(book().attachments)},current):JSON.stringify(chosen,null,2)+'\n';
   storeFile(fileStem(chosen.title)+'-'+current+'.'+kind,out,kind==='html'?'text/html':'application/json');
   choiceNote('已请求下载 '+(kind==='html'?'放映稿':'简报')+'。请在下载目录核对副本。')
 }catch(e){choiceNote(e.message)}
}
function closeWindow(){
 if(dirty&&!confirm('修改只在当前放映稿里，返回后不会写回底稿。请先核对已下载的副本。仍要返回选样吗？'))return;
 clearTimeout(timer);pendingOuter=null;
 viewer.close();viewer.replaceChildren();document.body.classList.remove('viewing');
 current=null;dirty=false;locked=false;chosen=null;unapplied=false;
}
function exitCheck(action){
 if(!viewer.open)return;
 if(!locked){if(action==='close')closeWindow();return}
 if(pendingOuter)return;
 const id=++requestId;pendingOuter={id,action};
 send(screen(),{wd:'check-choice',id,action});
 timer=setTimeout(()=>{
   if(pendingOuter?.id!==id)return;
   pendingOuter=null;
   choiceNote('还没有收到放映稿的确认。请先检查当前编辑内容，再试一次。');
   if(action==='close'&&confirm('放映稿没有响应。强制返回可能丢失还没保存的修改，仍然返回吗？')){dirty=false;closeWindow()}
 },4500)
}
// Only runs inside a live choice on this desk. Downloaded HTML uses the
// regular, self-contained player from kit, without an outer desk channel.
function choiceChannel(){
 if(window.parent===window||!location.href.startsWith('about:srcdoc'))return;
 const draft=flag=>window.parent.postMessage({wd:'choice-draft',changed:flag},'*');
 document.addEventListener('input',e=>{if(e.target.closest?.('#edit'))draft(true)},true);
 sheet.addEventListener('close',()=>draft(false));
 window.addEventListener('message',ev=>{
   if(ev.source!==window.parent||ev.data?.wd!=='check-choice')return;
   const {id,action}=ev.data;if(!Number.isSafeInteger(id)||!['close','html','json'].includes(action))return;
   const waiting=guardEditor(),message=!waiting&&action==='html'?diagramIssue():'';
   window.parent.postMessage({wd:'choice-ok',id,waiting,message},'*')
 });
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!sheet.open&&!e.defaultPrevented&&!e.isComposing)window.parent.postMessage({wd:'choice-return'},'*')
 })
}
function show(id,commit){
 if(!Object.hasOwn(kit.directions,id))return;
 const d=kit.directions[id],src=commit?book():proofSet;
 // Keep the exact export kit pristine, including on an inner "apply & save".
 const local=commit?{...kit,player:kit.player+'\n;('+choiceChannel.toString()+')();'}:sampleKit(proofSet);
 const html=composeEdition(local,src,id,!commit);
 clearTimeout(timer);pendingOuter=null;locked=commit;dirty=false;unapplied=false;current=id;chosen=commit?{...book().brief,direction:id}:null;
 const line=commit?'<button data-out="json" class="minor">简报 JSON ↓</button><button data-out="html" class="primary">另存 HTML ↓</button>':
   '<button id="use" class="primary" data-use="'+id+'">选用'+esc(d.name)+' →</button>';
 viewer.className=commit?'result':'demo';
 viewer.innerHTML='<div class="viewHead"><button id="return" aria-label="返回选样">← <span>返回选样</span></button><b>'+esc(d.name)+'<small>'+(commit?'已选定 · '+fullPlan.pages.length+' 页':'样张试讲')+'</small></b><div>'+line+'</div></div>'+
   '<p id="choice-alert" role="status" hidden></p><div class="viewStage"></div>'+
   (commit?'':'<div class="viewControl"><button id="left" aria-label="上一步">←</button><div><span id="progress" aria-live="polite">试讲</span><span id="sampleAt"></span></div><button id="right" aria-label="下一步">→</button></div>');
 if(!viewer.open)viewer.showModal();document.body.classList.add('viewing');
 const f=document.createElement('iframe');f.title=d.name+(commit?'放映稿':'试讲样张');f.setAttribute('sandbox',commit?'allow-scripts allow-downloads':'allow-scripts');f.setAttribute('allow','fullscreen');
 const initial=targets[tab][1];
 f.onload=()=>{if(screen()!==f)return;if(!commit)send(f,{wd:'navigate',position:initial,instant:true});f.focus()};
 f.srcdoc=html;viewer.querySelector('.viewStage').append(f);
 $('#return').onclick=()=>exitCheck('close');
 if(!commit){
   viewer.dataset.pos=String(initial);$('#left').onclick=()=>turn(-1);$('#right').onclick=()=>turn(1)
 }
}
function turn(offset){
 const end=proofSet.plan.beats.length-1,next=Math.min(end,Math.max(0,+viewer.dataset.pos+offset));
 viewer.dataset.pos=String(next);send(screen(),{wd:'navigate',position:next})
}
addEventListener('message',e=>{
 if(!viewer.open||!screen()||e.source!==screen().contentWindow)return;
 const msg=e.data;if(!msg||typeof msg!=='object')return;
 if(locked){
   if(msg.wd==='choice-draft'){unapplied=!!msg.changed;if(!unapplied)choiceNote();return}
   if(msg.wd==='choice-return'){exitCheck('close');return}
   if(msg.wd==='choice-ok'&&pendingOuter&&msg.id===pendingOuter.id){
     clearTimeout(timer);const {action}=pendingOuter;pendingOuter=null;
     unapplied=!!msg.waiting;
     if(msg.waiting){choiceNote('当前页还有未应用的修改。请在稿内应用，或明确放弃，再返回或下载。');screen().focus();return}
     if(msg.message){choiceNote(String(msg.message));return}
     if(action==='close')closeWindow();else downloadChoice(action);
     return
   }
   if(!['edited','edition-export'].includes(msg.wd))return;
   const draft=msg.brief;
   if(!draft||draft.direction!==current)return;
   try{validate(draft,makers)}catch(error){choiceNote(error.message);return}
   chosen=draft;unapplied=false;
   if(msg.wd==='edited'){dirty=true;choiceNote()}else downloadChoice(msg.kind);
   return
 }
 if(msg.wd!=='beat')return;
 const {position:pos,total}=msg;if(!Number.isInteger(pos)||total!==proofSet.plan.beats.length||pos<0||pos>=total)return;
 viewer.dataset.pos=String(pos);$('#progress').textContent='试讲 '+(pos+1)+' / '+total;
 const beat=proofSet.plan.beats[pos];const page=fullPlan.pages.findIndex(p=>p.id===beat.id);
 if(msg.folio!==page+1||msg.pages!==fullPlan.pages.length){choiceNote('样张页码与原稿不同。请返回选样，重新核对原页。');return}
 $('#sampleAt').textContent='来自整稿第 '+msg.folio+' 页';
 $('#left').disabled=pos===0;$('#right').disabled=pos===total-1;
});
addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const a=b.dataset;
 if(a.view!==undefined)activate(+a.view);
 if(a.enlarge)show(a.enlarge,false);
 if(a.use)show(a.use,true);
 if(a.out&&locked)exitCheck(a.out)
});
addEventListener('keydown',e=>{
 if(!viewer.open||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
 if(e.key==='Escape'){e.preventDefault();exitCheck('close');return}
 if(locked)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1)}
});
viewer.addEventListener('cancel',e=>{e.preventDefault();exitCheck('close')});
addEventListener('beforeunload',e=>{if(dirty||unapplied){e.preventDefault();e.returnValue=''}});
