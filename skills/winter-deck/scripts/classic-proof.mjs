#!/usr/bin/env node
// 独立构建回归；不打开浏览器。例稿和文档是唯一输入，不读取历史 QA 输出或全局安装。
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readEmbeddedJson } from './extract.mjs';

const skill = fileURLToPath(new URL('../', import.meta.url));
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
// 独立于 manifest 固定回归范围，避免删掉页型后动态缩小分母。
const samples = {
  'mix-review': ['media', 'compare-bars'],
  'model-test': ['venn', 'gauge', 'matrix', 'treemap', 'radar', 'sankey', 'forces', 'diamond'],
  'paper-sample': ['chapter', 'figures'],
  'paper2-sample': ['flow', 'quote', 'timeline', 'versus'],
  'paper3-sample': ['points', 'table', 'tree', 'roadmap', 'pyramid', 'cycle', 'risks', 'people', 'testimonial', 'features', 'actions'],
};
const docs = ['trend', 'share', 'kpi', 'funnel'];
const expected = [...Object.values(samples).flat(), ...docs];
const expectedPresets = ['keynote-dark', 'keynote-light', 'journal-dark', 'journal-light', 'pinboard-dark', 'pinboard-light', 'isoplan-dark', 'isoplan-light'];

function assemble() {
  const manifest = json(path.join(skill, 'runtime/manifest.json'));
  assert.equal(new Set(expected).size, 31);
  assert.deepEqual([...manifest.components].sort(), [...expected].sort(), '分发页型发生变化，须同步复核回归基准');
  assert.deepEqual([...manifest.presets].sort(), [...expectedPresets].sort(), '分发风格名单发生变化');
  const pages = [], sources = [];
  function add(source, candidates, type) {
    const index = candidates.findIndex((page) => page.component === type && (type !== 'media' || page.mode === 'cover'));
    assert.ok(index >= 0, source + ' 中缺少 ' + type);
    const { preset, presets, ...page } = candidates[index];
    pages.push(page);
    sources.push({ page: pages.length, type, source, sampleIndex: index + 1 });
  }
  for (const [name, types] of Object.entries(samples)) {
    const source = 'examples/' + name + '.json';
    const { pages } = json(path.join(skill, source));
    for (const type of types) add(source, pages, type);
  }
  for (const type of docs) {
    const source = 'references/' + type + '.md';
    const md = readFileSync(path.join(skill, source), 'utf8');
    const examples = [...md.matchAll(/^`{3}json\s*\r?\n([\s\S]*?)^`{3}\s*$/gm)].map((m) => JSON.parse(m[1]));
    add(source, examples, type);
  }
  assert.deepEqual(pages.map((p) => p.component), expected);
  return { deck: { preset: 'journal-light', title: '全页型编译核对', pages }, sources };
}

function main(args) {
  if (args.length === 1 && args[0] === '--help') {
    console.log('node scripts/classic-proof.mjs [--out 空目录] [--all]\n默认在临时目录构建 31 项单风格稿；--all 为 8 个预设各构建一份。结构回归不等于实播审片。');
    return;
  }
  let dir, all = false;
  for (let i = 0; i < args.length; i++) {
    if (!dir && args[i] === '--out' && args[i + 1] && !args[i + 1].startsWith('-')) dir = path.resolve(args[++i]);
    else if (!all && args[i] === '--all') all = true;
    else throw new Error('参数无效或缺少值：' + args[i]);
  }
  const { deck, sources } = assemble();
  dir ??= mkdtempSync(path.join(tmpdir(), 'winter-classic-proof-'));
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  assert.equal(readdirSync(dir).length, 0, '校验目录必须为空，避免覆盖其他工作');
  const base = 'classic-31-qa', input = base + '.json';
  cpSync(path.join(skill, 'examples/assets'), path.join(dir, 'assets'), { recursive: true });
  save(path.join(dir, input), deck);
  function run(name, ...options) {
    const result = spawnSync(process.execPath, [path.join(skill, 'scripts', name + '.mjs'), input, ...options],
      { cwd: dir, encoding: 'utf8', timeout: 120000 });
    assert.equal(result.status, 0, (result.error?.message || '') + result.stdout + result.stderr);
    return result.stdout.split(/\r?\n/).filter((line) => line.startsWith('警告：'));
  }
  const validationWarnings = run('validate');
  const builds = [], ids = [deck.preset, ...(all ? expectedPresets.filter((p) => p !== deck.preset) : [])];
  for (const id of ids) {
    const override = id !== deck.preset;
    const warnings = run('build', ...(override ? ['--preset', id] : []));
    const file = path.join('out', base + (override ? '__' + id : '') + '.html');
    const html = readFileSync(path.join(dir, file), 'utf8');
    assert.deepEqual(readEmbeddedJson(html, 'slide-data'), { ...deck, preset: id });
    assert.deepEqual(readEmbeddedJson(html, 'style-presets'), [json(path.join(skill, 'runtime/presets', id + '.json'))]);
    const assets = readEmbeddedJson(html, 'deck-assets');
    for (const ref of Object.values(deck.pages[0].image)) {
      assert.deepEqual(Buffer.from(assets[ref].split(',')[1], 'base64'), readFileSync(path.join(dir, ref)));
    }
    for (const shell of [html, readEmbeddedJson(html, 'deck-shell')]) {
      assert.match(shell, /<script id="classic-key-policy">/);
      assert.doesNotMatch(shell, /<kbd>[PT]<\/kbd>/);
    }
    assert.doesNotMatch(html, /<script\b[^>]+\bsrc\s*=|<link\b[^>]+\brel=["']stylesheet["']/i);
    builds.push({ id, file, pages: expected.length, warnings });
    console.log('31/31 · ' + id + ' · ' + warnings.length + ' 项警告 · ' + path.join(dir, file));
  }
  assert.deepEqual(json(path.join(dir, input)), deck, '打包不应改写结构回归源数据');
  const report = path.join(dir, 'classic-proof.json');
  save(report, { scope: '31 页型构建、嵌入数据与风格锁；未验证 WebGL 放映和美术', input, sources, validationWarnings, builds });
  console.log('构建报告：' + report);
}

try { main(process.argv.slice(2)); }
catch (error) { console.error('Classic 回归失败：' + error.message); process.exitCode = 1; }
