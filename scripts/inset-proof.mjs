import fs from 'node:fs';
import path from 'node:path';
import {makeKit,prepareBook,extractEdition} from '../skills/winter-deck/scripts/edition.mjs';
import {composeEdition,planEdition} from '../skills/winter-deck/runtime/edition/core.mjs';
const [out]=process.argv.slice(2);
if(!out||fs.existsSync(out))throw Error('node scripts/inset-proof.mjs 全新文件夹');
fs.mkdirSync(out,{recursive:true});
const get=id=>JSON.parse(fs.readFileSync(new URL('../skills/winter-deck/examples/'+id+'.json',import.meta.url)));
const modules=['profiles','three-mask','rate-center','interval-arcs','conduit','sankey','lightbox','objects'];
const pages=modules.map((engine,i)=>({id:engine,type:'exhibit',engine,data:i===7?get('edition/evidence').pages[0].data:get(engine+(i<4?'-fixture':'-b'))}));
pages[0].title='本班抽检：返修最多的班次一样吗？';
const rawTitle=pages[0].data.title;
pages.push({id:'after',type:'statement',verbatim:true,title:'回到交接记录',body:'末页与八个互动组件分别保存。'});
const brief={format:'winter-edition/v2',title:'跨页核对',subtitle:'原生互动和整稿停点一致性复测',folio:'兼容性验证',pages};
const {kit,makers}=await makeKit([]),book=await prepareBook(brief,makers);
if(pages[0].data.title!==rawTitle||!book.attachments.profiles.includes(pages[0].title))throw Error('lost title');
const checks=[];
for(const dir of ['print','scope','block']){
 const file=dir+'.html',html=composeEdition(kit,book,dir);
 if(JSON.stringify(extractEdition(html).pages)!==JSON.stringify(pages))throw Error('lost data');
 fs.writeFileSync(path.join(out,file),html);
 checks.push({dir,file,beats:planEdition(brief,makers).beats});
}
fs.writeFileSync(path.join(out,'builds.json'),JSON.stringify({checks},null,2));
