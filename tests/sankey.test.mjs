import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildModel, sampleLinkPoint } from '../skills/winter-deck/runtime/sankey/model.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EX = path.resolve(HERE, '../skills/winter-deck/examples');
const SANKEY_SCRIPT = path.resolve(HERE, '../skills/winter-deck/scripts/sankey.mjs');

function loadBrief() {
  return JSON.parse(fs.readFileSync(path.join(EX, 'sankey-a.json'), 'utf8'));
}

function assertStrictlyConserved(state, expectedTotal = 100) {
  for (const col of state.columns) {
    assert.ok(
      Math.abs(col.total - expectedTotal) < 1e-6,
      `第 ${col.index + 1} 列（${col.label}）总额 ${col.total} 必须等于 ${expectedTotal}`,
    );
  }
  const colCount = state.columns.length;
  for (const node of state.nodes) {
    if (node.col > 0) {
      const inSum = state.links
        .filter(l => l.target === node.id)
        .reduce((s, l) => s + l.value, 0);
      assert.ok(
        Math.abs(inSum - node.value) < 1e-6,
        `节点 ${node.id} 流入 ${inSum} 必须等于节点值 ${node.value}`,
      );
    }
    if (node.col < colCount - 1) {
      const outSum = state.links
        .filter(l => l.source === node.id)
        .reduce((s, l) => s + l.value, 0);
      assert.ok(
        Math.abs(outSum - node.value) < 1e-6,
        `节点 ${node.id} 流出 ${outSum} 必须等于节点值 ${node.value}`,
      );
    }
  }
}

test('基准态 sankey-a.json 全链路守恒、坐标边界精确且挂载 globalThis.WinterSankeyModel', () => {
  assert.equal(typeof globalThis.WinterSankeyModel?.buildModel, 'function');

  const model = buildModel(loadBrief());
  const st = model.baseState;

  assert.equal(st.columns.length, 4);
  assert.equal(st.totalFlow, 100);
  assertStrictlyConserved(st, 100);

  assert.equal(st.summary.externalDrain, 78);
  assert.equal(st.summary.opsAmort, 17);
  assert.equal(st.summary.netProfit, 5);
  assert.equal(st.summary.grossMargin, 22);
  assert.equal(st.summary.profitDelta, 0);
  assert.equal(st.summary.profitMultiple, 1);

  // World X spans [-2.95, 2.95]
  assert.ok(Math.abs(st.columns[0].x - -2.95) < 1e-6);
  assert.ok(Math.abs(st.columns[3].x - 2.95) < 1e-6);

  // Every node strictly within [0.06, 2.45] with positive breathing gaps
  for (const col of st.columns) {
    const colNodes = col.nodeIds.map(id => st.nodeMap[id]);
    for (let i = 0; i < colNodes.length; i++) {
      const n = colNodes[i];
      assert.ok(n.yBot >= 0.06 - 1e-6, `${n.id} yBot=${n.yBot} 低于 0.06`);
      assert.ok(n.yTop <= 2.45 + 1e-6, `${n.id} yTop=${n.yTop} 高于 2.45`);
      assert.ok(Math.abs((n.yTop - n.yBot) - n.value * st.unitScale) < 1e-6);
      if (i > 0) {
        const gap = colNodes[i - 1].yBot - n.yTop;
        assert.ok(gap > 0.04, `同列相邻节点 ${colNodes[i - 1].id} 与 ${n.id} 必须保留呼吸缝隙`);
      }
    }
  }

  // Every link keeps constant vertical cross-section height from start to end
  for (const link of st.links) {
    const h0 = link.y0Top - link.y0Bot;
    const h1 = link.y1Top - link.y1Bot;
    assert.ok(Math.abs(h0 - h1) < 1e-6, `缎带 ${link.id} 两端高度应严格一致`);
    assert.ok(Math.abs(h0 - link.thicknessY) < 1e-6);
  }
});

