// Records never move away from their measured coordinates. Labels may be routed separately.
function requireText(value, name, limit = 100) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > limit) {
    throw Error(name + ' 须为 1–' + limit + ' 个字符的文本。');
  }
  return value.trim();
}
function requireNumber(n, name) {
  if (typeof n !== 'number' || !Number.isFinite(n) || Math.abs(n) > 1e12 || (n !== 0 && Math.abs(n) < 1e-12)) {
    throw Error(name + ' 需要有限数值（非零绝对值在 10⁻¹² 至 10¹² 之间）。');
  }
  return n;
}
function domain(raw, values, name, log) {
  const lo = Math.min(...values), hi = Math.max(...values);
  const fallback = hi===lo&&lo===1e12 ? [lo*.9,lo] : [lo, hi > lo ? hi : Math.min(1e12, lo + Math.max(1, Math.abs(lo) * .1))];
  const d = raw === undefined ? fallback : raw;
  if (!Array.isArray(d) || d.length !== 2 || requireNumber(d[0], name) >= requireNumber(d[1], name)) throw Error(name + ' 须为递增的两端刻度。');
  if (log && d[0] <= 0) throw Error(name + ' 使用对数时需为正数。');
  if (d[0] > lo || d[1] < hi) throw Error(name + ' 必须覆盖全部观测值，不能裁去越界的点。');
  if (log && Math.log(d[0]) === Math.log(d[1])) throw Error(name + ' 精度不足，无法分辨对数刻度。');
  return d;
}
function cut(value, lo, hi, name) {
  if (!Number.isFinite(value) || value < lo || value > hi) throw Error(name + ' 超出坐标范围。');
  return value;
}
function fmtNumber(value) {
  if (!Number.isFinite(value)) throw Error('无效读数。');
  return value.toLocaleString('zh-CN', { maximumSignificantDigits: 17 });
}
function metric(value, unit) {
  if (unit === 'M$') return '$' + fmtNumber(value) + 'M';
  return fmtNumber(value) + (unit && unit !== '%' && unit !== '％' && unit !== '°' ? ' ' : '') + unit;
}
function compareAxis(a, b, axis, config) {
  const v = a[axis + 'Value'], w = b[axis + 'Value'];
  const label = config[axis + 'Label'], unit = config[axis + 'Unit'];
  const prefix = label + '：';
  if (v === w) return { higher: null, lower: null, delta: 0, ratio: null, text: prefix + '两者相同，均为 ' + metric(v, unit) + '。' };
  const [larger, smaller] = v > w ? [a, b] : [b, a];
  const max = Math.max(v, w), min = Math.min(v, w);
  const delta = Number((max - min).toPrecision(12));
  const percent = unit === '%' || unit === '％';
  const ratio = min > 0 ? max / min : null;
  const name = item => a.short === b.short ? item.short + '（' + item.frame + '）' : item.short;
  const useRatio = !percent && config[axis + 'Compare'] === 'ratio' && ratio !== null && ratio >= 1.01;
  const rounded = useRatio ? Number(ratio.toPrecision(4)) : 0;
  const text = useRatio
    ? name(larger) + (Math.abs(rounded - ratio) > 1e-12 * ratio ? '约为' : '是') + name(smaller) + '的 ' + fmtNumber(rounded) + ' 倍。'
    : name(larger) + '比' + name(smaller) + '高 ' + (percent ? fmtNumber(delta) + ' 个百分点' : metric(delta, unit)) + '。';
  return { higher: larger.id, lower: smaller.id, delta, ratio, text: prefix + text };
}

