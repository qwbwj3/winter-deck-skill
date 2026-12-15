#!/usr/bin/env node
import fs from 'node:fs';
import {readingLineScript} from '../runtime/reading-line.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildModel } from '../runtime/conduit/model.mjs';
import { escapeJsonForScript, readJsonBrief, resolveHtmlOutput, renderHtmlTemplate, writeOfflineHtml } from './offline-html.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RUNTIME = path.resolve(HERE, '../runtime/conduit');

export function renderOffline(brief) {
  const model = buildModel(brief);
  const template = fs.readFileSync(path.join(RUNTIME, 'page.html'), 'utf8');
  const css = fs.readFileSync(path.join(RUNTIME, 'style.css'), 'utf8');
  const modelSrc = fs.readFileSync(path.join(RUNTIME, 'model.mjs'), 'utf8')
    .replace(/^export\s+function\s+/gm, 'function ');
  const sceneSrc = fs.readFileSync(path.join(RUNTIME, 'scene.js'), 'utf8');
  const playerSrc = fs.readFileSync(path.join(RUNTIME, 'player.js'), 'utf8');
  const js = `${modelSrc}\n${sceneSrc}\n${playerSrc}`;
  const html = renderHtmlTemplate(template, {
    CSS: css,
    DATA: escapeJsonForScript(brief),
    JS: js + readingLineScript,
  }, { scriptKeys: ['JS'], styleKeys: ['CSS'], strictSlots: true });
  return { html, model };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let input = '';
  let out = '';
  let force = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out' && !out && args[i+1] && !args[i+1].startsWith('--')) out = args[++i];
    else if (args[i] === '--force' && !force) force = true;
    else if (!args[i].startsWith('-') && !input) input = args[i];
    else throw Error('请核对简报和参数：'+args[i]);
  }
  if (!input || !out) {
    console.error('用法：node skills/winter-deck/scripts/conduit.mjs <brief.json> --out <out.html> [--force]');
    process.exit(1);
  }
  const brief = readJsonBrief(input, 256 * 1024, '简报文件过大或不存在。');
  const target = resolveHtmlOutput(input, out, '输出路径必须是不同于输入的 .html 文件。');
  const { html, model } = renderOffline(brief);
  writeOfflineHtml(target, html, { force, prefix: '.winter-conduit-', existsMessage: '输出文件已存在，加 --force 覆盖。' });
  const st = model.baseState;
  console.log(JSON.stringify({
    format: 'winter-conduit/v1',
    kind: '3d-pbr-conduit',
    stops: 3,
    stages: model.count,
    bottleneck: st.bottleneckIndices.length===1 ? { id: st.bottleneck.id, label: st.bottleneck.label, capacity: st.bottleneck.capacity } : null,
    bottlenecks: st.bottlenecks.map(({id,label,capacity})=>({id,label,capacity})),
    throughput: st.throughput,
    illusionStage: model.stages[model.illusionIdx].id,
    illusionThroughputDelta: model.illusionState.throughput - st.throughput,
    path: target,
  }));
}
