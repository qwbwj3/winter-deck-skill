// Positions in the existing 1696 × 640 sheet. Cards retain their data-edit
// descendants, native emphasis order, and actual pin/tape paper surfaces.
export function paperLayout(kind,count,current,hasQuestion=false) {
 if (!count || count>9 || current>=count) return null;
 const all=current<0,size=1696,mid=size/2,financial=kind==='figures';
 const cards=[];
 if(kind==='actions'&&current>=0){
  // The owner and deadline form a sign-off stub, not the fourth and
  // fifth lines of a squeezed ticket. The chair's decision stays folded.
  const waiting=hasQuestion&&current!==count-1;
  const rest=count-1-Number(waiting),cols=rest>1?2:1,rows=Math.ceil(rest/cols);
  const mainHeight=[327,248,200,151][rows];
  const high=rest===0?130:rows===1?49:22;
  const slip={x:27,y:high,w:1642,h:mainHeight,rot:-.32,hot:true,role:'brief',
   title:rows===3?46:54,body:31,number:68,pad:26};
  cards[current]=slip;
  if(waiting)cards[count-1]={...slip,hot:false,role:'waiting'};
  const gap=rows===3?18:24;
  const h=rows===3?122:rows===2?162:232;
  const start=high+mainHeight+(rows===3?25:39);
  let j=0;
  for(let i=0;i<count;i++){
   if(cards[i])continue;
   const line=Math.floor(j/cols),half=cols===2&&line*cols+1<rest;
   cards[i]={x:half?(j%2?866:28):cols===1?212:441,
    y:start+line*(h+gap),w:cols===1?1272:810,h,
    rot:j%2?.38:-.25,hot:false,role:'slip',title:30,body:24,number:31,pad:15};
   j++
  }
  return cards
 }
 const add=(i,x,y,w,h,r,role)=>{
  const hero=role==='main',single=role==='wide',dense=role==='compact';
  const cramped=h<210;
  const title=hero?70:single?52:dense?30:cramped?33:43;
  const body=hero?35:single?30:dense?22:cramped?23:26;
  const number=financial?(hero?129:single?85:cramped?48:66):
      hero?79:single?50:cramped?32:41;
  const pad=hero?48:single?34:dense?15:cramped?16:25;
  cards[i]={x,y,w,h,rot:r,hot:hero,role,title,body,number,pad};
 };
 if(all){
   const cols=Math.min(count,count===4?2:3),rows=Math.ceil(count/cols);
   const gutter=rows===3?23:36;
   const width=Math.min(count===1?1140:830,Math.floor((1646-(cols-1)*gutter)/cols));
   const h=rows===1?438:rows===2?273:180;
   for(let i=0;i<count;i++){
     const line=Math.floor(i/cols),n=Math.min(cols,count-line*cols);
     const x=mid-(n*width+(n-1)*gutter)/2+(i%cols)*(width+gutter);
     const y=310-((rows-1)*gutter+rows*h)/2+line*(h+gutter);
     add(i,x,y,width,h,(i%2?1:-1)*(rows===3?.42:rows===2?.72:1.22),rows===1?'wide':rows===3?'compact':'overview');
   }
 }else if(count<=4){
   const reversed=current===count-1&&count===2;
   const heroX=count===1?307:reversed?674:30;
   const w=count===1?1082:992;
   add(current,heroX,58,w,490,reversed?-.8:.85,'main');
   const rows=count-1,h=rows===1?294:rows===2?238:179;
   let j=0;
   for(let i=0;i<count;i++)if(i!==current){
     const y=305-(h*rows+(rows-1)*26)/2+j*(h+26);
     add(i,reversed?30:1065,y,601,h,j++%2?.88:-.94,'side');
   }
 }else{
   // 5–9 items. Balance each wing independently, so an odd last card
   // shares the optical centre of its neighbours rather than a top edge.
   add(current,452,60,792,492,.68,'main');
   let j=0;
   for(let i=0;i<count;i++)if(i!==current){
     const side=j%2,idx=Math.floor(j++/2);
     const rows=side?Math.floor((count-1)/2):Math.ceil((count-1)/2);
     const gap=rows>3?17:24,h=rows===2?238:rows===3?177:135;
     const y=308-(rows*h+(rows-1)*gap)/2+idx*(h+gap);
     add(i,side?1279:22,y,395,h,(side?1:-1)*(idx%2?-.9:1.05),rows>=3?'compact':'side');
   }
 }
 return cards
}

// Match centres and preserve the aspect of the type during a handoff.
// A long narrow incoming slip must not stretch across the board for a frame.
export function movePaper(el,start,end,sheet){
 if(!start?.width||!start?.height||!end?.width||!end?.height||!sheet.width)return;
 const x=(start.left-end.left+(start.width-end.width)/2)*1696/sheet.width;
 const y=(start.top-end.top+(start.height-end.height)/2)*1696/sheet.width;
 const scale=Math.min(1,start.width/end.width,start.height/end.height);
 const offset=(a,b)=>a+'px '+b+'px',hero=el.dataset.pbHot==='true';
 for(const a of el.getAnimations())a.cancel();
 if(Math.abs(x)+Math.abs(y)<2&&scale>.995)return;
 el.animate([
  {translate:offset(x,y),scale:String(scale),opacity:hero?.92:.75},
  {translate:'0px 0px',scale:'1',opacity:1}
 ],{duration:hero?500:420,easing:'cubic-bezier(.2,.78,.17,1)'})
}

