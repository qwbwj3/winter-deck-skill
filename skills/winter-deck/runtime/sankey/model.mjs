const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const EPS = 1e-7;
const safeId = s => typeof s==='string' && /^[A-Za-z0-9_-]{1,64}$/.test(s) && !Object.hasOwn(Object.prototype,s) && !['prototype','all'].includes(s);
// Remove arithmetic dust, not a real micro-quantity.
const roundAmount=n=>{
  if(!Number.isFinite(n)||!n)return n;
  const nearest=+n.toFixed(8);
  if(nearest!==0&&Math.abs(nearest-n)<=Number.EPSILON*32*Math.abs(n))return nearest;
  return +n.toPrecision(15)
};
const themes = ['ceramic','walnut','obsidian'];
// An absolute tolerance in "units" would make an entire sufficiently
// small batch indistinguishable from zero. Compare it at its own scale.
const close=(a,b)=>a===b||Math.abs(a-b)<=Math.max(Math.abs(a),Math.abs(b))*Number.EPSILON*96;

const VALID_CATEGORIES = new Set(['source', 'drain', 'retained', 'ops', 'profit']);
const VALID_RULES = new Set(['control', 'fixed', 'residual', 'passthrough']);

const X_MIN = -2.95;
const X_MAX = 2.95;
const Y_MIN = 0.06;
const Y_MAX = 2.45;
const RIBBON_DEPTH_Z = 0.14;
const MIN_CROSSING_AIR_GAP = 0.18;

/**
 * Architectural viaduct arch profile for t in [0, 1]:
 *   arch(t) = 1 - cos^6(pi * t)
 * - Zero value AND zero slope at t = 0, 1 (C1-smooth flush join at column collars)
 * - Broad flat-crowned bridge deck across t in [0.22, 0.78] (peaks at 1.0 at t = 0.5)
 */
export function archProfile(t) {
  const u = clamp(Number(t) || 0, 0, 1);
  const c = Math.cos(Math.PI * u);
  const c2 = c * c;
  return 1 - c2 * c2 * c2;
}

/**
 * Sample a ribbon's exact 3D centerline & vertical envelope at parameter t in [0, 1].
 * - X interpolates linearly from x0 to x1
 * - Y uses C1-smooth cubic S-curve s(t) = 3t^2 - 2t^3 (zero slope at both column ports)
 * - Z uses C1-smooth architectural viaduct arch 1 - cos^6(pi * t)
 */
export function sampleLinkPoint(link, t) {
  const u = clamp(Number(t) || 0, 0, 1);
  const s = u * u * (3 - 2 * u);
  const x = link.x0 + (link.x1 - link.x0) * u;
  const yBot = link.y0Bot + (link.y1Bot - link.y0Bot) * s;
  const yTop = link.y0Top + (link.y1Top - link.y0Top) * s;
  const yMid = 0.5 * (yBot + yTop);
  const height = yTop - yBot;
  const arch = archProfile(u);
  const z = (link.zArc || 0) * arch;
  return { x, yBot, yTop, yMid, height, z, arch };
}

/**
 * Invert s(t) = 3t^2 - 2t^3 = targetS for t in [0, 1] via Newton-Raphson.
 */
function invertSmoothstep(targetS) {
  const s = clamp(targetS, 0, 1);
  if (s <= 0) return 0;
  if (s >= 1) return 1;
  let t = s;
  for (let i = 0; i < 8; i++) {
    const f = t * t * (3 - 2 * t) - s;
    const df = 6 * t * (1 - t);
    if (Math.abs(df) < 1e-8) break;
    t = clamp(t - f / df, 0, 1);
  }
  return t;
}

/**
 * Check whether two ribbons in the same column span cross or vertically graze each other.
 * Returns { crosses: boolean, tCross: number }
 */
function analyzeSpanPair(a, b) {
  // Links sharing the same source or target node are port-ordered so they never cross
  if (a.source === b.source || a.target === b.target) {
    return { crosses: false, tCross: 0.5 };
  }
  const d0 = a.y0Mid - b.y0Mid;
  const d1 = a.y1Mid - b.y1Mid;
  if (d0 * d1 < -EPS) {
    const sCross = d0 / (d0 - d1);
    return { crosses: true, tCross: invertSmoothstep(sCross) };
  }
  // Also check vertical band overlap across interior samples (in case thick bands graze)
  const samples = [0.2, 0.35, 0.5, 0.65, 0.8];
  for (const t of samples) {
    const s = t * t * (3 - 2 * t);
    const aBot = a.y0Bot + (a.y1Bot - a.y0Bot) * s;
    const aTop = a.y0Top + (a.y1Top - a.y0Top) * s;
    const bBot = b.y0Bot + (b.y1Bot - b.y0Bot) * s;
    const bTop = b.y0Top + (b.y1Top - b.y0Top) * s;
    const overlap = Math.min(aTop, bTop) - Math.max(aBot, bBot);
    if (overlap > -0.015) {
      return { crosses: true, tCross: t };
    }
  }
  return { crosses: false, tCross: 0.5 };
}

function laneToZArc(lane) {
  if (lane === 0) return 0;
  if (lane > 0) return 0.38 + (lane - 1) * 0.32;
  return -(0.32 + (-lane - 1) * 0.30);
}

