// Three visible levels, in the same order as .bk-n: root, trunks, leaves.
// The right column has ONE sub-list per parent. A row-major wrap to a
// second column makes connectors run through unrelated labels.
export function treePositions(children, height) {
  const branches = children.slice(0,4);
  const slots = branches.map(b => Math.min(3,b.children?.length||0));
  const hasLeaves=slots.some(Boolean), ch=height/Math.max(1,slots.length);
  const slot=(x,w,y,h,parent,level)=>({
    x,w,h,y:y-h/2, cx:x-(level===2?32:42),cy:y,half:12,height:14,parent,level
  });
  const branchX=hasLeaves?505:900, branchW=hasLeaves?370:670;
  const leaves=[],list=[slot(hasLeaves?65:148,hasLeaves?308:481,height/2,Math.min(210,height-10),-1,0)];
  slots.forEach((n,i)=>{
    const y=(i+.5)*ch;
    list.push(slot(branchX,branchW,y,Math.min(174,ch-20),0,1));
    if(!n)return;
    const cell=Math.min(110,(ch-Math.min(15,ch*.08))/n);
    for(let j=0;j<n;j++)leaves.push(slot(1000,686,y+(j-(n-1)/2)*cell,cell-4,i+1,2));
  });
  return list.concat(leaves);
}

// Keep the axonometric joint as a diagram key, never a quantity encoding.
// Every edge travels only through the gutter immediately left of its child.
export function drawTree(points,cards,svg) {
  const make=(name,attrs)=>{
    const e=svg.ownerDocument.createElementNS('http://www.w3.org/2000/svg',name);
    for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));
    return e;
  };
  const g=make('g',{class:'wd-tree-plan'}),links=make('g',{}),joints=make('g',{});
  g.append(links,joints);
  cards.forEach((card,i)=>{
    if(card.classList.contains('hid'))return;
    const p=points[i],parent=points[p.parent];
    const on=card.dataset.ipActive==='true',faint=card.classList.contains('later');
    if(parent){
      const elbow=Math.floor((parent.x+parent.w+p.cx-14)/2);
      const path=make('path',{d:'M'+(parent.x+parent.w)+' '+parent.cy+'H'+elbow+'V'+p.cy+'H'+(p.cx-9),
       class:'wd-tree-line'+(on?' hot':'')+(faint?' later':''),'data-branch':card.dataset.p});
      links.append(path);
    }
    const k=p.level===2?.67:p.level===1?.86:1.07;
    const joint=make('g',{transform:'translate('+p.cx+' '+p.cy+') scale('+k+')',class:'joint'+(on?' hot':'')+(faint?' later':'')});
    joint.append(make('path',{d:'M0 -19L17 -10V10L0 19L-17 10V-10Z',class:'face'}));
    joint.append(make('path',{d:'M-17 -10L0 -1L17 -10V10L0 19V-1',class:'side'}));
    joint.append(make('path',{d:'M17 0H'+((p.x-p.cx)/k),class:'lead'}));
    joints.append(joint);
  });
  svg.replaceChildren(g);
  return true;
}

// Native compact reader: retain ordering and explicit zeroes. Only reveal
// the level the presenter has reached, without flattening siblings into
// loose text that can strand a number, its unit, or the parent name.
export function treeReader(data,step,count,list,make,trim) {
  const link=(parent,hot,kids)=>{
    const line=make('li','wd-tree-lineitem'),header=make('div','wd-tree-pair');
    header.append(make('strong','',trim(parent.label)));
    const value=trim(parent.value);
    if(value)header.append(make('b','',value));
    if(hot)line.setAttribute('aria-current','true');
    line.append(header);
    if(kids?.length){
      const items=make('dl','wd-branches');
      const short=xs=>xs.every(x=>[...trim(x.label)].length<=4&&[...trim(x.value)].length<=5);
      if(short(kids)){
        items.classList.add('short');
        items.style.setProperty('--branches',kids.length)
      }
      kids.forEach(item=>{
        const group=make('div',''),label=make('dt','',trim(item.label));
        const amount=make('dd','',trim(item.value));
        group.append(label,amount);items.append(group)
      });
      line.append(items);
    }
    list.append(line);
  };
  link(data.root,false);
  if(step) data.root.children.forEach((b,i)=>link(b,i===data.focus&&step===count-1,step>1?b.children:null));
}
