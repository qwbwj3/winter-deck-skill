import test from'node:test';import assert from'node:assert/strict';import fs from'node:fs';import path from'node:path';import os from'node:os';import{fileURLToPath}from'node:url';
import{makeRedFold,buildRedFold}from'../skills/winter-deck/scripts/red-fold.mjs';
const repo=fileURLToPath(new URL('../',import.meta.url)),fixtures=path.join(repo,'skills/winter-deck/examples/red-fold-11'),src=n=>path.join(fixtures,n+'.json'),brief=n=>JSON.parse(fs.readFileSync(src(n))),tmp=fn=>{const base=fs.mkdtempSync(path.join(os.tmpdir(),'winter-red11-test-'));try{return fn(base)}finally{fs.rmSync(base,{recursive:true,force:true})}};
for(const name of ['brief','holdout'])test(name+': all eleven compositions and transitions follow the input',()=>{const b=brief(name),{board,show}=makeRedFold(b);assert.equal(board.pages.length,11);assert.equal(show.pages.reduce((s,x)=>s+x.steps.length,0),22);assert.deepEqual(show.cuts.map(c=>c.type),['unfold','carry','carry','carry','count','cut','carry','cut','carry','carry']);assert.equal(show.pages[0].layouts[0].units,b.lead.span.units);const ids=b.lead.records.filter(x=>x.group===b.lead.focusGroup).map(x=>x.id);assert.deepEqual([...show.cuts[4].units.map(x=>x.id)].sort(),[...ids].sort());assert.equal(ids.length,2);for(const[name,i]of [['02',1],['03',2],['04',3],['07',6],['09',8],['10',9]]){assert.equal(board.cuts[i].from,name);assert.ok(board.cuts[i].mid?.nodes?.length)}const checks=buildRedFold(src(name),null,{check:true});assert.deepEqual([checks.pages,checks.steps,checks.cuts],[11,22,10]);});
test('bad units, duplicate source IDs, unrepresentable record sets or missing fields fail explicitly',()=>{for(const change of [b=>b.lead.span.units=1,b=>b.lead.records[1].id=b.lead.records[0].id,b=>b.lead.records.pop(),b=>delete b.tail.practice,b=>b.version=9]){const b=brief('brief');change(b);assert.throws(()=>makeRedFold(b));}});
test('downloadable presentation is built from the published brief; edited output is not replaced',()=>tmp(t=>{const dir=path.join(t,'out'),s=buildRedFold(src('brief'),dir),read=f=>fs.readFileSync(f,'utf8').replaceAll('\r\n','\n');assert.equal(s.images,0);assert.equal(read(s.path),read(path.join(repo,'demos','red-fold-11.html')));fs.appendFileSync(s.path,'<!-- local edit -->');assert.throws(()=>buildRedFold(src('brief'),dir));assert.ok(read(s.path).endsWith('<!-- local edit -->'));}));
test('local source image follows the editable brief; files outside its folder are refused',()=>tmp(t=>{const f=path.join(t,'brief.json'),b=brief('brief');// 1 × 1 grayscale + alpha, including a valid IDAT checksum.
const raster=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=','base64');fs.mkdirSync(path.join(t,'pics'));fs.writeFileSync(path.join(t,'pics','paper.png'),raster);b.lead.source.quoteImage='pics/paper.png';fs.writeFileSync(f,JSON.stringify(b));
const damaged=Buffer.from(raster);damaged[damaged.length-13]^=1;
fs.writeFileSync(path.join(t,'pics','paper.png'),damaged);
assert.throws(()=>buildRedFold(f,null,{check:true}),/图片/);
fs.writeFileSync(path.join(t,'pics','paper.png'),raster);
const result=buildRedFold(f,path.join(t,'generated'));assert.ok(result.images>=1);assert.ok(fs.readFileSync(result.path,'utf8').includes(raster.toString('base64')));assert.equal(buildRedFold(path.join(t,'generated/inputs/brief.json'),null,{check:true}).pages,11);b.lead.source.quoteImage='../not-in-project.png';fs.writeFileSync(f,JSON.stringify(b));assert.throws(()=>buildRedFold(f,null,{check:true}));}));

