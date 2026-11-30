import {xml,WIDTH as W,HEIGHT as H} from './storyboard-art.mjs';
const font='-apple-system,BlinkMacSystemFont,PingFang SC,Microsoft YaHei,Arial,sans-serif';
const ink='#1c2524',muted='#60716b',paper='#f3f1eb',accent='#a84426';
const text=(x,y,size,str,extra='')=>'<text x="'+x+'" y="'+y+'" font-family="'+font+'" font-size="'+size+'" fill="'+ink+'" '+extra+'>'+xml(str)+'</text>';
function isolated(inner,scope){return inner.replaceAll(' id="sb-',' id="'+scope+'-sb-').replaceAll('url(#sb-','url(#'+scope+'-sb-').replaceAll(' href="#sb-',' href="#'+scope+'-sb-');}
export function padded(r){
  const [x,y,w,h]=r;let sw=Math.max(w*1.32,h*1.32*16/9,150);sw=Math.min(W,sw);const sh=sw*9/16;
  return [Math.min(W-sw,Math.max(0,x+w/2-sw/2)),Math.min(H-sh,Math.max(0,y+h/2-sh/2)),sw,sh];
}
export function marks(r){
  if(!r)return '';const [x,y,w,h]=r, l=Math.min(38,w*.2,h*.2);
  const d='M'+x+' '+(y+l)+'v-'+l+'h'+l+' M'+(x+w-l)+' '+y+'h'+l+'v'+l+' M'+(x+w)+' '+(y+h-l)+'v'+l+'h-'+l+' M'+(x+l)+' '+(y+h)+'h-'+l+'v-'+l;
  return '<path d="'+d+'" fill="none" stroke="#181c1c" stroke-width="10" opacity=".6"/><path d="'+d+'" fill="none" stroke="#f6b57c" stroke-width="5"/>';
}
function embed({frame,x,y,w,h,scope,vb=[0,0,W,H],mark=null}){
  return '<svg x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" viewBox="'+vb.join(' ')+'" overflow="hidden" preserveAspectRatio="xMidYMid meet">'+isolated(frame.inner,scope)+marks(mark)+'</svg>';
}
const root=(w,h,inside,name)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><title>'+xml(name)+'</title><rect width="100%" height="100%" fill="'+paper+'"/>'+inside+'</svg>\n';
function units(c){return /[\u0000-\u00ff]/u.test(c)?.56:1;}
function wrap(s,width){
  const rows=[];let buf='',count=0;
  for(const c of String(s)){if(c==='\n'||(count+units(c)>width&&buf)){rows.push(buf);buf='';count=0;if(c==='\n')continue;}buf+=c;count+=units(c);}
  if(buf||!rows.length)rows.push(buf);return rows;
}
function caption(x,y,size,lineWidth,s,color=muted){
  return wrap(s,lineWidth).map((r,i)=>text(x,y+i*size*1.4,size,r,'style="fill:'+color+'"')).join('');
}
export function contactSheet(board){
  const cols=Math.min(3,board.pages.length),vw=1000,vh=562.5,gap=36,margin=56,width=margin*2+cols*vw+(cols-1)*gap,rows=Math.ceil(board.pages.length/cols);
  const names=board.pages.map(p=>wrap(p.short,21));const capMax=Math.max(...names.map(a=>a.length)),cellH=vh+58+(capMax-1)*42+54,top=188,height=top+cellH*rows+16;
  let body=text(margin,53,23,'WINTER DECK   /   VISUAL STORYBOARD','letter-spacing="3" style="fill:'+accent+'"');
  body+=text(margin,125,Math.min(57,(width-2*margin)/Math.max(1,Array.from(board.title).reduce((n,c)=>n+units(c),0))),board.title,'font-weight="650"');
  body+='<path d="M'+margin+' 154H'+(width-margin)+'" stroke="'+muted+'" stroke-width="2"/>';
  for(const [i,p] of board.pages.entries()){
    const x=margin+(i%cols)*(vw+gap),y=top+Math.floor(i/cols)*cellH;
    body+=embed({frame:p.frame,x,y,w:vw,h:vh,scope:'ct'+i});
    body+=text(x,y+vh+49,24,p.num,'style="font-family:monospace;fill:'+accent+'"');
    body+=names[i].map((l,k)=>text(x+65,y+vh+49+42*k,35,l,'font-weight="550"')).join('');
  }
  return root(width,height,body,board.title+' · 全稿总览');
}
export const kindName=k=>({match:'物体接力',reframe:'换景别',cut:'直接切换'}[k]);
export function edgeSheet(e){
  const stages=[{name:e.a.num+'　离场',frame:e.a.exit,mark:e.origin}];
  if(e.kind!=='cut')stages.push(e.mid?{name:'中段构想 · 设计帧',frame:e.mid}:{name:'移交物体 · 源页局部',frame:e.a.exit,vb:padded(e.origin)});
  stages.push({name:e.b.num+'　落点',frame:e.b.entry,mark:e.landing});
  const n=stages.length,mar=48,gap=26,vw=780,vh=vw*9/16,width=2*mar+n*vw+(n-1)*gap,top=172;
  const summary=e.subject?e.subject+'　 /　'+e.note:e.note;
  let body=text(mar,53,21,'CUT '+e.num+'    /    '+kindName(e.kind),'style="fill:'+accent+'" letter-spacing="2"');
  body+=text(mar,114,Math.min(52,(width-2*mar)/Math.max(1,Array.from(e.a.short+' → '+e.b.short).reduce((n,c)=>n+units(c),0))),e.a.short+' → '+e.b.short,'font-weight="600"');
  for(const [i,v] of stages.entries()){
    const x=mar+i*(vw+gap);body+=embed({frame:v.frame,x,y:top,w:vw,h:vh,scope:'edge'+i,vb:v.vb,mark:v.mark});
    body+=text(x,top+vh+49,28,v.name,'font-weight="550"');
  }
  const lines=wrap(summary,(width-mar*2)/28);body+=caption(mar,top+vh+120,28,(width-mar*2)/28,summary);
  return root(width,top+vh+169+(lines.length-1)*40,body,summary);
}
