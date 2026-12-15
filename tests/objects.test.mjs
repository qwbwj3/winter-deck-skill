import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {fileURLToPath}from'node:url';
import vm from 'node:vm';
import {buildObjects,validateObjects,renderObjectInset}from'../skills/winter-deck/scripts/objects.mjs';import {buildObjectPair}from'../skills/winter-deck/scripts/objects-pair.mjs';
const examples=fileURLToPath(new URL('../skills/winter-deck/examples/',import.meta.url)),name=path.join(examples,'objects-check.json'),fresh=()=>JSON.parse(fs.readFileSync(name,'utf8'));
test('combined binds original pixel dimensions and only accepts normalized source coordinates, stable IDs and local raster references',()=>{
 const d=validateObjects(fresh(),examples);assert.equal(d.cards[0].image.width,1420);assert.equal(d.cards[0].image.height,920);
 for(const change of [d=>d.cards[1].id=d.cards[0].id,d=>d.cards[0].focus.rect=[.93,.4,.11,.2],d=>d.cards[0].focus.rect=[0,0,0,.1],d=>d.cards[0].image.file='../package.json',d=>d.defaultCard='missing',d=>{delete d.cards[0].focus},d=>d.cards[0].customScript='unsupported']){const c=fresh();change(c);assert.throws(()=>validateObjects(c,examples));}
});
test('a text-only card set and a single registered original do not require each other',()=>{
 const c=fresh();c.mode='cardset';c.cards.forEach(k=>{delete k.image;delete k.source;delete k.focus});assert.equal(validateObjects(c,examples).cards.length,3);
 const a=fresh();a.mode='document';a.cards=[a.cards[0]];a.defaultCard=a.cards[0].id;assert.equal(validateObjects(a,examples).cards.length,1);
});
test('both kinds of offline output protect existing user edits',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'winter-obj-'));t.after(()=>fs.rmSync(tmp,{force:true,recursive:true}));for(const f of [false,true]){
  const dest=path.join(tmp,f?'pair.html':'one.html'),run=()=>f?buildObjectPair(name,name,dest):buildObjects(name,dest);
  run();const original=fs.readFileSync(dest,'utf8');assert(!/<script\b[^>]*\bsrc\s*=/i.test(original));assert(original.includes('data:image/png;base64,'));
  fs.appendFileSync(dest,'<!-- operator edit -->');assert.throws(run);assert(fs.readFileSync(dest,'utf8').endsWith('<!-- operator edit -->'));}
});

