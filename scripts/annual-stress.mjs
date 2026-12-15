// Extremes are QA-only fixtures, not suggested presentation copy.
import fs from 'node:fs';
import path from 'node:path';
import {makeKit,prepareBook} from '../skills/winter-deck/scripts/edition.mjs';
import {composeEdition} from '../skills/winter-deck/runtime/edition/core.mjs';
import {annualBrief} from '../skills/winter-deck/runtime/edition/annual.mjs';
const [out]=process.argv.slice(2);
if(!out||fs.existsSync(out))throw Error('node scripts/annual-stress.mjs 全新文件夹');
fs.mkdirSync(out,{recursive:true});
const {kit,makers}=await makeKit([]),checks=[];
const defaults={format:'winter-annual/v1',role:'仓储组',period:'10 至 12 月',venue:'stage',title:'清点退货',example:true};
const huge={title:'复核了 {{count}} 批记录',result:'首批{{versus}}后批{{relation}}',measure:'入库总量',unit:'标准件',counter:'批',scope:'只计算已验收记录，不包括门店自行发货和维修点直接签收的货物。',source:'纯布局试验，不是实际数字。',
 groups:[{label:'首批待核对的入库记录',values:Array(48).fill(999999999)},{label:'第二批',values:[0,1]}]};
const examples=[
 {id:'extreme',outline:'[对比]',comparison:huge},
 {id:'stack',title:'从门店到仓库再到维修点，退货记录最容易漏在哪一步？',subtitle:'按单号复查退货记录。没有经过本仓的货要和门店单独核对，缺记录不代表货丢了。',outline:'没有出现在仓库记录里的退货，都去了哪里？\n'+('门店直接交给维修点的鞋需要核对维修单，仓库没有收到实物也就没有记录，不能把没查到的记录当作丢失，').repeat(3)+'还要核对到货时间。\n\n同一箱退货，签收和验收分开记\n原来：收货同事签完字就把外箱推到货架边，盘点的人分不清能不能卖，不知道要找谁确认，也不知道有没有质检过。\n现在：签收时贴待检签，验完才改成可售或返修。两次都记在同一张退货单上，交接班的时候按箱清点。\n依据：这次核的是本仓退货单。门店自己留着的退货还没接进来，门店送去维修点的货物也不在统计范围内。'},
 {id:'tied',title:'A < B & C',outline:'[[实际原话]]\n{{不应替换}}\n仅对本组负责。\n\n[对比]',comparison:{...huge,groups:[{label:'首批',values:[0]},{label:'后批',values:[0,0]}]}},
 {id:'minimal',outline:'先核对门店的维修单'}
];
for(const {id,...fields} of examples)for(const dir of ['scope','print','block']){
 const brief=annualBrief({...defaults,...fields}),book=await prepareBook(brief,makers),file=id+'-'+dir+'.html';
 fs.writeFileSync(path.join(out,file),composeEdition(kit,book,dir));
 checks.push({id,venue:brief.venue,dir,file,count:book.count,pages:brief.pages.length+1});
}
fs.writeFileSync(path.join(out,'builds.json'),JSON.stringify({checks},null,2));
