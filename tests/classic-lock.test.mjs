import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { readEmbeddedJson } from '../skills/winter-deck/scripts/extract.mjs';
import { validateDeck } from '../skills/winter-deck/scripts/validate.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
const skill = path.join(repo, 'skills/winter-deck');
const cover = { component: 'media', mode: 'cover', title: '本月哪一站最慢？', image: { slot: '车间全景' } };
const old = { title: '交班简报', preset: 'journal-light', presets: ['journal-light', 'journal-dark', 'keynote-dark'], pages: [cover] };
const ids = (html) => readEmbeddedJson(html, 'style-presets').map((p) => p.id);
const here = (file) => readFileSync(file, 'utf8');
function work(t) {
  const root = mkdtempSync(path.join(tmpdir(), 'classic-选样-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const run = (script, args = [], expected = 0) => {
    const file = script === 'proof' ? path.join(repo, 'scripts/classic-proof.mjs') : path.join(skill, 'scripts', script + '.mjs');
    const p = spawnSync(process.execPath, [file, ...args], { cwd: root, timeout: 90000, encoding: 'utf8' });
    assert.equal(p.status, expected, (p.error?.message || '') + p.stdout + p.stderr);
    return p.stdout;
  };
  return { root, run, read: (file) => here(path.join(root, file)), put: (name, data) => writeFileSync(path.join(root, name), JSON.stringify(data)) };
}

function capture(shell, styles) {
  const block = shell.match(/<script id="classic-key-policy">([\s\S]*?)<\/script>/);
  assert.ok(block, '首开和编辑保存都要有键盘策略');
  let handler;
  vm.runInNewContext(block[1], {
    window: { addEventListener(event, fn, early) { assert.equal(event, 'keydown'); assert.equal(early, true); handler = fn; } },
    document: { getElementById(id) { assert.equal(id, 'style-presets'); return { textContent: JSON.stringify(styles) }; } },
  });
  return (key, extras = {}) => {
    let stops = 0;
    handler?.({ key, ...extras, stopImmediatePropagation() { stops++; } });
    return stops;
  };
}
function assertLocked(html, expected) {
  assert.deepEqual(ids(html), [expected]);
  assert.equal(readEmbeddedJson(html, 'slide-data').preset, expected);
  for (const shell of [html, readEmbeddedJson(html, 'deck-shell')]) {
    assert.doesNotMatch(shell, /<kbd>[PT]<\/kbd>/);
    const stopped = capture(shell, readEmbeddedJson(html, 'style-presets'));
    for (const key of ['t', 'T', 'p', 'P']) assert.equal(stopped(key), 1);
    for (const key of ['e', 'E', 'ArrowRight', ' ', 'n', 'F', 'q', 'h', 'Escape']) assert.equal(stopped(key), 0);
    for (const extras of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { isComposing: true }, { keyCode: 229 },
      { target: { isContentEditable: true } }, ...['INPUT', 'TEXTAREA', 'SELECT'].map((tagName) => ({ target: { tagName } }))]) {
      assert.equal(stopped('P', extras), 0, '不要阻断编辑、输入法或系统打印');
    }
  }
}

// 直接执行分发 runtime 的 htmlForSave 序列化器，给它真实壳和编辑过的对象；不启动 WebGL。
// 此夹具按当前预编译引擎的闭包名对接；若以后重编引擎，需随其实际保存入口一起复核。
function serializeEdit(html, edited) {
  const bundle = here(path.join(skill, 'runtime/runtime.js'));
  assert.ok(html.includes(bundle));
  const fn = bundle.match(/htmlForSave:\(\)=>(\w+)\(\)/)?.[1];
  const start = bundle.indexOf('function ' + fn + '(){'), end = bundle.indexOf('async function ', start);
  assert.ok(fn && start >= 0 && end > start, '找不到现有保存入口');
  return vm.runInNewContext('(' + bundle.slice(start, end) + ')()', {
    e: structuredClone(edited), u: readEmbeddedJson(html, 'style-presets')[0],
    i: readEmbeddedJson(html, 'deck-assets'), nt: readEmbeddedJson(html, 'deck-shell'), t: bundle,
    Oe: (name) => name === 'deck-fonts' ? null : { textContent: JSON.stringify(readEmbeddedJson(html, name)) },
  }, { timeout: 5000 });
}

test('Classic：老名单不激活；首开、真实保存壳、提取重建都只用所选一套', (t) => {
  const { root, run, put, read } = work(t);
  put('旧稿.json', old);
  const log = run('build', ['旧稿.json']);
  assert.doesNotMatch(log, /按 P|按 T|只有一种深浅/);
  const html = read('out/旧稿.html');
  assert.deepEqual(readEmbeddedJson(html, 'slide-data'), old);
  assertLocked(html, old.preset);
  const edited = structuredClone(old);
  edited.pages[0].title = '现场修订 <T/P>';
  edited.pages[0].notes = '保留 </script> 与输入法文字';
  const saved = serializeEdit(html, edited);
  assertLocked(saved, old.preset);
  assert.deepEqual(readEmbeddedJson(saved, 'slide-data'), edited);
  writeFileSync(path.join(root, '保存后.html'), saved);
  run('extract', ['保存后.html', '--out', '恢复.json']);
  assert.deepEqual(JSON.parse(read('恢复.json')), edited);
  run('build', ['恢复.json']);
  assertLocked(read('out/恢复.html'), old.preset);
  assert.equal(read('旧稿.json'), JSON.stringify(old));
});

