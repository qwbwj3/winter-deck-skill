// A quantity in flight cannot be used as the lens stop. Once the next
// arrangement is known, frame both the occupied positions and the landing
// positions. Ignore unused slots of the 1300-instance pool.
export function stackEnvelope(lib,marks,count,unit){
 const box=new lib.Box3(),p=new lib.Vector3();
 let seen=false;
 for(let i=0;i<marks.vis.length;i++){
   const a=i<count;
   if(a){box.expandByPoint(p.fromArray(marks.to,3*i));seen=true}
   if(marks.vis[i]>.01&&!marks.drop[i]){
     box.expandByPoint(p.fromArray(marks.cur,3*i));seen=true
   }
 }
 if(!seen)return null;
 // A single piece should stay recognisable, not fill the entire sheet.
 const mid=box.getCenter(new lib.Vector3());
 const minW=1.6;
 box.expandByPoint(p.set(mid.x-minW,0,mid.z-.6));
 box.expandByPoint(p.set(mid.x+minW,Math.max(.72,box.max.y+.22),mid.z+.6));
 return box.expandByScalar(unit*.55)
}

// Numbers 1 and 2 are positions in the sorted values, not input slots.
// On a total there is no highlighted piece. Reveal a pair together only
// when such a sentence was actually supplied by the author.
export function shareInk(page,step,index){
 if(!step)return false;
 const rows=page.items,order=rows.map((_,i)=>i).sort((a,b)=>rows[b].value-rows[a].value);
 if(step===1&&JSON.stringify(page.steps?.[1]||{}).includes('{topTwoShare}'))
   return order.slice(0,2).includes(index)&&rows[index]?.value>0;
 const focus=step===2?Number.isInteger(page.focus)?page.focus:rows.findIndex(t=>t.name===page.focus):-1;
 const first=focus>=0?focus:order[0];
 return step===2?index===first:rows[index]?.value===rows[first].value
}