function validateBrief(rawBrief) {
  if (!rawBrief || typeof rawBrief !== 'object') {
    throw Error('缺少简报对象。');
  }
  if (rawBrief.format !== 'winter-sankey/v1') {
    throw Error('简报 format 必须为 winter-sankey/v1。');
  }
  if (typeof rawBrief.title !== 'string' || !rawBrief.title.trim()) {
    throw Error('缺少标题 title。');
  }
  if (!Array.isArray(rawBrief.columns) || rawBrief.columns.length < 3 || rawBrief.columns.length > 6) {
    throw Error('columns 必须包含 3 到 6 列。');
  }
  if (!Array.isArray(rawBrief.nodes) || rawBrief.nodes.length < rawBrief.columns.length) {
    throw Error('nodes 数量不足，每列至少需要 1 个节点。');
  }
  if (!Array.isArray(rawBrief.links) || rawBrief.links.length < rawBrief.columns.length - 1) {
    throw Error('links 数量不足，无法形成完整链路。');
  }

  const totalFlow = rawBrief.totalFlow;
  const unit = String(rawBrief.unit ?? '元').trim();
  const material = rawBrief.material ?? 'ceramic';
  if (!themes.includes(material)) throw Error('material 只能在制作前指定为 ceramic、walnut 或 obsidian。');
  if (!unit || unit.length > 12) throw Error('需要简短明确的计量单位 unit。');
  const rawCurrency = String(rawBrief.currency ?? (unit==='元'?'¥':'')).trim();
  const currency = rawCurrency === unit ? '' : rawCurrency;
  if (currency.length > 6) throw Error('currency 只填写短货币前缀；非货币量请填空字符串。');
  if (rawBrief.nodes.length > 30 || rawBrief.links.length > 45) throw Error('单页至多 30 个节点、45 条流向，请按讨论重点拆页。');
  if (!String(rawBrief.source || '').trim()) throw Error('请给出数据来源，或注明假设和适用范围。');
  if (!Number.isFinite(totalFlow) || totalFlow <= 0 || totalFlow > 1e10) {
    throw Error('totalFlow 必须为正数。');
  }

  const colCount = rawBrief.columns.length;
  const colSeen = new Set();
  const columns = rawBrief.columns.map((c, idx) => {
    if (!c || typeof c !== 'object') throw Error(`第 ${idx + 1} 列格式错误。`);
    const id = String(c.id || `col_${idx}`).trim();
    const label = String(c.label || '').trim();
    if (!id || !label) throw Error(`第 ${idx + 1} 列缺少 id 或 label。`);
    if (!safeId(id)) throw Error('列 id 需使用字母、数字、下划线或短横线。');
    if (colSeen.has(id)) throw Error(`列 id 重复：${id}`);
    colSeen.add(id);
    return {
      index: idx,
      id,
      label,
      subtitle: String(c.subtitle || '').trim(),
    };
  });

  const nodeSeen = new Set();
  const nodes = rawBrief.nodes.map((n, idx) => {
    if (!n || typeof n !== 'object') throw Error(`第 ${idx + 1} 个节点格式错误。`);
    const id = String(n.id || '').trim();
    const label = String(n.label || '').trim();
    const short = String(n.short || label).trim();
    const col = n.col;
    const order = n.order ?? idx;
    if (!Number.isFinite(order)) throw Error('节点 order 必须为有限数字。');
    if (!safeId(id)) throw Error('节点 id 无效。');
    const category = String(n.category || 'retained').trim();
    if (!id || !label) throw Error(`第 ${idx + 1} 个节点缺少 id 或 label。`);
    if (nodeSeen.has(id)) throw Error(`节点 id 重复：${id}`);
    if (!Number.isInteger(col) || col < 0 || col >= colCount) {
      throw Error(`节点 ${id} 的列索引 col 超出范围 [0, ${colCount - 1}]。`);
    }
    if (!VALID_CATEGORIES.has(category)) {
      throw Error(`节点 ${id} 的 category 非法：${category}`);
    }
    nodeSeen.add(id);
    return {
      id,
      col,
      order,
      label,
      short,
      category,
      note: String(n.note || '').trim(),
    };
  });

  const nodeById = new Map(nodes.map(n => [n.id, n]));
  for (let c = 0; c < colCount; c++) {
    if (!nodes.some(n => n.col === c)) {
      throw Error(`第 ${c + 1} 列（${columns[c].label}）缺少任何节点。`);
    }
  }

  if (rawBrief.controls != null && !Array.isArray(rawBrief.controls)) throw Error('controls 必须是数组。');
  if (rawBrief.controls?.length > 4) throw Error('单页最多 4 个试算控件，请将次要参数设为固定量。');
  const controlSeen = new Set();
  const controls = (Array.isArray(rawBrief.controls) ? rawBrief.controls : []).map((ctrl, idx) => {
    if (!ctrl || typeof ctrl !== 'object') throw Error(`第 ${idx + 1} 个控件格式错误。`);
    const id = String(ctrl.id || '').trim();
    const label = String(ctrl.label || '').trim();
    if (!id || !label) throw Error(`第 ${idx + 1} 个控件缺少 id 或 label。`);
    if (controlSeen.has(id)) throw Error(`控件 id 重复：${id}`);
    if (!safeId(id)) throw Error('控件 id 无效。');
    const min = ctrl.min;
    const max = ctrl.max;
    const def = ctrl.default;
    const step = ctrl.step ?? 1;
    const mode = ctrl.mode ?? (ctrl.unit && ctrl.unit !== '%' ? 'amount' : 'rate');
    if (!['rate','amount'].includes(mode)) throw Error('控件 mode 必须为 rate 或 amount。');
    const basis = ctrl.basis ?? (mode === 'rate' ? 'total' : 'absolute');
    if (mode === 'rate' && (ctrl.unit && ctrl.unit !== '%' || !['total','inflow'].includes(basis))) throw Error('比例控件请填 %，明确使用 total 总量或 inflow 本节点流入作为基数。');
    if (mode === 'amount' && (ctrl.unit && ctrl.unit !== unit || basis !== 'absolute')) throw Error('绝对量控件请与全图同单位，不设置百分比基数。');
    if (!Number.isFinite(step) || step <= 0) throw Error('控件步长必须是正数。');
    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min || min < 0 || (mode === 'rate' && max > 100)) {
      throw Error(`控件 ${id} 的 min/max 范围非法。`);
    }
    if (!Number.isFinite(def) || def < min || def > max) {
      throw Error(`控件 ${id} 的默认值超出 [min, max]。`);
    }
    if (!close((def-min)/step, Math.round((def-min)/step)) || !close((max-min)/step, Math.round((max-min)/step))) {
      throw Error('控件默认值、上限须落在可选步长上：'+id);
    }
    controlSeen.add(id);
    return {
      id,
      label,
      short: String(ctrl.short || label).trim(),
      unit: mode === 'rate' ? '%' : unit, mode, basis,
      min,
      max,
      default: def,
      step: Number.isFinite(step) && step > 0 ? step : 1,
      linkId: ctrl.linkId ? String(ctrl.linkId).trim() : null,
      note: String(ctrl.note || '').trim(),
    };
  });
  const controlById = new Map(controls.map(c => [c.id, c]));

  const linkSeen = new Set();
  const links = rawBrief.links.map((l, idx) => {
    if (!l || typeof l !== 'object') throw Error(`第 ${idx + 1} 条连线格式错误。`);
    const id = String(l.id || '').trim();
    const source = String(l.source || '').trim();
    const target = String(l.target || '').trim();
    const value = l.value;
    const rule = String(l.rule || 'passthrough').trim();
    const controlId = l.controlId ? String(l.controlId).trim() : null;
    if (!id || !source || !target) throw Error(`第 ${idx + 1} 条连线缺少 id/source/target。`);
    if (!safeId(id) || nodeSeen.has(id)) throw Error('连线 id 无效或与节点重名：'+id);
    if (linkSeen.has(id)) throw Error(`连线 id 重复：${id}`);
    const srcNode = nodeById.get(source);
    const tgtNode = nodeById.get(target);
    if (!srcNode || !tgtNode) throw Error(`连线 ${id} 引用了不存在的节点。`);
    if (tgtNode.col !== srcNode.col + 1) {
      throw Error(`连线 ${id} 必须连接相邻列（当前 ${srcNode.col} -> ${tgtNode.col}）。`);
    }
    if (!Number.isFinite(value) || value <= 0) {
      throw Error(`连线 ${id} 的初始 value 必须为正数。`);
    }
    if (!VALID_RULES.has(rule)) {
      throw Error(`连线 ${id} 的 rule 非法：${rule}`);
    }
    if (rule === 'control' && (!controlId || !controlById.has(controlId))) {
      throw Error(`连线 ${id} 声明 rule=control 但缺少有效 controlId。`);
    }
    if (rule !== 'control' && controlId) throw Error('只有 control 边可以指定 controlId。');
    linkSeen.add(id);
    const category = String(l.category || tgtNode.category || srcNode.category).trim();
    if(!VALID_CATEGORIES.has(category))throw Error('连线 category 非法：'+category);
    return {
      id,
      source,
      target,
      sourceCol: srcNode.col,
      targetCol: tgtNode.col,
      baseValue: value,
      rule,
      controlId,
      category,
      note: String(l.note || '').trim(),
    };
  });

  for (const ctrl of controls) {
    const controlled = links.filter(l => l.controlId === ctrl.id);
    if (controlled.length !== 1 || ctrl.linkId && ctrl.linkId !== controlled[0].id) {
      throw Error('每个控件须唯一绑定一条一致的连线：'+ctrl.id);
    }
    ctrl.linkId = controlled[0].id;
  }

  // Strict baseline conservation check on raw declared values
  const colIn = new Array(colCount).fill(0);
  const colOut = new Array(colCount).fill(0);
  const nodeIn = new Map(nodes.map(n => [n.id, 0]));
  const nodeOut = new Map(nodes.map(n => [n.id, 0]));

  for (const l of links) {
    nodeOut.set(l.source, nodeOut.get(l.source) + l.baseValue);
    nodeIn.set(l.target, nodeIn.get(l.target) + l.baseValue);
    colOut[l.sourceCol] += l.baseValue;
    colIn[l.targetCol] += l.baseValue;
  }

  for (let c = 0; c < colCount - 1; c++) {
    if (!close(colOut[c],totalFlow)) {
      throw Error(`流量不守恒：第 ${c + 1} 列流出合计 ${colOut[c]}，与总额 ${totalFlow} 不符。`);
    }
  }
  for (let c = 1; c < colCount; c++) {
    if (!close(colIn[c],totalFlow)) {
      throw Error(`流量不守恒：第 ${c + 1} 列流入合计 ${colIn[c]}，与总额 ${totalFlow} 不符。`);
    }
  }
  for (const n of nodes) {
    if (n.col > 0 && n.col < colCount - 1) {
      const inflow = nodeIn.get(n.id);
      const outflow = nodeOut.get(n.id);
      if (!close(inflow,outflow)) {
        throw Error(`节点 ${n.id}（${n.label}）流量不守恒：流入 ${inflow} != 流出 ${outflow}。`);
      }
    }
  }

  // Ensure each node has at most 1 residual outgoing link
  for (const n of nodes) {
    const outgoing = links.filter(l => l.source === n.id);
    if (n.col !== 0 && !links.some(l => l.target === n.id) || n.col !== colCount-1 && !outgoing.length) throw Error('存在没有有效进出流量的节点：'+n.id);
    const residualCount = outgoing.filter(l => l.rule === 'residual').length;
    if (residualCount && outgoing.some(l => l.rule === 'passthrough')) throw Error('同一节点的余量不能同时交给 residual 和 passthrough。');
    if (residualCount > 1) {
      throw Error(`节点 ${n.id} 不能拥有超过 1 条 residual 连线。`);
    }
  }

  if(rawBrief.presets!==undefined && !Array.isArray(rawBrief.presets)) throw Error('presets 必须为试算预设数组。');
  const presets = Array.isArray(rawBrief.presets)
    ? rawBrief.presets.map((p, idx) => ({
        id: String(p.id || `preset_${idx}`).trim(),
        label: String(p.label || '').trim(),
        values: { ...(p.values || {}) },
        note: String(p.note || '').trim(),
      }))
    : [];

  const presetIDs = new Set();
  for (const p of presets) {
    if (!safeId(p.id) || presetIDs.has(p.id) || !p.label) throw Error('试算预设需要唯一的 id 与名称。');
    presetIDs.add(p.id);
    for (const [key,v] of Object.entries(p.values)) {
      const c = controlById.get(key);
      if (!c || !Number.isFinite(v) || v < c.min || v > c.max || !close((v-c.min)/c.step, Math.round((v-c.min)/c.step))) throw Error('试算预设越界或与控件不符：'+key);
    }
  }
  const focusPresets = Object.create(null);
  if(rawBrief.focusPresets && (typeof rawBrief.focusPresets !== 'object' || Array.isArray(rawBrief.focusPresets))) throw Error('focusPresets 应为具名目标。');
  for (const [key, spec] of Object.entries(rawBrief.focusPresets || {})) {
    if (!safeId(key) || nodeSeen.has(key) || linkSeen.has(key) || !spec || !nodeById.has(spec.targetNodeId)) {
      throw Error('追踪预设必须具有独立名称，且目标节点存在：'+key);
    }
    focusPresets[key] = { id:key, label:String(spec.label || key).trim(), targetNodeId:spec.targetNodeId, summary:String(spec.summary || '').trim() };
  }
  const last = nodes.filter(n=>n.col === colCount-1);
  const outcomeId = rawBrief.outcomeId ?? (last.find(n=>n.category==='profit') || last[0]).id;
  if(!last.some(n=>n.id===outcomeId)) throw Error('outcomeId 须对应最后一列的节点。');
  const defaultFocus = rawBrief.defaultFocus ?? Object.keys(focusPresets)[0] ?? outcomeId;
  if(!nodeSeen.has(defaultFocus) && !linkSeen.has(defaultFocus) && !focusPresets[defaultFocus]) throw Error('defaultFocus 指定的追踪对象不存在。');
  const traceOptions = rawBrief.traceOptions ?? [defaultFocus, ...Object.keys(focusPresets), outcomeId];
  if(!Array.isArray(traceOptions) || traceOptions.some(k=>!nodeSeen.has(k)&&!linkSeen.has(k)&&!focusPresets[k])) throw Error('traceOptions 中存在未知追踪对象。');
  const integer = rawBrief.integer === true;
  if(integer && (!Number.isInteger(totalFlow)||links.some(l=>!Number.isInteger(l.baseValue)))) throw Error('件数模式的总量和各分支必须是整数。');

  return {
    format: rawBrief.format,
    title: rawBrief.title.trim(),
    subtitle: String(rawBrief.subtitle || '流向与分配').trim(),
    context: String(rawBrief.context || '').trim(),
    currency, unit, material, outcomeId, defaultFocus, integer,
    traceOptions: [...new Set([defaultFocus,...traceOptions])],
    source: String(rawBrief.source || '').trim(),
    totalFlow,
    colCount,
    columns,
    nodes,
    links,
    controls,
    presets,
    focusPresets,
  };
}

