// Inspect the painted native mesh and its section at real interval boundaries.
import assert from 'node:assert/strict';
import {openDeck} from '../skills/winter-deck/scripts/playback-browser-session.mjs';
export async function checkIntervalArcs(file) {
  const s=await openDeck(file),p=s.page,ev=t=>p.evaluate(t);
  try {
    const d=await ev("JSON.parse(document.querySelector('#arcb').textContent)");
    const times=[...new Set(d.rows.flatMap(r=>[r.start,r.end]))].sort((a,b)=>a-b);
    const ids=t=>d.rows.filter(r=>r.start<=t&&t<r.end).map(r=>r.id).sort();
    const peak=Math.max(...times.map(t=>ids(t).length)),first=times.find(t=>ids(t).length===peak);
    await ev("window.__testRows=[...document.querySelectorAll('[data-record-id]')];window.__testFaces=__testRows.map(g=>g.querySelector('[data-surface=crown]'));");
    for(const k of [0,1,2]){
      await ev('ArcStudy.go('+k+',{immediate:true})');
      assert.ok(await ev('__testRows.every((g,i)=>g.isConnected&&__testFaces[i]?.isConnected&&__testFaces[i].getAttribute("d")?.length>10)'));
      const ref=await ev("[...arc.querySelectorAll('[data-cut-id][data-active=true]')].filter(n=>+n.getAttribute('opacity')>.4).map(n=>n.dataset.cutId).sort()");
      assert.deepEqual(ref,k===0?[]:ids(k===1?first:times.at(-1)-.5));
    }
    await ev('ArcStudy.go(1,{immediate:true})');
    for(const t of times){
      const hits=await ev("(()=>{const e=document.querySelector('#probe-time');e.value="+t+";e.dispatchEvent(new Event('input'));return [...arc.querySelectorAll('[data-cut-id][data-active=true]')].map(n=>n.dataset.cutId).sort()})()");
      assert.deepEqual(hits,ids(t));
    }
    await ev("document.querySelector('#source').click()");
    assert.equal(await ev('ledger.open&&rows.querySelectorAll("tr").length'),d.rows.length);
    if(!d.sourceUrl)assert.ok(await ev("!ledger.querySelector('a[href]')"));
    assert.ok(!s.errors.length);
  } finally { await s.close(); }
}
