import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { buildModel } from '../skills/winter-deck/runtime/lightbox/model.mjs';
import { renderOffline } from '../skills/winter-deck/scripts/lightbox.mjs';

const fixture = n => JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/lightbox-'+n+'.json',import.meta.url)));
const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-9, a+' ≠ '+b);
const pairA = ['s15','s01'];
test('接手的 36 组 XY 未换样本：18 / 19 反例和全部默认分界按原始点分类', () => {
  const a=fixture('a'),m=buildModel(a);
  assert.equal(m.count,36);assert.equal(m.categories.length,4);
  assert.deepEqual(m.baseClass.counts,{darkhorse:13,giant:6,flat:6,graveyard:11});
  assert.ok(m.baseClass.graveyardCapitalShare>.5);
  assert.ok(m.baseClass.avgDarkhorseY>m.baseClass.avgGraveyardY+35);
  const strict=m.classify(10,65);
  assert.ok(strict.counts.darkhorse+strict.counts.giant<19);
  for(const [x,y] of [[10,45],[18,19],[.2,5],[95,84],[.4,74],[4.18,47]]){
    const c=m.classify(x,y);
    for(const s of m.slides){
      assert.ok(s.sx>=.05&&s.sx<=.95&&s.sy>=.07&&s.sy<=.93);
      near(s.sx,.06+.88*Math.log(s.xValue/.2)/Math.log(95/.2));
      near(s.sy,.91-.82*(s.yValue-5)/79);
      assert.equal(s.sx>=c.cutNx,s.xValue>=x,s.id+' 的横轴错位');
      assert.equal(s.sy<=c.cutNy,s.yValue>=y,s.id+' 的纵轴错位');
      assert.equal(c.statusMap[s.id],s.xValue<x?(s.yValue<y?'flat':'darkhorse'):(s.yValue<y?'graveyard':'giant'));
    }
  }
  const moved=m.classify(18,19),employee=m.slides.find(s=>s.id==='s14');
  assert.ok(employee.sy>moved.cutNy);
  assert.equal(moved.statusMap.s14,'graveyard');
});
test('630 组无序配对，A/B 两种点选顺序都复核：两轴各自比较，不假设反向',()=>{
  const brief=fixture('a'),m=buildModel(brief);let count=0;
  for(let i=0;i<brief.slides.length;i++)for(let j=i+1;j<brief.slides.length;j++){
    const a=brief.slides[i],b=brief.slides[j];
    const result=m.compare(a.id,b.id),reversed=m.compare(b.id,a.id);
    assert.deepEqual(result,reversed);
    for(const axis of ['x','y']){
      const key=axis+'Value',reading=result[axis];
      assert.equal(reading.higher,a[key]>b[key]?a.id:b[key]>a[key]?b.id:null);
      assert.equal(reading.lower,a[key]<b[key]?a.id:b[key]<a[key]?b.id:null);
      near(reading.delta,Math.abs(a[key]-b[key]));
      if(a[key]===b[key])assert.match(reading.text,/相同/);
      else{
        const first=a[key]>b[key]?a:b,second=first===a?b:a;
        const sentence=reading.text.split('：')[1];
        assert.ok(sentence.startsWith(first.short),'主语与数据相反：'+sentence);
        assert.ok(sentence.indexOf(second.short,first.short.length)>0,'比较对象错误：'+sentence);
        if(axis==='x')near(reading.ratio,first.xValue/second.xValue);
        else assert.ok(reading.text.includes((first.yValue-second.yValue)+' 个百分点'));
      }
    }
    count++;
  }
  assert.equal(count,630);
  const sample=m.compare(...pairA);
  assert.match(sample.text,/AI 编辑器是会议纪要的 95 倍/);
  assert.match(sample.text,/AI 编辑器比会议纪要高 2 个百分点/);
});
test('原点和相等值不伪造倍数；极小正数不垫成 0.1；横轴分辨百分比与百分点',()=>{
  const b=fixture('b');b.xCompare='ratio';const a=b.slides[0],z=b.slides[1];
  a.xValue=.000004;z.xValue=.000001;
  assert.match(buildModel(b).compare(a.id,z.id).text,/4 倍/);
  z.xValue=0;let r=buildModel(b).compare(a.id,z.id);
  assert.equal(r.x.ratio,null);assert.doesNotMatch(r.x.text,/倍|Infinity|NaN/);
  a.xValue=0;assert.match(buildModel(b).compare(a.id,z.id).x.text,/相同/);
  b.xUnit='%';z.xValue=3;assert.match(buildModel(b).compare(a.id,z.id).x.text,/3 个百分点/);
  a.xValue=-1;b.xDomain=[-5,1000];b.xUnit='℃';
  assert.match(buildModel(b).compare(a.id,z.id).x.text,/4 ℃/);
});
test('B 题 18 批裁切换单位；筛选必须联动分母，按误差从小到大且并列名次不被拆开',()=>{
  const m=buildModel(fixture('b'));
  assert.equal(m.count,18);
  assert.deepEqual(m.baseClass.counts,{darkhorse:3,giant:5,flat:6,graveyard:4});
  const c=m.classify(500,1,'text');
  assert.equal(c.count,6);assert.equal(Object.keys(c.statusMap).length,6);assert.equal(c.statusMap.lot12,'giant');
  // #07/#08: large, below 1; #09/#10: small, below 1; #11: small, above 1; #12: exactly on both cuts.
  assert.deepEqual(c.counts,{darkhorse:1,giant:1,flat:2,graveyard:2});
  assert.deepEqual(m.rank().slice(0,6).map(r=>r.rank),[1,2,3,3,3,6]);
  assert.equal(m.rank()[0].id,'lot09');
  assert.equal(m.rank('card').length,6);
  const pair=m.compare(...m.heroPair);
  assert.match(pair.x.text,/600 张/);assert.match(pair.y.text,/均为 0.45 mm/);
  assert.doesNotMatch(pair.text,/融资|留存|\$|预计|百分点/);
});
test('拒收缺失、非法分轴、越界、类别、ID 和样本量；避免测量值被投影时强行挤进可视区',()=>{
  const cases=[
    [b=>b.slides[0].category='unknown',/未知分类/],
    [b=>b.slides[0].id=b.slides[1].id,/重复/],
    [b=>b.slides[0].xValue=0,/正数/],
    [b=>b.slides[0].yValue=null,/有限数值/],
    [b=>b.slides[0].xValue=Infinity,/有限数值/],
    [b=>b.slides.length=11,/12 到 48/],
    [b=>b.xDomain=[1,100],/覆盖/],
    [b=>b.yDomain=[80,80],/递增/],
    [b=>b.categories[0].color='red;url(https:)',/颜色/],
    [b=>b.defaultCutY=100,/超出/],
    [b=>b.heroPair=['s01','s01'],/不同/],
  ];
  for(const [mutate,expected] of cases){const b=fixture('a');mutate(b);assert.throws(()=>buildModel(b),expected);}
  const edge=fixture('a');edge.slides[3].id='__proto__';
  assert.equal(buildModel(edge).baseClass.statusMap['__proto__'],'graveyard');
});

