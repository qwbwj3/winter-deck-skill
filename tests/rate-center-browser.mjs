// Checks the published interactive diagram through its painted scale and marker, not its internal rate metadata.
import assert from 'node:assert/strict';
import {openDeck} from '../skills/winter-deck/scripts/playback-browser-session.mjs';
export async function checkRateCenter(file){
  const session=await openDeck(file),p=session.page,ev=t=>p.evaluate(t);
  try{
    await p.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    const d=await ev("JSON.parse(document.querySelector('#brief').textContent)");
    const rates=d.groups.map(g=>g.part/g.total),w=d.groups[0].total/(d.groups[0].total+d.groups[1].total);
    const read=()=>ev(`(()=>{
      const svg=document.querySelector('#art');
      const x=(e,a,b)=>new DOMPoint(a,b).matrixTransform(e.getScreenCTM()).x;
      const disks=JSON.parse(document.querySelector('#brief').textContent).groups.map(g=>{
        const el=svg.querySelector('[data-group-id="'+g.id+'"] ellipse[data-face=front]'),t=el.getScreenCTM();
        return [x(el,el.cx.baseVal.value,el.cy.baseVal.value),Math.PI*el.rx.baseVal.value*el.ry.baseVal.value*Math.abs(t.a*t.d-t.b*t.c)];
      });
      const ticks=[...svg.querySelectorAll('[data-axis-tick]')].map(g=>{
        const label=g.querySelector('text')?.textContent.trim()||'',line=g.querySelector('line');
        return label&&line?[parseFloat(label)/100,x(line,line.x1.baseVal.value,line.y1.baseVal.value)]:null;
      }).filter(v=>v&&Number.isFinite(v[0])).sort((a,b)=>a[0]-b[0]);
      const point=svg.querySelector('[data-result-point]');
      return {disks,ticks,point:x(point,point.cx.baseVal.value,point.cy.baseVal.value)};
    })()`);
    let home;
    const inspect=async weight=>{
      const {disks,ticks,point}=await read(),a=ticks[0],b=ticks.at(-1);
      assert.ok(ticks.length>=2&&b[0]>a[0]&&b[1]>a[1],'a readable common rate scale');
      const px=r=>a[1]+(r-a[0])*(b[1]-a[1])/(b[0]-a[0]),area=disks[0][1]+disks[1][1];
      assert.ok(area>0&&Math.abs(disks[0][1]/area-weight)<.003,'area fractions follow current denominators');
      const xs=disks.map(v=>v[0]);assert.ok(xs.every((x,i)=>Math.abs(x-px(rates[i]))<1.4));
      if(home)assert.ok(xs.every((x,i)=>Math.abs(x-home[i])<1.4),'group positions stay fixed');else home=xs;
      assert.ok(Math.abs(point-px(weight*rates[0]+(1-weight)*rates[1]))<1.4,'weighted result is painted at the correct rate');
    };
    for(const i of [0,1,2]){await ev('CenterStudy.go('+i+',{immediate:true})');await inspect(i===0?.5:w);}
    for(const percent of [0,50,100]){
      await ev("(()=>{const n=document.querySelector('#weight');n.value="+percent+";n.dispatchEvent(new Event('input',{bubbles:true}))})()");await inspect(percent/100);
    }
    await ev("document.querySelector('#restore').click();CenterStudy.settle()");await inspect(w);
    await ev("document.querySelector('#source').click()");
    assert.ok(await ev("document.querySelector('#ledger').open&&document.querySelectorAll('#ledger tbody tr').length===2"));
    const text=await ev("document.querySelector('#ledger').textContent");
    const href=await ev("document.querySelector('#ledger a[href]')?.getAttribute('href')||null");
    assert.ok(text.includes(d.sourceName));if(d.sourceUrl)assert.equal(href,d.sourceUrl);else assert.equal(href,null);
    assert.equal(session.errors.length,0);
  }finally{await session.close();}
}
