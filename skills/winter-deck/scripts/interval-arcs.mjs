#!/usr/bin/env node
// Build the optional blue 3D interval study from a brief, without network or application dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { measure } from '../runtime/interval-arcs/measure.mjs';
import {
  escapeJsonForScript,
  readJsonBrief,
  renderHtmlTemplate,
  resolveHtmlOutput,
  writeOfflineHtml,
} from './offline-html.mjs';

const rt = fileURLToPath(new URL('../runtime/interval-arcs/', import.meta.url));
const usage = 'node scripts/interval-arcs.mjs 简报.json --check | --out 新放映稿.html';

export function buildIntervalArcs(input, output, { check = false } = {}) {
  const brief = readJsonBrief(input, 256 * 1024, '输入必须是不超过 256 KiB 的 JSON 文件。');
  const m = measure(brief);
  const info = {
    format: 'winter-interval-arcs/v1',
    records: brief.rows.length,
    stops: 3,
    span: m.span,
    peak: m.peak,
    peakIds: m.peakIds,
    tailIds: m.tailIds,
  };
  if (check) return info;

  const target = resolveHtmlOutput(input, output, '需要与输入不同的新 .html 文件名。');
  const read = name => fs.readFileSync(path.join(rt, name), 'utf8');
  const slots = {
    css: read('style.css'),
    json: escapeJsonForScript(brief),
    script: 'const measureIntervals=(' + measure.toString() + ');\n' + read('arcs.js') + '\n;\n' + read('player.js'),
  };
  const html = renderHtmlTemplate(read('page.html'), slots, {
    scriptKeys: ['script'],
    styleKeys: ['css'],
    strictSlots: true,
  });
  writeOfflineHtml(target, html, {
    force: false,
    existsMessage: '目标已存在；为保留原稿，请使用新的文件名。',
  });
  return { ...info, path: target };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [input, mode, output, ...extra] = process.argv.slice(2);
  try {
    if (input === '--help' && !mode) console.log(usage);
    else if (input && !extra.length && ((mode === '--check' && !output) || (mode === '--out' && output))) {
      console.log(JSON.stringify(buildIntervalArcs(input, output, { check: mode === '--check' })));
    } else throw Error(usage);
  } catch (e) {
    console.error('蓝色弧谱构建失败：' + e.message);
    process.exitCode = 1;
  }
}