export function buildModel(brief) {
  if (!brief || brief.format !== 'winter-lightbox/v1') throw Error('简报 format 必须为 winter-lightbox/v1。');
  if (!Array.isArray(brief.slides) || brief.slides.length < 12 || brief.slides.length > 48) throw Error('slides 必须包含 12 到 48 条记录。');
  if (!Array.isArray(brief.categories) || brief.categories.length < 1 || brief.categories.length > 6) throw Error('categories 必须包含 1 到 6 个分类。');
  const cfg = {
    title: requireText(brief.title, 'title'),
    subtitle: requireText(brief.subtitle ?? '样本灯箱', 'subtitle', 120),
    source: requireText(brief.source ?? '未提供可核对来源，仅供演示。', 'source', 1200),
    example: brief.example === true, xLabel: requireText(brief.xLabel ?? '横轴', 'xLabel', 24),
    yLabel: requireText(brief.yLabel ?? '纵轴', 'yLabel', 24),
    xUnit: requireText(brief.xUnit ?? '单位', 'xUnit', 16), yUnit: requireText(brief.yUnit ?? '单位', 'yUnit', 16),
    xCompare: brief.xCompare ?? 'delta', yCompare: brief.yCompare ?? 'delta',
    xScale: brief.xScale ?? 'log', yOrder: brief.yOrder ?? 'desc'
  };
  if (!['linear','log'].includes(cfg.xScale)) throw Error('xScale 须为 linear 或 log。');
  if (!['asc','desc'].includes(cfg.yOrder)) throw Error('yOrder 须为 asc 或 desc。');
  if (![cfg.xCompare, cfg.yCompare].every(x => ['ratio','delta'].includes(x))) throw Error('比较方式须为 ratio 或 delta。');
  const catMap = new Map();
  const categories = brief.categories.map((c, i) => {
    const id = requireText(c?.id, '分类 id', 64), label = requireText(c?.label, '分类 label', 24);
    if (id === 'all' || catMap.has(id)) throw Error('分类 id 重复或使用保留字 all：' + id);
    const color = c.color ?? ['#28665e','#365990','#ac651d','#9b3d2c','#724973','#5f6940'][i];
    if (typeof color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(color)) throw Error('分类颜色须为六位十六进制色。');
    const category = { id, label, color }; catMap.set(id, category); return category;
  });
  const byId = new Map();
  const slides = brief.slides.map((s, i) => {
    const id = requireText(s?.id, '记录 id', 80), category = requireText(s?.category, '记录 category', 64);
    if (byId.has(id)) throw Error('记录 id 重复：' + id);
    if (!catMap.has(category)) throw Error(id + ' 引用了未知分类：' + category);
    const name = requireText(s.name, id + '.name', 80);
    const xValue = requireNumber(s.xValue, id + '.xValue'), yValue = requireNumber(s.yValue, id + '.yValue');
    if (cfg.xScale === 'log' && xValue <= 0) throw Error(id + ' 的 xValue 在对数轴上必须为正数。');
    const row = {
      id, name, category, short: requireText(s.short ?? name, id + '.short', 80),
      color: catMap.get(category).color, catLabel: catMap.get(category).label,
      index: i, frame: String(i + 1).padStart(2, '0'), xValue, yValue,
      note: s.note == null ? '' : requireText(s.note, id + '.note', 240)
    };
    byId.set(id, row);
    return row;
  });
  const [xMin,xMax] = domain(brief.xDomain,slides.map(s=>s.xValue),'xDomain',cfg.xScale === 'log');
  const [yMin,yMax] = domain(brief.yDomain,slides.map(s=>s.yValue),'yDomain',false);
  const defaultCutX = cut(brief.defaultCutX ?? (cfg.xScale === 'log' ? Math.sqrt(xMin*xMax) : (xMin+xMax)/2),xMin,xMax,'defaultCutX');
  const defaultCutY = cut(brief.defaultCutY ?? (yMin+yMax)/2,yMin,yMax,'defaultCutY');
  // The same transforms define both thresholds and data marks; no per-record displacement.
  const xToNorm = cfg.xScale === 'log'
    ? v => (Math.log(v)-Math.log(xMin))/(Math.log(xMax)-Math.log(xMin))
    : v => (v-xMin)/(xMax-xMin);
  const yToNorm = v => (v-yMin)/(yMax-yMin);
  const left = v => .06 + .88 * xToNorm(v), top = v => .91 - .82 * yToNorm(v);
  for (const r of slides) {
    r.trueSx = r.sx = left(r.xValue); r.trueSy = r.sy = top(r.yValue);
  }
  // Old v1 keys stay accepted, but no quadrant implies causation, success or failure.
  const quadrants = {};
  const focusQuadrant=brief.focusQuadrant??null;
  if(focusQuadrant!==null&&!['darkhorse','giant','flat','graveyard'].includes(focusQuadrant))throw Error('focusQuadrant 应为四种分组之一。');
  for (const [key,title] of Object.entries({darkhorse:'低横值 · 高纵值',giant:'高横值 · 高纵值',flat:'低横值 · 低纵值',graveyard:'高横值 · 低纵值'})) {
    quadrants[key] = { title: requireText(brief.quadrants?.[key]?.title ?? title, key+'.title',40), supplied:brief.quadrants?.[key]?.title!=null };
  }
  const subset = (category='all') => {
    if (category !== 'all' && !catMap.has(category)) throw Error('未知分类：' + category);
    return slides.filter(s => category === 'all' || s.category === category);
  };
  function classify(cx=defaultCutX,cy=defaultCutY,category='all') {
    cut(cx,xMin,xMax,'X 分界'); cut(cy,yMin,yMax,'Y 分界');
    const group = subset(category), buckets = { darkhorse:[], giant:[], flat:[], graveyard:[] };
    const statusMap = Object.create(null);
    for (const r of group) {
      const key = r.yValue >= cy ? (r.xValue >= cx ? 'giant' : 'darkhorse') : (r.xValue >= cx ? 'graveyard' : 'flat');
      buckets[key].push(r); statusMap[r.id] = key;
    }
    const counts = Object.fromEntries(Object.entries(buckets).map(([k,v])=>[k,v.length]));
    const summed = list => list.reduce((s,p)=>s+p.xValue,0);
    const avgY = list => list.length ? list.reduce((s,p)=>s+p.yValue,0)/list.length : null;
    const totalCapital = summed(group), darkhorseCapital = summed(buckets.darkhorse), graveyardCapital = summed(buckets.graveyard);
    const share = n => totalCapital > 0 ? n/totalCapital : null;
    return {
      cutX:cx, cutY:cy, cutNx:left(cx), cutNy:top(cy), buckets, counts, statusMap, count:group.length,
      // Kept for v1 readers only. The UI never treats arbitrary X magnitudes as additive.
      totalCapital, darkhorseCapital, graveyardCapital,
      darkhorseCapitalShare:share(darkhorseCapital),graveyardCapitalShare:share(graveyardCapital),
      avgDarkhorseY:avgY(buckets.darkhorse),avgGraveyardY:avgY(buckets.graveyard)
    };
  }
  function compare(aId,bId) {
    const a=byId.get(aId), b=byId.get(bId);
    if (!a || !b || a === b) throw Error('需要两条不同的已有记录。');
    const x=compareAxis(a,b,'x',cfg), y=compareAxis(a,b,'y',cfg);
    return {x,y,text:x.text+y.text};
  }
  function rank(category='all') {
    const sign=cfg.yOrder==='asc'?1:-1;
    const sorted=subset(category).sort((a,b)=>sign*(a.yValue-b.yValue)||a.index-b.index);
    let n=0;
    return sorted.map((s,i)=>{
      if(!i||s.yValue!==sorted[i-1].yValue)n=i+1;
      return { id:s.id, rank:n, value:s.yValue };
    });
  }
  const heroPair=brief.heroPair ?? [slides[0].id,slides[1].id];
  if(!Array.isArray(heroPair)||heroPair.length!==2)throw Error('heroPair 须指定两条记录。');
  compare(...heroPair);
  return {...cfg,slides,count:slides.length,categories,quadrants,focusQuadrant,xMin,xMax,yMin,yMax,defaultCutX,defaultCutY,
    heroPair:[...heroPair],classify,subset,compare,rank,baseClass:classify(),xToNorm,yToNorm,left,top,fmtNumber,metric};
}

if(typeof globalThis!=='undefined')globalThis.WinterLightboxModel = {buildModel};
