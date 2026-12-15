import test from 'node:test';
import assert from 'node:assert/strict';
import {paperLayout,movePaper,studyPositions} from '../skills/winter-deck/runtime/classic/stage-layout.mjs';
const frame=p=>{
 const a=2*Math.PI*p.rot/360,w=Math.abs(p.w*Math.cos(a))+Math.abs(p.h*Math.sin(a)),h=Math.abs(p.w*Math.sin(a))+Math.abs(p.h*Math.cos(a));
 const x=p.x+(p.w-w)/2,y=p.y+(p.h-h)/2;
 return {x,y,right:x+w,bottom:y+h}
};
test('每张票和同岗名牌都可见，旋转后的纸角不挤入邻纸或越过工作面',()=>{
 for(const [type,n]of [['chapter',6],['figures',4],['actions',6],['risks',5],['people',6],['points',6],['features',9]]){
  for(let count=1;count<=n;count++)for(let at=-1;at<count;at++){
    const cards=paperLayout(type,count,at),label=type+' count='+count+' at='+at;
    assert.equal(cards.length,count);
    assert.equal(cards.filter(c=>c.hot).length,at<0?0:1,label);
    if(at>=0)assert(cards[at].hot,label);
    const boxes=cards.map(frame);
    for(const [i,r]of boxes.entries()){
      assert(r.x>0&&r.y>0&&r.right<1696&&r.bottom<640,label+' '+JSON.stringify(r));
      for(const other of boxes.slice(i+1))assert(Math.min(r.right,other.right)<=Math.max(r.x,other.x)||
       Math.min(r.bottom,other.bottom)<=Math.max(r.y,other.y),label+' overlap');
    }
  }
 }
 const stat=paperLayout('figures',3,-1);
 assert.equal(new Set(stat.map(p=>p.y)).size,1,'不让第三项单独跌到第二行');
 assert(stat[0].x<stat[1].x&&stat[1].x<stat[2].x);
});
test('单据换位围绕卡片中心，两个方向始终同比缩放',()=>{
 let timeline;
 const target={dataset:{pbHot:'true'},getAnimations:()=>[],animate(frames,duration){timeline={frames,duration}}};
 movePaper(target,{left:208,top:311,width:125,height:57},{left:25,top:20,width:472,height:240},{width:848});
 const [from,to]=timeline.frames;
 assert.equal(to.scale,'1');
 assert(Math.abs(+from.scale-Math.min(125/472,57/240))<.0001);
 const [x,y]=from.translate.split(' ').map(parseFloat);
 assert.equal(25+472/2+x/2,208+125/2);assert.equal(20+240/2+y/2,311+57/2)
});
test('高低层和长短时间轴采用独立的定位规则，日期不带量值',()=>{
 for(const h of [441,520,643]){
  for(const count of [3,4,5]){
   const levels=studyPositions('pyramid',Array.from({length:count},()=>({})),h);
   for(const [j,o]of levels.entries()){
    assert(Math.abs(o.y+o.h/2-o.cy)<.1);
    assert(o.x>=950&&o.x+o.w<1696&&o.y+o.h<h);
    if(j)assert(o.y>levels[j-1].y+levels[j-1].h);
   }
  }
  for(const n of [2,3,4,5,6,7,8]){
    const long=n>3,lane=1696/n;
    const f=studyPositions('timeline',Array.from({length:n},(_,i)=>({x:lane*i+12,y:long&&i%2===1?h*.7:3,w:lane-24})),h);
    for(const [i,p]of f.entries()){
     assert(p.cx>=p.x&&p.cx<=p.x+p.w);
     if(i)assert(p.cx>f[i-1].cx&&p.cy===f[i-1].cy);
     assert(p.y+p.h<p.cy-40||p.y>p.cy+40);
    }
  }
 }
})
