// Runs in the same closure as play.js, including inside a sandboxed selector.
// Author text is never hydrated from rendered labels. No form or server.
const past=[],future=[];
// Direct numeric editing for all nine study models. JSON remains an optional
// interchange format, never the only way to adjust the size of a cabinet.
function measurements(data){
  const input=(label,path,number=true,hint='')=>{
    let v=path.split('.').reduce((x,k)=>x?.[k],data);
    const type=number?' inputmode="decimal" data-number':'';
    return '<label><span>'+esc(label)+'</span><input type="text" autocomplete="off" data-value="'+esc(path)+'"'+type+' value="'+esc(v==null?'':String(v))+'"'+(hint?' placeholder="'+esc(hint)+'"':'')+'></label>';
  };
  const memo=(label,path,value,flags='')=>'<label><span>'+esc(label)+'</span><textarea data-value="'+esc(path)+'" '+flags+' rows="2">\n'+esc(value)+'</textarea></label>';
  const group=(title,html,n=3)=>'<fieldset><legend>'+esc(title)+'</legend><div class="quickGrid" style="--cols:'+n+'">'+html+'</div></fieldset>';
  const grid=(names,prefix)=>names.map((n,j)=>input(n,prefix+'.'+j)).join('');
  const table=(items,fn)=>items.map(fn).join('');
  let body='',summary='';
  const unit=data.unit?'（'+data.unit+'）':'';
  if(Array.isArray(data.groups)&&data.groups.length===2){
    summary='编辑组名和每笔数量';
    body='<p>一行一个数，或用逗号分开。只填非负整数；留空不代表 0。</p>'+
      table(data.groups,(g,i)=>{
        const prefix='groups.'+i+'.';
        return group('第 '+(i+1)+' 组',input('名称',prefix+'label',false)+
         memo('每笔数量'+unit,prefix+'values',g.values.join('，'),'data-quantities')+
         '<output data-subtotal="'+i+'">'+g.values.length+' '+esc(data.counter)+' · 合计 '+g.values.reduce((a,b)=>a+b,0).toLocaleString('en-US')+' '+esc(data.unit)+'</output>',1);
      });
  }else if(data.kind==='timefold'){
    summary='改时长与逐笔记录';
    body=group('比较口径',input(data.limitType==='reference'?'参照'+unit:'时限'+unit,'limit')+input('讲哪一条','focus',false,'自动选择'),2)+
      table(data.records,(r,i)=>group('第 '+(i+1)+' 条'+unit,input('编号','records.'+i+'.id',false)+input(data.segments[0],'records.'+i+'.first')+input(data.segments[1],'records.'+i+'.extra')));
  }else if(data.kind==='window'){
    summary='改会议时长、起点与日历';
    body=group('同一天 · 24 小时制',input('开始查','start',false)+input('结束查','end',false)+input('原来想约的起点','focus',false)+input('需连续多少分钟','duration'),2)+
      table(data.lanes,(r,i)=>group(r.label+' · 空闲时间',table(r.free,(_,j)=>input('第 '+(j+1)+' 段从','lanes.'+i+'.free.'+j+'.0',false)+input('到','lanes.'+i+'.free.'+j+'.1',false)),2));
  }else if(data.kind==='globe'){
    summary='改两处地点和坐标';
    body='<p>东经和北纬用正数，西经和南纬用负数。同步修订题目与坐标来源。</p>'+
      table(data.places,(p,i)=>group(i?'终点':'起点',input('地点名','places.'+i+'.label',false)+input('纬度（°）','places.'+i+'.lat')+input('经度（°）','places.'+i+'.lon')));
  }else if(data.kind==='clearance'){
    summary='改两件的尺寸与位置';
    body=group('间隙'+unit,input('最小要求','required'),1)+table(data.runs,(r,i)=>{
      const k='runs.'+i+'.';return group(r.label+unit,input('名称',k+'label',false)+input('中心高度',k+'height')+input('宽度',k+'width')+input('厚度',k+'depth')+grid(['起点 x','起点 z'],k+'start')+grid(['终点 x','终点 z'],k+'end'),2);
    });
  }else if(data.kind==='packing'){
    summary='改物品与收纳位尺寸';
    body=group(data.item+' · 外部尺寸'+unit,grid(['宽','高','深'],'itemSize'))+group(data.space+' · 内部净空'+unit,grid(['宽','高','深'],'inside'));
  }else if(data.kind==='clocks'){
    summary='改各批人数和逐期记录';
    body='<p>填原始人数或数量，不要填百分比。空白不会当作零。</p>'+
      table(data.cohorts,(g,i)=>group(g.label+' · '+g.start+' 开始',input('固定基数','cohorts.'+i+'.base')+grid(data.ages,'cohorts.'+i+'.values'),3));
  }else if(data.kind==='helix'){
    summary='改各期读数';
    body=table(data.cycles,(g,i)=>group(g.label+unit,grid(data.phases,'cycles.'+i+'.values'),4));
  }else if(data.kind==='pareto'){
    summary='改各方案的三项指标';
    const fields=data.axes.map(a=>a.label+' / '+a.unit+(a.direction==='min'?' ↓':' ↑'));
    body=table(data.options,(o,i)=>group(o.label,grid(fields,'options.'+i+'.values'),3));
  }else if(data.kind==='frontier'){
    summary='改单位贡献与资源上限';
    body=group('每单位贡献'+unit,grid(data.axes,'gain'),2)+table(data.constraints,(c,i)=>group(c.label,grid(data.axes,'constraints.'+i+'.coef')+input('上限（≤）','constraints.'+i+'.limit')));
  }
  if(!body)return '';
  return '<details class="quickFacts"><summary>'+esc(summary)+'</summary><div class="quickBody">'+body+
    group('原始依据和统计范围',memo('口径',data.groups?'scope':'context',data.groups?data.scope:data.context)+memo('来源','source',data.source),1)+
    '<p class="quickWarning" aria-live="polite"></p></div></details>';
}
function bindMeasurements(root){
  const panel=root.querySelector('.quickFacts'),raw=root.querySelector('textarea[name=data]');
  if(!panel||!raw)return ()=>{};
  const fields=[...panel.querySelectorAll('[data-value]')],warning=panel.querySelector('.quickWarning');
  let invalid=null,locked=false;
  const counter=readList=>{
    const data=readList.replace(/\r\n?/g,'\n').replace(/\n$/,'');
    if(data.includes('\t')||data.includes(';')||data.includes('；'))throw Error('一次只粘贴一列；也可以用逗号分开。');
    const rows=data.split(/[,，\n]/).map(x=>x.trim());
    if(rows.some(x=>!x))throw Error('数量中有空白；为零时请填 0。');
    if(rows.length>48)throw Error('每组最多登记 48 笔。');
    if(rows.some(x=>!/^\d+$/.test(x)||+x>999999999))throw Error('每笔填 0 至 999999999 的整数。');
    return rows.map(Number);
  };
  const update=e=>{
    if(!fields.includes(e.target)||locked)return;
    const table=JSON.parse(raw.defaultValue),errors=[];let detail='';
    // Read unchanged strings from the original object. Type="text"
    // cannot faithfully round-trip a multiline heading or source field.
    for(const field of fields){
      const keys=field.dataset.value.split('.'),last=keys.pop(),at=keys.reduce((p,k)=>p[k],table);
      const v=field.value,number=field.hasAttribute('data-number'),n=v.trim();
      if(field.hasAttribute('data-quantities')){
        const subtotal=panel.querySelector('[data-subtotal="'+keys[1]+'"]');
        try{
          const a=counter(v);at[last]=a;field.removeAttribute('aria-invalid');
          subtotal.textContent=a.length+' '+table.counter+' · 合计 '+a.reduce((s,x)=>s+x,0).toLocaleString('en-US')+' '+table.unit;
        }catch(e){field.setAttribute('aria-invalid','true');errors.push(field);detail=detail||e.message;subtotal.textContent='待核对'}
        continue;
      }
      if(v===field.defaultValue){field.removeAttribute('aria-invalid');continue}
      if(number&&(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(n)||!Number.isFinite(Number(n)))){
        field.setAttribute('aria-invalid','true');errors.push(field);continue;
      }
      field.removeAttribute('aria-invalid');
      if(last==='focus'&&table.kind==='timefold'&&!v.trim())delete at[last];
      else at[last]=number?Number(n):v;
    }
    invalid=errors[0]||null;
    warning.textContent=invalid?(detail||'请补全标出的数字。不能用空白代替 0。'):'';
    if(!invalid)raw.value=JSON.stringify(table,null,2);
  };
  panel.addEventListener('input',update);
  raw.addEventListener('input',()=>{
    // Free-form changes may replace every row or rename a field. Never apply
    // stale direct inputs back onto that new object on a later keystroke.
    locked=true;invalid=null;fields.forEach(f=>{f.disabled=true});
    panel.open=false;panel.querySelector('summary').textContent='已切换到整段数据，应用后可再逐项修改';
    warning.textContent='这里的旧值不会写回。';
  });
  return ()=>{if(invalid){panel.open=true;invalid.focus();throw Error('逐项数据中有未填或格式错误的数字。'+warning.textContent)}};
}

