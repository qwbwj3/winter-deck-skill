// Used by native pages and their Edition attachments. Do not rewrite a
// question, remove punctuation or add spaces when trying to balance a line.
function readingLine(){
  const h=globalThis.document?.getElementsByTagName?.('h1')?.[0];
  if(!h?.ownerDocument||h.children.length||!globalThis.Intl?.Segmenter)return;
  const text=h.textContent;
  if(!text||text.includes('\n')||!/\p{Script=Han}/u.test(text))return;
  const units=t=>[...t].reduce((n,ch)=>n+(ch.charCodeAt(0)<128?.56:1),0);
  const segment=new Intl.Segmenter('zh',{granularity:'word'});
  // Some system dictionaries split compounds (工 / 单, 入 / 库).
  // Keep the domain term or a number and its counter intact first.
  const terms=/(退货单|送检单|工单|回单|账单|清单|订单|单量|签收|核销|复核|退款|退货|交付|对账|入库|出库|质检|排班|提速|返工|调度|工序|复检|客服|回访|姓名|名单|截止|合格率|通过率|达标率|回复率|留存率|退款率|上门|外聘|门店|工作日|小时|分钟|多少张|多少家|几家|几张|几成|哪天|哪批|哪一批|哪一组|几点|几时|几件|几套|几单)/u;
  const phrases=text.split(/(?<=[，；：。！？])/u),tokens=[];
  for(const phrase of phrases){
    if(phrases.length>1&&units(phrase)<=10.6){
      tokens.push(phrase);
      continue
    }
    const words=[];
    const tokensIn=phrase.split(terms).flatMap((word,i)=>i%2?[word]:Array.from(segment.segment(word),g=>g.segment));
    for(const t of tokensIn){
      const prev=words.at(-1)||'';
      if(prev&&(/^[，。？！、；：”’）】》％%‰:,.!?)\s]/u.test(t)||
         /[“‘《（【¥￥]$/u.test(prev)||
         (/\d *$/u.test(prev)&&/^[张条家台件场单次人年月日分秒元套%]/u.test(t))||
         (/^(吗|呢|的|了|后)$/u.test(t)&&units(prev)<5))){
        words[words.length-1]+=t
      }else words.push(t)
    }
    tokens.push(...words)
  }
  if(tokens.join('')!==text||tokens.length<2)return;
  const parts=tokens.map(t=>{
    const span=h.ownerDocument.createElement('span');
    span.textContent=t;
    // An unbroken product code may be wider than an entire phone screen.
    if(units(t)<11){
      span.style.display='inline-block';
      span.style.maxWidth='100%';
      if(/\s$/u.test(t))span.style.whiteSpace='pre-wrap';
    }else{
      span.style.display='inline';
      span.style.overflowWrap='anywhere'
    }
    return span
  });
  h.replaceChildren(...parts);
  h.style.textWrap='balance'
}

export const readingLineScript='\n;('+readingLine.toString()+')();';