function portable(brief=fresh()){
  for(const c of brief.cards)if(c.image){
    const img=c.image;
    img.base64=fs.readFileSync(path.join(examples,img.file)).toString('base64');
    img.file=path.basename(img.file);
  }
  return brief;
}
const readData=html=>JSON.parse(html.match(/<script id="objects-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const getMode=mode=>{
  const data=portable();data.mode=mode;
  if(mode==='document')data.cards=[data.cards[1]];
  if(mode==='cardset')for(const c of data.cards){delete c.image;delete c.focus;delete c.source;}
  return data;
};

test('便携稿不依赖路径：同一原图、同一像素、同一离线播放器；原本地入口仍只认文件',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'winter-obj-portable-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const raw=portable(),before=JSON.stringify(raw),{html,count}=renderObjectInset(raw);
  const result=buildObjects(name,path.join(dir,'local.html'));
  assert.equal(count,6);assert.equal(html,fs.readFileSync(result.path,'utf8'));
  assert.equal(JSON.stringify(raw),before);assert.throws(()=>validateObjects(raw,examples));
  const output=readData(html);
  assert.deepEqual(output.cards.map(c=>c.id),['corners','lines','swatches']);
  for(const c of output.cards){
    assert.deepEqual([c.image.width,c.image.height],[1420,920]);
    assert.deepEqual(Buffer.from(c.image.src.split(',')[1],'base64'),fs.readFileSync(path.join(examples,'assets/img/studio-register-proof.png')));
  }
  const other=structuredClone(raw);
  other.cards.forEach((c)=>{c.image.file='虚拟原件 01.png';});
  assert.equal(renderObjectInset(other).html,html,'名字不同不应触发本地文件查找');
  other.cards[0].title='标题 </script><script>bad()</script>';
  const escaped=renderObjectInset(other).html;
  assert.ok(!escaped.includes('<script>bad()'));assert.equal(readData(escaped).cards[0].title,other.cards[0].title);
  assert.doesNotMatch(escaped,/<script\b[^>]+\bsrc\s*=|<link\b[^>]+\brel=["']stylesheet["']/i);
  assert.match(escaped,/connect-src 'none'/);
});

test('便携拒绝目录、网络、非规范 Base64、同名异图、假图、损坏数据和越界框',()=>{
  const good=getMode('document'),im=good.cards[0].image;
  for(const file of ['../proof.png','abc/test.png','file:///etc/proof.png','https://x/1.png','C:\\private.png','%2fproof.png','a.png?file','x.svg','x.webp']){
    const d=structuredClone(good);d.cards[0].image.file=file;assert.throws(()=>renderObjectInset(d),/file|格式/);
  }
  const corrupt=Buffer.from(im.base64,'base64');corrupt.writeUInt32BE(150001,16);
  for(const base64 of [undefined,null,'','1234!',im.base64+'\n','data:image/png;base64,'+im.base64,
    Buffer.from('<script>alert(1)</script>').toString('base64'),corrupt.toString('base64'),
    Buffer.from(im.base64,'base64').subarray(0,60).toString('base64'),'A'.repeat(16*1024*1024+4)]){
    const d=structuredClone(good);d.cards[0].image.base64=base64;assert.throws(()=>renderObjectInset(d),/base64|格式/);
  }
  const repeated=portable();
  repeated.cards[1].image.base64=fs.readFileSync(path.join(examples,'assets/img/mes-downtime.png')).toString('base64');
  assert.throws(()=>renderObjectInset(repeated),/不同原件/);
  for(const change of [
    c=>c.image.src='https://example.com/image.png',c=>c.image.width=3,c=>c.focus.rect=[.99,.3,.2,.2],
    c=>c.focus.rect=[NaN,.3,.2,.2],c=>c.source.url='javascript:void(0)',c=>c.source.url='https://user:pass@example.com/',
  ]){
    const d=structuredClone(good);change(d.cards[0]);assert.throws(()=>renderObjectInset(d));
  }
  const jpg=structuredClone(good);jpg.cards[0].image={file:'photo.jpg',alt:'本地稿图片',base64:fs.readFileSync(path.join(examples,'assets/img/coffee-dark.jpg')).toString('base64')};
  assert.equal(readData(renderObjectInset(jpg).html).cards[0].image.width,1920);
  const webp=structuredClone(good);
  webp.cards[0].image={file:'pixel.webp',alt:'单像素格式校验',base64:'UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'};
  webp.cards[0].focus.rect=[0,0,1,1];
  assert.equal(readData(renderObjectInset(webp).html).cards[0].image.width,1);
  const metadata=Buffer.alloc(30);metadata.write('RIFF');metadata.writeUInt32LE(22,4);
  metadata.write('WEBPVP8X',8);metadata.writeUInt32LE(10,16);
  webp.cards[0].image.base64=metadata.toString('base64');
  assert.throws(()=>renderObjectInset(webp),/格式/,'only dimensions, no WebP image payload');
});

// Run the shipped player AND its SVG renderer. Only replace DOM primitives,
// font measurement and the frame clock. This does not certify screen typography.
function mount(data,kind='iframe',reduced=true){
  const {html,count}=renderObjectInset(data);
  class Node {
    children=[];dataset={};attrs={};style={};events={};hidden=false;disabled=false;open=false;
    classList={toggle(){}};
    constructor(tag){this.tag=tag;}
    setAttribute(k,v){this.attrs[k]=String(v);if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,a)=>a.toUpperCase())]=String(v);}
    getAttribute(k){return this.attrs[k]??null;}
    removeAttribute(k){delete this.attrs[k];}
    replaceChildren(...a){this.children=a;}
    append(n){this.children.push(n);}
    appendChild(n){this.children=this.children.filter(c=>c!==n);this.append(n);}
    add(n){this.append(n);}
    addEventListener(k,f){this.events[k]=f;}
    getContext(){return {measureText:s=>({width:[...s].length*20})};}
    showModal(){this.open=true;}
    close(){this.open=false;}
    blur(){}
  }
  const elements=new Map(),events={},frames=new Map(),history=[];
  const by=n=>{if(!elements.has(n))elements.set(n,new Node(n));return elements.get(n);};
  by('objects-data').textContent=JSON.stringify(readData(html));
  const find=(name,id)=>{
    const visit=el=>el.dataset[name]===id?el:el.children.map(visit).find(Boolean);
    return visit(by('object-art'));
  };
  let now=0,id=0,full=0;
  const doc={getElementById:by,createElement:n=>new Node(n),createElementNS:(ns,n)=>new Node(n),
    addEventListener:(name,f)=>events[name]=f,documentElement:by('html'),body:by('body')};
  doc.documentElement.requestFullscreen=()=>full++;
  const win={top:{}};win.self=kind==='iframe'?{}:win.top;
  const location={search:kind==='flag'?'?qa=1&embed=1':'',hash:'#1.4'};
  const clock={now:()=>now};
  const api={document:doc,window:win,performance:clock,Option:Node,location,history:{replaceState(a,b,h){history.push(h);location.hash=h;}},
    addEventListener:(k,f)=>events[k]=f,matchMedia:q=>({matches:reduced&&q.includes('reduced-motion'),addEventListener(){}}),
    requestAnimationFrame:f=>{frames.set(++id,f);return id;},cancelAnimationFrame:k=>frames.delete(k)};
  vm.runInNewContext(html.match(/<script id="objects-code">([\s\S]*?)<\/script>/)[1],api,{timeout:5000});
  return {by,find,events,history,win,count,full:()=>full,
    key:(key,inField=false)=>events.keydown({key,preventDefault(){},target:{closest:()=>inField}}),
    tick:ms=>{now+=ms;const work=[...frames.values()];frames.clear();work.forEach(f=>f(now));}};
}

