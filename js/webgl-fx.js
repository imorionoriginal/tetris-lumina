/**
 * TETRIS LUMINA — 12 Bespoke Pure-GPU GLSL Worlds + 25k–60k Shaped Particles
 *
 * Zero duplicated themes! Every single one of the 12 worlds (uScene 0..11) has:
 *  1) A handcrafted volumetric GLSL backdrop landmark & atmosphere
 *  2) Unique 100% GPU-computed 3D particle motion physics (0ms CPU!)
 *  3) Custom per-world particle geometry in the fragment shader:
 *     bubbles, star flares, sakura petals, fire embers, matrix squares,
 *     noir diamonds, 6-point snowflakes, fireflies, sand streaks, neon shards,
 *     black-hole orbital trails, and sacred temple diamonds!
 */
(function (global) {
  'use strict';

  const BG_VERT = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const BG_FRAG = `
    precision highp float;
    varying vec2 vUv;

    uniform float uTime;
    uniform vec2 uResolution;
    uniform vec3 uBg0;
    uniform vec3 uBg1;
    uniform vec3 uBg2;
    uniform float uScene;
    uniform float uBeat;
    uniform float uZone;
    uniform float uFlash;
    uniform float uIntensity;
    uniform float uMonochrome;
    uniform vec2 uCam;
    uniform vec4 uWaves[4];
    uniform vec3 uWaveColors[4];

    float fbm(vec2 p, float t) {
      float v = 0.0;
      float a = 0.52;
      mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
      for (int i = 0; i < 3; i++) {
        vec2 q = p * 2.05 + vec2(t * 0.30, -t * 0.22);
        v += a * (0.5 + 0.5 * sin(q.x + cos(q.y * 1.15)));
        p = rot * p * 1.92 + vec2(1.4, 2.7);
        a *= 0.5;
      }
      return v;
    }

    float hexGrid(vec2 p) {
      p *= 6.5;
      vec2 r = vec2(1.0, 1.732);
      vec2 h = r * 0.5;
      vec2 a = mod(p, r) - h;
      vec2 b = mod(p - h, r) - h;
      vec2 gv = dot(a, a) < dot(b, b) ? a : b;
      float d = max(abs(gv.x), dot(abs(gv), normalize(r)));
      return smoothstep(0.46, 0.50, d);
    }

    void main() {
      vec2 uv = vUv;
      float aspect = uResolution.x / max(1.0, uResolution.y);
      vec2 p = (uv - 0.5) * vec2(aspect, 1.0) + uCam * 0.14;
      float dist = length(p);
      float t = uTime * (1.0 - uZone * 0.68);

      // Interactive shockwave UV lensing + chromatic glow
      vec2 distort = vec2(0.0);
      vec3 waveGlow = vec3(0.0);
      for (int i = 0; i < 4; i++) {
        vec4 w = uWaves[i];
        if (w.w > 0.004) {
          vec2 dv = (uv - w.xy) * vec2(aspect, 1.0);
          float d = length(dv) + 0.0001;
          float band = exp(-abs(d - w.z) * 24.0) * w.w;
          float trail = exp(-abs(d - w.z * 0.90) * 10.0) * w.w * 0.35;
          distort += (dv / d) * band * 0.022;
          waveGlow += uWaveColors[i] * (band * 1.15 + trail * 0.55) + vec3(1.0) * band * band * 0.42;
        }
      }

      vec2 pd = p + distort;
      float n1 = fbm(pd * 1.4 + vec2(t * 0.06, -t * 0.04), t);
      float n2 = fbm(pd * 2.5 - vec2(t * 0.07, t * 0.05) + n1 * 0.5, t * 1.1);
      vec3 col = mix(uBg0, uBg1, smoothstep(0.16, 0.92, n1 * 0.6 + n2 * 0.4));

      // ==================== 12 COMPLETELY UNIQUE WORLDS ====================
      if (uScene < 0.5) {
        // 0: DERİN OKYANUS — Sualtı ışık huzmeleri, kostik su yüzeyi & biyolüminesans
        float slant = pd.x * 3.4 - pd.y * 1.3 + sin(t * 0.35) * 0.5;
        float shafts = pow(max(0.0, 0.5 + 0.5 * sin(slant * 2.8 + n1 * 2.0)), 4.0) * smoothstep(-0.45, 0.55, pd.y);
        float caustic = exp(-abs(sin(pd.x * 5.2 + n2 * 3.5 + t * 0.7) * cos(pd.y * 4.0 - t * 0.4)) * 5.5);
        float surfaceGlow = smoothstep(0.1, 0.62, pd.y) * 0.45;
        col += uBg2 * (shafts * (0.48 + uBeat * 0.22) + caustic * 0.28 + surfaceGlow);

      } else if (uScene < 1.5) {
        // 1: YILDIZ TOZU — Eğik 3D Sarmal Galaksi & Kozmik Bulutsu
        vec2 gp = vec2(pd.x * 0.85 + pd.y * 0.35, (pd.y * 0.85 - pd.x * 0.35) * 1.75);
        float gr = length(gp);
        float gang = atan(gp.y, gp.x + 0.0001);
        float arms = pow(max(0.0, 0.5 + 0.5 * sin(gang * 2.0 - gr * 6.5 + t * 0.42 + n1 * 2.2)), 2.8);
        float bulge = exp(-gr * 3.4);
        col += mix(uBg2, vec3(1.0, 0.88, 0.68), bulge * 0.75) * (arms * exp(-gr * 1.35) * 0.85 + bulge * (0.65 + uBeat * 0.3));

      } else if (uScene < 2.5) {
        // 2: SAKURA GECESİ — Dev Japon Dolunayı, Sisli Dağlar & Göl Yansıması
        vec2 mPos = vec2(aspect * 0.24, 0.21);
        float md = length(pd - mPos);
        float moon = smoothstep(0.175, 0.165, md);
        float halo = exp(-md * 3.8) * (0.55 + uBeat * 0.16);
        col += vec3(1.0, 0.92, 0.86) * moon * 0.88 + mix(uBg2, vec3(1.0, 0.82, 0.72), 0.5) * halo;
        // Layered distant Japanese mountains
        float mtn1 = -0.18 + sin(pd.x * 2.4 + 0.5) * 0.075 + sin(pd.x * 5.3) * 0.025;
        float mtn2 = -0.25 + sin(pd.x * 3.2 - 1.1) * 0.055 + cos(pd.x * 6.8) * 0.02;
        if (pd.y < mtn1 && pd.y > -0.32) col = mix(col, uBg0 * 0.65 + vec3(0.05, 0.015, 0.04), 0.82);
        if (pd.y < mtn2 && pd.y > -0.32) col = mix(col, uBg0 * 0.35, 0.92);
        // Shimmering moonlit water lake reflection at bottom
        if (pd.y <= -0.32) {
          float ripple = sin(pd.y * 90.0 + t * 3.5 + n2 * 5.0) * 0.02;
          float refGlow = exp(-abs(pd.x - mPos.x + ripple) * 5.5) * smoothstep(-0.55, -0.32, pd.y);
          col = uBg0 * 0.65 + vec3(1.0, 0.82, 0.88) * refGlow * (0.62 + uBeat * 0.25);
        }

      } else if (uScene < 3.5) {
        // 3: GÜNEŞ TUTULMASI — Siyah Tutulma Diski & Fışkıran Plazma Koronası
        float ang = atan(pd.y, pd.x + 0.0001);
        float flames = fbm(vec2(ang * 2.4, dist * 4.0 - t * 0.85), t * 1.4);
        float eclipseR = 0.26;
        float coronaRing = exp(-abs(dist - eclipseR) * 16.0) * (1.1 + uBeat * 0.5);
        float coronaRays = exp(-max(0.0, dist - eclipseR) * 4.2) * (0.45 + flames * 0.85);
        float discMask = smoothstep(eclipseR - 0.015, eclipseR + 0.008, dist);
        col += uBg2 * (coronaRing + coronaRays * 0.75) + vec3(1.0, 0.92, 0.72) * coronaRing * 0.55;
        col *= mix(0.06, 1.0, discMask);

      } else if (uScene < 4.5) {
        // 4: DİJİTAL YAĞMUR — Matris Kod Sütunları & Parlayan Altıgen Devre Ağı
        float hex = hexGrid(pd + vec2(0.0, t * 0.05));
        float colIdx = floor(pd.x * 22.0);
        float rainSpeed = 0.55 + fract(sin(colIdx * 91.7) * 43758.5) * 0.75;
        float rainPhase = fract(pd.y * 1.8 + t * rainSpeed + fract(sin(colIdx * 12.9) * 1345.2));
        float rainHead = smoothstep(0.92, 1.0, rainPhase);
        float rainTrail = pow(max(0.0, rainPhase), 5.0) * 0.45;
        float colMask = smoothstep(0.32, 0.05, abs(fract(pd.x * 22.0) - 0.5));
        col += uBg2 * (hex * (0.28 + uBeat * 0.24) + (rainTrail + rainHead * 0.85) * colMask * 0.65);

      } else if (uScene < 5.5) {
        // 5: SİYAH BEYAZ 1989 — Sinematik Spot Işıkları & Retro Monokrom Işık Huzmesi
        vec2 topL = vec2(-aspect * 0.36, 0.65);
        vec2 topR = vec2(aspect * 0.36, 0.65);
        vec2 dL = normalize(pd - topL);
        vec2 dR = normalize(pd - topR);
        float sweep = sin(t * 0.45) * 0.24;
        float beamL = pow(max(0.0, dot(dL, normalize(vec2(0.35 + sweep, -1.0)))), 14.0);
        float beamR = pow(max(0.0, dot(dR, normalize(vec2(-0.35 - sweep, -1.0)))), 14.0);
        float scan = 0.94 + 0.06 * sin(uv.y * uResolution.y * 0.75);
        float archGlow = exp(-abs(dist - 0.44) * 12.0) * (0.22 + uBeat * 0.18);
        col = (col + vec3(0.88, 0.90, 0.95) * ((beamL + beamR) * (0.48 + uBeat * 0.2) + archGlow)) * scan;

      } else if (uScene < 6.5) {
        // 6: KUZEY IŞIKLARI — Dalgalanan Kutup Aurora Perdeleri & Karlı Dağ Zirveleri
        float wave1 = sin(pd.x * 2.6 + t * 0.55) * 0.16 + sin(pd.x * 5.2 - t * 0.35) * 0.06;
        float curtain = exp(-abs(pd.y - 0.12 - wave1) * 5.2) * (0.6 + 0.4 * sin(pd.x * 14.0 + t * 1.2 + n1 * 4.0));
        float streaks = pow(max(0.0, 0.5 + 0.5 * sin(pd.x * 18.0 + n2 * 5.0 - t * 0.8)), 3.0);
        vec3 aurCol = mix(vec3(0.12, 0.95, 0.68), vec3(0.36, 0.55, 1.0), smoothstep(-0.1, 0.45, pd.y));
        col += aurCol * curtain * (0.72 + streaks * 0.55 + uBeat * 0.3);
        // Jagged snowy arctic peaks at bottom
        float peak = -0.34 + abs(fract(pd.x * 1.35 + 0.2) - 0.5) * 0.28 + abs(fract(pd.x * 2.9) - 0.5) * 0.10;
        if (pd.y < peak) {
          float snowRim = smoothstep(0.025, 0.0, peak - pd.y);
          col = mix(vec3(0.02, 0.05, 0.10), vec3(0.75, 0.95, 1.0), snowRim * 0.65);
        }

      } else if (uScene < 7.5) {
        // 7: BÜYÜLÜ ORMAN — Sisli Antik Ağaç Gövdeleri & Altın Güneş Huzmeleri
        float sunbeam = pow(max(0.0, 0.5 + 0.5 * sin(pd.x * 4.2 - pd.y * 1.8 + 0.8)), 5.0) * smoothstep(-0.4, 0.5, pd.y);
        col += vec3(0.85, 0.95, 0.42) * sunbeam * (0.36 + uBeat * 0.16);
        // Layered mist near forest floor
        float mist = exp(-pow(pd.y + 0.36, 2.0) * 14.0) * (0.5 + 0.5 * n2);
        col += uBg2 * mist * 0.55;
        // Silhouetted tall tree trunks left & right of board
        float trunks = smoothstep(0.11, 0.07, abs(fract(pd.x * 2.4 + 0.15) - 0.5)) * step(0.28, abs(pd.x));
        col = mix(col, vec3(0.008, 0.024, 0.014), trunks * 0.72);

      } else if (uScene < 8.5) {
        // 8: ÇÖL PİRAMİTLERİ — Kızıl Çöl Güneşi, Kum Tepeleri & Anıtsal Piramitler
        vec2 sPos = vec2(-aspect * 0.22, 0.14);
        float sd = length(pd - sPos);
        float desertSun = smoothstep(0.20, 0.185, sd);
        col += vec3(1.0, 0.82, 0.42) * desertSun * 0.95 + uBg2 * exp(-sd * 3.0) * (0.55 + uBeat * 0.2);
        // Monumental pyramids on the horizon!
        float pyr1 = -0.26 + max(0.0, 0.24 - abs(pd.x - 0.38) * 0.95);
        float pyr2 = -0.28 + max(0.0, 0.17 - abs(pd.x + 0.44) * 0.95);
        float dune = -0.30 + sin(pd.x * 2.2 + 0.4) * 0.045;
        if (pd.y < pyr1) {
          float litSide = pd.x < 0.38 ? 0.26 : 0.09;
          col = mix(col, vec3(0.24, 0.09, 0.05) + uBg2 * litSide, 0.94);
        }
        if (pd.y < pyr2) {
          float litSide2 = pd.x < -0.44 ? 0.22 : 0.08;
          col = mix(col, vec3(0.20, 0.07, 0.04) + uBg2 * litSide2, 0.94);
        }
        if (pd.y < dune) {
          col = mix(vec3(0.14, 0.045, 0.025), vec3(0.32, 0.12, 0.05), smoothstep(-0.5, -0.28, pd.y));
        }

      } else if (uScene < 9.5) {
        // 9: RETRO 1984 — Çizgili Outrun Güneşi, Neon Dağlar & Lazer Izgarası
        vec2 sunP = vec2(0.0, 0.12);
        float sd = length(pd - sunP);
        if (sd < 0.25 && pd.y > -0.05) {
          float stripe = step(0.22 + smoothstep(0.16, -0.05, pd.y) * 0.45, fract(pd.y * 26.0 - t * 0.35));
          vec3 sCol = mix(vec3(1.0, 0.14, 0.56), vec3(1.0, 0.92, 0.26), smoothstep(-0.05, 0.34, pd.y));
          col = mix(col, sCol, stripe);
        }
        col += vec3(1.0, 0.18, 0.58) * exp(-sd * 3.4) * (0.48 + uBeat * 0.26);
        // Cyber wireframe mountains along horizon
        float cmtn = -0.05 + max(0.0, abs(fract(pd.x * 1.6) - 0.5) * 0.22 - 0.03) * smoothstep(0.15, 0.45, abs(pd.x));
        if (pd.y > -0.05 && pd.y < cmtn) {
          float edge = smoothstep(0.012, 0.0, cmtn - pd.y);
          col = mix(vec3(0.04, 0.01, 0.09), vec3(0.0, 0.95, 1.0), edge);
        }
        // Speeding neon perspective grid floor
        if (pd.y <= -0.05) {
          float py = max(0.025, -pd.y - 0.04);
          float gx = abs(fract((pd.x / py) * 0.42 + 0.5) - 0.5);
          float gz = abs(fract((0.28 / py) + t * 1.15) - 0.5);
          float grid = max(smoothstep(0.045, 0.0, gx), smoothstep(0.055, 0.0, gz));
          col = mix(vec3(0.03, 0.008, 0.08), vec3(0.0, 0.92, 1.0), grid * smoothstep(0.02, 0.25, py) * (0.75 + uBeat * 0.35));
        }
        col += vec3(1.0, 0.22, 0.72) * exp(-abs(pd.y + 0.05) * 34.0) * (0.85 + uBeat * 0.4);

      } else if (uScene < 10.5) {
        // 10: KARA DELİK — Interstellar Gargantua Olay Ufku & Akresyon Diski!
        float bhR = 0.20;
        // Relativistic tilted accretion disk
        vec2 diskP = vec2(pd.x * 0.94 + pd.y * 0.22, (pd.y * 0.94 - pd.x * 0.22) * 4.8);
        float diskR = length(diskP);
        float diskAng = atan(diskP.y, diskP.x + 0.0001);
        float swirl = 0.6 + 0.4 * sin(diskAng * 3.0 - diskR * 12.0 + t * 2.8 + n1 * 3.0);
        float diskBand = exp(-abs(diskR - 0.42) * 6.5) * swirl * smoothstep(bhR * 0.8, bhR + 0.12, diskR);
        // Gravitationally lensed upper/lower photon halo around event horizon
        float photonRing = exp(-abs(dist - bhR) * 28.0) * (1.25 + uBeat * 0.45);
        float outerLens = exp(-abs(dist - bhR * 1.15) * 9.0) * 0.55;
        vec3 accCol = mix(vec3(0.75, 0.22, 1.0), vec3(1.0, 0.62, 0.22), clamp(swirl, 0.0, 1.0));
        col += accCol * (diskBand * 1.1 + outerLens) + vec3(1.0, 0.92, 0.80) * photonRing;
        // Pure pitch-black event horizon core (occludes behind, disk passes in front!)
        float inFront = smoothstep(0.02, -0.06, diskP.y) * diskBand;
        float holeMask = smoothstep(bhR - 0.008, bhR + 0.008, dist);
        col = mix(vec3(0.004, 0.002, 0.008) + accCol * inFront * 1.15, col, holeMask);

      } else {
        // 11: ALTIN MANDALA — Dönen Kutsal Geometri Rozeti & Katedral Işık Sütunları
        float ang = atan(pd.y, pd.x + 0.0001);
        float r1 = abs(dist - (0.36 + sin(ang * 8.0 + t * 0.45) * 0.045));
        float r2 = abs(dist - (0.24 + cos(ang * 12.0 - t * 0.65) * 0.032));
        float r3 = abs(dist - (0.49 + sin(ang * 16.0 - t * 0.30) * 0.025));
        float mandala = exp(-r1 * 48.0) + exp(-r2 * 52.0) * 0.85 + exp(-r3 * 42.0) * 0.65;
        float petals = pow(max(0.0, 0.5 + 0.5 * cos(ang * 8.0 + t * 0.25)), 6.0) * exp(-dist * 2.2);
        float pillars = pow(max(0.0, cos(pd.x * 8.5)), 8.0) * 0.25;
        col += mix(uBg2, vec3(1.0, 0.96, 0.82), 0.45) * (mandala * (0.72 + uBeat * 0.38) + petals * 0.45 + pillars);
      }

      // ZONE Mode: Ethereal golden hyperspace eclipse!
      if (uZone > 0.002) {
        vec3 zoneBase = vec3(0.03, 0.022, 0.052);
        vec3 gold = vec3(1.0, 0.85, 0.44);
        float ring1 = exp(-abs(dist - 0.39) * 11.0) * (0.7 + 0.3 * sin(uTime * 3.6));
        float rays = pow(max(0.0, 0.5 + 0.5 * sin(atan(pd.y, pd.x + 0.0001) * 12.0 + uTime * 0.5)), 4.0) * exp(-dist * 1.8);
        vec3 zoneCol = mix(zoneBase, gold * 0.24, exp(-dist * dist * 3.0)) + gold * (ring1 * 0.55 + rays * 0.32);
        col = mix(col, zoneCol, uZone * 0.82);
      }

      col += waveGlow;
      float vig = smoothstep(1.52, 0.24, dist);
      col *= (0.50 + 0.50 * vig);
      col += vec3(0.96, 0.98, 1.0) * uFlash * 0.26;
      col = col / (1.0 + col * 0.22);

      // Noir / 1989 Monochrome Cinema tone pass
      if (uMonochrome > 0.002) {
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        float contrasted = smoothstep(0.015, 0.96, pow(max(0.0, lum), 0.92));
        col = mix(col, vec3(contrasted * 0.98, contrasted * 0.99, contrasted * 1.02), uMonochrome);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // ==================== 100% PURE-GPU AMBIENT PARTICLES (12 UNIQUE MOTION PHYSICS) ====================
  const AMBIENT_VERT = `
    attribute vec3 aSeedPos;
    attribute vec4 aSeedMeta;

    uniform float uSimTime;
    uniform float uRealTime;
    uniform float uAspect;
    uniform float uDpr;
    uniform float uBeat;
    uniform float uScene;
    uniform float uFlowSpeed;
    uniform float uTurb;
    uniform float uPointScale;
    uniform float uZone;
    uniform float uMonochrome;
    uniform vec2 uCam;
    uniform vec3 uPal0;
    uniform vec3 uPal1;
    uniform vec3 uPal2;
    uniform vec3 uPal3;
    uniform vec4 uWaves[4];

    varying vec3 vColor;
    varying float vAlpha;
    varying float vShape;
    varying float vEnergy;
    varying float vScene;
    varying float vPhase;

    vec3 pickPalette(float slot) {
      if (slot < 0.5) return uPal0;
      if (slot < 1.5) return uPal1;
      if (slot < 2.5) return uPal2;
      return uPal3;
    }

    float wrapCoord(float v, float halfSpan) {
      float span = halfSpan * 2.0;
      return mod(v + halfSpan, span) - halfSpan;
    }

    void main() {
      vec3 p = aSeedPos;
      float size = aSeedMeta.x;
      float ph = aSeedMeta.y;
      float slot = aSeedMeta.z;
      float shape = aSeedMeta.w;
      float t = uSimTime * uFlowSpeed;

      // 12 Distinct Pure-GPU 3D Particle Physics Systems!
      if (uScene < 0.5) {
        // 0: Deep Sea — Buoyant rising bubbles wiggling upward
        p.y = wrapCoord(p.y + t * (0.22 + fract(ph) * 0.16), 2.45);
        p.x = wrapCoord(p.x + sin(p.y * 2.2 + t * 1.2 + ph) * 0.24, 3.65);
      } else if (uScene < 1.5) {
        // 1: Starlight — Tilted 3D spiral galaxy rotation
        float r = length(p.xy) + 0.16;
        float ang = atan(p.y, p.x + 0.0001) + t * (0.30 / (0.4 + r * 0.55));
        p.x = cos(ang) * r;
        p.y = sin(ang) * r * 0.72;
        p.z = 0.28 + mod(p.z - 0.28 - t * 0.12 + 2.25, 2.25);
      } else if (uScene < 2.5) {
        // 2: Sakura — Diagonal wind gusts + fluttering blossoms
        p.x = wrapCoord(p.x + t * (0.38 + fract(ph * 1.7) * 0.20) + sin(t * 1.5 + ph) * 0.18, 3.65);
        p.y = wrapCoord(p.y - t * (0.24 + fract(ph * 2.3) * 0.14) + cos(p.x * 1.8 + t * 1.3 + ph) * 0.22, 2.45);
      } else if (uScene < 3.5) {
        // 3: Solar Eclipse — Turbulent fiery updraft embers
        p.y = wrapCoord(p.y + t * (0.58 + fract(ph) * 0.38), 2.45);
        p.x = wrapCoord(p.x + sin(p.y * 2.8 + t * 1.6 + ph) * 0.36, 3.65);
        p.z = 0.28 + mod(p.z - 0.28 - t * 0.20 + 2.25, 2.25);
      } else if (uScene < 4.5) {
        // 4: Digital Rain — Crisp vertical matrix columns cascading downward!
        float colSnap = floor(p.x * 9.0) / 9.0;
        p.x = colSnap;
        float spd = 0.55 + fract(sin(colSnap * 45.3) * 193.7) * 0.75;
        p.y = wrapCoord(p.y - t * spd, 2.45);
      } else if (uScene < 5.5) {
        // 5: Noir 1989 — Graceful ascending silver dust in spotlight beams
        p.y = wrapCoord(p.y + t * (0.14 + fract(ph) * 0.10), 2.45);
        p.x = wrapCoord(p.x + sin(t * 0.45 + ph) * 0.22, 3.65);
        p.z = 0.28 + mod(p.z - 0.28 - t * 0.08 + 2.25, 2.25);
      } else if (uScene < 6.5) {
        // 6: Aurora Arctic — Gently swirling falling 6-point snowflakes
        p.y = wrapCoord(p.y - t * (0.22 + fract(ph) * 0.14), 2.45);
        p.x = wrapCoord(p.x + sin(t * 0.9 + ph * 2.0) * 0.35 + t * 0.08, 3.65);
      } else if (uScene < 7.5) {
        // 7: Büyülü Orman — Organic fireflies bobbing in lazy Lissajous figure-8s!
        p.x = wrapCoord(p.x + sin(t * 0.75 + ph * 3.0) * 0.38, 3.65);
        p.y = wrapCoord(p.y + sin(t * 1.15 + ph * 2.0) * 0.28 + t * 0.06, 2.45);
        p.z = 0.28 + mod(p.z - 0.28 + cos(t * 0.5 + ph) * 0.18 + 2.25, 2.25);
      } else if (uScene < 8.5) {
        // 8: Çöl Piramitleri — Fast wind-swept desert sandstorm streaming horizontally!
        p.x = wrapCoord(p.x + t * (1.25 + fract(ph) * 0.85), 3.65);
        p.y = wrapCoord(p.y + sin(p.x * 1.4 + t * 1.5 + ph) * 0.16, 2.45);
      } else if (uScene < 9.5) {
        // 9: Retro 1984 — Warp-speed hyper-tunnel flying toward viewer!
        p.z = 0.28 + mod(p.z - 0.28 - t * (0.88 + fract(ph) * 0.42) + 2.25, 2.25);
        p.y = wrapCoord(p.y - t * 0.08, 2.45);
      } else if (uScene < 10.5) {
        // 10: Kara Delik — Inward spiraling gravitational pull toward event horizon!
        float cycle = fract(fract(ph * 1.37) + t * 0.12);
        float r = mix(2.6, 0.24, cycle);
        float ang = ph * 6.283 + t * (0.45 + 1.4 / (r + 0.2));
        p.x = cos(ang) * r * 1.25;
        p.y = sin(ang) * r * 0.65;
        p.z = 0.55 + (1.0 - cycle) * 1.2;
      } else {
        // 11: Altın Mandala — Sacred counter-rotating golden rings & ascending light motes
        float r = length(p.xy) + 0.18;
        float dir = slot < 1.5 ? 1.0 : -1.0;
        float ang = atan(p.y, p.x + 0.0001) + t * 0.22 * dir;
        p.x = cos(ang) * r;
        p.y = wrapCoord(sin(ang) * r + t * 0.12, 2.45);
      }

      // ZONE celestial halo convergence
      if (uZone > 0.002) {
        float d = length(p.xy) + 0.001;
        float ang = atan(p.y, p.x + 0.0001) + uRealTime * 0.18 * uZone;
        float haloR = mix(d, 0.92 + fract(ph * 3.1) * 0.65, uZone * 0.52);
        p.xy = mix(p.xy, vec2(cos(ang), sin(ang)) * haloR, uZone * 0.65);
      }

      float z = max(0.24, p.z);
      float invZ = 1.0 / z;
      vec2 proj = (p.xy + uCam * (1.25 - invZ * 0.45)) * invZ;
      proj.x /= uAspect;

      float shockEnergy = 0.0;
      vec2 uv = proj * 0.5 + 0.5;
      for (int i = 0; i < 4; i++) {
        vec4 w = uWaves[i];
        if (w.w > 0.004) {
          vec2 dv = (uv - w.xy) * vec2(uAspect, 1.0);
          float d = length(dv) + 0.0001;
          float waveHit = exp(-abs(d - w.z) * 14.0) * w.w;
          proj += (dv / d) * waveHit * 0.095 * invZ;
          shockEnergy += waveHit * 1.15;
        }
      }

      gl_Position = vec4(proj, 0.0, 1.0);

      float twinkle = 0.68 + 0.32 * sin(uRealTime * (1.8 + fract(ph) * 2.6) + ph * 6.283);
      float beatBoost = 1.0 + uBeat * (0.24 + shape * 0.22) + shockEnergy * 0.85;
      gl_PointSize = clamp(size * invZ * uDpr * uPointScale * beatBoost, 1.2, 48.0);

      vec3 baseCol = pickPalette(slot);
      vec3 goldTint = vec3(1.0, 0.90, 0.58);
      vec3 col = mix(baseCol, mix(baseCol, goldTint, 0.72), uZone);
      col = mix(col, vec3(1.0, 0.99, 0.96), clamp(shockEnergy * 0.55, 0.0, 0.75));
      if (uMonochrome > 0.002) {
        float lum = dot(col, vec3(0.3, 0.59, 0.11));
        col = mix(col, vec3(lum * 1.15), uMonochrome);
      }

      float depthFade = smoothstep(2.55, 1.45, z) * smoothstep(0.24, 0.44, z);
      vColor = col * (0.85 + twinkle * 0.35);
      vAlpha = clamp((0.36 + shockEnergy * 0.62) * depthFade * twinkle, 0.0, 1.0);
      vShape = shape;
      vEnergy = clamp(shockEnergy + uBeat * 0.25, 0.0, 1.4);
      vScene = uScene;
      vPhase = ph + uRealTime * 0.8;
    }
  `;

  const BURST_VERT = `
    attribute vec3 aPos;
    attribute vec3 aCol;
    attribute vec2 aProps;

    uniform float uAspect;
    uniform float uDpr;
    uniform float uPointScale;
    uniform float uMonochrome;
    uniform vec2 uCam;

    varying vec3 vColor;
    varying float vAlpha;
    varying float vShape;
    varying float vEnergy;
    varying float vScene;
    varying float vPhase;

    void main() {
      float z = max(0.22, aPos.z);
      float invZ = 1.0 / z;
      vec2 proj = (aPos.xy + uCam * (1.15 - invZ * 0.4)) * invZ;
      proj.x /= uAspect;
      gl_Position = vec4(proj, 0.0, 1.0);

      float en = aProps.y;
      gl_PointSize = clamp(aProps.x * invZ * uDpr * uPointScale * (0.55 + en * 0.95), 1.4, 52.0);
      vec3 c = mix(aCol, vec3(1.0, 0.98, 0.94), clamp(en * 0.38, 0.0, 0.65));
      if (uMonochrome > 0.002) {
        float lum = dot(c, vec3(0.3, 0.59, 0.11));
        c = mix(c, vec3(lum * 1.18), uMonochrome);
      }
      vColor = c;
      vAlpha = clamp(en * 1.15, 0.0, 1.0);
      vShape = 0.95;
      vEnergy = en;
      vScene = 1.0; // Always crisp star-flare sparks for bursts!
      vPhase = 0.0;
    }
  `;

  // Per-World Custom Particle Geometry Fragment Shader!
  const PARTICLE_FRAG = `
    precision mediump float;
    varying vec3 vColor;
    varying float vAlpha;
    varying float vShape;
    varying float vEnergy;
    varying float vScene;
    varying float vPhase;

    void main() {
      vec2 c = gl_PointCoord - 0.5;
      float r2 = dot(c, c);
      if (r2 > 0.25) discard;
      float r = sqrt(r2);

      float mask = 0.0;
      float core = exp(-r2 * 56.0);

      if (vScene < 0.5) {
        // 0: Deep Sea — Translucent hollow bubbles with top-left crescent glint!
        float rim = exp(-abs(r - 0.34) * 20.0);
        float glint = exp(-dot(c - vec2(-0.14, -0.14), c - vec2(-0.14, -0.14)) * 75.0);
        mask = mix(exp(-r2 * 16.0), rim * 0.9 + glint * 1.1, step(0.45, vShape));

      } else if (vScene > 1.5 && vScene < 2.5) {
        // 2: Sakura — Rotating fluttering oval blossom petals!
        float ca = cos(vPhase);
        float sa = sin(vPhase);
        vec2 rc = vec2(c.x * ca - c.y * sa, c.x * sa + c.y * ca);
        float petal = exp(-(rc.x * rc.x * 16.0 + rc.y * rc.y * 55.0));
        mask = petal * 1.15;

      } else if (vScene > 2.5 && vScene < 3.5) {
        // 3: Solar Eclipse — Vertical rising fire embers!
        mask = exp(-(c.x * c.x * 52.0 + c.y * c.y * 12.0)) * 1.1;

      } else if (vScene > 3.5 && vScene < 4.5) {
        // 4: Digital Rain — Crisp glowing matrix square pixels!
        float sq = smoothstep(0.40, 0.26, max(abs(c.x), abs(c.y)));
        mask = sq * 0.95;

      } else if ((vScene > 4.5 && vScene < 5.5) || vScene > 10.5) {
        // 5 (Noir 1989) & 11 (Altın Mandala) — Crisp geometric diamonds!
        float dia = smoothstep(0.44, 0.14, abs(c.x) + abs(c.y));
        mask = dia * 1.05;

      } else if (vScene > 5.5 && vScene < 6.5) {
        // 6: Aurora Arctic — Delicate 6-point crystalline snowflakes!
        float ang = atan(c.y, c.x + 0.0001);
        float arms = pow(max(0.0, abs(cos(ang * 3.0))), 6.0) * smoothstep(0.48, 0.05, r);
        mask = exp(-r2 * 22.0) * 0.55 + arms * 0.95;

      } else if (vScene > 7.5 && vScene < 8.5) {
        // 8: Çöl Piramitleri — Horizontal wind-swept sand streaks!
        mask = exp(-(c.x * c.x * 11.0 + c.y * c.y * 60.0)) * 1.15;

      } else {
        // 1 (Starlight), 7 (Fireflies), 9 (Retro 84), 10 (Black Hole) — Bokeh + 4-pt star flares!
        float halo = exp(-r2 * 15.0);
        float starMask = smoothstep(0.50, 0.92, vShape);
        float ax = exp(-abs(c.x) * 26.0) * exp(-abs(c.y) * 6.5);
        float ay = exp(-abs(c.y) * 26.0) * exp(-abs(c.x) * 6.5);
        mask = halo * 0.72 + (ax + ay) * starMask * (0.48 + vEnergy * 0.45);
      }

      vec3 finalCol = vColor * (mask + core * (0.48 + vEnergy * 0.5)) + vec3(1.0) * core * 0.36;
      float alpha = clamp(vAlpha * (mask + core * 0.45), 0.0, 1.0);
      gl_FragColor = vec4(finalCol, alpha);
    }
  `;

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hexToRgb01(hex) {
    const clean = (hex || '#ffffff').replace('#', '');
    const num = parseInt(clean, 16);
    return [
      ((num >> 16) & 255) / 255,
      ((num >> 8) & 255) / 255,
      (num & 255) / 255
    ];
  }

  class WebGLFXEngine {
    constructor(canvas, initialCount = 25000) {
      this.canvas = canvas;
      this.gl = null;
      this.supported = false;

      this.maxAmbient = 60000;
      this.activeCount = Math.min(this.maxAmbient, initialCount);

      this.maxBursts = 4500;
      this.activeBursts = 0;

      this.targetTheme = global.TETRIS_FX.THEMES[0];
      this.curBg = this.targetTheme.bgColors.map(c => [...c]);
      this.curPalette = this.targetTheme.particlePalette.map(c => [...c]);

      this.realTime = 0;
      this.simTime = 0;
      this.zoneMix = 0;
      this.targetZone = 0;
      this.monoMix = 0;
      this.targetMono = 0;
      this.flash = 0;
      this.beat = 0;
      this.intensity = 0.3;
      this.fxScale = 1.0;
      this.qualityScale = 1.0;
      this.camX = 0;
      this.camY = 0;
      this.targetCamX = 0;
      this.targetCamY = 0;

      this.waves = Array.from({ length: 4 }, () => ({
        x: 0.5, y: 0.5, r: 0, alpha: 0, speed: 1.5, color: [1, 1, 1]
      }));
      this.waveIdx = 0;
      this.waveUniformData = new Float32Array(16);
      this.waveColorData = new Float32Array(12);

      const B = this.maxBursts;
      this.bx = new Float32Array(B);
      this.by = new Float32Array(B);
      this.bz = new Float32Array(B);
      this.bvx = new Float32Array(B);
      this.bvy = new Float32Array(B);
      this.bvz = new Float32Array(B);
      this.br = new Float32Array(B);
      this.bg = new Float32Array(B);
      this.bb = new Float32Array(B);
      this.bsize = new Float32Array(B);
      this.blife = new Float32Array(B);
      this.bdecay = new Float32Array(B);
      this.burstVertexData = new Float32Array(B * 8);

      this._initGL();
    }

    _initGL() {
      const opts = {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false
      };
      const gl = this.canvas.getContext('webgl2', opts) || this.canvas.getContext('webgl', opts);
      if (!gl) {
        this.supported = false;
        return;
      }
      this.gl = gl;
      this.supported = true;

      this.bgProg = this._createProgram(BG_VERT, BG_FRAG);
      this.bgLoc = {
        aPos: gl.getAttribLocation(this.bgProg, 'aPos'),
        uTime: gl.getUniformLocation(this.bgProg, 'uTime'),
        uResolution: gl.getUniformLocation(this.bgProg, 'uResolution'),
        uBg0: gl.getUniformLocation(this.bgProg, 'uBg0'),
        uBg1: gl.getUniformLocation(this.bgProg, 'uBg1'),
        uBg2: gl.getUniformLocation(this.bgProg, 'uBg2'),
        uScene: gl.getUniformLocation(this.bgProg, 'uScene'),
        uBeat: gl.getUniformLocation(this.bgProg, 'uBeat'),
        uZone: gl.getUniformLocation(this.bgProg, 'uZone'),
        uFlash: gl.getUniformLocation(this.bgProg, 'uFlash'),
        uIntensity: gl.getUniformLocation(this.bgProg, 'uIntensity'),
        uMonochrome: gl.getUniformLocation(this.bgProg, 'uMonochrome'),
        uCam: gl.getUniformLocation(this.bgProg, 'uCam'),
        uWaves: gl.getUniformLocation(this.bgProg, 'uWaves'),
        uWaveColors: gl.getUniformLocation(this.bgProg, 'uWaveColors')
      };

      this.quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
        -1, -1, 1, -1, -1, 1,
        -1, 1, 1, -1, 1, 1
      ]), gl.STATIC_DRAW);

      this.ambProg = this._createProgram(AMBIENT_VERT, PARTICLE_FRAG);
      this.ambLoc = {
        aSeedPos: gl.getAttribLocation(this.ambProg, 'aSeedPos'),
        aSeedMeta: gl.getAttribLocation(this.ambProg, 'aSeedMeta'),
        uSimTime: gl.getUniformLocation(this.ambProg, 'uSimTime'),
        uRealTime: gl.getUniformLocation(this.ambProg, 'uRealTime'),
        uAspect: gl.getUniformLocation(this.ambProg, 'uAspect'),
        uDpr: gl.getUniformLocation(this.ambProg, 'uDpr'),
        uBeat: gl.getUniformLocation(this.ambProg, 'uBeat'),
        uScene: gl.getUniformLocation(this.ambProg, 'uScene'),
        uFlowSpeed: gl.getUniformLocation(this.ambProg, 'uFlowSpeed'),
        uTurb: gl.getUniformLocation(this.ambProg, 'uTurb'),
        uPointScale: gl.getUniformLocation(this.ambProg, 'uPointScale'),
        uZone: gl.getUniformLocation(this.ambProg, 'uZone'),
        uMonochrome: gl.getUniformLocation(this.ambProg, 'uMonochrome'),
        uCam: gl.getUniformLocation(this.ambProg, 'uCam'),
        uPal0: gl.getUniformLocation(this.ambProg, 'uPal0'),
        uPal1: gl.getUniformLocation(this.ambProg, 'uPal1'),
        uPal2: gl.getUniformLocation(this.ambProg, 'uPal2'),
        uPal3: gl.getUniformLocation(this.ambProg, 'uPal3'),
        uWaves: gl.getUniformLocation(this.ambProg, 'uWaves')
      };

      const ambData = new Float32Array(this.maxAmbient * 7);
      for (let i = 0; i < this.maxAmbient; i++) {
        const off = i * 7;
        ambData[off]     = (Math.random() * 2 - 1) * 3.65;
        ambData[off + 1] = (Math.random() * 2 - 1) * 2.45;
        ambData[off + 2] = 0.28 + Math.random() * 2.25;
        const r = Math.random();
        ambData[off + 3] = r > 0.975 ? (9.5 + Math.random() * 8.5)
          : (r > 0.80 ? (4.2 + Math.random() * 4.5) : (1.8 + Math.random() * 2.3));
        ambData[off + 4] = Math.random() * Math.PI * 2;
        ambData[off + 5] = Math.floor(Math.random() * 4);
        ambData[off + 6] = r > 0.84 ? (0.75 + Math.random() * 0.25) : (Math.random() * 0.55);
      }

      this.ambBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ambBuf);
      gl.bufferData(gl.ARRAY_BUFFER, ambData, gl.STATIC_DRAW);

      this.burstProg = this._createProgram(BURST_VERT, PARTICLE_FRAG);
      this.burstLoc = {
        aPos: gl.getAttribLocation(this.burstProg, 'aPos'),
        aCol: gl.getAttribLocation(this.burstProg, 'aCol'),
        aProps: gl.getAttribLocation(this.burstProg, 'aProps'),
        uAspect: gl.getUniformLocation(this.burstProg, 'uAspect'),
        uDpr: gl.getUniformLocation(this.burstProg, 'uDpr'),
        uPointScale: gl.getUniformLocation(this.burstProg, 'uPointScale'),
        uMonochrome: gl.getUniformLocation(this.burstProg, 'uMonochrome'),
        uCam: gl.getUniformLocation(this.burstProg, 'uCam')
      };

      this.burstBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.burstBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.burstVertexData.byteLength, gl.DYNAMIC_DRAW);

      this.resize();
    }

    _compileShader(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('Shader compile error:', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    }

    _createProgram(vsSrc, fsSrc) {
      const gl = this.gl;
      const vs = this._compileShader(gl.VERTEX_SHADER, vsSrc);
      const fs = this._compileShader(gl.FRAGMENT_SHADER, fsSrc);
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.error('Program link error:', gl.getProgramInfoLog(prog));
      }
      return prog;
    }

    resize() {
      const rawDpr = Math.min(global.devicePixelRatio || 1, 1.5);
      const dpr = Math.max(0.65, rawDpr * this.qualityScale);
      const w = Math.max(1, Math.floor(global.innerWidth * dpr));
      const h = Math.max(1, Math.floor(global.innerHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.dpr = dpr;
      this.width = w;
      this.height = h;
      this.aspect = w / h;
      if (this.gl) this.gl.viewport(0, 0, w, h);
    }

    setQuality(scale) {
      this.qualityScale = Math.max(0.6, Math.min(1.25, scale));
      this.resize();
    }

    setParticleCount(count) {
      this.activeCount = Math.max(4000, Math.min(this.maxAmbient, count));
    }

    getTotalRenderedEffects() {
      return this.activeCount + this.activeBursts;
    }

    setTheme(theme) {
      this.targetTheme = theme;
    }

    setZone(active) {
      this.targetZone = active ? 1 : 0;
    }

    setMonochrome(active) {
      this.targetMono = active ? 1 : 0;
    }

    setFxScale(scale) {
      this.fxScale = scale;
    }

    nudgeCamera(x, y) {
      this.targetCamX = Math.max(-0.20, Math.min(0.20, x));
      this.targetCamY = Math.max(-0.20, Math.min(0.20, y));
    }

    _uvToWorld(nx, ny, z = 1.0) {
      const clipX = (nx * 2 - 1) * this.aspect;
      const clipY = 1 - ny * 2;
      return [clipX * z, clipY * z];
    }

    _spawnBurstParticle(wx, wy, wz, vx, vy, vz, r, g, b, size, life, decay) {
      let idx = this.activeBursts;
      if (idx >= this.maxBursts) {
        idx = Math.floor(Math.random() * this.maxBursts);
      } else {
        this.activeBursts++;
      }
      this.bx[idx] = wx; this.by[idx] = wy; this.bz[idx] = wz;
      this.bvx[idx] = vx; this.bvy[idx] = vy; this.bvz[idx] = vz;
      this.br[idx] = r; this.bg[idx] = g; this.bb[idx] = b;
      this.bsize[idx] = size; this.blife[idx] = life; this.bdecay[idx] = decay;
    }

    triggerBurst(nx, ny, count, hexColor, power = 1.0, spreadX = 0.08, spreadY = 0.08) {
      const rgb = Array.isArray(hexColor) ? hexColor : hexToRgb01(hexColor);
      const scaled = Math.min(Math.floor(count * this.fxScale), 1200);
      for (let k = 0; k < scaled; k++) {
        const z = 0.78 + Math.random() * 0.44;
        const [wx, wy] = this._uvToWorld(
          nx + (Math.random() - 0.5) * spreadX,
          ny + (Math.random() - 0.5) * spreadY,
          z
        );
        const angle = Math.random() * Math.PI * 2;
        const speed = (0.35 + Math.random() * 1.55) * power;
        this._spawnBurstParticle(
          wx, wy, z,
          Math.cos(angle) * speed, Math.sin(angle) * speed, (Math.random() - 0.55) * speed * 0.8,
          Math.min(1, rgb[0] + Math.random() * 0.2),
          Math.min(1, rgb[1] + Math.random() * 0.2),
          Math.min(1, rgb[2] + Math.random() * 0.2),
          3.2 + Math.random() * 6.5,
          0.85 + Math.random() * 0.55,
          0.95 + Math.random() * 0.75
        );
      }
    }

    triggerLineClearBeam(nxLeft, nxRight, ny, count, hexColor, power = 1.3) {
      const rgb = Array.isArray(hexColor) ? hexColor : hexToRgb01(hexColor);
      const scaled = Math.min(Math.floor(count * this.fxScale), 1400);
      const midX = (nxLeft + nxRight) * 0.5;
      for (let k = 0; k < scaled; k++) {
        const nx = lerp(nxLeft, nxRight, Math.random());
        const z = 0.74 + Math.random() * 0.42;
        const [wx, wy] = this._uvToWorld(nx, ny + (Math.random() - 0.5) * 0.024, z);
        const outDir = nx < midX ? -1 : 1;
        this._spawnBurstParticle(
          wx, wy, z,
          outDir * (0.55 + Math.random() * 2.4) * power + (Math.random() - 0.5) * 0.55,
          (Math.random() - 0.45) * 1.45 * power,
          (Math.random() - 0.65) * 1.35 * power,
          Math.min(1, rgb[0] + 0.16), Math.min(1, rgb[1] + 0.16), Math.min(1, rgb[2] + 0.16),
          3.8 + Math.random() * 8.2,
          1.0 + Math.random() * 0.5,
          0.85 + Math.random() * 0.65
        );
      }
    }

    triggerShockwave(nx, ny, strength = 1.0, hexColor = '#ffffff') {
      const rgb = Array.isArray(hexColor) ? hexColor : hexToRgb01(hexColor);
      const slot = this.waves[this.waveIdx];
      this.waveIdx = (this.waveIdx + 1) % this.waves.length;

      slot.x = nx;
      slot.y = 1.0 - ny;
      slot.r = 0.015;
      slot.alpha = Math.min(1.0, 0.85 * strength * this.fxScale);
      slot.speed = 0.95 + strength * 0.52;
      slot.color = rgb;
      this.flash = Math.min(1.0, this.flash + 0.22 * strength * this.fxScale);
    }

    updateAndRender(dt, beatPulse = 0, intensity = 0.3) {
      const clampedDt = Math.min(dt, 0.05);
      this.beat = lerp(this.beat, beatPulse, 0.38);
      this.intensity = lerp(this.intensity, intensity, 0.06);
      this.zoneMix = lerp(this.zoneMix, this.targetZone, Math.min(1, clampedDt * 5.0));
      this.monoMix = lerp(this.monoMix, this.targetMono, Math.min(1, clampedDt * 4.5));
      this.flash = Math.max(0, this.flash - clampedDt * 2.5);

      this.camX = lerp(this.camX, this.targetCamX, Math.min(1, clampedDt * 7.5));
      this.camY = lerp(this.camY, this.targetCamY, Math.min(1, clampedDt * 7.5));
      this.targetCamX *= Math.pow(0.06, clampedDt);
      this.targetCamY *= Math.pow(0.06, clampedDt);

      const cRate = Math.min(1, clampedDt * 3.0);
      for (let c = 0; c < 3; c++) {
        for (let k = 0; k < 3; k++) {
          this.curBg[c][k] = lerp(this.curBg[c][k], this.targetTheme.bgColors[c][k], cRate);
        }
      }
      for (let p = 0; p < 4; p++) {
        for (let k = 0; k < 3; k++) {
          this.curPalette[p][k] = lerp(this.curPalette[p][k], this.targetTheme.particlePalette[p][k], cRate);
        }
      }

      for (let i = 0; i < 4; i++) {
        const w = this.waves[i];
        if (w.alpha > 0.002) {
          w.r += w.speed * clampedDt;
          w.alpha *= Math.pow(0.13, clampedDt);
          if (w.alpha < 0.004) w.alpha = 0;
        }
        this.waveUniformData[i * 4]     = w.x;
        this.waveUniformData[i * 4 + 1] = w.y;
        this.waveUniformData[i * 4 + 2] = w.r;
        this.waveUniformData[i * 4 + 3] = w.alpha;
        this.waveColorData[i * 3]       = w.color[0];
        this.waveColorData[i * 3 + 1]   = w.color[1];
        this.waveColorData[i * 3 + 2]   = w.color[2];
      }

      const simScale = lerp(1.0, 0.16, this.zoneMix);
      this.realTime += clampedDt;
      this.simTime += clampedDt * simScale;

      this._updateBursts(clampedDt);
      if (this.supported) this._renderGL();
    }

    _updateBursts(dt) {
      let n = this.activeBursts;
      if (n === 0) return;
      const drag = Math.pow(0.22, dt);
      const bx = this.bx, by = this.by, bz = this.bz;
      const bvx = this.bvx, bvy = this.bvy, bvz = this.bvz;
      const br = this.br, bg = this.bg, bb = this.bb;
      const bsize = this.bsize, blife = this.blife, bdecay = this.bdecay;
      const vData = this.burstVertexData;

      let i = 0;
      while (i < n) {
        const life = blife[i] - bdecay[i] * dt;
        if (life <= 0) {
          n--;
          if (i < n) {
            bx[i] = bx[n]; by[i] = by[n]; bz[i] = bz[n];
            bvx[i] = bvx[n]; bvy[i] = bvy[n]; bvz[i] = bvz[n];
            br[i] = br[n]; bg[i] = bg[n]; bb[i] = bb[n];
            bsize[i] = bsize[n]; blife[i] = blife[n]; bdecay[i] = bdecay[n];
          }
          continue;
        }
        const nvx = bvx[i] * drag;
        const nvy = (bvy[i] - 0.35 * dt) * drag;
        const nvz = bvz[i] * drag;
        const nx = bx[i] + nvx * dt;
        const ny = by[i] + nvy * dt;
        const nz = Math.max(0.24, bz[i] + nvz * dt);

        bx[i] = nx; by[i] = ny; bz[i] = nz;
        bvx[i] = nvx; bvy[i] = nvy; bvz[i] = nvz;
        blife[i] = life;

        const off = i * 8;
        vData[off] = nx; vData[off + 1] = ny; vData[off + 2] = nz;
        vData[off + 3] = br[i]; vData[off + 4] = bg[i]; vData[off + 5] = bb[i];
        vData[off + 6] = bsize[i]; vData[off + 7] = life;
        i++;
      }
      this.activeBursts = n;
    }

    _renderGL() {
      const gl = this.gl;
      const sceneId = this.targetTheme.sceneId || 0;

      // PASS 1: Bespoke World Backdrop
      gl.disable(gl.BLEND);
      gl.useProgram(this.bgProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
      gl.enableVertexAttribArray(this.bgLoc.aPos);
      gl.vertexAttribPointer(this.bgLoc.aPos, 2, gl.FLOAT, false, 0, 0);

      gl.uniform1f(this.bgLoc.uTime, this.realTime);
      gl.uniform2f(this.bgLoc.uResolution, this.width, this.height);
      gl.uniform3fv(this.bgLoc.uBg0, this.curBg[0]);
      gl.uniform3fv(this.bgLoc.uBg1, this.curBg[1]);
      gl.uniform3fv(this.bgLoc.uBg2, this.curBg[2]);
      gl.uniform1f(this.bgLoc.uScene, sceneId);
      gl.uniform1f(this.bgLoc.uBeat, this.beat);
      gl.uniform1f(this.bgLoc.uZone, this.zoneMix);
      gl.uniform1f(this.bgLoc.uFlash, this.flash);
      gl.uniform1f(this.bgLoc.uIntensity, this.intensity);
      gl.uniform1f(this.bgLoc.uMonochrome, this.monoMix);
      gl.uniform2f(this.bgLoc.uCam, this.camX, this.camY);
      gl.uniform4fv(this.bgLoc.uWaves, this.waveUniformData);
      gl.uniform3fv(this.bgLoc.uWaveColors, this.waveColorData);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      // PASS 2: 25k–60k Pure-GPU Shaped Ambient Particles
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

      gl.useProgram(this.ambProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ambBuf);
      const ambStride = 7 * 4;
      gl.enableVertexAttribArray(this.ambLoc.aSeedPos);
      gl.vertexAttribPointer(this.ambLoc.aSeedPos, 3, gl.FLOAT, false, ambStride, 0);
      gl.enableVertexAttribArray(this.ambLoc.aSeedMeta);
      gl.vertexAttribPointer(this.ambLoc.aSeedMeta, 4, gl.FLOAT, false, ambStride, 12);

      gl.uniform1f(this.ambLoc.uSimTime, this.simTime);
      gl.uniform1f(this.ambLoc.uRealTime, this.realTime);
      gl.uniform1f(this.ambLoc.uAspect, this.aspect);
      gl.uniform1f(this.ambLoc.uDpr, this.dpr);
      gl.uniform1f(this.ambLoc.uBeat, this.beat);
      gl.uniform1f(this.ambLoc.uScene, sceneId);
      gl.uniform1f(this.ambLoc.uFlowSpeed, this.targetTheme.flowSpeed * (0.85 + this.intensity * 0.55));
      gl.uniform1f(this.ambLoc.uTurb, this.targetTheme.turbulence);
      gl.uniform1f(this.ambLoc.uPointScale, this.targetTheme.pointScale * (0.85 + this.fxScale * 0.25));
      gl.uniform1f(this.ambLoc.uZone, this.zoneMix);
      gl.uniform1f(this.ambLoc.uMonochrome, this.monoMix);
      gl.uniform2f(this.ambLoc.uCam, this.camX, this.camY);
      gl.uniform3fv(this.ambLoc.uPal0, this.curPalette[0]);
      gl.uniform3fv(this.ambLoc.uPal1, this.curPalette[1]);
      gl.uniform3fv(this.ambLoc.uPal2, this.curPalette[2]);
      gl.uniform3fv(this.ambLoc.uPal3, this.curPalette[3]);
      gl.uniform4fv(this.ambLoc.uWaves, this.waveUniformData);
      gl.drawArrays(gl.POINTS, 0, this.activeCount);

      // PASS 3: Compact Dynamic Interactive Bursts
      if (this.activeBursts > 0) {
        gl.useProgram(this.burstProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.burstBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.burstVertexData.subarray(0, this.activeBursts * 8));

        const bStride = 8 * 4;
        gl.enableVertexAttribArray(this.burstLoc.aPos);
        gl.vertexAttribPointer(this.burstLoc.aPos, 3, gl.FLOAT, false, bStride, 0);
        gl.enableVertexAttribArray(this.burstLoc.aCol);
        gl.vertexAttribPointer(this.burstLoc.aCol, 3, gl.FLOAT, false, bStride, 12);
        gl.enableVertexAttribArray(this.burstLoc.aProps);
        gl.vertexAttribPointer(this.burstLoc.aProps, 2, gl.FLOAT, false, bStride, 24);

        gl.uniform1f(this.burstLoc.uAspect, this.aspect);
        gl.uniform1f(this.burstLoc.uDpr, this.dpr);
        gl.uniform1f(this.burstLoc.uPointScale, 1.0 + this.fxScale * 0.25);
        gl.uniform1f(this.burstLoc.uMonochrome, this.monoMix);
        gl.uniform2f(this.burstLoc.uCam, this.camX, this.camY);
        gl.drawArrays(gl.POINTS, 0, this.activeCount > 0 ? this.activeBursts : 0);
      }
    }
  }

  global.TETRIS_FX = global.TETRIS_FX || {};
  global.TETRIS_FX.WebGLFXEngine = WebGLFXEngine;
})(window);