test('单文件可复现且没有外部依赖：输入内的 HTML 不得逃逸，原始记录可复核',()=>{
  for(const k of ['a','b']){
    const brief=fixture(k);brief.title+=' </script><img src=x>';
    const r1=renderOffline(brief),r2=renderOffline(brief);
    assert.equal(r1.html,r2.html);assert.ok(r1.html.includes('WinterLightboxModel'));
    assert.ok(r1.html.includes('loupeDrawer'));assert.ok(!r1.html.includes('</script><img src=x>'));
    assert.doesNotMatch(r1.html,/<script\b[^>]*\bsrc=|<link\b[^>]*stylesheet|https?:\/\/[^\s"'<>]+\.(?:js|css)/i);
    assert.deepEqual(JSON.parse(r1.html.match(/<script type="application\/json" id="brief">([\s\S]*?)<\/script>/)[1]),brief);
    if(k==='b')assert.doesNotMatch(r1.html,/融资额|企业存续|平均留存|高投入|烧钱|单月营收/);
  }
});

// Exercise the inline player, not merely helper calculations. No browser layout is
// inferred from this minimal DOM; pixel and touch readability need real playback.
function loadPlayer(brief) {
  const tags = new Map(), keys = {};
  class El {
    constructor(tag){
      this.tagName=tag.toUpperCase();this.textContent='';this.dataset={};this.children=[];
      this.style={setProperty(k,v){this[k]=v}};this.classList={toggle(){}};
      this.clientWidth=350;this.clientHeight=320;this.attrs={};
    }
    append(...children){this.children.push(...children)}
    appendChild(c){this.children.push(c);return c}
    setAttribute(k,v){this.attrs[k]=v}
    replaceChildren(){this.children=[]}
    showModal(){this.open=true}
  }
  const get=id=>{if(!tags.has(id))tags.set(id,new El('div'));return tags.get(id)};
  const modes=['grid','scatter','rank'].map(mode=>{const el=new El('button');el.dataset.mode=mode;return el;});
  const document={body:get('body'),getElementById:get,querySelector:get,querySelectorAll:()=>modes,createElement:name=>new El(name),referrer:'index.html'};
  const window={addEventListener:(k,f)=>{keys[k]=f}};window.top={};window.self=window;
  get('brief').textContent=JSON.stringify(brief);
  const {html}=renderOffline(brief);
  vm.runInNewContext(html.match(/<script>'use strict';([\s\S]*?)<\/script>/)[1],{window,document,location:{search:'?embed=1'},URLSearchParams});
  const scene=window.WinterScene;
  return {get,scene,state:window.WinterLightbox.getState,keys,modes,slides:get('glassTable').children};
}
test('实际内联播放器：停讲与倒翻、筛选计数、阈值复原、两片选择和嵌入约束',()=>{
  const {get,scene,state,keys,modes,slides}=loadPlayer(fixture('a'));
  assert.equal(scene.index,0);assert.equal(scene.count,3);assert.equal(get('back').hidden,true);
  assert.equal(get('thresholds').hidden,true);assert.equal(slides.length,36);
  assert.match(get('loupeDelta').textContent,/AI 编辑器是会议纪要的 95 倍/);
  get('next').onclick();assert.equal(scene.index,1);
  const point=slides.find(e=>e.dataset.id==='s14');const mark=point.style['--y'];
  // The physical log slider must use the same extent as the plotted axis.
  const logFraction = x => Math.log(x/.2)/Math.log(95/.2);
  near(Number(get('slCutX').value),logFraction(10));
  get('slCutX').value=String(logFraction(18));get('slCutX').oninput();
  assert.equal(get('valCutX').value,'18');near(Number(get('slCutX').value),logFraction(18));
  get('valCutY').value='19';get('valCutY').onchange();
  assert.equal(state().cutX,18);assert.equal(state().cutY,19);
  assert.equal(point.style['--y'],mark);assert.ok(parseFloat(mark)>parseFloat(get('crossH').style.top));
  assert.equal(point.dataset.quadrant,'graveyard');
  get('defaults').onclick();assert.equal(state().cutX,10);assert.equal(state().cutY,45);
  modes[2].onclick();assert.equal(scene.index,2);assert.equal(get('next').disabled,true);
  keys.keydown({key:'ArrowLeft',target:{tagName:'INPUT'}});assert.equal(scene.index,2);
  keys.keydown({key:'ArrowLeft',preventDefault(){}});assert.equal(scene.index,1);
  get('catFilters').children[1].onclick();
  assert.equal(state().visible,11);assert.equal(slides.filter(el=>!el.hidden).length,11);
  assert.equal(Object.values(state().counts).reduce((s,n)=>s+n,0),11);
  get('selectA').value='s13';get('selectA').onchange();
  get('selectB').value='s01';get('selectB').onchange();
  assert.match(get('loupeDelta').textContent,/播客剪辑是会议纪要的 2.75 倍/);
  assert.match(get('loupeDelta').textContent,/会议纪要比播客剪辑高 13 个百分点/);
  scene.go(0);assert.equal(scene.index,0);
  assert.equal(slides.find(el=>el.dataset.id==='s14'),point);
  assert.equal(get('prev').disabled,true);
  const b=loadPlayer(fixture('b'));b.scene.go(1);
  const copy=['loupeDelta','bannerVal','bannerSub','xCap','yCap'].map(k=>b.get(k).textContent).join(' ');
  assert.match(copy,/0.45 mm/);assert.doesNotMatch(copy,/融资|留存|美元|\$|烧钱/);
});

test('两项都达标、两项都下降，不以大值代替要回答的问题',()=>{
  const b=fixture('support'),s=buildModel(b);
  const names=c=>c.buckets[s.focusQuadrant].map(q=>q.short);
  assert.deepEqual(names(s.baseClass),['西岸','北站','环城','岭北']);
  assert.deepEqual(names(s.classify(600,94)),['岭北']);
  assert.deepEqual(names(s.classify(600,100)),[]);
  const cost=buildModel(fixture('improvement'));
  assert.deepEqual(cost.baseClass.buckets[cost.focusQuadrant].map(q=>q.short),['东湖','南门','北站']);
  assert.throws(()=>buildModel({...b,focusQuadrant:'good'}),/focusQuadrant/);
});
