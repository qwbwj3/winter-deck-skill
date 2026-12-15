#!/usr/bin/env node
// Bind author-created boards to the actual presentation brief. This is a director's
// handoff, not a converter from static SVGs to an animated presentation.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
import {loadBoard}from'./storyboard.mjs';
const help='node storyboard-handoff.mjs <studio-deck.json> <board.json> --out <new-handoff.json>\nBoth inputs must describe the same ordered set of scenes; output preserves the source titles for review.';
const args=process.argv.slice(2);
if(args.length!==4||args[2]!=='--out'){console.log(help);process.exit(args[0]==='--help'?0:1);}
try{
 const [deckPath,boardPath,,target]=args,deckBytes=fs.readFileSync(deckPath),boardBytes=fs.readFileSync(boardPath);
 const source=JSON.parse(deckBytes),board=loadBoard(boardPath),raw=JSON.parse(boardBytes);
 if(!Array.isArray(source.scenes)||!source.scenes.length||!source.scenes.every(s=>typeof s?.title==='string'&&s.title.trim()))throw Error('Expected a titled Studio scene list.');
 if(source.scenes.length!==board.pages.length)throw Error('Cannot pair these by scene order: '+source.scenes.length+' source scenes vs '+board.pages.length+' frames. Reconcile the outline first.');
 const hash=b=>createHash('sha256').update(b).digest('hex');
 const result={stage:'storyboard-proposal',approval:'not recorded',title:board.title,sourceTitle:source.title,sourceSha256:hash(deckBytes),boardSha256:hash(boardBytes),
   pairing:'Ordinal. Compare the source titles with the director’s interpretation before implementation. Paths refer to storyboard.mjs outputs.',scenes:board.pages.map((p,i)=>({
   sourceScene:i+1,sourceKind:source.scenes[i].kind,sourceTitle:source.scenes[i].title,boardId:p.id,boardTitle:p.title,claim:p.point,frame:'frames/'+p.num+'.svg',
   next:i===board.cuts.length?null:{to:board.pages[i+1].id,type:board.cuts[i].kind,subject:board.cuts[i].subject||null,
   fromMark:raw.cuts[i].fromMark||null,fromRect:board.cuts[i].origin,toMark:raw.cuts[i].toMark||null,toRect:board.cuts[i].landing,
   note:board.cuts[i].note,cutSheet:'edges/'+board.cuts[i].num+'.svg',middle:board.cuts[i].kind==='cut'?'none':board.cuts[i].mid?'authored pose':'source crop'}
   }))};
 fs.mkdirSync(path.dirname(path.resolve(target)),{recursive:true});fs.writeFileSync(target,JSON.stringify(result,null,2)+'\n',{flag:'wx'});console.log(result.scenes.length+' source scenes paired; no animation implemented. '+target);
}catch(e){console.error('Director handoff: '+e.message);process.exitCode=1;}
