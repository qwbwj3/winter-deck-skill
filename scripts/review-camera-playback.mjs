#!/usr/bin/env node
// The actual control remains with the operator's chosen isolated Ego task Space.
import fs from 'node:fs';import path from 'node:path';
const args=process.argv.slice(2),usage='node scripts/review-camera-playback.mjs --space 36 --url https://<private-preview> --size desktop|phone|landscape|compact --out <new-QA-dir> [--only packing]';
if(args.includes('--help')){console.log(usage);process.exit(0)}
try{
 const o={};for(let i=0;i<args.length;i+=2){if(!['--space','--url','--size','--out','--only'].includes(args[i])||!args[i+1]||o[args[i]])throw Error(usage);o[args[i]]=args[i+1]}
 const SPACE=Number(o['--space']),SIZE=o['--size'],ONLY=o['--only']??null,BASE=new URL(o['--url']),OUT=path.resolve(o['--out']);
 if(!Number.isInteger(SPACE)||SPACE<1||!['desktop','phone','landscape','compact'].includes(SIZE)||o['--only']&&!['clearance','packing','globe','frontier','helix','timefold','clocks','window','pareto'].includes(ONLY)||!['http:','https:','file:'].includes(BASE.protocol)||BASE.username||BASE.password||BASE.search||BASE.hash)throw Error(usage);
 if(fs.existsSync(OUT)&&fs.readdirSync(OUT).length)throw Error('请使用新的空证据目录，避免覆盖旧轮次。');
 console.log(Object.entries({SPACE,SIZE,ONLY,OUT,BASE:BASE.href.replace(/\/$/,'')}).map(([k,v])=>'const '+k+'='+JSON.stringify(v)+';').join('\n')+'\n'+fs.readFileSync(new URL('./visual/camera-lab-round.js',import.meta.url),'utf8'));
}catch(e){console.error(e.message);process.exitCode=1}
