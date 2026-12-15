import test from 'node:test';
import assert from 'node:assert/strict';
import {treePositions} from '../skills/winter-deck/runtime/classic/tree-layout.mjs';

test('Every trunk owns a continuous band: no split sibling set, stray parent, covered connector or clipped leaf',()=>{
  const cases=[[0],[1,3,2],[2,2,2],[3,3,3],[1,3,2,1],[3,3,3,3],[3,0,1,2],[0,0,0,0]];
  for(const cells of cases)for(const h of [581,617,643]){
    const data=cells.map((n,i)=>({label:'仓'+i,children:Array.from({length:n},(_,k)=>({label:i+'-'+k}))}));
    const points=treePositions(data,h),trunks=points.filter(p=>p.level===1);
    assert.equal(points.length,1+cells.length+cells.reduce((n,c)=>n+c,0));
    assert.equal(trunks.length,cells.length);
    let previous=-1;
    for(let i=0;i<cells.length;i++){
      const leaves=points.filter(p=>p.parent===i+1);
      assert.equal(leaves.length,cells[i]);
      if(!leaves.length)continue;
      assert.ok(leaves[0].y>previous);
      assert.ok(Math.abs((leaves[0].cy+leaves.at(-1).cy)/2-trunks[i].cy)<.01);
      for(const leaf of leaves){
        assert.ok(leaf.y>previous);
        assert.ok(leaf.h>=40,'not enough room for one label');
        previous=leaf.y+leaf.h;
      }
    }
    for(const item of points){
      assert.ok(item.y>=0&&item.y+item.h<=h+.01&&item.x+item.w<=1696);
      const parent=points[item.parent];
      if(parent)assert.ok(parent.x+parent.w+36<item.cx);
    }
  }
});