// 独立读成品图层的文字，不把生成器中的判断再写一遍当预期。
function visibleText(node) {
  if (!node || typeof node !== 'object') return [];
  if (node.tag === 'text') return [node.text];
  return Object.values(node).flatMap(visibleText);
}
test('原句与练习不串单：登记、放大、计数、讲评和最后一行沿用各自的依据', () => {
  for (const [name, field, status, title, owner, ids, minutes] of [
    ['brief', '交付日', '等待确认', '谁负责复核入口挂点？', '搭建组', ['M04', 'M05'], '06:00'],
    ['holdout', '复机日', '尚未签发', '谁负责补录复测值？', '夜班组', ['Q24', 'Q46'], '04:00'],
  ]) {
    const source = brief(name), original = structuredClone(source);
    const { board, show } = makeRedFold(source);
    const frame = (page) => visibleText(board.pages[page - 1].frame);
    assert.ok(frame(2).includes(status));
    assert.ok(frame(3).includes(field + '期：' + status));
    // Read the original status once, not twice on the same glass. The
    // quotation also lives in the lecturer's second stop, not in the question.
    assert.equal(frame(3).filter(s=>s.includes(status)).length,1);
    assert.equal(board.pages[2].point,source.lead.source.right+'原文是“'+status+'”。');
    assert.equal(show.pages[2].steps[1].notes,board.pages[2].point);
    assert.ok(!JSON.stringify(show.pages[2].steps[0].reading).includes(status));
    assert.ok(show.pages[2].steps[1].reading.lines.flat().includes(source.lead.source.summaryLine));
    assert.ok(frame(4).includes('起算时刻：另行核对'));
    assert.ok(frame(4).includes(field + '：' + status));
    assert.deepEqual(show.cuts[4].units.map((v) => v.id), ids);
    assert.ok(frame(9).includes(minutes));
    assert.equal(board.pages[9].title, title);
    assert.equal(show.pages[9].steps[0].label, title);
    assert.ok(frame(10).includes(title));
    assert.ok(frame(10).includes(field + '：未说明'));
    assert.ok(frame(11).includes('未说明'));
    for (const page of [10, 11]) assert.ok(frame(page).includes(owner));
    assert.deepEqual(source, original, '生成过程不可把原始引用、模板和记录改成渲染结果');
    assert.doesNotMatch(JSON.stringify({ board, show }), /\{task\}|\{span\}/);
    if (name === 'holdout') {
      assert.doesNotMatch(JSON.stringify({ board, show }), /未排定|谁承接了复测|未签字/);
      assert.ok(show.pages[8].material.text.includes('夜班组：我班负责补录复测值，再把结果交给计量组。'));
    }
  }
});

test('换题时拒绝假时间、已知日期、错字段和伪引文，原文不改写', () => {
  for (const [change, pattern] of [
    [(d) => d.span.unit = '米', /时间单位/],
    [(d) => d.span.unit = '小时', /stamp/],
    [(d) => d.span.units = 17, /2 到 16/],
    [(d) => d.source.summaryLine = '复机日期：已确认 6 月 1 日', /已有确切日期/],
    [(d) => d.source.summaryLine = '复机日期：6月1日', /已有确切日期/],
    [(d) => d.source.summaryLine = '送检日期：尚未签发', /字段必须与/],
    [(d) => d.span.unknown = '未排定', /span.unknown/],
    [(d) => d.source.rightVerdict = '未签字。', /rightVerdict/],
  ]) {
    const b = brief('holdout'); change(b.lead);
    assert.throws(() => makeRedFold(b), pattern);
  }
  const b = brief('holdout');
  b.lead.span.unknown = '尚未签发';
  b.lead.source.rightVerdict = '尚未签发。';
  assert.equal(makeRedFold(b).board.pages.length, 11);
});

