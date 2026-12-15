import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync as read,writeFileSync as write,mkdirSync,mkdtempSync,existsSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {stillMeta} from '../skills/winter-deck/runtime/photo-meta.mjs';
import {validateMedia,imageDimensions} from '../skills/winter-deck/scripts/media-validation.mjs';
import {extractDeck} from '../skills/winter-deck/scripts/extract.mjs';
import {studioImage} from '../skills/winter-deck/scripts/studio-schema.mjs';
const local=t=>{const r=mkdtempSync(path.join(tmpdir(),'wd-photo-'));t.after(()=>rmSync(r,{recursive:true,force:true}));return r};
const asset=name=>read(new URL('../skills/winter-deck/examples/assets/img/'+name,import.meta.url));
const png=asset('studio-register-proof.png'),another=asset('mes-downtime.png'),jpg=asset('coffee-light.jpg');
const encoded=v=>'data:image/png;base64,'+v.toString('base64');
const errors=(root,params)=>{
 const list=[];validateMedia({title:'本地原件',...params},{root,fail:(field,reason)=>list.push({field,reason}),warn(){}});
 return list
};
test('rotated photos use display dimensions; a portrait can be evidence without becoming a landscape cover',t=>{
 const root=local(t),plain=imageDimensions(jpg);
 assert(plain.width>plain.height);
 for(const [n,tiff] of [[6,'4d4d002a00000008000101120003000000010006000000000000'],[8,'49492a0008000000010012010300010000000800000000000000']]){
   const header=Buffer.from('ffe10022457869660000'+tiff,'hex'),rot=Buffer.concat([jpg.subarray(0,2),header,jpg.subarray(2)]);
   const name='camera-'+n+'.jpg';write(path.join(root,name),rot);
   assert.deepEqual(imageDimensions(rot),{width:plain.height,height:plain.width});
   assert.match(errors(root,{mode:'cover',image:name})[0].reason,/横图/);
   assert.deepEqual(errors(root,{mode:'evidence',image:name}),[]);
   assert.deepEqual(studioImage(name,root).data,rot);
 }
});
test('file suffix, raster integrity and a usable frame are separate requirements',t=>{
 const root=local(t);
 const broken=Buffer.from(png);broken[19]^=1;
 const cases=[['empty.png',Buffer.alloc(0)],['header.png',png.subarray(0,30)],['tail.png',png.subarray(0,-12)],
  ['corrupt.png',broken],['short.jpg',jpg.subarray(0,-135)],['wrong.jpg',png],['wrong.png',jpg],
  ['metadata.webp',Buffer.from('524946461600000057454250565038580a00000000000000af0500a30100','hex')]];
 for(const [f,data]of cases){
   write(path.join(root,f),data);assert.throws(()=>stillMeta(data,f,f.split('.').pop()));
   assert.throws(()=>studioImage(f,root));assert(errors(root,{mode:'photo',image:f}).length>0,f)
 }
 assert.deepEqual(imageDimensions(png),{width:png.readUInt32BE(16),height:png.readUInt32BE(20)});
});
test('full-page groups can mix aspect ratios without silently altering the classic default',t=>{
 const root=local(t);write(path.join(root,'receipt.png'),png);write(path.join(root,'hall.jpg'),jpg);
 const group={mode:'gallery',images:[{image:{slot:'缺一张'}},{image:'receipt.png'},{image:'hall.jpg'}]};
 assert.equal(errors(root,group).length,1);
 assert.match(errors(root,group)[0].reason,/第 3 张与第 2 张/);
 assert.deepEqual(errors(root,{...group,fit:'contain'}),[]);
 assert(errors(root,{...group,fit:'warp'}).length);
 assert(errors(root,{...group,fit:'contain',images:[{image:'missing.jpg'},group.images[1]]}).length)
});
test('two edited originals with the same name do not overwrite, and repeated extraction is idempotent',t=>{
 const root=local(t),file=path.join(root,'local.html'),folder=path.join(root,'assets/img/edited');
 mkdirSync(folder,{recursive:true});write(path.join(folder,'原件.png'),'unrelated');
 const ids=['edited/12-原件.png','edited/13-原件.png','edited/14-原件.png'];
 const model={pages:ids.map((image,i)=>({component:'media',mode:'photo',title:'资料 '+i,image}))};
 const assets=Object.fromEntries(ids.map((id,i)=>[id,encoded(i===1?another:png)]));
 const put=data=>write(file,[['slide-data',model],['deck-assets',data]].map(([id,content])=>'<script id="'+id+'" type="application/json">'+JSON.stringify(content)+'</script>').join(''));
 put({...assets,[ids[1]]:assets[ids[1]].replace('image/png','image/jpeg')});
 assert.throws(()=>extractDeck(file,{root}),/类型/);assert(!existsSync(path.join(folder,'原件-2.png')));
 put(assets);const a=extractDeck(file,{root}),b=extractDeck(file,{root});
 assert.notEqual(a.output,b.output);assert.equal(a.images.length,2);assert.equal(b.images.length,0);assert.deepEqual(a.mapping,b.mapping);
 assert.equal(read(path.join(folder,'原件.png'),'utf8'),'unrelated');
 assert.deepEqual(read(path.join(root,a.mapping[ids[0]])),png);
 assert.deepEqual(read(path.join(root,a.mapping[ids[1]])),another);
 assert.equal(a.mapping[ids[2]],a.mapping[ids[0]]);assert.deepEqual(a.deck,b.deck)
});
