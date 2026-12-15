(() => {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);

  // ============================================================================
  // Minimal 4x4 Column-Major Matrix & 3D Vector Math
  // ============================================================================
  const vec3 = {
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ],
    norm(a) {
      const l = Math.hypot(a[0], a[1], a[2]) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    },
  };

  const mat4 = {
    perspective(fovy, aspect, near, far) {
      const f = 1 / Math.tan(fovy / 2);
      const nf = 1 / (near - far);
      return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0,
      ]);
    },
    ortho(left, right, bottom, top, near, far) {
      const lr = 1 / (left - right);
      const bt = 1 / (bottom - top);
      const nf = 1 / (near - far);
      return new Float32Array([
        -2 * lr, 0, 0, 0,
        0, -2 * bt, 0, 0,
        0, 0, 2 * nf, 0,
        (left + right) * lr, (top + bottom) * bt, (far + near) * nf, 1,
      ]);
    },
    lookAt(eye, target, up) {
      let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
      let rl = 1 / (Math.hypot(zx, zy, zz) || 1);
      zx *= rl; zy *= rl; zz *= rl;
      let xx = up[1] * zz - up[2] * zy;
      let xy = up[2] * zx - up[0] * zz;
      let xz = up[0] * zy - up[1] * zx;
      rl = 1 / (Math.hypot(xx, xy, xz) || 1);
      xx *= rl; xy *= rl; xz *= rl;
      const yx = zy * xz - zz * xy;
      const yy = zz * xx - zx * xz;
      const yz = zx * xy - zy * xx;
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
          o[c * 4 + r] =
            a[r] * b[c * 4] +
            a[4 + r] * b[c * 4 + 1] +
            a[8 + r] * b[c * 4 + 2] +
            a[12 + r] * b[c * 4 + 3];
        }
      }
      return o;
    },
    invert(m) {
      const out = new Float32Array(16);
      const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
      const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
      const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
      const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];
      const b00 = a00 * a11 - a01 * a10;
      const b01 = a00 * a12 - a02 * a10;
      const b02 = a00 * a13 - a03 * a10;
      const b03 = a01 * a12 - a02 * a11;
      const b04 = a01 * a13 - a03 * a11;
      const b05 = a02 * a13 - a03 * a12;
      const b06 = a20 * a31 - a21 * a30;
      const b07 = a20 * a32 - a22 * a30;
      const b08 = a20 * a33 - a23 * a30;
      const b09 = a21 * a32 - a22 * a31;
      const b10 = a21 * a33 - a23 * a31;
      const b11 = a22 * a33 - a23 * a32;
      let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
      if (Math.abs(det) < 1e-10) return null;
      det = 1 / det;
      out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
      out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
      out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
      out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
      out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
      out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
      out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
      out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
      out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
      out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
      out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
      out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
      out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
      out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
      out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
      out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
      return out;
    },
    project(vp, p, w, h) {
      const x = vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12];
      const y = vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13];
      const z = vp[2] * p[0] + vp[6] * p[1] + vp[10] * p[2] + vp[14];
      const cw = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
      if (cw <= 0.05) return null;
      return { x: (x / cw * 0.5 + 0.5) * w, y: (0.5 - y / cw * 0.5) * h, z: z / cw };
    },
    unprojectRay(invVP, ndcX, ndcY) {
      const mul4 = (x, y, z) => {
        const ox = invVP[0] * x + invVP[4] * y + invVP[8] * z + invVP[12];
        const oy = invVP[1] * x + invVP[5] * y + invVP[9] * z + invVP[13];
        const oz = invVP[2] * x + invVP[6] * y + invVP[10] * z + invVP[14];
        const ow = invVP[3] * x + invVP[7] * y + invVP[11] * z + invVP[15];
        return [ox / ow, oy / ow, oz / ow];
      };
      const nearP = mul4(ndcX, ndcY, -1);
      const farP = mul4(ndcX, ndcY, 1);
      return { origin: nearP, dir: vec3.norm(vec3.sub(farP, nearP)) };
    },
  };

  // ============================================================================
  // 3 Curated Museum Skins (Zero Light Pollution, Physically Grounded PBR)
  // ============================================================================
  const CATEGORY_INDEX = { source: 0, drain: 1, retained: 2, ops: 3, profit: 4 };

  const THEMES = {
    ceramic: {
      id: 0,
      name: 'ceramic',
      bg: [0.937, 0.925, 0.894],
      plinth: [0.855, 0.835, 0.788],
      plinthDark: [0.745, 0.722, 0.672],
      metal: [0.79, 0.63, 0.34],
      dimBisque: [0.825, 0.808, 0.772],
      keyColor: [1.14, 1.09, 1.01],
      keyIntensity: 2.35,
      fillColor: [0.82, 0.89, 0.97],
      fillIntensity: 0.72,
      rimColor: [1.04, 0.99, 0.92],
      rimIntensity: 0.66,
      skyColor: [0.96, 0.95, 0.92],
      groundColor: [0.58, 0.55, 0.50],
      ambientScale: 0.42,
      iblScale: 0.44,
      shadowStrength: 0.88,
      floorShadowDark: 0.28,
      spotPool: 0.0,
      cats: [
        [0.24, 0.28, 0.27], // source: warm mineral graphite
        [.69,.32,.19], // drain: terracotta vermilion glaze (modulated per channel)
        [.23,.51,.47], // retained: architectural celadon sage
        [0.49, 0.48, 0.43], // ops: honed warm mineral stone
        [0.11, 0.44, 0.39], // profit: deep museum jade-celadon
      ],
      catRough: [0.40, 0.30, 0.28, 0.42, 0.22],
      catMetal: [0.06, 0.05, 0.05, 0.04, 0.10],
      hud: {
        colTitle: '#28302d',
        colSub: '#77807a',
        pillBg: 'rgba(251, 249, 243, 0.85)',
        pillBgActive: 'rgba(255, 253, 248, 0.96)',
        pillBorder: 'rgba(42, 52, 48, 0.14)',
        textMain: '#1c2421',
        textMuted: '#6a746e',
        leader: 'rgba(42, 52, 48, 0.28)',
        catHex: {
          source: '#2f3936',
          drain: '#b1442c',
          retained: '#336b61',
          ops: '#6a685c',
          profit: '#155c52',
        },
      },
    },
    walnut: {
      id: 1,
      name: 'walnut',
      bg: [0.929, 0.902, 0.855],
      plinth: [0.33, 0.22, 0.145],
      plinthDark: [0.21, 0.135, 0.088],
      metal: [0.78, 0.54, 0.32],
      dimBisque: [0.78, 0.74, 0.67],
      keyColor: [1.16, 1.07, 0.95],
      keyIntensity: 2.38,
      fillColor: [0.85, 0.89, 0.94],
      fillIntensity: 0.68,
      rimColor: [1.06, 0.95, 0.83],
      rimIntensity: 0.70,
      skyColor: [0.95, 0.92, 0.87],
      groundColor: [0.45, 0.37, 0.29],
      ambientScale: 0.40,
      iblScale: 0.48,
      shadowStrength: 0.90,
      floorShadowDark: 0.30,
      spotPool: 0.0,
      cats: [
        [0.22, 0.18, 0.15], // source: espresso walnut ink
        [0.70, 0.28, 0.19], // drain: glazed cinnabar-terracotta lacquer (modulated per channel)
        [0.76, 0.63, 0.41], // retained: warm parchment-ochre lacquer
        [0.52, 0.45, 0.38], // ops: smoked oak taupe
        [0.12, 0.40, 0.32], // profit: deep heritage forest-emerald lacquer
      ],
      catRough: [0.34, 0.25, 0.26, 0.36, 0.21],
      catMetal: [0.05, 0.06, 0.07, 0.04, 0.09],
      hud: {
        colTitle: '#2f241c',
        colSub: '#7a6959',
        pillBg: 'rgba(250, 245, 236, 0.86)',
        pillBgActive: 'rgba(255, 251, 244, 0.97)',
        pillBorder: 'rgba(66, 46, 30, 0.17)',
        textMain: '#261c15',
        textMuted: '#726253',
        leader: 'rgba(66, 46, 30, 0.30)',
        catHex: {
          source: '#3b2e26',
          drain: '#af412a',
          retained: '#9a7432',
          ops: '#6f5e4e',
          profit: '#195c48',
        },
      },
    },
    obsidian: {
      id: 2,
      name: 'obsidian',
      bg: [0.072, 0.080, 0.092],
      plinth: [0.130, 0.142, 0.162],
      plinthDark: [0.078, 0.086, 0.100],
      metal: [0.87, 0.74, 0.46],
      dimBisque:[.29,.32,.36],
      keyColor: [1.15, 1.07, 0.95],
      keyIntensity: 2.62,
      fillColor: [0.64, 0.76, 0.92],
      fillIntensity: 0.65,
      rimColor: [1.12, 0.97, 0.76],
      rimIntensity: 0.94,
      skyColor: [0.33, 0.36, 0.42],
      groundColor: [0.10, 0.11, 0.13],
      ambientScale: 0.37,
      iblScale: 0.68,
      shadowStrength: 0.81,
      floorShadowDark: 0.52,
      spotPool: 1.0,
      cats: [
        [0.30, 0.33, 0.37], // source: honed obsidian-titanium
        [.55,.245,.19], // drain: deep kiln oxblood / dark copper cinnabar (zero plastic orange!)
        [0.64, 0.56, 0.42], // retained: brushed warm champagne-bronze
        [0.34, 0.38, 0.43], // ops: smoked titanium slate
        [0.90, 0.76, 0.45], // profit: luminous brushed champagne gold
      ],
      catRough: [0.34, 0.30, 0.25, 0.38, 0.20],
      catMetal: [0.28, 0.24, 0.52, 0.20, 0.84],
      hud: {
        colTitle: '#e6e1d6',
        colSub: '#8e959e',
        pillBg: 'rgba(20, 23, 28, 0.82)',
        pillBgActive: 'rgba(28, 32, 39, 0.96)',
        pillBorder: 'rgba(222, 206, 172, 0.22)',
        textMain: '#f0ece2',
        textMuted: '#99a1ab',
        leader: 'rgba(222, 206, 172, 0.34)',
        catHex: {
          source: '#adb5bf',
          drain: '#c97260',
          retained: '#d1be96',
          ops: '#9ba5b3',
          profit: '#e8c77b',
        },
      },
    },
  };

  // ============================================================================
  // GLSL ES 3.00 Shaders — Pass 1 (2048x2048 Depth Shadow) & Pass 2 (PBR + PCF)
  // ============================================================================
  const SHADOW_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uLightVP;
void main() {
  gl_Position = uLightVP * vec4(aPos, 1.0);
}
`;

  const SHADOW_FS = `#version 300 es
precision highp float;
void main() {
  // Depth written automatically to DEPTH_COMPONENT24 attachment
}
`;

  const MAIN_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec4 aMeta;
layout(location=3) in vec4 aStyle;
layout(location=4) in vec4 aShare;

uniform mat4 uVP;

out vec3 vPos;
out vec3 vNorm;
out vec4 vMeta;
out vec4 vStyle;
out vec4 vShare;

void main() {
  vPos = aPos;
  vNorm = aNorm;
  vMeta = aMeta;
  vStyle = aStyle;
  vShare=aShare;
  gl_Position = uVP * vec4(aPos, 1.0);
}
`;

  const MAIN_FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;

in vec3 vPos;
in vec3 vNorm;
in vec4 vMeta;
in vec4 vStyle;
in vec4 vShare;

uniform vec3 uEye;
uniform vec3 uLightDir;
uniform mat4 uLightVP;
uniform sampler2DShadow uShadowMap;

uniform int uThemeId;
uniform int uEdition;
uniform vec2 uViewport;
uniform int uColumnCount;
uniform float uTime;
uniform float uFlowPhase;

uniform vec3 uBg;
uniform vec3 uPlinth;
uniform vec3 uPlinthDark;
uniform vec3 uMetal;
uniform vec3 uDimBisque;

uniform vec3 uKeyColor;
uniform float uKeyIntensity;
uniform vec3 uFillColor;
uniform float uFillIntensity;
uniform vec3 uRimColor;
uniform float uRimIntensity;
uniform vec3 uSkyColor;
uniform vec3 uGroundColor;
uniform float uAmbientScale;
uniform float uIblScale;
uniform float uShadowStrength;
uniform float uFloorShadowDark;
uniform float uSpotPool;

uniform vec3 uCatColors[5];
uniform float uCatRough[5];
uniform float uCatMetal[5];

out vec4 fragColor;