export function buildModel(rawBrief) {
  const cfg = validateBrief(rawBrief);
  const { colCount, columns, nodes, links, controls, totalFlow, focusPresets } = cfg;

  // Pre-group nodes by column (sorted by declared order: 0 = top)
  const nodesByCol = Array.from({ length: colCount }, () => []);
  for (const n of nodes) nodesByCol[n.col].push(n);
  for (const bucket of nodesByCol) {
    bucket.sort((a, b) => a.order - b.order);
  }

  // Adjacency lists for fast topological solve & causal chain traversal
  const outLinksByNode = new Map(nodes.map(n => [n.id, []]));
  const inLinksByNode = new Map(nodes.map(n => [n.id, []]));
  for (const l of links) {
    outLinksByNode.get(l.source).push(l);
    inLinksByNode.get(l.target).push(l);
  }

  // Initial source inflows on column 0
  const col0InitialInflow = new Map();
  for (const n of nodesByCol[0]) {
    const outSum = outLinksByNode.get(n.id).reduce((acc, l) => acc + l.baseValue, 0);
    col0InitialInflow.set(n.id, outSum);
  }

  // Column world X coordinates evenly spanning [-2.95, 2.95]
  const colX = columns.map((_, idx) =>
    colCount === 1 ? 0 : X_MIN + (X_MAX - X_MIN) * (idx / (colCount - 1))
  );

  // Constant vertical scale (world Y units per unit of flow) so ribbons keep uniform physical thickness
  const maxNodesInCol = Math.max(...nodesByCol.map(b => b.length), 1);
  const maxGaps = Math.max(0, maxNodesInCol - 1);
  const Y_SPAN = Y_MAX - Y_MIN;
  const gap = maxGaps > 0 ? Math.min(0.095, (Y_SPAN * 0.22) / maxGaps) : 0;
  const usableHeight = Y_SPAN - maxGaps * gap;
  const unitScale = usableHeight / totalFlow;
  const Y_MID = 0.5 * (Y_MIN + Y_MAX);

  const defaultControls = Object.fromEntries(controls.map(c => [c.id, c.default]));

  let baseNetProfit = null;
  const fmtNumber=value=>{
    if(!Number.isFinite(value))throw Error('缺少有限的分配数。');
    const tidy=roundAmount(value);
    // Do not print “0” next to a non-zero band or hide the decimals needed
    // to distinguish two adjacent amounts. Raw details remain in the ledger.
    return tidy.toLocaleString('zh-CN',{maximumSignificantDigits:15})
  };
  const formatAmount = value => cfg.currency ? cfg.currency+fmtNumber(value) : fmtNumber(value)+cfg.unit;
  const viewAngles = [
    {yaw:0,pitch:0,label:'正视分流'},
    {yaw:-28,pitch:55,label:'侧看去向'},
    {yaw:0,pitch:0,label:'同尺核算'}
  ];

  function solve(controlValues = {}) {
    const ctrlState = Object.create(null);
    if (!controlValues || typeof controlValues !== 'object' || Array.isArray(controlValues)) throw Error('试算输入须为对象。');
    for (const k of Object.keys(controlValues)) if(!controls.some(c=>c.id===k)) throw Error('试算控件不存在：'+k);
    for (const c of controls) {
      const raw = controlValues[c.id] === undefined ? c.default : controlValues[c.id];
      if (!Number.isFinite(raw)) throw Error('试算值须为有限数：'+c.id);
      ctrlState[c.id] = clamp(raw,c.min,c.max);
    }

    // 1. Propagate exact conserved flows column by column
    const nodeFlow = new Map();
    for (const n of nodesByCol[0]) {
      nodeFlow.set(n.id, col0InitialInflow.get(n.id));
    }
    for (let c = 1; c < colCount; c++) {
      for (const n of nodesByCol[c]) nodeFlow.set(n.id, 0);
    }

    const linkFlow = new Map();
    for (let c = 0; c < colCount - 1; c++) {
      for (const n of nodesByCol[c]) {
        const inflow = nodeFlow.get(n.id);
        const outs = outLinksByNode.get(n.id);
        if (outs.length === 0) continue;

        // No silent haircut: a fee is either an amount or a rate with a declared base.
        // Refuse infeasible budgets instead of clipping or shrinking any fixed outflow.
        let committed = 0;
        const rest = [];
        for (const l of outs) {
          let amount;
          if (l.rule === 'control') {
            const ctrl = controls.find(c=>c.id===l.controlId);
            amount = ctrl.mode === 'amount'
              ? ctrlState[ctrl.id]
              : (ctrl.basis === 'total' ? totalFlow : inflow) * (ctrlState[ctrl.id] / 100);
          } else if (l.rule === 'fixed') amount = l.baseValue;
          else { rest.push(l); continue; }
          committed += amount;
          linkFlow.set(l.id,amount);
        }
        if (committed > inflow && !close(committed,inflow)) {
          throw new RangeError(n.label+' 可用 '+formatAmount(inflow)+'，已指定 '+formatAmount(committed)+'，缺口 '+formatAmount(committed-inflow)+'。请调低分配值。');
        }
        const rem = Math.max(0,inflow-committed);
        if (!rest.length && !close(inflow,committed)) throw new RangeError(n.label+' 还有 '+formatAmount(rem)+' 未分配，请指定余额去向。');
        const weight = rest.reduce((s,l)=>s+l.baseValue,0);
        // Let the largest branch absorb floating-point addition dust instead
        // of subtracting a large neighbour from the total to obtain a speck.
        rest.sort((a,b)=>a.baseValue-b.baseValue);
        let allocated=0;
        rest.forEach((l,i)=>{
          const amount=rem===weight?l.baseValue:i===rest.length-1?rem-allocated:rem*(l.baseValue/weight);
          linkFlow.set(l.id,Math.max(0,amount));
          allocated += amount;
        });
        if (!close(outs.reduce((s,l)=>s+linkFlow.get(l.id),0),inflow)) throw Error(n.label+' 的输入和输出不守恒。');
        if (cfg.integer && outs.some(l=>!close(linkFlow.get(l.id), Math.round(linkFlow.get(l.id))))) {
          if(rest.length>1&&rest.length===outs.length&&rest.every(l=>l.baseValue===rest[0].baseValue)){
            throw new RangeError(formatAmount(rem)+' 不能平分成 '+rest.length+' 份，数量必须是整数。')
          }
          throw new RangeError(n.label+'分配后不是整数，不能拆开。');
        }

        // Accumulate into next column
        for (const l of outs) {
          const v = linkFlow.get(l.id);
          nodeFlow.set(l.target, nodeFlow.get(l.target) + v);
        }
      }
    }

    // 2. Compute world coordinates for nodes in each column (strictly proportional, centered in [Y_MIN, Y_MAX])
    const solvedNodes = [];
    const nodeMap = Object.create(null);
    const solvedColumns = [];

    for (let c = 0; c < colCount; c++) {
      const bucket = nodesByCol[c];
      const colTotal = bucket.reduce((s, n) => s + nodeFlow.get(n.id), 0);
      const totalBarHeight = colTotal * unitScale;
      const totalGapHeight = Math.max(0, bucket.length - 1) * gap;
      const stackHeight = totalBarHeight + totalGapHeight;
      let cursorTop = clamp(Y_MID + stackHeight * 0.5, Y_MIN, Y_MAX);

      const colNodeIds = [];
      for (let idx = 0; idx < bucket.length; idx++) {
        const n = bucket[idx];
        const value = nodeFlow.get(n.id);
        const height = value * unitScale;
        const yTop = cursorTop;
        const yBot = yTop - height;
        cursorTop = yBot - gap;

        const solvedNode = {
          id: n.id,
          col: n.col,
          order: n.order,
          label: n.label,
          short: n.short,
          category: n.category,
          note: n.note,
          value,
          share: value / totalFlow,
          x: colX[c],
          yBot,
          yTop,
          yMid: 0.5 * (yBot + yTop),
          height,
          radius: c === 0 ? 0.13 : 0.115,
          z: 0,
        };
        solvedNodes.push(solvedNode);
        nodeMap[n.id] = solvedNode;
        colNodeIds.push(n.id);
      }

      solvedColumns.push({
        index: c,
        id: columns[c].id,
        label: columns[c].label,
        subtitle: columns[c].subtitle,
        x: colX[c],
        total: colTotal,
        nodeIds: colNodeIds,
      });
    }

    // 3. Allocate non-crossing ordered ports on each node (top-down ordered by neighbor yMid)
    const outPortRect = new Map();
    const inPortRect = new Map();

    for (const sn of solvedNodes) {
      const outs = [...outLinksByNode.get(sn.id)].sort((a, b) => {
        const diff = nodeMap[b.target].yMid - nodeMap[a.target].yMid;
        return Math.abs(diff) > EPS ? diff : a.id.localeCompare(b.id);
      });
      let cursor = sn.yTop;
      for (const l of outs) {
        const h = linkFlow.get(l.id) * unitScale;
        outPortRect.set(l.id, { yBot: cursor - h, yTop: cursor });
        cursor -= h;
      }

      const ins = [...inLinksByNode.get(sn.id)].sort((a, b) => {
        const diff = nodeMap[b.source].yMid - nodeMap[a.source].yMid;
        return Math.abs(diff) > EPS ? diff : a.id.localeCompare(b.id);
      });
      cursor = sn.yTop;
      for (const l of ins) {
        const h = linkFlow.get(l.id) * unitScale;
        inPortRect.set(l.id, { yBot: cursor - h, yTop: cursor });
        cursor -= h;
      }
    }

    // 4. Construct preliminary link geometries
    const solvedLinks = links.map(l => {
      const src = nodeMap[l.source];
      const tgt = nodeMap[l.target];
      const p0 = outPortRect.get(l.id);
      const p1 = inPortRect.get(l.id);
      const value = linkFlow.get(l.id);
      const thicknessY = value * unitScale;
      return {
        id: l.id,
        source: l.source,
        target: l.target,
        sourceCol: l.sourceCol,
        targetCol: l.targetCol,
        category: l.category,
        controlId: l.controlId,
        note: l.note,
        value,
        share: value / totalFlow,
        x0: src.x,
        y0Bot: p0.yBot,
        y0Top: p0.yTop,
        y0Mid: 0.5 * (p0.yBot + p0.yTop),
        x1: tgt.x,
        y1Bot: p1.yBot,
        y1Top: p1.yTop,
        y1Mid: 0.5 * (p1.yBot + p1.yTop),
        thicknessY,
        thicknessZ: RIBBON_DEPTH_Z,
        zArc: 0,
        zLane: 0,
        isOverpass: false,
        isUnderpass: false,
        crossingIds: [],
        flowSpeed: clamp(0.55 + 0.9 * (value / totalFlow), 0.55, 1.45),
      };
    });

    // 5. Anti-intersection 3D overpass lane assignment per column span
    let crossingPairCount = 0;
    let minCrossingClearanceZ = Infinity;

    for (let c = 0; c < colCount - 1; c++) {
      const spanLinks = solvedLinks.filter(l => l.sourceCol === c && l.thicknessY > EPS);
      const conflicts = new Map(spanLinks.map(l => [l.id, []]));
      const crossingPairs = [];

      for (let i = 0; i < spanLinks.length; i++) {
        for (let j = i + 1; j < spanLinks.length; j++) {
          const a = spanLinks[i];
          const b = spanLinks[j];
          const res = analyzeSpanPair(a, b);
          if (res.crosses) {
            conflicts.get(a.id).push(b.id);
            conflicts.get(b.id).push(a.id);
            a.crossingIds.push(b.id);
            b.crossingIds.push(a.id);
            crossingPairs.push({ a, b, tCross: res.tCross });
            crossingPairCount += 1;
          }
        }
      }

      // Sort conflicting links by degree desc, then thicker flow first for prominent front arches
      const involved = spanLinks
        .filter(l => conflicts.get(l.id).length > 0)
        .sort((a, b) => {
          const degDiff = conflicts.get(b.id).length - conflicts.get(a.id).length;
          if (degDiff !== 0) return degDiff;
          return b.value - a.value;
        });

      const assignedLane = new Map();
      for (const link of involved) {
        const usedByNeighbors = new Set(
          conflicts.get(link.id).map(nid => assignedLane.get(nid)).filter(v => v !== undefined)
        );
        // Rising ribbons prefer +Z (forward architectural overpass), falling ribbons prefer -Z (rear underpass)
        const rising = link.y1Mid >= link.y0Mid;
        const candidates = rising
          ? [1, 2, -1, -2, 3, -3]
          : [-1, -2, 1, 2, -3, 3];
        let chosen = candidates[0];
        for (const cand of candidates) {
          if (!usedByNeighbors.has(cand)) {
            chosen = cand;
            break;
          }
        }
        assignedLane.set(link.id, chosen);
        link.zLane = chosen;
        link.zArc = laneToZArc(chosen);
      }

      // Clearance verification & adaptive arch boost across the full Y-overlap envelope (t = 0.05..0.95)
      for (let iter = 0; iter < 5; iter++) {
        let boosted = false;
        for (const pair of crossingPairs) {
          let worstArch = 1;
          let hasOverlap = false;
          for (let k = 1; k < 20; k++) {
            const t = k / 20;
            const s = t * t * (3 - 2 * t);
            const aBot = pair.a.y0Bot + (pair.a.y1Bot - pair.a.y0Bot) * s;
            const aTop = pair.a.y0Top + (pair.a.y1Top - pair.a.y0Top) * s;
            const bBot = pair.b.y0Bot + (pair.b.y1Bot - pair.b.y0Bot) * s;
            const bTop = pair.b.y0Top + (pair.b.y1Top - pair.b.y0Top) * s;
            if (Math.min(aTop, bTop) - Math.max(aBot, bBot) > -0.005) {
              hasOverlap = true;
              const arch = archProfile(t);
              if (arch < worstArch) worstArch = arch;
            }
          }
          if (!hasOverlap) worstArch = archProfile(pair.tCross);
          const effArch = Math.max(0.22, worstArch);
          const requiredCenterSep = 0.5 * (pair.a.thicknessZ + pair.b.thicknessZ) + MIN_CROSSING_AIR_GAP;
          const currentCenterSep = Math.abs(pair.a.zArc - pair.b.zArc) * effArch;
          if (currentCenterSep < requiredCenterSep) {
            const neededDeltaArc = (requiredCenterSep / effArch) - Math.abs(pair.a.zArc - pair.b.zArc) + 0.015;
            const upper = pair.a.zArc >= pair.b.zArc ? pair.a : pair.b;
            const lower = pair.a.zArc >= pair.b.zArc ? pair.b : pair.a;
            upper.zArc += neededDeltaArc * 0.55;
            lower.zArc -= neededDeltaArc * 0.45;
            boosted = true;
          }
        }
        if (!boosted) break;
      }

      for (const link of spanLinks) {
        link.zArc = Math.round(link.zArc * 10000) / 10000;
        link.isOverpass = link.zArc > EPS;
        link.isUnderpass = link.zArc < -EPS;
      }

      for (const pair of crossingPairs) {
        for (let k = 1; k < 20; k++) {
          const t = k / 20;
          const pA = sampleLinkPoint(pair.a, t);
          const pB = sampleLinkPoint(pair.b, t);
          if (Math.min(pA.yTop, pB.yTop) - Math.max(pA.yBot, pB.yBot) > 0) {
            const airGap = Math.abs(pA.z - pB.z) - 0.5 * (pair.a.thicknessZ + pair.b.thicknessZ);
            if (airGap < minCrossingClearanceZ) minCrossingClearanceZ = airGap;
          }
        }
      }
    }

    const linkMap = Object.fromEntries(solvedLinks.map(l => [l.id, l]));

    // 6. Compute world Z bounds and editorial summary KPIs
    let zMin = -RIBBON_DEPTH_Z * 0.5;
    let zMax = RIBBON_DEPTH_Z * 0.5;
    for (const l of solvedLinks) {
      zMin = Math.min(zMin, l.zArc - l.thicknessZ * 0.5);
      zMax = Math.max(zMax, l.zArc + l.thicknessZ * 0.5);
    }

    const lastColNodes = solvedNodes.filter(n => n.col === colCount - 1);
    const sumByCategory = (list, cat) =>
      list.filter(n => n.category === cat).reduce((s, n) => s + n.value, 0);

    const externalDrain = sumByCategory(lastColNodes, 'drain');
    const opsAmort = sumByCategory(lastColNodes, 'ops');
    const netProfit = sumByCategory(lastColNodes, 'profit');
    // A final balance is counted once. It is never the sum of all intermediate nodes.
    // Financial names remain for v1 API compatibility only; ordinary flow diagrams use outcomeValue.
    const financial = lastColNodes.some(n => n.category === 'profit');
    const grossMargin = financial ? opsAmort + netProfit : 0;
    const outcome = nodeMap[cfg.outcomeId];
    const outcomeValue = roundAmount(outcome.value);

    if (baseNetProfit === null) {
      baseNetProfit = netProfit;
    }

    return {
      totalFlow,
      unitScale,
      gap,
      bounds: {
        xMin: X_MIN,
        xMax: X_MAX,
        yMin: Y_MIN,
        yMax: Y_MAX,
        zMin: Math.round(zMin * 10000) / 10000,
        zMax: Math.round(zMax * 10000) / 10000,
      },
      controls: ctrlState,
      columns: solvedColumns,
      nodes: solvedNodes,
      nodeMap,
      links: solvedLinks,
      linkMap,
      summary: {
        totalFlow, financial, outcomeValue, outcomeLabel:outcome.label, outcomeShare:outcome.share,
        externalDrain: Math.round(externalDrain * 100) / 100,
        externalShare: externalDrain / totalFlow,
        opsAmort: Math.round(opsAmort * 100) / 100,
        opsShare: opsAmort / totalFlow,
        netProfit: Math.round(netProfit * 100) / 100,
        netProfitShare: netProfit / totalFlow,
        grossMargin: Math.round(grossMargin * 100) / 100,
        grossMarginShare: grossMargin / totalFlow,
        profitDelta: Math.round((netProfit - baseNetProfit) * 100) / 100,
        profitMultiple: baseNetProfit > EPS ? Math.round((netProfit / baseNetProfit) * 100) / 100 : 1,
        crossingCount: crossingPairCount,
        minCrossingClearanceZ: Number.isFinite(minCrossingClearanceZ)
          ? Math.round(minCrossingClearanceZ * 10000) / 10000
          : null,
      },
    };
  }

  const baseState = solve(defaultControls);
  if(!baseState.summary.crossingCount)viewAngles[1]={yaw:0,pitch:0,label:'追踪去向'};
  for (const l of links) {
    if(!close(l.baseValue,baseState.linkMap[l.id].value)) throw Error('基准金额与初始比例或分配规则不一致：'+l.id);
  }
  for (const p of cfg.presets) solve(p.values);
  // A set of connected paths is not a provenance record. Only report attributed amounts
  // where the network determines them. Through an unknown split after a merge: show bounds.
  // Attribute only what the aggregate flow table permits. Each orientation is a
  // small capacitated DAG with the selected branch as source. For edge e=(u,v):
  //   max marked on e = min(cap(e), max flow to u, marked quantity)
  //   min marked on e = marked quantity - max flow to exits with e removed.
  // An assignment can always be extended beyond the probed node because each
  // downstream node has exactly as much outgoing capacity as incoming capacity.
  // This handles merge → split → re-merge without adding incompatible extrema.
  function tracedAmounts(st, anchorNodeId, anchorLinkId) {
    // Node attribution is a separate max-flow query. The extrema of
    // individual incoming edges are not generally attainable together.
    const byStation=Object.create(null);
    const amounts=Object.create(null);
    const anchor=anchorLinkId ? st.linkMap[anchorLinkId] : null;
    if(anchor)amounts[anchor.id]={min:anchor.value,max:anchor.value,total:anchor.value};
    const index=new Map(st.nodes.map((n,i)=>[n.id,i]));
    const sink=st.nodes.length, size=sink+1;
    for (const reverse of [true,false]) {
      const root=anchor ? (reverse?anchor.source:anchor.target) : anchorNodeId;
      const start=index.get(root), qty=anchor?anchor.value:st.nodeMap[root].value;
      const reached=new Set([root]), arcs=[];
      for(let i=0;i<colCount;i++) {
        for(const n of nodesByCol[reverse?colCount-1-i:i]) {
          if(!reached.has(n.id))continue;
          for(const raw of (reverse?inLinksByNode:outLinksByNode).get(n.id)) {
            const l=st.linkMap[raw.id], next=reverse?l.source:l.target;
            reached.add(next);
            arcs.push({from:index.get(n.id),to:index.get(next),link:l});
          }
        }
      }
      byStation[root]={min:roundAmount(qty),max:roundAmount(qty),total:roundAmount(st.nodeMap[root].value)};
      if(!arcs.length)continue;
      const capacity=new Float64Array(size*size);
      for(const {from,to,link} of arcs) capacity[from*size+to]+=link.value;
      const outlets=nodesByCol[reverse?0:colCount-1];
      for(const n of outlets)capacity[index.get(n.id)*size+sink]=qty;
      const residual=new Float64Array(capacity.length), parent=new Int32Array(size), queue=new Int32Array(size);
      function deliver(target,skip,without=-1) {
        if(target===start)return qty;
        residual.set(capacity);
        if(skip)residual[skip.from*size+skip.to]-=skip.link.value;
        if(without>=0)for(let k=0;k<size;k++)residual[k*size+without]=0;
        let sent=0;
        while(sent<qty && !close(sent,qty)) {
          parent.fill(-1);
          parent[start]=start;
          queue[0]=start;
          let tail=1;
          for(let head=0;head<tail && parent[target]===-1;head++){
            const u=queue[head];
            for(let v=0;v<size;v++) {
              if(parent[v]!==-1 || residual[u*size+v]<=0)continue;
              parent[v]=u; queue[tail++]=v;
            }
          }
          if(parent[target]===-1)break;
          let aug=qty-sent;
          for(let v=target;v!==start;v=parent[v])aug=Math.min(aug,residual[parent[v]*size+v]);
          for(let v=target;v!==start;v=parent[v]){
            const u=parent[v];
            residual[u*size+v]-=aug;
            residual[v*size+u]+=aug;
          }
          sent+=aug;
        }
        return sent;
      }
      const reachable=new Map();
      for(const id of reached){
        if(id===root)continue;
        const idx=index.get(id),total=st.nodeMap[id].value;
        const high=Math.min(total,deliver(idx));
        const lower=Math.max(0,qty-deliver(sink,null,idx));
        const low=Math.abs(high-lower)<=qty*Number.EPSILON*64?high:Math.min(high,lower);
        reachable.set(idx,high);
        byStation[id]={min:roundAmount(low),max:roundAmount(high),total:roundAmount(total)};
      }
      for(const arc of arcs) {
        const {from,link}=arc;
        if(!reachable.has(from))reachable.set(from,deliver(from));
        const max=Math.min(link.value,reachable.get(from));
        const lower=Math.max(0,qty-deliver(sink,arc));
        const min=Math.abs(max-lower)<=qty*Number.EPSILON*64?max:Math.min(max,lower);
        amounts[link.id]={min:roundAmount(min),max:roundAmount(max),total:roundAmount(link.value)};
      }
    }
    return {attribution:amounts,byStation};
  }

  /**
   * Trace the full directed upstream + downstream causal chain for a nodeId, linkId, or preset ('profit' / 'drain' / 'ops').
   */
  function getConnectedChain(selection, state = baseState) {
    const st = state || baseState;
    if (selection == null || selection === '' || selection === 'all') {
      return {
        kind: 'all',
        id: 'all',
        nodeIds: new Set(st.nodes.map(n => n.id)),
        linkIds: new Set(st.links.map(l => l.id)),
        totalFlow: st.totalFlow,
        share: 1,
        label: '全景分流',
        category: 'source',
        note: cfg.context,
      };
    }

    let rawId = selection;
    if (typeof selection === 'object') {
      rawId = selection.preset || selection.id || selection.nodeId || selection.linkId || '';
    }
    const key = String(rawId).trim();
    if (!safeId(key)) return null;

    // 1. Named focus preset ('profit' / 'drain' / 'ops')
    let presetMeta = null;
    let targetNodeId = null;
    let targetLinkId = null;

    if (focusPresets[key]) {
      presetMeta = focusPresets[key];
      targetNodeId = presetMeta.targetNodeId;
    } else if (st.nodeMap[key]) {
      targetNodeId = key;
    } else if (st.linkMap[key]) {
      targetLinkId = key;
    } else if (key === 'profit' || key === 'drain' || key === 'ops') {
      // Fallback by final-column category if brief omitted explicit focusPresets
      const match = st.nodes.find(n => n.col === colCount - 1 && n.category === key);
      if (!match) return null;
      targetNodeId = match.id;
    } else {
      return null;
    }

    const nodeIds = new Set();
    const linkIds = new Set();

    const walkUpstream = startNodeId => {
      const stack = [startNodeId];
      while (stack.length > 0) {
        const cur = stack.pop();
        nodeIds.add(cur);
        for (const l of inLinksByNode.get(cur) || []) {
          if (!linkIds.has(l.id)) {
            linkIds.add(l.id);
            stack.push(l.source);
          }
        }
      }
    };

    const walkDownstream = startNodeId => {
      const stack = [startNodeId];
      while (stack.length > 0) {
        const cur = stack.pop();
        nodeIds.add(cur);
        for (const l of outLinksByNode.get(cur) || []) {
          if (!linkIds.has(l.id)) {
            linkIds.add(l.id);
            stack.push(l.target);
          }
        }
      }
    };

    if (targetNodeId) {
      walkUpstream(targetNodeId);
      walkDownstream(targetNodeId);
      const node = st.nodeMap[targetNodeId];
      return {
        kind: presetMeta ? 'preset' : 'node',
        id: presetMeta ? presetMeta.id : node.id,
        anchorNodeId: node.id,
        ...tracedAmounts(st,node.id,null),
        nodeIds,
        linkIds,
        totalFlow: roundAmount(node.value),
        share: node.share,
        label: presetMeta ? presetMeta.label : node.label,
        category: node.category,
        note: presetMeta ? presetMeta.summary : node.note,
      };
    }

    // Link selection
    const link = st.linkMap[targetLinkId];
    linkIds.add(link.id);
    walkUpstream(link.source);
    walkDownstream(link.target);
    const src = st.nodeMap[link.source];
    const tgt = st.nodeMap[link.target];
    return {
      kind: 'link',
      id: link.id,
      anchorLinkId: link.id,
      ...tracedAmounts(st,null,link.id),
      nodeIds,
      linkIds,
      totalFlow: roundAmount(link.value),
      share: link.share,
      label: `${src.short} → ${tgt.short}`,
      category: link.category,
      note: link.note || tgt.note,
    };
  }

  function traceBands(ch,st=baseState){
    const result=Object.create(null),rows=ch?.attribution;
    if(!rows)return result;
    const near=close;
    const span=(from,to)=>[clamp(from,0,1),clamp(to,0,1)];
    for(const l of st.links){
      const r=rows[l.id];
      if(!r||r.max<=0||!(l.value>0))continue;
      const solid=clamp(r.min/l.value,0,1),possible=clamp(r.max/l.value,solid,1);
      result[l.id]={kind:!near(r.min,r.max)?'range':near(l.value,r.max)?'full':'part',
        share:solid,possible,start:0,end:solid};
    }
    // For a known merge, the selected portion continues at its existing
    // height. In the reverse direction use the position at the outgoing
    // port. No vertical or depth offset is added to any ribbon.
    const side=(nodeId,previous)=>st.links.filter(q=>(previous?q.target:q.source)===nodeId&&q.value>0);
    for(const reverse of [false,true]){
      const links=st.links.slice().sort((a,b)=>(reverse?-1:1)*(a.sourceCol-b.sourceCol));
      for(const l of links){
        const part=result[l.id];if(part?.kind!=='part')continue;
        const merge=reverse?l.target:l.source;
        if(!near(st.nodeMap[merge].value,l.value))continue;
        const pieces=side(merge,!reverse).filter(a=>result[a.id]&&result[a.id].kind!=='range');
        if(pieces.length!==1)continue;
        const q=pieces[0],other=result[q.id];
        if(!near(q.value*other.share,l.value*part.share))continue;
        const lo=((reverse?q.y0Bot:q.y1Bot)+q.thicknessY*other.start-
          (reverse?l.y1Bot:l.y0Bot))/l.thicknessY;
        [part.start,part.end]=span(lo,lo+part.share);
      }
    }
    return result
  }
  return {
    ...cfg,
    defaultControls, formatAmount, viewAngles,traceBands,
    baseState,
    solve,
    getConnectedChain,
    sampleLinkPoint,
    archProfile,
  };
}

if (typeof globalThis !== 'undefined') {
  globalThis.WinterSankeyModel = { buildModel, sampleLinkPoint, archProfile };
}
