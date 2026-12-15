import assert from 'node:assert/strict';
import test from 'node:test';
import {timePath,timeView,horizonBand} from '../skills/winter-deck/runtime/classic/trend-layout.mjs';
import {shareInk,stackEnvelope} from '../skills/winter-deck/runtime/classic/chart-plate.mjs';

class Vec{
 constructor(x=0,y=0,z=0){this.set(x,y,z)}
 set(x,y,z){this.x=x;this.y=y;this.z=z;return this}
 fromArray(x,i){return this.set(x[i],x[i+1],x[i+2])}
}
class Range{
 constructor(){this.min=new Vec(Infinity,Infinity,Infinity);this.max=new Vec(-Infinity,-Infinity,-Infinity)}
 expandByPoint(v){for(const axis of ['x','y','z']){this.min[axis]=Math.min(this.min[axis],v[axis]);this.max[axis]=Math.max(this.max[axis],v[axis])}return this}
 getCenter(v){for(const axis of ['x','y','z'])v[axis]=(this.min[axis]+this.max[axis])/2;return v}
 expandByScalar(v){for(const axis of ['x','y','z']){this.min[axis]-=v;this.max[axis]+=v}return this}
}
const lib={Vector3:Vec,Box3:Range,CatmullRomCurve3:class{}};
test('时间插值不越过两个相邻实测点，不给持平月份添出峰谷',()=>{
 for(const amounts of [[-3,0,0,0,1],[0,22,1,1,1,-9,80,0],[12,11,8,7],[1,3]]){
  const nodes=amounts.map((v,i)=>new Vec(i,v,0)),line=timePath(lib,nodes);
  for(let i=0;i<amounts.length-1;i++){
   const a=amounts[i],b=amounts[i+1],low=Math.min(a,b),high=Math.max(a,b);
   let prev=a;
   for(let j=0;j<=200;j++){
    const v=line.getPoint((i+j/200)/(amounts.length-1));
    assert(Math.abs(v.x-i-j/200)<1e-10);
    assert(v.y>=low-1e-9&&v.y<=high+1e-9);
    assert((v.y-prev)*(b-a)>=-1e-8,'没有反向的虚假拐点');prev=v.y
   }
   assert(Math.abs(prev-b)<1e-9)
  }
 }
});
test('工程稿读时间用正投影，不更改其余模型的相机和原预设',()=>{
 const p={compose:'isoplan',camera:{iso:true}},eye=[6,5,24],aim=[1,2,.5];
 const [style,front,focus]=timeView(p,eye,aim,'trend');
 assert(style.camera.ortho&&!style.camera.iso);assert.equal(front[0],focus[0]);
 assert.equal(Math.hypot(front[0]-1,front[2]-.5),Math.hypot(eye[0]-1,eye[2]-.5));
 assert.deepEqual(timeView(p,eye,aim,'kpi'),[p,eye,aim]);assert.equal(p.camera.iso,true);
 const without={compose:'pinboard'};
 assert.equal(timeView(without,eye,aim,'trend')[1][0],aim[0]);
});
test('转入预测才标出未来区间；退回不残留括线',()=>{
 const labels=[],axis=(left,opacity)=>({axis:{ownerDocument:{createElement:()=>({style:{}})},parentNode:{append:node=>labels.push(node)},dataset:{},style:{top:'705px',left:left+'px',opacity}}});
 const marks=[axis(200,1),axis(300,1),axis(400,1),axis(500,0)];
 horizonBand(marks,2,1);horizonBand(marks,2,2);assert.equal(labels.length,0);
 marks.at(-1).axis.style.opacity=1;
 horizonBand(marks,2,2);assert.equal(labels.length,1);
 assert(parseFloat(labels[0].style.left)>300);assert.equal(labels[0].textContent,'预测');
 horizonBand(marks,2,1);assert(labels[0].hidden);
 horizonBand(marks,2,2);assert.equal(labels.length,1);assert(!labels[0].hidden)
});
test('原始次序不同也按金额选项，合计不提前标橙色',()=>{
 const d={items:[{name:'乙',value:3},{name:'丙',value:2},{name:'甲',value:5}],steps:[{},{title:'两大项占{topTwoShare}%'},{}],focus:'乙'};
 const marked=step=>d.items.filter((v,i)=>shareInk(d,step,i)).map(t=>t.name);
 assert.deepEqual(marked(0),[]);assert.deepEqual(marked(1),['乙','甲']);assert.deepEqual(marked(2),['乙']);
 d.items[1].value=10;assert.deepEqual(marked(1),['丙','甲']);assert.deepEqual(marked(2),['乙']);
 d.items[1].value=5;d.steps[1].title='看各项金额';assert.deepEqual(marked(1),['丙','甲'])
});
test('镜头按真实落点而非掉落高度或未用实例取景',()=>{
 const entries={cur:[1,2,0,0,600,0,99,1000,50],to:[2,2,0,4,2,0,99,99,99],vis:[1,1,0],drop:[0,1,1]};
 const box=stackEnvelope(lib,entries,2,.2);
 assert(box.min.x<1&&box.max.x>4&&box.max.x<10);
 assert(box.max.y>2&&box.max.y<4);
 assert(!stackEnvelope(lib,{...entries,vis:[0,0,0]},0,.2))
});
