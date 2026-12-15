import {test} from 'node:test';
import assert from 'node:assert/strict';
import {surfaces} from '../scripts/surface-index.mjs';
import {bindPhotoRegion} from '../skills/winter-deck/runtime/photo-region.mjs';

test('运行入口：同名内容和不同镜头不能互相代替，独立与嵌入不重复计算',async()=>{
 const {entries}=await surfaces(),one=(name,family)=>entries.find(x=>x.family===family&&x.id===name);
 assert.notEqual(one('sankey','Classic').source,one('sankey','互动').source);
 for(const action of ['cut','carry'])assert.notEqual(one(action,'Studio动作').source,one(action,'演出动作').source);
 assert.equal(entries.filter(x=>x.id==='interval-arcs').length,1);
 const gallery=one('cover-space','Edition');
 assert.equal(gallery.entry,'scripts/cover-space.mjs');
 assert(entries.some(x=>x.related.includes('runtime/interval-arcs/arcs.js')));
 assert(entries.some(x=>x.related.includes('runtime/photo-region.mjs')));
 assert(!entries.some(x=>x.id==='keynote-dark'||x.id==='scope'||x.id==='signal-room'))
});

test('原图拖框：事件回到原图时仍能完成；取消、其他手指、失焦或单击不应改动旧选框',()=>{
 const doc=new EventTarget(),win=new EventTarget(),wrap=new EventTarget();
 doc.defaultView=win;
 const sheet={ownerDocument:doc,closest:()=>wrap,isConnected:true,getBoundingClientRect:()=>({left:12,top:5,width:100,height:200}),setPointerCapture:()=>{},hasPointerCapture:()=>false};
 const saved=[],drafts=[];let active=true,aborts=0;
 bindPhotoRegion(sheet,{canStart:()=>active,preview:p=>drafts.push(p),apply:p=>saved.push(p),cancel:()=>aborts++});
 const point=(type,x,y,id=1)=>Object.assign(new Event(type,{cancelable:true}),{pointerId:id,clientX:x+12,clientY:y+5,button:0,buttons:type==='pointerup'?0:1});
 const press=(x=80,y=160)=>sheet.onpointerdown(point('pointerdown',x,y));
 const give=(...args)=>doc.dispatchEvent(point(...args));
 press();give('lostpointercapture',78,148);give('pointermove',44,111);give('pointerup',3,5,2);
 assert.equal(saved.length,0);assert.equal(drafts.length,1);
 give('pointerup',-10,60);assert.deepEqual(saved,[[0,.3,.8,.5]]);
 press();give('pointermove',60,30);give('pointercancel',60,30);give('pointerup',30,30);
 press();give('pointermove',33,10);win.dispatchEvent(new Event('blur'));give('pointerup',30,30);
 press();give('pointermove',20,30);give('pointerup',80,160);
 press();wrap.dispatchEvent(new Event('close'));give('pointerup',20,30);
 press();active=false;give('pointerup',3,8);
 assert.equal(aborts,5);assert.equal(saved.length,1)
})