// Label rows of an actual stepped plinth. Each mark leaves the correct
// face and ends on its row even when replaying from the base upwards.
export function studyPositions(kind,boxes,height){
 const count=boxes.length;
 if(kind==='pyramid'){
   const dy=height/count;
   return boxes.map((p,i)=>({...p,x:978,w:690,h:dy-22,y:dy*i+11,cy:dy*(i+.5)}))
 }
 if(kind==='timeline'){
   // One constant-diameter milestone per date; wider labels alternate.
   const two=boxes.some(p=>p.y>height*.5);
   if(!two)return boxes.map(p=>({...p,cx:p.x+p.w/2,cy:height*.72,h:height*.55,y:22}));
   const groups=Math.ceil(count/2),lane=1696/groups;
   return boxes.map((p,i)=>({...p,x:lane*Math.floor(i/2)+12,w:lane-24,
    y:i%2===0?6:height*.5+74,h:height*.5-80,cx:lane*(Math.floor(i/2)+(i%2?.705:.295)),cy:height/2}))
 }
 return null
}

export function studyDrawing(kind,cards,boxes,height,svg){
 if(!['pyramid','timeline'].includes(kind)||!cards.length)return false;
 const count=cards.length;
 const add=(root,tag,attrs={})=>{
  const a=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);
  root.append(a);return a
 };
 const line=(root,d,name)=>add(root,'path',{d,class:name});
 const path=pts=>'M'+pts.map(x=>x.join(' ')).join('L')+'Z';
 const group=document.createElementNS('http://www.w3.org/2000/svg','g');
 group.setAttribute('class','draft-'+kind);
 const mark=(i)=>{
  const state=cards[i].dataset.ipActive==='true'?'current':cards[i].classList.contains('done')?'earlier':'later';
  return add(group,'g',{'data-reading':state,'data-level':i})
 };
 if(kind==='timeline'){
   const y=boxes[0].cy;
   line(group,'M20 '+(y-14)+' H1632 l43 25 H63 Z','guide-plane');
   const last=boxes.findLastIndex?boxes.findLastIndex((p,i)=>cards[i].dataset.ipActive==='true'):
     boxes.reduce((n,p,i)=>cards[i].dataset.ipActive==='true'?i:n,-1);
   line(group,'M26 '+y+'H1672m-22 -11l22 11 -22 11','guide');
   if(last>=0)line(group,'M26 '+y+'H'+boxes[last].cx,'elapsed');
   for(const [i,p] of boxes.entries()){
    const g=mark(i),x=p.cx,to=p.y>y?p.y-8:p.y+p.h+8;
    line(g,'M'+x+' '+y+'V'+to+'m-12 0h24','leader');
    line(g,path([[x-46,y],[x,y+25],[x+46,y],[x+46,y+10],[x,y+36],[x-46,y+10]]),'side');
    line(g,path([[x-46,y],[x,y-25],[x+46,y],[x,y+25]]),'cap');
    add(g,'ellipse',{cx:x,cy:y,rx:11,ry:6,class:'peg'});
   }
 }else{
   const x=416;
   const wMax=Math.min(351,height*.59),wMin=Math.min(122,wMax*.48);
   const depth=wMax*.45,dy=(height-26-depth-wMin*.45)/count;
   const pitch=Math.min(23,dy*.25);
   for(let i=count-1;i>=0;i--){
     const half=wMin+(wMax-wMin)*i/Math.max(1,count-1);
     const z=half*.45,top=wMin*.45+13+dy*i,bottom=top+dy-pitch;
     const g=mark(i),left=x-half,right=x+half;
     line(g,path([[left,top],[x,top+z],[x,bottom+z],[left,bottom]]),'side');
     line(g,path([[x,top+z],[right,top],[right,bottom],[x,bottom+z]]),'front');
     line(g,path([[left,top],[x,top-z],[right,top],[x,top+z]]),'cap');
     line(g,'M'+(left+9)+' '+(top+9)+'L'+x+' '+(top+z+5)+'L'+(right-9)+' '+(top+9),'bevel');
     const at=right-Math.min(29,half/4),y=(bottom+top)*.5+(right-at)*.45;
     const dest=boxes[i].cy,finish=boxes[i].x-12,elbow=812;
     line(g,'M'+at+' '+y+'H'+elbow+'L911 '+dest+'H'+finish,'leader');
     add(g,'circle',{cx:at,cy:y,r:6.5,class:'peg'});
     line(g,'M'+finish+' '+(dest-9)+'v18','leader');
   }
 }
 svg.replaceChildren(group);return true
}

// The project plates have a 3 × 3 rack at seven to nine items. Its number
// is a reading-order marker, never a height or relative value.
export function featureDrawing(cards,boxes,svg){
 const ns='http://www.w3.org/2000/svg',g=document.createElementNS(ns,'g');
 g.setAttribute('class','wd-plan wd-plan-features');g.setAttribute('data-rack','flat');
 for(const [j,e]of cards.entries()){
   const p=boxes[j],cell=document.createElementNS(ns,'g');
   cell.setAttribute('transform','translate('+(p.x-63)+' '+(p.y+p.h/2)+')');
   cell.setAttribute('class','wd-unit'+(e.dataset.ipActive==='true'?' is-lit':''));
   const outline=document.createElementNS(ns,'path');
   outline.setAttribute('d','M-40 -23L0 -46L40 -23V23L0 46L-40 23Z');outline.setAttribute('class','wd-plate');
   const txt=document.createElementNS(ns,'text');txt.textContent=String(j+1).padStart(2,'0');
   txt.setAttribute('text-anchor','middle');txt.setAttribute('font-size','32');txt.setAttribute('y','11');
   cell.append(outline,txt);g.append(cell)
 }
 svg.replaceChildren(g);return true
}
