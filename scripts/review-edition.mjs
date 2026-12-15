#!/usr/bin/env node
// Never installs the RC or drives a human browser. Build QA-only fixed outputs, then print
// a portable inspection program for an existing isolated Ego task space.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {makeKit,prepareBook,chooserDocument,extractEdition} from '../skills/winter-deck/scripts/edition.mjs';
import {composeEdition} from '../skills/winter-deck/runtime/edition/core.mjs';
import {standalone} from './edition-catalog.mjs';
const usage='node scripts/review-edition.mjs --out <new folder> [--space <id>] [--index <selector.html>]';
const flags=process.argv.slice(2),args={};
for(let i=0;i<flags.length;i+=2){
 if(flags[i]==='--help'){console.log(usage);process.exit()}
 if(!['--out','--space','--index'].includes(flags[i])||args[flags[i]]||!flags[i+1])throw Error(usage);
 args[flags[i]]=flags[i+1];
}
if(!args['--out'])throw Error(usage);
const target=path.resolve(args['--out']),space=Number(args['--space']||0);
if(!Number.isInteger(space)||space<0)throw Error(usage);
if(fs.existsSync(target)&&(fs.lstatSync(target).isSymbolicLink()||fs.readdirSync(target).length))throw Error('请另建空目录，不覆盖上一轮。');
fs.mkdirSync(target,{recursive:true});
const {kit,makers}=await makeKit(),directions=Object.keys(kit.directions),checks=[],books=[];
const points={thursday:12,meeting:10,decision:10,clock:10,ocean:10,australia:9,product:12,evidence:10};
for(const id of standalone){
 const b=JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/edition/'+id+'.json',import.meta.url)));
 const book=await prepareBook(b,makers);books.push(book);
 if(book.count!==points[id])throw Error('重新核对 '+id+' 故事的完整停点');
 for(const dir of directions){
   const file=id+'-'+dir+'.html',html=composeEdition(kit,book,dir);
   if(extractEdition(html).direction!==dir)throw Error('错误的方向 '+file);
   fs.writeFileSync(path.join(target,file),html,{flag:'wx'});
   checks.push({file,id,dir,count:points[id],pages:b.pages.length+1,sha256:createHash('sha256').update(html).digest('hex')});
 }
}
if(args['--index']&&fs.readFileSync(args['--index'],'utf8')!==chooserDocument(kit,books,{catalog:true}))throw Error('审片稿不是从本次源码和相同数据生成。');
const report={scope:'QA only. Fixed test builds are not user choices or approval.',checks};
fs.writeFileSync(path.join(target,'builds.json'),JSON.stringify(report,null,2));
if(space){
 const prog=fs.readFileSync(new URL('./visual/edition-round.js',import.meta.url),'utf8');
 console.log('const SPACE='+space+',DIR='+JSON.stringify(target)+';\n'+prog);
}else console.log('24 份 QA 专用稿及构建清单：'+target);
