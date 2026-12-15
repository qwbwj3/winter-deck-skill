import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const escapeJsonForScript = value =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

export function readJsonBrief(input, maxBytes, sizeError) {
  const st = fs.statSync(input);
  if (!st.isFile() || st.size > maxBytes) throw Error(sizeError);
  return JSON.parse(fs.readFileSync(input, 'utf8'));
}

export function resolveHtmlOutput(input, output, errorMsg) {
  if (!output || path.extname(output).toLowerCase() !== '.html' || path.resolve(output) === path.resolve(input)) {
    throw Error(errorMsg);
  }
  return path.resolve(output);
}

export function renderHtmlTemplate(template, slots, { scriptKeys = [], styleKeys = [], strictSlots = false } = {}) {
  for (const key of scriptKeys) {
    if (/<\/script\s*>/i.test(slots[key])) throw Error('运行时含有非法结束标记。');
  }
  for (const key of styleKeys) {
    if (/<\/style\s*>/i.test(slots[key])) throw Error('运行时含有非法结束标记。');
  }
  const names = Object.keys(slots);
  const pattern = new RegExp(`@@(${names.join('|')})@@`, 'g');
  if (strictSlots) {
    const tokens = [...template.matchAll(pattern)].map(m => m[1]);
    if (tokens.length !== names.length || new Set(tokens).size !== names.length) {
      throw Error('放映模板不完整。');
    }
  }
  return template.replace(pattern, (_, k) => slots[k]);
}

export function writeOfflineHtml(target, html, { force = false, prefix = '.winter-deck-', existsMessage } = {}) {
  fs.mkdirSync(path.dirname(target), { recursive: true });
  if (force) {
    const tmp = path.join(path.dirname(target), `${prefix}${randomUUID()}.tmp`);
    try {
      fs.writeFileSync(tmp, html, { encoding: 'utf8', flag: 'wx' });
      fs.renameSync(tmp, target);
    } finally {
      fs.rmSync(tmp, { force: true });
    }
    return;
  }
  try {
    fs.writeFileSync(target, html, { encoding: 'utf8', flag: 'wx' });
  } catch (err) {
    if (err.code === 'EEXIST' && existsMessage) throw Error(existsMessage);
    throw err;
  }
}
