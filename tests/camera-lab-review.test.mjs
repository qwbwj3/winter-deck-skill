import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {directionalProof,spatialSpread} from '../scripts/review-camera-lab.mjs';
const base=fileURLToPath(new URL('../',import.meta.url));
const xOnly={anchors:new Map(['0','1','2'].map(x=>[x,[+x,0,0]]))};
test('同视线的变焦、平移和绕光轴旋转均不能通关',()=>{
 for(const [a,b] of [[{yaw:0,pitch:0},{yaw:0,pitch:0,zoom:1.85,target:[1,2,3]}],[{yaw:0,pitch:90},{yaw:90,pitch:90}]]){
  assert.throws(()=>directionalProof(xOnly,xOnly,a,b),/不同视向/);
 }
});
test('改变视角但主体投影仍一样长，不能靠镜头数凑数；更换主体冒充新视图也不行',()=>{
 const a={yaw:0,pitch:0},b={yaw:0,pitch:47};
 assert.throws(()=>directionalProof(xOnly,xOnly,a,b),/缩短/);
 assert.throws(()=>directionalProof(xOnly,{anchors:new Map()},a,b),/主体锚点/);
});
test('CLI 发现 B 只改标题和来源但模型相同 → 报告保留明确失败项，并以 1 退出',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wd-lab-negative-'));
 try{const inf=JSON.parse(fs.readFileSync(path.join(base,'skills/winter-deck/examples/camera-lab/globe-a.json')));
  for(const [n,brief] of [['a',inf],['b',{...inf,title:'替换标题不能冒充新场景',source:'另一个来源'}]])fs.writeFileSync(path.join(dir,'globe-'+n+'.json'),JSON.stringify(brief));
  const log=path.join(dir,'negative.json'),r=spawnSync(process.execPath,[path.join(base,'scripts/review-camera-lab.mjs'),'--only','globe','--fixtures',dir,'--out',log],{encoding:'utf8'});assert.equal(r.status,1,r.stderr);const res=JSON.parse(fs.readFileSync(log));assert.equal(res.status,'needs-revision');assert.ok(res.groups[0].failures.some(f=>f.message.includes('主体几何仍无变化')));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

test('平面卡片即使旋转会缩短，仍无法通过主体立体性检查',()=>{
 const p=[[0,0,0],[0,2,0],[2,0,0],[2,2,0]];assert.throws(()=>spatialSpread(new Map(p.map((v,i)=>[i,v]))),/薄平面/);
 p.push([0,0,2]);assert.ok(spatialSpread(new Map(p.map((v,i)=>[i,v])))>.25);
});