test('三个模式按真实步数映射，嵌入隔离 hash 和重复控件；单独打开保留深链、原生 API 与全屏',()=>{
  for(const [mode,poses] of [['combined',[0,1,2,3,4,5]],['cardset',[0,1,5]],['document',[2,3,4]]]){
    for(const kind of ['iframe','flag','solo']){
      const m=mount(getMode(mode),kind),{win:w,by}=m,scene=w.WinterScene,solo=kind==='solo';
      assert.equal(m.count,poses.length);assert.equal(scene.count,poses.length);assert.equal(w.__deck.stepCount,poses.length);
      assert.equal(scene.index,solo&&mode!=='cardset'?poses.indexOf(3):0);
      assert.equal(!!m.events.hashchange,solo);
      for(const id of ['prev','next','full','cursor'])assert.equal(by(id).hidden,!solo);
      m.key('f');assert.equal(m.full(),solo?1:0);
      assert.equal(by('pick-label').hidden,mode==='document');
      for(const i of [...poses.keys()].reverse()){
        assert.equal(scene.go(i),true);assert.equal(scene.index,i);assert.equal(w.WinterObjects.state().stage,poses[i]);
        assert.equal(w.__deck.state().position,poses[i]);assert.equal(by('frame').dataset.stop,String(i));
      }
      for(const invalid of [-1,'1',.1,NaN,Infinity,poses.length])assert.equal(scene.go(invalid),false);
      m.key('ArrowRight',true);assert.equal(scene.index,0);
      m.key('ArrowRight');assert.equal(scene.index,1);m.key('ArrowLeft');assert.equal(scene.index,0);
      m.key('End');assert.equal(scene.index,poses.length-1);m.key('Home');assert.equal(scene.index,0);
      if(!solo){assert.deepEqual(m.history,[]);assert.equal(by('next').disabled,true);assert.equal(by('prev').disabled,true);}
      else {assert.ok(m.history.length>0);assert.equal(by('next').disabled,false);}
    }
  }
});

