// One physical image, one normalized coordinate system. Pointer capture can
// be handed back to the image mid-drag, even while the primary button is down.
// Keep listening only for the active pointer, and only until release/cancel.
export function bindPhotoRegion(sheet,{minimum=.004,canStart=()=>true,preview,apply,cancel}){
 const doc=sheet.ownerDocument,win=doc.defaultView,wrap=sheet.closest('dialog');
 const point=e=>{
   const b=sheet.getBoundingClientRect(),clamp=x=>Math.max(0,Math.min(1,x));
   if(!b.width||!b.height)return null;
   return [clamp((e.clientX-b.left)/b.width),clamp((e.clientY-b.top)/b.height)]
 };
 let tracking=false;
 sheet.onpointerdown=e=>{
   if(tracking||e.button!==0||e.isPrimary===false||!canStart())return;
   const from=point(e);if(!from)return;
   tracking=true;e.preventDefault();
   const id=e.pointerId,life=new AbortController(),listen={signal:life.signal,capture:true};
   const finish=(region=null)=>{
     if(!tracking)return;
     tracking=false;life.abort();
     if(sheet.hasPointerCapture?.(id))sheet.releasePointerCapture(id);
     if(region)apply(region);else cancel()
   };
   const abort=()=>finish();
   const drag=event=>{
     if(event.pointerId!==id)return;
     const up=event.type==='pointerup';
     if(!sheet.isConnected||!canStart()||event.type==='pointercancel'||(!up&&!(event.buttons&1))){abort();return}
     const to=point(event);if(!to){abort();return}
     const [a,b]=from,[c,d]=to,x=Math.abs(c-a),y=Math.abs(d-b);
     // A click, accidental nudge or cancelled drag must not erase a prior
     // selection, or mark a new document's field as checked.
     const region=x>=minimum&&y>=minimum?[Math.min(a,c),Math.min(b,d),x,y]:null;
     if(up)finish(region);else preview(region)
   };
   try{sheet.setPointerCapture?.(id)}catch{/* A document drag can still finish. */}
   doc.addEventListener('pointermove',drag,listen);
   doc.addEventListener('pointerup',drag,listen);
   doc.addEventListener('pointercancel',drag,listen);
   win.addEventListener('blur',abort,listen);
   win.addEventListener('pagehide',abort,listen);
   doc.addEventListener('visibilitychange',()=>{if(doc.hidden)abort()},listen);
   doc.addEventListener('keydown',evt=>{if(evt.key==='Escape')abort()},listen);
   wrap?.addEventListener('close',abort,listen)
 }
}
