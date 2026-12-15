import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {buildStudio} from '../skills/winter-deck/scripts/studio-build.mjs';
import {readEmbeddedJson} from '../skills/winter-deck/scripts/extract.mjs';
const sk=fileURLToPath(new URL('../skills/winter-deck/',import.meta.url)),examples=path.join(sk,'examples');
const input=n=>JSON.parse(fs.readFileSync(path.join(examples,n+'.json')));
const command=(cwd,script,...args)=>spawnSync(process.execPath,[path.join(sk,'scripts',script+'.mjs'),...args],{cwd,encoding:'utf8'});
const tmp=t=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wd-recovery-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir};
test('explicit recovery root keeps both versions of a same-name image, reuses exact bytes and builds without a separate asset hunt',t=>{
 const storage=tmp(t),project=path.join(storage,'改稿');fs.mkdirSync(project);
 const deck=input('studio-register'),photo=deck.scenes[3].image,original=fs.readFileSync(path.join(examples,photo));
 const html=buildStudio(deck,examples).html,prior=Buffer.from('local replacement – never overwrite');
 fs.writeFileSync(path.join(storage,'edited.html'),html);fs.mkdirSync(path.dirname(path.join(project,photo)),{recursive:true});fs.writeFileSync(path.join(project,photo),prior);
 for(let i=0;i<2;i++){
  const name='恢复'+i+'.json',cli=command(storage,'extract','edited.html','--root',project,'--out',name);
  assert.equal(cli.status,0,cli.stderr);assert.match(cli.stdout,/同名原图不同/);assert.equal(fs.existsSync(path.join(storage,'assets')),false);
  const saved=JSON.parse(fs.readFileSync(path.join(project,name))),ref=saved.scenes[3].image;
  assert.match(ref,/^assets\/img\/recovered\//);assert.deepEqual(fs.readFileSync(path.join(project,photo)),prior);
  assert.deepEqual(fs.readFileSync(path.join(project,ref)),original);
  const result=command(project,'build',name);assert.equal(result.status,0,result.stderr);
  const rendered=fs.readFileSync(path.join(project,'out','恢复'+i+'.html'),'utf8');
  assert.equal(readEmbeddedJson(rendered,'deck-assets')[ref],readEmbeddedJson(html,'deck-assets')[photo]);
 }
 assert.equal(fs.readdirSync(path.join(project,'assets/img/recovered')).length,1);
});
test('rebuild guards hand-edited markup and styles even if the JSON is untouched',t=>{
 const project=tmp(t);fs.writeFileSync(path.join(project,'brief.json'),JSON.stringify(input('studio-handoff')));
 for(let i=0;i<2;i++)assert.equal(command(project,'build','brief.json').status,0);
 const file=path.join(project,'out/brief.html'),manual=fs.readFileSync(file,'utf8').replace('</head>','<style>h1{letter-spacing:0}</style></head>');
 fs.writeFileSync(file,manual);
 const result=command(project,'build','brief.json');assert.notEqual(result.status,0);assert.equal(fs.readFileSync(file,'utf8'),manual);
});
