// Keep the author's views literal unless explicitly bound to points.
// Subtract in decimal units before formatting: two near-equal observations
// must not collapse to one display value or turn into a floating point tail.
export function profileViews(data){
 if(!data.dynamic)return data.views;
 const {focus:f,xLabels:x,groups,axes}=data;
 const vars={at:x[f.compare],unit:axes.unit},v=[];
 for(const which of ['a','b']){
   const g=groups[f[which]],mx=Math.max(...g.values),labels=x.filter((_,i)=>g.values[i]===mx);
   v.push(g.values[f.compare]);vars[which]=g.name;vars[which+'Value']=profileNumber(v.at(-1));
   const superlative=/^(件|单|次|人次|箱|通|人|户|家|件数|个)$/.test(axes.unit)?'最多':'最高';
   const rank=labels.length===x.length?'各次相同':labels.length===1?labels[0]+superlative:(labels.length<=3?labels.join('、'):labels.length+' 处')+'并列最高';
   vars[which+'Peak']=rank+'，'+profileNumber(mx)+' '+axes.unit+'。';
   vars[which+'Top']=rank+'。';
   f[which+'Points'].forEach((index,i)=>vars[which+'Point'+(i+1)]=x[index]+' '+profileNumber(g.values[index])+' '+axes.unit);
 }
 vars.gap=profileGap(v[0],v[1]);
 return data.views.map((str,i)=>{
   let text=str;
   // A repeated dynamic peak can be stated without repeating its number.
   // No literal prose is dropped or normalised here.
   for(const key of ['a','b']){
     const token='{{'+key+'Peak}}',row=groups[f[key]];
     if(text.includes(token)&&f[key+'Points'].some((j,n)=>row.values[j]===Math.max(...row.values)&&text.includes('{{'+key+'Point'+(n+1)+'}}')))
       text=text.replaceAll(token,'{{'+key+'Top}}');
   }
   const shown=text.replace(/\{\{([^{}]+)\}\}/g,(_,k)=>{
     if(!Object.hasOwn(vars,k))throw Error('views['+i+'] 没有读数 '+k);return vars[k];
   });
   if(/\{\{|\}\}/.test(shown))throw Error('views['+i+'] 的占位符不完整');
   if([...shown].length>180)throw Error('views['+i+'] 展开后超过 180 字');return shown;
 });
}
export function profileParts(n){
 const [coef,exp='0']=String(n).split('e'),[i,s='']=coef.split('.');
 return {units:BigInt(i+s),scale:s.length-Number(exp)};
}
export function profileDecimal(raw,scale){
 const s=String(raw).padStart(Math.max(1,scale+1),'0');
 const head=scale<=0?s+'0'.repeat(-scale):s.slice(0,-scale);
 const tail=scale>0?s.slice(-scale).replace(/0+$/,''):'';
 return head.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(tail?'.'+tail:'');
}
export function profileNumber(n){const v=profileParts(n);return profileDecimal(v.units,v.scale)}
export function profileGap(a,b){
 const x=profileParts(a),y=profileParts(b),scale=Math.max(x.scale,y.scale);
 const d=x.units*10n**BigInt(scale-x.scale)-y.units*10n**BigInt(scale-y.scale);
 return d===0n?'0':profileDecimal(d<0n?-d:d,scale);
}