test('三项比例改动时固定成本不变，节省值等于结余增量', () => {
  const model = buildModel(loadBrief());

  // 绕过商店直充：storeFee 30 -> 5 (+25 net profit)
  const webDirect = model.solve({ storeFee: 5, aiCost: 26, cac: 22 });
  assertStrictlyConserved(webDirect, 100);
  assert.equal(webDirect.summary.externalDrain, 53);
  assert.equal(webDirect.summary.grossMargin, 47);
  assert.equal(webDirect.summary.opsAmort, 17);
  assert.equal(webDirect.summary.netProfit, 30);
  assert.equal(webDirect.summary.profitDelta, 25);
  assert.equal(webDirect.summary.profitMultiple, 6);

  // 模型蒸馏降本：aiCost 26 -> 8 (+18 net profit)
  const distill = model.solve({ storeFee: 30, aiCost: 8, cac: 22 });
  assertStrictlyConserved(distill, 100);
  assert.equal(distill.summary.netProfit, 23);
  assert.equal(distill.summary.externalDrain, 60);

  // 组合降本：storeFee 5 + aiCost 8 -> 净利 ¥48（突破 ¥40+）
  const combo = model.solve({ storeFee: 5, aiCost: 8, cac: 22 });
  assertStrictlyConserved(combo, 100);
  assert.equal(combo.summary.netProfit, 48);
  assert.ok(combo.summary.netProfit >= 40);

  // 三项各取下限：storeFee 5 + aiCost 8 + cac 10 -> 净利 ¥60
  const maxOpt = model.solve({ storeFee: 5, aiCost: 8, cac: 10 });
  assertStrictlyConserved(maxOpt, 100);
  assert.equal(maxOpt.summary.externalDrain, 23);
  assert.equal(maxOpt.summary.grossMargin, 77);
  assert.equal(maxOpt.summary.netProfit, 60);

  // 越界输入自动钳位并保持守恒
  const clamped = model.solve({ storeFee: -10, aiCost: 999, cac: 0 });
  assertStrictlyConserved(clamped, 100);
  assert.equal(clamped.controls.storeFee, 5);
  assert.equal(clamped.controls.aiCost, 26);
  assert.equal(clamped.controls.cac, 10);
  assert.equal(clamped.summary.netProfit, 42);
});

test('历史交错顺序：27 种试算下，带子在采样位置都保持分离', () => {
  // Keep testing the older, unsimplified topology without forcing crossings on new presentations.
  const original=loadBrief();
  const order=['user_pay','store_fee','ai_compute','gross_margin','cac_ads','ext_platform','rd_eng','ext_growth','ops_base','profit_pre','final_external','final_ops','final_profit'];
  for (const n of original.nodes) n.order=order.indexOf(n.id);
  const model = buildModel(original);
  const st0 = model.baseState;

  // Verify the intended architectural overpass bridges exist at baseline
  assert.ok(st0.summary.crossingCount >= 3, '应至少形成 3 处立体立交交叉');
  assert.ok(st0.linkMap.cac_to_growth.zArc > 0.3, '买量上行主桥应朝 +Z 上跨');
  assert.ok(st0.linkMap.gross_to_ops.zArc < -0.25, '运维下穿支流应朝 -Z 下穿');
  assert.ok(st0.linkMap.gross_to_profit.zArc < -0.25, '净利下穿支流应朝 -Z 下穿');
  assert.ok(st0.linkMap.ext_growth_to_final.zArc > 0.3, '外部买量合流桥应朝 +Z 上跨');
  assert.ok(st0.linkMap.rd_to_final.zArc < -0.25, '研发合流支流应朝 -Z 下穿');
  assert.ok(st0.summary.minCrossingClearanceZ >= 0.18, '立交交叉点最小 Z 净空应 >= 0.18');

  // Sweep 3x3x3 parameter cube and verify 3D collision-freedom along all sampled t in [0.05, 0.95]
  const storeVals = [5, 18, 30];
  const aiVals = [8, 17, 26];
  const cacVals = [10, 16, 22];

  for (const storeFee of storeVals) {
    for (const aiCost of aiVals) {
      for (const cac of cacVals) {
        const st = model.solve({ storeFee, aiCost, cac });
        assertStrictlyConserved(st, 100);
        assert.ok(
          st.summary.minCrossingClearanceZ >= 0.17,
          `(${storeFee},${aiCost},${cac}) 处立交净空不足: ${st.summary.minCrossingClearanceZ}`,
        );

        // Brute-force 3D envelope collision check between every pair of non-adjacent links in the same span
        for (let c = 0; c < st.columns.length - 1; c++) {
          const span = st.links.filter(l => l.sourceCol === c);
          for (let i = 0; i < span.length; i++) {
            for (let j = i + 1; j < span.length; j++) {
              const a = span[i];
              const b = span[j];
              if (a.source === b.source || a.target === b.target) continue;
              for (let k = 1; k < 20; k++) {
                const t = k / 20;
                const pA = sampleLinkPoint(a, t);
                const pB = sampleLinkPoint(b, t);
                const yOverlap = Math.min(pA.yTop, pB.yTop) - Math.max(pA.yBot, pB.yBot);
                if (yOverlap > 0) {
                  const zGap = Math.abs(pA.z - pB.z) - 0.5 * (a.thicknessZ + b.thicknessZ);
                  assert.ok(
                    zGap > 0.08,
                    `发现 3D 穿模！(${storeFee},${aiCost},${cac}) ${a.id} 与 ${b.id} 在 t=${t} 处 zGap=${zGap}`,
                  );
                }
              }
            }
          }
        }
      }
    }
  }
});

