// Reading layout is independent from the briefing model. Nothing in this
// file edits the brief (including whitespace, explicit newlines and units).
const titleCanvas=document.createElement('canvas').getContext('2d');
let phraseBreaks;
try{phraseBreaks=new Intl.Segmenter('zh-Hans',{granularity:'word'})}catch{}
function setLines(el){
 const raw=el.textContent;
 if(!raw||!titleCanvas||!el.clientWidth||raw.length>180)return;
 const c=getComputedStyle(el);
 const margin=v=>parseFloat(v)||0;
 const room=el.clientWidth-margin(c.paddingLeft)-margin(c.paddingRight)-1;
 const em=margin(c.fontSize),ls=margin(c.letterSpacing);
 if(room<em*2)return;
 titleCanvas.font=[c.fontStyle,c.fontWeight,c.fontSize,c.fontFamily].join(' ');
 const width=t=>titleCanvas.measureText(t).width+Math.max(0,[...t].length-1)*ls;
 // Break after punctuation and at real word boundaries, never inside a
 // time, ID, number or quoted field. Do not add a break to a one-line title.
 function fold(line){
  if(width(line)<=room||!line||line.length>118)return [line];
  const page=info().page;
  // Group names and the quantity being measured are part of the author's
  // vocabulary. ICU alone can split ordinary industry names into single glyphs.
  const keep=[...line.matchAll(/[“「『]?(?:<[^<>\r\n]{1,12}>|〈[^〈〉\r\n]{1,12}〉)[”」』]?/gu)].map(x=>x[0]);
  const stable=[...keep,...(page.strips||[]).map(o=>o.label),page.data?.measure,page.data?.unit,...(page.data?.segments||[]),page.record,
    '上半年','下半年','年终','明早','今天','下周四','归档','时候','承诺','原来','什么时候','交接单','入库','退货','售后','现场','时间','用时','为什么','客户','下次','交接','哪一步','签收','到场','客服','处理','转接','一班','提前','接单','哪一版','每周','谁还在等','线上','线下','第一组','第二组','个渠道','登记','上架','核对','一刻钟','前两项','商品','样品','电话','小时','分钟','签样单','都一样','合计','还多']
    .filter(s=>s&&s.length>=2&&s.length<=16&&line.includes(s)&&width(s)<room*.92).sort((a,b)=>b.length-a.length);
  let words=[];
  // Segment the gaps around known phrases. No user string becomes a regex.
  for(let at=0;at<line.length;){
   const term=stable.find(s=>line.startsWith(s,at));
   if(term){words.push(term);at+=term.length;continue}
   const end=stable.reduce((n,t)=>{const i=line.indexOf(t,at+1);return i>=0&&i<n?i:n},line.length);
   const run=line.slice(at,end);
   words.push(...(phraseBreaks?[...phraseBreaks.segment(run)].map(x=>x.segment):(run.match(/[\dA-Za-z.,:]+|\s+|./gu)||[])));
   at=end;
  }
  const parts=[];
  for(const word of words){
   const prev=parts.at(-1)||'';
   if(prev&&(/^[，、。；！：？…！？：,.:;!?）)》」”’％%]/u.test(word)||
     /^\s+$/.test(word)||/[“《（(「‘]$/.test(prev)||
     (/\d\s*$/.test(prev)&&/^(?:[.,:：%％°]|个|只|组|场|件|份|类|箱|笔|次|万|元|人|条|套|小时|分|秒|月|日|年|家|倍|公里|千米|mm|km|GW|W|[A-Z]+$)/u.test(word))||
     (/\d[:.,：]$/.test(prev)&&/^\d/.test(word))||
     (/(?:上|下|本|今|明|昨|每|第|前|后|一|两|二|三|四|五|六|七|八|九|十)$/.test(prev)&&/^(?:半|月|年|周|次|天|批|期|组|类|箱|个|笔|份|单|条|班|步|点|版|页)/.test(word))||
     (/(?:\d|[一二两三四五六七八九十])\s*个\s*$/.test(prev)&&/^(?:区域|展位|渠道|窗口|部门|位置|小组|时段)/.test(word))||
     /^(?:吗|呢|了|的|着|么|啊|过)$/u.test(word))&&width(prev+word)<room*.975)parts[parts.length-1]+=word;
   else parts.push(word);
  }
  const n=parts.length,goal=width(line)/Math.max(2,Math.ceil(width(line)/room));
  if(n<2||parts.some(x=>width(x)>room))return [line];
  const loss=Array(n+1).fill(Infinity),next=[];loss[n]=0;
  for(let i=n-1;i>=0;i--){
   let a='';
   for(let j=i;j<n;j++){
    a+=parts[j];const size=width(a);
    if(size>room)break;
    const open=j+1<n;let cost=9+5.1*Math.pow((goal-size)/room,2);
    if(open&&/[，：；。？！、,?!]$/.test(a.trimEnd()))cost-=3;
    if(open&&/^(比|和|与|才|能不能|还能|为什么|先|下次|再)/.test(parts[j+1]))cost-=1.6;
    if(open&&/(?:什么|怎么|为什么|还得|只有|能不能|如果|因为|需要|应该|(?:先|再|还|但|却|与|给|让|要|到|为|都|在|已|把|比|更|和|的|从|就|才|没|几|能|第|该|每|这|那|之|也|又|不))$/.test(a.trimEnd()))cost+=3.9;
    if(open&&/^(?:么|在内|以及|呢|的|吗|了|呀|而已|来着)/.test(parts[j+1]))cost+=6;
    if((i>0||open)&&size<em*1.8)cost+=7;
    if(cost+loss[j+1]<loss[i]){loss[i]=cost+loss[j+1];next[i]=j+1}
   }
  }
  if(!Number.isFinite(loss[0]))return [line];
  const rows=[];for(let i=0;i<n;i=next[i])rows.push(parts.slice(i,next[i]).join(''));
  return rows;
 }
 const result=document.createDocumentFragment();
 const lines=raw.split('\n');
 lines.forEach((v,i)=>{
  if(i)result.append('\n');
  const segments=fold(v);
  if(segments.length<=1){result.append(v);return}
  for(const segment of segments){
   const box=document.createElement('i');box.className='phrase';box.textContent=segment;result.append(box);
  }
 });
 if(result.textContent===raw)el.replaceChildren(result);
}
// Preserve short numeric phrases in ordinary body copy without inserting
// non-breaking characters into what the speaker copies back out.
function keepUnits(el){
 const n=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),nodes=[];
 while(n.nextNode())if(!n.currentNode.parentElement.closest('.unitPhrase,[aria-hidden=true]'))nodes.push(n.currentNode);
 const token=/(?:[“「『]?(?:<[^<>\r\n]{1,12}>|〈[^〈〉\r\n]{1,12}〉)[”」』]?|[+\-−]?\d{1,2}:\d\d(?::\d\d)?(?:[–—-]\d{1,2}:\d\d(?::\d\d)?)?|[+\-−]?\d[\d,]*(?:\.\d+)?[ \t]*(?:个百分点|个渠道|个展位|分钟|小时|公里|万元|万人|毫米|小时|毫秒|个月|个|种|批|套|列|期|项|次|组|场|笔|张|分|天|人|名|条|道|份|年|月|日|箱|件|只|家|类|万|元|秒|页|倍|度|GW|km|mm|W|°[NSWE]|%|％))[，。？！：；、”」）]?/gu;
 for(const node of nodes){
  const value=node.textContent,frag=document.createDocumentFragment();let end=0;
  for(const m of value.matchAll(token)){if(m[0].length>18)continue;
   const box=document.createElement('i');box.className='unitPhrase';box.textContent=m[0];
   frag.append(value.slice(end,m.index),box);end=m.index+m[0].length;
  }
  if(end){frag.append(value.slice(end));node.replaceWith(frag)}
 }
}
function composeText(){
 if(stage.matches('.cover-space,.exhibit'))return;
 const sels='.coverText h1>span,.studyBody>h1,.claim h1,.splitTitle h1,.decisions h1,.workChange h1,.argument h2,.coverArt .slip p,.leadPage strong';
 for(const el of stage.querySelectorAll(sels))setLines(el);
 for(const el of stage.querySelectorAll('.claim p,.coverText p,.argument p,.splitTitle p,.decisions p,.workChange p,.workChange aside'))keepUnits(el);
}
function frontMatter(sample){
 if(sample){
   const n=printedPage(plan.pages.indexOf(sample));
   return '<div class="noteLeaf" data-page="'+n+'"><div class="slip"><b>原来<small>第 '+num(n)+' 页</small></b><p>'+esc(sample.before)+'</p></div></div>';
 }
 // A physical index leaf whose title and destination are both real. There
 // is no generic folder icon, pseudo data, or invented summary of the talk.
 const first=plan.pages[1],t=lineTitle(first),long=t.length>22;
 return '<div class="leadCase"><button class="leadPage'+(long?' extended':'')+'" data-leaf="1" aria-label="打开第 2 页：'+esc(t)+'"><small>02</small><strong>'+esc(t)+'</strong><em aria-hidden="true">↗</em></button></div>';
}
function fitFront(){
 const cover=stage.querySelector('.coverBody');if(!cover)return;
 const tb=cover.querySelector('.coverText'),h=tb.querySelector('h1'),art=cover.querySelector('.coverArt'),sub=tb.querySelector('p');
 cover.classList.toggle('fullTitle',h.textContent.length>22||h.children.length>2||sub.textContent.length>46);
 h.style.removeProperty('font-size');sub.style.removeProperty('font-size');
 const natural=parseFloat(getComputedStyle(h).fontSize),subSize=parseFloat(getComputedStyle(sub).fontSize);
 const size=()=>Array.from(h.children).forEach(setLines);
 const portrait=matchMedia('(max-aspect-ratio:1/1)').matches;
 const space=cover.clientHeight-parseFloat(getComputedStyle(cover).paddingTop)-parseFloat(getComputedStyle(cover).paddingBottom);
 const height=portrait?Math.max(110,space*.63):space;
 for(let f=1;f>.44;f-=.045){
  if(f!==1){
   h.style.fontSize=Math.max(portrait?20:22,natural*f)+'px';
   sub.style.fontSize=Math.max(portrait?13:14,subSize*Math.max(.76,f+.07))+'px';
  }
  size();if(tb.scrollHeight<=height&&tb.scrollWidth<=tb.clientWidth+1)break;
 }
 const first=art.querySelector('.leadPage'),page=art.querySelector('.leadCase,.noteLeaf');
 if(page){
   page.style.removeProperty('scale');
   const b=page.getBoundingClientRect();
   const value=Math.min(1,art.clientWidth/(b.width||1)*.97,art.clientHeight/(b.height||1)*.86);
   page.style.scale=String(Math.max(.36,value));
 }
}
function refText(id){
 const k=plan.pages.findIndex(o=>o.id===id);
 return k<0?'':'第 '+num(k+1)+' 页';
}
function focusRecord(name){
 if(!name)return;
 const row=[...sheet.querySelectorAll('tbody tr')].find(r=>r.cells[0]?.textContent===name);
 if(!row)return;
 row.classList.add('found');row.setAttribute('aria-current','true');
 const parent=row.closest('.tableBox');
 if(parent){const view=parent.getBoundingClientRect(),target=row.getBoundingClientRect();
   parent.scrollTop+=target.y-view.y-(view.height-target.height)*.53}
}
function originLink(origin,name){
 const index=plan.beats[origin]?.page;if(index==null)return;
 const back=document.createElement('button');
 back.type='button';back.className='backToQuote';back.textContent='← 回到第 '+num(index+1)+' 页';
 back.onclick=()=>{sheet.close();go(origin,true)};
 sheet.querySelector('article').prepend(back);focusRecord(name);
}
