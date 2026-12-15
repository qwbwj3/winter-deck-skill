import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {profileNumber,profileGap,profileViews} from '../skills/winter-deck/runtime/profiles/numbers.mjs';
import {intersection as registerModel} from '../skills/winter-deck/runtime/three-mask/model.mjs';
import {amounts as measureParts} from '../skills/winter-deck/runtime/rate-center/model.mjs';
import {measure as measureIntervals} from '../skills/winter-deck/runtime/interval-arcs/measure.mjs';

const read = file => readFileSync(new URL('../skills/winter-deck/' + file, import.meta.url), 'utf8');
const fixture = name => JSON.parse(read('examples/' + name + '-fixture.json'));

// Independent expectations, not a copy of the player's stop count/step table.
const stops = {
  profiles: ['WinterProfiles','#viewname',['全部装配线','甲线','丙线','两组对比']],
  'three-mask': ['RegisterStudy','#stage',['逐份看','三份共有','只差一份']],
  'rate-center': ['CenterStudy','#value',['75.00','80.00','9.00']],
  'interval-arcs': ['ArcStudy','#num',['4','4','2']]
};

// Execute the shipped event handlers and data models, substituting only browser
// primitives and the visual renderer. Actual typography/geometry need real frames.
function mount(name, kind='iframe', reduced=true, data=fixture(name)) {
  class Element {
    children=[]; dataset={}; style={}; hidden=false; disabled=false; open=false; textContent='';
    add(node) { this.append(node); }
    append(...nodes) { this.children.push(...nodes); }
    prepend(node) { this.children.unshift(node); }
    replaceChildren(...nodes) { this.children=nodes; }
    setAttribute(k,v) { this[k]=v; }
    getBoundingClientRect(){return {width:320,height:this.hidden?0:90}}
    cloneNode(){ return new Element(); }
    replaceWith() {}
    addEventListener() {}
    click(){ if (!this.disabled) this.onclick?.(); }
    showModal(){ this.open=true; }
    close(){ this.open=false; }
  }
  const elements=new Map(), listeners=new Map(), frames=new Map();
  function el(s) { if(!elements.has(s)) elements.set(s,new Element()); return elements.get(s); }
  el(({profiles:'#profiles-data','interval-arcs':'#arcb'})[name] || '#brief').textContent=JSON.stringify(data);
  const history=[], log={full:0,position:null};
  const location={hash:'#2',search:kind==='flag'?'?audit=1&embed=1&x=2':''};
  const surface={mount:() => ({render(position) { log.position=position; }})};
  const window={ProfileScene:surface,top:{}};
  window.self=kind==='iframe'?{}:window.top;
  let now=0,id=0;
  vm.runInNewContext(read('runtime/'+name+'/player.js'),{
    window, location, history:{replaceState(a,b,url){ history.push(url); location.hash=url; }},
    document:{querySelector:el,getElementById:id=>el('#'+id), createElement:()=>new Element(), createTextNode:t=>t,
      documentElement:{requestFullscreen(){ log.full++; }}},
    registerModel,measureParts,measureIntervals,profileNumber,profileGap,profileViews,RegisterArt:surface,CentroidArt:surface,ArcShape:surface,Option:Element,Image:Element,
    matchMedia:()=>({matches:reduced,addEventListener(){}}),
    addEventListener:(name,listener)=>listeners.set(name,listener),
    performance:{now:()=>now},requestAnimationFrame:cb=>{frames.set(++id,cb);return id;},cancelAnimationFrame:key=>frames.delete(key)
  },{filename:name+'/player.js'});
  return {window,history,el,log,listeners,
    key:key=>listeners.get('keydown')({key,target:el('body'),preventDefault(){}}),
    flush(){ const todo=[...frames.values()]; frames.clear(); now+=6000; todo.forEach(f=>f(now)); }};
}

for(const [name,[api,selector,expected]] of Object.entries(stops)){
  test(name+': all native stops and both embedding paths map to the same scene',()=>{
    for(const kind of ['iframe','flag','standalone']){
      const {window:w,history,el,key,log,listeners}=mount(name,kind);
      const scene=w.WinterScene, solo=kind==='standalone';
      assert.equal(scene.count,expected.length);
      assert.equal(scene.index,solo?1:0,'only standalone reads its URL hash');
      assert.equal(listeners.has('hashchange'),solo);
      assert.equal(el('#full').hidden,!solo);
      assert.equal(el('#full').disabled,!solo);
      key('f');assert.equal(log.full,solo?1:0);
      assert.equal(w.__deck.stepCount,expected.length);
      for(const i of [...expected.keys()].reverse()){
        assert.equal(scene.go(i),true);
        assert.equal(scene.index,i);
        assert.equal(w[api].state().stop,i);
        assert.equal(w.__deck.state().position,i);
        assert.equal(log.position,i);
        assert.equal(String(el(selector).textContent),expected[i]);
        if(name==='interval-arcs'){
          assert.equal(el('#measure').textContent,['道工序','道工序','分30秒'][i]);
          assert.equal(el('#clock').textContent,i===2?'09:28:00 — 09:30:30':'09:06:30 — 09:13:00');
          if(i===0)assert.match(el('#explain').textContent,/7 道工序，首尾相隔 30分30秒/);
        }
      }
      for(const invalid of [-1,0.25,expected.length,NaN,'1'])assert.equal(scene.go(invalid),false);
      assert.equal(scene.index,0);
      w[api].go(1);assert.equal(scene.index,1);
      key('ArrowRight');assert.equal(scene.index,2);
      el('#prev').click();assert.equal(scene.index,1);
      key('End');assert.equal(scene.index,expected.length-1);
      key('Home');assert.equal(scene.index,0);
      if(solo)assert.equal(history.at(-1),'#1');else assert.deepEqual(history,[]);
    }
  });

  test(name+': an interrupted native camera/motion lands on the most recent stop',async()=>{
    const {window:w,log,flush}=mount(name,'iframe',false);
    w.WinterScene.go(2);assert.equal(w[api].state().moving,true);
    const pending=w[api].settle();w.WinterScene.go(1);flush();
    const state=await pending;
    assert.equal(state.position,1);
    assert.equal(state.moving,false);
    assert.equal(log.position,1);
    w.WinterScene.go(2);assert.equal(w.__deck.settle().position,2);
    flush();assert.equal(log.position,2);
  });
}

