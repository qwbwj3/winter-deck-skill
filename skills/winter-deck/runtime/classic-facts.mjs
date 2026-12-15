// Shared by preflight and the bundled Classic chart. All quantities are in
// the supplied unit. A significant contradiction cannot be scaled to fit.
export function barFacts(page,baseMode='max'){
  const a=page.items,down=page.better==='down',target=page.target?.value,has=Number.isFinite(target);
  const base=baseMode==='target'&&has?target:(page.max??100);
  const fi=Number.isInteger(page.focus)?page.focus:a.reduce((best,item,i)=>
    (down?item.value>a[best].value:item.value<a[best].value)?i:best,0);
  const focus=a[fi],pass=has?a.filter(x=>down?x.value<=target:x.value>=target).length:a.length;
  const raw=Array.isArray(focus.breakdown)?focus.breakdown:[];
  const sum=raw.reduce((acc,v)=>acc+(v?.value??NaN),0),missing=base-focus.value;
  const diff=has?focus.value-target:0;
  const tiny=8*Number.EPSILON*Math.max(Math.abs(base),Math.abs(focus.value),Math.abs(sum));
  const ok=Number.isFinite(sum)&&raw.length<=5&&raw.every(x=>Number.isFinite(x?.value)&&x.value>0);
  const tolerance=page.breakdownRounding===true?10**-(page.decimals??1):0;
  const validParts=ok&&!down&&missing>0&&raw.length>0&&sum<=missing+tiny&&missing-sum<=tiny+tolerance;
  const gap=Number(Math.abs(diff).toPrecision(14));
  const gapText=gap.toLocaleString('zh-CN',{maximumSignificantDigits:14});
  const vsTarget=!has?undefined:diff===0?'刚好达到目标':(diff>0?'比目标高 ':'比目标低 ')+gapText+(page.diffUnit??page.unit??'');
  const mismatch=raw.length&&!validParts?(down?'越低越好时，不使用向上补足的拆分。':
    '拆分合计 '+Number(sum.toPrecision(14))+'，与'+(baseMode==='target'?'目标':'满分')+'差额 '+Number(missing.toPrecision(14))+' 不符。请修改分项或移除拆分。'):'';
  // A target and an item with different values must not appear to be equal.
  const decimals=Number.isInteger(page.decimals)&&page.decimals>=0&&page.decimals<=2?page.decimals:2;
  const display=n=>Number(n.toFixed(decimals));
  const precision=has&&target>0&&display(target)===0?'目标在当前精度会显示成零，请更换单位或提高精度。':
    has&&a.some(x=>x.value!==target&&display(x.value)===display(target))?'当前精度把不同的实绩与目标显示成了同一个值。请提高精度或更换单位。':
    raw.some(x=>x?.value>0&&Number.isFinite(x.value)&&display(x.value)===0)?'分项在当前精度会显示成零。请提高精度或更换单位。':'';
  // top.share is a share of the supplied components, not of the
  // unrounded shortfall. Keep both amounts visible when they differ.
  const roundedParts=validParts&&missing-sum>tiny?{
    total:Number(sum.toPrecision(14)),gap:Number(missing.toPrecision(14))
  }:null;
  return {fi,pass,gap,vsTarget,validParts,roundedParts,mismatch,precision};
}