test('getConnectedChain 准确返回预设、节点、连线的上下游因果连通集', () => {
  const model = buildModel(loadBrief());

  const profitChain = model.getConnectedChain('profit');
  assert.equal(profitChain.totalFlow, 5);
  assert.deepEqual(
    [...profitChain.nodeIds].sort(),
    ['final_profit', 'gross_margin', 'profit_pre', 'user_pay'],
  );
  assert.deepEqual(
    [...profitChain.linkIds].sort(),
    ['gross_to_profit', 'pay_to_gross', 'profit_to_final'],
  );

  // Live state propagation into chain totalFlow
  const optState = model.solve({ storeFee: 5, aiCost: 8, cac: 22 });
  const optProfitChain = model.getConnectedChain('profit', optState);
  assert.equal(optProfitChain.totalFlow, 48);

  const drainChain = model.getConnectedChain('drain');
  assert.equal(drainChain.totalFlow, 78);
  assert.ok(drainChain.nodeIds.has('store_fee'));
  assert.ok(drainChain.nodeIds.has('ai_compute'));
  assert.ok(drainChain.nodeIds.has('cac_ads'));
  assert.ok(drainChain.nodeIds.has('final_external'));
  assert.ok(!drainChain.nodeIds.has('gross_margin'));
  assert.ok(!drainChain.nodeIds.has('final_profit'));

  // Arbitrary node selection traces both upstream & downstream
  const aiChain = model.getConnectedChain('ai_compute');
  assert.equal(aiChain.totalFlow, 26);
  assert.deepEqual(
    [...aiChain.nodeIds].sort(),
    ['ai_compute', 'ext_platform', 'final_external', 'user_pay'],
  );
  assert.deepEqual(
    [...aiChain.linkIds].sort(),
    ['ai_to_ext', 'ext_plat_to_final', 'pay_to_ai'],
  );

  // Arbitrary link selection traces upstream of source + downstream of target
  const linkChain = model.getConnectedChain('cac_to_growth');
  assert.equal(linkChain.totalFlow, 22);
  assert.deepEqual(
    [...linkChain.nodeIds].sort(),
    ['cac_ads', 'ext_growth', 'final_external', 'user_pay'],
  );
  assert.deepEqual(
    [...linkChain.linkIds].sort(),
    ['cac_to_growth', 'ext_growth_to_final', 'pay_to_cac'],
  );

  // Reset / all selection returns full graph
  const allChain = model.getConnectedChain('all');
  assert.equal(allChain.kind, 'all');
  assert.equal(allChain.nodeIds.size, model.nodes.length);
  assert.equal(allChain.linkIds.size, model.links.length);
});

