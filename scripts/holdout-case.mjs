#!/usr/bin/env node
// Reproduce a historical civil-time experiment offline. No camera model, Git
// author data, network, local time zone or "today" enters these calculations.
import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';

export const fixture = new URL('../skills/winter-deck/examples/holdout/timefold-australia.json',import.meta.url);
export const date = '2025-04-06';
const locations = [
  ['悉尼','Sydney'], ['墨尔本','Melbourne'], ['阿德莱德','Adelaide'],
  ['霍巴特','Hobart'], ['豪勋爵岛','Lord_Howe'], ['布里斯班','Brisbane'],
  ['达尔文','Darwin'], ['珀斯','Perth']
];
const MINUTE=60000, HOUR=60*MINUTE;

// In a clock change, parsing a local wall time with Date can silently pick a
// side of a repeated hour or normalize a missing one. Reverse-map UTC minutes
// instead. For this 2025 sample all eight UTC offsets are whole minutes.
export function anchors(zone,day,points=['00:00','01:00','04:00']){
  const midnight=Date.parse(day+'T00:00:00Z');
  if(!Number.isFinite(midnight)||new Date(midnight).toISOString().slice(0,10)!==day)
    throw Error('无效公历日：'+day);
  const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',
    year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const hits=new Map(points.map(t=>[t,[]]));
  // Bound the search by the actual published offsets for this experiment:
  // UTC+08:00 … UTC+11:00. Search a wider ±14-hour envelope as a safeguard.
  for(let t=midnight-14*HOUR;t<midnight+38*HOUR;t+=MINUTE){
    const parts={};
    for(const {type,value} of fmt.formatToParts(t)) if(type!=='literal')parts[type]=value;
    if([parts.year,parts.month,parts.day].join('-')!==day)continue;
    hits.get(parts.hour+':'+parts.minute)?.push(t);
  }
  return points.map(point=>{
    const instants=hits.get(point);
    if(instants.length!==1)throw Error([zone,day,point,'对应 '+instants.length+' 个时刻，不能自动选边'].join(' '));
    return instants[0];
  });
}

export function observe(day=date){
  return locations.map(([id,city])=>{
    const zone='Australia/'+city;
    const [start,split,end]=anchors(zone,day);
    if(!(start<split&&split<end))throw Error('分界时间不连续：'+zone);
    return {day,id,zone,start,split,end};
  });
}

export function briefFrom(rows){
  const day=rows[0]?.day;
  if(!day||rows.length!==locations.length||rows.some(x=>x.day!==day))
    throw Error('请使用同一当地日期的完整八地观测');
  const [year,month,d]=day.split('-').map(Number);
  return {
    kind:'timefold',
    title:'从午夜到四点，实际过了多久？',
    context:year+' 年 '+month+' 月 '+d+' 日，澳洲八地各按当地时间计时。前段 00:00–01:00，后段 01:00–04:00。钟面相差 4 小时，实际经过的时间也一样吗？',
    source:'IANA 时区库 2025c · australasia。八地分别把当地钟点换算为 UTC，再比较时刻差；不代表澳洲所有地区。',
    unit:'小时',segments:['前段','后段'],limit:4,limitType:'reference',overlap:false,focus:'豪勋爵岛',
    records:rows.map(({id,start,split,end})=>({id,first:(split-start)/HOUR,extra:(end-split)/HOUR}))
  };
}

// A plain control is computed independently from the endpoints only, not from
// timefold's solution or the sum of its two displayed legs.
export function plain(rows){
  return rows.map(({id,zone,start,end})=>{
    const hours=(end-start)/HOUR;
    return {id,zone,hours,beyondFour:hours>4};
  });
}
export function table(rows){
  const iso=t=>new Date(t).toISOString().slice(0,16).replace('T',' ');
  const direct=plain(rows);
  return ['| 地点 | IANA 区名 | 起点 UTC | 分界 UTC | 终点 UTC | 实际时长（小时） | 超过 4 小时 |',
    '|---|---|---|---|---|---:|---|',...rows.map(({id,zone,start,split,end},i)=>
      '| '+[id,zone,iso(start),iso(split),iso(end),direct[i].hours,direct[i].beyondFour?'是':'否'].join(' | ')+' |')].join('\n');
}

function main(args){
  if(args.length>1||!['--check','--json','--plain'].includes(args[0]??'--check'))
    throw Error('node scripts/holdout-case.mjs [--check | --json | --plain]');
  const rows=observe(), data=briefFrom(rows);
  if(args[0]==='--json')return console.log(JSON.stringify(data,null,2));
  if(args[0]==='--plain')return console.log(table(rows));
  if(!isDeepStrictEqual(data,JSON.parse(readFileSync(fixture,'utf8'))))
    throw Error('复算与落库简报不符，请比对 --plain 与原始时区记录；不要覆盖旧件。');
  const control=plain(rows);
  data.records.forEach(({id,first,extra},i)=>{
    if(id!==control[i].id||first+extra!==control[i].hours)throw Error('与 UTC 首尾差不符：'+id);
  });
  console.log(JSON.stringify({date,source:'IANA tzdb',tzdb:process.versions.tz,icu:process.versions.icu,
    count:rows.length,overFour:control.filter(x=>x.beyondFour).length,plainHours:control.map(x=>x.hours)}));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
}
