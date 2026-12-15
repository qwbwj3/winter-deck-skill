// Fixed QA builds exercise every art direction; these are not three user choices.
import fs from 'node:fs';
import path from 'node:path';
import {makeKit,prepareBook} from '../skills/winter-deck/scripts/edition.mjs';
import {composeEdition,planEdition} from '../skills/winter-deck/runtime/edition/core.mjs';
import {annualBrief} from '../skills/winter-deck/runtime/edition/annual.mjs';
import {fileURLToPath} from 'node:url';
const [out]=process.argv.slice(2);
if(!out||fs.existsSync(out))throw Error('node scripts/annual-proof.mjs 全新文件夹');
fs.mkdirSync(out,{recursive:true});
const {kit,makers}=await makeKit([]),checks=[];
for(const id of ['support','design','operations']){
 const source=JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/annual/'+id+'.json',import.meta.url)));
 for(const venue of ['review','stage'])for(const dir of ['print','block','scope']){
  const brief=annualBrief({...source,venue}),book=await prepareBook(brief,makers),file=[id,venue,dir].join('-')+'.html';
  fs.writeFileSync(path.join(out,file),composeEdition(kit,book,dir));
  checks.push({id,venue,dir,file,count:book.count,pages:brief.pages.length+1});
 }
}
fs.writeFileSync(path.join(out,'builds.json'),JSON.stringify({checks},null,2));
console.log(checks.length+' QA-only annual builds: '+path.resolve(out));
