#!/usr/bin/env node
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import {annualBrief} from '../runtime/edition/annual.mjs';
import {makeKit,prepareBook,chooserDocument} from './edition.mjs';
import {readJsonBrief,writeOfflineHtml} from './offline-html.mjs';
const usage='node scripts/annual.mjs desk --out 年终试讲.html | brief|samples 工作底稿.json --out 新文件';
export async function runAnnual(args){
 const [mode,...rest]=args;if(mode==='--help')return {usage};
 const desk=mode==='desk',file=desk?null:rest.shift(),[flag,out,...extra]=rest;
 if(!['desk','brief','samples'].includes(mode)||flag!=='--out'||!out||extra.length||path.extname(out).toLowerCase()!==(mode==='brief'?'.json':'.html')||file&&path.resolve(file)===path.resolve(out))throw Error(usage);
 const inputs=desk?['support','design','operations'].map(k=>JSON.parse(fs.readFileSync(new URL('../examples/annual/'+k+'.json',import.meta.url),'utf8'))):[readJsonBrief(file,2*1024*1024,'底稿需小于 2 MiB')];
 const {kit,makers}=await makeKit(),books=[];
 for(const item of inputs)books.push(await prepareBook(annualBrief(item),makers));
 const result=mode==='brief'?JSON.stringify(books[0].brief,null,2)+'\n':chooserDocument(kit,books,{annual:desk?inputs:null});
 writeOfflineHtml(path.resolve(out),result);
 return {mode,out,examples:desk?books.length:undefined,pages:desk?undefined:books[0].brief.pages.length+1};
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 try{console.log(JSON.stringify(await runAnnual(process.argv.slice(2))))}catch(e){console.error('Winter Deck: '+e.message);process.exitCode=1}
}
