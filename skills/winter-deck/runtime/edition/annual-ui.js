// Offline workbench. annualBrief() is the only importer. The page list
// reflects the validated result; it never writes inferred copy to a field.
let currentInput=null,pending=false,deskRevision=0,returnPage='';
addEventListener('beforeunload',e=>{if(pending){e.preventDefault();e.returnValue=''}});
function openAnnual(data){
 const revision=++deskRevision;
 const blank={format:'winter-annual/v1',title:'',subtitle:'',role:'',period:'',outline:'',venue:'review',example:false};
 const d=data||blank,c=d.comparison,groups=c?.groups;
 disconnect();
 root.dataset.mode='work';
 document.title='汇报底稿 · Winter Deck';
 const field=(name,label,value='',hint='',rows=0)=>'<label class="afield"><span>'+label+'</span>'+(rows||/[\r\n]/.test(value)?
   '<textarea name="'+name+'" rows="'+(rows||2)+'" placeholder="'+esc(hint)+'">\n'+esc(value)+'</textarea>':
   '<input name="'+name+'" type="text" value="'+esc(value)+'" placeholder="'+esc(hint)+'">')+'</label>';
 const col=(g,j)=>'<div class="group">'+field('label'+j,'第 '+j+' 组',g?.label,'组名')+
    field('values'+j,'逐笔数值',g?.values.join('，'),'一行一笔，或逗号分隔',3)+'<output id="subtotal'+j+'"></output></div>';
 const caption=d.example?'模拟示例':'自己的底稿';
 const seats=annual.map((v,i)=>'<button data-example="'+i+'" aria-pressed="'+String(d===v)+'">'+esc(v.role)+'</button>').join('');
 root.innerHTML='<div class="bar">'+logo('汇报试讲台')+'<div class="headActions"><button id="loadOwn">打开底稿</button><input hidden type="file" id="annualFile" accept=".json,.txt,.md"><button id="fresh">用我的内容</button></div></div>'+
   '<section class="worktop"><div><h1>汇报底稿</h1><p>先看原文分成了哪几页，再用同一页试讲三种风格。</p></div>'+
   '<nav class="examples" aria-label="切换示例"><small>试用示例</small>'+seats+'</nav></section>'+
   '<div id="annualForm"><div class="deskSpread"><div class="paper-entry"><section class="attributes">'+
   '<div class="ahead"><b>封面</b><div class="venues" aria-label="演讲场合"><button data-venue="review">正式述职</button><button data-venue="stage">年会大屏</button></div></div>'+
   '<p id="venueHelp" class="help"></p>'+
   field('title','汇报标题',d.title,'如：退回来的货，什么时候能卖？',2)+
   '<div class="apair">'+field('role','团队或岗位',d.role,'如：仓配组')+field('period','时间范围',d.period,'如：2026 年上半年')+'</div>'+
   '<details id="moreCover"><summary>副题和封面讲稿 <small>选填</small></summary>'+
   field('subtitle','副题',d.subtitle,'留空时显示时间范围',2)+field('notes','封面讲稿',d.notes,'打开讲稿时，听众也会看到。',3)+'</details></section>'+
   '<section class="manuscript"><div class="ahead"><b>汇报大纲</b><button id="textOnly" class="minor">只存原文 TXT ↓</button></div>'+
   field('outline','空一行换段。每段第一行做标题，下面放原话。',d.outline,'交班时少问一次\\n原来：接班的人从头翻聊天记录。\\n现在：在工单上写清下一步。\\n依据：试用组的交接单上有接手记录。\\n\\n下月先查电话转接'.replaceAll('\\n','\n'),10)+
   '<p class="help">写“原来：”“现在：”两行可以前后对照，“依据：”可选。没有数字也能做。</p></section>'+
   '<details id="compareInputs" '+(c?'open':'')+'><summary>比较两组记录 <small>选填</small></summary>'+
   '<p class="help">只比较同一范围里互不重叠、可以相加的两组记录。只有合计数时请写普通段落，不用补造明细。</p>'+
   '<div class="chartActions"><button class="minor" id="addChart">在当前段后加一页对比</button><button class="minor" id="noChart">移除对比</button></div>'+
   '<div class="apair">'+col(groups?.[0],1)+col(groups?.[1],2)+'</div>'+
   '<p class="help">每笔只填一个非负整数。可粘贴一列；逗号会分成多笔，不用千位符。空格或缺项不能当作 0。</p>'+
   '<div class="units">'+field('counter','计数单位',c?.counter,'如：个渠道')+field('measure','合计指标',c?.measure,'如：退货量')+field('unit','指标单位',c?.unit,'如：箱')+'</div>'+

   field('scope','统计范围与限制',c?.scope,'如：只算已关单记录',2)+field('source','记录来源',c?.source,'填写台账和统计方法',2)+
   '<section id="chartHead" aria-label="放映时的标题"></section>'+
   '<details id="bindings"><summary>改写两步标题</summary><p class="help">可以直接写原话。写死的数字不会随记录更新，请在试讲前复核。</p>'+
   field('headline','第 1 步 · 先讲数量',c?.title,'只写一句短标题',2)+
   field('result','第 2 步 · 再讲合计',c?.result,'这两组合计相差多少？',2)+
   '<button class="minor" id="bindAgain">按两组记录自动写标题</button>'+
   '<p class="help">想保留自己的句式：用 {{count}} 代替总笔数，{{a}}、{{b}} 代替各组笔数；{{comparison}} 写出合计差异。还可以用 {{versus}} 和 {{relation}} 表示“比／和”“多／少／一样多”。</p></details></details>'+
   '<div id="restore" hidden>移除了本页对比。<button class="minor">撤回移除</button></div></div>'+
   '<aside class="proof-index"><div class="ahead"><b>核对页序</b><span id="counts" aria-live="polite"></span></div>'+
   '<p id="pageGuide" class="help"></p><div id="pageIndex"></div><div id="sampleLines"></div></aside></div>'+
   '<section id="checkAnnual" role="region" aria-label="核对统计" hidden></section>'+
   '<p role="alert" id="annualError" hidden></p>'+
   '<div class="aactions"><p id="workState" aria-live="polite"></p><button id="saveRaw">下载工作底稿 ↓</button><button id="try" class="primary">看三套样张 →</button></div></div>';
 const box=$('#annualForm'),input=k=>box.querySelector('[name="'+k+'"]'),v=k=>input(k).value;
 const errorNode=$('#annualError'),view=$('#pageIndex'),info=$('#sampleLines'),stats=$('#counts'),toggle=$('#compareInputs');
 let venue=d.venue,approved=null,trialPage='',selected=d===currentInput?returnPage:'',pause=0,loadKey=0,revisionNo=0,saved=false;
 function parse(k){
  const rows=v('values'+k).replace(/\n$/u,'');
  if(rows.includes('\t'))throw Error('第 '+k+' 组一次只粘贴一列数值，不要带表头或其他列。');
  const a=rows.split(/[,，、\n]/).map(s=>s.trim());
  if(!a.every(s=>/^(0|[1-9]\d*)$/.test(s)))throw Error('第 '+k+' 组请填逐笔非负整数，不能留空行或空项，不使用千位符。');
  if(a.length>48||a.some(s=>!Number.isSafeInteger(+s)||+s>999999999))throw Error('第 '+k+' 组最多 48 笔，每笔不超过 999999999。');
  return {label:v('label'+k),values:a.map(Number)}
 }
 function collect(){
  const item={format:'winter-annual/v1',example:d.example,venue,title:v('title'),role:v('role'),period:v('period'),outline:v('outline')};
  if(v('subtitle'))item.subtitle=v('subtitle');if(v('notes'))item.notes=v('notes');
  if(/^[ \t]*\[对比\][ \t]*$/m.test(v('outline'))||[...toggle.querySelectorAll('input,textarea')].some(el=>el.value.trim())){
    item.comparison={title:v('headline'),result:v('result'),measure:v('measure'),counter:v('counter'),unit:v('unit'),scope:v('scope'),source:v('source'),groups:[parse(1),parse(2)]};
  }
  const brief=annualBrief(item),plan=validate(brief,makers);
  return {item,plan,entry:{brief,attachments:{},count:plan.beats.length}}
 }
 // Reopening an arbitrary JSON file is never approval. Only the exact
 // locally reviewed form or one of the untouched examples is trusted.
 const signature=({venue,...values})=>JSON.stringify(values);
 const trusted=c&&(annual.includes(d)||currentInput===d)?signature(collect().item):null;
 const clear=()=>{
   if(!box.contains(errorNode))box.append(errorNode);
   errorNode.textContent='';errorNode.hidden=true;
   box.querySelectorAll('[aria-invalid]').forEach(x=>{x.removeAttribute('aria-invalid');x.removeAttribute('aria-describedby')})
 };
 const status=()=>{
   $('#workState').textContent=caption+' · '+(pending?'有改动，未另存':saved?'已请求下载底稿':d.example?'试用数据，不是实际业绩':'仅在本机处理')
 };
 const sheetNumber=s=>s.replace(/^正文第 (\d+) 页/u,(_,n)=>'整稿第 '+(+n+1)+' 页');
 const dataLimits={counter:5,measure:12,unit:6,scope:64,source:1400,label1:32,label2:32,headline:62,result:80};
 const wrong=k=>!v(k).trim()||[...v(k)].length>dataLimits[k];
 const where=m=>{
   if(/数量标题|结果标题/.test(m))return wrong('headline')?'headline':'result';
   if(/标题过长/.test(m)&&wrong('headline')&&v('headline'))return 'headline';
   if(/补齐统计范围/.test(m)){
    for(const k of ['counter','measure','unit','scope','source'])if(wrong(k))return k
   }
   if(/填写名称|组名/.test(m))return wrong('label1')?'label1':'label2';
   if(/读数/.test(m))return /[{}]/.test(v('headline'))&&(!/[{}]/.test(v('result'))||m.includes('无此读数')&&v('headline').includes(m.split(' ').at(-1)))?'headline':'result';
   const group=m.match(/第\s*([12])\s*组/);
   if(group)return 'values'+group[1];
   if(/封面标题|^标题须为/.test(m))return 'title';
   if(/岗位|团队/.test(m))return 'role';
   if(/时间范围/.test(m))return 'period';
   if(/副标/.test(m))return 'subtitle';
   if(/讲稿|备注/.test(m))return 'notes';
   if(/这段限定须与对比同屏/.test(m))return 'outline';
   if(/来源|口径/.test(m)&&/对比|统计|指标/.test(m))return 'scope';
   if(/每笔|分组/.test(m))return 'values1';
   return 'outline'
 };
 function explain(message){
   const key=where(message),location=sheetNumber(message).match(/^整稿第 \d+ 页：/u)?.[0]||'';
   if(dataLimits[key]&&wrong(key)&&/补齐统计范围|每组填写名称|需要数量标题|标题过长/.test(message)){
    const label=input(key).closest('.afield').querySelector('span').textContent;
    return location+(!v(key).trim()?'请填写'+label+'。':label+'不能超过 '+dataLimits[key]+' 字。')
   }
   return sheetNumber(message)
 }
 const error=(e,importing=false)=>{
  clear();const message=e.message||String(e);
  errorNode.textContent=importing?sheetNumber(message):explain(message);errorNode.hidden=false;
  if(importing){
    root.querySelector('.bar').after(errorNode);$('#loadOwn').focus({preventScroll:true})
  }else{
    $('#pageGuide').textContent='修正标出的内容后，页序会自动更新。';
    $('#chartHead').replaceChildren();view.replaceChildren();info.replaceChildren();stats.textContent='';
    const el=input(where(message));for(let p=el.parentElement;p&&p!==box;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
    el.setAttribute('aria-invalid','true');el.setAttribute('aria-describedby','annualError');el.closest('.afield').append(errorNode);
    el.focus({preventScroll:true})
  }
  errorNode.scrollIntoView({block:'center',behavior:'instant'})
 };

 function showOrder(){
  if(revision!==deskRevision)return;
  status();
  for(const k of [1,2]){
    const out=$('#subtotal'+k),unit=v('unit');
    try{
      const group=parse(k);
      out.textContent=group.values.length+' 笔，合计 '+group.values.reduce((a,b)=>a+b,0).toLocaleString('en-US')+(unit?' '+unit:'')
    }catch{out.textContent=v('values'+k)?'请核对逐笔数值':'未填记录'}
  }
  const preview=$('#chartHead');
  preview.replaceChildren();
  let report;
  try{report=collect()}catch(e){
   view.replaceChildren();info.replaceChildren();stats.textContent='';
   const gaps=[['title','标题'],['role','团队或岗位'],['period','时间范围'],['outline','大纲']].filter(([k])=>!v(k).trim()).map(t=>t[1]);
   $('#pageGuide').textContent=box.querySelector('[aria-invalid=true]')?'修正标出的内容后，页序会自动更新。':gaps.length?'补齐'+gaps.join('、')+'后，这里会按原文列出每一页。':explain(e.message);
   return
  }
  const {plan}=report,bookPages=plan.pages;
  const chart=bookPages.find(p=>p.type==='contribution');
  if(chart)preview.innerHTML='<small>第 1 步 · 数量</small><p>'+esc(chart.title)+'</p><small>第 2 步 · 合计</small><p>'+esc(chart.result)+'</p>';
  stats.textContent=bookPages.length+' 页 · '+plan.beats.length+' 步';
  $('#pageGuide').textContent='点页名核对原话。标了“对比”的页面会分步展示。';
  const kind=p=>({cover:'封面',statement:'原文',contribution:'数据对比',change:'前后对比'})[p.type];
  const rows=(page,i)=>{
    const state=selected===page.id;
    return '<button type="button" data-page-key="'+esc(page.id)+'" aria-pressed="'+state+'"><i>'+padPage(i+1)+'</i><span>'+esc(heading(page))+'</span><small>'+kind(page)+'</small></button>'
  };
  const enabled=bookPages.some(p=>p.id===selected);if(!enabled)selected='';
  view.innerHTML=bookPages.map(rows).join('');
  function reveal(id,scroll){
    selected=id;
    const page=bookPages.find(p=>p.id===id);
    const group=(a,b)=>b?'<div class="sampleLine"><small>'+esc(a)+'</small><p>'+esc(b)+'</p></div>':'';
    for(const n of view.querySelectorAll('button'))n.setAttribute('aria-pressed',String(n.dataset.pageKey===id));
    if(!page){info.replaceChildren();return}
    let html='';
    if(page.type==='cover')html=group('副题',report.entry.brief.subtitle);
    else if(page.type==='statement')html=page.body?group('原文',page.body):'<p>原文只有这一句。</p>';
    else if(page.type==='change')html=group('原来',page.before)+group('现在',page.after)+group('依据',page.evidence);
    else if(page.type==='contribution'){
      html=group('结果',page.result)+page.strips.map(t=>group(t.label,t.values.length+' '+page.data.counter+'，'+t.sum.toLocaleString('en-US')+' '+page.data.unit)).join('')+group('范围',page.data.scope)+group('来源',page.data.source)
    }
    info.innerHTML='<div class="previewHead"><b>'+padPage(bookPages.indexOf(page)+1)+'　'+esc(heading(page))+'</b><button type="button" class="minor" id="unpick">收起</button></div>'+html+'<button type="button" class="trialHere" id="tryHere">用这页试讲 →</button>';
    $('#unpick').onclick=()=>reveal('',false);$('#tryHere').onclick=()=>trial(page.id);
    if(scroll)info.scrollIntoView({behavior:'instant',block:'nearest'})
  }
  for(const n of view.querySelectorAll('button'))n.onclick=()=>reveal(selected===n.dataset.pageKey?'':n.dataset.pageKey,true);
  reveal(selected,false)
 }
 const markChanged=()=>{
   pending=true;saved=false;revisionNo++;clear();
   if(removed&&removed.revision!==undefined){removed=null;$('#restore').hidden=true}
   $('#checkAnnual').hidden=true;
   $('#try').textContent='看三套样张 →';$('#try').disabled=false;approved=null;trialPage='';status();
   clearTimeout(pause);pause=setTimeout(showOrder,135)
 };
 function chooseVenue(x){
   venue=x;for(const el of box.querySelectorAll('[data-venue]'))el.setAttribute('aria-pressed',String(el.dataset.venue===x));
   $('#venueHelp').textContent=x==='stage'?'大屏优先放大正文。长段落按原句分页，限定跟着结论。':'保留原话和依据。核对范围、单位后再放映。'
 }
 chooseVenue(venue);
 box.querySelectorAll('[data-venue]').forEach(el=>el.onclick=()=>{if(el.dataset.venue!==venue){chooseVenue(el.dataset.venue);markChanged();showOrder()}});
 const discard=()=>!pending||confirm('底稿还有修改没有另存。确认放弃这些修改，换一份内容吗？');
 root.querySelectorAll('[data-example]').forEach(el=>el.onclick=()=>{if(discard()){pending=false;openAnnual(annual[+el.dataset.example])}});
 $('#fresh').onclick=()=>{if(discard()){pending=false;openAnnual(null);$('textarea[name=title]').focus({preventScroll:true})}};
 const bind=()=>{input('headline').value='共 {{count}} {{counter}}';input('result').value='{{comparison}}';markChanged()};
 $('#bindAgain').onclick=()=>{
  if((!v('headline').trim()&&!v('result').trim())||confirm('用自动标题替换这两行？其他内容不变。')){bind();showOrder();$('#chartHead').scrollIntoView({block:'center'})}
 };
 $('#addChart').onclick=()=>{
   const t=input('outline');
   if(!/^[ \t]*\[对比\][ \t]*$/m.test(t.value)){
     // Do not break a sentence in half, or delete the user's text selection.
     const next=/\n[ \t]*\n/.exec(t.value.slice(t.selectionEnd)),at=next?t.selectionEnd+next.index:t.value.length;
     t.setRangeText((at?'\n\n':'')+'[对比]',at,at,'end');
     markChanged()
   }
   if(!v('headline')&&!v('result'))bind();
   input('label1').focus()
 };
 let removed=null;
 $('#noChart').onclick=()=>{
   if(!/^[ \t]*\[对比\][ \t]*$/m.test(v('outline'))&&![...toggle.querySelectorAll('[name]')].some(el=>el.value))return;
   const data=Array.from(toggle.querySelectorAll('[name]'),el=>[el.name,el.value]);
   removed={text:v('outline'),data};
   input('outline').value=v('outline').replace(/(?:\n[ \t]*\n|^)[ \t]*\[对比\][ \t]*(?=\n|$)/g,'');
   toggle.querySelectorAll('textarea,input').forEach(el=>el.value='');
   toggle.open=false;markChanged();$('#restore').hidden=false;removed.revision=revisionNo;
   $('#restore').scrollIntoView({block:'nearest'})
 };
 $('#restore button').onclick=()=>{
   if(!removed||removed.revision!==revisionNo){$('#restore').hidden=true;return}
   for(const [k,s]of removed.data)input(k).value=s;
   input('outline').value=removed.text;removed=null;toggle.open=true;
   $('#restore').hidden=true;markChanged()
 };
 box.oninput=e=>{
   if(e.target.id==='checkedAnnual')return;
   if(removed){removed=null;$('#restore').hidden=true}
   markChanged()
 };
 $('#loadOwn').onclick=()=>$('#annualFile').click();
 $('#annualFile').onchange=async e=>{
   const el=e.target,f=el.files[0],request=++loadKey;if(!f)return;
   try{
     if(f.size>2*1024*1024)throw Error('工作底稿须在 2 MiB 以内。原稿还在。');
     if(!/\.(json|txt|md)$/i.test(f.name))throw Error('请打开 TXT、MD 或工作底稿 JSON。原稿还在。');
     let str;
     try{str=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer())}catch{throw Error('请把原文件另存为 UTF-8 纯文本，再导入。')}
     if(request!==loadKey||revision!==deskRevision||!el.isConnected)return;
     if(!str.trim()||str.includes('\0'))throw Error('没有读到可用文字。请另存为 UTF-8 文本，原稿还在。');
     const json=/\.json$/i.test(f.name);
     const item=json?JSON.parse(str):{...blank,outline:str};
     if(json){
       if(item?.format==='winter-edition/v2')throw Error('这是演示简报，不是工作底稿。请在普通选样台点「导入简报」。当前底稿未替换。');
       validate(annualBrief(item),makers)
     }
     if(discard()){pending=false;openAnnual(item)}
   }catch(err){
     if(request===loadKey&&revision===deskRevision&&el.isConnected)error(err instanceof SyntaxError?Error('没有读完整这份 JSON。请重新选择下载的工作底稿，当前内容还在。'):err,true)
   }finally{el.value=''}
 };
 $('#saveRaw').onclick=()=>{
  try{
   const {item}=collect();downloadBrief(item,'工作底稿');pending=false;saved=true;clear();status()
  }catch(e){error(e)}
 };
 $('#textOnly').onclick=()=>{
   if(!v('outline').trim()){error(Error('大纲里还没有可另存的文字。'));return}
   storeFile(fileStem(v('title')||'汇报')+'-大纲.txt',v('outline'),'text/plain');
   $('#workState').textContent='已请求下载大纲原文，不含封面和逐笔数据。'
 };
 function reviewNumbers(report,first){
   const {item,plan}=report;
   if(!item.comparison)return true;
   const signatureNow=signature(item);
   if(signatureNow===trusted)return true;
   if(signatureNow===approved&&$('#checkedAnnual')?.checked)return true;
   const out=$('#checkAnnual'),page=plan.pages.find(p=>p.type==='contribution');
   const fmt=n=>n.toLocaleString('en-US'),u=page.data.unit,count=page.data.counter;
   const rows=page.strips.map(g=>'<tr><th scope="row">'+esc(g.label)+'</th><td>'+g.values.length+' '+esc(count)+'</td><td>'+fmt(g.sum)+' '+esc(u)+'</td></tr>').join('');
   const [a,b]=page.strips;
   const diff=Math.abs(a.sum-b.sum),delta=diff?fmt(diff)+' '+u:'';
   const comparison=a.sum===b.sum?'两组一样多':(a.label.length+b.label.length<=18?a.label+'比'+b.label+(a.sum>b.sum?'多':'少')+' '+delta:'两组合计相差 '+delta);
   out.innerHTML='<div class="numberIntro"><p>'+esc(item.period)+'　/　'+esc(item.title)+'</p><h2>核对两组记录</h2></div>'+
    '<div class="numberBody"><div><b>'+esc(page.title)+'</b><table><thead><tr><th>分组</th><th>数量</th><th>'+esc(page.data.measure)+'</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    (page.result===comparison||page.result===page.totals.comparison?'':'<p>'+esc(page.result)+'</p>')+'<strong>'+esc(comparison)+'</strong></div>'+
    '<dl><dt>范围</dt><dd>'+esc(page.data.scope)+'</dd><dt>来源</dt><dd>'+esc(page.data.source)+'</dd></dl></div>'+
    '<div class="approve"><label><input type="checkbox" id="checkedAnnual">已核对两组没有重叠，时间、标题、来源和逐笔记录一致。</label></div>';
   approved=signatureNow;trialPage=first;out.hidden=false;$('#try').textContent='核对后试讲 →';
   // Move past the two-column spread first. The sticky list and footer
   // must never float over the figures or the confirmation control.
   out.scrollIntoView({block:'start',behavior:'instant'});
   const check=$('#checkedAnnual'),send=$('#try');
   check.focus({preventScroll:true});send.disabled=true;
   check.onchange=()=>{
     send.disabled=!check.checked;
     send.textContent=check.checked?'看三套样张 →':'核对后试讲 →'
   };
   if(out.offsetHeight<innerHeight-50&&send.getBoundingClientRect().bottom>innerHeight-18)send.scrollIntoView({block:'end',behavior:'instant'});
   return false
 }
 function trial(use=''){
  try{
    clear();const report=collect();if(!reviewNumbers(report,use))return;
    currentInput=report.item;returnPage=use;
    books.splice(0,books.length,report.entry);index=0;
    clearTimeout(pause);
    home(use==='cover'?'':use,use==='cover'?0:1);window.scrollTo(0,0)
  }catch(e){error(e)}
 }
 $('#try').onclick=()=>trial(trialPage);
 showOrder();window.scrollTo(0,0)
}
if(annual)openAnnual(annual[0]);else home();