test('Classic：样稿可指定老名单外的有效风格；显式旧稿复刻另存，不覆盖固定放映稿', (t) => {
  const { root, run, put, read } = work(t);
  put('deck.json', old);
  run('build', ['deck.json']);
  const original = read('out/deck.html');
  run('build', ['deck.json', '--preset', 'pinboard-dark']);
  const override = read('out/deck__pinboard-dark.html');
  assertLocked(override, 'pinboard-dark');
  assert.deepEqual(readEmbeddedJson(override, 'slide-data'), { ...old, preset: 'pinboard-dark' });
  run('validate', ['deck.json', '--legacy-presets']);
  run('build', ['deck.json', '--legacy-presets']);
  const legacy = read('out/deck__legacy.html');
  assert.deepEqual(ids(legacy), old.presets);
  assert.match(legacy, /<kbd>P<\/kbd>深浅<kbd>T<\/kbd>风格/);
  assert.equal(capture(legacy, readEmbeddedJson(legacy, 'style-presets'))('t'), 0);
  assert.equal(read('out/deck.html'), original);
  assert.equal(read('deck.json'), JSON.stringify(old));
  run('extract', ['out/deck__legacy.html', '--out', '旧版提取.json']);
  assert.deepEqual(JSON.parse(read('旧版提取.json')), old);
  run('build', ['旧版提取.json']);
  assertLocked(read('out/旧版提取.html'), old.preset);
  run('build', ['deck.json', '--legacy-presets', '--preset', 'pinboard-dark'], 1);
  run('build', ['deck.json', '--legacy-presets', '--legacy-presets'], 1);
  run('build', ['deck.json', '--preset', 'missing'], 1);
  assert.ok(!existsSync(path.join(root, 'out/deck__missing.html')));
  const studio = path.join(skill, 'examples/studio-handoff.json');
  for (const cmd of ['build', 'validate']) run(cmd, [studio, '--legacy-presets'], 1);
});

test('Classic：单页与无候选名单的新稿默认固定；只有指定兼容参数才带全部旧预设', (t) => {
  const { run, put, read } = work(t);
  put('single.json', { ...cover, preset: 'keynote-dark' });
  run('build', ['single.json']);
  const html = read('out/single.html');
  assertLocked(html, 'keynote-dark');
  assert.deepEqual(readEmbeddedJson(html, 'slide-data'), { preset: 'keynote-dark', pages: [cover] });
  run('build', ['single.json', '--legacy-presets']);
  assert.deepEqual(ids(read('out/single__legacy.html')), ['keynote-dark', 'keynote-light', 'journal-dark', 'journal-light',
    'pinboard-dark', 'pinboard-light', 'isoplan-dark', 'isoplan-light']);
  const noList = { preset: 'isoplan-light', pages: [cover] };
  put('new.json', noList);
  run('build', ['new.json']);
  assertLocked(read('out/new.html'), noList.preset);
  for (const bad of [{ ...noList, brand: '#x' }, { ...noList, pages: [{ ...cover, notes: 44 }] }]) {
    assert.ok(validateDeck(bad).some((f) => f.severity === '失败'));
  }
});

test('Classic：只校验放映时会用的亮度；候选数据可归档但不得触发未知预设加载', () => {
  const root = path.join(skill, 'examples');
  const page = JSON.parse(here(path.join(root, 'mix-review.json'))).pages[0];
  let measured = 0;
  const brightness = { platform: 'darwin', measure() { measured++; return .2; } };
  const deck = { ...old, preset: 'journal-dark', pages: [page] };
  const before = structuredClone(deck);
  assert.equal(validateDeck(deck, { root, brightness }).filter((f) => f.severity === '失败').length, 0);
  assert.equal(measured, 0);
  assert.ok(validateDeck(deck, { root, brightness, legacyPresets: true }).some((f) => /偏暗/.test(f.message)));
  assert.equal(measured, 1);
  assert.deepEqual(deck, before);
  const archived = { ...old, presets: ['已停用预设'] };
  assert.ok(!validateDeck(archived).some((f) => f.severity === '失败'));
  assert.ok(validateDeck(archived, { legacyPresets: true }).some((f) => f.severity === '失败'));
  assert.ok(validateDeck({ ...archived, preset: '已停用预设' }).some((f) => f.severity === '失败'));
});

test('Classic：独立复建 31 项，匹配例稿和文档来源，拒绝在已有目录覆盖', (t) => {
  const { run, read } = work(t);
  run('proof', ['--out', 'proof']);
  const proof = JSON.parse(read('proof/classic-proof.json'));
  assert.equal(proof.sources.length, 31);
  assert.equal(new Set(proof.sources.map((s) => s.type)).size, 31);
  assert.equal(proof.sources.filter((s) => s.source.startsWith('examples/')).length, 27);
  assert.deepEqual(proof.sources.filter((s) => s.source.startsWith('references/')).map((s) => s.type), ['trend', 'share', 'kpi', 'funnel']);
  assert.equal(proof.builds.length, 1);
  assertLocked(read('proof/' + proof.builds[0].file), 'journal-light');
  run('proof', ['--out', 'proof'], 1);
});
