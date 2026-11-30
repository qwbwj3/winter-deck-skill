import {readFileSync} from 'node:fs';
const master=JSON.parse(readFileSync(new URL('lead-shapes.json',import.meta.url),'utf8'));
const palette={paper:'#F3F0E7',red:'#C4442D',ink:'#161A1A'};
const ok=(a,m)=>{if(!a)throw Error('red-fold-11 / lead: '+m)};
const word=(s,n,limit)=>{ok(typeof s==='string'&&s.trim()&&s===s.trim()&&[...s].length<=limit&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(s),n+' 须是单行 1–'+limit+' 字');return s;};
function item(o,allowed,loc){ok(o&&typeof o==='object'&&!Array.isArray(o),loc+' 需要对象');ok(Object.keys(o).every(k=>allowed.includes(k)),loc+' 有未知字段');}
const copy=v=>structuredClone(v), tiny=s=>[...s].reduce((v,c)=>v+(/[\x20-\x7e]/.test(c)?.62:1),0), fit=(s,base,w)=>Math.min(base,Math.floor(w/Math.max(1,tiny(s))));
const txt=(x,y,s,sz,fill=palette.ink,w=580,bold=560)=>({tag:'text',attrs:{x,y,fill,'font-family':'PingFang SC, Microsoft YaHei, sans-serif','font-size':fit(s,sz,w),'font-weight':bold},text:s});
const line=(x1,y1,x2,y2,col,th=1)=>({tag:'line',attrs:{x1,y1,x2,y2,stroke:col,'stroke-width':th}});
const keyOf=r=>'record-'+r.id, unitKey=r=>'unit-'+r.id;
const imagePath=(s,k)=>{if(s===undefined)return;word(s,k,220);ok(!s.startsWith('/')&&!/[\\:\x00-\x1f]/.test(s)&&s.split('/').every(x=>x&&x!=='.'&&x!=='..')&&/\.(png|jpe?g|webp)$/i.test(s),k+' 须是相对路径、本地 PNG/JPEG/WebP');};
function validate(i){
 item(i,['stamp','span','source','groups','focusGroup','records'],'lead');word(i.stamp,'stamp',30);
 const t=i.span,e=i.source;item(t,['units','unit','stamp','subject','field','unknown'],'span');
 ok(Number.isInteger(t.units)&&t.units>=2&&t.units<=16,'span.units 必须从 2 到 16');for(const [k,len] of Object.entries({unit:3,stamp:10,subject:8,field:6,unknown:5}))word(t[k],'span.'+k,len);
 item(e,['owner','origin','left','leftVerdict','right','rightVerdict','quotation','summary','summaryLine','quoteImage','summaryImage'],'source');
 for(const[k,len]of Object.entries({owner:6,origin:20,left:4,right:4,leftVerdict:7,rightVerdict:7,quotation:47,summary:15,summaryLine:24}))word(e[k],'source.'+k,len);
 ok(e.quotation.split('{span}').length===2,'source.quotation 需要恰好一个 {span}');imagePath(e.quoteImage,'quoteImage');imagePath(e.summaryImage,'summaryImage');
 ok(Array.isArray(i.groups)&&i.groups.length===3&&new Set(i.groups).size===3,'三类名称必须不重复');i.groups.forEach(g=>word(g,'group label',6));
 ok(i.focusGroup===1||i.focusGroup===2,'focusGroup 选 1 或 2');ok(Array.isArray(i.records)&&i.records.length===5,'固定五条记录版式');
 for(const r of i.records){item(r,['id','group','title','detail'],'record');ok(typeof r.id==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,7}$/.test(r.id),'记录编号需要 1–8 个 ASCII 字母/数字/短横或下划线，以字母开头');ok([0,1,2].includes(r.group),'record.group 需要 0、1 或 2');word(r.title,'record.title',15);word(r.detail,'record.detail',34);}
 ok(new Set(i.records.map(o=>o.id)).size===5,'记录编号不能重复');ok([0,1,2].map(g=>i.records.filter(r=>r.group===g).length).join()==='1,2,2','三分类槽位固定为 1/2/2；修改类别时同时调整对应票据');
}
function twoLines(s){const a=[...s];if(a.length===1)return[s,''];const mid=a.length/2;let q=-1;for(let j=0;j<a.length-1;j++)if(/[，；：。！？、,;:!? ]/.test(a[j])&&(q===-1||Math.abs(j+1-mid)<Math.abs(q-mid)))q=j+1;if(q<mid*.55||q>mid*1.45)q=Math.ceil(mid);return[a.slice(0,q).join('').trim(),a.slice(q).join('').trim()];}
export function makeLead(input,shared){
 validate(input);const t=input.span,e=input.source,G=input.groups,fg=input.focusGroup,byGroup=G.map((_,j)=>input.records.filter(r=>r.group===j)),rows=byGroup.flat(),sel=byGroup[fg],first=rows[0],spanText=String(t.units)+t.unit,quote=e.quotation.replace('{span}',spanText);
 const [quoteA,quoteB]=twoLines(quote),series=word(shared.series,'shared.series',40),unknown=t.unknown,field=t.field,fig=copy(master.fig),mid=copy(master.mid),marks=copy(master.marks);
 const D={series,stamp:input.stamp,coverA:'“'+spanText+'”，',coverB:'到哪一天？',coverC:'写明了'+t.subject+'时长，',coverD:'就能填写'+field+'？',footer:e.origin+'　→　'+field,
 formK:first.id+'　/　记录底稿',formTitle:'这张单，能填几栏？',origin:e.origin,actionHdr:'事项',ownerHdr:'承接人',field,sourceTitle:first.title,owner:e.owner,unknown,sourceId:first.id,provenance:'来源：'+e.origin,formFinding:'时长写在原件上，'+field+'还要单独核对。',
 compareK:'同一件事，核对两个位置',left:e.left,leftVerdict:e.leftVerdict,right:e.right,rightVerdict:e.rightVerdict,sourceRef:' / '+e.origin,quoteA,quoteB,sourceNote:e.origin+' · 原句',summaryLine:e.summaryLine,checkSummary:e.right+'给出的是“'+unknown+'”。',summaryFinding:'两处记录要分别读，不能替空栏作答。',
 spanTitle:spanText+'是时长，',fieldTitle:'不是'+field+'。',quotation:quote,interpretation:t.subject+'需要'+spanText+'；还不知道从何时起算。',quoteLabel:'读法',spanSubject:t.subject+'时长',spanText,missingStart:'起算时刻：'+unknown,actionLog:'登记事项：'+first.title,fieldLog:field+'：'+unknown,
 folio5:'05 / 11',sortTitle:'五条记录，三种去处。',sortNote:'逐条核对来源编号，再归到对应的一叠。',g0:G[0],g1:G[1],g2:G[2],size0:'×1',size1:'×2',size2:'×2',qm:'?',
 folio6:'06 / 11',countTitle:'其中两条归入「'+G[fg]+'」。',count:String(sel.length),counted:'条'+G[fg],idRule:'每个编号只算一次',countProof:'两张原单，各算一条。',sumK:'本次节选',total:'共 '+rows.length+' 条',one:'1',each:'一条记录',focusName:G[fg],
 lookup:'核查位置',routeNote:'从底稿上的来源编号，回到记录原文。',sourceOwner:first.id+'　/　'+e.owner,quoteCut:'回到原件的这一句。',keepQuote:'放大时长之前，保留前面的条件。'};
 rows.forEach((r,j)=>Object.assign(D,{['id'+j]:r.id,['name'+j]:r.title,['detail'+j]:r.detail,['slot'+j]:keyOf(r)}));
 sel.forEach((r,j)=>Object.assign(D,{['takeId'+j]:r.id,['takeName'+j]:r.title,['takeSlot'+j]:unitKey(r)}));G.forEach((g,j)=>D['check'+j]=g+'  '+byGroup[j].length);
 const limits={series:650,stamp:580,coverA:820,coverB:820,coverC:640,coverD:640,footer:1150,formK:800,formTitle:1400,origin:870,formFinding:1400,sourceTitle:623,owner:324,unknown:350,sourceId:118,provenance:1110,sourceRef:580,quoteA:656,quoteB:656,left:620,right:640,leftVerdict:600,rightVerdict:600,summaryLine:640,checkSummary:640,summaryFinding:630,spanTitle:466,fieldTitle:933,quotation:1260,interpretation:1260,spanSubject:244,actionLog:820,fieldLog:620,countTitle:1430,counted:600,countProof:980,focusName:1200,g0:320,g1:310,g2:325,check0:290,check1:291,check2:375};
 // Only source quotations are carried. Native evidence labels are real SVG text, not a screenshot of a slide.
 function evidence(n,which){
  const {x,y,width:w,height:h}=n.attrs;if(e[which])return{...n,attrs:{...n.attrs,href:e[which]}};
  const isQuote=which==='quoteImage',group={tag:'g',attrs:{},children:[]};if(n.key)group.key=n.key;
  if(!isQuote){group.children=[txt(x+9,y+h*.30,e.summary,32,palette.ink,w-20,680),line(x+10,y+h*.46,x+w-10,y+h*.46,'#949386',1.7),txt(x+10,y+h*.79,e.summaryLine,31,'#615F56',w-20)];}
  else{const q='“'+quote+'”',size=fit(q,h*.52,w-26),xt=x+12,yy=y+h*.66;
   group.children=[txt(xt,yy,q,size,palette.ink,w-26),line(xt+tiny('“'+quote.split(spanText)[0])*size,yy+7,xt+tiny('“'+quote.split(spanText)[0]+spanText)*size,yy+7,palette.red,Math.max(2,h*.038))];}
  return group;
 }
 function bind(n){if(n.tag==='image')return evidence(n,n.attrs.href.slice(1));if(n.key?.startsWith('#'))n.key=D[n.key.slice(1)];if(n.tag==='text'&&n.text.startsWith('#')){const k=n.text.slice(1);ok(Object.hasOwn(D,k),'图层未绑定 '+k);n.text=D[k];if(limits[k])n.attrs['font-size']=fit(n.text,n.attrs['font-size']||32,limits[k]);}
  if(n.children)n.children=n.children.map(bind);return n;
 }
 // If the focus changes, its units keep the same class emblem as the physical source tickets.
 for(const index of [0,1])for(const n of [fig[5][8+index],mid[4][3+index]])n.children[4].children=copy(fig[4][fg===1?8:10].children[8].children);
 mid[2][5].attrs.opacity=0;
 const w=1436/t.units,divs=[];for(let i=0;i<t.units;i++){const x=82+i*w;divs.push(line(x,589,x,667,palette.paper,2),txt(x+Math.min(18,w*.13),642,String(i+1).padStart(2,'0'),31,'#FFF1D7',w-12));for(let j=1;j<10;j++)divs.push(line(x+w*j/10,589,x+w*j/10,j===5?610:602,'#F0BD9E'));}
 fig[3][7].children.splice(5,0,...divs);
 // This anchor follows the selected category even when the middle pile rather than the right pile lands.
 if(fg===1)marks[4].pair=[548,286,508,472];
 for(let i=0;i<fig.length;i++)fig[i]=fig[i].map(bind);for(let i=0;i<mid.length;i++)mid[i]=mid[i].map(bind);
 const titles=[D.coverA+D.coverB,D.formTitle,D.compareK,D.spanTitle+D.fieldTitle,D.sortTitle,D.countTitle],
   notes=[t.subject+'写了'+spanText+'，能不能推出'+field+'？先不报答案，按下一步看这把尺落到哪里。',
   '先看可核对的事项和承接人，再沿 '+first.id+' 回查来源。'+field+'保持“'+unknown+'”。',
   '先读'+e.left+'的原句，再查'+e.right+'；不要把一处的时长当成另一处的日期。',
   '逐格检查：一格代表 1 '+t.unit+'，时长是 '+spanText+'。没有起算时刻，不能据此填写'+field+'。',
   '按提交顺序逐条说明归类证据。记录编号标识原单，数值只统计这五条。',
   '先让被选中的原单落定，再读计量数字。'+sel.map(r=>r.id).join('、')+' 都归入'+G[fg]+'。'];
 const pages=fig.map((nodes,i)=>({id:String(i+1).padStart(2,'0'),title:titles[i],short:titles[i],point:notes[i],frame:{nodes},marks:marks[i]}));
 const widths=[413,407,414,419,406],heights=[239,228,230,223,230],colors=['#F1EADA','#E9E5D7','#F0E9D9','#EFE8D9','#F0E8D7'];
 const card=(r,j,unit=false)=>({id:r.id,key:unit?unitKey(r):keyOf(r),category:G[r.group],title:r.title,detail:r.detail,mark:['circle','square','triangle'][r.group],w:unit?520:widths[j],h:unit?270:heights[j],paper:unit?['#F8EFDA','#E8DCC1'][j]:colors[j],footer:unit?D.each:input.stamp});
 const sizes=G.map((_,i)=>'pile-size-'+i),brks=G.map((_,i)=>'breakdown-'+i).concat('breakdown-3'),other=G.map((_,i)=>i).filter(i=>i!==fg);
 const steps5=input.records.map((r,j)=>({label:r.id+' · '+r.title,notes:r.detail,show:input.records.slice(0,j+1).map(keyOf)}));
 const shows=pages.map((p,i)=>({id:p.id,notes:notes[i],steps:[{label:p.title}]}));
 shows[0].layouts=[{type:'accordion',object:'paper-ruler',units:t.units,labels:Array.from({length:t.units},(_,i)=>String(i+1)),unit:t.stamp,color:'#BC4B36',ink:'#F6E5C8',box:[161,368,1261,427],foldAngles:Array.from({length:t.units},(_,i)=>i%2?-([28,38,42,35][Math.floor(i/2)%4]):[28,38,42,35][Math.floor(i/2)%4])}];
 shows[2].steps=[{label:'先看'+e.left},{label:'再查'+e.right,show:['empty-summary']}];shows[3].steps=[{label:'读出完整条件'},{label:'拆开 '+t.units+' 个单位',show:['read-window']}];
 shows[4].steps=steps5;shows[4].layouts=[{type:'ticket-bank',mode:'pile',cards:rows.map((r,j)=>card(r,j)),fixedKeys:sizes}];
 shows[5].steps=[{label:G[fg]+'：'+sel.length+' 条',hide:[...other.map(g=>brks[g]),brks[3]]},{label:'再核对'+G[other[1]],hide:[brks[other[0]],brks[3]]},{label:'五条全部对上'}];shows[5].layouts=[{type:'ticket-bank',mode:'units',cards:sel.map((r,j)=>card(r,j,true)),fixedKeys:['class-total',...brks]}];
 const carry=(idx,style,source,target,arrival,departure,ms)=>({from:pages[idx].id,to:pages[idx+1].id,type:'carry',style,source,target,via:{source:arrival,target:departure},durationMs:ms});
 const cuts=[{from:'01',to:'02',type:'unfold',source:'paper-ruler',target:'deadline-rule',answer:'deadline-value',durationMs:2560,spanLabel:spanText+'只是时长。',unknownLabel:'起算时刻未给出，不能推出'+field+'。',ground:palette.paper,textColor:'#262A26'},
 carry(1,'match','origin-id','origin-id','via-arrival','via-arrival',1650),carry(2,'inspect','quote-meaning','quote-image','via-arrival','via-departure',1830),carry(3,'insert','quote-image',keyOf(first),'via-arrival','via-departure',1990),
 {from:'05',to:'06',type:'count',durationMs:2480,category:G[fg],records:rows.map(r=>({id:r.id,category:G[r.group],key:keyOf(r)})),units:sel.map(r=>({id:r.id,category:G[r.group],key:unitKey(r)})),resultKey:'class-total',resultKeys:['unit-category','unit-proof','unit-heading',brks[fg]],sourceResultKeys:sizes,paperBg:palette.red,stageBg:'#1F2523',mid:{x:807,y:435,width:445,gap:76,tilt:6}}];
 const srcMarks=['end','record','body','promise','pair'],dstMarks=['due','record','promise','promise','pair'];
 const boardCuts=cuts.map((c,j)=>({from:c.from,to:c.to,kind:['reframe','match','reframe','match','reframe'][j],subject:[spanText+'与'+field,first.id+' 的来源',e.origin+'中的原句',first.id+' 的整条记录',G[fg]+'的两个编号'][j],fromMark:srcMarks[j],toMark:dstMarks[j],note:notes[j],...(mid[j].length?{mid:{nodes:mid[j]}}:{})}));
 return {pages,shows,cuts,boardCuts};
}
