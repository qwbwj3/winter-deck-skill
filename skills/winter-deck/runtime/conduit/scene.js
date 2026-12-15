(() => {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // Minimal 4x4 matrix math (column-major for WebGL 2)
  const mat4 = {
    // One common scale, including the end view. A farther station is never
    // mistaken for a smaller bore because of perspective foreshortening.
    ortho(w,h,scale,ox,oy) {
      return new Float32Array([
        2*scale/w,0,0,0, 0,2*scale/h,0,0, 0,0,-2/60,0,
        ox*2/w-1,1-oy*2/h,-1,1]);
    },
    lookAt(eye, target, up) {
      let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
      let rl = 1 / Math.hypot(zx, zy, zz); zx *= rl; zy *= rl; zz *= rl;
      let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
      rl = 1 / (Math.hypot(xx, xy, xz) || 1); xx *= rl; xy *= rl; xz *= rl;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return new Float32Array([
        xx, yx, zx, 0,
        xy, yy, zy, 0,
        xz, yz, zz, 0,
        -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
        -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
        -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
        1,
      ]);
    },
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
          o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
        }
      }
      return o;
    },
    project(vp, p, w, h) {
      const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12];
      const y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
      const z = vp[2] * p[0] + vp[6] * p[1] + vp[10] * p[2] + vp[14];
      const cw = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
      if (cw <= 0.05) return null;
      return { x: (x / cw * 0.5 + 0.5) * w, y: (0.5 - y / cw * 0.5) * h, z: z / cw };
    },
  };

  // Vertex Shader (GLSL ES 3.00)
  // aMeta: x = axial position, y = flow cue, z = minimum / fluid shading cue
  const VS = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 aPos;
    layout(location=1) in vec3 aNorm;
    layout(location=2) in vec3 aMeta;
    layout(location=3) in float aMat;
    uniform mat4 uVP;
    out vec3 vPos;
    out vec3 vNorm;
    out vec3 vMeta;
    out float vMat;
    void main() {
      vPos = aPos;
      vNorm = aNorm;
      vMeta = aMeta;
      vMat = aMat;
      gl_Position = uVP * vec4(aPos, 1.0);
    }
  `;

  // Fragment Shader: Calibrated Linear-Space Cook-Torrance GGX PBR + ACES Tone-Mapping
  // Warm Gallery Daylight (#efece4) — Zero Neon / Zero Light Pollution
  const FS = `#version 300 es
    precision highp float;
    in vec3 vPos;
    in vec3 vNorm;
    in vec3 vMeta;
    in float vMat;
    uniform vec3 uEye;
    uniform float uFlowPhase;
    out vec4 fragColor;

    const float PI = 3.14159265;
    uniform vec3 uGround;
    uniform vec3 uInk;
    uniform float uCount;

    vec3 toLinear(vec3 c) { return pow(max(c, vec3(0.0)), vec3(2.2)); }
    vec3 aces(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    float D_GGX(float NdotH, float rough) {
      float a = rough * rough;
      float a2 = a * a;
      float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
      return a2 / (PI * d * d + 1e-5);
    }
    float G_Schlick(float NdotV, float rough) {
      float k = (rough + 1.0) * (rough + 1.0) * 0.125;
      return NdotV / (NdotV * (1.0 - k) + k + 1e-5);
    }
    vec3 F_Schlick(float cosT, vec3 F0) {
      return F0 + (1.0 - F0) * pow(clamp(1.0 - cosT, 0.0, 1.0), 5.0);
    }

    vec3 pbrShade(vec3 albedoSRGB, float rough, float metallic, vec3 N, vec3 V, float ao) {
      vec3 albedo = toLinear(albedoSRGB);
      vec3 F0 = mix(vec3(0.04), albedo, metallic);
      float NdotV = max(dot(N, V), 0.001);

      vec3 L1 = normalize(vec3(0.46, 0.88, 0.64));
      vec3 C1 = vec3(1.16, 1.11, 1.03) * 2.15;
      vec3 L2 = normalize(vec3(-0.72, 0.52, 0.25));
      vec3 C2 = vec3(0.84, 0.90, 0.97) * 0.72;
      vec3 L3 = normalize(vec3(-0.18, 0.44, -0.88));
      vec3 C3 = vec3(1.04, 0.98, 0.90) * 0.58;

      vec3 Lo = vec3(0.0);
      for (int i = 0; i < 3; i++) {
        vec3 L = i == 0 ? L1 : (i == 1 ? L2 : L3);
        vec3 C = i == 0 ? C1 : (i == 1 ? C2 : C3);
        vec3 H = normalize(V + L);
        float NdotL = max(dot(N, L), 0.0);
        if (NdotL > 0.0) {
          float D = D_GGX(max(dot(N, H), 0.0), rough);
          float G = G_Schlick(NdotV, rough) * G_Schlick(NdotL, rough);
          vec3 F = F_Schlick(max(dot(H, V), 0.0), F0);
          vec3 spec = (D * G * F) / (4.0 * NdotV * NdotL + 0.001);
          vec3 kD = (vec3(1.0) - F) * (1.0 - metallic);
          Lo += (kD * albedo / PI + spec) * C * NdotL;
        }
      }

      vec3 sky = toLinear(vec3(0.95, 0.94, 0.91));
      vec3 gnd = toLinear(vec3(0.56, 0.54, 0.49));
      vec3 hemi = mix(gnd, sky, N.y * 0.5 + 0.5);
      vec3 ambient = hemi * albedo * (1.0 - metallic * 0.55) * 0.42 * ao;

      vec3 R = reflect(-V, N);
      float envBand = smoothstep(-0.2, 0.85, R.y);
      vec3 envSpec = mix(toLinear(vec3(0.62, 0.60, 0.56)), toLinear(vec3(1.0, 0.99, 0.96)), envBand);
      vec3 Fenv = F_Schlick(NdotV, F0);
      vec3 ibl = envSpec * Fenv * (1.0 - rough * 0.72) * 0.34 * ao;

      // Two reflected strip lights delineate the bevels. They do not
      // alter any measurement surface or wash out the interior recess.
      float strip=exp(-pow(abs(R.y-.56)/(.028+rough*.16),2.))*.83;
      strip+=exp(-pow(abs(R.y+.19)/(.05+rough*.21),2.))*.36;
      vec3 hdr=ambient+Lo+ibl+strip*Fenv*(.34+.45*metallic)*ao;
      return pow(aces(hdr), vec3(1.0 / 2.2));
    }

    void main() {
      vec3 N = normalize(vNorm);
      vec3 V = normalize(uEye - vPos);
      int matId = int(vMat + 0.5);

      // Matte ground, softly grounded under the actual pipe only.
      if (matId == 2) {
        float dxPipe = max(abs(vPos.x) - 2.8, 0.0);
        float soft = length(vec2(dxPipe, (vPos.z + .07) * 1.45));
        float occlusion = 0.22 * exp(-soft * soft * 1.48);
        float stepSize = 5.6 / uCount;
        vec2 q = vec2(abs(mod(vPos.x+2.8+.5*stepSize,stepSize)-stepSize*.5),abs(vPos.z));
        float da = length(max(q - vec2(.135,.35),vec2(0.)));
        occlusion += (1.-smoothstep(2.98,3.38,abs(vPos.x))) * (.28*exp(-da*da*156.)+.16*exp(-da*da*26.));
        fragColor = vec4(uGround * (1.0-occlusion),1.);
        return;
      }

      // 0: Outer sculpted matte porcelain/stoneware conduit shell
      if (matId == 0) {
        // Subtle architectural circumferential machining rings every stage fraction
        float ringCoord = vMeta.x * 24.0;
        float rDist = abs(fract(ringCoord) - 0.5);
        float rLine = 1.0 - smoothstep(0.0, max(fwidth(ringCoord) * 1.3, 0.025), rDist);
        vec3 porcelain = vec3(.895,.893,.841);
        // Subtle warm-clay shading on bottleneck constriction zone (restrained, never neon)
        porcelain = mix(porcelain, vec3(0.84, 0.77, 0.72), vMeta.z * 0.35);
        porcelain = mix(porcelain, vec3(0.64, 0.61, 0.56), rLine * 0.16);
        float ao = 0.76 + 0.24 * smoothstep(-0.65, 0.55, N.y);
        fragColor = vec4(pbrShade(porcelain, 0.44, 0.02, N, V, ao), 1.0);
        return;
      }

      // 7: Inner glazed stoneware cavity (slightly darker cool mineral ceramic for clear contrast with fluid)
      if (matId == 7) {
        vec3 innerCol = vec3(0.32, 0.395, 0.409);
        // Depth cavity AO: deeper back & bottom cavity naturally darker
        float ao = 0.48 + 0.34 * smoothstep(-0.65, 0.65, vPos.z + 0.35);
        fragColor = vec4(pbrShade(innerCol, 0.56, 0.02, N, V, ao), 1.0);
        return;
      }

      // 8: CNC-milled ceramic cutaway bevel rim (crisp bone-white porcelain cross-section!)
      if (matId == 8) {
        vec3 rimCol = vec3(0.95, 0.93, 0.89);
        fragColor = vec4(pbrShade(rimCol, 0.34, 0.02, N, V, 0.96), 1.0);
        return;
      }

      // A cue to the direction of work, not a simulation of pressure.
      if (matId == 9) {
        float lead = vPos.x * 6.7 - uFlowPhase * 4.4;
        float wave = sin(lead + vPos.z*1.76 + vPos.y*1.1);
        float fine = sin(lead*2.4-.8*vPos.z);
        vec3 normal = normalize(N+vec3(wave*.021,0.,fine*.019));
        float rim = pow(1.-max(0.0,dot(V,normal)),3.);
        float fluidDepth = smoothstep(-.68,.65,vPos.y);
        vec3 base=mix(uInk*.66,uInk*1.08,fluidDepth);
        vec3 color=pbrShade(base,.225,.025,normal,V,.9);
        float face = smoothstep(.15,.91,N.y);
        color+=vec3(.031,.06,.064)*smoothstep(.68,1.,wave)*(.28+face*.72);
        color+=vec3(.21,.212,.20)*rim*(.57+.25*wave);
        fragColor=vec4(color,1.);return;
      }

      // 1: Honed stone plinths
      if (matId == 1) {
        float hFade = smoothstep(-1.25, -0.35, vPos.y);
        vec3 stone = mix(vec3(.37,.40,.39),vec3(.56,.59,.56), hFade);
        fragColor = vec4(pbrShade(stone, 0.76, 0.02, N, V, 0.72 + 0.28 * hFade), 1.0);
        return;
      }

      // 3: Vermilion lacquer (currently limiting station)
      // 4: Anodized graphite
      // 5: Brushed Antique Brass (Machined flange rings & outlet gauge bezels)
      // 6: Brushed Steel (Precision pins / shafts)
      vec3 mAlb = matId == 3 ? vec3(.845,.196,.057)
                : matId == 4 ? vec3(.188,.24,.26)
                : matId == 5 ? vec3(.866,.653,.352)
                : vec3(.69,.73,.74);
      float mRough = matId == 3 ? 0.26 : matId == 4 ? 0.38 : matId == 5 ? 0.31 : 0.30;
      float mMet = matId == 5 ? 0.84 : matId == 6 ? 0.72 : matId == 4 ? .56 : .06;
      fragColor = vec4(pbrShade(mAlb, mRough, mMet, N, V, 0.92), 1.0);
    }
  `;

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    return sh;
  }

  const X_START=-2.80, X_END=2.80, X_LEN=X_END-X_START, FLOOR_Y=-1.20, WALL=.055;
  function gpu(gl, model, palette) {
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);

    const U = name => gl.getUniformLocation(prog, name);
    const uVP=U('uVP'), uEye=U('uEye'), uFlowPhase=U('uFlowPhase');
    const rgb=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)/255);
    const paper=rgb(palette.ground);
    gl.uniform3fv(U('uGround'),paper);
    gl.uniform3fv(U('uInk'),rgb(palette.water));
    gl.uniform1f(U('uCount'),model.count);
    const stageCenterX=i=>X_START+((i+.5)/model.count)*X_LEN;
    const jointX=j=>X_START+(j/model.count)*X_LEN;

    // Static floor VAO (never needs rebuilding)
    const floorVerts = [];
    {
      const F = 18;
      const push = p => floorVerts.push(p[0], p[1], p[2], 0, 1, 0, 0, 0, 0, 2);
      push([-F, FLOOR_Y, -F]); push([-F, FLOOR_Y, F]); push([F, FLOOR_Y, F]);
      push([-F, FLOOR_Y, -F]); push([F, FLOOR_Y, F]); push([F, FLOOR_Y, -F]);
    }
    const stride = 10 * 4;
    const setupVao = (buf, data, usage) => {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      if (data) gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 24);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 36);
      return vao;
    };

    const floorBuf = gl.createBuffer();
    const floorVao = setupVao(floorBuf, new Float32Array(floorVerts), gl.STATIC_DRAW);
    const dynBuf = gl.createBuffer();
    const dynVao = setupVao(dynBuf, null, gl.DYNAMIC_DRAW);
    let dynCount = 0, fluidStart = 0, fluidEnd = 0;

    // Mesh builder helpers
    function addQuad(arr, a, b, c, d, na, nb, nc, nd, ma, mb, mc, md, mat) {
      arr.push(
        a[0], a[1], a[2], na[0], na[1], na[2], ma[0], ma[1], ma[2], mat,
        b[0], b[1], b[2], nb[0], nb[1], nb[2], mb[0], mb[1], mb[2], mat,
        c[0], c[1], c[2], nc[0], nc[1], nc[2], mc[0], mc[1], mc[2], mat,
        a[0], a[1], a[2], na[0], na[1], na[2], ma[0], ma[1], ma[2], mat,
        c[0], c[1], c[2], nc[0], nc[1], nc[2], mc[0], mc[1], mc[2], mat,
        d[0], d[1], d[2], nd[0], nd[1], nd[2], md[0], md[1], md[2], mat,
      );
    }

    function addFlatQuad(arr, a, b, c, d, n, meta, mat) {
      addQuad(arr, a, b, c, d, n, n, n, n, meta, meta, meta, meta, mat);
    }

    function addBox(arr, cx, cy, cz, sx, sy, sz, mat) {
      const hx = sx / 2, hy = sy / 2, hz = sz / 2;
      const m = [0, 0, 0];
      // +Z, -Z, +X, -X, +Y, -Y
      addFlatQuad(arr, [cx - hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz + hz], [0, 0, 1], m, mat);
      addFlatQuad(arr, [cx + hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz - hz], [cx - hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz - hz], [0, 0, -1], m, mat);
      addFlatQuad(arr, [cx + hx, cy - hy, cz + hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy + hy, cz - hz], [cx + hx, cy + hy, cz + hz], [1, 0, 0], m, mat);
      addFlatQuad(arr, [cx - hx, cy - hy, cz - hz], [cx - hx, cy - hy, cz + hz], [cx - hx, cy + hy, cz + hz], [cx - hx, cy + hy, cz - hz], [-1, 0, 0], m, mat);
      addFlatQuad(arr, [cx - hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz + hz], [cx + hx, cy + hy, cz - hz], [cx - hx, cy + hy, cz - hz], [0, 1, 0], m, mat);
      addFlatQuad(arr, [cx - hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz - hz], [cx + hx, cy - hy, cz + hz], [cx - hx, cy - hy, cz + hz], [0, -1, 0], m, mat);
    }

    // Revolve a machinist's section about X. Both sides and the inner wall
    // are closed. The measured radius is the FLAT of the inner land; neither
    // a rounded lip nor a decorative endplate can reduce the opening.
    const ringLut=new Map();
    function turn(arr,xc,yc,zc,profile,mat,seg,start=0,end=2*Math.PI){
      const key=seg+':'+start+':'+end;
      if(!ringLut.has(key))ringLut.set(key,Array.from({length:seg+1},(_,j)=>{
        const t=lerp(start,end,j/seg);return [Math.sin(t),Math.cos(t)]
      }));
      const circle=ringLut.get(key),meta=[0,0,0];
      for(let j=0;j<profile.length;j++){
        const [d0,r0]=profile[j],[d1,r1]=profile[(j+1)%profile.length];
        const len=Math.hypot(d1-d0,r1-r0);
        if(len<=1e-8)continue;
        const ax=(r1-r0)/len,rr=(d0-d1)/len;
        const pt=(o,r,[y,z])=>[xc+o,yc+y*r,zc+z*r];
        const normal=([y,z])=>[ax,rr*y,rr*z];
        let a=pt(d0,r0,circle[0]),b=pt(d1,r1,circle[0]),n=normal(circle[0]);
        for(let k=1;k<=seg;k++){
          const c=pt(d1,r1,circle[k]),d=pt(d0,r0,circle[k]),m=normal(circle[k]);
          addQuad(arr,a,b,c,d,n,n,m,m,meta,meta,meta,meta,mat);
          a=d;b=c;n=m
        }
      }
    }
    function addPipeRing(arr,x,w,ri,ro,mat,seg=64,a=0,b=Math.PI*2){
      const cut=Math.min(w*.43,(ro-ri)*.27,.013);
      turn(arr,x,0,0,[[-w+cut,ri],[w-cut,ri],[w,ri+cut],[w,ro-cut],
         [w-cut,ro],[-w+cut,ro],[-w,ro-cut],[-w,ri+cut]],mat,seg,a,b)
    }
    function flange(v,x,r,sign){
      const R=r+WALL+.063;
      addPipeRing(v,x,.062,r,R,4,96);
      addPipeRing(v,x+sign*.058,.013,r+.007,r+.031,5,96);
      addPipeRing(v,x-sign*.036,.012,R-.003,R+.006,5,96);
      addPipeRing(v,x+sign*.036,.006,R-.004,R+.004,6,96);
      const count=r<.12?4:r<.37?8:12;
      for(let j=0;j<count;j++){
        const t=2*Math.PI*(j+.5)/count,dist=R-.044;
        const y=dist*Math.sin(t),z=dist*Math.cos(t);
        turn(v,x+sign*.064,y,z,[[-.008,0],[.008,0],[.008,.018],[-.008,.018]],6,8);
      }
    }

    // Reuse storage on every live change. Only upload a new mesh when an
    // aperture changes, a collar changes role or the longitudinal window closes.
    const v={
      a:new Float32Array(1200000),length:0,
      push(){
        const n=arguments.length;
        if(this.length+n>this.a.length){
          const temp=new Float32Array(this.a.length*2);temp.set(this.a);this.a=temp
        }
        for(let i=0;i<n;i++)this.a[this.length++]=arguments[i]
      }
    };
    function rebuildGeometry(caps,showBottleneckCue=1,closure=0) {
      const st = model.solveState(caps);
      v.length=0;
      const AX=24*model.count,SEG=64;
      // A side section is a teaching cut, not a hole in the pipeline.
      // Close it continuously as the observer moves down the common axis.
      const TH_TOP=.36*Math.PI*(1-closure);
      const TH_BOT=Math.PI*(1.82+.18*closure);

      const samples = [];
      for (let k = 0; k <= AX; k++) {
        const s = k / AX;
        const sm = model.sampleAxial(s, st);
        samples.push({ s, x: X_START + s * X_LEN, ...sm });
      }

      // Compute smooth axial radial slope dR/dX for realistic cylindrical normals
      const slopes = samples.map((cur, k) => {
        const prev = samples[Math.max(0, k - 1)];
        const next = samples[Math.min(AX, k + 1)];
        return (next.r - prev.r) / Math.max(1e-4, next.x - prev.x);
      });

      // 1. Sculpted Ceramic Cutaway Pipe (Outer wall mat 0, Inner cavity mat 7, CNC cut bevel rims mat 8)
      for (let k = 0; k < AX; k++) {
        const A = samples[k], B = samples[k + 1];
        const slA = slopes[k], slB = slopes[k + 1];
        const roA = A.r + WALL, roB = B.r + WALL;
        const riA = A.r, riB = B.r;
        const mA = [A.s, A.velocity, A.bnWeight * showBottleneckCue];
        const mB = [B.s, B.velocity, B.bnWeight * showBottleneckCue];

        for (let j = 0; j < SEG; j++) {
          const t0 = lerp(TH_TOP, TH_BOT, j / SEG);
          const t1 = lerp(TH_TOP, TH_BOT, (j + 1) / SEG);
          const cz0 = Math.cos(t0), sy0 = Math.sin(t0);
          const cz1 = Math.cos(t1), sy1 = Math.sin(t1);

          // Outer surface normals account for Venturi taper slope
          const nOut = (sl, sy, cz) => {
            const nl = Math.hypot(-sl, sy, cz) || 1;
            return [-sl / nl, sy / nl, cz / nl];
          };
          const nIn = (sl, sy, cz) => {
            const nl = Math.hypot(sl, -sy, -cz) || 1;
            return [sl / nl, -sy / nl, -cz / nl];
          };

          // Outer ceramic shell (mat 0)
          addQuad(v,
            [A.x, sy0 * roA, cz0 * roA], [B.x, sy0 * roB, cz0 * roB],
            [B.x, sy1 * roB, cz1 * roB], [A.x, sy1 * roA, cz1 * roA],
            nOut(slA, sy0, cz0), nOut(slB, sy0, cz0),
            nOut(slB, sy1, cz1), nOut(slA, sy1, cz1),
            mA, mB, mB, mA, 0);

          // Inner ceramic cavity (mat 7)
          addQuad(v,
            [A.x, sy1 * riA, cz1 * riA], [B.x, sy1 * riB, cz1 * riB],
            [B.x, sy0 * riB, cz0 * riB], [A.x, sy0 * riA, cz0 * riA],
            nIn(slA, sy1, cz1), nIn(slB, sy1, cz1),
            nIn(slB, sy0, cz0), nIn(slA, sy0, cz0),
            mA, mB, mB, mA, 7);
        }

        // Top & Bottom CNC-milled stoneware cutaway rim strips (mat 8)
        if(closure<1)for (const [th, dir] of [[TH_TOP, -1], [TH_BOT, 1]]) {
          const cz = Math.cos(th), sy = Math.sin(th);
          // Tangent normal perpendicular to radial vector along cut plane
          const nRim = [0, cz * dir, -sy * dir];
          addFlatQuad(v,
            [A.x, sy * riA, cz * riA], [B.x, sy * riB, cz * riB],
            [B.x, sy * roB, cz * roB], [A.x, sy * roA, cz * roA],
            nRim, mA, 8);
        }
      }

      // 2. Real-time Internal Laminar Fluid Volume (mat 9)
      // Fills bottom of pipe up to ySurf = -r + 2 * r * fill
      fluidStart = v.length / 10;
      const fy = sm => -sm.r + 2 * sm.r * clamp(sm.fill, 0.12, 0.94);
      const halfChord = (r, y) => Math.sqrt(Math.max(0,r*r-y*y));
      // Share the surfacing normals at every joint: the highlight runs
      // along a continuous flow instead of breaking into flat trapezoids.
      const surface=samples.map(p=>clamp(fy(p),-p.r*.937,p.r*.937));
      const tops=surface.map((height,k)=>{
        const a=Math.max(0,k-1),b=Math.min(AX,k+1);
        const slope=(surface[b]-surface[a])/(samples[b].x-samples[a].x);
        const m=1/Math.hypot(slope,1);
        return [-slope*m,m,0]
      });

      for (let k = 0; k < AX; k++) {
        const A = samples[k], B = samples[k + 1];
        const rA=A.r*.992, rB=B.r*.992;
        const yA=surface[k],yB=surface[k+1];
        const cA = halfChord(rA, yA), cB = halfChord(rB, yB);
        const mA = [A.s, A.velocity, A.pressure];
        const mB = [B.s, B.velocity, B.pressure];

        // Front chord z is clipped gently by the cutaway angle at top if fill is very high
        const zFrontA = cA * 0.96, zFrontB = cB * 0.96;
        const zBackA = -cA * 0.96, zBackB = -cB * 0.96;

        // Top free liquid surface (facing +Y with gentle axial slope normal)
        addQuad(v,
          [A.x, yA, zFrontA], [B.x, yB, zFrontB],
          [B.x, yB, zBackB], [A.x, yA, zBackA],
          tops[k], tops[k+1], tops[k+1], tops[k], mA, mB, mB, mA, 9);

        // Front cutaway liquid meniscus face (facing +Z, from bottom cutaway edge up to ySurf!)
        const yCutA = Math.sin(1.82*Math.PI)*rA;
        const yCutB = Math.sin(1.82*Math.PI)*rB;
        if (yA > yCutA || yB > yCutB) {
          const zBotA = Math.cos(1.82*Math.PI)*rA * 0.97;
          const zBotB = Math.cos(1.82*Math.PI)*rB * 0.97;
          addQuad(v,
            [A.x, Math.min(yA, yCutA), zBotA], [B.x, Math.min(yB, yCutB), zBotB],
            [B.x, yB, zFrontB], [A.x, yA, zFrontA],
            [0, 0.12, 0.99], [0, 0.12, 0.99], [0, 0.12, 0.99], [0, 0.12, 0.99],
            mA, mB, mB, mA, 9);
        }
      }

      fluidEnd = v.length / 10;
      // 3. Machined Antique Brass Flange Rings at Inlet, Stage Joints, and Outlet (mat 5)
      for (let j = 0; j <= model.count; j++) {
        const s = j / model.count;
        const sm = model.sampleAxial(s, st);
        const x = jointX(j);
        const isEnd = j === 0 || j === model.count;
        if(isEnd)flange(v,x,sm.r,j===0?-1:1);
        else{
          // The structural joint is a shallow satin band. The measuring
          // plane sits in the straight section, never on this transition.
          addPipeRing(v,x,.030,sm.r+.002,sm.r+WALL+.021,6,58,TH_TOP,TH_BOT);
          addPipeRing(v,x,.012,sm.r+WALL+.018,sm.r+WALL+.024,4,58,TH_TOP,TH_BOT)
        }
      }

      // Station planes are actual annuli, not outlet decorations. Their holes
      // have exactly the same radii as the corresponding tube centre sections.
      // An observer along x sees the *intersection* of these openings.
      for (const d of st.stages) {
        const highlight=d.isBottleneck && showBottleneckCue>.5;
        const x=stageCenterX(d.index),r=d.radius,ro=r+WALL+(highlight?.041:.018);
        addPipeRing(v,x,highlight?.052:.027,r,ro,highlight?3:4,80);
        if(highlight){
          for(const sign of [-1,1])addPipeRing(v,x+sign*.049,.005,ro-.016,ro-.006,5,72)
        }
      }

      // Rounded twin feet sit below each stationary joint. Their height
      // follows the wall, never cutting into the measured bore.
      for(let j=0;j<=model.count;j++){
        const x=jointX(j),r=model.sampleAxial(j/model.count,st).r;
        const end=j===0||j===model.count;
        const top=-(r+WALL+(end?.047:.013)),h=top-FLOOR_Y;
        const width=end?.295:.248;
        addBox(v,x,FLOOR_Y+.024,0,width,.048,.76,4);
        addBox(v,x,FLOOR_Y+.060,0,width-.032,.026,.70,6);
        addBox(v,x,FLOOR_Y+.073+(h-.073)*.5,0,.094,h-.073,.205,1);
        addBox(v,x,top-.028,0,.148,.056,.26,4);
      }
      const f32=v.a.subarray(0,v.length);
      dynCount = f32.length / 10;
      gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
      gl.bufferData(gl.ARRAY_BUFFER, f32, gl.DYNAMIC_DRAW);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(...paper,1);
    let shapeKey='';
    return (cam, vp, state, active, phase) => {
      const closure=Math.round(28*smooth((cam.alignment-.008)/.51))/28;
      const key=state.capacities.join(',')+'|'+Number(active)+'|'+closure;
      if (key!==shapeKey) { rebuildGeometry(state.capacities,Number(active),closure);shapeKey=key; }
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(prog);
      gl.uniformMatrix4fv(uVP,false,vp);
      gl.uniform3fv(uEye,cam.eye);
      gl.uniform1f(uFlowPhase,phase);
      gl.bindVertexArray(floorVao);
      gl.drawArrays(gl.TRIANGLES,0,6);
      gl.bindVertexArray(dynVao);
      // The liquid has no quantitative meaning. In the axial inspection view,
      // uncover the bore so that no illustrative liquid masks the common opening.
      if (cam.alignment>.60) {
        gl.drawArrays(gl.TRIANGLES,0,fluidStart);
        gl.drawArrays(gl.TRIANGLES,fluidEnd,dynCount-fluidEnd);
      } else gl.drawArrays(gl.TRIANGLES,0,dynCount);
    };
  }

  const rad=Math.PI/180;
  const smooth = x => (x=clamp(x,0,1), x*x*(3-2*x));
  const fmt = v=>Number(v.toFixed(3)).toLocaleString('zh-CN',{maximumFractionDigits:3});
  const paper={ink:'#112f33',muted:'#264147',active:'#ad301a',paper:'#f9f7ef',accent:'#00665b',ground:'#edece5',water:'#217e78',signal:'#ffede2'};
  const palettes={
    print:{...paper,ink:'#2c2a21',muted:'#4f4737',ground:'#eee9dd',water:'#176866'},
    scope:{ink:'#eefbf8',muted:'#c5e0df',active:'#ff997a',paper:'#09232d',accent:'#7ce2d1',ground:'#0e2934',water:'#178890',signal:'#381d1a'},
    block:{...paper,ink:'#0e2559',ground:'#e9eef6',water:'#215ca8',accent:'#133fbb',muted:'#24395c'}
  };
  const font='-apple-system, BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
  function cameraAt(model,pos,W,H,orbitYaw=0,orbitPitch=0) {
    const k=clamp(Math.floor(pos),0,1),s=pos-k, a=model.cameraStops[k],b=model.cameraStops[k+1];
    const yaw=lerp(a.yaw,b.yaw,s)*rad+orbitYaw;
    const pitch=clamp(lerp(a.pitch,b.pitch,s)*rad+orbitPitch,0,1.16);
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const eye=[12*sy*cp,12*sp,12*cy*cp];
    const alignment=smooth((Math.abs(sy*cp)-.815)/.185);
    const xExtent=2.8*Math.abs(cy)+Math.abs(sy)*.98;
    const yExtent=2.8*Math.abs(sy*sp)+1.20*Math.abs(cp)+.93*Math.abs(cy*sp);
    const wrapLines=W/model.count<80&&model.stages.some(t=>t.short.length*10.4>W/model.count-5);
    const under=clamp(.14*H,wrapLines?47:36,69)+5;
    const pane=Math.max(H*.56,H-under);
    const side=Math.min(W*.466/xExtent,pane*.431/yExtent,W*.22);
    const end=Math.min(W*.287/.93,H*.395/.93);
    const ox=(.5-.155*alignment)*W,oy=lerp(pane*.515,H*.45,alignment);
    // Include the casing and feet during the swing, not just at the three stops.
    const across=3.00*Math.abs(cy)+.99*Math.abs(sy);
    const below=3.00*Math.abs(sy*sp)+1.20*Math.abs(cp)+.99*Math.abs(cy*sp);
    // A free orbit can stop halfway. Keep the plinth out of the name
    // row, and keep the outlet outside the right-hand reading column.
    const labelEdge=lerp(W-6,W*.63,smooth((alignment-.53)/.305));
    const footEdge=lerp(pane-11,H-6,smooth((alignment-.835)/.165));
    const scale=Math.max(.01,Math.min(lerp(side,end,alignment),
      (Math.min(ox,labelEdge-ox)-5)/across,(footEdge-oy)/below,(oy-6)/(below-.22*Math.abs(cp))));
    const vp=mat4.mul(mat4.ortho(W,H,scale,ox,oy),mat4.lookAt(eye,[0,0,0],[0,1,0]));
    return {yaw,pitch,eye,scale,ox,oy,alignment,vp,project:p=>mat4.project(vp,p,W,H)};
  }
  // These vertices are shared by the GPU and readable fallback, and by the
  // projection regression. Each edge belongs to its own true station plane.
  function rims(model,state,cam){
    return model.sections(state).map(({id,x,r})=>({id,x,r,center:cam.project([x,0,0]),
      path:Array.from({length:73},(_,i)=>{const t=2*Math.PI*i/72;return cam.project([x,r*Math.sin(t),-r*Math.cos(t)])})}));
  }

  function mount(glCanvas,hudCanvas,brief,model) {
    const $=id=>document.getElementById(id);
    const ctx=hudCanvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
    const wrap=glCanvas.parentElement,tones=palettes[document.documentElement.dataset.edition]||paper;
    const px=v=>v.toFixed(2)+'px',degrees=r=>Math.round(r/rad*100000)/100000;
    let gpuDraw=null;
    const setupGpu=()=>{
      try {
        const gl=glCanvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true});
        if(gl)gpuDraw=gpu(gl,model,tones);
      } catch {gpuDraw=null}
      glCanvas.style.opacity=gpuDraw?'1':'0';
      wrap.dataset.renderer=gpuDraw?'webgl2':'canvas';
      $('renderMode').hidden=!!gpuDraw;
    };
    setupGpu();
    let W=960,H=560,dpr=1,pos=0,stop=0,orbitYaw=0,orbitPitch=0;
    let live=model.baseCaps.slice(),target=live.slice(),phase=0,moving=null,filling=null;
    let raf=0,previous=0,visible=true,drag=null,cam=null,proof=null;
    let selected=-1,hover=-1,listen=null,staticFrame='';
    const reset=$('resetOrbit'),dots=$('stations'),call=$('deltaTag');
    const links=model.stages.map((s,i)=>{
      const button=document.createElement('button'),name=document.createElement('span'),value=document.createElement('b');
      button.type='button';button.className='station';button.dataset.order=String(i);
      name.textContent=s.short;button.append(name,value);dots.append(button);
      button.onclick=()=>choose(i);
      button.onpointerenter=e=>{if(e.pointerType==='mouse'&&!moving){hover=i;schedule()}};
      button.onpointerleave=()=>{if(hover===i){hover=-1;schedule()}};
      return {button,name,value}
    });
    function choose(i){
      if(!Number.isInteger(i)||i<0||i>=model.count||moving)return;
      selected=selected===i?-1:i;hover=-1;staticFrame='';flush();
    }
    const dot=(x,y,r,col)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=col;ctx.fill()};
    function path(points,color,width,fill){
      ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
      for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
      if(width>0){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
    }
    function fallback(state,sections){
      // Ink section of the same measured stations. The camera is still
      // orthographic; a side bearing shows real ellipses, never face-on icons.
      ctx.fillStyle=tones.ground;ctx.fillRect(0,0,W,H);
      const front=cam.eye[0]>0?1:-1,radial=axialView();
      const station=(x,r,angles=72)=>Array.from({length:angles+1},(_,k)=>{
        const a=k*Math.PI*2/angles;
        return cam.project([x,Math.sin(a)*r,Math.cos(a)*r])
      });
      const gradient=(from,to,colors)=>{
        const brush=ctx.createLinearGradient?.(from.x,from.y,to.x,to.y);
        if(!brush)return colors[0][1];
        colors.forEach(([t,c])=>brush.addColorStop(t,c));return brush
      };
      const planes=sections.map((s,i)=>({...s,i})).sort((a,b)=>b.center.z-a.center.z);
      const left=cam.project([X_START,0,0]),right=cam.project([X_END,0,0]);
      const upper=cam.project([0,.83,0]),lower=cam.project([0,-.83,0]);
      const metal=gradient(upper,lower,[[0,'#939c93'],[.22,'#e0e1d5'],[.4,'#a9b6ad'],[.77,'#576b68'],[1,'#243e3d']]);
      if(radial){
        const largest=Math.max(...sections.map(q=>q.r));
        path(station(0,largest+WALL+.042),tones.paper,2.6,metal);
        path(station(0,largest+.02),tones.ink,1.1,tones.ground);
        for(const q of planes.slice().sort((a,b)=>b.r-a.r)){
          ctx.save();ctx.globalAlpha=.115;
          path(q.path,tones.ink,0,tones.water);ctx.restore()
        }
      }else{
        // Draw the cut shell back to front. Use the two true silhouette
        // tangents of each circular generatrix at this camera angle.
        const eyes=cam.eye,ny=eyes[2],nz=-eyes[1],norm=Math.hypot(ny,nz)||1;
        const normal=[ny/norm,nz/norm],count=model.count*24;
        const profile=Array.from({length:count+1},(_,j)=>{
          const s=j/count,sm=model.sampleAxial(s,state);
          return {x:X_START+s*X_LEN,r:sm.r}
        });
        const rail=(k,extra=0)=>profile.map(({x,r})=>cam.project([x,(r+extra)*k*normal[0],(r+extra)*k*normal[1]]));
        const shell=(extra)=>[...rail(1,extra),...rail(-1,extra).reverse()];
        const cap=front<0?sections[0]:sections.at(-1),back=front>0?sections[0]:sections.at(-1);
        const leftEdge=front*X_START,rightEdge=front*X_END;
        const body=gradient(upper,lower,[[0,'#263a40'],[.34,'#426464'],[.54,tones.water],[.92,'#11454b'],[1,'#103f41']]);
        path(station(leftEdge,back.r+WALL),tones.muted,1.1,metal);
        path(station(leftEdge,back.r),tones.paper,1.1,body);
        path(shell(WALL),tones.muted,1.3,metal);
        path(shell(0),tones.paper,1.35,body);
        ctx.save();ctx.globalAlpha=.68;
        path(rail(.23),'#a7d8cd',1.2);
        ctx.setLineDash([6,6]);path([left,right],'#fff9e1',1.1);ctx.restore();
        const guide=cam.project([-.83,0,0]),u=Math.atan2(right.y-left.y,right.x-left.x),side=Math.min(8,.12*cam.scale*state.stages[0].radius);
        path([{x:guide.x-side*Math.cos(u-.62),y:guide.y-side*Math.sin(u-.62)},guide,
          {x:guide.x-side*Math.cos(u+.62),y:guide.y-side*Math.sin(u+.62)}],'#fff9e1',1.75);
        path(station(rightEdge,cap.r+WALL+.021),tones.muted,1.15,metal);
        path(station(rightEdge,cap.r),tones.paper,1.2,'#253f43');
      }
      for(const q of planes){
        const hot=pos>.24&&state.stages[q.i].isBottleneck;
        const narrow=Math.min(H,W)<345;
        const band=Math.max(1,Math.min(hot?3.6:2.2,q.r*cam.scale*.24));
        if(!radial){
          path(station(q.x,q.r+WALL),tones.paper,narrow?.9:1.35);
          path(station(q.x,q.r+WALL),hot?tones.active:tones.ink,narrow?1:1.5)
        }
        path(q.path,tones.paper,band+1.8);
        path(q.path,hot?tones.active:tones.ink,band)
      }
    }
    function labelLayout(state,rings,onAxis){
      const focus=hover<0?selected:hover,compact=W<635||H<295;
      const n=rings.length,col=W/n;
      const order=rings.map((r,i)=>({r,i})).sort((a,b)=>a.r.center.x-b.r.center.x);
      const wrapLines=col<80&&model.stages.some(t=>t.short.length*10.4>col-5);
      const gap=Math.min(H*.83/n,compact?56:89),height=clamp(H*.14,wrapLines?47:36,69);
      const yLine=H-height*.55-(compact?3:9),offset=cam.ox+Math.min(.27*W,.94*cam.scale);
      const right=W-(compact?7:20);
      const furthest=Math.max(...rings.map(t=>t.center.x+t.r*cam.scale));
      const sideX=onAxis?Math.max(W*.643,Math.min(W*.707,furthest+12),offset+W*.034):W;
      const labels=[];
      dots.dataset.pose=onAxis?'end':'side';
      const fade=onAxis||!moving?1:1-smooth((cam.alignment-.08)/.45);
      dots.hidden=fade<.02;dots.style.opacity=String(fade);
      dots.style.pointerEvents='none';
      const visible=pos>.24||axialView();
      for(const [slot,{r,i}]of order.entries()){
        const station=state.stages[i],{button,name,value}=links[i];
        const hot=visible&&station.isBottleneck,mod=!visible&&i===model.illusionIdx;
        const isFocus=focus===i,line=hot?tones.active:mod||isFocus?tones.accent:tones.muted;
        const raw=fmt(station.capacity);
        // The end view keeps process order even after a full orbit.
        const width=onAxis?right-sideX:col-(compact?3:10);
        const x=onAxis?sideX:(slot+.5)*col-width/2;
        const y=onAxis?cam.oy+(i-(n-1)/2)*gap:yLine;
        const h=onAxis?gap*.93:height;
        button.style.left=px(x);button.style.top=px(y-h/2);
        button.style.width=px(width);button.style.height=px(h);
        button.dataset.narrow=String(onAxis&&(width<212||station.short.length*20+raw.length*13>width));
        button.dataset.role=hot?'limit':mod?'change':'normal';
        button.dataset.focus=String(isFocus);
        button.setAttribute('aria-pressed',String(selected===i));
        button.setAttribute('aria-label',station.label+' '+raw+' '+model.unit+(hot?'，限制整线':'')+'，查看这站');
        button.title=station.label+' · '+raw+' '+model.unit;
        if(value.textContent!==raw)value.textContent=raw;
        const stack=button.dataset.narrow==='true';
        const em=onAxis?(stack?clamp(gap*.31,10,18):clamp(W*.021,13,25)):wrapLines?12.4:clamp(height*.35,11.5,23);
        const capacityWidth=(onAxis&&!stack?width*.48:width)-4;
        const type=Math.min(em,capacityWidth/(Math.max(1,raw.length)*.626));
        const text=Math.min(em*(compact?.96:.89),((onAxis&&!stack?width*.50:width)-4)/Math.max(station.short.length,1));
        name.style.fontSize=px(Math.max(10.3,text));value.style.fontSize=px(Math.max(10.5,type));
        let p,t;
        if(onAxis){
          const theta=Math.atan2(cam.oy-y,x-cam.ox);
          p=cam.project([r.x,r.r*Math.sin(theta),-Math.sign(Math.sin(cam.yaw))*r.r*Math.cos(theta)]);
          t={x:x-(compact?5:12),y};
          if(!axialView()){
            const score=q=>Math.hypot(q.x-t.x,q.y-t.y);
            p=r.path.reduce((nearest,q)=>score(q)<score(nearest)?q:nearest)
          }
        }else{
          p=cam.project([r.x,-r.r-WALL,0]);t={x:x+width*.5,y:y-h*.47-1}
        }
        const ready=fade>.02&&(onAxis||p.y<t.y-6);
        labels.push({id:r.id,hot,active:isFocus,point:[p.x,p.y],to:[t.x,t.y],line:ready,bounds:[x,y-h/2,x+width,y+h/2]});
        if(!ready)continue;
        ctx.save();ctx.globalAlpha=fade;
        if(onAxis||isFocus){
          path([p,t],tones.paper,hot||isFocus?4:2.6)
        }
        path([p,t],line,hot||isFocus?1.8:1);
        const radius=hot||isFocus?3.8:2.4;
        dot(p.x,p.y,radius+1.1,tones.paper);dot(p.x,p.y,radius,line);
        ctx.restore()
      }
      const showTag=pos<.13&&cam.alignment<.02&&Math.abs(orbitYaw)<.08&&Math.abs(orbitPitch)<.08;
      call.hidden=!showTag;
      if(showTag){
        const i=model.illusionIdx,r=rings[i],v=state.stages[i],x0=model.baseCaps[i];
        const p=cam.project([r.x,r.r+WALL,0]);
        const txt=v.capacity===x0?fmt(x0):fmt(x0)+' → '+fmt(v.capacity);
        if(call.textContent!==txt)call.textContent=txt;
        const width=clamp((txt.length+.4)*(compact?7.2:10.8)+18,45,W*.72);
        const x=clamp(p.x,width*.5+4,W-width*.5-4),y=clamp(p.y-(compact?31:53),compact?14:24,H*.19);
        call.style.maxWidth=px(W*.8);call.style.left=px(x);call.style.top=px(y);
        if(y<p.y-(compact?11:18)){
          path([p,{x,y:y+(compact?9:16)}],tones.accent,1.3);dot(p.x,p.y,3,tones.accent)
        }
      }
      return {labels,focus}
    }
    function drawOverlay(state,sections,onAxis){
      const spotlight=hover<0?selected:hover,showMinimum=pos>.24||onAxis;
      // All traces come from the same rings as the machined lands.
      // The filled common area appears only at true registration.
      if(onAxis){
        const aperture=sections[state.firstBn],r=aperture.r*cam.scale;
        const glow=ctx.createRadialGradient?.(cam.ox,cam.oy,0,cam.ox,cam.oy,r);
        if(glow){glow.addColorStop(0,'#fff9e8');glow.addColorStop(.95,'#f8e4c4');glow.addColorStop(1,'#eeb797')}
        path(aperture.path,tones.active,1.7,glow||tones.signal);
        const v=fmt(state.throughput),pointSize=Math.min(W<545?19:40,r*.61,r*1.5/(.62*v.length));
        if(pointSize>=13){
          ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#602214';
          ctx.font='710 '+pointSize+'px '+font;ctx.fillText(v,cam.ox,cam.oy,r*1.61)
        }
      }
      if(spotlight>=0||cam.alignment>.042){
        const order=sections.map((q,i)=>i).sort((i,j)=>Number(state.stages[i].isBottleneck)-Number(state.stages[j].isBottleneck));
        for(const i of order){
          const ring=sections[i],t=state.stages[i],focus=i===spotlight,hot=showMinimum&&t.isBottleneck;
          const alpha=focus?1:smooth((cam.alignment-.042)/.76);
          if(alpha<=.015)continue;
          ctx.save();ctx.globalAlpha=alpha;
          if(!hot&&!focus)ctx.setLineDash([4,4]);
          path(ring.path,tones.paper,hot?4.4:focus?5.8:2.4);
          path(ring.path,hot?tones.active:focus?tones.accent:tones.ink,hot?2.8:focus?3.9:1);
          ctx.restore()
        }
      }
      return labelLayout(state,sections,onAxis||(!moving&&cam.alignment>.84))
    }
    const clearOrbit=()=>{reset.hidden=Math.abs(orbitYaw)<.004&&Math.abs(orbitPitch)<.004};
    const same=(a,b)=>a.every((v,i)=>v===b[i]);
    const axialView=()=>Math.abs(Math.cos(cam.yaw))<1e-6&&Math.abs(cam.pitch)<1e-6;
    function render(){
      const state=model.solveState(live);
      cam=cameraAt(model,pos,W,H,orbitYaw,orbitPitch);
      const sections=rims(model,state,cam),active=pos>.24||axialView();
      const onAxis=axialView();
      const busy=!!(moving||filling);
      // Fluid highlights move between actions. Do not redraw text or force a
      // document reflow on those idle frames.
      if(gpuDraw)gpuDraw(cam,cam.vp,state,active,phase);
      const frame=[W,H,dpr,cam.yaw,cam.pitch,pos,active,busy,!!gpuDraw,selected,hover,stop,...live].join('|');
      if(staticFrame===frame)return;
      staticFrame=frame;
      ctx.clearRect(0,0,W,H);
      if(!gpuDraw)fallback(state,sections);
      const labels=drawOverlay(state,sections,onAxis);
      proof={index:stop,position:pos,moving:busy,changing:!!filling,rotating:!!moving,
        renderer:gpuDraw?'webgl2':'canvas',bounds:{foot:Math.max(...[-2.99,2.99].flatMap(x=>[-.39,.39].map(z=>cam.project([x,FLOOR_Y,z]).y))),right:cam.ox+cam.scale*(2.95*Math.abs(Math.cos(cam.yaw))+.965*Math.abs(Math.sin(cam.yaw)))},yaw:degrees(cam.yaw),pitch:degrees(cam.pitch),
        alignment:cam.alignment,axial:onAxis,focus:labels.focus,selected,labels:labels.labels,
        openings:sections.map(q=>({id:q.id,center:[q.center.x,q.center.y],radius:q.r,projectedRadius:q.r*cam.scale})),
        liveCaps:live.slice(),throughput:state.throughput,dimensions:[W,H]};
      wrap.dataset.stop=String(stop);wrap.dataset.moving=String(busy);wrap.dataset.view=proof.yaw.toFixed(1)+','+proof.pitch.toFixed(1);
      clearOrbit();
      if(listen)listen(state,proof);
    }
    // Use the precision of the source even in an interrupted comparison.
    // Mesh, dot, numerator, active band and on-screen readout are all solved
    // from the same state on every frame.
    function drawFrame(now) {
      raf=0;
      if(moving){
        const t=motion.matches?1:clamp((now-moving.start)/moving.duration,0,1);
        const u=smooth(t);
        pos=lerp(moving.from,stop,u);orbitYaw=moving.oy*(1-u);orbitPitch=moving.op*(1-u);
        if(t>=1){pos=stop;moving=null;orbitYaw=orbitPitch=0}
      }
      if(filling){
        const t=motion.matches?1:clamp((now-filling.start)/filling.duration,0,1);
        live=filling.from.map((v,i)=>{
          if(v===target[i])return v;
          const step=model.stages[i].step;
          return +clamp(Math.round(lerp(v,target[i],smooth(t))/step)*step,
            Math.min(v,target[i]),Math.max(v,target[i])).toFixed(3)
        });
        if(t>=1){live=target.slice();filling=null}
      }
      if(!motion.matches)phase+=Math.min(65,Math.max(0,now-previous))*.00083;
      previous=now;render();
      if(moving||filling||(!motion.matches&&gpuDraw&&visible&&!document.hidden&&cam.alignment<=.61))schedule();
    }
    function schedule(){if(!raf)raf=requestAnimationFrame(drawFrame)}
    function flush(){if(raf)cancelAnimationFrame(raf);drawFrame(performance.now())}
    function resize(){
      const box=glCanvas.getBoundingClientRect();
      W=Math.max(1,Math.round(box.width||960));H=Math.max(1,Math.round(box.height||560));
      dpr=Math.min(2,window.devicePixelRatio||1);
      for(const el of [glCanvas,hudCanvas]){el.width=Math.round(W*dpr);el.height=Math.round(H*dpr)}
      ctx.setTransform(dpr,0,0,dpr,0,0);staticFrame='';flush();
    }
    function center(immediate=false){
      if(immediate===true||motion.matches){moving=null;orbitYaw=orbitPitch=0;pos=stop}
      else if(orbitPitch||orbitYaw||moving){
        orbitYaw=Math.atan2(Math.sin(orbitYaw),Math.cos(orbitYaw));
        moving={start:performance.now(),duration:610,from:pos,oy:orbitYaw,op:orbitPitch}
      }
      flush()
    }
    function finish(){
      moving=null;filling=null;orbitYaw=orbitPitch=0;pos=stop;live=target.slice();drag=null;staticFrame='';flush()
    }
    glCanvas.addEventListener('pointerdown',e=>{
      if(e.button!==0||drag)return;
      // Dragging in mid-arc takes over the angle that is actually visible.
      if(moving){
        const rest=model.cameraStops[stop];
        orbitYaw=cam.yaw-rest.yaw*rad;orbitPitch=cam.pitch-rest.pitch*rad;pos=stop;moving=null;
      }
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:orbitYaw,pitch:orbitPitch};
      glCanvas.setPointerCapture?.(e.pointerId);schedule()
    });
    glCanvas.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const pitch=model.cameraStops[stop].pitch*rad;
      orbitYaw=drag.yaw-(e.clientX-drag.x)*.0075;
      orbitPitch=clamp(pitch+drag.pitch+(e.clientY-drag.y)*.0055,0,1.16)-pitch;
      schedule()
    });
    const release=e=>{if(e.pointerId===drag?.id)drag=null};
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])glCanvas.addEventListener(ev,release);
    glCanvas.addEventListener('dblclick',()=>center());reset.addEventListener('click',()=>center());
    glCanvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();gpuDraw=null;glCanvas.style.opacity='0';
      wrap.dataset.renderer='canvas';$('renderMode').hidden=false;flush()
    });
    glCanvas.addEventListener('webglcontextrestored',()=>{setupGpu();resize()});
    window.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',schedule);motion.addEventListener?.('change',flush);
    if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(wrap);
    if(typeof IntersectionObserver!=='undefined')new IntersectionObserver(entries=>{
      visible=entries.some(n=>n.isIntersecting);if(visible)schedule()
    }).observe(wrap);
    resize();
    return {
      go(idx,caps,{immediate=false}={}){
        const now=performance.now(),distance=Math.abs(pos-idx);
        const turn=distance>.00001||Math.abs(orbitPitch)+Math.abs(orbitYaw)>.001;
        const duration=Math.min(1380,Math.max(460,1090*Math.sqrt(distance)));
        drag=null;stop=idx;selected=-1;hover=-1;target=model.solveState(caps).capacities;
        if(immediate||motion.matches){finish();return}
        const changing=!same(target,live);
        const before=changing&&turn&&idx!==2?480:0;
        moving=turn?{from:pos,start:now+before,duration,oy:orbitYaw,op:orbitPitch}:null;
        filling=changing?{start:now+(turn&&idx===2?duration:0),duration:before||730,from:live.slice()}:null;
        staticFrame='';flush()
      },
      setCaps(caps,animated=true) {
        target=model.solveState(caps).capacities;
        filling=animated&&!motion.matches&&!same(live,target)?{duration:855,start:performance.now(),from:live.slice()}:null;
        if(!filling)live=target.slice();staticFrame='';flush()
      },
      subscribe(renderFn){listen=renderFn;staticFrame='';flush()},
      finish,resetOrbit:center,choose,
      getState:()=>model.solveState(live.slice()),
      getTargetCaps:()=>target.slice(),getProof:()=>proof
    };
  }

  globalThis.WinterConduitScene={mount,cameraAt,rims};
})();
