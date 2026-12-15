import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {anchors,observe,briefFrom,plain,table,fixture} from '../scripts/holdout-case.mjs';
import {makeStudy} from '../skills/winter-deck/runtime/camera-lab/timefold.mjs';
import {buildCameraLab} from '../skills/winter-deck/scripts/camera-lab.mjs';
import {fileURLToPath} from 'node:url';

const rows=observe();
const saved=JSON.parse(readFileSync(fixture,'utf8'));

// Independent snapshot from Python ZoneInfo.from_file over the operating
// system's TZif files, not copied from the camera output. See docs/holdout-case.md.
const checks = [
  ['Sydney','13:00','14:00','18:00',5],
  ['Melbourne','13:00','14:00','18:00',5],
  ['Adelaide','13:30','14:30','18:30',5],
  ['Hobart','13:00','14:00','18:00',5],
  ['Lord_Howe','13:00','14:00','17:30',4.5],
  ['Brisbane','14:00','15:00','18:00',4],
  ['Darwin','14:30','15:30','18:30',4],
  ['Perth','16:00','17:00','20:00',4],
];

test('offline time fold: all 24 local endpoints match independent system TZif UTC instants',()=>{
  assert.equal(rows.length,checks.length);
  for(const [name,start,split,end,hours] of checks){
    const observation=rows.find(r=>r.zone==='Australia/'+name);
    assert.equal(observation.day,'2025-04-06');
    assert.deepEqual([observation.start,observation.split,observation.end],
      [start,split,end].map(t=>Date.parse('2025-04-05T'+t+':00Z')));
    assert.equal((observation.end-observation.start)/3600000,hours);
  }
  assert.deepEqual(briefFrom(rows),saved);
  assert.equal(saved.limitType,'reference');
  assert.equal(saved.limit,4);
  assert.equal(saved.overlap,false);
});

test('control: the direct first-to-last difference ignores the split; the camera returns the same eight totals',async()=>{
  const baseline=plain(rows);
  assert.deepEqual(plain(rows.map(r=>({...r,split:NaN}))),baseline);
  assert.deepEqual(baseline.map(x=>x.hours),[5,5,5,5,4.5,4,4,4]);
  const study=makeStudy(saved);
  assert.equal(study.rows.length,8);
  for(const {id,hours,beyondFour} of baseline){
    const row=study.rows.find(r=>r[0]===id);
    assert.equal(Number(row[1]),1);
    assert.equal(Number(row[2]),hours-1);
    assert.equal(Number(row[3]),hours);
    assert.equal(row[4],beyondFour?String(hours-4):'—');
  }
  assert.deepEqual(study.stops.map(stop=>stop.metric.value),['1 小时','3.5 小时','5 / 8']);
  assert.match(table(rows),/Australia\/Lord_Howe[^\n]+17:30 \| 4\.5 \| 是/);
  const compiled=await buildCameraLab(fileURLToPath(fixture),undefined,{check:true});
  assert.equal(compiled.kind,'timefold');
  assert.equal(compiled.shots.length,3);
});

test('negative control: previous local date has no extra time in any of the eight places, so this reveal is unsuitable',()=>{
  const prior=observe('2025-04-05');
  assert.deepEqual(plain(prior).map(x=>x.hours),Array(8).fill(4));
  assert.throws(()=>makeStudy(briefFrom(prior)));
  assert.throws(()=>briefFrom([...rows.slice(1),prior[0]]),/同一当地日期/);
});

test('ambiguous or missing split instants are errors, never silently counted as an ordinary hour',()=>{
  assert.throws(()=>anchors('Australia/Lord_Howe','2025-04-06',['01:45']),/对应 2 个时刻/);
  assert.throws(()=>anchors('Australia/Sydney','2025-10-05',['02:30']),/对应 0 个时刻/);
  assert.throws(()=>anchors('Australia/Sydney','2025-02-30'),/无效公历日/);
});

test('public clock reference is not an invented deadline or a performance judgement',()=>{
  const {stops,columns}=makeStudy(saved);
  const visible=[saved.title,saved.context,saved.source,...columns,
    ...stops.flatMap(s=>[s.title,s.copy,s.metric.label])].join(' ');
  assert.match(visible,/超过参照/);
  assert.doesNotMatch(visible,/超时|达标|时限|按时|延误|违约/);
});