test('换卡、查看出处和归位：默认非首卡，保留同一张卡和图片节点；局部框覆盖实际双色外沿',()=>{
  const d=portable(),m=mount(d),{win:w,by,find}=m,scene=w.WinterScene;
  const register=JSON.parse(fs.readFileSync(path.join(examples,'studio-register.json'),'utf8'));
  assert.deepEqual(d.cards.slice(0,2).map(c=>c.focus.rect),register.scenes[3].items.map(item=>item.focus));
  assert.equal(w.WinterObjects.state().cardId,'lines');
  const card=find('cardId','lines'),image=find('imageId','lines'),home=card.getAttribute('transform');
  assert.equal(new Set(d.cards.map(c=>find('imageId',c.id).getAttribute('transform'))).size,3,'同图三处预览不能是三份同样的缩略图');
  by('credit-open').onclick();assert.ok(by('credit').open);assert.equal(by('credit-url').textContent,d.cards[1].source.url);
  m.key('ArrowRight');assert.equal(scene.index,0);by('credit-close').onclick();
  scene.go(1);assert.notEqual(card.getAttribute('transform'),home);assert.ok(by('pick').disabled);
  scene.go(2);const whole=image.getAttribute('transform');assert.equal(find('focusId','lines').getAttribute('opacity'),'0');
  scene.go(3);assert.equal(find('imageId','lines'),image);assert.notEqual(image.getAttribute('transform'),whole);
  const [,tx,ty,k]=image.getAttribute('transform').match(/translate\(([-.\d]+) ([-.\d]+)\) scale\(([-.\d]+)\)/).map(Number);
  const mark=find('focusId','lines'),[x,y,width,height]=['x','y','width','height'].map(a=>+mark.getAttribute(a));
  assert.ok(x>=26&&y>=28&&x+width<=1007.01&&y+height<=568.01);
  for(const [px,py] of [[1084,501],[1098,501],[1078,545],[1088,545]]){
    assert.ok(tx+px*k>x&&tx+px*k<x+width&&ty+py*k>y&&ty+py*k<y+height);
  }
  scene.go(4);assert.equal(image.getAttribute('transform'),whole);assert.equal(mark.getAttribute('opacity'),'0');
  scene.go(5);assert.equal(find('cardId','lines'),card);assert.equal(card.getAttribute('transform'),home);
  by('pick').value='2';by('pick').onchange({target:by('pick')});assert.equal(scene.index,0);assert.equal(w.WinterObjects.state().cardId,'swatches');
  by('object-art').events.click({target:{closest:()=>find('cardId','corners')}});
  assert.equal(scene.index,1);assert.equal(w.WinterObjects.state().cardId,'corners');
  assert.deepEqual(m.history,[]);
});

test('定位先显框再推近；中途退回从当前姿态接续，跳停不强迫看完整段',async()=>{
  const {win:w,find,tick}=mount(portable(),'iframe',false),s=w.WinterScene;
  s.go(2);assert.equal(w.WinterObjects.state().position,2);
  const root=find('objectScene','');s.go(3);tick(220);
  assert.equal(s.index,3);assert.ok(+root.dataset.cueProgress>.1);assert.equal(+root.dataset.zoomProgress,0);
  tick(500);assert.ok(+root.dataset.zoomProgress>0&&+root.dataset.zoomProgress<1);
  const before=w.WinterObjects.state().position,rest=w.WinterObjects.settle();
  s.go(2);assert.equal(w.WinterObjects.state().position,before);tick(3000);
  const result=await rest;assert.equal(result.position,2);assert.equal(result.animating,false);
  s.go(5);assert.equal(s.index,5);assert.equal(w.WinterObjects.state().position,5);
});

