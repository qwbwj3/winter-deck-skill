export function makeStudy(brief) {
  const fail = m => { throw Error('螺旋相位：' + m); };
  const text = (v, key, max) => {
    if (typeof v !== 'string' || !v.trim() || v.trim().length > max) fail(key + ' 无效');
    return v.trim();
  };
  if (!brief || brief.kind !== 'helix') fail('kind 应为 helix');
  [['title', 100], ['context', 220], ['source', 700], ['unit', 16]].forEach(([k, n]) => text(brief[k], k, n));
  if (!Array.isArray(brief.phases) || brief.phases.length < 6 || brief.phases.length > 12) {
    fail('phases 须提供 6–12 个相位标签');
  }
  const phases = brief.phases.map((p, i) => text(p, 'phases[' + i + ']', 12));
  if (new Set(phases).size !== phases.length) fail('phases 标签不能重复');

  if (!Array.isArray(brief.cycles) || brief.cycles.length < 3 || brief.cycles.length > 5) {
    fail('cycles 须提供 3–5 个连续周期');
  }
  const P = phases.length;
  const cycles = brief.cycles.map((c, i) => {
    if (!c || typeof c !== 'object') fail('cycles[' + i + '] 无效');
    const label = text(c.label, 'cycles[' + i + '].label', 18);
    if (!Array.isArray(c.values) || c.values.length !== P) fail(label + ' 数值长度须等于相位数 ' + P);
    const values = c.values.map((v, j) => {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1e9) {
        fail(label + '[' + j + '] 须为非负有限数值');
      }
      const n=Number(v.toFixed(6));
      if((v>0&&n===0)||Math.abs(n-v)>Math.min(1e-9,Number.EPSILON*4*Math.max(1,v)))fail('最多取六位小数，微小读数请先换单位，不把正数写成零');
      return n;
    });
    return { label, values };
  });
  if (new Set(cycles.map(c => c.label)).size !== cycles.length) fail('周期名称不能重复');

  const allVals = cycles.flatMap(c => c.values);
  const vMax = Math.max(...allVals), vMin = Math.min(...allVals);
  if (vMax <= 0 || vMax - vMin <= 1e-9) fail('数据缺少有效起伏，不适用螺旋相位');

  const C = cycles.length;
  const peakOf = vals => {
    let idx = 0;
    for (let i = 1; i < vals.length; i++) if (vals[i] > vals[idx]) idx = i;
    const indices = vals.flatMap((v,i)=> v===vals[idx] ? [i] : []);
    return { idx, indices, value: vals[idx], label:indices.length === P ? '全期持平' : indices.map(i=>phases[i]).join('、') };
  };
  const peaks = cycles.map(c => peakOf(c.values));
  const firstPeak = peaks[0], lastPeak = peaks[C - 1];
  const ties=peaks.some(pk=>pk.indices.length!==1);
  const stable=!ties && peaks.every(pk=>pk.idx===firstPeak.idx);
  const sameEnds=!ties && lastPeak.idx===firstPeak.idx;
  const targetPhase=brief.focusPhase===undefined?lastPeak.idx:phases.indexOf(brief.focusPhase);
  if(targetPhase<0)fail('指定的比较相位不在序列中');
  const winners=cycles.filter((c,i)=>peaks[i].value===vMax).map(c=>c.label);
  const peakSequence=peaks.map(pk=>pk.label).join(' → ');
  const resolvedSequence=peakSequence.length<=58?peakSequence:'峰值明细在核对表中';
  const maxPeriod=cycles.findIndex(c=>c.label===winners[0]);
  const highest=peaks[maxPeriod];
  const oneHigh=winners.length===1&&highest.indices.length===1;

  const firstAtTarget = cycles[0].values[targetPhase];
  const lastAtTarget = cycles[C - 1].values[targetPhase];
  const deltaAtTarget = (Math.round(lastAtTarget*1e6)-Math.round(firstAtTarget*1e6))/1e6;

  // Shortest signed circular phase shift from firstPeak.idx -> lastPeak.idx
  let rawShift = (lastPeak.idx - firstPeak.idx + P) % P;
  if (rawShift > P / 2) rawShift -= P;
  const shifted=!ties && rawShift!==0;
  const ambiguous=shifted && Math.abs(rawShift)*2===P;

  const fmt = n => n.toLocaleString('zh-CN', { maximumFractionDigits: 6 });
  const signedFmt = n => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n)) + ' ' + brief.unit;
  const annual=P===12&&cycles.every(c=>/^\d{4}\s*年$/.test(c.label))&&phases.every((p,i)=>p===(i+1)+'月');
  const week=P===7&&phases.join('')==='周一周二周三周四周五周六周日';
  const byWeek=week&&cycles.every(c=>/周$/.test(c.label));
  const calendarShift=byWeek&&lastPeak.idx-firstPeak.idx===rawShift;
  const pointName=byWeek?'高峰日':annual?'高峰月份':'高峰时间';
  const when=byWeek?'每周':annual?'每年':'每期';
  const cycleName=byWeek?'周':annual?'年':'期';
  const peakUnit=byWeek?'天':annual?'个月':'处';
  const peakWhere=oneHigh?winners[0]+' · '+highest.label:winners.length>1?winners.length+' '+cycleName+'并列最高':winners[0]+' · 并列';
  const ordered=peakSequence.length>58?'逐期结果见明细。':(byWeek?'按周':annual?'按年':'按期')+'依次是'+peaks.map(t=>t.label).join('、')+'。';
  // The question is WHEN the high occurred, not how many distinct positions
  // it happens to occupy. The readout and the warm turn must name the same record.
  const winnerValue=fmt(vMax)+' '+brief.unit;
  const rest=peaks.filter(p=>p.value!==vMax);
  const peakKind=byWeek?'单日':annual?'单月':'';
  const topTitle=winners.length>1?winners.length+' '+cycleName+'并列最高':
    byWeek?'最高的一天在'+winners[0]:annual?'最高的一个月在'+winners[0]:winners[0]+'的峰值最高';
  const winnerCaption=oneHigh?'其余 '+rest.length+' '+cycleName+'，'+peakKind+'最高为 '+fmt(Math.max(...rest.map(p=>p.value)))+' '+brief.unit+'。':
    winners.length>1?(winners.join('、').length<42?winners.join('、')+'都达到 '+winnerValue+'。':'这些周期的最高值相同。'):
    highest.indices.length===P?winners[0]+'各次读数都一样。':winners[0]+'有 '+highest.indices.length+' '+peakUnit+'并列最高。';
  const secondRead=ties?{value:'有并列',label:'不能只选一个'+(byWeek?'日期':'时间')}:
    stable?{value:firstPeak.label,label:when+'的'+pointName}:
    oneHigh?{value:highest.label,label:winners[0]+' · '+winnerValue+'（最高）'}:
    {value:'并列最高',label:winnerValue+' · '+winners.length+' '+cycleName};
  const peakArgument=ties?'有些时候并列最高':stable?when+'的'+pointName+'相同':pointName+'不固定';
  const compared=cycles.map((c,i)=>c.label+'为 '+fmt(peaks[i].value)).join('，')+' '+brief.unit+'。';
  const peakSentence=stable?(compared.length<=53?compared:cycles.length+' '+cycleName+'的最高值都出现在'+firstPeak.label+'。'):
    ties?(peakSequence.length>58?'逐期并列情况见明细。':resolvedSequence+'。')+'不能据此说高峰提前或推后。':ordered;
  const shiftCopy = ties ? '高峰有并列，无法判断早晚' : stable ? when+'都在'+firstPeak.label+'达到高峰' : sameEnds ?
    '中间变过，最后回到'+lastPeak.label : ambiguous ? '首末峰值相隔半圈' :
    calendarShift?'只比首尾两周，高峰从'+firstPeak.label+(rawShift<0?'提前':'推后')+'到'+lastPeak.label:'高峰从'+firstPeak.label+'变到'+lastPeak.label;
  const focusLabel = phases[targetPhase];
  const signedChange = signedFmt(deltaAtTarget);
  const report = '同看'+focusLabel+'，'+cycles[0].label+'为 '+fmt(firstAtTarget)+'，'+cycles[C-1].label+'为 '+fmt(lastAtTarget)+' '+brief.unit+'。';
  // Physical cylindrical helix geometry
  const R_IN = 0.79, R_MAX = 2.52, Y_LO = -1.96, Y_HI = 1.96;
  const THICK = 0.155;
  const totalSteps = C * P;
  const thetaOf = phaseFloat => (phaseFloat / P) * Math.PI * 2;
  const radOf = v => R_IN + (v / vMax) * (R_MAX - R_IN);
  const yOfStep = k => Y_LO + (Y_HI - Y_LO) * (k / Math.max(1, totalSteps - 1));
  const pt3 = (ang, r, y) => [r * Math.sin(ang), y, -r * Math.cos(ang)];

  const palette = [
    { top: '#83a4b5', wall: '#5c7f92', rim: '#3f6275' },
    { top: '#5a8ba6', wall: '#3c6b86', rim: '#295069' },
    { top: '#377094', wall: '#245373', rim: '#1a3f59' },
    { top: '#2b617d', wall: '#1d4961', rim: '#15364a' },
    { top: '#d96034', wall: '#b0431f', rim: '#e65d2e' },
  ];
  const colorForCycle = ci => winners.includes(cycles[ci].label)?palette[4]:palette[Math.min(ci,3)];

  // Precompute dense smooth sample points per cycle, preserving exact data vertices
  const SUB = 6;
  const samples = [];
  for (let ci = 0; ci < C; ci++) {
    for (let mi = 0; mi < P; mi++) {
      const k0 = ci * P + mi;
      const v0 = cycles[ci].values[mi];
      const nextStep = k0 + 1;
      if (nextStep < totalSteps) {
        const ci1 = Math.floor(nextStep / P), mi1 = nextStep % P;
        const v1 = cycles[ci1].values[mi1];
        for (let s = 0; s < SUB; s++) {
          const f = s / SUB;
          const k = k0 + f;
          const val = v0 + (v1 - v0) * f;
          const ang = thetaOf(mi + f);
          const r = radOf(val);
          const y = yOfStep(k);
          samples.push({ ci, mi, exact: s === 0, k, val, ang, r, y });
        }
      } else {
        samples.push({ ci, mi, exact: true, k: k0, val: v0, ang: thetaOf(mi), r: radOf(v0), y: yOfStep(k0) });
      }
    }
  }

  const stops = [
    {label:'看最高值',title:topTitle,copy:winnerCaption,method:'从下往上，每圈是一个周期。离中心越远，读数越大。',camera:{yaw:0,pitch:13,zoom:1.05,target:[1.22,0,0]},metric:{value:winnerValue,label:peakWhere}},
    {label:'找峰值',title:peakArgument,copy:peakSentence,method:'圆点标记每一期的峰值。转到俯视，比较各期峰值位置。',camera:{yaw:38,pitch:36,zoom:.95,target:[.96,0,-.75]},metric:secondRead},
    {label:'对齐周期',title:shiftCopy,copy:(ties?'并列时只比较同一时点的读数。':calendarShift&&shifted?'高峰日相差 '+Math.abs(rawShift)+' 天。':stable?'':resolvedSequence+'。')+report,camera:{yaw:0,pitch:90,zoom:.97,target:[1.27,0,0]},metric:{value:signedChange,label:focusLabel+' · '+cycles[C-1].label+'比'+cycles[0].label}}
  ];

  const columns = ['周期', '高峰时间', '最高（' + brief.unit + '）', phases[targetPhase] + ' 读数', '均值', ...phases];
  const rows = cycles.map((c, i) => {
    const avg = c.values.reduce((a, b) => a + b, 0) / P;
    return [c.label, peaks[i].label, fmt(peaks[i].value), fmt(c.values[targetPhase]), fmt(avg), ...c.values.map(fmt)];
  });

  const smooth = (a, b, x) => {
    const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };

  function draw(api, step, t = step) {
    const at = Number.isFinite(t) ? t : step, M=api.mark, small=M?.small;
    const axial = smooth(1.25, 1.95, at);
    const sideVis = 1 - smooth(1.1, 1.75, at);
    const midVis = smooth(0.35, 0.95, at);

    // 1. Base dial rings & spokes at bottom datum plane (always present for 3D grounding)
    const baseY = Y_LO - 0.16;
    const ringPts = (r, y, n = 48) => Array.from({ length: n + 1 }, (_, i) => pt3((i / n) * Math.PI * 2, r, y));
    api.line(ringPts(R_IN, baseY), '#8ca0a6', 1.1, { layer: -1.5, opacity: 0.55 });
    api.line(ringPts((R_IN + R_MAX) / 2, baseY), '#b5c1be', 0.85, { layer: -1.5, opacity: 0.48, dash: '4 5' });
    api.line(ringPts(R_MAX, baseY), '#9aa9a6', 1.0, { layer: -1.5, opacity: 0.52 });

    // Central spine & phase clock spokes
    api.line([[0, baseY, 0], [0, Y_HI + 0.22, 0]], '#5a7378', 1.2, { layer: -1.2, opacity: 0.45 + 0.2 * sideVis, dash: '4 4' });
    for (let m = 0; m < P; m++) {
      const ang = thetaOf(m);
      const isKey = m === targetPhase || peaks.some(pk=>pk.indices.includes(m));
      api.line(
        [pt3(ang, R_IN, baseY), pt3(ang, R_MAX + 0.1, baseY)],
        isKey ? '#b84b27' : '#b2beb9',
        isKey ? 1.4 : 0.75,
        { layer: -1.4, opacity: isKey ? 0.55 + 0.35 * axial : 0.38 + 0.25 * axial }
      );
    }

    // 2. Sculpted 3D helical ribbon mesh (constant world coordinates across all stops!)
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i], b = samples[i + 1];
      const pal = colorForCycle(a.ci);
      const isLast = winners.includes(cycles[a.ci].label);
      const inA = pt3(a.ang, R_IN, a.y), outA = pt3(a.ang, a.r, a.y);
      const inB = pt3(b.ang, R_IN, b.y), outB = pt3(b.ang, b.r, b.y);
      const outALo = pt3(a.ang, a.r, a.y - THICK), outBLo = pt3(b.ang, b.r, b.y - THICK);
      // Top sculpted ribbon deck
      api.face([inA, outA, outB, inB], pal.top, pal.top, { layer: 0.1 + a.ci * 0.04,strokeWidth:.8, opacity: (isLast ? 0.99 : 0.94)*(1-axial*.93) });
      // Outer architectural thickness skirt
      api.face([outA, outB, outBLo, outALo], pal.wall, pal.wall, { layer: 0.12 + a.ci * 0.04,strokeWidth:.8,opacity: (isLast ? 0.98 : 0.91)*(1-axial*.78) });
      // One engraved seam per actual observation. Interpolation steps are not observations.
      if(M){
        const rimA=pt3(a.ang,a.r-.027,a.y),rimB=pt3(b.ang,b.r-.027,b.y);
        if(a.exact)api.line([inA,outA],pal.rim,1.45,{layer:.126+a.ci*.04,opacity:.68*(1-axial)});
        if(a.r>R_IN+.05&&b.r>R_IN+.05)api.line([rimA,rimB],'#f5e2c4',1.7,{layer:.124+a.ci*.04,opacity:.8*(1-axial)});
        api.line([inA,inB],pal.rim,1.2,{layer:.125+a.ci*.04,opacity:.65*(1-axial)});
      }
      // Crisp luminous crest wire along outer edge
      api.line([outA, outB], pal.rim, isLast ? 3.7 : 2.1, { layer: 0.35 + a.ci * 0.03, opacity: isLast ? 0.98 : 0.86 });
    }

    // 3. Same-phase vertical alignment pillar(s) tying exact same phase across all cycles
    const targetPts = cycles.map((c, ci) => {
      const k = ci * P + targetPhase;
      return pt3(thetaOf(targetPhase), radOf(c.values[targetPhase]), yOfStep(k));
    });
    if(midVis>.02) {
      for(let i=0;i<C;i++)if(peaks[i].indices.length<P)for(const j of peaks[i].indices) {
        const pt=pt3(thetaOf(j),radOf(cycles[i].values[j]),yOfStep(i*P+j));
        api.dot(pt,'#fffaf0',6.2,{layer:1.43,opacity:midVis});
        api.dot(pt,winners.includes(cycles[i].label)?'#b34523':'#234d71',4.3,{layer:1.45,opacity:midVis});
      }
    }
    if (axial > 0.02) {
      for (let ci = 0; ci < C - 1; ci++) {
        api.line([targetPts[ci], targetPts[ci + 1]], '#b84b27', 1.6, { layer: 0.9, dash: '5 4', opacity: axial * 0.82 });
      }
      targetPts.forEach((pt, ci) => {
        const isLast = winners.includes(cycles[ci].label);
        api.dot(pt, '#fcf8ee', isLast ? 6.4 : 4.8, { layer: 1.1, opacity: axial });
        api.dot(pt, isLast ? '#e65d2e' : '#2a5d7c', isLast ? 4.4 : 3.2, { layer: 1.2, opacity: axial });
      });
    }

    // 4. Side/Oblique cycle elevation labels (fade out in pure axial top view)
    if (!M&&sideVis > 0.04) {
      cycles.forEach((c, ci) => {
        const k = ci * P;
        const y = yOfStep(k);
        const sidePt = [-3.02,y,0];
        const pal = colorForCycle(ci);
        api.line([pt3(Math.PI * 1.5, R_IN, y), pt3(Math.PI * 1.5, R_MAX + 0.32, y)], pal.rim, 0.9, { layer: 0.8, dash: '3 4', opacity: sideVis * 0.55 });
        api.label(sidePt, c.label, {
          anchor: 'end', dx: -5, dy: 4, size: 15, weight: ci === C - 1 ? 740 : 600,
          color: ci === C - 1 ? '#b84324' : '#334d56', opacity: sideVis, layer: 2.2
        });
      });
    }

    // 5. Axial Phase Dial annotations & exact radial expansion caliper (Stop 3)
    if (axial > 0.04) {
      for (let m = 0; m < P; m++) {
        const ang = thetaOf(m);
        const lp = pt3(ang, R_MAX + 0.38, Y_HI);
        const isTarget = m === targetPhase;
        const isOldPeak = shifted && m === firstPeak.idx;
        if(!M)api.label(lp, phases[m], {
          anchor: 'middle', dy: 5, size: isTarget ? 16 : 13.5,
          weight: isTarget || isOldPeak ? 760 : 580,
          color: isTarget ? '#b84324' : isOldPeak ? '#2c5c7a' : '#4a5e58',
          opacity: axial, layer: 2.3
        });
      }

      // Direct radial caliper on targetPhase spoke between Cycle 0 and Cycle C-1
      const angT = thetaOf(targetPhase);
      const p0 = targetPts[0];
      const p1 = targetPts[C-1];
      api.line([p0, p1], '#e65d2e', 3.6, { layer: 1.6, opacity: axial });
      api.dot(p0, '#2a5d7c', 4.6, { layer: 1.7, opacity: axial });
      api.dot(p1, '#e65d2e', 5.2, { layer: 1.7, opacity: axial });
      const midR = (radOf(firstAtTarget) + radOf(lastAtTarget)) / 2;
      const perpAng = angT + (Math.sin(angT) >= 0 ? -0.22 : 0.22);
      const labelPos = pt3(perpAng, Math.min(R_MAX + 0.05, midR + 0.38), Y_HI + 0.12);
      if(!M&&[...signedFmt(deltaAtTarget)].length<=11)api.label(labelPos, signedFmt(deltaAtTarget), {
        anchor: Math.sin(angT) >= 0 ? 'end' : 'start',
        dx: Math.sin(angT) >= 0 ? -6 : 6,
        dy: -4,
        size: 17,
        weight: 760,
        color: '#b84324',
        opacity: axial,
        layer: 2.5
      });

      // If peak phase drifted across cycles, draw an unmistakable angular shift arc!
      if (shifted && !ambiguous) {
        const a0 = thetaOf(firstPeak.idx);
        const a1 = a0 + (rawShift / P) * Math.PI * 2;
        const arcR = R_IN * 0.62;
        const arcPts = Array.from({ length: 17 }, (_, i) => pt3(a0 + (a1 - a0) * (i / 16), arcR, Y_HI + 0.1));
        api.line(arcPts, '#235c84', 2.4, { layer: 1.65, opacity: axial });
        api.dot(arcPts[arcPts.length - 1], '#e65d2e', 3.6, { layer: 1.75, opacity: axial });
      }
    }
    if(M){
      if(M.hero)return;
      // A small horizontal key stays anchored to each real turn. The callouts
      // compare local peaks; only the actual high cycle gets the hot pigment.
      const nameColor=i=>winners.includes(cycles[i].label)?'warm':'cool';
      const room=small?213:242;
      const x=M.right-room/2;
      const gap=small?93:89,top=280-((C-1)*gap/2);
      const toY=i=>top+gap*(C-1-i);
      const dial=smooth(1.38,1.84,at);
      const cp=1-smooth(1.16,1.56,at);
      if(cp>.01){
        const phase=t<.58?(byWeek?'各周最高值':annual?'各年最高值':'各期最高值'):pointName;
        const op0=1-smooth(.28,.56,at),op1=smooth(.62,.98,at);
        M.text(x,33,phase,{color:'muted',opacity:Math.max(op0,op1)*cp,size:20});
        for(let ci=0;ci<C;ci++){
          const color=nameColor(ci),cy=toY(ci);
          const idx=peaks[ci].indices;
          if(idx.length<P){
            const marks=idx.map(j=>M.project(pt3(thetaOf(j),radOf(cycles[ci].values[j]),yOfStep(ci*P+j))));
            const tail=marks.reduce((a,z)=>z[0]>a[0]?z:a);
            if(tail[0]<x-room*.44-24){
              const line=[tail,[x-room*.58,cy],[x-room*.47,cy]];
              M.line(line,'page',3.5,{opacity:cp*.80});M.line(line,color,1.6,{opacity:cp*.94});
            }
            for(const [px,py]of marks)M.dot(px,py,5.5,color,{stroke:'page',weight:2.5,opacity:cp});
          }
          M.text(x,cy-(small?13:7),cycles[ci].label,{size:21,opacity:cp,color:'muted',weight:560,max:room-14});
          const multi=peaks[ci].indices.length>2,flat=peaks[ci].indices.length===P;
          const phaseText=flat?'全期持平':multi?peaks[ci].indices.length+' 处并列':peaks[ci].label;
          M.text(x,cy+(small?31:27),fmt(peaks[ci].value)+' '+brief.unit,{size:27,max:room-5,opacity:op0*cp,color,weight:725});
          M.text(x,cy+(small?31:27),phaseText,{size:27,max:room-5,opacity:op1*cp,color,weight:725});
        }
      }
      if(dial>.01){
        const center=M.project([0,Y_HI,0]);
        const omit=small&&Math.abs((api.camera?.pitch||90)-90)>15;
        for(let m=0;m<P;m++){
          const ang=thetaOf(m),p=pt3(ang,R_MAX+.39,Y_HI),[x,y]=M.project(p);
          const [a,b]=M.project(pt3(ang,R_MAX+.13,Y_HI));
          const key=m===targetPhase||peaks.some(p=>p.indices.includes(m));
          if(omit&&!key)continue;
          const tone=m===targetPhase?'warm':key?'cool':'muted';
          M.line([[a,b],[x+(a-x)*.64,y+(b-y)*.64]],tone,key?2:1,{opacity:dial});
          M.text(x,M.cap(y+7,35,537),phases[m],{color:tone,opacity:dial,max:P>9?87:100,weight:key?760:480,size:key?23:19});
        }
        const col=small?M.right-87:M.right-117;

        const title=focusLabel+' · '+brief.unit;
        M.text(col,62,title,{color:'pen',size:24,weight:740,max:small?175:232,opacity:dial});
        M.line([[col-(small?81:104),85],[col+(small?81:104),85]],'rule',1.4,{opacity:dial});
        const hh=Math.min(93,348/Math.max(1,C-1)),base=297-hh*(C-1)/2;
        for(let i=0;i<C;i++){
          const cy=base+(C-1-i)*hh,c=cycles[i],v=c.values[targetPhase],color='pen';
          M.text(col,cy-(small?12:5),c.label,{size:20,weight:600,max:small?172:218,opacity:dial,color:nameColor(i)});
          M.text(col,cy+(small?31:27),fmt(v),{size:26,weight:735,max:small?165:214,opacity:dial,color});
        }
        if(!shifted||ambiguous)M.text(center[0],center[1]+7,focusLabel,{size:23,color:'warm',opacity:dial,max:86,weight:750});
      }
    }

  }

  return {
    name: '周期螺旋',topic:'各期高峰 · '+brief.unit,orientation:'每圈是一期，离中心越远，读数越大。',motionMs:[1180,1370],
    columns,
    rows,
    stops,
    draw,
    solution: {
      phases: P,
      cycles: C,
      firstPeakPhase: phases[firstPeak.idx],
      lastPeakPhase: phases[lastPeak.idx],
      phaseShift: ties||ambiguous ? null : rawShift,
      stable, sameEnds, winners, peaks, targetPhase, ties,
      deltaAtTarget,
      vMax,
    },
  };
}