function studyFields(raw,m,s){
 const o=raw.screen?.[s]||{},st=m.stops[s];
 const line=(key,name,auto,n)=>{
   const on=o.hide?.includes(key);
   return '<label class="switch"><input type="checkbox" data-hide="'+key+'" '+(on?'checked':'')+'>隐藏'+name+'</label>'+
   '<label>'+name+'<textarea data-line="'+key+'" rows="'+n+'" placeholder="'+esc(auto)+'">\n'+esc(o[key]??'')+'</textarea></label>';
 };
 return '<fieldset><legend>第 '+(s+1)+' 步 · '+esc(st.label)+'</legend><small>'+
  (raw.verbatim?'原样模式：不自动补写，也不替换双花括号。':'灰字是自动内容。输入后改用你的原话，清空恢复自动。隐藏不会丢掉原话。')+'</small>'+
  line('title','小标题',raw.verbatim?'':st.autoTitle,2)+line('copy','本步说明',raw.body??(raw.verbatim?'':st.autoCopy),3)+
  '<label><input data-hide="metric" type="checkbox" '+(o.hide?.includes('metric')?'checked':'')+'>隐藏读数 · '+esc(st.metric.value)+' '+esc(st.metric.label)+'</label>'+
  (raw.verbatim?'':'<details><summary>可跟着数据更新的文字</summary><p>'+Object.entries(st.vars).map(([k,v])=>'<code>{{'+esc(k)+'}}</code> '+esc(v)).join('　')+'</p></details>')+
  '<button type="button" class="trace" data-auto>恢复本步默认显示</button></fieldset>';
}
function decisionFields(raw){
 return raw.items.map(({head,body},i)=>'<fieldset><legend>第 '+(i+1)+' 项</legend>'+
   '<label>小标题<textarea data-item="'+i+'" data-key="head" rows="1">\n'+esc(head)+'</textarea></label>'+
   '<label>说明<textarea data-item="'+i+'" data-key="body" rows="2">\n'+esc(body)+'</textarea></label></fieldset>').join('');
}
function renderReview(test,page){
 const current=test.pages[page],m=test.models.get(current.id);
 const readings=current.collection?[current.collection.conclusion,...current.collection.labels.map((v,i)=>v+'：'+(i?current.collection.format.right:current.collection.format.left)+' '+current.data.unit),current.collection.ruleText,...current.collection.series.flatMap(t=>{
    const row=current.data.items[t.index],old=brief.pages[page-1].data.items.find(r=>r.id===t.id);
    if(old&&old.name===t.name&&old.date===t.date&&old.value===t.value&&old.cover===row.cover)return [];
    return [(old?.cover!==row.cover?'已换图 · ':'')+t.name+' · '+(t.date?t.date+' · ':'')+t.display+' '+current.data.unit+' · '+current.collection.labels[t.g]];
  })]:m?m.stops.map(st=>[st.metric.value,st.metric.label,st.title,st.copy].filter(Boolean).join(' · ')):
   [current.title,current.result,...current.strips.map(g=>g.label+'：'+g.sum+' '+current.data.unit)];
 const reviews=test.pages.map((x,i)=>{
   const linked=x.from===current.id,changed=i===page;
   const lines=[x.title||x.data?.title,i===0?brief.subtitle:'',x.intro,x.body,x.result,x.before,x.after,x.evidence,x.data?.context,x.data?.scope,x.data?.source,x.notes,...(x.items||[]).map(o=>o.head+'：'+o.body)].filter(Boolean);
   return {i,important:linked||changed,html:'<li value="'+(i+1)+'"><b>'+esc(lines.shift())+'</b><br>'+lines.map(esc).join('<br>')+'</li>'};
 });
 return '<section id="auditText"><strong>数据已变，先核对新结果</strong><p>'+readings.map(esc).join('<br>')+'</p>'+
   '<small>自动读数已更新。手写标题、说明、来源和备注仍需核对。</small><h3>本页与直接引用页</h3><ol>'+reviews.filter(x=>x.important).map(x=>x.html).join('')+'</ol>'+
   (reviews.some(x=>!x.important)?'<details><summary>核对其他页的文字</summary><ol>'+reviews.filter(x=>!x.important).map(x=>x.html).join('')+'</ol></details>':'')+
   '<label><input type="checkbox" id="checkedText">我已核对手写内容与新数据一致</label></section>';
}
function applyDraft(copy,test,mode='write',jump=position){
 if(mode==='write'){future.length=0;past.push({brief,position});if(past.length>(brief.pages.some(p=>p.type==='cover-space')?4:30))past.shift()}
 brief=copy;plan=test;
 if(window.parent!==window&&location.href.startsWith('about:srcdoc')&&!proof)window.parent.postMessage({wd:'edited',brief},'*');
 by('edition-data').textContent=JSON.stringify(copy).replace(/</g,'\\u003c');
 document.title=copy.title.replace(/\n/g,'');sheet.close();go(jump,true,false,true);
}
function bindEditor(editor,b,p,s){
 const checkMeasures=bindMeasurements(editor);
 const checkRoom=p.type==='cover-space'?window.WinterCoverSpace.edit(editor,p):null;
 let reviewKey=null;
 editor.addEventListener('input',e=>{
   if(e.target.id!=='checkedText'){by('auditText')?.remove();reviewKey=null;by('error').textContent=''}
 });
 editor.onclick=e=>{
   if(e.target.closest('[data-auto]')){
     editor.querySelectorAll('[data-line]').forEach(x=>x.value='');
     editor.querySelectorAll('[data-hide]').forEach(x=>x.checked=false);
     editor.dispatchEvent(new Event('input'));return;
   }
   const undo=e.target.closest('[data-undo]'),redo=e.target.closest('[data-redo]');
   if(undo||redo){
     const from=undo?past:future,to=undo?future:past;
     if(!from.length||guardEditor())return;
     const last=from.at(-1),test=makePlan(last.brief,makers);
     from.pop();to.push({brief,position});applyDraft(last.brief,test,'history',last.position);return;
   }
   const action=e.target.closest('button[data-apply]');if(!action)return;
   try{
     checkMeasures();
     const inputs=[...editor.querySelectorAll('textarea[name]')];
     if(inputs.some(x=>x.required&&!x.value.trim()))throw Error('请填写标题和必填说明。');
     const copy=JSON.parse(JSON.stringify(brief)),next=b.page===0?copy:copy.pages[b.page-1];
     if(checkRoom)next.data=checkRoom();
     for(const input of inputs){
       if(input.value===input.defaultValue)continue;
       if(input.name==='gallery')continue;
       if(input.name==='data'){
         const d=JSON.parse(input.value);
         if(!d||typeof d!=='object'||d.kind!==p.data.kind)throw Error('这里只更换同类数据。换模型请重新选样。');
         next.data=d;
       }else if((input.name==='evidence'||input.name==='intro'||(input.name==='body'&&(next.verbatim||p.type==='study')))&&!input.value.trim())delete next[input.name];
       else if(input.name==='title'&&['study','exhibit'].includes(p.type)&&!input.value.trim())delete next.title;
       else next[input.name]=input.value;
     }
     for(const el of editor.querySelectorAll('[data-item]')){
       if(el.value!==el.defaultValue)next.items[+el.dataset.item][el.dataset.key]=el.value;
     }
     if(p.type==='study'){
       const o=next.screen?.[s]||{},before=JSON.stringify(o);
       for(const el of editor.querySelectorAll('[data-line]')){
         const k=el.dataset.line;
         if(el.value===el.defaultValue)continue;
         if(el.value.trim())o[k]=el.value;else delete o[k];
       }
       const hidden=[...editor.querySelectorAll('[data-hide]:checked')].map(x=>x.dataset.hide);
       if(hidden.length)o.hide=hidden;else delete o.hide;
       if(before!==JSON.stringify(o)){
         next.screen??=[];while(next.screen.length<=s)next.screen.push({});
         next.screen[s]=o;
         while(next.screen.length&&!Object.keys(next.screen.at(-1)).length)next.screen.pop();
         if(!next.screen.length)delete next.screen;
       }
     }
     const test=makePlan(copy,makers);
     if(p.type==='exhibit'&&next.title!==p.title){
       if(next.title&&(next.title!==next.title.trim()||/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(next.title)))throw Error('标题请用一行，去掉首尾空白。');
       if(!test.bindInset(attachments[next.id],next))throw Error('本页缺少图件。请先下载简报，补齐后重建。')
     }
     if(checkRoom&&next.data!==p.data)window.WinterCoverSpace.budget(copy.pages);
     if(JSON.stringify(next.data)!==JSON.stringify(p.data)){
       const key=JSON.stringify(copy);
       if(reviewKey!==key||!by('checkedText')?.checked){
         if(reviewKey!==key){by('auditText')?.remove();by('error').insertAdjacentHTML('beforebegin',renderReview(test,b.page));reviewKey=key}
         by('error').textContent='请核对上方内容，勾选后再次应用。';
         by('auditText').scrollIntoView({block:'start'});return;
       }
     }
     const limit=copy.pages.some(x=>x.type==='cover-space')?24:2;
     if(new TextEncoder().encode(JSON.stringify(copy,null,2)+'\n').length>limit*1024*1024)throw Error('改稿超过 '+limit+' MiB，无法完整重建。请精简后再应用。');
     if(action.value==='save')requireDiagrams();
     applyDraft(copy,test);
     if(action.value==='save')save();
   }catch(error){by('error').textContent=error instanceof SyntaxError?'整段数据格式不完整，检查逗号、引号和括号。原稿未变。':error.message;by('error').scrollIntoView({block:'center'})}
 };
}
