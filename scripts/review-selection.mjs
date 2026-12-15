#!/usr/bin/env node
// Render a script, not an automation. Run only in the authorized project-specific Ego space.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const usage='node scripts/review-selection.mjs --space <id> --url <https://…/ or local index.html> --out <new QA directory>';
const flags=process.argv.slice(2),o={};
if(flags[0]==='--help'){console.log(usage);process.exit()}
for(let i=0;i<flags.length;i+=2){
 if(!['--space','--url','--out'].includes(flags[i])||o[flags[i]]||!flags[i+1])throw Error(usage);
 o[flags[i]]=flags[i+1];
}
const SPACE=Number(o['--space']),DIR=o['--out']&&path.resolve(o['--out']);
if(!Number.isInteger(SPACE)||SPACE<=0||!DIR||!o['--url'])throw Error(usage);
const loc=path.isAbsolute(o['--url'])?pathToFileURL(o['--url']):new URL(o['--url']);
if(!['https:','file:'].includes(loc.protocol)||loc.username||loc.password||loc.hash)throw Error(usage);
if(fs.existsSync(DIR))throw Error('请用全新的输出目录。');
const config={SPACE,DIR,URL:loc.href};
console.log('const CONFIG='+JSON.stringify(config)+';\n'+fs.readFileSync(new URL('./visual/selection-round.js',import.meta.url),'utf8'));
