import {xml,WIDTH as W,HEIGHT as H} from './storyboard-art.mjs';
import {measure,lines} from '../runtime/print-type.mjs';
const font='-apple-system,BlinkMacSystemFont,PingFang SC,Microsoft YaHei,Arial,sans-serif';
const ink='#192F30',muted='#495E5B',paper='#F2F0E5',accent='#A83B23',amber='#FFC680',night='#142A2C';
const text=(x,y,sz,v,fill=ink,weight=570,align='start')=>'<text x="'+x+'" y="'+y+'" font-family="'+font+'" font-size="'+sz+'" fill="'+fill+'" font-weight="'+weight+'" text-anchor="'+align+'">'+xml(v)+'</text>';
const rect=(x,y,w,h,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>';
function isolated(inner,scope){
 return inner.replaceAll(' id="sb-',' id="'+scope+'-sb-').replaceAll('url(#sb-','url(#'+scope+'-sb-').replaceAll(' href="#sb-',' href="#'+scope+'-sb-')
}
export function padded(r){
 const [x,y,w,h]=r;
 // A wide order slip or tall photograph can never fill 16:9 by cropping
 // the entire source a second time. Keep its own aspect when the normal
 // context window would erase the distinction between detail and overview.
 let sw=Math.max(w*1.3,h*1.3*16/9,152),sh=sw*9/16;
 if(sw>W*.95||sh>H*.95){
  sw=Math.min(W,Math.max(w+42,w*1.045,168));sh=Math.min(H,Math.max(h+36,h*1.06,110));
 }
 return [Math.min(W-sw,Math.max(0,x+w/2-sw/2)),Math.min(H-sh,Math.max(0,y+h/2-sh/2)),sw,sh]
}
export function marks(r){
 if(!r)return '';
 const [x,y,w,h]=r,l=Math.min(47,w*.32,h*.32);
 const d='M'+x+' '+(y+l)+'v-'+l+'h'+l+' M'+(x+w-l)+' '+y+'h'+l+'v'+l+' M'+(x+w)+' '+(y+h-l)+'v'+l+'h-'+l+' M'+(x+l)+' '+(y+h)+'h-'+l+'v-'+l;
 return '<path d="'+d+'" stroke="#10221F" stroke-width="13" fill="none" opacity=".86"/><path d="'+d+'" stroke="#FFD38B" stroke-width="6" fill="none"/>'
}
function embed({frame,x,y,w,h,scope,vb=[0,0,W,H],mark=null}){
 const ratio=Math.min(w/vb[2],h/vb[3]),fw=vb[2]*ratio,fh=vb[3]*ratio;
 // The clipping viewport has to match the art, not the containing slot:
 // "meet" alone can expose the areas above and below an extra-wide slip.
 return '<svg x="'+(x+(w-fw)/2)+'" y="'+(y+(h-fh)/2)+'" width="'+fw+'" height="'+fh+'" viewBox="'+vb.join(' ')+'" overflow="hidden" preserveAspectRatio="xMidYMid meet">'+isolated(frame.inner,scope)+marks(mark)+'</svg>'
}
function root(w,h,body,title,fill=paper){
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><title>'+xml(title)+'</title>'+rect(0,0,w,h,fill)+body+'</svg>\n'
}

// A long heading must wrap, not disappear into a hairline-sized label.
// Deliberate line boundaries remain. SVG text is always escaped.
function flow(s,sz,width){
 const a=[];
 for(const line of String(s).split(/\r\n?|\n/)){
  const total=measure(line);
  if(!line){a.push('');continue}
  const ceiling=width/sz;
  const balanced=total>480?[line]:lines(line,ceiling*.96,Math.max(2,Math.ceil(total/ceiling)+1));
  for(const item of balanced){
   if(measure(item)<=ceiling*1.16){a.push(item);continue}
   let piece='',n=0;
   for(const symbol of item){
    const w=measure(symbol);
    if(piece&&n+w>ceiling){a.push(piece);piece='';n=0}
    piece+=symbol;n+=w
   }
   if(piece)a.push(piece)
  }
 }
 const fit=Math.min(sz,Math.floor(width/Math.max(1,...a.map(x=>measure(x)))));
 const gap=Math.ceil(fit*1.32);
 return {len:a.length,h:gap*a.length,paint:(x,y,color,weight)=>a.map((v,i)=>text(x,y+fit+i*gap,fit,v,color,weight)).join('')}
}
export function contactSheet(board,total=board.pages.length){
 const count=board.pages.length,cols=count===1?1:count===2||count===4?2:count===8?4:count<=12?3:count<=20?4:5;
 const vw=count===1?1480:cols===2?1060:834,vh=vw*9/16,mar=58,gap=38,width=2*mar+vw*cols+gap*(cols-1);
 const rows=Math.ceil(count/cols),head=flow(board.title,Math.min(68,width*.038),width-mar*2-12);
 const range=total===count?count+' 页':board.pages[0].num+'–'+board.pages.at(-1).num+' 页，共 '+total+' 页';
 let y=93,body=rect(mar,46,12,33,accent)+rect(mar+19,46,6,33,accent)+text(mar+45,75,30,'分镜总览',accent,685)+text(width-mar,75,31,range,muted,620,'end');
 body+=head.paint(mar,y,ink,710);y+=head.h+32;
 for(let row=0;row<rows;row++){
   const set=board.pages.slice(row*cols,row*cols+cols);
   const caps=set.map(p=>flow(p.short,39,vw-105)),upper=Math.max(...caps.map(k=>k.h));
   const points=set.map(p=>flow(p.point===p.short?'':p.point,31,vw-12));
   const tail=Math.max(...points.map(p=>p.h));
   for(const [k,p]of set.entries()){
    const x=mar+k*(vw+gap),top=y+upper+36;
    body+=rect(x,y,vw,2,'#9BA89C')+text(x,y+53,32,p.num,accent,700)+caps[k].paint(x+94,y+12,ink,680);
    body+=rect(x-1,top-1,vw+2,vh+2,'#C6C5B5')+embed({frame:p.frame,x,y:top,w:vw,h:vh,scope:'ct'+p.num});
    body+=points[k].paint(x,top+vh+16,muted,525)
   }
   y+=upper+vh+tail+102
 }
 return root(width,Math.ceil(y+16),body,board.title+' · 分镜总览')
}
export const kindName=k=>({match:'物体接力',reframe:'换景别',cut:'直接切换'}[k]);

export function edgeSheet(e){
 const cut=e.kind==='cut',hasMid=!cut&&!!e.mid;
 const stages=[{title:e.a.num+'　离场',name:e.a.short,frame:e.a.exit,mark:e.origin}];
 if(!cut)stages.push(hasMid?
  {title:'中间设计帧',name:'按分镜绘制，不是播放截图',frame:e.mid}:
  {title:'源页局部',name:'取自第 '+e.a.num+' 页的角标内',frame:e.a.exit,vb:padded(e.origin)});
 stages.push({title:e.b.num+'　落点',name:e.b.short,frame:e.b.entry,mark:e.landing});
 const width=cut?2208:2678,mar=60,gap=31;
 const room=width-mar*2-gap*(stages.length-1),w=cut?room/2:Math.floor(room*.311),middle=room-w*2,h=Math.round(w*9/16);
 const heading=e.subject||e.a.short+' → '+e.b.short;
 const title=flow(heading,64,width-mar*2),note=flow(e.note,39,width-mar*2-208);
 let body=rect(mar,46,12,34,amber)+rect(mar+21,46,6,34,amber);
 body+=text(mar+52,76,33,'换页 '+e.num+'　/　'+kindName(e.kind),amber,655);
 body+=text(width-mar,76,32,e.a.num+' → '+e.b.num,paper,610,'end');
 body+=title.paint(mar,111,paper,715);
 const top=111+title.h+114;
 let x=mar,base=0;
 for(const [j,s]of stages.entries()){
  const slice=!cut&&j===1,ww=slice?middle:w;
  body+=rect(x,top-79,ww,2,'#718985')+text(x,top-24,34,s.title,slice?amber:'#C6D6CA',610);
  body+=rect(x-1,top-1,ww+2,h+2,'#657A75')+rect(x,top,ww,h,'#0B1E20');
  body+=embed({...s,x,y:top,w:ww,h,scope:'join'+j});
  const label=flow(s.name,slice?32:38,ww-5);base=Math.max(base,label.h);
  body+=label.paint(x,top+h+24,slice?'#D6E0D7':paper,slice?530:670);
  x+=ww+gap
 }
 const lower=top+h+base+77;
 body+=rect(mar,lower,width-2*mar,2,'#6F8680')+text(mar,lower+75,33,cut?'直接切换':'交接提示',amber,635);
 body+=note.paint(mar+193,lower+34,paper,545);
 return root(width,Math.ceil(lower+note.h+102),body,e.a.num+' → '+e.b.num+' · '+heading,night)
}
