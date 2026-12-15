#!/usr/bin/env node
import {presentStudy} from '../runtime/camera-lab/audience.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  escapeJsonForScript,
  readJsonBrief,
  renderHtmlTemplate,
  resolveHtmlOutput,
  writeOfflineHtml,
} from './offline-html.mjs';

const rt = new URL('../runtime/camera-lab/', import.meta.url);
export const kinds = ['clearance', 'packing', 'globe', 'frontier', 'helix', 'timefold', 'clocks','window','pareto'];

export async function buildCameraLab(input, output, { force = false, check = false } = {}) {
  const brief = readJsonBrief(input, 512 * 1024, '请使用 512 KiB 以内的 JSON 简报。');
  if (!brief || !kinds.includes(brief.kind)) throw Error('不支持的研究版式。');
  for (const k of ['title', 'context', 'source']) {
    if (typeof brief[k] !== 'string' || !brief[k].trim() || brief[k].length > (k === 'source' ? 1400 : 350)) {
      throw Error('无效字段：' + k);
    }
  }
  const url = new URL(brief.kind + '.mjs', rt);
  const { makeStudy } = await import(url);
  const m = presentStudy(makeStudy(brief),brief,brief);
  const info = {
    kind: brief.kind,
    name: m.name,
    title: m.heading,
    shots: m.stops.map(s => ({ name: s.label, camera: s.camera, reading: s.metric })),
  };
  if (check) return info;

  const full = resolveHtmlOutput(input, output, '请指定 .html 输出文件。');
  const read = s => fs.readFileSync(new URL(s, rt), 'utf8');
  const slots = {
    CSS: read('style.css'),
    MODEL: fs.readFileSync(url, 'utf8').replace(/^export (?=(?:const|function)\b)/gm, ''),
    PLAYER: presentStudy.toString()+'\n'+read('player.js'),
    DATA: escapeJsonForScript(brief),
  };
  const html = renderHtmlTemplate(read('player.html'), slots, {
    scriptKeys: ['MODEL', 'PLAYER'],
    styleKeys: ['CSS'],
  });
  writeOfflineHtml(full, html, { force, prefix: '.camera-lab-' });
  return { ...info, output: full };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const [inp, action, out, flag, ...extra] = process.argv.slice(2);
  try {
    if (!inp || !((action === '--check' && !out) || (action === '--out' && out && (flag === undefined || flag === '--force') && !extra.length))) {
      throw Error('node scripts/camera-lab.mjs 简报.json --check | --out 放映稿.html [--force]');
    }
    console.log(JSON.stringify(await buildCameraLab(inp, out, { check: action === '--check', force: flag === '--force' })));
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
