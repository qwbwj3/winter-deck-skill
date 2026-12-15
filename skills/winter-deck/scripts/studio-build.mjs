import { readFileSync } from 'node:fs';
import {bindPhotoRegion} from '../runtime/photo-region.mjs';
import {stillMeta,readLocalPicture,paperBehind,mountPaper} from '../runtime/photo-meta.mjs';
import {comparisonText} from '../runtime/studio/comparison-text.mjs';
import { withEmbeddedFonts } from './font-subset.mjs';
import { studioImage } from './studio-schema.mjs';

const load = name => readFileSync(new URL('../runtime/studio/' + name, import.meta.url), 'utf8');
const json = obj => JSON.stringify(obj).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export function buildStudio(deck, root = process.cwd()) {
  const assets = Object.create(null);
  for (const s of deck.scenes) if (s.image && !Object.hasOwn(assets,s.image)) {
    const { mime, data } = studioImage(s.image,root);
    assets[s.image] = 'data:' + mime + ';base64,' + data.toString('base64');
  }
  const css = [load('player.css'), load('art.css'), load('comparison.css'), load('dispatch.css'), load('count-bridge.css'), load('camera.css')].join('\n');
  const js = [stillMeta.toString(),readLocalPicture.toString(),paperBehind.toString(),mountPaper.toString(),bindPhotoRegion.toString(),comparisonText.toString(),load('art.js'), load('comparison.js'), load('dispatch.js'), load('count-bridge.js'), load('camera.js'), load('player.js')].join('\n;\n');
  if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw Error('Studio 源码含闭合标签，不能内联');
  const values = { direction: deck.direction, css, source: json(deck), assets: json(assets), js };
  // One replacement pass only. Neither author copy nor JS is interpreted as a placeholder.
  const shell = load('shell.html');
  const { tpl, note } = withEmbeddedFonts(shell, json(deck) + shell + js);
  return { html: tpl.replace(/<!--studio:(\w+)-->/g, (_, key) => {
    if (!Object.hasOwn(values,key)) throw Error('未知 Studio 占位符：'+key); return values[key];
  }), note };
}