test('不能把承诺补录的人说成负责复测或接收人；无日期原文不能填签发状态', () => {
  for (const [change, pattern] of [
    [(p) => p.reviewTitle = '谁承接了复测？', /reviewTitle/],
    [(p) => p.reviewTitle = '{task}和{task}', /reviewTitle/],
    [(p) => p.records[1].task = '复测', /taskLead/],
    [(p) => p.records[1].task = '复测值', /taskLead/],
    [(p) => p.records[1].owner = '计量组', /署名/],
    [(p) => p.records[1].excerpt = '我班负责', /excerpt/],
    [(p) => p.records[1].due = '未签发', /期限或签发状态/],
  ]) {
    const b = brief('holdout'); change(b.tail.practice);
    assert.throws(() => makeRedFold(b), pattern);
  }
});

test('独立换时长与任务：六小时不称天，练习原句、讲评和交付同步改为设计组核对版心', () => tmp((dir) => {
  const b = brief('brief');
  b.title = '打样要六小时，什么时候交付？';
  Object.assign(b.lead.span, { units: 6, unit: '小时', stamp: 'HOUR' });
  Object.assign(b.tail.practice.records[1], {
    id: 'S41', subject: '核对版心', quote: '设计组：我们来核对版心，结果发给制作组。',
    taskLead: '我们来', task: '核对版心', excerpt: '我们来核对版心', owner: '设计组',
  });
  b.tail.practice.contrast = '核对版心，不等于确认印数。';
  b.tail.closing.ask = '设计组几时反馈核对结果？';
  const file = path.join(dir, 'swap.json'), dest = path.join(dir, 'swap');
  fs.writeFileSync(file, JSON.stringify(b));
  const result = buildRedFold(file, dest);
  const get = (name) => JSON.parse(fs.readFileSync(path.join(dest, name), 'utf8'));
  const board = get('board.json'), show = get('show.json');
  assert.equal(result.steps, 22);
  assert.deepEqual(get('inputs/brief.json'), b);
  assert.equal(show.pages[0].layouts[0].units, 6);
  assert.equal(show.pages[0].layouts[0].unit, 'HOUR');
  assert.equal(board.pages[0].title, b.title);
  assert.ok(visibleText(board.pages[0].frame).includes('6小时'));
  assert.ok(visibleText(board.pages[0].frame).join('').includes(b.title));
  assert.equal(show.pages[0].steps[0].reading.title,b.title);
  assert.doesNotMatch(visibleText(board.pages[0].frame).join(''),/到哪一天|天数/);
  assert.ok(show.pages[8].material.text.includes('设计组：我们来核对版心，结果发给制作组。'));
  for (const page of [9, 10]) {
    const labels = visibleText(board.pages[page].frame);
    for (const token of ['S41', '设计组', '核对版心']) assert.ok(labels.includes(token));
  }
  assert.equal(board.pages[9].title, '谁负责核对版心？');
  assert.doesNotMatch(JSON.stringify({ board, show }), /复核入口挂点|搭建组|7天|\{task\}/);
}));

test('红折尺不把风格切换键带入放映：实装键盘函数忽略 T/P，方向键仍推进', async () => {
  const vm = await import('node:vm');
  const code = fs.readFileSync(path.join(repo, 'skills/winter-deck/runtime/performance/player.js'), 'utf8');
  assert.ok(fs.readFileSync(path.join(repo, 'demos/red-fold-11.html'), 'utf8').includes(code));
  const begin = code.indexOf("window.addEventListener('keydown'"), end = code.indexOf('let touch=null', begin);
  assert.ok(begin > 0 && end > begin);
  let handler, moves = 0, cancelled = 0;
  const closed = { open: false };
  vm.runInNewContext(code.slice(begin, end), {
    window: { addEventListener(name, fn) { assert.equal(name, 'keydown'); handler = fn; } },
    edit: closed, notes: closed, mat: closed, next() { moves++; },
  });
  const fire = (key) => handler({ key, target: {}, preventDefault() { cancelled++; } });
  for (const k of ['T', 'P', 'p', 't']) fire(k);
  assert.deepEqual([moves, cancelled], [0, 0]);
  fire('ArrowRight');
  assert.deepEqual([moves, cancelled], [1, 1]);
});
