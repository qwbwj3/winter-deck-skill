#!/usr/bin/env node
import fs from 'node:fs';
import {readingLineScript} from '../runtime/reading-line.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildModel } from '../runtime/lightbox/model.mjs';
import { escapeJsonForScript, readJsonBrief, resolveHtmlOutput, renderHtmlTemplate, writeOfflineHtml } from './offline-html.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RUNTIME = path.resolve(HERE, '../runtime/lightbox');

export function renderOffline(brief) {
  const model = buildModel(brief);
  const template = fs.readFileSync(path.join(RUNTIME, 'page.html'), 'utf8');
  const css = fs.readFileSync(path.join(RUNTIME, 'style.css'), 'utf8');
  const modelSrc = fs.readFileSync(path.join(RUNTIME, 'model.mjs'), 'utf8')
    .replace(/^export\s+function\s+/gm, 'function ');
  const appSrc = fs.readFileSync(path.join(RUNTIME, 'app.js'), 'utf8');
  const js = `${modelSrc}\n${appSrc}`;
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
    if (args[i] === '--out') out = args[++i] || '';
    else if (args[i] === '--force') force = true;
    else if (!args[i].startsWith('-')) input = args[i];
  }
  if (!input || !out) {
    console.error('用法：node skills/winter-deck/scripts/lightbox.mjs <brief.json> --out <out.html> [--force]');
    process.exit(1);
  }
  const brief = readJsonBrief(input, 512 * 1024, '简报文件过大或不存在。');
  const target = resolveHtmlOutput(input, out, '输出路径必须是不同于输入的 .html 文件。');
  const { html, model } = renderOffline(brief);
  writeOfflineHtml(target, html, { force, prefix: '.winter-lightbox-', existsMessage: '输出文件已存在，加 --force 覆盖。' });
  console.log(JSON.stringify({
    format: 'winter-lightbox/v1',
    kind: 'contact-sheet-lightbox',
    slides: model.count,
    counts: model.baseClass.counts,
    category: 'interactive-2d',
    countsAs3D: false,
    stops: 3,
    path: target,
  }));
}