test('严格拒收格式错误、流量不守恒、跨列跳连或重复 ID 的非法简报', () => {
  const badFormat = loadBrief();
  badFormat.format = 'winter-sankey/v99';
  assert.throws(() => buildModel(badFormat), /winter-sankey\/v1/);

  const badSum = loadBrief();
  badSum.links[0].value = 40; // Breaks col 0->1 conservation (110 != 100)
  assert.throws(() => buildModel(badSum), /流量不守恒/);

  const badNodeBalance = loadBrief();
  badNodeBalance.links.find(l => l.id === 'store_to_ext').value = 25;
  badNodeBalance.links.find(l => l.id === 'ai_to_ext').value = 31;
  assert.throws(() => buildModel(badNodeBalance), /流量不守恒/);

  const badSkip = loadBrief();
  badSkip.links[0].target = 'ext_platform'; // col 0 -> col 2 forbidden
  assert.throws(() => buildModel(badSkip), /相邻列/);

  const dupNode = loadBrief();
  dupNode.nodes[1].id = dupNode.nodes[0].id;
  assert.throws(() => buildModel(dupNode), /重复/);

  const badCtrl = loadBrief();
  badCtrl.controls[0].min = 40;
  assert.throws(() => buildModel(badCtrl), /范围非法/);
});

