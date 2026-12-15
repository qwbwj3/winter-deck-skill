// Shared by the preflight checker and the offline slide. No story is inferred
// from a unit, a colour or an improvement direction.
export function trendWords(start,end,before,after){
 const cmp=(a,b)=>Math.abs(a-b)<=8*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b))?0:Math.sign(a-b);
 const move=cmp(end,start),speed=cmp(Math.abs(after),Math.abs(before));
 const shift=after===0?(before===0?'前后都没有变化':'平均变化为零'):
   before===0?(after>0?'转为上升':'转为下降'):
   Math.sign(before)!==Math.sign(after)?(after>0?'由降转升':'由升转降'):
   (after>0?'平均增幅':'平均降幅')+(speed===0?'不变':speed>0?'变大':'变小');
 return {dir:move===0?'持平':move>0?'增长':'下降',verb:move===0?'保持在':move>0?'涨到':'降到',shift};
}
export function cubeScale(v,r,unit){
 const n=Math.max(v,r);
 if(unit>0&&Number.isFinite(unit)&&n/unit<=1300)return unit;
 if(!n)return 1;
 const x=n/1300||Number.MIN_VALUE,e=10**Math.floor(Math.log10(x))||Number.MIN_VALUE;
 return ([1,2,5,10].find(t=>t*e>=x)??10)*e;
}
export function averageText(v,count,decimals=0){
 const n=v/count;if(!Number.isFinite(n))return '';
 if(n>0&&n<.001)return '<0.001';
 const digits=Math.max(decimals,Number.isInteger(n)?0:n<.1?3:2);
 const shown=Number(n.toFixed(digits));
 return (Math.abs(n-shown)>8*Number.EPSILON*Math.abs(n)?'约':'')+
  shown.toLocaleString('zh-CN',{minimumFractionDigits:decimals,maximumFractionDigits:digits});
}

// Only the size of the change is rounded. For a zero or negative starting
// value the ordinary growth-rate sentence is not defined.
export function ordinaryPct(end,start,absolute=false){
 if(!(start>0))return;
 const raw=(end-start)/start*100,v=absolute?Math.abs(raw):raw;
 if(!Number.isFinite(v))return;
 if(!v)return '0';
 if(Math.abs(v)<.01)return v<0?'>−0.01':'<0.01';
 return String(Number(v.toFixed(Math.abs(v)<1?2:1)));
}
export function magnitude(value,decimals=0){
 if(!Number.isFinite(value))return '';
 const d=Math.max(0,Math.min(2,decimals??0));
 if(!value)return (0).toFixed(d);
 if(Math.abs(value)<.001)return value<0?'>−0.001':'<0.001';
 const n=Number(value.toPrecision(12));
 const digits=Math.min(3,Math.max(d,Number.isInteger(n)?0:(Math.abs(n)<.1?3:2)));
 return n.toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:digits});
}
export function trendDomain(lo,hi,start){
 const s=Math.max(hi-lo,Math.abs(hi)*.08,Math.abs(lo)*.08,.000001);
 const min=Number.isFinite(start)&&start<lo?start:
  start==='zero'?Math.min(0,lo-s*.08):
  lo>=0?Math.max(0,lo-s*.58):lo-s*.18;
 const max=Math.max(hi+(hi-min)*.12,hi+s*.15,start==='zero'?0:hi);
 return {min,max}
}
