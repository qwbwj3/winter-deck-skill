// Opt in explicitly. Imported Studio decks remain literal by default.
export function comparisonText(scene){
  if(scene.dynamic===undefined||scene.dynamic===false)return scene;
  if(scene.dynamic!==true||scene.kind!=='comparison')throw Error('dynamic 只用于 comparison，须为布尔值');
  const values=scene.items.map(i=>i.value),hi=Math.max(...values),lo=Math.min(...values);
  const names=v=>scene.items.filter(it=>it.value===v).map(it=>it.label);
  const group=names(hi),fmt=n=>n.toLocaleString('zh-CN',{maximumSignificantDigits:15});
  const refs={highest:group.join('、'),lowest:names(lo).join('、'),max:fmt(hi),min:fmt(lo),unit:scene.unit??'',
    maximum:hi===lo?(hi===0?'各项均为零':'各项相同'):group.join('、')+(group.length>1?'并列最多':'最多')};
  const fill=(s,vars=refs)=>s?.replace(/\{\{([^{}]+)\}\}/g,(_,field)=>{
    if(!Object.hasOwn(vars,field))throw Error('本页没有读数 '+field);
    return vars[field];
  });
  return {...scene,title:fill(scene.title),body:fill(scene.body),notes:fill(scene.notes),
    items:scene.items.map(i=>({...i,detail:fill(i.detail,{...refs,value:fmt(i.value),name:i.label})}))};
}