test('离线构建 WebGL2 3D 立交桑基缎带单文件 HTML 确定性输出且零外部依赖', async t => {
  if (!fs.existsSync(SANKEY_SCRIPT)) {
    t.skip('等待 interaction-dev 完成 scripts/sankey.mjs 后自动启用离线构建验证');
    return;
  }
  const { renderOffline } = await import(pathToFileURL(SANKEY_SCRIPT).href);
  const brief = loadBrief();
  const r1 = renderOffline(brief);
  const r2 = renderOffline(brief);
  assert.equal(r1.html, r2.html);
  assert.ok(r1.html.includes('WinterSankeyModel'));
  assert.ok(r1.html.includes('WinterSankeyScene'));
  assert.ok(r1.html.includes('webgl2'));
  assert.ok(!/https?:\/\/[^\s"'<>]+\.(js|css)/i.test(r1.html), '禁止引入外部 JS/CSS CDN');
});

const second = () => JSON.parse(fs.readFileSync(path.join(EX,'sankey-b.json'),'utf8'));

test('同费率、总价翻倍：30% × 200 = 60，最终结余 10；开工时不制造立交', () => {
  const a = loadBrief();
  assert.equal(buildModel(a).baseState.summary.crossingCount, 0);
  a.totalFlow=200;
  for (const l of a.links) l.value*=2;
  const m=buildModel(a), f=m.baseState;
  assertStrictlyConserved(f,200);
  assert.equal(f.linkMap.pay_to_store.value,60);
  assert.equal(f.linkMap.pay_to_ai.value,52);
  assert.equal(f.summary.externalDrain,156);
  assert.equal(f.summary.opsAmort,34);
  assert.equal(f.summary.netProfit,10);
  assert.equal(m.solve({storeFee:5}).summary.netProfit,60);
  a.controls[0].default=29;
  assert.throws(()=>buildModel(a),/基准金额/);
});

test('资金不足必须明示缺口；不减固定成本、制造额外资金或悄悄改写百分比', () => {
  const b=loadBrief();b.controls[1].max=60;
  const model=buildModel(b);
  assert.throws(()=>model.solve({aiCost:45}),/缺口 ¥14/);
  assert.equal(model.baseState.linkMap.gross_to_rd.value,11);
  assert.equal(model.baseState.linkMap.gross_to_ops.value,6);
  const zero=model.solve({aiCost:31});
  assert.equal(zero.summary.netProfit,0);
  assertStrictlyConserved(zero);
});

test('合流追踪：26 是所选分支，56 是干道；比例分配若未标原始路径则只给结构可证的界限', () => {
  const m=buildModel(loadBrief());
  const ai=m.getConnectedChain('ai_compute');
  assert.deepEqual(ai.attribution.ext_plat_to_final,{min:26,max:26,total:56});
  const changed=m.solve({aiCost:8});
  assert.deepEqual(m.getConnectedChain('ai_compute',changed).attribution.ext_plat_to_final,{min:8,max:8,total:38});
  const mix={format:'winter-sankey/v1',title:'合流后重新分拣',unit:'件',totalFlow:120,source:'独立反例',columns:[{label:'到货'},{label:'仓库'},{label:'去向'}],
    nodes:[{id:'A',col:0,label:'来货甲'},{id:'B',col:0,label:'来货乙'},{id:'mix',col:1,label:'仓'},{id:'C',col:2,label:'丙'},{id:'D',col:2,label:'丁'}],
    links:[{id:'a',source:'A',target:'mix',value:95},{id:'b',source:'B',target:'mix',value:25},{id:'c',source:'mix',target:'C',value:70},{id:'d',source:'mix',target:'D',value:50}]};
  const n=buildModel(mix);
  assert.deepEqual(n.getConnectedChain('A').attribution.c,{min:45,max:70,total:70});
  assert.deepEqual(n.getConnectedChain('D').attribution.a,{min:25,max:50,total:95});
  assert.equal(n.getConnectedChain('profit'),null);
  assert.equal(n.baseState.summary.outcomeValue,70);
  assert.equal(n.formatAmount(120),'120件');
});

test('不同拓扑的 240 件工单：保持日期顺序、相同原始流量，侧视分辨前后而非人为抬高', () => {
  const b=second(),m=buildModel(b);
  assert.equal(m.colCount,3);
  assert.equal(m.controls.length,1);
  assert.equal(m.formatAmount(60),'60件');
  assert.ok(m.baseState.summary.crossingCount > 0);
  assert.equal(m.getConnectedChain('profit'),null);
  assert.deepEqual(m.getConnectedChain('m_f').attribution.f_a,{min:30,max:30,total:60});
  for (let v=10;v<=45;v++) {
    const st=m.solve({advance:v});
    assertStrictlyConserved(st,240);
    assert.equal(st.summary.outcomeValue,80-v);
    assert.equal(st.linkMap.m_f.value,50-v);
    assert.equal(st.linkMap.m_t.value,v);
    assert.ok(st.summary.minCrossingClearanceZ>.09,'真实日期顺序的前后错层不应穿模');
  }
  assert.throws(()=>m.solve({advance:20.5}), /整数/);
  const a=m.baseState.linkMap.m_f, c=m.baseState.linkMap.t_t;
  const ydiff=t=>sampleLinkPoint(a,t).yMid-sampleLinkPoint(c,t).yMid;
  assert.ok(ydiff(0)*ydiff(1)<0);
  let lo=0,hi=1;
  for(let i=0;i<48;i++){
    let mid=(lo+hi)/2;
    if (ydiff(lo)*ydiff(mid)<=0)hi=mid;else lo=mid;
  }
  const p=sampleLinkPoint(a,lo),q=sampleLinkPoint(c,lo);
  assert.ok(Math.abs(p.yMid-q.yMid)<1e-9);
  const dyAtCamera=({yaw,pitch})=>Math.abs(Math.sin(yaw*Math.PI/180)*(p.z-q.z));
  assert.equal(dyAtCamera(m.viewAngles[0]),0);
  assert.ok(dyAtCamera(m.viewAngles[1])>.24);
  assert.equal(dyAtCamera(m.viewAngles[2]),0);
});

test('百分比可相对于节点而非总量，拒绝错误基数、重名、不闭合规则、缺来源',()=>{
  const b=second();
  b.integer=false;
  b.controls[0]={...b.controls[0],mode:'rate',unit:'%',basis:'inflow'};
  const m=buildModel(b);assert.equal(m.solve({advance:40}).linkMap.m_t.value,40);
  b.controls[0].basis='total';assert.throws(()=>buildModel(b),/基准金额/);
  b.controls[0].basis='bogus';assert.throws(()=>buildModel(b),/基数/);
  for(const [edit,err] of [[x=>x.links[0].id=x.nodes[0].id,/重名/],[x=>x.links[0].rule='passthrough',/余量/],[x=>x.source='',/来源/],[x=>x.defaultFocus='unknown',/追踪/]]) {
    const b=second();edit(b);assert.throws(()=>buildModel(b),err);
  }
});

test('已知的合流再拆分：单条分拣去向不确定，重新汇成一支后必须恢复可证的精确数量',()=>{
  const cols=[['red','blue'],['mix'],['left','right'],['back'],['ship']];
  const table=[['red','mix',4],['blue','mix',6],['mix','left',5],['mix','right',5],
    ['left','back',5],['right','back',5],['back','ship',10]];
  const brief={format:'winter-sankey/v1',title:'分拣后重聚',source:'整数颗粒枚举',unit:'件',integer:true,totalFlow:10,
    columns:cols.map((_,i)=>({label:'站'+i})),nodes:cols.flatMap((ids,col)=>ids.map(id=>({id,col,label:id}))),
    links:table.map(([source,target,value],i)=>({source,target,value,id:'e'+i}))};
  const m=buildModel(brief);
  for(const [key,count] of [['red',4],['blue',6]]){
    const {attribution}=m.getConnectedChain(key);
    const possible=[];
    for(let left=0;left<=5;left++)if(count-left>=0&&count-left<=5)possible.push(left);
    for(const id of ['e2','e3','e4','e5']){
      assert.deepEqual(attribution[id],{min:Math.min(...possible),max:Math.max(...possible),total:5});
    }
    assert.deepEqual(attribution.e6,{min:count,max:count,total:10});
  }
});

test('同一条已合并的带只标所选的份额，并与相邻分口对齐',()=>{
  for(const [example,edge,quantity,total,from] of [['a','ext_plat_to_final',26,56,0],['b','f_a',30,60,.5],['visits','field_door',24,68,1-24/68],['training','allot_learn',60,200,.7]]){
    const m=buildModel(JSON.parse(fs.readFileSync(path.join(EX,'sankey-'+example+'.json'),'utf8')));
    const ch=m.getConnectedChain(m.defaultFocus),l=m.traceBands(ch)[edge];
    assert.equal(m.baseState.linkMap[edge].value,total);
    assert.equal(l.kind,'part');assert(Math.abs(l.start-from)<1e-9);
    assert(Math.abs((l.end-l.start)*total-quantity)<1e-9);
    if(example==='a')assert.equal(m.viewAngles[1].pitch,0)
  }
});

test('混放物料：按站求东区下限，画实 25，余 25 只能标可能',()=>{
  const model=buildModel(JSON.parse(fs.readFileSync(path.join(EX,'sankey-supplies.json'),'utf8')));
  const east=model.getConnectedChain('east'),later=model.getConnectedChain('later');
  assert.deepEqual(east.byStation.later,{min:25,max:50,total:50});
  assert.deepEqual(later.byStation.east,{min:25,max:50,total:95});
  assert.deepEqual(later.byStation.west,{min:0,max:25,total:25});
  const band=model.traceBands(east).store_later;
  assert.equal(band.kind,'range');assert.equal(band.end,.5);assert.equal(band.possible,1)
});

test('数量很小时仍须守恒，不把末项舍成零或解释成确定的另一支',()=>{
  for(const scale of [1,.001,.000001]){
    const b={format:'winter-sankey/v1',title:'留样',source:'模拟调拨',unit:'吨',totalFlow:.012*scale,
      columns:['进','分','出'].map(label=>({label})),nodes:[['a'],['b','c'],['d','e']].flatMap((ids,col)=>ids.map(id=>({col,id,label:id}))),
      links:[['a','b',.011999],['a','c',1e-6],['b','d',.011999],['c','e',1e-6]].map(([source,target,n])=>({id:source+'_'+target,source,target,value:n*scale,rule:'passthrough'}))};
    const m=buildModel(b),e=m.getConnectedChain('c');
    assert.equal(e.byStation.e.min,1e-6*scale);assert.equal(m.traceBands(e).c_e.kind,'full');
    assert.notEqual(m.formatAmount(e.totalFlow),'0吨');
    b.links.at(-1).value=0;assert.throws(()=>buildModel(b))
  }
});