test('profiles: raw rows and narrated comparison agree on shift 9',()=>{
  const {window:w,el}=mount('profiles');
  w.WinterScene.go(3); el('#source').click();
  const raw=()=>el('#counts').children[8].children.map(c=>c.textContent);
  assert.deepEqual(raw(),['班09','28']);
  el('#whichgroup').value='0';el('#whichgroup').onchange();
  assert.deepEqual(raw(),['班09','17']);
  assert.match(el('#comment').textContent,/丙线 28 件，甲线 17 件，相差 11 件/);
});

test('three-mask: projection, side inspection and changing the selected hole agree',()=>{
  const {window:w,el}=mount('three-mask');
  w.WinterScene.go(1);assert.match(el('#point').textContent,/都有的 3/);
  w.WinterScene.go(2);assert.match(el('#caption').textContent,/Safari 17\.2/);
  assert.equal(w.RegisterStudy.choose('sizeadjust'),true);
  assert.match(el('#caption').textContent,/Chrome 120/);
  assert.equal(w.RegisterStudy.choose('subgrid'),false);
});

test('rate-center: trial weights leave the actual numerator and denominator untouched',()=>{
  const {window:w,el}=mount('rate-center');
  w.WinterScene.go(2);assert.match(el('#explain').textContent,/42 ÷ 50 = 84.00%/);
  for(const [weight,value] of [[0,'60.00'],[0.5,'75.00'],[1,'90.00']]){
    assert.equal(w.CenterStudy.setWeight(weight),true);assert.equal(el('#value').textContent,value);
  }
  el('#restore').click();assert.equal(w.CenterStudy.state().manualWeightA,null);
  assert.equal(el('#value').textContent,'9.00');
  assert.match(el('#explain').textContent,/42 ÷ 50 = 84.00%/);
});

test('interval-arcs: probe checks every reported second against raw half-open intervals',()=>{
  const {el,window:w}=mount('interval-arcs'),{rows}=fixture('interval-arcs');
  w.WinterScene.go(1);assert.equal(el('#clock').textContent,'09:06:30 — 09:13:00');
  for(let sec=0;sec<=1830;sec++){
    el('#probe-time').oninput({target:{value:sec}});
    const active=rows.filter(({start,end})=>sec>=start&&sec<end).map(r=>r.id);
    assert.equal(el('#num').textContent,active.length,'at '+sec);
    assert.ok(el('#explain').textContent.endsWith((active.join('、')||'无')+'。'));
  }
  w.WinterScene.go(2);assert.equal(el('#headline').textContent,'最后只剩「确认交稿」');
  assert.equal(el('#explain').textContent,'其余 6 道工序都已结束。');
  assert.equal(String(el('#num').textContent)+el('#measure').textContent,'2分30秒');
});

test('interval-arcs: reject missing, null and implicitly coerced IDs',()=>{
  for(const id of [undefined,null,['A01']]){
    const data=fixture('interval-arcs'); data.rows[0].id=id;
    assert.throws(()=>measureIntervals(data),/唯一编号/);
  }
});

test('rate-center: precision guard refuses 0 ÷ 0 and never shows 4 ÷ 5 = 84%',()=>{
  const d=fixture('rate-center');
  d.factor=0.001;
  assert.throws(()=>measureParts(d),/显示精度/);
  d.decimals=3;
  assert.equal(measureParts(d).rate,.84);
  d.factor=.1;d.decimals=0;
  const {window:w,el}=mount('rate-center','iframe',true,d);
  w.WinterScene.go(2);
  assert.match(el('#explain').textContent,/按未取整的原数计算为 84\.00%/);
  assert.doesNotMatch(el('#explain').textContent,/÷/);
  d.factor=1e13;d.checkPart=0;d.checkTotal=0;
  for(const group of d.groups){group.part*=1e-13;group.total*=1e-13;}
  assert.throws(()=>measureParts(d),/校验总量/);
});
