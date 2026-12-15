#!/usr/bin/env node
// Build the interactive, fixed-axis rate-center layout from a brief, without network or application dependencies.
import fs from 'node:fs';
import {readingLineScript} from '../runtime/reading-line.mjs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { amounts } from '../runtime/rate-center/model.mjs';
import {
  escapeJsonForScript,
  readJsonBrief,
  renderHtmlTemplate,
  resolveHtmlOutput,
  writeOfflineHtml,
} from './offline-html.mjs';

const rt = fileURLToPath(new URL('../runtime/rate-center/', import.meta.url));
const usage = 'node scripts/rate-center.mjs 简报.json --check | --out 新放映稿.html';

export function buildRateCenter(input, output, { check = false } = {}) {
  const brief = readJsonBrief(input, 256 * 1024, '输入必须是不超过 256 KiB 的 JSON 文件。');
  const m = amounts(brief);
  const info = {
    format: 'winter-rate-center/v1',
    kind: 'interactive-data-layout',
    stops: 3,
    total: m.total,
    part: m.part,
    rate: m.rate,
    naive: m.naive,
    weights: m.weights,
  };
  if (check) return info;

  const target = resolveHtmlOutput(input, output, '需要与输入不同的新 .html 文件名。');
  const read = name => fs.readFileSync(path.join(rt, name), 'utf8');
  const slots = {
    CSS: read('style.css'),
    DATA: escapeJsonForScript(brief),
    JS: 'const measureParts=(' + amounts.toString() + ');\n' + read('centroid.js') + '\n;\n' + read('player.js') + readingLineScript,
  };
  const html = renderHtmlTemplate(read('page.html'), slots, {
    scriptKeys: ['JS'],
    styleKeys: ['CSS'],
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
      console.log(JSON.stringify(buildRateCenter(input, output, { check: mode === '--check' })));
    } else throw Error(usage);
  } catch (e) {
    console.error('比率重心构建失败：' + e.message);
    process.exitCode = 1;
  }
}
