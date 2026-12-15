// Estimated em widths and word-aware line breaks shared by paper layouts
// and static director sheets. Neither renderer imports the other.
export const measure=(s,font='hei')=>Array.from(String(s)).reduce((n,x)=>{
  let em=/[\x20-\x7e]/.test(x)?font==='mono'?.618:/[WwMm@%&]/.test(x)?.95:/[ilI .,'’()|!:;]/.test(x)?.36:/[A-Z]/.test(x)?.76:.612:1.016;
  return n+em
},0);
export const fit=(s,sz,width,font)=>Math.max(1,Math.min(sz,Math.floor(width/Math.max(.4,measure(s,font)))));
const breaker=Intl.Segmenter?new Intl.Segmenter('zh-Hans',{granularity:'word'}):null;
export function lines(text,max,rows=2){
 const a=Array.from(text),result=[];
 while(a.length&&result.length<rows-1&&measure(a.join(''))>max*1.145){
   const breaks=breaker?new Set([...breaker.segment(a.join(''))].map(s=>s.index)):null;
   const goal=measure(a.join(''))/Math.max(2,Math.min(rows-result.length,Math.ceil(measure(a.join(''))/max)));
   let n=1,score=Infinity;
   for(let i=1;i<a.length;i++){
     if(/[《「“（]/u.test(a[i-1])||/[，、。！：；）》”」？]/u.test(a[i]))continue;
     const left=measure(a.slice(0,i).join(''));
     const cost=Math.abs(goal-left)+Math.max(0,left-max)*1.35+
       (breaks&&!breaks.has(a.slice(0,i).join('').length)?3.8:0)+
       (/^[奖名分天日时节条份个张元件次》]/u.test(a[i])&&(/[0-9０-９]/u.test(a[i-1])||a[i]==='奖')?6:0)+
       (a[i-1]===' '||a[i]===' '?2.6:0)+
       (/[\dA-Za-z]/.test(a[i-1])&&/[\dA-Za-z%]/.test(a[i])?50:0)
       -(/[，。！？；：、]/u.test(a[i-1])?5.4:0);
     if(cost<score){n=i;score=cost}
   }
   result.push(a.splice(0,n).join(''))
 }
 if(a.length)result.push(a.join(''));
 return result
}
