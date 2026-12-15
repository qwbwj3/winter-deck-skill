#!/usr/bin/env node
// 零依赖使用端构建器：Skill 资源相对 import.meta.url；输入、图片、输出相对 cwd。
import { readFileSync, writeFileSync, mkdirSync, existsSync, realpathSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {trendWords,cubeScale,averageText,ordinaryPct,magnitude,trendDomain} from '../runtime/classic/readings.mjs';
import {bindPhotoRegion} from '../runtime/photo-region.mjs';
import {stillMeta,readLocalPicture,paperBehind,mountPaper} from '../runtime/photo-meta.mjs';
import {barFacts} from '../runtime/classic-facts.mjs';
import {paperLayout,movePaper,studyDrawing,studyPositions,featureDrawing} from '../runtime/classic/stage-layout.mjs';
import {stackEnvelope,shareInk} from '../runtime/classic/chart-plate.mjs';
import {timeView,timePath,horizonBand} from '../runtime/classic/trend-layout.mjs';
import {treePositions,drawTree,treeReader} from '../runtime/classic/tree-layout.mjs';
import { buildStudio } from './studio-build.mjs';
import { isStudio } from './studio-schema.mjs';
import { validateDeck } from './validate.mjs';
import { readEmbeddedJson } from './extract.mjs';
import { withEmbeddedFonts } from './font-subset.mjs';
const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const safe = (o) => JSON.stringify(o, null, 2).replace(/</g, '\\u003c');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const fingerprint = (data) => {
  const d = JSON.parse(JSON.stringify(data)); delete d.preset;
  return createHash('sha256').update(JSON.stringify(d)).digest('hex').slice(0, 16);
};
// 与项目构建器相同：占位符分段拼接，不能连用 replace 误替换运行时代码。
export function fillTpl(tpl, dataText, presetsChunk, bundle) {
  const [a, r1] = tpl.split('__DATA__'); const [b, r2] = r1.split('__PRESETS__');
  const [c, d] = r2.split('/*__BUNDLE__*/');
  return a + dataText + b + presetsChunk + c + bundle + d;
}
function writeOutput({ out, force, deck, input, html, note }) {
  const stamp = out + '.built.json';
  if (existsSync(out) && !force) {
    let previous, current;
    try {
      const receipt=JSON.parse(readFileSync(stamp,'utf8')),existing=readFileSync(out);
      // Protect manual CSS, geometry, embedded images and text alike, including
      // changes outside slide-data. Old receipts cannot prove byte identity.
      if(receipt.htmlSha256===digest(existing)){
        previous=receipt.fingerprint;
        current=fingerprint(readEmbeddedJson(existing.toString('utf8'),'slide-data'));
      }
    } catch {}
    // 无有效凭据也保守停下，避免把陌生文件或损坏文件当成可覆盖产物。
    if (!previous || !current || current !== previous) {
      console.error('停止：' + out + ' 被人改过，或缺少有效构建凭据。\n先运行：node <SKILL>/scripts/extract.mjs ' + out + '\n提取并合并修改后再打包；确定丢弃修改才加 --force。'); return false;
    }
  }
  mkdirSync('out', { recursive: true });
  writeFileSync(out, html);
  writeFileSync(stamp, JSON.stringify({ fingerprint: fingerprint(deck), htmlSha256: digest(html), deck: input, builtAt: new Date().toISOString() }, null, 2) + '\n');
  console.log('打包完成：' + out + '（' + Math.round(Buffer.byteLength(html) / 1024) + ' KiB）；' + note);
  console.log('实际产物：' + path.resolve(out));
  return true;
}
export function runCli(args) {
  try {
    if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
      console.log('用法：node <SKILL>/scripts/build.mjs <deck.json> [--preset 经典预设id | --direction Studio方向] [--force]\n经典稿只打包已选的一种风格与深浅；仅复刻旧稿时加 --legacy-presets，另存为 __legacy.html。\n输出到当前工作目录 out/；遇到浏览器修改先提取，--force 会丢弃修改。'); return 0;
    }
    let input, override, direction, force = false, legacyPresets = false;
    for (let i = 0; i < args.length; i++) {
      const arg = args[i];
      if (arg === '--force' && !force) force = true;
      else if (arg === '--legacy-presets' && !legacyPresets) legacyPresets = true;
      else if (arg === '--direction' && !direction && args[i + 1] && !args[i + 1].startsWith('-')) direction = args[++i];
      else if (arg === '--preset' && !override && args[i + 1] && !args[i + 1].startsWith('-')) override = args[++i];
      else if (!arg.startsWith('-') && !input) input = arg;
      else throw new Error('参数无效或缺少参数：' + arg);
    }
    if (!input) throw new Error('请指定 deck JSON');
    let deck = JSON.parse(readFileSync(path.resolve(input), 'utf8'));
    const studio = isStudio(deck);
    if (studio && legacyPresets) throw new Error('--legacy-presets 仅用于复刻经典稿，不适用于 Studio');
    if (studio && override) throw new Error('Studio 方向在制作前选定；使用 --direction 另建样章，不用 --preset');
    if (!studio && direction) throw new Error('--direction 只适用于 Studio scenes 数据，经典演示使用 --preset');
    if (direction) deck.direction = direction;
    if (override) deck.preset = override;
    const findings = validateDeck(deck, { legacyPresets });
    for (const f of findings) console.log(f.severity + '：' + f.location + '：' + f.message);
    if (findings.some((f) => f.severity === '失败')) throw new Error('校验失败，未写入 HTML');
    if (studio) {
      const { html, note } = buildStudio(deck);
      const out = path.join('out', path.basename(input, '.json') + (direction ? '__' + direction : '') + '.html');
      if (!writeOutput({ out, force, deck, input, html, note })) return 2;
      console.log('Studio：'+deck.direction+'，离线可放映，不依赖 WebGL 2；用方向键逐步推进，E 修改，保存 HTML 可再提取。');
      return 0;
    }
    // 旧单页数据也使用预编译的多页引擎，获得相同的编辑与保存能力。
    if (deck && typeof deck === 'object' && !Array.isArray(deck) && !Object.hasOwn(deck, 'pages')) {
      const { preset, presets, ...page } = deck;
      deck = { preset, ...(presets === undefined ? {} : { presets }), pages: [page] };
    }
    const manifest = JSON.parse(readFileSync(path.join(SKILL, 'runtime', 'manifest.json'), 'utf8'));
    // slide-data 保留老稿的候选名单用于提取；放映与 E 保存只读实际打包的 style-presets。
    const ids = legacyPresets ? [...new Set(deck.presets ?? manifest.presets)] : [deck.preset];
    if (!ids.includes(deck.preset)) throw new Error('旧稿名单缺少所选预设：' + deck.preset);
    const presets = ids.map((id) => {
      if (!manifest.presets.includes(id)) throw new Error('找不到分发预设：' + id);
      const value = JSON.parse(readFileSync(path.join(SKILL, 'runtime', 'presets', id + '.json'), 'utf8'));
      if (value.id !== id) throw new Error('预设 id 与文件名不符：' + id);
      return value;
    });
    const assets = Object.create(null);
    const flat = (v) => v && typeof v === 'object' ? (Object.hasOwn(v, 'slot') ? [] : [v.dark, v.light]) : [v];
    const imgRefs = (pg) => [pg.image, ...(pg.paragraphs || []).map((p) => p && p.image), ...(pg.images || []).map((g) => g.image), ...(pg.items || []).map((it) => it && it.image)].flatMap(flat).filter(Boolean);
    // _more 不参加可见校验；仅把 cwd 内已有的安全本地图片随隐藏数据带回离线 HTML。
    function hiddenImgRefs(value, hidden = false, out = new Set()) {
      if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) {
        if (hidden && key === 'image') for (const ref of flat(child)) {
          if (typeof ref !== 'string' || /^(?:[a-z][a-z\d+.-]*:|[\\/])/i.test(ref) || /[\\\0]/.test(ref) || ref.split('/').some((p) => !p || p === '..') || !/\.(?:png|jpe?g|webp)$/i.test(ref)) continue;
          try {
            const root = realpathSync(process.cwd()), file = realpathSync(path.resolve(ref));
            if (file.startsWith(root + path.sep) && statSync(file).isFile()) out.add(ref);
          } catch {} // 隐藏素材缺失不阻塞构建，原引用仍保留。
        } else hiddenImgRefs(child, hidden || key === '_more', out);
      }
      return [...out];
    }
    for (const pg of deck.pages) for (const ref of [...imgRefs(pg), ...hiddenImgRefs(pg)]) if (!Object.hasOwn(assets, ref)) {
      const ext = path.extname(ref).toLowerCase();
      const mime = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' }[ext];
      if (!realpathSync(path.resolve(ref)).startsWith(realpathSync(process.cwd()) + path.sep)) throw new Error("图片不在本次项目内："+ref);
      if (!mime) throw new Error('图片仅支持 PNG、JPEG、WebP：' + ref);
      const bytes=readFileSync(path.resolve(ref));
      stillMeta(bytes,ref,ext.slice(1),true);
      assets[ref] = 'data:' + mime + ';base64,' + bytes.toString('base64');
    }
    const hasTree=deck.pages.some(p=>p.component==='tree');
    const classicFiles=names=>names.map(file=>readFileSync(path.join(SKILL,'runtime/classic',file),'utf8')).join('\n');
    const classicCss=classicFiles(['art.css',...(hasTree?['tree.css']:[]),'stage.css']);
    const classicHelpers=[trendWords,cubeScale,averageText,ordinaryPct,magnitude,trendDomain,stillMeta,readLocalPicture,paperBehind,mountPaper,bindPhotoRegion,paperLayout,movePaper,studyDrawing,studyPositions,featureDrawing,timeView,timePath,horizonBand,stackEnvelope,shareInk];
    if(hasTree)classicHelpers.push(treePositions,drawTree,treeReader);
    const tplText = readFileSync(path.join(SKILL, 'runtime', 'template.html'), 'utf8')
      .replace('/* classic-bar-facts */',()=>barFacts.toString())
      .replace('/* classic-art-css */',()=>classicCss)
      .replace('/* classic-art-js */',()=>classicHelpers.map(f=>f.toString()).join('\n')+'\n'+classicFiles(['workbench.js','art.js']))
      .replace('<!--legacy-preset-keys-->', presets.length > 1 ? '<kbd>P</kbd>深浅<kbd>T</kbd>风格' : '');
    const js = readFileSync(path.join(SKILL, 'runtime', 'runtime.js'), 'utf8');
    if (js.toLowerCase().includes('</script')) throw new Error('runtime 含脚本结束标签');
    const presetsChunk = safe(presets) + '\n</script>\n<script type="application/json" id="deck-assets">\n' + safe(assets) +
      '\n</script>\n<script type="application/json" id="deck-shell">\n' + safe(tplText);
    // 字体：本机装有阿里巴巴普惠体 3.0 时，只嵌入这份演示用到的字；模板（存进页面供保存用）不变。
    const fonts = withEmbeddedFonts(tplText, tplText + safe(deck) + safe(presets) + js);
    const html = fillTpl(fonts.tpl, safe(deck), presetsChunk, js);
    const out = path.join('out', path.basename(input, '.json') + (override ? '__' + deck.preset : '') + (legacyPresets ? '__legacy' : '') + '.html');
    if (!writeOutput({ out, force, deck, input, html, note: fonts.note })) return 2;
    console.log(legacyPresets ? 'Classic 旧稿复刻：' + ids.join('、') : 'Classic 放映风格已固定：' + deck.preset);
    console.log('【放映兼容提醒】3D 页面需播放机浏览器支持 WebGL 2 并开启图形/硬件加速（Chrome / Edge）；老旧电脑、关闭硬件加速或部分远程桌面（VDI）可能无法渲染且不会自动降级为 2D PPT。拷到别的电脑或会议室上台前请务必先试播并连续翻页，略卡按 Q 降画质（可用 chrome://gpu 或 edge://gpu 检查 WebGL2 状态）。');
    console.log('下一步截图：node ' + JSON.stringify(path.join(SKILL, 'scripts', 'snap.mjs')) + ' ' + JSON.stringify(path.resolve(out)) + ' --check');
    return 0;
  } catch (error) { console.error('打包失败：' + error.message); return 1; }
}
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = runCli(process.argv.slice(2));