const float PI = 3.14159265;
const float GOLDEN_ANGLE = 2.39996323;

vec3 toLinear(vec3 c) {
  return pow(max(c, vec3(0.0)), vec3(2.2));
}

// Calibrated AgX-inspired filmic tone mapping (zero neon clipping, refined roll-off)
vec3 filmicToneMap(vec3 x) {
  // Subtle AgX inset matrix softens oversaturated highlights cleanly
  mat3 inset = mat3(
    0.856627, 0.137319, 0.111898,
    0.095121, 0.761242, 0.076799,
    0.048252, 0.101439, 0.811303
  );
  mat3 outset = mat3(
    1.127100, -0.141330, -0.141330,
   -0.110607,  1.157824, -0.110607,
   -0.016494, -0.016494,  1.251936
  );
  vec3 c = max(inset * x, vec3(0.0));
  vec3 mapped = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return clamp(outset * mapped, 0.0, 1.0);
}

// Lightweight procedural hash & value noise for stone / walnut grain
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm2(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise2(p);
    p = p * 2.07 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

// 16-tap Rotated Vogel-Disk PCF with hardware bilinear sampler2DShadow + normal-offset bias
float sampleShadowPCF(vec3 worldPos, vec3 N, vec3 L) {
  float ndotl = max(dot(N, L), 0.0);
  float normalBias = 0.010 + 0.014 * (1.0 - ndotl);
  vec3 biasedPos = worldPos + N * normalBias + L * 0.004;
  vec4 ls = uLightVP * vec4(biasedPos, 1.0);
  vec3 proj = ls.xyz / ls.w * 0.5 + 0.5;
  if (proj.x <= 0.002 || proj.x >= 0.998 || proj.y <= 0.002 || proj.y >= 0.998 || proj.z > 1.0) {
    return 1.0;
  }
  float refDepth = proj.z - 0.00055;
  // Slightly wider penumbra for higher ribbons => authentic softbox area-light feel
  float penumbra = mix(2.8, 7.6, clamp((worldPos.y + 0.26) / 2.6, 0.0, 1.0)) / 2048.0;
  // A raised band casts a softer shadow at distance. Preserve a contact
  // line at the foot; the side-light must not make a second, phantom band.
  if (worldPos.y < -.160) {
    vec2 off = max(abs(worldPos.xz + vec2(0.,.04)) - vec2(3.47,1.22),vec2(0.));
    penumbra = mix(4.5,18.,smoothstep(.015,1.05,length(off))) / 2048.;
  }
  float rot = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  float sum = 0.0;
  const int TAPS = 16;
  for (int i = 0; i < TAPS; i++) {
    float r = sqrt((float(i) + 0.5) / float(TAPS)) * penumbra;
    float theta = float(i) * GOLDEN_ANGLE + rot;
    vec2 ofs = vec2(cos(theta), sin(theta)) * r;
    sum += texture(uShadowMap, vec3(proj.xy + ofs, refDepth));
  }
  return sum / float(TAPS);
}

// Multi-Softbox Studio HDRI Environment Reflection (Overhead Skylight + Warm Side + Cool Rim)
vec3 sampleStudioSoftboxes(vec3 R, float rough) {
  float sharp = mix(1.0, 0.22, rough);
  // 1. Overhead elongated museum skylight softbox strip
  float topMask = smoothstep(0.32 - rough * 0.35, 0.90, R.y) *
                  smoothstep(0.75, 0.15, abs(R.z - 0.12));
  // 2. Warm right-front architectural bounce card
  vec3 sideDir = normalize(vec3(0.62, 0.36, 0.69));
  float sideMask = pow(max(dot(R, sideDir), 0.0), mix(18.0, 3.0, rough));
  // 3. Cool left-rear separation rim strip
  vec3 rimDir = normalize(vec3(-0.74, 0.44, -0.50));
  float rimMask = pow(max(dot(R, rimDir), 0.0), mix(14.0, 2.5, rough));

  vec3 baseEnv = mix(toLinear(uGroundColor), toLinear(uSkyColor), smoothstep(-0.35, 0.85, R.y));
  vec3 softbox1 = toLinear(uSkyColor) * 1.45 * topMask * sharp;
  vec3 softbox2 = toLinear(uKeyColor) * 0.82 * sideMask;
  vec3 softbox3 = toLinear(uFillColor) * 0.68 * rimMask;
  return baseEnv * 0.55 + softbox1 + softbox2 + softbox3;
}

float D_GGX(float NdotH, float rough) {
  float a = max(rough * rough, 0.008);
  float a2 = a * a;
  float d = NdotH * NdotH * (a2 - 1.0) + 1.0;
  return a2 / (PI * d * d + 1e-5);
}

float G_Schlick(float NdotV, float rough) {
  float r = rough + 1.0;
  float k = (r * r) * 0.125;
  return NdotV / (NdotV * (1.0 - k) + k + 1e-5);
}

vec3 F_Schlick(float cosT, vec3 F0) {
  return F0 + (1.0 - F0) * pow(clamp(1.0 - cosT, 0.0, 1.0), 5.0);
}

vec3 applyGlazeVariation(vec3 baseCol, float seed, int catIdx) {
  if (catIdx == 1) {
    // Drain channels: deep kiln wine-terracotta (-1) vs coral-terracotta (0) vs burnished caramel-ochre (+1)
    vec3 deepKiln = baseCol * vec3(0.80, 0.66, 0.72);
    vec3 warmOchre = baseCol * vec3(1.10, 1.32, 0.84);
    vec3 outCol = seed < 0.0
      ? mix(baseCol, deepKiln, clamp(-seed, 0.0, 1.0))
      : mix(baseCol, warmOchre, clamp(seed, 0.0, 1.0));
    return clamp(outCol, vec3(0.02), vec3(0.95));
  }
  if (catIdx == 3) {
    // Ops channels: cool mineral slate (-1) vs warm sandstone taupe (+1)
    vec3 coolSlate = baseCol * vec3(0.88, 0.96, 1.06);
    vec3 warmTaupe = baseCol * vec3(1.10, 1.03, 0.88);
    vec3 outCol = seed < 0.0
      ? mix(baseCol, coolSlate, clamp(-seed, 0.0, 1.0))
      : mix(baseCol, warmTaupe, clamp(seed, 0.0, 1.0));
    return clamp(outCol, vec3(0.02), vec3(0.95));
  }
  return clamp(baseCol * (1.0 + seed * 0.055), vec3(0.02), vec3(0.96));
}

vec3 shadePBR(vec3 albedoSRGB, float rough, float metallic, vec3 N, vec3 V, float ao, float shadow, float bevelBoost) {
  vec3 albedo = toLinear(albedoSRGB);
  vec3 F0 = mix(vec3(0.04), albedo, metallic);
  float NdotV = max(dot(N, V), 0.001);

  vec3 L1 = normalize(uLightDir);
  vec3 C1 = toLinear(uKeyColor) * uKeyIntensity;
  vec3 L2 = normalize(vec3(-0.74, 0.48, 0.34));
  vec3 C2 = toLinear(uFillColor) * uFillIntensity;
  vec3 L3 = normalize(vec3(-0.22, 0.56, -0.80));
  vec3 C3 = toLinear(uRimColor) * uRimIntensity;

  vec3 Lo = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    vec3 L = i == 0 ? L1 : (i == 1 ? L2 : L3);
    vec3 C = i == 0 ? C1 : (i == 1 ? C2 : C3);
    float vis = (i == 0) ? mix(1.0 - uShadowStrength, 1.0, shadow) : 1.0;
    vec3 H = normalize(V + L);
    float NdotL = max(dot(N, L), 0.0);
    if (NdotL > 0.0) {
      float D = D_GGX(max(dot(N, H), 0.0), rough);
      float G = G_Schlick(NdotV, rough) * G_Schlick(NdotL, rough);
      vec3 F = F_Schlick(max(dot(H, V), 0.0), F0);
      vec3 spec = (D * G * F) / (4.0 * NdotV * NdotL + 0.001);
      vec3 kD = (vec3(1.0) - F) * (1.0 - metallic);
      Lo += (kD * albedo / PI + spec * (1.0 + bevelBoost * 0.25)) * C * NdotL * vis;
    }
  }

  // Soft hemisphere ambient with gentle shadow-bounce occlusion
  vec3 hemi = mix(toLinear(uGroundColor), toLinear(uSkyColor), N.y * 0.5 + 0.5);
  float bounceVis = mix(0.74, 1.0, shadow);
  vec3 ambient = hemi * albedo * (1.0 - metallic * 0.58) * uAmbientScale * ao * bounceVis;

  // Studio softbox IBL reflection (accentuated smoothly along chamfered bevel shoulders)
  vec3 R = reflect(-V, N);
  vec3 envSpec = sampleStudioSoftboxes(R, rough);
  vec3 Fenv = F_Schlick(NdotV, F0);
  vec3 ibl = envSpec * Fenv * (1.0 - rough * 0.62) * uIblScale * (1.0 + bevelBoost * 0.42) * ao * mix(0.65, 1.0, shadow);

  // Restrained darkroom museum overhead spotlight pool (zero light pollution)
  float spot = 1.0;
  if (uSpotPool > 0.5) {
    float rxz = length(vPos.xz * vec2(0.18, 0.32));
    spot = mix(0.42, 1.18, exp(-rxz * rxz * 0.96));
  }

  vec3 hdr = (ambient + Lo + ibl) * spot;
  return pow(filmicToneMap(hdr), vec3(1.0 / 2.2));
}

