// A deterministic importer, shared by Node and the offline workshop.
// Only explicit text structures are recognized. Numbers in prose are never
// interpreted as results, copied to a chart, added up or extrapolated.
export function annualBrief(input){
  const ok=(v,m)=>{if(!v)throw Error(m)};
  const record=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const allow=(o,keys)=>{for(const k of Object.keys(o))ok(keys.includes(k),'不支持字段 '+k+'，请核对，未丢弃内容')};
  const text=(x,k,len)=>{
    ok(typeof x==='string'&&x.trim(),k+'不能为空');
    ok([...x].length<=len,k+'超过 '+len+' 字；请拆开，原文未改写');
    return x;
  };
  ok(record(input)&&input.format==='winter-annual/v1','请选择年终工作底稿 winter-annual/v1');
  allow(input,['format','title','period','role','subtitle','example','venue','outline','comparison','notes']);
  const {title,period,role,subtitle,example,venue,outline,comparison,notes}=input;
  text(title,'封面标题',46);text(period,'时间范围',30);text(role,'岗位或团队',16);
  if(subtitle!==undefined)text(subtitle,'副标题',90);
  if(notes!==undefined)text(notes,'讲者备注',3000);
  ok(typeof example==='boolean','请明确是否为示例材料');
  ok(['review','stage'].includes(venue),'请选择正式述职或年会大屏');
  const exampleMark=example?'示例 · ':'';
  const report={format:'winter-edition/v2',title,subtitle:subtitle||period,folio:exampleMark+role,
    edition:period,venue,pages:[]};
  if(notes)report.notes=notes;
  // Test a compact *copy*, never normalize the author's display text. A
  // scope note can be a sentence, a wrapped line or a separate note block.
  const key=s=>s.replace(/[\s\u200b\u2060]+/gu,'');
  const limited=/(?:仅|只)(?:统计|计|算|涵盖|覆盖|纳入|包含|包括|含|限|指|针对|涉及|代表|适用|面向|考虑|采集|取自|来自|反映|对)|限于|限以下/u;
  const definition=/(?:这里|此处|文中|上文)(?:的|所?(?:说|称|指)的)|(?:统计|计算|核算|覆盖|适用|数据|样本|考核|业务)(?:口径|范围|条件)|(?:口径|范围|限制|例外)(?:及例外|和例外|与例外|说明|情况|条件|事项|是|为|指|[：:])/u;
  const excluded=/(?:不|未)(?:包含|包括|含|涵盖|纳入|计入|覆盖|在统计范围)|不适用|不在此列/u;
  const scopeCue=s=>limited.test(s)||definition.test(s)||excluded.test(s);
  const scopeHeading=s=>/^(?:限制|范围|口径|例外|适用条件)[：:]?$/u.test(key(s));
  const exception=s=>/(?:除外|另计|另算|不计在内|另行统计|不在.{0,12}范围内)(?:[。！？；]|$)/u.test(s);
  const continuesScope=block=>{
    const lead=key(block.split('\n',1)[0]).replace(/^[（(【「“‘*#·•\-—]+/u,'')
      .replace(/^(?:注|注意|提示|说明|备注|特别说明|补充说明|补充|附注)\d*[：:]/u,'');
    if(/[？?]$/u.test(lead))return false;
    if(exception(lead)||scopeHeading(lead))return true;
    if(!block.includes('\n')||/[。；]$/u.test(lead))return scopeCue(lead);
    // A separate section can have its own limit in the *body*. Look
    // through the next line only for a qualifier broken inside a word.
    return scopeCue(lead)||(/^(?:仅|只|不含|未纳|限于)/u.test(lead)&&scopeCue(key(block)));
  };
  const blocks=text(outline,'工作记录',30000).replace(/\r\n?/g,'\n').replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g,'').split(/(\n(?:[ \t]*\n)+)/);
  const paras=[];
  for(let i=0;i<blocks.length;i+=2){
    const block=blocks[i];if(!block.trim())continue;
    if(paras.length&&continuesScope(block)){
      ok(paras.at(-1).trim()!=='[对比]','这段限定须与对比同屏，请将它写入“统计范围与限制”，不要另起一页。');
      paras[paras.length-1]+=blocks[i-1]+block;
    }else paras.push(block);
  }
  const pages=report.pages;
  const chunk=(str,n,loc,heading)=>{
    // Keep explicit lines as units when possible. A full stop inside a
    // quotation is not a reliable break. A short exception must stay with
    // its condition, even if the pair is longer than the usual line budget.
    const len=v=>[...v].length;
    const together=loc+'：结论和统计范围或例外须同屏。请把无关的过程说明另起一段，保留结论和限定在同一段（最多 180 字）。原文未改写。';
    const compact=key(str);
    // An explicit scope or an exception to a quantified statement protects
    // the whole claim. Ordinary long prose ending in “除外” can still flow;
    // its exception is attached to the preceding sentence below.
    const scoped=scopeCue(compact)||str.split('\n').some(scopeHeading)||
      (exception(compact)&&/[%％\d]|全部|所有|均已/u.test(heading+compact));
    // A qualification may refer past one or more intervening sentences.
    // Do not tie it only to the nearest full stop or move it to a new slide.
    if(scoped){
      ok(len(str)<=180,together);
      return [str];
    }
    ok(len(str)<=36*180,'这一段按原样已经超过 36 页的最大容量，请分成两份');
    const startsWithReference=v=>/^(?:这(?:种|些|类|笔|项|一情况|一点|时|意味着|也|就|让|说明|部分|批|样)|那(?:种|些|类|笔|项|时)|其(?:中|余)|上述|对此|因此|所以|为此|由此|否则|但是|但不|不过|也就是|换句话说|尽管如此|与此同时|前者|后者|仍需|仅限|仅含|不含|不包括|不代表|尚未|还没有|除外|例外是|[”’」』）】])/u.test(v.trimStart());
    const closers={'“':'”','‘':'’','「':'」','『':'』','（':'）','【':'】','《':'》'};
    const points=[...str],stack=[],pieces=[];
    let buf='';
    const push=()=>{
      if(!buf)return;
      if(pieces.length&&(!buf.trim()||startsWithReference(buf)||exception(key(buf)))){
        const joined=pieces.at(-1)+buf;
        ok(len(joined)<=180,'相互指代的原文超过 180 字，请给后段补独立标题或主语后再分段，未截断原文');
        pieces[pieces.length-1]=joined;
      }else{
        ok(len(buf)<=180,'这段原话超过 180 字且缺少合适的断句，请在合适处换行，未截断原文');
        pieces.push(buf);
      }
      buf='';
    };
    for(let i=0;i<points.length;i++){
      const c=points[i];buf+=c;
      if(Object.hasOwn(closers,c))stack.push(closers[c]);
      else if(c===stack.at(-1))stack.pop();
      if(c==='\n'){stack.length=0;push()}
      else if(!stack.length&&/[。！？；]/u.test(c)&&!/[。！？；\n]/u.test(points[i+1]??''))push();
    }
    push();
    // Minimise page count first, then prefer a line boundary and balance
    // the two halves. Never move, drop, duplicate or paraphrase a clause.
    const cost=Array(pieces.length+1).fill(Infinity),next=[];
    cost[pieces.length]=0;
    for(let i=pieces.length-1;i>=0;i--){
      let width=0;
      for(let j=i;j<pieces.length;j++){
        width+=len(pieces[j]);
        if(width>n&&j>i)break;
        const insideLine=j+1<pieces.length&&!pieces[j].endsWith('\n');
        const contrast=insideLine&&pieces[j].trimEnd().endsWith('；');
        const score=1000+(insideLine?4:0)+(contrast?6:0)+((n-width)/n)**2+cost[j+1];
        if(score<cost[i]){cost[i]=score;next[i]=j+1}
      }
    }
    const parts=[];
    for(let i=0;i<pieces.length;i=next[i])parts.push(pieces.slice(i,next[i]).join(''));
    return parts;
  };
  let hasChart=false;
  paras.forEach((block,i)=>{
    const id='work-'+(i+1),loc='第 '+(i+1)+' 段';
    if(block.trim()==='[对比]'){
      ok(!hasChart&&record(comparison),loc+' 需要一份单独的对比数据；每稿最多一组');
      allow(comparison,['title','result','measure','unit','counter','scope','source','groups']);
      const {title,result,...data}=comparison;
      pages.push({type:'contribution',id,kicker:period,title,result,data});hasChart=true;return;
    }
    const lines=block.split('\n'),heading=lines.shift();
    ok(heading.trim(),loc+' 请把标题放在第一行');
    const before=lines[0]?.match(/^原来[：:](.*)$/u),after=lines[1]?.match(/^现在[：:](.*)$/u);
    if(before&&after&&lines.length<=3&&(lines.length===2||/^依据[：:]/.test(lines[2]))){
      const p={id,type:'change',title:text(heading,loc+' 标题',52),kicker:period,verbatim:true,
        before:text(before[1],loc+' 原来',80),after:text(after[1],loc+' 现在',80)};
      if(lines.length===3)p.evidence=text(lines[2].slice(3),loc+' 依据',100);
      pages.push(p);return;
    }
    // A lone long record has no explicit headline: use the supplied role as
    // the running head and preserve the complete record in the body.
    const standalone=!lines.length&&[...heading].length>56;
    const h=standalone?role:text(heading,loc+' 标题',56);
    const body=standalone?heading:lines.join('\n');
    const parts=body.trim()?chunk(body,venue==='stage'?72:125,loc,h):[''];
    parts.forEach((part,j)=>{
      const p={id:id+'-'+(j+1),type:'statement',title:h,kicker:period,verbatim:true};
      if(part)p.body=part;
      pages.push(p);
    });
  });
  ok(!comparison||hasChart,'对比数据尚未放入大纲，请在相应位置单独写一段 [对比]，或移除数据');
  ok(pages.length>=1&&pages.length<=36,'拆分后需要 1–36 页正文；请分成两份或整理工作记录');
  return report;
}
