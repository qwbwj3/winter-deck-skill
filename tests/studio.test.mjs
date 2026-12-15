import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,cpSync,mkdirSync,existsSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {validateDeck} from '../skills/winter-deck/scripts/validate.mjs';
import {readEmbeddedJson} from '../skills/winter-deck/scripts/extract.mjs';
const repo=fileURLToPath(new URL('..',import.meta.url)),skill=path.join(repo,'skills/winter-deck');
const examples=path.join(skill,'examples');
const read=f=>JSON.parse(readFileSync(f,'utf8'));
const dir=['object-theatre','field-notes','signal-room'];
const reg=read(path.join(examples,'studio-register.json')), hand=read(path.join(examples,'studio-handoff.json'));
const bad=d=>validateDeck(d).filter(f=>f.severity==='失败');
const minimal=(scene)=>({direction:'field-notes',title:'审阅',scenes:[scene]});
test('Studio distinct data: empty/zero, nonfinite, item cap, identity, asset boundary',()=>{
  assert.equal(bad(hand).length,0);
  for(const value of [-1,NaN,Infinity,'1'])assert.ok(bad(minimal({kind:'comparison',title:'数量',items:[{label:'甲',value},{label:'乙',value:0}]})).length);
  assert.ok(bad({...hand,preset:'keynote-dark'}).length);
  assert.ok(bad({...hand,direction:'blue'}).length);
  assert.ok(bad(minimal({kind:'journey',title:'流程',items:[]})).length);
  assert.ok(bad(minimal({kind:'layers',title:'分层',items:Array(7).fill({label:'件'})})).length);
  for(const image of ['https://example.com/a.png','../private.png'])assert.ok(bad(minimal({kind:'evidence',title:'原图',image,items:[{label:'区域',focus:[0,0,1,1]}]})).length);
});
test('fresh installation: build, override, exact extract, protect human changes', t=>{
  const temp=mkdtempSync(path.join(os.tmpdir(),'winter-studio-'));t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const work=path.join(temp,'全新工作区');cpSync(examples,work,{recursive:true});
  const cmd=(script,args,cwd=work)=>spawnSync(process.execPath,[script,...args],{cwd,encoding:'utf8',timeout:90000});
  const ok=r=>assert.equal(r.status,0,(r.error?.message||'')+r.stdout+r.stderr);
  ok(cmd(path.join(repo,'install.mjs'),['--dir',path.join(temp,'installed')]));
  const scripts=path.join(temp,'installed','winter-deck','scripts');
  const run=(s,args,cwd)=>cmd(path.join(scripts,s+'.mjs'),args,cwd);
  for(const id of dir){
    ok(run('build',['studio-register.json','--direction',id]));
    const f=path.join(work,'out','studio-register__'+id+'.html');
    const html=readFileSync(f,'utf8'), data=readEmbeddedJson(html,'slide-data');
    assert.deepEqual(data,{...reg,direction:id});assert.ok(readEmbeddedJson(html,'deck-assets')[reg.scenes[3].image]);
    assert.doesNotMatch(html,/<script\b[^>]+\bsrc\s*=|<link\b[^>]+\brel=["']stylesheet["']/i);
    const recovery=path.join(temp,id);mkdirSync(recovery);
    ok(run('extract',[f,'--out','restored.json'],recovery));
    assert.deepEqual(read(path.join(recovery,'restored.json')),data);
    assert.deepEqual(readFileSync(path.join(recovery,reg.scenes[3].image)),readFileSync(path.join(work,reg.scenes[3].image)));
    const amended={...data,title:'放映现场编辑过'};
    const changed=html.replace(/(<script\b[^>]*\bid=["']slide-data["'][^>]*>)[\s\S]*?(<\/script>)/i,(_,a,b)=>a+JSON.stringify(amended)+b);
    writeFileSync(f,changed);assert.notEqual(run('build',['studio-register.json','--direction',id]).status,0);
    assert.equal(readFileSync(f,'utf8'),changed);
  }
  const badRef=structuredClone(reg);badRef.scenes[3].items[0].focus=[.98,.1,.2,.3];
  writeFileSync(path.join(work,'bad.json'),JSON.stringify(badRef));
  assert.notEqual(run('build',['bad.json']).status,0);assert.equal(existsSync(path.join(work,'out/bad.html')),false);
  ok(run('build',['studio-handoff.json']));
  assert.notEqual(run('build',['studio-handoff.json','--preset','keynote-dark']).status,0);
  assert.notEqual(run('build',['paper-sample.json','--direction','field-notes']).status,0);
});

// Test a new subject using the actual five original source documents, not a title guess.
function formatAudit() {
  const inputs = ['studio-register', 'studio-handoff', 'studio-classic-comparison', 'red-fold-11/brief', 'red-fold-11/holdout'];
  const labels = ['套印工作台', '夜班交接', '套印对照', '活动物料', '巡检交接'];
  const bins = ['Studio', 'Classic', '红折尺'];
  const items = inputs.map((name, i) => {
    const source = read(path.join(examples, name + '.json'));
    const bin = source.scenes ? 0 : source.pages ? 1 : source.lead && source.tail ? 2 : -1;
    return { label: labels[i], bin, detail: source.title + '｜' + ['有 scenes 与 direction。', '有 pages 与 preset。', '有 lead 与 tail。'][bin] };
  });
  const continuity = { id: 'redfold-total', anchor: 'measure', label: '红折尺简报' };
  return { title: '五份原稿，三种放映格式', direction: 'field-notes', scenes: [
    { kind: 'dispatch', title: '按数据结构分，不按文件名分', continuity, bins, items },
    { kind: 'comparison', title: '五份文件，只有两份是 Studio', unit: '份', continuity,
      items: [2, 0, 1].map((bin) => ({ label: bins[bin], value: items.filter((v) => v.bin === bin).length })) },
  ] };
}

test('分拣真换题：五份文件不显示第六份，主票与解释一致，回退后旧票仍有身份', async () => {
  const vm = await import('node:vm');
  const find = (n, cls) => [n, ...n.children.flatMap((child) => find(child, cls))].filter((child) => child.className === cls);
  const node = (tag) => ({
    tag, children: [], dataset: {}, attrs: {}, style: { setProperty(name, value) { this[name] = value; } },
    append(...items) { this.children.push(...items); }, replaceChildren(...items) { this.children = items; },
    setAttribute(name, value) { this.attrs[name] = value; }, querySelector(cls) { return find(this, cls.slice(1))[0]; },
  });
  const world = { window: {}, document: { createElement: node } };
  for (const script of ['dispatch', 'count-bridge']) {
    vm.runInNewContext(readFileSync(path.join(skill, 'runtime/studio', script + '.js'), 'utf8'), world);
  }
  const deck = formatAudit(), [scene, compare] = deck.scenes;
  assert.deepEqual(bad(deck), []);
  assert.deepEqual(scene.items.map((r) => r.bin), [0, 0, 1, 2, 2]);
  assert.deepEqual(compare.items.map((i) => i.value), [2, 2, 1]);
  const { WinterDispatch: sorter, WinterCountBridge: bridge } = world.window;
  const { buildStudio } = await import('../skills/winter-deck/scripts/studio-build.mjs');
  for (const direction of dir) {
    const variant = { ...deck, direction };
    const { html } = buildStudio(variant, examples);
    assert.deepEqual(readEmbeddedJson(html, 'slide-data'), variant);
    assert.doesNotMatch(html, /id="style-presets"|<kbd>[PT]<\/kbd>/);
    const host = node('main');
    for (const [step, progress, counts] of [
      [0, '01 / 05', ['1', '0', '0']], [1, '02 / 05', ['2', '0', '0']],
      [4, '05 / 05', ['2', '1', '2']], [2, '03 / 05', ['2', '1', '0']], [0, '01 / 05', ['1', '0', '0']],
    ]) {
      const render = host.children.length ? sorter.update : sorter.mount;
      render(host, scene, { direction, step, reduced: true });
      assert.equal(find(host, 'wd-sort-meta')[0].textContent, '记录 ' + progress);
      assert.equal(find(host, 'wd-sort-stamp')[0].textContent, progress);
      assert.deepEqual(find(host, 'wd-sort-bin-count').map((n) => n.textContent), counts);
      const previous = find(host, 'wd-sort-parked');
      assert.equal(previous.length, step);
      for (const sheet of previous) {
        const original = scene.items[Number(sheet.dataset.itemIndex)];
        assert.equal(find(sheet, 'wd-sort-archive-label')[0].textContent, original.label);
      }
    }
    for (const count of [1, 6]) {
      const items = Array.from({ length: count }, (_, i) => ({ label: '票' + i, bin: 0 }));
      sorter.mount(host, { ...scene, items }, { direction, step: count - 1, reduced: true });
      assert.equal(find(host, 'wd-sort-meta')[0].textContent, count === 1 ? '记录 01 / 01' : '记录 06 / 06');
    }
  }
  const from = { kind: 'dispatch', name: '红折尺', sheets: scene.items.filter((r) => r.bin === 2) };
  const to = { kind: 'comparison', name: compare.items[0].label, value: compare.items[0].value };
  assert.ok(bridge.matches(from, to) && bridge.matches(to, from));
  assert.equal(bridge.matches(from, { ...to, name: 'Studio' }), false, '数量相同，类别不同，不能接力');
  assert.equal(bridge.matches(from, { ...to, value: 3 }), false);
});

test('套印同题：两份稿都框住原样张的十字和右侧双色外轮廓，不在密集内部找外缘', () => {
  const controls = read(path.join(examples, 'studio-classic-comparison.json')).pages.filter((p) => p.mode === 'evidence');
  const proof = reg.scenes.find((s) => s.kind === 'evidence');
  const bytes = readFileSync(path.join(examples, proof.image)), w = bytes.readUInt32BE(16), h = bytes.readUInt32BE(20);
  assert.deepEqual([w, h], [1420, 920]);
  const fits = ([x, y, width, height], a, b) => a >= x * w && a <= (x + width) * w && b >= y * h && b <= (y + height) * h;
  for (let i = 0; i < 2; i++) {
    assert.equal(controls[i].image, proof.image);
    const f = controls[i].focus;
    assert.deepEqual([f.x, f.y, f.w, f.h], proof.items[i].focus);
  }
  const [cross, edge] = proof.items.map((v) => v.focus);
  for (const [x, y] of [[172, 375], [182, 371]]) assert.ok(fits(cross, x, y));
  for (const [x, y] of [[1084, 501], [1098, 501], [1078, 545], [1088, 545]]) assert.ok(fits(edge, x, y));
  assert.equal(fits(edge, 755, 460), false);
  assert.equal(fits(edge, 1240, 658), false);
});

test('Studio 实装键盘入口未绑定 T/P，正向翻页仍运行', async () => {
  const vm = await import('node:vm');
  const runtime = readFileSync(path.join(skill, 'runtime/studio/player.js'), 'utf8');
  const begin = runtime.indexOf("window.addEventListener('keydown'"), end = runtime.indexOf("window.addEventListener('beforeunload'", begin);
  assert.ok(begin > 0 && end > begin);
  let listener, cancelled = 0;
  const moves = [];
  vm.runInNewContext(runtime.slice(begin, end), {
    window: { addEventListener(k, fn) { assert.equal(k, 'keydown'); listener = fn; } },
    editor: { open: false }, note: { open: false }, at: 0, go: (n) => moves.push(n),
  });
  const fire = (key) => listener({ key, target: {}, preventDefault() { cancelled++; } });
  for (const k of ['t', 'T', 'p', 'P']) fire(k);
  assert.deepEqual(moves, []); assert.equal(cancelled, 0);
  fire('ArrowRight'); assert.deepEqual(moves, [1]); assert.equal(cancelled, 1);
});

test('分拣单位与数量的语义：同数值的金额、百分比和时长都不能冒充记录张数', async () => {
  const vm = await import('node:vm'), context = {window:{}};
  vm.runInNewContext(readFileSync(path.join(skill, 'runtime/studio/count-bridge.js'), 'utf8'),context);
  const {matches} = context.window.WinterCountBridge;
  const receipt = {kind:'dispatch',name:'换模',sheets:[{},{}]};
  const compare = unit=>({kind:'comparison',name:'换模',unit,value:2});
  for(const unit of ['小时','分钟','万元','%','千克'])assert.equal(matches(receipt,compare(unit)),false,unit);
  for(const unit of ['次','张','份','件',undefined])assert.equal(matches(compare(unit),receipt),true,String(unit));
});

test('生产例会抽查只按所列记录合计，图像选框、跨场接力和分拣依据都留在底稿', () => {
  const book=read(path.join(examples,'studio-press.json'));
  assert.deepEqual(validateDeck(book,{root:examples}).filter(x=>x.severity==='失败'),[]);
  const [,layers,journey,proof,dispatch,comparison]=book.scenes;
  assert.equal(layers.items.at(-1).stamp,journey.items[0].stamp);
  assert.equal(proof.continuity.id,dispatch.continuity.id);
  assert.deepEqual(dispatch.continuity.exit,comparison.continuity);
  const counts = new Map(dispatch.bins.map((name,i)=>[name,dispatch.items.filter(r=>r.bin===i).length]));
  for (const item of comparison.items)assert.equal(item.value,counts.get(item.label));
  assert.deepEqual(dispatch.items.map((it,i)=>it.bin===0?i+1:null).filter(Boolean),[1,2,4,6]);
});
