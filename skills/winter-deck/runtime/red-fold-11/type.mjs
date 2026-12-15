// Helpers for the authored 1600 × 900 paper scenes, not raster artwork.
// The same keyed groups are used in the director board and in the player.
export const face={
  song:'Songti SC, STSong, SimSun, Noto Serif CJK SC, Georgia, serif',
  hei:'PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif',
  mono:'SF Mono, Menlo, Consolas, PingFang SC, monospace',
  number:'Georgia, Songti SC, STSong, serif'
};
export const c={paper:'#F5F1E6',ivory:'#FFFDF4',shade:'#E8E0CC',ink:'#172321',dark:'#122421',dim:'#4D5952',
  soft:'#A29D88',edge:'#C9C4B2',red:'#BB3524',rouge:'#D4442E',clay:'#963324',pale:'#FFDCC0',cool:'#A8CFC2'};
export const node=(tag,attrs={},key,children)=>({tag,attrs,...(key?{key}:{}),...(children?{children:children.flat(8).filter(Boolean)}:{})});
export const rect=(x,y,width,height,fill,extra={},key)=>node('rect',{x,y,width,height,fill,...extra},key);
export const ld=(x1,y1,x2,y2,stroke=c.edge,w=1.5,key,extra={})=>node('line',{x1,y1,x2,y2,stroke,'stroke-width':w,...extra},key);
export const path=(d,fill,extra={},key)=>node('path',{d,fill,...extra},key);
export const dot=(cx,cy,r,fill,extra={})=>node('circle',{cx,cy,r,fill,...extra});
export const g=(key,children,transform='',extra={})=>node('g',{...(transform?{transform}:{}),...extra},key,children);
export const pic=(x,y,width,height,href,key)=>node('image',{x,y,width,height,href,preserveAspectRatio:'xMidYMid meet'},key);
export const pad=i=>String(i).padStart(2,'0');
import {measure,fit,lines} from '../print-type.mjs';
export {measure,fit,lines};
export function type(x,y,s,size,max,fill=c.ink,font='hei',weight=600,key,anchor='start',opts={}){
 if(typeof s!=='string'||!s.trim())throw Error('画面文字为空 '+(key||'')+' '+x+','+y);
 const t=node('text',{x,y,fill,'font-size':fit(s,size,max,font),'font-family':face[font]||font,'font-weight':weight,
   ...(anchor==='start'?{}:{'text-anchor':anchor}),...opts},key);t.text=s;t.inkWidth=max;return t
}
export const end=(x,y,s,sz,w,fill,font='hei',weight=580,key)=>type(x,y,s,sz,w,fill,font,weight,key,'end');
export const mid=(x,y,s,sz,w,fill,font='hei',weight=580,key)=>type(x,y,s,sz,w,fill,font,weight,key,'middle');
export function words(key,x,y,s,sz,width,fill=c.ink,font='hei',weight=620,max=2,lineHeight=1.28){
 const rows=lines(s,width/sz,max),size=Math.min(sz,...rows.map(t=>fit(t,sz,width,font)));
 return g(key,rows.map((v,i)=>type(x,y+(i-(rows.length-1)/2)*size*lineHeight,v,size,width,fill,font,weight)))
}
export function base(fill=c.paper,id='stock'){
 const dark=fill===c.dark||fill===c.ink,red=fill===c.red||fill===c.rouge;
 return [
   rect(0,0,1600,900,fill),
   node('defs',{},null,[
    node('linearGradient',{id:id+'-shine',x1:'0%',y1:'0%',x2:'82%',y2:'100%'},null,[
      node('stop',{offset:'0%','stop-color':'#FFFFED','stop-opacity':dark?.058:red?.091:.29}),
      node('stop',{offset:'48%','stop-color':fill,'stop-opacity':0}),
      node('stop',{offset:'100%','stop-color':dark?'#001312':'#8E5424','stop-opacity':dark?.27:red?.07:.073})]),
    node('pattern',{id:id+'-grain',patternUnits:'userSpaceOnUse',width:127,height:101},null,
      Array.from({length:45},(_,i)=>{
       const x=(Math.pow(i+4,3)*.47)%126,y=(Math.pow(i+5,4)*.34)%100;
       return path('M'+x.toFixed(1)+' '+y.toFixed(1)+'l'+(i%5*1.7+1.1).toFixed(1)+' '+((i%7-3)*.23).toFixed(2),'none',
         {stroke:i%4?'#513614':'#FFFFFF','stroke-width':i%3?.63:1.06,'stroke-opacity':i%4?.074:.16})
      }))
   ]),
   rect(0,0,1600,900,'url(#'+id+'-shine)'),rect(0,0,1600,900,'url(#'+id+'-grain)')
 ]
}
export const stamp=(number,series,note,dark=false)=>{
 const ink=dark?c.paper:c.ink,fine=dark?'#C3D1C5':c.dim,accent=dark?'#FF9677':c.red;
 return g('running-head',[
  rect(74,44,9,29,accent),rect(88,44,4,29,accent),type(110,70,series,25,650,ink,'hei',660),
  note&&end(1362,70,note,23,554,fine),ld(1394,43,1394,72,fine,1.5),
  end(1526,70,pad(number)+' / 11',24,119,ink,'mono',620),ld(74,96,1526,96,dark?'#7B8B80':'#9C9C8E',1.6)
 ].filter(Boolean))
};
export function stack(x,y,w,h,tint=c.ivory,shade='#261911'){
 return [rect(x+3,y+19,w+8,h,shade,{opacity:.07}),rect(x+2,y+12,w+6,h,shade,{opacity:.10}),
  rect(x+1,y+7,w+2,h,shade,{opacity:.15}),rect(x,y+5,w,h,'#D4C9AF'),rect(x,y+2,w,h,'#DBD2BD'),
  rect(x,y,w,h,tint),ld(x+1,y+1,x+w-1,y+1,'#FFFFFF',2)]
}
export function tick(x,y,col=c.red,size=1){
 return g(null,[path('M1 16 L13 28 L41 0','none',{stroke:col,'stroke-width':5,'stroke-linecap':'round','stroke-linejoin':'round'})],
  'translate('+x+' '+y+') scale('+size+')')
}
export function cutline(x1,x2,y,col=c.soft){
 return ld(x1,y,x2,y,col,1.8,null,{'stroke-dasharray':'6 9'})
}
export function page(id,title,point,nodes,marks){
 return {id,title,short:title,point,frame:{nodes:nodes.flat(8).filter(Boolean)},marks}
}
export const stage=(title,lines)=>({title,lines});
export const topic=(step,reading)=>({...step,reading});
export const atom=(id,notes,steps,protect=[],x={})=>({id,notes,steps,protect,...x});

// Transient questions and all but the final callout are not part of the printed board.
export const live=(el,flag=true)=>flag?{...el,liveOnly:true}:el;
