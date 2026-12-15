// Two orthogonal measurements on each record. At the first stop the x face
// is one unit per item. At the second stop the z face is the recorded value.
// The common camera tracks the two groups together; no per-row normalization.
export function projectStrips(groups,t) {
  const a=Math.min(1,Math.max(0,t))*Math.PI/2;
  const c=t>=1?0:Math.cos(a),s=t<=0?0:Math.sin(a);
  const w=1000/Math.max(...groups.map(g=>g.values.length));
  const k=1000/(Math.max(...groups.map(g=>g.sum))||1);
  // The largest possible depth spread is sqrt(2)*1000. Keep even a
  // single dominant first/last record inside the same 200-unit view box.
  const tilt=.074*Math.sin(2*a);
  return groups.map(({values,sum})=>{
    const mid=(values.length*w*s-sum*k*c)/2;
    const pt=(x,z,h=0)=>[(x*c+z*s)/(c+s),100+(x*s-z*c-mid)*tilt+h];
    let z=0;
    return values.map((v,i)=>{
      const x=i*w;
      const A=[x,z],B=[x+w,z],C=[x+w,z+v*k],D=[x,z+v*k];
      z+=v*k;
      const top=p=>pt(...p,-46),base=p=>pt(...p,46);
      return {
        face:[top(A),top(B),base(B),base(A)],
        side:[top(B),top(C),base(C),base(B)],
        lid:[top(A),top(B),top(C),top(D)]
      };
    });
  });
}
