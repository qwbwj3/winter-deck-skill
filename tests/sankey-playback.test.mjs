// Execute the shipped inline script in Node with WebGL deliberately unavailable.
// This checks the controller and ledger, not browser pixels or 3D rasterization.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { renderOffline } from '../skills/winter-deck/scripts/sankey.mjs';

const base=new URL('../skills/winter-deck/',import.meta.url);
const example=letter=>new URL('examples/sankey-'+letter+'.json',base);
const read=letter=>JSON.parse(readFileSync(example(letter),'utf8'));

class Tag {
  constructor(tag) {
    this.tagName=tag.toUpperCase(); this.children=[];this.dataset={};this.attributes={};
    this.textContent=''; this.clientWidth=354;this.hidden=false;
  }
  append(...children){this.children.push(...children);}
  appendChild(element){this.append(element);}
  replaceChildren(...children){this.children=children;}
  setAttribute(k,v){this.attributes[k]=v;}
  removeAttribute(k){delete this.attributes[k];}
  get options(){return this.children;}
  getContext(kind){assert.equal(kind,'webgl2');return null;}
  addEventListener(){}
  showModal(){this.open=true;}
  close(){this.open=false;}
}

function playback(brief) {
  const {html}=renderOffline(brief);
  const dom={};
  for(const [,name,id,tail] of html.matchAll(/<(\w+)[^<>]*?\bid="([^"]+)"([^<>]*)>/g)){
    const elem=new Tag(name);
    elem.hidden=/\bhidden\b/.test(tail);if(elem.hidden)elem.setAttribute('hidden','');dom[id]=elem;
  }
  const head=new Tag('thead'),body=new Tag('tbody'),rail=new Tag('aside');
  dom.ledger.querySelector=tag=>tag==='thead'?head:body;
  dom.brief.textContent=html.match(/<script type="application\/json" id="brief">([^<]*)<\/script>/)[1];
  const root=new Tag('html'),listeners={},warnings=[];
  const context={
    document:{
      documentElement:root,referrer:'index.html',getElementById:id=>dom[id],
      createElement:name=>new Tag(name),createElementNS:(_,name)=>new Tag(name),
      querySelector:name=>{assert.equal(name,'aside');return rail;}
    },
    console:{warn:(...args)=>warnings.push(args.join(' '))},
    location:{search:'?embed=1&from=gallery'},URLSearchParams,
    matchMedia:()=>({matches:true}),
    addEventListener:(key,f)=>{listeners[key]=f;}
  };
  context.window=context;
  const src=html.match(/<script>([\s\S]*)<\/script>/)[1];
  runInNewContext(src,context,{timeout:1000});
  assert.equal(warnings.length,1);
  assert.match(warnings[0],/WebGL 2/);
  assert.equal(root.dataset.renderer,'svg');
  assert.equal(dom.back.hidden,true);
  assert.equal(dom.gl.hidden,true);
  assert.equal(Object.hasOwn(dom.fallback.attributes,'hidden'),false,'必须实际移除 SVG 的隐藏属性');
  assert.equal(dom.fallback.children.filter(el=>el.tagName==='PATH').length,brief.links.length);
  const api=context.WinterScene;
  assert.equal(api,context.WinterSankeyDeck);
  assert.equal(api.count,3); assert.equal(api.reduced,true);
  const key=(key,tagName='BODY')=>listeners.keydown({key,target:{tagName},preventDefault(){}});
  return { dom,root,api,key,rows:()=>body.children.map(tr=>tr.children.map(td=>td.textContent)) };
}