void main() {
  vec3 N = normalize(vNorm);
  vec3 V = normalize(uEye - vPos);
  vec3 L = normalize(uLightDir);

  int matType = int(vStyle.x + 0.5);
  int catIdx = clamp(int(vStyle.y + 0.5), 0, 4);
  float toneSeed = vStyle.z;
  float flowSpeed = max(0.35, vStyle.w);

  float uCoord = vMeta.x;
  float detailCue = vMeta.y;
  float dimFactor = clamp(vMeta.z, 0.0, 1.0);
  float hiFactor = clamp(vMeta.w, 0.0, 1.0);

  // -------------------------------------------------------------------------
  // 0: Seamless Museum Cyclorama Floor (Receives Real-Time 2048px PCF Shadows)
  // -------------------------------------------------------------------------
  if (matType == 0) {
    float sh = sampleShadowPCF(vPos, N, L);
    // Subtle plinth contact occlusion rim right outside plinth footprint
    float dxP = max(abs(vPos.x) - 3.47, 0.0);
    float dzP = max(abs(vPos.z + .04) - 1.22, 0.0);
    float distP = length(vec2(dxP, dzP));
    float contactAO = 1.0 - 0.14 * exp(-distP * distP * 9.5);

    vec3 baseCol = uBg;
    if (uSpotPool > 0.5) {
      // Darkroom museum spotlight pool on charcoal cyclorama
      float poolR = length(vPos.xz * vec2(0.15, 0.23));
      float pool = exp(-poolR * poolR * 1.15);
      baseCol = mix(uBg, uBg * 1.55 + vec3(0.020, 0.019, 0.016), pool);
    }

    // Apply soft real PCF shadow onto floor
    float reach = mix(1.,.34,smoothstep(.03,1.45,distP));
    float shVis = mix(1.0 - reach*uFloorShadowDark, 1.0, sh);
    vec3 col = baseCol * shVis * contactAO;

    // Seamless radial cyclorama fade into exact clearColor
    float rad = length(vPos.xz * vec2(0.085, 0.115));
    vec2 uv = gl_FragCoord.xy / uViewport;
    vec2 edge = min(uv,1. - uv);
    float fade = smoothstep(.0,.087,min(edge.x,edge.y));
    col = mix(uBg,col,fade*(1.-smoothstep(0.62,1.32,rad)));
    fragColor = vec4(col, 1.0);
    return;
  }

  // Real-time PCF soft shadow for plinth, sockets, columns, caps & 3D ribbons
  float shadow = sampleShadowPCF(vPos, N, L);

  // -------------------------------------------------------------------------
  // 1: Stepped Architectural Plinth (Travertine / American Walnut / Honed Basalt)
  // -------------------------------------------------------------------------
  if (matType == 1) {
    vec3 plinthAlb = uPlinth;
    float plinthRough = 0.66;
    vec3 Np = N;

    if (uThemeId == 0) {
      // Honed travertine limestone: subtle mineral speckle + quiet sedimentary veins
      float grain = fbm2(vPos.xz * 7.5 + vPos.y * 5.0);
      float vein = sin(vPos.x * 2.4 + vPos.z * 3.8 + grain * 4.2) * 0.5 + 0.5;
      float micro = noise2(vPos.xz * 48.0);
      plinthAlb = mix(uPlinthDark, uPlinth, 0.62 + 0.28 * grain + 0.10 * vein);
      plinthAlb *= (0.97 + 0.05 * micro);
      plinthRough = 0.66 - 0.08 * vein;
    } else if (uThemeId == 1) {
      // Procedural American black walnut woodgrain with satin oil finish
      float warp = fbm2(vec2(vPos.x * 1.6, vPos.z * 7.5));
      float ring = sin((vPos.z * 26.0 + warp * 9.0 + vPos.y * 12.0));
      float fiber = noise2(vec2(vPos.x * 18.0, vPos.z * 110.0));
      float band = smoothstep(-0.75, 0.85, ring);
      plinthAlb = mix(uPlinthDark, uPlinth, band * 0.78 + fiber * 0.22);
      plinthRough = 0.42 + (1.0 - band) * 0.14;
      Np = normalize(N + vec3(0.0, 0.0, (fiber - 0.5) * 0.035));
    } else {
      // Honed dark architectural basalt stone with fine matte slate micro-grain
      float grain = fbm2(vPos.xz * 9.0 + vPos.y * 6.0);
      float micro = noise2(vPos.xz * 65.0);
      plinthAlb = mix(uPlinthDark, uPlinth, 0.45 + 0.42 * grain + 0.13 * micro);
      plinthRough = 0.54 + 0.10 * micro;
    }

    // Subtle step vertical gradient AO
    float stepAO = mix(0.76, 1.0, smoothstep(-.161, 0.0, vPos.y));
    // Soft ambient occlusion near the actual column datum positions
    float colAO = 1.0;
    for (int c = 0; c < 6; c++) {
      if(c >= uColumnCount) break;
      float cx = -2.95 + float(c) * (5.9 / float(uColumnCount - 1));
      float d = length(vec2(vPos.x - cx, vPos.z));
      colAO *= (1.0 - 0.16 * exp(-d * d * 12.0));
    }
    vec3 col = shadePBR(plinthAlb, plinthRough, 0.02, Np, V, stepAO * colAO, shadow, 0.0);
    fragColor = vec4(col, 1.0);
    return;
  }

  // -------------------------------------------------------------------------
  // 2: Brushed Brass / Satin Bronze / Champagne Gold End-Caps & Pedestal Flanges
  // -------------------------------------------------------------------------
  if (matType == 2) {
    // Radial brushed lathe micro-grooves
    float brush = sin(uCoord * 90.0 + vPos.y * 220.0) * 0.5 + 0.5;
    vec3 metalAlb = mix(uMetal, uDimBisque * 0.88, dimFactor * 0.65);
    metalAlb *= (0.94 + 0.09 * brush + hiFactor * 0.08);
    float rough = mix(0.22 + brush * 0.05, 0.50, dimFactor * 0.65);
    float met = mix(0.88, 0.35, dimFactor * 0.65);
    float ao = 0.84 + 0.16 * smoothstep(-0.5, 0.8, N.y);
    fragColor = vec4(shadePBR(metalAlb, rough, met, N, V, ao, shadow, 0.25), 1.0);
    return;
  }

  // -------------------------------------------------------------------------
  // 5: Heavy Machined Pedestal Pier Waist (Anchored on Plinth)
  // -------------------------------------------------------------------------
  if (matType == 5) {
    vec3 sockAlb = mix(uPlinthDark * 0.68, uMetal * 0.42, detailCue * 0.65);
    float ao = 0.78 + 0.22 * smoothstep(-0.4, 0.8, N.y);
    fragColor = vec4(shadePBR(sockAlb, 0.40, 0.42, N, V, ao, shadow, 0.12), 1.0);
    return;
  }

  // -------------------------------------------------------------------------
  // 3: Lathe-Turned Precision Node Columns (With Micro-Engraved Scale Rings)
  // -------------------------------------------------------------------------
  if (matType == 3) {
    vec3 baseAlb = applyGlazeVariation(uCatColors[catIdx], toneSeed, catIdx);
    // Slightly deeper/grounded finish on node monoliths compared to flowing ribbons
    baseAlb *= 0.91;

    // Precision micro-engraved circumferential graduation ticks (fwidth-antialiased)
    float tickCoord = vPos.y * 9.5;
    float tDist = abs(fract(tickCoord) - 0.5);
    float tick = 1.0 - smoothstep(0.0, max(fwidth(tickCoord) * 1.45, 0.025), tDist);
    baseAlb = mix(baseAlb, baseAlb * 0.76, tick * 0.24 * (1.0 - dimFactor * 0.7));

    // Apply causal separation dimming -> matte unfired bisque porcelain / dark ash
    vec3 alb = mix(baseAlb, uDimBisque, dimFactor * 0.84);
    // Gentle hover/selection tactile brightening (strictly zero neon!)
    alb = mix(alb, min(alb * 1.14 + vec3(0.03), vec3(0.97)), hiFactor * 0.55);

    float rough = mix(uCatRough[catIdx] + 0.03, 0.74, dimFactor * 0.85);
    float met = mix(uCatMetal[catIdx], 0.03, dimFactor * 0.85);
    float ao = 0.76 + 0.24 * smoothstep(-0.6, 0.7, N.y);
    fragColor = vec4(shadePBR(alb, rough, met, N, V, ao, shadow, 0.18 * (1.0 - dimFactor)), 1.0);
    return;
  }

  // -------------------------------------------------------------------------
  // Folded, dyed cloth. World-space dye and curvature are continuous;
  // width is the solved amount, not a minimum on-screen stroke.
  vec3 silk=applyGlazeVariation(uCatColors[catIdx],toneSeed,catIdx);
  float curl=sin(6.0*uCoord+2.4*vPos.y);
  float sheen=cos(8.5*uCoord-uFlowPhase*1.05+curl+vPos.z);
  vec3 Nf=normalize(N+vec3(.026*sheen,.012*curl,0.));
  float bevel=clamp(detailCue,0.,1.);
  float y=clamp(vShare.x,0.,1.);
  float ink=0.,possible=0.;
  vec3 key=uThemeId==2?vec3(.97,.64,.25):uThemeId==1?vec3(.03,.42,.49):vec3(.075,.38,.57);
  if(uEdition==1)key=vec3(.68,.16,.095);
  if(uEdition==2)key=vec3(.18,.82,.76);
  if(uEdition==3)key=vec3(.07,.21,.78);
  float edge=clamp(fwidth(y)*.7,.0008,.14);
  if(vShare.w>=0.){
    // A solid portion is provable. Where only bounds exist, diagonal
    // stitching occupies just the difference between min and max.
    float bottom=vShare.y<=.00001?1.:smoothstep(vShare.y-edge,vShare.y+edge,y);
    float top=vShare.z>=.99999?1.:1.-smoothstep(vShare.z-edge,vShare.z+edge,y);
    ink=vShare.z-vShare.y>.0000001?bottom*top:0.;
    if(vShare.w>vShare.z+.0000001){
      float hatch=smoothstep(-.2,.24,cos((gl_FragCoord.x-gl_FragCoord.y)*.72));
      float inRange=smoothstep(vShare.z-edge,vShare.z+edge,y)*(1.-smoothstep(vShare.w-edge,vShare.w+edge,y));
      possible=inRange*mix(.16,.87,hatch);
    }
    float mask=clamp(ink+possible,0.,1.);
    vec3 plain=mix(uDimBisque,uEdition==2?vec3(.26,.33,.36):uThemeId==2?vec3(.54,.58,.62):vec3(.64,.67,.67),.5);
    silk=mix(silk,mix(plain,key,mask),smoothstep(.01,.28,hiFactor));
  }
  // A fine woven selvage runs along both true edges. Preserve detail
  // at projector scale without lateral displacement or an outline halo.
  float selvage=1.-smoothstep(edge*.6,edge*2.3,min(y,1.-y));
  vec3 alb=mix(silk,uDimBisque,dimFactor*.96);
  // A shallow longitudinal nap and the two reflected strip lights make
  // the rolls distinguishable even nearly head-on. This affects light only.
  float roll=sin(3.14159*y);
  float keyline=pow(max(0.,cos(7.*uCoord+1.31*vPos.z+.29*curl)),18.);
  float tooth=sin(21.*uCoord+.42*curl+vPos.z)*.5+.5;
  alb*=.903+.119*roll+.023*sheen+.014*tooth;
  alb+=vec3(.046,.043,.036)*keyline*smoothstep(.0,.99,roll)*(1.-.85*dimFactor);
  alb=mix(alb,alb*.66,selvage*.38);
  float rough=mix(max(.19,uCatRough[catIdx]-.062*bevel),.8,dimFactor);
  float met=mix(uCatMetal[catIdx],.02,dimFactor);
  float ao=.78+.22*smoothstep(-.80,.75,N.y);
  vec3 color=shadePBR(alb,rough,met,Nf,V,ao,shadow,bevel*(1.-dimFactor*.84));
  float soft=exp(-pow(abs(y-.956)*48.,2.))+.38*exp(-pow(abs(y-.062)*58.,2.));
  color+=soft*vec3(.070,.066,.062)*(1.-smoothstep(.017,.064,fwidth(y)))*(1.-.7*dimFactor);
  float fine=sin((vPos.y-.04*curl)*850.)*.5+.5;
  color*=1.+.026*(fine-.5)*(1.-smoothstep(.002,.008,fwidth(vPos.y)));
  fragColor=vec4(color,1.);
}
`;

  // ============================================================================
  // Shader Compilation & Geometry Builders (18 floats / vertex)
  // Layout: pos(3), norm(3), meta(4: u, detail, dim, hi), style(4: mat, cat, seed, speed)
  // ============================================================================
  // Share: local fraction up the band, known start, known end, possible end.
  const STRIDE_FLOATS = 18;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error(`WinterSankeyScene shader compile error: ${log}`);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error(`WinterSankeyScene program link error: ${log}`);
    }
    return prog;
  }

  function pushTri(out, a, b, c) {
    for (let i = 0; i < STRIDE_FLOATS; i++) out.push(a[i]);
    for (let i = 0; i < STRIDE_FLOATS; i++) out.push(b[i]);
    for (let i = 0; i < STRIDE_FLOATS; i++) out.push(c[i]);
  }

  function pushQuad(out, a, b, c, d) {
    pushTri(out, a, b, c);
    pushTri(out, a, c, d);
  }

  function makeV(px, py, pz, nx, ny, nz, u, det, dim, hi, mat, cat, seed, spd) {
    return [px,py,pz,nx,ny,nz,u,det,dim,hi,mat,cat,seed,spd,0,0,0,-1];
  }

  // Beveled architectural rectangular slab (for stepped museum plinth)
  function addBeveledSlab(out, x0, x1, y0, y1, z0, z1, bevel, matType) {
    const b = Math.min(bevel, (y1 - y0) * 0.45, (x1 - x0) * 0.1, (z1 - z0) * 0.1);
    const yt = y1 - b;
    const xi0 = x0 + b, xi1 = x1 - b;
    const zi0 = z0 + b, zi1 = z1 - b;

    const v = (x, y, z, nx, ny, nz) => makeV(x, y, z, nx, ny, nz, 0, 0, 0, 0, matType, 0, 0, 1);

    // Top flat deck
    pushQuad(out,
      v(xi0, y1, zi1, 0, 1, 0), v(xi1, y1, zi1, 0, 1, 0),
      v(xi1, y1, zi0, 0, 1, 0), v(xi0, y1, zi0, 0, 1, 0)
    );
    // 45-degree machined top bevel strips (4 sides + 4 corner triangles)
    const s = 0.70710678;
    // Front (+Z) bevel
    pushQuad(out,
      v(x0, yt, z1, 0, s, s), v(x1, yt, z1, 0, s, s),
      v(xi1, y1, zi1, 0, s, s), v(xi0, y1, zi1, 0, s, s)
    );
    // Back (-Z) bevel
    pushQuad(out,
      v(x1, yt, z0, 0, s, -s), v(x0, yt, z0, 0, s, -s),
      v(xi0, y1, zi0, 0, s, -s), v(xi1, y1, zi0, 0, s, -s)
    );
    // Right (+X) bevel
    pushQuad(out,
      v(x1, yt, z1, s, s, 0), v(x1, yt, z0, s, s, 0),
      v(xi1, y1, zi0, s, s, 0), v(xi1, y1, zi1, s, s, 0)
    );
    // Left (-X) bevel
    pushQuad(out,
      v(x0, yt, z0, -s, s, 0), v(x0, yt, z1, -s, s, 0),
      v(xi0, y1, zi1, -s, s, 0), v(xi0, y1, zi0, -s, s, 0)
    );

    // Vertical skirt walls
    pushQuad(out, v(x0, y0, z1, 0, 0, 1), v(x1, y0, z1, 0, 0, 1), v(x1, yt, z1, 0, 0, 1), v(x0, yt, z1, 0, 0, 1));
    pushQuad(out, v(x1, y0, z0, 0, 0, -1), v(x0, y0, z0, 0, 0, -1), v(x0, yt, z0, 0, 0, -1), v(x1, yt, z0, 0, 0, -1));
    pushQuad(out, v(x1, y0, z1, 1, 0, 0), v(x1, y0, z0, 1, 0, 0), v(x1, yt, z0, 1, 0, 0), v(x1, yt, z1, 1, 0, 0));
    pushQuad(out, v(x0, y0, z0, -1, 0, 0), v(x0, y0, z1, -1, 0, 0), v(x0, yt, z1, -1, 0, 0), v(x0, yt, z0, -1, 0, 0));
  }

  // Lathe-turned chamfered vertical cylinder (for precision node pillars, brass end-caps & plinth sockets)
  function addLatheCylinder(out, cx, cz, yBot, yTop, radius, bevel, segs, matType, catIdx, seed, dim, hi, detailCue = 0) {
    const h=yTop-yBot;
    if(h<=0)return;
    const b = Math.min(bevel, h * 0.36, radius * 0.38);
    const rIn = Math.max(0.005, radius - b);

    // 4-ring lathe profile: bottom cap outer -> bottom bevel -> top bevel -> top cap outer
    const rings = [
      { y: yBot, r: rIn, ny: -0.707, nr: 0.707 },
      { y: yBot + b, r: radius, ny: 0.0, nr: 1.0 },
      { y: yTop - b, r: radius, ny: 0.0, nr: 1.0 },
      { y: yTop, r: rIn, ny: 0.707, nr: 0.707 },
    ];

    for (let s = 0; s < segs; s++) {
      const a0 = (s / segs) * Math.PI * 2;
      const a1 = ((s + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const u0 = s / segs, u1 = (s + 1) / segs;

      // Side & chamfer bands
      for (let ri = 0; ri < rings.length - 1; ri++) {
        const R0 = rings[ri], R1 = rings[ri + 1];
        const v00 = makeV(cx + c0 * R0.r, R0.y, cz + s0 * R0.r, c0 * R0.nr, R0.ny, s0 * R0.nr, u0, detailCue, dim, hi, matType, catIdx, seed, 1);
        const v10 = makeV(cx + c1 * R0.r, R0.y, cz + s1 * R0.r, c1 * R0.nr, R0.ny, s1 * R0.nr, u1, detailCue, dim, hi, matType, catIdx, seed, 1);
        const v11 = makeV(cx + c1 * R1.r, R1.y, cz + s1 * R1.r, c1 * R1.nr, R1.ny, s1 * R1.nr, u1, detailCue, dim, hi, matType, catIdx, seed, 1);
        const v01 = makeV(cx + c0 * R1.r, R1.y, cz + s0 * R1.r, c0 * R1.nr, R1.ny, s0 * R1.nr, u0, detailCue, dim, hi, matType, catIdx, seed, 1);
        pushQuad(out, v00, v01, v11, v10);
      }

      // Top flat disc cap
      const tc = makeV(cx, yTop, cz, 0, 1, 0, 0.5, detailCue, dim, hi, matType, catIdx, seed, 1);
      const t0 = makeV(cx + c0 * rIn, yTop, cz + s0 * rIn, 0, 1, 0, u0, detailCue, dim, hi, matType, catIdx, seed, 1);
      const t1 = makeV(cx + c1 * rIn, yTop, cz + s1 * rIn, 0, 1, 0, u1, detailCue, dim, hi, matType, catIdx, seed, 1);
      pushTri(out, tc, t1, t0);

      // Bottom flat disc cap
      const bc = makeV(cx, yBot, cz, 0, -1, 0, 0.5, detailCue, dim, hi, matType, catIdx, seed, 1);
      const b0 = makeV(cx + c0 * rIn, yBot, cz + s0 * rIn, 0, -1, 0, u0, detailCue, dim, hi, matType, catIdx, seed, 1);
      const b1 = makeV(cx + c1 * rIn, yBot, cz + s1 * rIn, 0, -1, 0, u1, detailCue, dim, hi, matType, catIdx, seed, 1);
      pushTri(out, bc, b0, b1);
    }
  }

  // Sculpted 12-point Chamfered-Capsule 3D Viaduct Sankey Ribbon
  // Swept along exact C1 cubic S-curve + architectural viaduct arch (1 - cos^6(pi * t))
  function buildRibbonCrossSection(hy, hz) {
    // Corner radius scales smoothly with ribbon thickness for authentic CNC fillet
    const r = Math.min(hy * 0.44, hz * 0.48);
    const iy=hy-r;
    const iz=hz-r;
    const c45 = 0.70710678;
    // Slight front/back convex pillow curvature catches studio softbox highlight rolls
    const crown=0; // Never go beyond the model’s verified clearance.

    // 14 points CCW in (y, z) plane: [py, pz, ny, nz, bevelCue]
    return [
      [0, hz + crown, 0, 1, 0.0],
      [iy, hz, 0.10, 0.995, 0.55],
      [iy + r * c45, iz + r * c45, c45, c45, 1.0],
      [hy, iz, 0.995, 0.10, 0.55],
      [hy, -iz, 0.995, -0.10, 0.55],
      [iy + r * c45, -(iz + r * c45), c45, -c45, 1.0],
      [iy, -hz, 0.10, -0.995, 0.55],
      [0, -(hz + crown), 0, -1, 0.0],
      [-iy, -hz, -0.10, -0.995, 0.55],
      [-(iy + r * c45), -(iz + r * c45), -c45, -c45, 1.0],
      [-hy, -iz, -0.995, -0.10, 0.55],
      [-hy, iz, -0.995, 0.10, 0.55],
      [-(iy + r * c45), iz + r * c45, -c45, c45, 1.0],
      [-iy, hz, -0.10, 0.995, 0.55],
    ];
  }

  function archProfileLocal(u) {
    const c = Math.cos(Math.PI * clamp(u, 0, 1));
    const c2 = c * c;
    return 1 - c2 * c2 * c2;
  }

  function sampleLiftedLink(link, u, srcLift, tgtLift, linkLift) {
    const t = clamp(u, 0, 1);
    const s = t * t * (3 - 2 * t);
    const arch = archProfileLocal(t);

    const x = link.x0 + (link.x1 - link.x0) * t;
    const baseYBot = link.y0Bot + (link.y1Bot - link.y0Bot) * s;
    const baseYTop = link.y0Top + (link.y1Top - link.y0Top) * s;
    const liftY = lerp(srcLift.y, tgtLift.y, s) + linkLift.extraY * arch;
    const yBot = baseYBot + liftY;
    const yTop = baseYTop + liftY;
    const yMid = 0.5 * (yBot + yTop);

    const z = link.zArc * arch;

    return { x, yBot, yTop, yMid, hy: 0.5 * (yTop - yBot), z };
  }

  function addSculptedRibbon(out, link, srcLift, tgtLift, linkLift,weaveU,dim,hi,seed,trace) {
    if (weaveU < 0.008||!(link.thicknessY>0))return;
    const segs = Math.max(8, Math.round(36 * weaveU));
    // Use the same physical depth as the model's crossing check.
    const hz=Math.min(.5*link.thicknessZ,.42*link.thicknessY);
    const catIdx = CATEGORY_INDEX[link.category] ?? 2;
    const flowSpeed=link.flowSpeed||1;
    function dye(point,t){
      point[14]=t;
      if(trace){
        point[15]=trace.start;point[16]=trace.end;
        point[17]=trace.kind==='range'?trace.possible:trace.end
      }
      return point
    }

    // Pre-sample centerline & architectural twist-free frames
    const stations = [];
    const eps = 0.004;
    for (let i = 0; i <= segs; i++) {
      const u = (i / segs) * weaveU;
      const p = sampleLiftedLink(link, u, srcLift, tgtLift, linkLift);
      const pPrev = sampleLiftedLink(link, Math.max(0, u - eps), srcLift, tgtLift, linkLift);
      const pNext = sampleLiftedLink(link, Math.min(1, u + eps), srcLift, tgtLift, linkLift);

      const tx = pNext.x - pPrev.x;
      const ty = pNext.yMid - pPrev.yMid;
      const tz = pNext.z - pPrev.z;
      const tLen = Math.hypot(tx, ty, tz) || 1;
      const T = [tx / tLen, ty / tLen, tz / tLen];

      // Horizontal XZ perpendicular keeps ribbon thickness uniform around viaduct curves
      const hLen = Math.hypot(tx, tz) || 1;
      const Nz = [-tz / hLen, 0, tx / hLen]; // points ~+Z
      // Up-axis perpendicular to T and Nz so top/bottom bevel normals tilt naturally along S-curves
      const Ny = vec3.norm(vec3.cross(Nz, T));
      // Scale vertical profile offset slightly so world Y thickness stays true to [yBot, yTop]
      const yScale = 1 / Math.max(0.55, Math.abs(Ny[1]));

      const profile = buildRibbonCrossSection(p.hy, hz);
      const ring = [];
      for (let k = 0; k < profile.length; k++) {
        const [py, pz, lny, lnz, bCue] = profile[k];
        // Position: keep Y faithful to architectural vertical envelope while depth follows Nz
        const wx = p.x + Nz[0] * pz;
        const wy = p.yMid + py;
        const wz = p.z + Nz[2] * pz;
        // True smooth surface normal in world space
        const wn = vec3.norm([
          Ny[0] * lny + Nz[0] * lnz,
          Ny[1] * lny * yScale + Nz[1] * lnz,
          Ny[2] * lny + Nz[2] * lnz,
        ]);
        ring.push(dye(makeV(wx,wy,wz,wn[0],wn[1],wn[2],u,bCue,dim,hi,4,catIdx,seed,flowSpeed),p.hy>0?.5+py/(2*p.hy):.5));
      }
      stations.push({ p, T, ring });
    }

    const P = stations[0].ring.length;
    for (let i = 0; i < segs; i++) {
      const r0 = stations[i].ring;
      const r1 = stations[i + 1].ring;
      for (let k = 0; k < P; k++) {
        const kn = (k + 1) % P;
        pushQuad(out, r0[k], r1[k], r1[kn], r0[kn]);
      }
    }

    // Watertight start cap (at u = 0) and leading weave end-cap (at u = weaveU)
    const st0 = stations[0];
    const cStart = dye(makeV(st0.p.x, st0.p.yMid, st0.p.z, -st0.T[0], -st0.T[1], -st0.T[2], 0, 0.3, dim,hi,4,catIdx,seed,flowSpeed),.5);
    for (let k = 0; k < P; k++) {
      const kn = (k + 1) % P;
      const a = st0.ring[k].slice(); a[3] = -st0.T[0]; a[4] = -st0.T[1]; a[5] = -st0.T[2];
      const b = st0.ring[kn].slice(); b[3] = -st0.T[0]; b[4] = -st0.T[1]; b[5] = -st0.T[2];
      pushTri(out, cStart, b, a);
    }

    const st1 = stations[segs];
    const cEnd = dye(makeV(st1.p.x, st1.p.yMid, st1.p.z, st1.T[0], st1.T[1], st1.T[2], weaveU, 0.3, dim,hi,4,catIdx,seed,flowSpeed),.5);
    for (let k = 0; k < P; k++) {
      const kn = (k + 1) % P;
      const a = st1.ring[k].slice(); a[3] = st1.T[0]; a[4] = st1.T[1]; a[5] = st1.T[2];
      const b = st1.ring[kn].slice(); b[3] = st1.T[0]; b[4] = st1.T[1]; b[5] = st1.T[2];
      pushTri(out, cEnd, a, b);
    }
  }

  // ============================================================================
  // Main Mount Entrypoint
  // ============================================================================
  function mount(glCanvas, hudCanvas, brief, model, callbacks = {}) {
    const gl = glCanvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    if (!gl) {
      throw new Error('WinterSankeyScene 需要 WebGL 2.0 环境。');
    }
    const hctx = hudCanvas.getContext('2d');
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cb = callbacks || {};

    // Compile Pass 1 (Shadow) & Pass 2 (Beauty PBR) programs
    const shadowProg = createProgram(gl, SHADOW_VS, SHADOW_FS);
    const mainProg = createProgram(gl, MAIN_VS, MAIN_FS);

    const suLightVP = gl.getUniformLocation(shadowProg, 'uLightVP');
    const U = name => gl.getUniformLocation(mainProg, name);
    const uLoc = {
      VP: U('uVP'),
      LightVP: U('uLightVP'),
      Eye: U('uEye'),
      LightDir: U('uLightDir'),
      ShadowMap: U('uShadowMap'),
      ThemeId: U('uThemeId'),Edition:U('uEdition'),Viewport:U('uViewport'),
      ColumnCount: U('uColumnCount'),
      Time: U('uTime'),
      FlowPhase: U('uFlowPhase'),
      Bg: U('uBg'),
      Plinth: U('uPlinth'),
      PlinthDark: U('uPlinthDark'),
      Metal: U('uMetal'),
      DimBisque: U('uDimBisque'),
      KeyColor: U('uKeyColor'),
      KeyIntensity: U('uKeyIntensity'),
      FillColor: U('uFillColor'),
      FillIntensity: U('uFillIntensity'),
      RimColor: U('uRimColor'),
      RimIntensity: U('uRimIntensity'),
      SkyColor: U('uSkyColor'),
      GroundColor: U('uGroundColor'),
      AmbientScale: U('uAmbientScale'),
      IblScale: U('uIblScale'),
      ShadowStrength: U('uShadowStrength'),
      FloorShadowDark: U('uFloorShadowDark'),
      SpotPool: U('uSpotPool'),
      CatColors: U('uCatColors'),
      CatRough: U('uCatRough'),
      CatMetal: U('uCatMetal'),
    };

    // Setup 2048x2048 Real-Time Shadow Depth FBO (DEPTH_COMPONENT24 + hardware PCF compare)
    const SHADOW_SIZE = window.innerWidth < 750 ? 1024 : 2048;
    const shadowTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texImage2D(
      gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24,
      SHADOW_SIZE, SHADOW_SIZE, 0,
      gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);

    const shadowFbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // Key light direction (upper-right-front gallery softbox -> casts rich diagonal PCF shadows
    // from front +Z overpasses onto rear -Z crossing ribbons & down onto stepped plinth!)
    const LIGHT_DIR = vec3.norm([0.34, 0.70, 0.63]);
    const LIGHT_TARGET = [0.0, 1.05, -0.05];
    const LIGHT_EYE = vec3.add(LIGHT_TARGET, vec3.scale(LIGHT_DIR, 9.5));
    const lightView = mat4.lookAt(LIGHT_EYE, LIGHT_TARGET, [0, 1, 0]);
    const lightProj = mat4.ortho(-4.7, 4.7, -3.3, 3.3, 1.5, 19.0);
    const lightVP = mat4.mul(lightProj, lightView);

    function setupVao(buf) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const stride = STRIDE_FLOATS * 4;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 24);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 4, gl.FLOAT, false, stride, 40);
      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4,4,gl.FLOAT,false,stride,56);
      gl.bindVertexArray(null);
      return vao;
    }

    // Ground at the actual bottom of the plinth.
    const FLOOR_Y=-.161;
    const floorVerts = [];
    const F = 24;
    pushQuad(
      floorVerts,
      makeV(-F, FLOOR_Y, F, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1),
      makeV(F, FLOOR_Y, F, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1),
      makeV(F, FLOOR_Y, -F, 0, 1, 0, 1, 1, 0, 0, 0, 0, 0, 1),
      makeV(-F, FLOOR_Y, -F, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1)
    );
    const floorBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, floorBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(floorVerts), gl.STATIC_DRAW);
    const floorVao = setupVao(floorBuf);
    const floorCount = floorVerts.length / STRIDE_FLOATS;

    // 2. Static Stepped Beveled Architectural Plinth (Clean Monolith — Zero Stray Lines!)
    const plinthVerts = [];
    // A slim bed with a recessed metal foot leaves space to read the
    // crossing. No column of values is encoded in the base thickness.
    addBeveledSlab(plinthVerts,-3.37,3.37,-.161,-.104,-1.10,1.02,.018,5);
    addBeveledSlab(plinthVerts,-3.47,3.47,-.104,0,-1.26,1.18,.026,1);
    const plinthBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, plinthBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(plinthVerts), gl.STATIC_DRAW);
    const plinthVao = setupVao(plinthBuf);
    const plinthCount = plinthVerts.length / STRIDE_FLOATS;

    // 3. Dynamic Sculpted Sculpture Buffer (Columns, Brass End-Caps, 3D Viaduct Ribbons)
    const dynBuf = gl.createBuffer();
    const dynVao = setupVao(dynBuf);
    let dynCount=0,meshSpans=[],surface=null;

    // ============================================================================
    // State: Themes, Controls, Focus Chain, Damped Springs & Camera Stops
    // ============================================================================
    // The material is fixed in the brief. There is no runtime theme switch.
    const themeName = model.material;
    // Edition provides the room and the tracing ink; the brief still
    // owns the stone, wood, metal and every quantity of the actual model.
    const edition=({print:1,scope:2,block:3})[document.documentElement.dataset.edition]||0;
    const native=THEMES[themeName];
    const theme=edition===2?{...native,bg:[7/255,29/255,37/255],dimBisque:[.27,.36,.395],
      fillIntensity:native.fillIntensity+.105,spotPool:1,floorShadowDark:.43,shadowStrength:.81}:
      edition?{...native,bg:(edition===1?[246,243,233]:[247,246,239]).map(v=>v/255),
      dimBisque:edition===1?[.82,.795,.739]:[.78,.83,.885],spotPool:0,floorShadowDark:.32}:native;

    const liveControls = { ...model.defaultControls };
    const targetControls = { ...model.defaultControls };
    let currentState = model.solve(liveControls);

    let stageIdx = 0;
    let camPos=0,aim=0;
    let animFromPos = 0;
    let animTargetPos = null;
    let animStart = 0;

    // Smoothly damped 360° orbit offset
    let orbitYaw = 0, orbitPitch = 0;
    let targetOrbitYaw = 0, targetOrbitPitch = 0;

    // Stage 0 progressive left-to-right weaving entrance
    let weaveProgress = reduced ? 1 : 0.02;
    let weaveTarget = 1;
    let weaveActive = !reduced;

    // Causal focus & hover state
    let focusSpec = 'all';
    let activeChain=model.getConnectedChain('all',currentState),bands=Object.create(null);
    let hoveredItem = null; // { kind: 'node' | 'link', id: string }

    // 2nd-order damped harmonic springs per node & per link
    const nodeSprings = new Map();
    const linkSprings = new Map();
    const nodeSeeds = new Map();
    const linkSeeds = new Map();

    // Colour belongs to the declared group, never to a particular author's IDs.
    for (const n of model.baseState.nodes) {
      nodeSprings.set(n.id, { y:0, vy:0, z:0, vz:0, dim:0, hi:0 });
      const peers=model.baseState.nodes.filter(peer=>peer.col===n.col && peer.category===n.category);
      nodeSeeds.set(n.id,peers.length>1 ? 1.6*peers.indexOf(n)/(peers.length-1)-.8 : 0);
    }
    model.baseState.links.forEach((l, i) => {
      linkSprings.set(l.id, { extraY:0, vey:0, extraZ:0, vez:0, activeT:0, dim:0, hi:0 });
      const source=model.baseState.nodeMap[l.source];
      const repeated=model.baseState.nodes.some(n=>n.id!==source.id && n.col===source.col && n.category===source.category);
      linkSeeds.set(l.id, nodeSeeds.get(repeated?l.source:l.target) ?? ((i%3)-1)*.5);
    });

    // A true orthographic front -> fixed-geometry reveal -> orthographic front.
    // A label or colour can change, but selection never displaces a ribbon or its ends.
    const CAM_STOPS = model.viewAngles.map(({yaw,pitch})=>({
      yaw:yaw*Math.PI/180,pitch:pitch*Math.PI/180,dist:10,tx:0,ty:1.10,tz:0
    }));

    let W = 960, H = 640, dpr = 1;
    let flowPhase = 0;
    let lastTs = performance.now();
    let lastVP = null;
    let destroyed = false;
    let rafId = 0;
    let redrawUntil=0;
    function invalidate(ms=1100) {
      redrawUntil = Math.max(redrawUntil,performance.now()+(reduced ? 50 : ms));
      if (!destroyed && !rafId) rafId=requestAnimationFrame(tick);
    }
    let occupied=[],snapping=false;
    function settle(){
      if(change){adopt(change.to);change=null}
      weaveProgress=1;weaveActive=false;camPos=aim;animTargetPos=null;
      orbitYaw=targetOrbitYaw;orbitPitch=targetOrbitPitch;
      fadeUntil=0;snapping=true;
      try{render(0)}finally{snapping=false}
    }

    function recomputeChain() {
      const ch = model.getConnectedChain(focusSpec, currentState);
      activeChain = ch || model.getConnectedChain('all', currentState);
      bands=model.traceBands(activeChain,currentState);
    }

    function notifySelect() {
      if (typeof cb.onSelect === 'function') {
        cb.onSelect({
          ...activeChain,
          nodeIds: new Set(activeChain.nodeIds),
          linkIds: new Set(activeChain.linkIds),
          state: currentState,
        });
      }
    }

    function getCamera(aspect) {
      const i = Math.min(1, Math.floor(camPos));
      const f = clamp(camPos - i,0,1);
      const a = CAM_STOPS[i], b = CAM_STOPS[i + 1];
      const yaw = lerp(a.yaw, b.yaw, f) + orbitYaw;
      const pitch = clamp(lerp(a.pitch, b.pitch, f) + orbitPitch, 0, 1.28);
      const dist = lerp(a.dist, b.dist, f);
      const target = [lerp(a.tx, b.tx, f), lerp(a.ty, b.ty, f), lerp(a.tz, b.tz, f)];
      const eye = [
        target[0] + dist * Math.cos(pitch) * Math.sin(yaw),
        target[1] + dist * Math.sin(pitch),
        target[2] + dist * Math.cos(pitch) * Math.cos(yaw),
      ];
      return { yaw, pitch, dist, target, eye };
    }

    // Frame all physically occupied corners, even after an orbit or portrait resize.
    // Preserve a fixed front-view scale when testing alternative controls.
    function fitProjection(view) {
      let lx=Infinity,rx=-Infinity,by=Infinity,ty=-Infinity;
      const frame=(xs,ys,zs)=>{
        for (const x of xs) for(const y of ys) for(const z of zs) {
          const u=view[0]*x+view[4]*y+view[8]*z+view[12];
          const v=view[1]*x+view[5]*y+view[9]*z+view[13];
          lx=Math.min(lx,u);rx=Math.max(rx,u);by=Math.min(by,v);ty=Math.max(ty,v);
        }
      };
      frame([-3.5,3.5],[-.163,0],[-1.27,1.2]);
      const bound=currentState.bounds;
      frame([-3.13,3.13],[.03,2.53],[Math.min(-.18,bound.zMin),Math.max(.18,bound.zMax)]);
      const small=W<650,pocket=W<490&&H<182;
      const top=pocket?26:H<270?34:small?42:64,bottom=pocket?6:H<270?16:small?22:32;
      const margin=small?Math.max(12,W*.035):Math.min(82,W*.064);
      const scale=Math.max(.25, Math.min((W-margin*2)/(rx-lx),(H-top-bottom)/(ty-by)));
      const cx=(lx+rx)/2,cy=(by+ty)/2+(top-bottom)/(2*scale),dx=W/scale/2,dy=H/scale/2;
      return mat4.ortho(cx-dx,cx+dx,cy-dy,cy+dy,.25,65);
    }

    let change=null,fadeUntil=0;
    const inMotion=()=>!destroyed&&(animTargetPos!==null||weaveActive||!!change||
      Math.abs(targetOrbitYaw-orbitYaw)>.0001||Math.abs(targetOrbitPitch-orbitPitch)>.0001||performance.now()<fadeUntil);
    function adopt(next){
      currentState=next;
      Object.assign(liveControls,next.controls);recomputeChain()
    }
    function setControls(values,instant=false){
      const next=model.solve({...targetControls,...values});
      Object.assign(targetControls,next.controls);
      const identical=model.controls.every(c=>liveControls[c.id]===targetControls[c.id]);
      if(reduced||instant||identical){
        change=null;
        adopt(next);render(0)
      }else{
        change={start:performance.now(),from:{...liveControls},to:next};
        invalidate(900)
      }
      cb.onStateChange?.(next)
    }
    function updatePhysics(dt) {
      // Use a feasible distribution at every instant, including when
      // interpolating two presets that allocate whole units. If the next
      // step is infeasible, hold the last valid solution; never clip it.
      if(change){
        const t=clamp((performance.now()-change.start)/755,0,1);
        if(t>=1){adopt(change.to);change=null}
        else{
          const values={},u=smoothstep(0,1,t);
          for(const c of model.controls){
            const v=lerp(change.from[c.id],targetControls[c.id],u);
            const quantized=c.min+Math.round((v-c.min)/c.step)*c.step;
            values[c.id]=change.from[c.id]===targetControls[c.id]?change.from[c.id]:
              clamp(+quantized.toPrecision(14),Math.min(change.from[c.id],targetControls[c.id]),Math.max(change.from[c.id],targetControls[c.id]))
          }
          if(model.controls.some(c=>values[c.id]!==liveControls[c.id])){
            try{adopt(model.solve(values))}catch(e){if(!(e instanceof RangeError))throw e}
          }
        }
      }
      // 2. Smooth weave entrance
      if (weaveActive) {
        weaveProgress = clamp(weaveProgress + dt / 1.15, 0, weaveTarget);
        if (weaveProgress >= weaveTarget - 1e-4) {
          weaveProgress = weaveTarget;
          weaveActive = false;
        }
      }

      // 3. Smooth damped orbit interpolation
      const orbitAlpha = reduced ? 1 : 1 - Math.exp(-dt * 14);
      orbitYaw = lerp(orbitYaw, targetOrbitYaw, orbitAlpha);
      orbitPitch = lerp(orbitPitch, targetOrbitPitch, orbitAlpha);

      const isFocused=activeChain && activeChain.kind!=='all';
      const alpha=reduced||snapping?1:1-Math.exp(-dt*11);
      // Preserve each flow's world coordinates. The oblique camera, not an animated
      // relayout, separates chronological crossings. Colour is only a reading aid.
      for(const n of currentState.nodes){
        const s=nodeSprings.get(n.id),on=isFocused && activeChain.nodeIds.has(n.id);
        s.dim=lerp(s.dim,isFocused&&!on ? .90:0,alpha);
        s.hi=lerp(s.hi,hoveredItem?.id===n.id?1:on ? .35:0,alpha);
      }
      for(const l of currentState.links){
        const s=linkSprings.get(l.id),on=isFocused&&!!bands[l.id];
        s.dim=lerp(s.dim,isFocused&&!on ? .90:0,alpha);
        s.hi=lerp(s.hi,hoveredItem?.id===l.id?1:on ? .45:0,alpha);
      }
    }

    // Orbiting changes only the view; focus springs affect ink, never
    // vertex positions. Keep the exact swept surface used for picking.
    // Rebuild for a new allocation, a different trace or a growing ribbon.
    let meshState,meshWeave,meshBands;
    function rebuildDynamicMesh() {
      if(surface&&meshState===currentState&&meshWeave===weaveProgress&&meshBands===bands){
        let dirty=false;
        for(const [start,end,object] of meshSpans){
          if(!object||start===end)continue;
          const ink=(object.kind==='node'?nodeSprings:linkSprings).get(object.id);
          if(Math.abs(surface[start+8]-ink.dim)<1e-6&&Math.abs(surface[start+9]-ink.hi)<1e-6)continue;
          for(let k=start;k<end;k+=STRIDE_FLOATS){
            surface[k+8]=ink.dim;surface[k+9]=ink.hi;
          }
          dirty=true
        }
        if(dirty){
          gl.bindBuffer(gl.ARRAY_BUFFER,dynBuf);
          gl.bufferSubData(gl.ARRAY_BUFFER,0,surface)
        }
        return false
      }
      meshState=currentState;meshWeave=weaveProgress;meshBands=bands;
      const verts = [];

      meshSpans=[];
      // Thin guide rails, not decorative columns scattered through the
      // diagram. Only a node of positive height receives a coloured sleeve.
      for(const col of currentState.columns){
        const stack=col.nodeIds.map(id=>currentState.nodeMap[id]);
        const end=Math.max(...stack.map(q=>q.yTop))+.037;
        const foot=stack[0].radius;
        addLatheCylinder(verts,col.x,0,0,.042,foot+.057,.009,32,2,0,0,0,0,.5);
        addLatheCylinder(verts,col.x,0,.035,end,foot*.29,.007,20,5,0,0,.12,0,.44);
        addLatheCylinder(verts,col.x,0,end-.01,end+.013,foot*.71,.005,32,2,0,0,0,0,.64);
      }
      meshSpans.push([0,verts.length,null]);
      for (const n of currentState.nodes) {
        if(!(n.value>0))continue;
        const start=verts.length;
        const sp=nodeSprings.get(n.id),seed=nodeSeeds.get(n.id)||0;
        const cat=CATEGORY_INDEX[n.category]??0,r=n.radius;
        const bottom=n.yBot,top=n.yTop;
        addLatheCylinder(verts,n.x,0,bottom,top,r,.012,32,3,cat,seed,sp.dim,sp.hi);
        if(n.height>.034){
          const h=Math.min(.009,n.height*.11);
          for(const y of [bottom+h,top-h])addLatheCylinder(verts,n.x,0,y-h,y+h,r+.004,.003,28,2,cat,seed,sp.dim,sp.hi,.52)
        }
        meshSpans.push([start,verts.length,{kind:'node',id:n.id}])
      }
      // 2. Sculpted 3D viaduct ribbons with staggered column-by-column weave entrance
      const spanCount = Math.max(1, model.colCount - 1);
      for (let idx = 0; idx < currentState.links.length; idx++) {
        const l = currentState.links[idx];
        if (l.value<=0) continue;
        const srcSp = nodeSprings.get(l.source);
        const tgtSp = nodeSprings.get(l.target);
        const lSp = linkSprings.get(l.id);
        const seed = linkSeeds.get(l.id) || 0;

        // Staggered weave window across spans (left -> right loom flow)
        const spanStart = (l.sourceCol / spanCount) * 0.60 + (idx % 4) * 0.022;
        const spanEnd = Math.min(1.0, spanStart + 0.40);
        const weaveU = weaveProgress >= 0.999 ? 1.0 : easeOutCubic(clamp((weaveProgress - spanStart) / (spanEnd - spanStart), 0, 1));

        const start=verts.length;
        addSculptedRibbon(verts, l, srcSp, tgtSp, lSp, weaveU, lSp.dim,lSp.hi,seed,bands[l.id]);
        meshSpans.push([start,verts.length,{kind:'link',id:l.id}]);
      }

      const f32=surface=new Float32Array(verts);
      dynCount = f32.length / STRIDE_FLOATS;
      gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
      gl.bufferData(gl.ARRAY_BUFFER, f32, gl.DYNAMIC_DRAW);
      return true;
    }

    // ============================================================================
    // True 3D Ray Picking (Nodes + Swept 3D Ribbons, Depth-Sorted)
    // ============================================================================
    // Use the very triangles uploaded for this frame. A distance-to-line
    // tolerance can incorrectly select a different origin across a crossing,
    // and even finds zero-width branches where there is nothing to see.
    function pick3D(clientX, clientY) {
      const r=glCanvas.getBoundingClientRect();
      if(!lastVP||!r.width||!r.height)return null;
      const sx=(clientX-r.left)*W/r.width,sy=(clientY-r.top)*H/r.height;
      const tag=occupied.find(t=>sx>=t.bx&&sx<=t.bx+t.bw&&sy>=t.by&&sy<=t.by+t.bh);
      if(tag)return {kind:tag.mode,id:tag.node.id};
      return surfaceAt(sx,sy)
    }
    function surfaceAt(sx,sy){
      const xp=sx*2/W-1,yp=1-sy*2/H,h=STRIDE_FLOATS;
      const m=lastVP;
      let depth=1,hit=null;
      const scan=(v,start,end,item)=>{
        // vp is orthographic; barycentric interpolation conserves depth.
        for(let a=start;a<end;a+=h*3){
          const b=a+h,c=b+h;
          const ax=m[0]*v[a]+m[4]*v[a+1]+m[8]*v[a+2]+m[12];
          const bx=m[0]*v[b]+m[4]*v[b+1]+m[8]*v[b+2]+m[12];
          const cx=m[0]*v[c]+m[4]*v[c+1]+m[8]*v[c+2]+m[12];
          if(xp<Math.min(ax,bx,cx)||xp>Math.max(ax,bx,cx))continue;
          const ay=m[1]*v[a]+m[5]*v[a+1]+m[9]*v[a+2]+m[13];
          const by=m[1]*v[b]+m[5]*v[b+1]+m[9]*v[b+2]+m[13];
          const cy=m[1]*v[c]+m[5]*v[c+1]+m[9]*v[c+2]+m[13];
          if(yp<Math.min(ay,by,cy)||yp>Math.max(ay,by,cy))continue;
          const d=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
          if(Math.abs(d)<1e-14)continue;
          const t=((xp-ax)*(cy-ay)-(yp-ay)*(cx-ax))/d;
          const u=((yp-ay)*(bx-ax)-(xp-ax)*(by-ay))/d;
          if(t<0||u<0||t+u>1)continue;
          const z=i=>m[2]*v[i]+m[6]*v[i+1]+m[10]*v[i+2]+m[14];
          const candidate=z(a)*(1-t-u)+z(b)*t+z(c)*u;
          if(candidate<depth){depth=candidate;hit=item}
        }
      };
      scan(plinthVerts,0,plinthVerts.length,null);
      for(const [start,end,obj] of meshSpans)scan(surface,start,end,obj);
      return hit
    }

    const formatAmount=model.formatAmount;
    const type='-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif';
    const narrowType='-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif';
    const palette=edition===1?{text:'#192d28',paper:'#fffdf7',line:'#4d605a',hi:'#fffdf6',select:'#a02f1d',track:'#9c3426'}:
      edition===2?{text:'#effbf9',paper:'#112f37',line:'#afcdce',hi:'#0a2227',select:'#96e8d8',track:'#91e5d6'}:
      edition===3?{text:'#10172a',paper:'#fcfcf5',line:'#344166',hi:'#fff',select:'#173dd7',track:'#142fb7'}:
      theme.id===2?{text:'#fcf6e8',paper:'#1b2229',line:'#aec4c6',hi:'#ffd498',select:'#893d0d',track:'#efad53',edge:'#29353c'}:
      theme.id===1?{text:'#312921',paper:'#fff9eb',line:'#715947',hi:'#fcf8ee',select:'#075866',track:'#085f6b',edge:'#cfbca4'}:
      {text:'#192e38',paper:'#fffdf6',line:'#52636a',hi:'#fffdf6',select:'#135982',track:'#125883',edge:'#b6c0bf'};
    let evidence=null;
    const project=(vp,x,y,z=0)=>mat4.project(vp,[x,y,z],W,H);
    const font=(size,w=590,nums=false)=>w+' '+size+'px '+(nums?narrowType:type);
    const width=(s,f)=>{hctx.font=f;return hctx.measureText(s).width};

    const rule=(x,y,a,b,ink,thick=1)=>{
      hctx.beginPath();hctx.moveTo(x,y);hctx.lineTo(a,b);hctx.strokeStyle=ink;hctx.lineWidth=thick;hctx.stroke()
    };
    const put=(t,x,y,ink,f,align='center',limit=W)=>{
      hctx.fillStyle=ink;hctx.font=f;hctx.textAlign=align;hctx.textBaseline='middle';
      hctx.fillText(t,x,y,Math.max(1,limit))
    };
    function drawHUD(vp,cam){
      const ctx=hctx;
      ctx.clearRect(0,0,W,H);
      const focused=activeChain?.kind!=='all',compact=W<630||H<320,phone=W<490,cols=currentState.columns;
      const tiny=H<195,fs=phone?clamp(W*.0345,11,14):compact?clamp(W*.0209,12,16):clamp(W*.0192,14,27);
      const labelY=tiny?11:compact?17:25;
      const minTop=labelY+(compact?13:21),baseH=H-(tiny?3:compact?11:21);
      const ink=palette.text,call=palette.select;
      const titles=[],candidates=[],series=[];
      const end=model.colCount-1;
      const face=Math.abs(cam.pitch)<.035&&Math.abs(cam.yaw)<.035;
      const anchors=cols.map(q=>project(vp,q.x,1.22,0));
      const stable=face&&anchors.every((q,i)=>!!q&&(!i||q.x-anchors[i-1].x>W*.103));
      const drawHeaders=!phone||cols.length<5;
      for(const c of cols){
        const span=W/cols.length;
        const x=stable?anchors[c.index].x:span*(c.index+.5);
        const space=Math.min(stable?Math.abs(anchors[1].x-anchors[0].x)-7:span-6,Math.min(x,W-x)*2-6);
        const name=c.label,f=font(fs*(compact?1:1.02),640);
        if(!drawHeaders&&c.index!==0&&c.index!==end)continue;
        const bx=drawHeaders?x:c.index?W*.8:W*.20;
        const room=drawHeaders?space:W*.36;
        if(Math.abs(cam.yaw)>1.19)continue;
        const w=Math.min(room,width(name,f));
        put(name,bx,labelY,ink,f,'center',room);
        titles.push([name,bx-w/2,labelY-fs*.62,w,fs*1.24]);
        if(drawHeaders&&c.index<end){
          const gap=stable?(anchors[c.index+1].x-x):span;
          if(gap>width(name,f)+fs*2.45&&gap>width(cols[c.index+1].label,f)+fs*2.45)
            put('→',x+gap*.5,labelY,palette.line,font(fs*.9,510))
        }
      }
      if(Math.abs(cam.yaw)>1.19)put('手动视角',W*.5,labelY,palette.line,font(fs,570));
      else if(!drawHeaders)put(cols.length+' 个阶段',W*.5,labelY,palette.line,font(fs,540));
      const countModel=activeChain?.nodeIds?.size||0;
      const add=(n,p,what,sign,important,rank,mode='node',keep=true)=>{
        if(!p||!keep)return;
        const link=mode==='link'?n:null;
        const outer=!link&&(n.col===0||n.col===end),anchor=activeChain.anchorNodeId===n.id||!!link;
        const right=outer&&n.col===end;
        const hover=hoveredItem?.id===n.id;
        const turned=focused&&(!face||countModel>model.colCount+1);
        const size=fs*(link||outer||anchor?1:.95);
        const nameFont=font(size,anchor||hover?730:600);
        const valueFont=font(size*(outer&&!compact?1.15:1),710,true);
        const name=what,val=sign;
        let ww=width(name,nameFont),number=width(val,valueFont);
        const line=phone?size*1.23:size*1.28,px=phone?4:7,gap=phone?4:7;
        const itemMax=W/(Math.min(cols.length,5)+.06);
        const isStack=(outer&&(phone||face)||ww+number+gap+px*2>itemMax*.91||turned&&!anchor)&&2*line+4<baseH-minTop;
        let bw=(isStack?Math.max(ww,number):ww+number+gap)+2*px,bh=isStack?line*2+5:line+(compact?6:10);
        if(isStack&&Math.max(ww,number)>W*.45)bw=Math.min(bw,W*.68);
        const pad=phone&&tiny&&focused&&!face?18:clamp(fs*.87,10,24),dx=outer?(right?1:-1):0;
        let x=p.x-bw*.5,y=p.y-bh*.5;
        if(outer)x=right?p.x+pad:p.x-pad-bw;
        if(link)y=p.y-bh-(compact?16:30);
        const x0=clamp(x,4,W-bw-4),y0=clamp(y,minTop,baseH-bh);
        const it={node:n,link,ax:p.x,ay:p.y,bx:x0,by:y0,bw,bh,name,val,nameFont,valueFont,ww,number,line,px,gap,isStack,outer,right,anchor,hover,important,mode,rank,x0,y0,dx};
        candidates.push(it)
      };
      const ids=activeChain.nodeIds;
      for(const n of currentState.nodes){
        const p=project(vp,n.x+n.radius*Math.sin(cam.yaw),n.yMid,n.radius*Math.cos(cam.yaw));
        const on=focused&&ids.has(n.id),active=n.id===activeChain.anchorNodeId,hover=hoveredItem?.id===n.id;
        const final=n.col===end,origin=n.col===0,outcome=n.id===model.outcomeId;
        const picked=activeChain.anchorLinkId&&currentState.linkMap[activeChain.anchorLinkId];
        const edge=!!picked&&(picked.source===n.id||picked.target===n.id);
        const important=active||hover||(!focused&&outcome);
        // A dense web has many possible descendants. Keep the immediate
        // endpoints and only proven quantities, rather than a wall of guesses.
        const wideTrace=countModel>Math.max(cols.length+4,9);
        const known=(activeChain.byStation?.[n.id]?.min||0)>0;
        const show=wideTrace?active||edge||known&&(final||origin)||outcome&&on:on;
        // On very short stages an intermediate receipt can cover the
        // actual crossing. Its name and amount remain in the reading lane.
        const concise=phone&&H<180&&focused&&!face;
        const readable=hover||(focused?show&&(!concise||active||final||origin):!phone||final||origin);
        if(p)series.push({id:n.id,x:p.x,y:p.y,value:n.value,selected:on});
        const q=hover?150:active?142:!focused&&outcome?125:final?84:origin?81:edge?73:on?61:40;
        if(weaveActive&&n.col>0&&weaveProgress<(n.col-1)/(cols.length-1)*.6+.29)continue;
        if(!hover&&!active&&!edge&&focused&&n.value===0)continue;
        const short=(!face&&focused&&!wideTrace&&n.short!==n.label&&n.label.length<=6)?n.label:n.short;
        add(n,p,short,formatAmount(n.value),important,q,'node',readable)
      }
      const activeLink=activeChain.anchorLinkId&&currentState.linkMap[activeChain.anchorLinkId];
      if(activeLink?.value>0){
        // The centre line of a hidden band projects onto the band in
        // front of it. Anchor the leader on an exposed fragment only.
        // With no exposed fragment the reading column remains sufficient.
        let point=null;
        for(const t of [.43,.3,.65,.21,.8,.13,.88,.54]){
          const p=model.sampleLinkPoint(activeLink,t);
          const spot=project(vp,p.x,p.yMid,p.z);
          if(!spot||surfaceAt(spot.x,spot.y)?.id!==activeLink.id)continue;
          point=spot;break
        }
        if(point)add(activeLink,point,'所选',formatAmount(activeLink.value),true,146,'link')
      }
      // Work in the projection, not in source order. Move a label, never
      // its node. The selected label and the result have first claim.
      const clash=(r,s)=>r.x<s.bx+s.bw+4&&r.x+r.w>s.bx-4&&r.y<s.by+s.bh+3&&r.y+r.h>s.by-3;
      occupied=[];
      for(const it of candidates.slice().sort((a,b)=>b.rank-a.rank||a.ay-b.ay)){
        const w=it.bw,h=it.bh;if(w>W-8||h>baseH-minTop)continue;
        const step=h+5,dx=it.dx||1;
        const options=[];
        const xs=it.outer?[it.x0,it.x0+dx*10,it.ax-w/2,it.x0-dx*(w+22)]:
          [it.x0,it.ax+12,it.ax-w-12,it.ax-w*.7,it.ax-w*.3];
        const ys=[0,-1,1,-2,2,-3,3,-4,4].map(n=>it.y0+n*step);
        ys.push(minTop,baseH-h);
        for(let i=0;i<xs.length;i++)for(const raw of ys){
          const x=clamp(xs[i],4,W-4-w),y=clamp(raw,minTop,baseH-h);
          if(occupied.some(o=>clash({x,y,w,h},o)))continue;
          const aimX=clamp(it.ax,x,x+w),aimY=clamp(it.ay,y,y+h);
          const length=Math.hypot(aimX-it.ax,aimY-it.ay);
          if(it.rank<110&&length>Math.max(phone?28:45,H*.196))continue;
          let cost=Math.abs(x-it.x0)*.94+Math.abs(y-it.y0)+i*2;
          if(!it.link&&it.outer&&face&&length<3)cost+=10;
          if(it.link&&length<10)cost+=84;
          for(const o of occupied){
            if(o.link&&o.ax>x-3&&o.ax<x+w+3&&o.ay>y-3&&o.ay<y+h+3)cost+=211
          }
          for(const b of occupied){
            for(let k=1;k<=7;k++){
              const tx=it.ax+(aimX-it.ax)*k/8,ty=it.ay+(aimY-it.ay)*k/8;
              if(tx>b.bx-2&&tx<b.bx+b.bw+2&&ty>b.by-2&&ty<b.by+b.bh+2){cost+=158;break}
            }
          }
          options.push({x,y,cost,aimX,aimY,length});
          if(cost<.001)break
        }
        const place=options.sort((a,b)=>a.cost-b.cost)[0];if(!place)continue;
        Object.assign(it,{bx:place.x,by:place.y,distance:place.length,aimX:place.aimX,aimY:place.aimY});
        occupied.push(it)
      }
      for(const b of occupied){
        if(b.distance<6)continue;
        const color=b.important?palette.track:palette.line;
        rule(b.ax,b.ay,b.aimX,b.aimY,palette.paper,3.4);rule(b.ax,b.ay,b.aimX,b.aimY,color,b.important?1.7:1.06);
        ctx.beginPath();ctx.arc(b.ax,b.ay,compact?2.6:3.3,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=palette.paper;ctx.lineWidth=1;ctx.stroke();
      }
      for(const b of occupied){
        const {bx:x,by:y,bw:w,bh:h}=b;
        ctx.fillStyle=b.important?call:palette.paper;
        if(!b.important){ctx.shadowColor=theme.id===2?'#0005':'#311f101c';ctx.shadowOffsetY=1;ctx.shadowBlur=4}
        ctx.beginPath();ctx.roundRect(x,y,w,h,compact?2:3);ctx.fill();
        ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.shadowColor='transparent';
        if(b.hover){ctx.strokeStyle=palette.track;ctx.lineWidth=2;ctx.stroke()}
        const text=b.important?palette.hi:ink;
        if(b.isStack){
          put(b.name,x+w*.5,y+h*.5-b.line*.51,text,b.nameFont,'center',w-2*b.px);
          put(b.val,x+w*.5,y+h*.5+b.line*.51,text,b.valueFont,'center',w-2*b.px)
        }else{
          put(b.name,x+b.px,y+h*.5,text,b.nameFont,'left',b.ww);
          put(b.val,x+w-b.px,y+h*.5,text,b.valueFont,'right',b.number+.25)
        }
      }
      hudCanvas.dataset.labelCount=String(occupied.length);
      hudCanvas.dataset.labelBoxes=JSON.stringify(occupied.map(it=>[it.node.id,it.bx,it.by,it.bw,it.bh]));
      glCanvas.dataset.view=[cam.yaw,cam.pitch].map(v=>(v*180/Math.PI).toFixed(1)).join(',');
      glCanvas.dataset.moving=String(inMotion());
      const rays=currentState.links.map(l=>{
        const pts=[.18,.33,.5,.68,.82].map(t=>{
          const r=model.sampleLinkPoint(l,t),p=project(vp,r.x,r.yMid,r.z);
          return [p.x,p.y]
        });
        return {id:l.id,value:l.value,pts,plan:bands[l.id]||null}
      });
      evidence={index:stageIdx,width:W,height:H,view:glCanvas.dataset.view,hover:hoveredItem?.id??null,weave:weaveProgress,
        labels:occupied.map(b=>({id:b.node.id,kind:b.mode,box:[b.bx,b.by,b.bw,b.bh],point:[b.ax,b.ay],name:b.name,value:b.val})),
        nodes:series,rays,titles};
      if(typeof cb.onPaint==='function')cb.onPaint(currentState,evidence)
    }

    function uploadThemeUniforms() {
      gl.uniform1i(uLoc.ThemeId, theme.id);
      gl.uniform1i(uLoc.Edition,edition);
      gl.uniform2f(uLoc.Viewport,glCanvas.width,glCanvas.height);
      gl.uniform1i(uLoc.ColumnCount, model.colCount);
      gl.uniform3fv(uLoc.Bg, theme.bg);
      gl.uniform3fv(uLoc.Plinth, theme.plinth);
      gl.uniform3fv(uLoc.PlinthDark, theme.plinthDark);
      gl.uniform3fv(uLoc.Metal, theme.metal);
      gl.uniform3fv(uLoc.DimBisque, theme.dimBisque);
      gl.uniform3fv(uLoc.KeyColor, theme.keyColor);
      gl.uniform1f(uLoc.KeyIntensity, theme.keyIntensity);
      gl.uniform3fv(uLoc.FillColor, theme.fillColor);
      gl.uniform1f(uLoc.FillIntensity, theme.fillIntensity);
      gl.uniform3fv(uLoc.RimColor, theme.rimColor);
      gl.uniform1f(uLoc.RimIntensity, theme.rimIntensity);
      gl.uniform3fv(uLoc.SkyColor, theme.skyColor);
      gl.uniform3fv(uLoc.GroundColor, theme.groundColor);
      gl.uniform1f(uLoc.AmbientScale, theme.ambientScale);
      gl.uniform1f(uLoc.IblScale, theme.iblScale);
      gl.uniform1f(uLoc.ShadowStrength, theme.shadowStrength);
      gl.uniform1f(uLoc.FloorShadowDark, theme.floorShadowDark);
      gl.uniform1f(uLoc.SpotPool, theme.spotPool);

      const flatCats = new Float32Array(15);
      for (let i = 0; i < 5; i++) {
        flatCats[i * 3] = theme.cats[i][0];
        flatCats[i * 3 + 1] = theme.cats[i][1];
        flatCats[i * 3 + 2] = theme.cats[i][2];
      }
      gl.uniform3fv(uLoc.CatColors, flatCats);
      gl.uniform1fv(uLoc.CatRough, new Float32Array(theme.catRough));
      gl.uniform1fv(uLoc.CatMetal, new Float32Array(theme.catMetal));
    }

    function render(dtSec = 0) {
      updatePhysics(dtSec);
      const changed=rebuildDynamicMesh();

      if (!reduced) {
        flowPhase += dtSec * 0.92;
      }

      // ---- PASS 1: 2048x2048 Real-Time Soft Shadow Depth Map ----
      // The light is fixed in world coordinates; a camera turn does not
      // disturb the depth pass. A fresh scene always starts with no mesh.
      if(changed){
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
        gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.6, 2.2);

        gl.useProgram(shadowProg);
        gl.uniformMatrix4fv(suLightVP, false, lightVP);

        gl.bindVertexArray(plinthVao);
        gl.drawArrays(gl.TRIANGLES, 0, plinthCount);

        gl.bindVertexArray(dynVao);
        gl.drawArrays(gl.TRIANGLES, 0, dynCount);

        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }

      // ---- PASS 2: Main Studio PBR + 16-Tap Vogel-Disk PCF Soft Shadows ----
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      gl.clearColor(theme.bg[0], theme.bg[1], theme.bg[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const cam = getCamera(W / H);
      const viewM = mat4.lookAt(cam.eye, cam.target, [0, 1, 0]);
      // Allocate a taller chart on tall stages. This is a single, data-independent
      // scale for every band and gap; it stays fixed between shots and simulations.
      // Both the picking ray and the projected labels use the exact same matrix.
      const ordinateScale = clamp((H - (W < 650 ? 52 : 106)) / W * 2.72, 1, 1.56);
      for (const k of [4,5,6]) viewM[k] *= ordinateScale;
      const projM = fitProjection(viewM);
      const vp = mat4.mul(projM, viewM);
      lastVP = vp;

      gl.useProgram(mainProg);
      gl.uniformMatrix4fv(uLoc.VP, false, vp);
      gl.uniformMatrix4fv(uLoc.LightVP, false, lightVP);
      gl.uniform3fv(uLoc.Eye, cam.eye);
      gl.uniform3fv(uLoc.LightDir, LIGHT_DIR);
      gl.uniform1f(uLoc.Time, performance.now() * 0.001);
      gl.uniform1f(uLoc.FlowPhase, flowPhase);
      uploadThemeUniforms();

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, shadowTex);
      gl.uniform1i(uLoc.ShadowMap, 0);

      gl.bindVertexArray(floorVao);
      gl.drawArrays(gl.TRIANGLES, 0, floorCount);

      gl.bindVertexArray(plinthVao);
      gl.drawArrays(gl.TRIANGLES, 0, plinthCount);

      gl.bindVertexArray(dynVao);
      gl.drawArrays(gl.TRIANGLES, 0, dynCount);

      // ---- 2D Museum HUD Overlay ----
      drawHUD(vp, cam);
    }

    function resize() {
      const r = glCanvas.getBoundingClientRect();
      W = Math.max(100, Math.round(r.width || 960));
      H = Math.max(90, Math.round(r.height || 640));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      glCanvas.width = Math.round(W * dpr);
      glCanvas.height = Math.round(H * dpr);
      hudCanvas.width = Math.round(W * dpr);
      hudCanvas.height = Math.round(H * dpr);
      hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(0);
    }

    function tick(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      if (animTargetPos !== null) {
        const t = clamp((now - animStart) / (reduced ? 1 : 880), 0, 1);
        camPos = lerp(animFromPos, animTargetPos, easeInOutCubic(t));
        if (t >= 1) {
          camPos = animTargetPos;
          animTargetPos = null;
        }
      }
      rafId=0;
      if(document.hidden)return;
      render(dt);
      if(!rafId&&(now<redrawUntil||inMotion()))rafId=requestAnimationFrame(tick);
    }

    // ============================================================================
    // Interactive 360° Damped Orbit + True 3D Click/Hover Picking + Double-Click Reset
    // ============================================================================
    let pointerDown = false;
    let movedDist = 0;
    let downX = 0, downY = 0;
    let lastX = 0, lastY = 0;

    const resetBtn = document.getElementById('resetOrbit');
    const syncResetBtn = () => {
      if (resetBtn) {
        resetBtn.hidden = Math.abs(targetOrbitYaw) < 0.015 && Math.abs(targetOrbitPitch) < 0.015;
      }
    };

    const clearHover=()=>{
      if(!hoveredItem)return;
      hoveredItem=null;glCanvas.style.cursor='grab';
      cb.onHover?.(null)
    };
    let pointerId=null;
    const onPointerDown = e => {
      if(pointerDown||e.button!==0||e.isPrimary===false)return;
      pointerId=e.pointerId;
      pointerDown = true;
      movedDist = 0;
      downX = lastX = e.clientX;
      downY = lastY = e.clientY;
      try { glCanvas.setPointerCapture(e.pointerId); } catch (_) {}
    };

    const onPointerMove = e => {
      if (pointerDown) {
        if(pointerId!==e.pointerId)return;
        invalidate(650);
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        movedDist += Math.hypot(dx, dy);
        if(movedDist>=6){
          clearHover();
          targetOrbitYaw-=dx*.0072;
          targetOrbitPitch=clamp(targetOrbitPitch+dy*.0052,-CAM_STOPS[aim].pitch,1.23-CAM_STOPS[aim].pitch);
        }
        lastX = e.clientX;
        lastY = e.clientY;
        glCanvas.style.cursor = 'grabbing';
        syncResetBtn();
        return;
      }
      // Hover ray picking
      const hit = pick3D(e.clientX, e.clientY);
      const prevKey = hoveredItem ? `${hoveredItem.kind}:${hoveredItem.id}` : '';
      const nextKey = hit ? `${hit.kind}:${hit.id}` : '';
      if (prevKey !== nextKey) {
        invalidate(620);
        hoveredItem = hit ? { kind: hit.kind, id: hit.id } : null;
        glCanvas.style.cursor = hit ? 'pointer' : 'grab';
        if (typeof cb.onHover === 'function') {
          cb.onHover(hoveredItem ? model.getConnectedChain(hoveredItem.id, currentState) : null);
        }
      }
    };

    const onPointerUp = e => {
      if(!pointerDown||pointerId!==e.pointerId)return;
      pointerDown = false;
      invalidate();
      const wasClick = movedDist < 6;
      if (wasClick) {
        const hit = pick3D(e.clientX, e.clientY);
        if (hit) {
          // Clicking an already-focused anchor toggles back to overview (or default focus in Stage 1)
          const sameAnchor =
            (hit.kind === 'node' && activeChain.anchorNodeId === hit.id && activeChain.kind !== 'all') ||
            (hit.kind === 'link' && activeChain.anchorLinkId === hit.id && activeChain.kind !== 'all');
          if (sameAnchor) {
            focusSpec = stageIdx === 1 ? model.defaultFocus : 'all';
          } else {
            focusSpec = hit.id;
          }
          recomputeChain();fadeUntil=reduced?0:performance.now()+430;
          if(reduced)render(0);notifySelect();
        } else if (focusSpec !== 'all' && stageIdx !== 1) {
          focusSpec = 'all';
          recomputeChain();fadeUntil=reduced?0:performance.now()+430;
          if(reduced)render(0);notifySelect();
        }
      }
      glCanvas.style.cursor = hoveredItem ? 'pointer' : 'grab';
    };

    const onPointerLeave = () => {
      if (!pointerDown && hoveredItem) {
        invalidate(620);
        clearHover();
      }
    };

    const resetOrbit = () => {
      invalidate();
      targetOrbitYaw = 0;
      targetOrbitPitch = 0;
      syncResetBtn();
    };

    const onCancel=e=>{
      if(e.pointerId===pointerId){pointerDown=false;glCanvas.style.cursor='grab';onPointerLeave()}
    };
    glCanvas.style.cursor = 'grab';
    glCanvas.addEventListener('pointerdown', onPointerDown);
    glCanvas.addEventListener('pointermove', onPointerMove);
    glCanvas.addEventListener('pointerup', onPointerUp);
    glCanvas.addEventListener('pointercancel',onCancel);
    glCanvas.addEventListener('pointerleave', onPointerLeave);
    glCanvas.addEventListener('dblclick', resetOrbit);
    if (resetBtn) resetBtn.addEventListener('click', resetOrbit);
    window.addEventListener('resize', resize);

    const onVisibility=()=>{if(!document.hidden)invalidate()};
    document.addEventListener('visibilitychange',onVisibility);
    const ro=typeof ResizeObserver==='function' ? new ResizeObserver(resize) : null;
    ro?.observe(glCanvas);
    resize();
    invalidate(1550);

    // ============================================================================
    // Public Scene Controller API
    // ============================================================================
    const api = {
      go(nextStageIdx,instant=false,focus='all') {
        const idx=clamp(Math.round(Number(nextStageIdx)||0),0,2);
        const prev=stageIdx;
        stageIdx=idx;resetOrbit();clearHover();
        aim=idx;
        const sameProjection=CAM_STOPS.every(c=>c.yaw===0&&c.pitch===0)||(camPos===0&&idx===2)||(camPos===2&&idx===0);
        animFromPos=camPos;animStart=performance.now();
        animTargetPos=(instant||reduced||sameProjection||camPos===idx)?null:idx;
        if(animTargetPos===null)camPos=idx;
        if(idx!==0||prev!==idx||instant){
          weaveActive=false;weaveProgress=1;
        }
        if(instant){orbitYaw=0;orbitPitch=0}
        focusSpec=idx===1&&focus==='all'?model.defaultFocus:focus;
        recomputeChain();
        fadeUntil=instant||reduced?0:performance.now()+450;
        if(instant||reduced)settle();
        else invalidate(1100);
        cb.onStageChange?.(stageIdx)
      },
      setControls,settle,
      angle(dest){
        resetOrbit();clearHover();
        aim=dest?1:0;
        animFromPos=camPos;animTargetPos=aim;animStart=performance.now();
        if(reduced)settle();else invalidate(980)
      },
      get moving(){return inMotion()},
      get proof(){return evidence},
      setFocus(nextFocus) {
        weaveActive=false;weaveProgress=1;
        focusSpec=nextFocus||'all';
        recomputeChain();
        fadeUntil=reduced?0:performance.now()+430;
        if(reduced)render(0);else invalidate(620);
        return api.getSelection()
      },

      getSelection() {
        return {
          ...activeChain,
          nodeIds: new Set(activeChain.nodeIds),
          linkIds: new Set(activeChain.linkIds),
          state: currentState,
        };
      },

      getState() {
        return model.solve(targetControls);
      },

      getTheme() {
        return themeName;
      },

      resetOrbit,

      destroy() {
        destroyed = true;ro?.disconnect();document.removeEventListener('visibilitychange',onVisibility);
        cancelAnimationFrame(rafId);
        window.removeEventListener('resize', resize);
        glCanvas.removeEventListener('pointerdown', onPointerDown);
        glCanvas.removeEventListener('pointermove', onPointerMove);
        glCanvas.removeEventListener('pointerup', onPointerUp);
        glCanvas.removeEventListener('pointerleave', onPointerLeave);
        glCanvas.removeEventListener('dblclick', resetOrbit);
        glCanvas.removeEventListener('pointercancel',onCancel);
        resetBtn?.removeEventListener('click',resetOrbit);
        surface=null;meshSpans=[];
        glCanvas.dataset.moving='false';
      },
    };

    return api;
  }

  if (typeof globalThis !== 'undefined') {
    globalThis.WinterSankeyScene = { mount, THEMES };
  }
})();
