import assert from 'node:assert/strict';
import {openDeck} from '../skills/winter-deck/scripts/playback-browser-session.mjs';

// Runs in the browser. Probe the native SVG fill and the composited hit target, not
// the answer printed in the side panel or a programmatically projected coordinate.
async function inspect(){
  const svg=document.querySelector('#art'),data=JSON.parse(document.querySelector('#brief').textContent);
  const ok=(b,message)=>{if(!b)throw Error(message);};
  const layers=data.sets.map(s=>{
    const layer=svg.querySelector('[data-layer-id="'+s.id+'"]');
    return {face:layer.querySelector('[data-sheet-id]'),cells:data.items.map(i=>layer.querySelector('[data-register-cell="'+i.id+'"]'))};
  });
  const lights=data.items.map(i=>svg.querySelector('[data-light-id="'+i.id+'"]'));
  const position=n=>new DOMPoint(n.cx.baseVal.value,n.cy.baseVal.value).matrixTransform(n.getScreenCTM());
  const lampCenter=n=>{const b=n.getBBox();return new DOMPoint(b.x+b.width/2,b.y+b.height/2).matrixTransform(n.getScreenCTM());};
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const focus=data.items.findIndex(i=>i.id===data.focus);
  const gap=()=>dist(position(layers[0].cells[focus]),position(layers[2].cells[focus]));
  const shapes=()=>layers.forEach(({face,cells},j)=>{
    ok(face.isConnected,'native faces must persist through the camera move');
    cells.forEach((el,i)=>{
      const at=position(el);
      ok(el.isConnected&&face.isPointInFill(at.matrixTransform(face.getScreenCTM().inverse()))!==data.sets[j].members.includes(data.items[i].id),'wrong physical aperture '+j+'/'+i);
    });
  });
  const player=window.RegisterStudy;
  player.go(0,{immediate:true});
  shapes();const oblique=gap();
  ok(oblique>12,'depth must separate records in the establishing shot');
  const move=async (step)=>{
    const samples=[];let handle;
    function sample(){const s=player.state();if(s.moving&&Math.abs(s.position-(step-.5))<.4)samples.push(gap());handle=requestAnimationFrame(sample);}
    document.querySelector('#next').click();sample();
    try{await player.settle();}finally{cancelAnimationFrame(handle);}
    return samples;
  };
  const firstMiddle=await move(1);shapes();
  ok(gap()<1&&firstMiddle.some(x=>x>2&&x<oblique-2),'camera continuously converges onto a front-on register');
  const blockFor=id=>data.sets.findIndex(s=>!s.members.includes(id));
  const pick=p=>document.elementFromPoint(p.x,p.y);
  lights.forEach((el,i)=>{
    const id=data.items[i].id,which=blockFor(id),c=lampCenter(el);
    ok(el.isConnected&&layers.every(x=>dist(c,position(x.cells[i]))<1),'all three cells and each lamp must align');
    const top=pick(c);
    ok(top===(which===-1?el:layers[which].face),'expected nearest opaque layer, or the unobstructed lamp, for '+id);
  });
  // Causal check: boring the only opaque front face changes the actual top hit.
  // The emitter and the input stay unchanged. Restore before the next shot.
  const blocked=layers[blockFor(data.focus)].face,spot=lampCenter(lights[focus]);
  const local=spot.matrixTransform(blocked.getScreenCTM().inverse()),original=blocked.getAttribute('d');
  try{
    blocked.setAttribute('d',original+' M'+(local.x-2)+' '+(local.y-2)+'h4v4h-4Z');
    ok(pick(spot)===lights[focus],'physically opening the last mask reveals the already-present light to hit testing');
  }finally{blocked.setAttribute('d',original);}
  ok(pick(spot)===blocked,'restoring the filled surface blocks that lamp');
  const secondMiddle=await move(2);shapes();const side=gap();
  ok(side>12&&secondMiddle.some(x=>x>2&&x<side-2),'camera continuously leaves alignment to separate the missing layer');
  ok(pick(position(layers[blockFor(data.focus)].cells[focus]))===blocked,'actual missing layer is hit at the focused site in the close-up');
  ok(!performance.getEntriesByType('resource').some(q=>/^https?:/.test(q.name)),'offline performance fetched a remote resource');
  return true;
}

export async function checkThreeMask(file){
  const session=await openDeck(file);
  try{
    await session.page.send('Emulation.setDeviceMetricsOverride',{width:1440,height:810,deviceScaleFactor:1,mobile:false});
    await session.page.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
    assert.equal(await session.page.evaluate('('+inspect.toString()+')()'),true);
    assert.equal(session.errors.length,0);
  }finally{await session.close();}
}
