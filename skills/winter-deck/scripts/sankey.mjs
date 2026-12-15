#!/usr/bin/env node
import fs from 'node:fs';
import {readingLineScript} from '../runtime/reading-line.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildModel } from '../runtime/sankey/model.mjs';
import {
  escapeJsonForScript,
  readJsonBrief,
  resolveHtmlOutput,
  renderHtmlTemplate,
  writeOfflineHtml,
} from './offline-html.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RUNTIME = path.resolve(HERE, '../runtime/sankey');

export function renderOffline(brief) {
  const model = buildModel(brief);
  const template = fs.readFileSync(path.join(RUNTIME, 'page.html'), 'utf8');
  const css = fs.readFileSync(path.join(RUNTIME, 'style.css'), 'utf8');
  const modelSrc = fs.readFileSync(path.join(RUNTIME, 'model.mjs'), 'utf8')
    .replace(/^export\s+function\s+/gm, 'function ')
    .replace(/^export\s*\{[^}]*\}\s*;?\s*$/gm, '');
  const sceneSrc = fs.readFileSync(path.join(RUNTIME, 'scene.js'), 'utf8');
  const playerSrc = fs.readFileSync(path.join(RUNTIME, 'player.js'), 'utf8');
  const js = `${modelSrc}\n${sceneSrc}\n${playerSrc}`;
  const html = renderHtmlTemplate(
    template,
    {
      CSS: css,
      DATA: escapeJsonForScript(brief),
      JS: js + readingLineScript,
    },
    { scriptKeys: ['JS'], styleKeys: ['CSS'], strictSlots: true },
  );
  return { html, model };
}

export function describe(model) {
  const s=model.baseState.summary;
  return {
    format:model.format,kind:'interactive-flow',stops:3,
    columns:model.colCount,nodes:model.nodes.length,links:model.links.length,
    material:model.material,unit:model.unit,totalFlow:s.totalFlow,
    outcome:{id:model.outcomeId,label:s.outcomeLabel,value:s.outcomeValue},
    ...(s.financial?{externalDrain:s.externalDrain,opsAmort:s.opsAmort,netProfit:s.netProfit}:{}),
    crossingCount:s.crossingCount,minCrossingClearanceZ:s.minCrossingClearanceZ
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [input,mode,out,flag,...extra]=process.argv.slice(2);
  const usage='用法：node skills/winter-deck/scripts/sankey.mjs <brief.json> --check | --out <new.html> [--force]';
  try {
    if (input==='--help' && !mode) console.log(usage);
    else {
      if(!input||extra.length||!((mode==='--check'&&out===undefined)||(mode==='--out'&&out&&(flag===undefined||flag==='--force'))))throw Error(usage);
      const brief=readJsonBrief(input,256*1024,'简报文件过大或不存在。');
      if(mode==='--check')console.log(JSON.stringify(describe(buildModel(brief))));
      else {
        const target=resolveHtmlOutput(input,out,'输出路径必须是不同于输入的 .html 文件。');
        const {html,model}=renderOffline(brief);
        writeOfflineHtml(target,html,{force:flag==='--force',prefix:'.winter-sankey-',existsMessage:'已保留现有放映稿，请指定新文件名。'});
        console.log(JSON.stringify({...describe(model),path:target}));
      }
    }
  } catch(err) { console.error('流向核算构建失败：'+err.message);process.exitCode=1; }
}
