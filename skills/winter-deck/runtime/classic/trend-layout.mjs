// The intro still follows the tube. For any preset keep the date axis
// parallel to the screen: an oblique view turns a flat run into a slope.
// In the drafting preset use the orthographic front elevation, not a skew.
export function timeView(preset,eye,look,kind){
 if(kind!=='trend')return [preset,eye,look];
 const distance=Math.hypot(eye[0]-look[0],eye[2]-look[2]);
 const front=[look[0],eye[1],look[2]+distance];
 if(preset.compose!=='isoplan'||!preset.camera?.iso)return [preset,front,look];
 return [{...preset,camera:{...preset.camera,iso:false,ortho:true}},front,look]
}

// Per-segment Hermite interpolation with slopes bounded by the neighbouring
// rises. The line passes through all observations. No fictitious local
// extrema, especially across flat months and at zero or a target value.
export function timePath(lib,points){
 const count=points.length-1;
 const curve=new lib.CatmullRomCurve3(points,false,'centripetal');
 const dif=points.slice(1).map((p,i)=>p.y-points[i].y);
 const tangents=points.map((p,i)=>{
  if(!i)return dif[0];
  if(i===count)return dif.at(-1);
  const a=dif[i-1],b=dif[i];
  if(a*b<=0)return 0;
  return Math.sign(a)*Math.min(Math.abs(a),Math.abs(b))
 });
 curve.getPoint=function(t,out=new lib.Vector3()){
   const step=Math.max(0,Math.min(1,t))*count;
   const i=Math.min(count-1,Math.floor(step)),x=step-i,v=1-x;
   const a=points[i],b=points[i+1];
   return out.set(v*a.x+x*b.x,a.y+dif[i]*(3-2*x)*x*x+
     x*v*(v*tangents[i]-x*tangents[i+1]),v*a.z+x*b.z)
 };
 return curve
}

// One measured bracket instead of repeating "预测" on six adjacent dates.
// It is only drawn after all of those dates have actually appeared.
export function horizonBand(marks,observed,step){
 if(marks.length-observed<2)return;
 const start=marks[observed],first=start.axis,end=marks.at(-1).axis;
 const old=start.bracket;
 if(step!==2||+first.style.opacity<.2||+end.style.opacity<.2){
   if(old&&!old.hidden)old.hidden=true;
   return
 }
 const x=parseFloat(first.style.left),right=parseFloat(end.style.left);
 const top=Math.max(parseFloat(first.style.top),parseFloat(end.style.top));
 if(!Number.isFinite(x+right+top)||right-x<49||top>886){if(old)old.hidden=true;return}
 if(!old){
   const label=first.ownerDocument.createElement('div');
   label.className='wd-horizon';label.textContent='预测';
   first.parentNode.append(label);start.bracket=label;
   for(let i=observed;i<marks.length;i++)marks[i].axis.dataset.projection='future'
 }
 const label=start.bracket;
 label.hidden=false;
 label.style.left=x-19+'px';label.style.width=right-x+38+'px';
 label.style.top=top+41+'px'
}
