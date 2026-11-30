import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {fileURLToPath}from'node:url';
import {buildObjects,validateObjects}from'../skills/winter-deck/scripts/objects.mjs';import {buildObjectPair}from'../skills/winter-deck/scripts/objects-pair.mjs';
const examples=fileURLToPath(new URL('../skills/winter-deck/examples/',import.meta.url)),name=path.join(examples,'objects-check.json'),fresh=()=>JSON.parse(fs.readFileSync(name,'utf8'));
test('combined binds original pixel dimensions and only accepts normalized source coordinates, stable IDs and local raster references',()=>{
 const d=validateObjects(fresh(),examples);assert.equal(d.cards[0].image.width,1420);assert.equal(d.cards[0].image.height,920);
 for(const change of [d=>d.cards[1].id=d.cards[0].id,d=>d.cards[0].focus.rect=[.93,.4,.11,.2],d=>d.cards[0].focus.rect=[0,0,0,.1],d=>d.cards[0].image.file='../package.json',d=>d.defaultCard='missing',d=>{delete d.cards[0].focus},d=>d.cards[0].customScript='unsupported']){const c=fresh();change(c);assert.throws(()=>validateObjects(c,examples));}
});
test('a text-only card set and a single registered original do not require each other',()=>{
 const c=fresh();c.mode='cardset';c.cards.forEach(k=>{delete k.image;delete k.source;delete k.focus});assert.equal(validateObjects(c,examples).cards.length,3);
 const a=fresh();a.mode='document';a.cards=[a.cards[0]];a.defaultCard=a.cards[0].id;assert.equal(validateObjects(a,examples).cards.length,1);
});
test('both kinds of offline output protect existing user edits',t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'winter-obj-'));t.after(()=>fs.rmSync(tmp,{force:true,recursive:true}));for(const f of [false,true]){
  const dest=path.join(tmp,f?'pair.html':'one.html'),run=()=>f?buildObjectPair(name,name,dest):buildObjects(name,dest);
  run();const original=fs.readFileSync(dest,'utf8');assert(!/<script\b[^>]*\bsrc\s*=/i.test(original));assert(original.includes('data:image/png;base64,'));
  fs.appendFileSync(dest,'<!-- operator edit -->');assert.throws(run);assert(fs.readFileSync(dest,'utf8').endsWith('<!-- operator edit -->'));}
});
