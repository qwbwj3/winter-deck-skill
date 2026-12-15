import {front} from './lead-scenes.mjs';
const ok=(a,m)=>{if(!a)throw Error('red-fold-11 / lead: '+m)};
const word=(s,n,limit)=>{ok(typeof s==='string'&&s.trim()&&s===s.trim()&&[...s].length<=limit&&!/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(s),n+' 须是单行 1–'+limit+' 字');return s;};
function item(o,allowed,loc){ok(o&&typeof o==='object'&&!Array.isArray(o),loc+' 需要对象');ok(Object.keys(o).every(k=>allowed.includes(k)),loc+' 有未知字段');}
const imagePath=(s,k)=>{if(s===undefined)return;word(s,k,220);ok(!s.startsWith('/')&&!/[\\:\x00-\x1f]/.test(s)&&s.split('/').every(x=>x&&x!=='.'&&x!=='..')&&/\.(png|jpe?g|webp)$/i.test(s),k+' 须是相对路径、本地 PNG/JPEG/WebP');};
// 这把尺讲“时长不能代替日期”。不用任意长度、金额或张数套入同一句结论。
const timeUnits = new Map([
 ['天','DAY'],['日','DAY'],['自然日','DAY'],['工作日','WORKDAY'],
 ['小时','HOUR'],['分钟','MIN'],['周','WEEK'],['月','MONTH'],
]);
const pending = new Set([
 '等待确认','待确认','未确认','未说明','未注明','未填写','未提供','未给出','待定',
 '未排定','未安排','待核实','尚未签发','未签发','待签发','未签字',
]);
function sourceStatus(span,source){
 // 原件只有一处状态。严禁把“未签发”改写成“未排定”，或将真实日期替换为未知。
 const parts=source.summaryLine.split(/[：:]/u);
 ok(parts.length===2,'source.summaryLine 请逐字填“字段：原状态”；有确切日期的题目不适用');
 const [label,status]=parts.map(text=>text.trim());
 ok(label===span.field || (span.field.endsWith('日') && label===span.field+'期'),
    'source.summaryLine 的字段必须与 span.field 一致（如复机日／复机日期）');
 ok(pending.has(status),'本版只讲日期未定的记录；请核对 source.summaryLine 原词，已有确切日期请更换版式，不要删改原证据');
 if (span.unknown!==undefined)
   ok(span.unknown===status,'span.unknown 必须逐字使用 source.summaryLine 的原状态，或省略后自动沿用');
 if (source.rightVerdict!==undefined)
   ok(typeof source.rightVerdict==='string' && source.rightVerdict.replace(/。$/u,'')===status,
      'source.rightVerdict 必须与 source.summaryLine 状态一致，或省略后自动沿用');
 return status;
}
function validate(i){
 item(i,['stamp','span','source','groups','focusGroup','records'],'lead');word(i.stamp,'stamp',30);
 const t=i.span,e=i.source;item(t,['units','unit','stamp','subject','field','unknown'],'span');
 ok(Number.isInteger(t.units)&&t.units>=2&&t.units<=16,'span.units 必须从 2 到 16');for(const [k,len] of Object.entries({unit:3,stamp:10,subject:8,field:6}))word(t[k],'span.'+k,len);
 ok(timeUnits.has(t.unit),'span.unit 必须是时间单位：'+[...timeUnits.keys()].join('、'));
 ok(t.stamp===timeUnits.get(t.unit),'span.stamp 与单位不一致：'+t.unit+' 应写 '+timeUnits.get(t.unit));
 item(e,['owner','origin','left','leftVerdict','right','rightVerdict','quotation','summary','summaryLine','quoteImage','summaryImage'],'source');
 for(const[k,len]of Object.entries({owner:6,origin:20,left:4,right:4,leftVerdict:7,quotation:47,summary:15,summaryLine:24}))word(e[k],'source.'+k,len);
 ok(e.quotation.split('{span}').length===2,'source.quotation 需要恰好一个 {span}');imagePath(e.quoteImage,'quoteImage');imagePath(e.summaryImage,'summaryImage');
 ok(Array.isArray(i.groups)&&i.groups.length===3&&new Set(i.groups).size===3,'三类名称必须不重复');i.groups.forEach(g=>word(g,'group label',6));
 ok(i.focusGroup===1||i.focusGroup===2,'focusGroup 选 1 或 2');ok(Array.isArray(i.records)&&i.records.length===5,'固定五条记录版式');
 for(const r of i.records){item(r,['id','group','title','detail'],'record');ok(typeof r.id==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,7}$/.test(r.id),'记录编号需要 1–8 个 ASCII 字母/数字/短横或下划线，以字母开头');ok([0,1,2].includes(r.group),'record.group 需要 0、1 或 2');word(r.title,'record.title',15);word(r.detail,'record.detail',34);}
 ok(new Set(i.records.map(o=>o.id)).size===5,'记录编号不能重复');ok([0,1,2].map(g=>i.records.filter(r=>r.group===g).length).join()==='1,2,2','三分类槽位固定为 1/2/2；修改类别时同时调整对应票据');
 return sourceStatus(t,e);
}
export function makeLead(input,shared){
 const status=validate(input);
 word(shared.series,'shared.series',40);
 return front(input,shared,status);
}