test('独立换题：停机示意图的均值、单条和分页不可混读；同源三框按 2400×1230 重新投影',()=>{
  const file='assets/img/mes-downtime.png';
  const source={label:'Winter Deck · 停机记录教学示意图',url:fresh().cards[0].source.url.replace('studio-register-proof.png','mes-downtime.png')};
  const image={file,alt:'L4 冲压线的示意记录，上方为汇总，下方为逐条停机明细。'};
  const cases=[
    ['avg','平均一次','看汇总','先分清这项数字统计的范围。',[.784,.247,.10,.086],'平均单次换模','48 分钟是换模的单次平均时长。'],
    ['one','夜班这次','看明细','找到首行，再读它的时长。',[.834,.372,.061,.091],'首行停机时长','首行写的是 52 分钟，比页面给出的换模均值多 4 分钟。'],
    ['page','记录总数','看分页','只看这一屏，能不能复算整个季度？',[.14,.926,.104,.028],'当前页与总数','页面标明共 214 条、当前第 1 页。只看这十行，无法复算完整季度。'],
  ];
  const brief={version:1,title:'48 分钟是这一次，还是平均？',context:'停机记录 · 教学示意图',
    question:'先分清平均值和单次记录，再核对这份截图能证明什么。',defaultCard:'one',
    cards:cases.map(([id,title,kicker,summary,rect,label,note])=>({id,title,kicker,summary,image:{...image},focus:{rect,label,note},source}))};
  const local=validateObjects(brief,examples),raw=portable(structuredClone(brief));
  assert.deepEqual(readData(renderObjectInset(raw).html),local);
  assert.deepEqual([local.cards[1].image.width,local.cards[1].image.height],[2400,1230]);
  const m=mount(raw),w=m.win;
  const evidence=[
    ['avg',0,1910,374,/48 分钟/],
    ['one',1,2117,540,/52 分钟/],
    ['page',2,465,1157,/214 条/],
  ];
  for(const [id,i,px,py,note] of evidence){
    w.WinterObjects.select(i,{reset:true});
    w.WinterScene.go(3);assert.equal(w.WinterObjects.state().cardId,id);
    const img=m.find('imageId',id),area=m.find('focusId',id);
    const [,tx,ty,k]=img.getAttribute('transform').match(/translate\(([-.\d]+) ([-.\d]+)\) scale\(([-.\d]+)\)/).map(Number);
    const [x,y,width,height]=['x','y','width','height'].map(a=>+area.getAttribute(a));
    assert.ok(tx+k*px>x&&tx+k*px<x+width&&ty+k*py>y&&ty+k*py<y+height);
    assert.ok(x>=26&&y>=28&&x+width<=1007.01&&y+height<=568.01);
    assert.match(m.by('cap-text').textContent,note);
    w.WinterScene.go(5);assert.equal(m.find('imageId',id),img);
  }
});

test('an internal source is plain text, not an invented public link; it never grants file access',()=>{
  const d=getMode('document'),c=d.cards[0];
  c.source={label:'交付组演练',record:'北站门店回单 · 内部登记 BZ–0630–09'};
  const m=mount(d,'solo');m.by('credit-open').onclick();
  assert.equal(m.by('credit-url').textContent,c.source.record);
  assert.equal(m.by('source').hidden,true);assert.equal(m.by('source').getAttribute('href'),null);
  const bad=structuredClone(d);
  bad.cards[0].source.url='https://example.org';assert.throws(()=>renderObjectInset(bad),/二选一/);
  delete bad.cards[0].source.url;
  bad.cards[0].source.record=' ';assert.throws(()=>renderObjectInset(bad),/record/);
  const ext=getMode('document');ext.cards[0].source={label:'公开来源测试',url:'https://example.org'};
  const u=mount(ext,'solo'),b=mount(ext,'iframe');u.by('credit-open').onclick();b.by('credit-open').onclick();
  assert.equal(u.by('source').href,'https://example.org/');assert.equal(u.by('source').hidden,false);
  assert.equal(b.by('source').hidden,true);assert.equal(b.by('credit-url').textContent,'https://example.org/');
});
test('turning away while a source is still being found never flashes its conclusion',()=>{
  const d=getMode('document'),m=mount(d,'iframe',false),note=d.cards[0].focus.note;
  m.win.WinterScene.go(1);m.tick(900);
  assert.ok(m.win.WinterObjects.state().position>2.5&&m.win.WinterObjects.state().position<2.82);
  assert.notEqual(m.by('cap-text').textContent,note);
  m.win.WinterScene.go(0);m.tick(10);assert.notEqual(m.by('cap-text').textContent,note);
  m.tick(1700);m.win.WinterScene.go(1);m.tick(1700);
  assert.equal(m.by('cap-text').textContent,note);
});
