#!/usr/bin/env node
import fs from 'node:fs';
import {readingLineScript} from '../runtime/reading-line.mjs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { intersection } from '../runtime/three-mask/model.mjs';
import {
  escapeJsonForScript,
  readJsonBrief,
  renderHtmlTemplate,
  resolveHtmlOutput,
  writeOfflineHtml,
} from './offline-html.mjs';

const rt = fileURLToPath(new URL('../runtime/three-mask/', import.meta.url));
const usage = 'node scripts/three-mask.mjs 简报.json --check | --out 新放映稿.html [--force]';

export function buildThreeMask(input, output, { check = false, force = false } = {}) {
  const brief = readJsonBrief(input, 512 * 1024, '简报须是不超过 512 KiB 的 JSON 文件。');
  const model = intersection(brief);
  const info = {
    format: 'winter-three-mask/v1',
    kind: '3d-camera-component',
    cameraChoreography: true,
    countsAs3D: true,
    stops: 3,
    sizes: model.sizes,
    all: model.all,
    near: model.near,
    focus: brief.focus,
    missing: model.items.find(x => x.id === brief.focus).missing,
  };
  if (check) return info;

  const target = resolveHtmlOutput(input, output, '须指定与输入不同的 .html 放映文件。');
  const read = name => fs.readFileSync(path.join(rt, name), 'utf8');
  const slots = {
    CSS: read('style.css'),
    DATA: escapeJsonForScript(brief),
    JS: 'const registerModel=(' + intersection.toString() + ');\n' + read('register.js') + '\n;\n' + read('player.js') + readingLineScript,
  };
  const html = renderHtmlTemplate(read('page.html'), slots, {
    scriptKeys: ['JS'],
    styleKeys: ['CSS'],
    strictSlots: true,
  });
  writeOfflineHtml(target, html, {
    force,
    prefix: '.three-mask-',
    existsMessage: '目标已存在；请指定新文件名，原放映稿已保留。',
  });
  return { ...info, path: target };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [input, mode, output, flag, ...extra] = process.argv.slice(2);
  try {
    if (input === '--help' && !mode) console.log(usage);
    else if (input && mode === '--check' && output === undefined) console.log(JSON.stringify(buildThreeMask(input, null, { check: true })));
    else if (input && mode === '--out' && output && !extra.length && (flag === undefined || flag === '--force')) {
      console.log(JSON.stringify(buildThreeMask(input, output, { force: flag === '--force' })));
    } else throw Error(usage);
  } catch (error) {
    console.error('三层透孔构建失败：' + error.message);
    process.exitCode = 1;
  }
}