test('离线脚本：无 WebGL 时表、图、镜头、键盘仍可操作；无现场换肤，嵌入不显示图录',()=>{
  const b=read('b');b.material='obsidian';
  const {dom,root,api,key,rows}=playback(b);
  assert.equal(api.index,0); assert.equal(dom.val.textContent,'60件');
  assert.equal(root.dataset.theme,'obsidian');
  key('t');key('1');key('2');key('3');
  assert.equal(root.dataset.theme,'obsidian');assert.equal(api.index,0);
  key('ArrowRight'); assert.equal(api.index,1);assert.equal(api.focus,'m_f');
  assert.equal(dom.val.textContent,'30件');
  assert.match(dom.copy.textContent,/周六归档共 60件，其中 30件 来自周一登记。另有 30件 来自周三登记/);
  dom.data.onclick();
  assert.equal(rows().length,b.links.length);
  assert.deepEqual(rows().find(r=>r[1]==='周五首响 → 周六归档').slice(2,5),['60件','25%','30件']);
  assert.doesNotMatch(JSON.stringify(rows()), /订阅|税前|净利|¥/);
  key('End');assert.equal(api.index,1,'弹窗打开期间不翻镜');
  dom.ledger.close();key('End');
  assert.equal(api.index,2);
  key('ArrowLeft','INPUT');assert.equal(api.index,2);
  dom.presetRow.children.find(x=>x.dataset.preset==='earlier').onclick();
  assert.equal(dom.val.textContent,'40件');assert.equal(dom.metricDelta.textContent,'减少 20件');
  api.go(1);assert.equal(dom.val.textContent,'10件');
  assert.match(dom.copy.textContent,/周六归档共 40件，其中 10件 来自周一登记。另有 30件 来自周三登记/);
  key('Home');assert.equal(dom.val.textContent,'40件','换视点不改数据');
});

test('离线脚本：200 元账单初值、比例滑块与拒绝缺口后的整表回退',()=>{
  const a=read('a');a.totalFlow*=2;
  a.controls.find(c=>c.id==='aiCost').max=60;
  for(const l of a.links)l.value*=2;
  const {dom,api,rows}=playback(a);
  assert.equal(dom.val.textContent,'¥10');
  api.go(1); assert.equal(dom.val.textContent,'¥52');
  assert.match(dom.copy.textContent,/渠道与算力共 ¥112，其中 ¥52 来自推理算力。另有 ¥60 来自商店抽成/);
  api.go(2);
  const input=dom.slidersWrap.children.map(a=>a.children[1]).find(i=>i.dataset.control==='aiCost');
  input.value='45';input.oninput();
  assert.match(dom.problem.textContent,/缺口 ¥28/);assert.equal(input.value,'26');
  assert.equal(dom.val.textContent,'¥10');
  input.value='8';input.oninput();
  assert.equal(dom.val.textContent,'¥46');assert.equal(dom.problem.hidden,true);
  dom.data.onclick();
  const amounts=rows().map(r=>r[2]);
  assert.ok(amounts.includes('¥16'));assert.ok(amounts.includes('¥60'));
  assert.ok(rows().some(r=>r.at(-1).includes('按总量 8%')));
});

test('换一份只有整数流量的简报：没有 profit、焦点、控件和预设也能完整播放',()=>{
  const b=read('b');delete b.outcomeId;delete b.defaultFocus;delete b.traceOptions;
  delete b.controls;delete b.presets;
  for(const link of b.links){link.rule='fixed';delete link.controlId;}
  const {dom,api}=playback(b);
  assert.equal(dom.val.textContent,'180件');
  api.go(1);assert.equal(api.focus,'fri_archive');
  api.go(2);assert.equal(dom.sandboxBox.hidden,true);
  assert.equal(dom.point.textContent,'逐列核账');
  assert.match(dom.measure.textContent,/归档日 240件/);
});

test('只检查的 CLI 不要求输出路径，不对工单报告利润',()=>{
  const cmd=fileURLToPath(new URL('scripts/sankey.mjs',base));
  const proc=spawnSync(process.execPath,[cmd,fileURLToPath(example('b')),'--check'],{encoding:'utf8'});
  assert.equal(proc.status,0,proc.stderr);
  const audit=JSON.parse(proc.stdout);
  assert.equal(audit.outcome.value,60);assert.equal(audit.unit,'件');
  assert.ok(!('netProfit' in audit));assert.ok(!('path' in audit));
});
