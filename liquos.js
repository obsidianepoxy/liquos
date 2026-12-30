/*!
 * Liquos v1.0.0 — iOS Liquid Glass for the web.
 * A WebGL optical glass engine: refractive panels, lifted magnifying lenses,
 * metaball-merging controls, a burst-morphing menu, physics scroll and a
 * full-screen glass dialog. Zero dependencies.
 *
 * Usage:  <link rel="stylesheet" href="liquos.css">
 *         <script src="liquos.js" defer></script>
 * Docs:   docs.md
 * © 2026 — MIT
 */
(function (global) {
  'use strict';

  var LIQUOS_VERSION = '1.1.0';

  // A detached element whose rect is always zero: lets every optional bar /
  // dock / menu keep running through the same code path on pages that omit it.
  function stubEl() {
    var d = document.createElement('div');
    d.getBoundingClientRect = function () {
      return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
    };
    return d;
  }

  // =========================================================================
  // 1. WEBGL SHADER SOURCES (MULTI-LAYER GLASS + LIFTED OPTICAL LENSES)
  // =========================================================================

  const FULLSCREEN_VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const QUAD_VERT_SRC = `
    attribute vec2 aPos;
    uniform vec2 uResolution;
    uniform vec4 uQuadRect;
    varying vec2 vUv;
    void main() {
      vec2 unit = aPos * 0.5 + 0.5;
      vec2 px = mix(uQuadRect.xy, uQuadRect.zw, unit);
      vUv = px / max(uResolution, vec2(1.0));
      gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0);
    }
  `;

  // Pass 1: Vivid Multi-Wallpaper Procedural Sky/Studio Engine (5 instant offline wallpapers!)
  const BG_FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uScroll;
    uniform int uWallpaper;

    mat2 rot(float a) {
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c);
    }

    float drawFlower(vec2 p, vec2 center, float scale, float angle) {
      vec2 q = rot(angle) * ((p - center) / scale);
      float d = 1e5;
      for (int i = 0; i < 5; i++) {
        float a = float(i) * 1.25663706;
        vec2 pq = rot(a) * q - vec2(0.0, 0.42);
        float dp = length(vec2(pq.x * 1.52, pq.y)) - 0.36;
        d = min(d, dp);
      }
      return d * scale;
    }

    void main() {
      vec2 uv = vUv;
      vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
      vec2 p = (uv - 0.5) * aspect;
      p.y -= uScroll * 0.30;
      float t = uTime * 0.08;
      vec3 col = vec3(0.15, 0.52, 0.92);

      if (uWallpaper == 0) {
        // 0: Botanical Sky (Sunlit iOS blossoms)
        vec3 skyTop = vec3(0.08, 0.45, 0.88);
        vec3 skyMid = vec3(0.20, 0.63, 0.95);
        vec3 skyBot = vec3(0.42, 0.77, 0.97);
        col = mix(skyBot, skyMid, smoothstep(0.0, 0.52, uv.y));
        col = mix(col, skyTop, smoothstep(0.45, 1.0, uv.y));

        float sunGlow = exp(-length(p - vec2(-0.26 * aspect.x, 0.38)) * 1.7);
        col += vec3(0.18, 0.24, 0.28) * sunGlow;

        vec2 leafP1 = rot(0.32 + sin(t) * 0.03) * (p - vec2(-0.20, -0.32));
        float stem1 = smoothstep(0.013, 0.004, abs(leafP1.x - sin(leafP1.y * 5.0) * 0.03)) *
                      smoothstep(0.22, -0.05, leafP1.y);
        col = mix(col, vec3(0.07, 0.34, 0.14), stem1 * 0.88);

        vec2 leafP2 = rot(-0.26 + cos(t * 0.8) * 0.03) * (p - vec2(0.22, -0.28));
        float stem2 = smoothstep(0.013, 0.004, abs(leafP2.x + sin(leafP2.y * 4.5) * 0.03)) *
                      smoothstep(0.22, -0.06, leafP2.y);
        col = mix(col, vec3(0.06, 0.29, 0.12), stem2 * 0.88);

        vec2 f1Pos = vec2(-0.12 + sin(t * 0.7) * 0.012, 0.24 + cos(t * 0.6) * 0.009);
        float dF1 = drawFlower(p, f1Pos, 0.26, 0.25 + sin(t * 0.4) * 0.04);
        float mF1 = smoothstep(0.014, -0.004, dF1);
        col = mix(col, mix(vec3(0.86, 0.91, 0.98), vec3(1.0), smoothstep(-0.18, 0.12, p.y - f1Pos.y)), mF1 * 0.92);
        col = mix(col, vec3(0.99, 0.78, 0.16), smoothstep(0.054, 0.032, length(p - f1Pos)) * 0.95);

        vec2 f2Pos = vec2(-0.16 + cos(t * 0.5) * 0.012, -0.10 + sin(t * 0.8) * 0.01);
        float dF2 = drawFlower(p, f2Pos, 0.24, -0.45 + cos(t * 0.3) * 0.04);
        float mF2 = smoothstep(0.008, -0.003, dF2);
        float r2 = clamp(length(p - f2Pos) / 0.21, 0.0, 1.0);
        col = mix(col, mix(vec3(0.78, 0.08, 0.48), vec3(0.98, 0.34, 0.68), r2), mF2);
        col = mix(col, vec3(1.0, 0.74, 0.12), smoothstep(0.048, 0.028, length(p - f2Pos)));

        vec2 f3Pos = vec2(0.20 + sin(t * 0.6) * 0.012, -0.04 + cos(t * 0.7) * 0.01);
        float dF3 = drawFlower(p, f3Pos, 0.24, 0.62 - sin(t * 0.35) * 0.04);
        float mF3 = smoothstep(0.007, -0.003, dF3);
        float r3 = clamp(length(p - f3Pos) / 0.22, 0.0, 1.0);
        col = mix(col, mix(vec3(0.89, 0.93, 0.97), vec3(1.0), r3), mF3);
        col = mix(col, vec3(0.97, 0.68, 0.10), smoothstep(0.050, 0.030, length(p - f3Pos)));

        vec2 f4Pos = vec2(0.04 + cos(t * 0.6) * 0.012, -0.46 + sin(t * 0.5) * 0.01);
        float dF4 = drawFlower(p, f4Pos, 0.26, 0.12 + sin(t * 0.3) * 0.04);
        float mF4 = smoothstep(0.008, -0.003, dF4);
        float r4 = clamp(length(p - f4Pos) / 0.23, 0.0, 1.0);
        col = mix(col, mix(vec3(0.90, 0.20, 0.42), vec3(1.0, 0.56, 0.32), r4), mF4);
        col = mix(col, vec3(1.0, 0.82, 0.18), smoothstep(0.052, 0.030, length(p - f4Pos)));

        float darkHill = smoothstep(0.008, -0.008, length(p - vec2(0.32 * aspect.x, -0.68)) - 0.46);
        col = mix(col, vec3(0.04, 0.24, 0.16), darkHill * 0.92);

        float darkOrb = smoothstep(0.008, -0.008, length(p - vec2(-0.36 * aspect.x, -0.32)) - 0.22);
        col = mix(col, vec3(0.06, 0.17, 0.38), darkOrb * 0.86);
      } else if (uWallpaper == 1) {
        // 1: Tahoe Sunset (Amber-violet horizon + layered mountain silhouettes + sun disc)
        vec3 topCol = vec3(0.11, 0.13, 0.38);
        vec3 midCol = vec3(0.68, 0.24, 0.48);
        vec3 botCol = vec3(0.99, 0.62, 0.24);
        col = mix(botCol, midCol, smoothstep(0.08, 0.56, uv.y));
        col = mix(col, topCol, smoothstep(0.50, 1.0, uv.y));

        vec2 sunPos = vec2(0.06, 0.08 + sin(t * 0.5) * 0.015);
        float sunD = length(p - sunPos);
        col += vec3(1.0, 0.82, 0.42) * exp(-sunD * 3.8) * 0.72;
        col = mix(col, vec3(1.0, 0.96, 0.82), smoothstep(0.13, 0.115, sunD));

        float ridge1 = -0.14 + sin(p.x * 5.2 + 0.6) * 0.08 + cos(p.x * 11.0) * 0.025;
        col = mix(col, vec3(0.24, 0.11, 0.32), smoothstep(ridge1 + 0.008, ridge1 - 0.004, p.y));

        float ridge2 = -0.32 + cos(p.x * 4.4 - 0.8) * 0.09 + sin(p.x * 9.5) * 0.03;
        col = mix(col, vec3(0.09, 0.07, 0.20), smoothstep(ridge2 + 0.008, ridge2 - 0.004, p.y));

        float lakeGlow = exp(-abs(p.x - sunPos.x) * 4.2) * smoothstep(-0.28, -0.58, p.y);
        col += vec3(0.98, 0.55, 0.22) * lakeGlow * 0.45;
      } else if (uWallpaper == 2) {
        // 2: Neon Aurora (Deep obsidian midnight + luminous cyan/emerald/violet ribbons)
        col = mix(vec3(0.02, 0.04, 0.10), vec3(0.05, 0.09, 0.20), uv.y);

        float wave1 = sin(p.x * 4.2 + t * 2.2) * 0.14 + cos(p.x * 2.1 - t * 1.4) * 0.08;
        float band1 = exp(-abs(p.y - 0.18 - wave1) * 7.5);
        col += vec3(0.06, 0.92, 0.74) * band1 * 0.95;

        float wave2 = cos(p.x * 3.6 - t * 1.8) * 0.16 + sin(p.x * 5.4 + t) * 0.05;
        float band2 = exp(-abs(p.y + 0.08 - wave2) * 6.5);
        col += vec3(0.58, 0.22, 0.98) * band2 * 0.92;

        float wave3 = sin(p.x * 2.8 + t * 1.2) * 0.12;
        float band3 = exp(-abs(p.y + 0.34 - wave3) * 5.5);
        col += vec3(0.08, 0.54, 1.0) * band3 * 0.85;

        // High-contrast glowing plasma orbs for dramatic corner refraction
        col += vec3(0.96, 0.28, 0.68) * exp(-length(p - vec2(-0.22, -0.18)) * 5.2) * 0.75;
        col += vec3(0.24, 0.96, 1.0) * exp(-length(p - vec2(0.24, 0.14)) * 5.4) * 0.72;
      } else if (uWallpaper == 3) {
        // 3: Studio Mesh (High-contrast Apple graphic spheres & crisp architectural grid)
        col = mix(vec3(0.90, 0.94, 0.99), vec3(0.74, 0.84, 0.97), uv.y);

        // Crisp hairline architectural grid (amazing for inspecting Snell's Law bending!)
        vec2 gUv = abs(fract(p * 8.5 + 0.5) - 0.5) / 8.5;
        float gridLine = smoothstep(0.0028, 0.0008, min(gUv.x, gUv.y));
        col = mix(col, vec3(0.32, 0.46, 0.68), gridLine * 0.28);

        // Vivid graphic spheres
        float s1 = smoothstep(0.24, 0.232, length(p - vec2(-0.18, 0.18)));
        col = mix(col, mix(vec3(0.04, 0.46, 0.98), vec3(0.38, 0.82, 1.0), clamp((p.y - 0.0) * 2.5 + 0.5, 0.0, 1.0)), s1);

        float s2 = smoothstep(0.22, 0.212, length(p - vec2(0.20, -0.06)));
        col = mix(col, mix(vec3(0.96, 0.22, 0.46), vec3(1.0, 0.62, 0.26), clamp((p.x + 0.05) * 2.4, 0.0, 1.0)), s2);

        float s3 = smoothstep(0.20, 0.192, length(p - vec2(-0.08, -0.34)));
        col = mix(col, mix(vec3(0.10, 0.76, 0.46), vec3(0.08, 0.54, 0.72), clamp(uv.x, 0.0, 1.0)), s3);
      } else {
        // 4: Ocean Caustics (Animated luminous turquoise water caustics)
        col = mix(vec3(0.02, 0.18, 0.36), vec3(0.06, 0.56, 0.78), uv.y);
        vec2 q = p * 5.2;
        float c1 = sin(q.x * 1.4 + t * 2.4 + cos(q.y * 1.6 - t * 1.8));
        float c2 = cos(q.y * 1.7 - t * 2.1 + sin(q.x * 1.3 + t * 1.5));
        float caustic = pow(clamp(1.0 - abs(c1 + c2) * 0.55, 0.0, 1.0), 4.2);
        col += vec3(0.38, 0.94, 0.98) * caustic * 0.78;
        col += vec3(0.90, 0.98, 1.0) * pow(caustic, 3.0) * 0.45;
        col = mix(col, vec3(0.03, 0.12, 0.26), smoothstep(0.1, -0.58, p.y) * 0.65);
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  // Pass 2 & 3: Separable 9-tap Gaussian Blur for creamy anti-overlap glass blur
  const BLUR_FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform vec2 uTexelSize;
    uniform vec2 uDirection;

    void main() {
      vec2 off1 = vec2(1.3846153846) * uDirection * uTexelSize;
      vec2 off2 = vec2(3.2307692308) * uDirection * uTexelSize;

      vec4 col = texture2D(uTex, vUv) * 0.2270270270;
      col += texture2D(uTex, clamp(vUv + off1, 0.001, 0.999)) * 0.3162162162;
      col += texture2D(uTex, clamp(vUv - off1, 0.001, 0.999)) * 0.3162162162;
      col += texture2D(uTex, clamp(vUv + off2, 0.001, 0.999)) * 0.0702702703;
      col += texture2D(uTex, clamp(vUv - off2, 0.001, 0.999)) * 0.0702702703;

      gl_FragColor = col;
    }
  `;

  const BLIT_FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTex;
    void main() {
      gl_FragColor = texture2D(uTex, vUv);
    }
  `;

  // Pass 5: Unified iOS 27 Liquid Glass + Proximity Metaball Merge Shader
  // Supports 1..3 elements with proximity-gated smin gooey merge, zero dark shadow,
  // clean optical anti-overlap blur, and refraction-tinted hairline specular.
  const GLASS_GROUP_FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;

    uniform sampler2D uBgTex;
    uniform sampler2D uBlurTex;
    uniform vec2 uResolution;
    uniform vec2 uLightDir;
    uniform float uRefractScale;
    uniform float uVibrancy;
    uniform float uPrismOn;
    uniform float uDepthScale;
    uniform float uSpecWidth;
    uniform float uAberration;
    uniform float uIridescence;
    uniform float uCaustics;
    uniform float uGrain;
    uniform vec4 uGlobalTint;

    uniform int uCount;
    uniform float uMergeK;    // Smooth-min radius (0 when separated, >0 ONLY when about to touch)
    uniform float uBaseBlur;  // Anti-overlap optical blur amount
    uniform float uAlpha;     // whole-surface fade (dialog open / close)

    // Element 0
    uniform vec4 uGeo0;       // cx, cy, halfW, halfH
    uniform vec4 uParam0;     // radius, scale, stretchUnused, frost
    uniform vec2 uStretch0;   // signed axis-aligned stretchX, stretchY (Y-up)
    uniform vec4 uTint0;      // r, g, b, strength
    uniform vec3 uPtr0;       // ptrX, ptrY, press

    // Element 1
    uniform vec4 uGeo1;
    uniform vec4 uParam1;
    uniform vec2 uStretch1;
    uniform vec4 uTint1;
    uniform vec3 uPtr1;

    // Element 2
    uniform vec4 uGeo2;
    uniform vec4 uParam2;
    uniform vec2 uStretch2;
    uniform vec4 uTint2;
    uniform vec3 uPtr2;

    float sdRoundedBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + vec2(r);
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    float tanhCompat(float x) {
      float cx = clamp(x, -6.0, 6.0);
      float e2x = exp(2.0 * cx);
      return (e2x - 1.0) / (e2x + 1.0);
    }

    // Pure axis-aligned Apple-style 360-degree stretch & volume-preserving squash (ZERO tilting/shear!)
    float evalOne(vec2 fragPx, vec4 geo, vec4 param, vec2 sVec) {
      vec2 p = (fragPx - geo.xy) / param.y;
      float ax = abs(sVec.x);
      float ay = abs(sVec.y);

      // Stretch along active pull axes, gently preserve volume on orthogonal axis
      float sx = 1.0 + ax * 0.95 - ay * 0.24;
      float sy = 1.0 + ay * 0.95 - ax * 0.24;

      // Subtle directional pull asymmetry along X and Y (no axis rotation = no tilt)
      float asymX = 1.0 + sVec.x * 0.22 * tanhCompat(p.x / max(geo.z, 1.0));
      float asymY = 1.0 + sVec.y * 0.22 * tanhCompat(p.y / max(geo.w, 1.0));

      vec2 q = vec2(p.x / max(sx * asymX, 0.5), p.y / max(sy * asymY, 0.5));
      return sdRoundedBox(q, geo.zw, param.x) * param.y;
    }

    // Polynomial smooth minimum returning vec2(dist, blendFactor 0..1)
    vec2 sminBlend(float a, float b, float k) {
      if (k <= 0.001) {
        return a < b ? vec2(a, 0.0) : vec2(b, 1.0);
      }
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      float d = mix(b, a, h) - k * h * (1.0 - h);
      return vec2(d, 1.0 - h);
    }

    float evalGroupSDF(vec2 fragPx) {
      float d = evalOne(fragPx, uGeo0, uParam0, uStretch0);
      if (uCount > 1) {
        float d1 = evalOne(fragPx, uGeo1, uParam1, uStretch1);
        d = sminBlend(d, d1, uMergeK).x;
      }
      if (uCount > 2) {
        float d2 = evalOne(fragPx, uGeo2, uParam2, uStretch2);
        d = sminBlend(d, d2, uMergeK).x;
      }
      return d;
    }

    vec3 sampleEnv(vec2 px, float frostAmount) {
      vec2 uv = clamp(px / uResolution, vec2(0.001), vec2(0.999));
      vec3 sharp = texture2D(uBgTex, uv).rgb;
      vec3 frosted = texture2D(uBlurTex, uv).rgb;

      if (frostAmount > 0.01 && frostAmount < 0.85) {
        vec2 stepPx = (1.9 * frostAmount) / uResolution;
        vec3 micro = (
          texture2D(uBgTex, clamp(uv + vec2( stepPx.x,  stepPx.y), 0.001, 0.999)).rgb +
          texture2D(uBgTex, clamp(uv + vec2(-stepPx.x,  stepPx.y), 0.001, 0.999)).rgb +
          texture2D(uBgTex, clamp(uv + vec2( stepPx.x, -stepPx.y), 0.001, 0.999)).rgb +
          texture2D(uBgTex, clamp(uv + vec2(-stepPx.x, -stepPx.y), 0.001, 0.999)).rgb
        ) * 0.25;
        sharp = mix(sharp, micro, smoothstep(0.0, 0.44, frostAmount));
      }

      return mix(sharp, frosted, smoothstep(0.0, 1.0, frostAmount));
    }

    void main() {
      vec2 fragPx = vUv * uResolution;
      float pxScale = max(min(uResolution.x, uResolution.y) / 900.0, 1.0);

      // Evaluate per-element SDF & smooth-blended tint/frost weights
      float d0 = evalOne(fragPx, uGeo0, uParam0, uStretch0);
      float d = d0;
      vec4 tint = uTint0;
      float minDim = min(uGeo0.z, uGeo0.w) * uParam0.y;

      float localFrost = exp(-dot(fragPx - uPtr0.xy, fragPx - uPtr0.xy) / max(2.0 * pow(max(minDim * 1.3, 34.0 * pxScale), 2.0), 1.0))
                         * (uParam0.w * 0.42 + uPtr0.z * 0.16);
      float activePress = uPtr0.z;

      if (uCount > 1) {
        float d1 = evalOne(fragPx, uGeo1, uParam1, uStretch1);
        vec2 m1 = sminBlend(d, d1, uMergeK);
        d = m1.x;
        tint = mix(tint, uTint1, m1.y);
        float minD1 = min(uGeo1.z, uGeo1.w) * uParam1.y;
        minDim = mix(minDim, minD1, m1.y);
        float lf1 = exp(-dot(fragPx - uPtr1.xy, fragPx - uPtr1.xy) / max(2.0 * pow(max(minD1 * 1.3, 34.0 * pxScale), 2.0), 1.0))
                    * (uParam1.w * 0.42 + uPtr1.z * 0.16);
        localFrost = max(localFrost, lf1);
        activePress = mix(activePress, uPtr1.z, m1.y);
      }

      if (uCount > 2) {
        float d2 = evalOne(fragPx, uGeo2, uParam2, uStretch2);
        vec2 m2 = sminBlend(d, d2, uMergeK);
        d = m2.x;
        tint = mix(tint, uTint2, m2.y);
        float minD2 = min(uGeo2.z, uGeo2.w) * uParam2.y;
        minDim = mix(minDim, minD2, m2.y);
        float lf2 = exp(-dot(fragPx - uPtr2.xy, fragPx - uPtr2.xy) / max(2.0 * pow(max(minD2 * 1.3, 34.0 * pxScale), 2.0), 1.0))
                    * (uParam2.w * 0.42 + uPtr2.z * 0.16);
        localFrost = max(localFrost, lf2);
        activePress = mix(activePress, uPtr2.z, m2.y);
      }

      // ZERO lurky dark drop shadow — pure minimal iOS 27 silhouette
      float glassMask = 1.0 - smoothstep(-0.75, 0.75, d);
      if (glassMask <= 0.001) discard;

      // Surface gradient for tight, flat-face optical meniscus (ZERO thick bevel!)
      float eps = 0.75;
      vec2 grad = vec2(
        evalGroupSDF(fragPx + vec2(eps, 0.0)) - evalGroupSDF(fragPx - vec2(eps, 0.0)),
        evalGroupSDF(fragPx + vec2(0.0, eps)) - evalGroupSDF(fragPx - vec2(0.0, eps))
      );
      vec2 n2D = grad / max(length(grad), 1e-4);

      float edgeDist = max(-d, 0.0);
      // Seamless optical meniscus flowing smoothly into pure refractive glass
      float rimWidth = clamp(minDim * (0.28 + 0.16 * uDepthScale), 9.0 * pxScale, 28.0 * pxScale);
      float t = clamp(edgeDist / max(rimWidth, 1.0), 0.0, 1.0);

      float invT = 1.0 - t;
      float rimCurve = invT * invT;
      // Smooth continuous bending from curved rim into optically flat interior (zero snappy seam)
      float rimSlope = pow(invT, 2.2) * 1.95 * uRefractScale;

      vec3 N = normalize(vec3(n2D * rimSlope, 1.0));
      vec3 V = vec3(0.0, 0.0, 1.0);

      // Seamless refractive blur: slight continuous blur across both edge & interior + touch frost
      float edgeFrost = clamp(mix(uBaseBlur * 0.30, uBaseBlur, smoothstep(0.0, 0.90, t)) + localFrost * 0.48, 0.0, 0.88);

      // Bold Snell's Law refraction + vivid prismatic RGB dispersion along edges & corners
      float glassThickness = clamp(minDim * (0.58 + 0.68 * uDepthScale), 18.0 * pxScale, 60.0 * pxScale);
      float iorG = 1.46 + 0.12 * uDepthScale;
      float disp = uAberration * uPrismOn;
      float iorR = mix(iorG, iorG - disp, rimCurve);
      float iorB = mix(iorG, iorG + disp, rimCurve);

      vec3 refrR = refract(-V, N, 1.0 / iorR);
      vec3 refrG = refract(-V, N, 1.0 / iorG);
      vec3 refrB = refract(-V, N, 1.0 / iorB);

      vec2 offR = (refrR.xy / max(-refrR.z, 0.22)) * glassThickness;
      vec2 offG = (refrG.xy / max(-refrG.z, 0.22)) * glassThickness;
      vec2 offB = (refrB.xy / max(-refrB.z, 0.22)) * glassThickness;

      float rCh = sampleEnv(fragPx + offR, edgeFrost).r;
      float gCh = sampleEnv(fragPx + offG, edgeFrost).g;
      float bCh = sampleEnv(fragPx + offB, edgeFrost).b;
      vec3 refracted = vec3(rCh, gCh, bCh);

      // Optical vibrancy / saturation (zero inner caustic ridge or bevel shadow)
      float luma = dot(refracted, vec3(0.299, 0.587, 0.114));
      vec3 glassBody = clamp(mix(vec3(luma), refracted, uVibrancy), 0.0, 1.0);

      // Optional global optical glass tint (from Optical Lab tint slider & swatches)
      if (uGlobalTint.a > 0.001) {
        vec3 gTinted = mix(glassBody, uGlobalTint.rgb * (0.68 + 0.48 * luma), uGlobalTint.a);
        glassBody = mix(glassBody, gTinted, 0.88);
      }

      // Optional per-element translucent jewel tint (e.g., sapphire blue primary button)
      if (tint.a > 0.001) {
        vec3 tinted = mix(glassBody, tint.rgb * (0.74 + 0.40 * luma), tint.a);
        glassBody = mix(glassBody, tinted, 0.92);
      }

      // Pure airy glass veil so text stays legible without dulling refraction
      vec3 airyVeil = vec3(0.97, 0.988, 1.0);
      glassBody = mix(glassBody, airyVeil, 0.06 + uBaseBlur * 0.16 + localFrost * 0.14);

      // Experimental Pro Effect 1: Etched Frost Micro-Grain
      if (uGrain > 0.01) {
        float hash = fract(sin(dot(floor(fragPx), vec2(12.9898, 78.233))) * 43758.5453);
        glassBody += (hash - 0.5) * 0.055 * uGrain;
      }

      // Flat-face directional sheen rotating with gyro
      vec2 keyDir2D = normalize(uLightDir);
      vec2 bounceDir2D = -keyDir2D;

      // Razor-crisp, dynamic-size, refraction-tinted hairline specular (ZERO bevel halo, ZERO full border!)
      float sizeFactor = clamp(minDim / (30.0 * pxScale), 0.45, 1.0);
      float hairlineW  = mix(0.62, 1.18, sizeFactor) * uSpecWidth * pxScale;

      float keyAlign    = max(dot(n2D, keyDir2D), 0.0);
      float bounceAlign = max(dot(n2D, bounceDir2D), 0.0);

      float specTight = mix(1.45, 0.62, clamp((uSpecWidth - 0.5) / 1.5, 0.0, 1.0));
      float keyExp    = mix(4.6, 3.0, sizeFactor) * specTight;
      float bounceExp = mix(5.4, 3.8, sizeFactor) * specTight;
      float keyArc    = pow(keyAlign, keyExp);
      float bounceArc = pow(bounceAlign, bounceExp) * 0.62;

      float hairlineMask = smoothstep(hairlineW, 0.12 * pxScale, edgeDist) *
                           smoothstep(-0.25, 0.25, edgeDist);

      vec3 rimChroma = clamp(mix(vec3(luma), glassBody, 1.50) * 1.34 + vec3(0.22), 0.0, 1.0);
      vec3 keySpecColor    = mix(vec3(1.0), rimChroma, 0.36);
      vec3 bounceSpecColor = mix(vec3(0.95, 0.985, 1.0), rimChroma, 0.56);

      vec3 finalGlass = glassBody;
      finalGlass += keySpecColor    * (hairlineMask * keyArc * 0.98);
      finalGlass += bounceSpecColor * (hairlineMask * bounceArc * 0.78);

      // Experimental Pro Effect 2: Thin-Film Iridescence (spectral interference along rim)
      if (uIridescence > 0.01) {
        float phase = dot(n2D, keyDir2D) * 4.2 + rimCurve * 5.5;
        vec3 irid = 0.5 + 0.5 * cos(phase + vec3(0.0, 2.094, 4.188));
        float iridBand = smoothstep(rimWidth * 0.42, 0.0, edgeDist) * (0.35 + 0.65 * (keyArc + bounceArc));
        finalGlass += irid * iridBand * 0.34 * uIridescence;
      }

      // Experimental Pro Effect 3: Liquid Caustics (internal light focusing along opposite rim)
      if (uCaustics > 0.01) {
        float caustArc = pow(max(dot(n2D, bounceDir2D), 0.0), 2.4) * smoothstep(rimWidth * 0.85, rimWidth * 0.12, edgeDist) * smoothstep(0.0, rimWidth * 0.28, edgeDist);
        vec3 caustCol = mix(vec3(0.85, 0.96, 1.0), rimChroma, 0.65);
        finalGlass += caustCol * caustArc * 0.42 * uCaustics;
      }

      finalGlass += mix(vec3(1.0), rimChroma, 0.32) * (localFrost * 0.14 + activePress * 0.04);
      finalGlass = clamp(finalGlass, 0.0, 1.0);

      gl_FragColor = vec4(finalGlass, glassMask * uAlpha);
    }
  `;

  // Pass 6 (Overlay Canvas): Dedicated Lifted Magnifying Liquid Glass Lens Shader
  // Renders bright crystal-clear iOS 27 lifted lenses (ZERO grayness, ZERO perimeter border)
  // for Sliders, Toggles (Beta 2), and the Bottom Tab Bar Highlighter with Frost Focus!
  const LENS_FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;

    uniform sampler2D uBgTex;
    uniform sampler2D uDockTex;
    uniform sampler2D uTextTex;
    uniform vec2 uResolution;
    uniform vec2 uLightDir;
    uniform float uPrismOn;
    uniform vec3 uSliderAccent;
    uniform vec3 uToggleAccent;

    // Lens capsule geometry (physical pixels, Y-up)
    uniform vec2 uCenter;
    uniform vec2 uHalfSize;
    uniform float uRadius;
    uniform float uLift;      // 0 = hidden (rest), 1 = fully lifted refracting lens
    uniform float uStretch;   // Signed horizontal velocity stretch (-0.32 .. +0.32)

    // Lens mode: 1 = Slider Lens, 2 = Toggle Lens (iOS 27 Beta 2), 3 = Bottom Tab Bar Lens
    uniform int uMode;

    // Track geometry in physical pixels (minX, centerY, maxX, halfHeight)
    uniform vec4 uTrackGeo;
    // Track state (fillX for slider, OR onAmount 0..1 for toggle)
    uniform float uTrackVal;
    // Dock rect in physical pixels (minX, minY, maxX, maxY) for Mode 3 icon/text refraction
    uniform vec4 uDockRect;

    float sdRoundedBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + vec2(r);
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    float evalLensSDF(vec2 fragPx) {
      vec2 p = fragPx - uCenter;
      float sMag = abs(uStretch);
      float stretchX = 1.0 + sMag;
      float squashY  = 1.0 / sqrt(max(1.0 + sMag * 0.56, 0.5));
      float lean = 1.0 + clamp(p.x / max(uHalfSize.x, 1.0), -1.0, 1.0) * uStretch * 0.14;
      vec2 q = vec2(p.x / (stretchX * lean), p.y / squashY);
      return sdRoundedBox(q, uHalfSize, uRadius);
    }

    // Evaluate the exact underlying live composited scene (from baseCanvas!)
    // + crisp tracks (Mode 1/2) OR bottom dock top/bottom borders + icons/labels (Mode 3)
    vec3 evalUnderlying(vec2 px) {
      vec2 uv = clamp(px / uResolution, vec2(0.001), vec2(0.999));
      // Live composited scene: already contains Wallpaper + Layer 1 Cards + Layer 2 Buttons + Layer 3 Bars!
      vec3 scene = texture2D(uBgTex, uv).rgb;
      // Page text, sampled through the SAME refracted uv, so labels & toggle sub-text bend
      // inside the lens instead of vanishing under it.
      vec4 txt = texture2D(uTextTex, uv);
      scene = mix(scene, txt.rgb, txt.a);
      float pxScale = max(min(uResolution.x, uResolution.y) / 900.0, 1.0);

      if (uMode == 1) {
        // Mode 1: Slider track over the live composited card (ZERO milky tint!)
        vec2 tCenter = vec2((uTrackGeo.x + uTrackGeo.z) * 0.5, uTrackGeo.y);
        vec2 tHalf = vec2((uTrackGeo.z - uTrackGeo.x) * 0.5, uTrackGeo.w);
        float dTrack = sdRoundedBox(px - tCenter, tHalf, tHalf.y);
        float mTrack = 1.0 - smoothstep(-0.7, 0.7, dTrack);

        float isFilled = 1.0 - smoothstep(uTrackVal - 1.0, uTrackVal + 1.0, px.x);
        vec3 trackSilver = mix(scene, vec3(0.60, 0.66, 0.74), 0.45);
        vec3 trackBlue = uSliderAccent;
        vec3 trackCol = mix(trackSilver, trackBlue, isFilled);
        return mix(scene, trackCol, mTrack);
      }

      if (uMode == 2) {
        // Mode 2: iOS 27 Beta 2 Toggle track over the live composited card (100% super clear!)
        vec2 tCenter = vec2((uTrackGeo.x + uTrackGeo.z) * 0.5, uTrackGeo.y);
        vec2 tHalf = vec2((uTrackGeo.z - uTrackGeo.x) * 0.5, uTrackGeo.w);
        float dTrack = sdRoundedBox(px - tCenter, tHalf, tHalf.y);
        float mTrack = 1.0 - smoothstep(-0.7, 0.7, dTrack);

        vec3 offCol = mix(scene, vec3(0.56, 0.62, 0.70), 0.48);
        vec3 onCol  = uToggleAccent;
        vec3 pillCol = mix(offCol, onCol, uTrackVal);
        return mix(scene, pillCol, mTrack);
      }

      // Mode 3: Crystal-Clear Bottom Tab Bar Lens — refracts real scene behind dock,
      // minimal optical glass borders (realistic light physics, zero thick white line), AND tab icons/labels!
      vec2 dockCenter = (uDockRect.xy + uDockRect.zw) * 0.5;
      vec2 dockHalf = max((uDockRect.zw - uDockRect.xy) * 0.5, vec2(1.0));
      float dDock = sdRoundedBox(px - dockCenter, dockHalf, dockHalf.y);
      float inDock = 1.0 - smoothstep(-0.8, 0.8, dDock);

      // Razor-thin physical glass hairline along the dock's top & bottom edges
      float edgeBand = smoothstep(1.15 * pxScale, 0.12 * pxScale, abs(dDock));
      float innerRim = smoothstep(2.2 * pxScale, 0.0, max(-dDock, 0.0)) * inDock;

      // Directional light catch on top vs bottom dock edge (actual optical light physics)
      vec2 dockEdgeN = normalize(vec2(0.0, (px.y - dockCenter.y) / max(dockHalf.y, 1.0)));
      float dockLight = max(dot(dockEdgeN, normalize(uLightDir)), 0.0) * 0.55 +
                        max(dot(dockEdgeN, -normalize(uLightDir)), 0.0) * 0.32 + 0.18;

      vec3 col = scene;
      vec3 edgeTint = mix(vec3(0.92, 0.97, 1.0), clamp(scene * 1.35 + vec3(0.18), 0.0, 1.0), 0.55);
      col = mix(col, col * 0.90, innerRim * 0.16);
      col += edgeTint * (edgeBand * dockLight * 0.38);

      vec2 dockSize = max(uDockRect.zw - uDockRect.xy, vec2(1.0));
      vec2 dUv = vec2(
        (px.x - uDockRect.x) / dockSize.x,
        1.0 - (px.y - uDockRect.y) / dockSize.y
      );
      if (dUv.x >= 0.0 && dUv.x <= 1.0 && dUv.y >= 0.0 && dUv.y <= 1.0) {
        vec4 iconSample = texture2D(uDockTex, dUv);
        col = mix(col, iconSample.rgb, iconSample.a * inDock);
      }
      return col;
    }

    void main() {
      if (uLift <= 0.005) discard;

      vec2 fragPx = vUv * uResolution;
      float pxScale = max(min(uResolution.x, uResolution.y) / 900.0, 1.0);

      float d = evalLensSDF(fragPx);
      float glassMask = 1.0 - smoothstep(-0.75, 0.75, d);
      if (glassMask <= 0.001) discard;

      // Surface gradient for smooth crystal-lens meniscus
      float eps = 0.75;
      vec2 grad = vec2(
        evalLensSDF(fragPx + vec2(eps, 0.0)) - evalLensSDF(fragPx - vec2(eps, 0.0)),
        evalLensSDF(fragPx + vec2(0.0, eps)) - evalLensSDF(fragPx - vec2(0.0, eps))
      );
      vec2 n2D = grad / max(length(grad), 1e-4);

      float edgeDist = max(-d, 0.0);
      float minDim = min(uHalfSize.x, uHalfSize.y);

      // Per-mode optical meniscus profile:
      // Mode 2 (iOS 27 Beta 2 Toggle): 100% dead-flat crystal-clear center + tight, steep high-IOR rim!
      // Mode 3 (Bottom Tab Bar): balanced optical meniscus so the dock's top/bottom borders stay inside & bend!
      float rimWidth = uMode == 2
        ? clamp(minDim * 0.24, 5.5 * pxScale, 11.5 * pxScale)
        : (uMode == 3
            ? clamp(minDim * 0.28, 7.0 * pxScale, 15.0 * pxScale)
            : clamp(minDim * 0.30, 7.0 * pxScale, 16.0 * pxScale));
      float t = clamp(edgeDist / max(rimWidth, 1.0), 0.0, 1.0);

      float invT = 1.0 - t;
      float rimCurve = invT * invT;

      float rimSlope = uMode == 2
        ? pow(invT, 3.0) * 3.15
        : (uMode == 3 ? pow(invT, 2.5) * 2.35 : pow(invT, 2.4) * 2.40);

      vec3 N = normalize(vec3(n2D * rimSlope, 1.0));
      vec3 V = vec3(0.0, 0.0, 1.0);

      // Crisp optical magnification right under the crystal lens
      float pullFactor = uMode == 2 ? -0.055 : (uMode == 3 ? -0.072 : -0.085);
      vec2 centerPull = (fragPx - uCenter) * (pullFactor * uLift);

      float thickness = uMode == 2
        ? clamp(minDim * 0.68, 12.0 * pxScale, 24.0 * pxScale)
        : (uMode == 3
            ? clamp(minDim * 0.58, 12.0 * pxScale, 24.0 * pxScale)
            : clamp(minDim * 0.72, 12.0 * pxScale, 24.0 * pxScale));

      // High-IOR crystal refraction for iOS 27 Beta 2 toggle (1.66) & clean glass (1.54)
      float iorG = uMode == 2 ? 1.66 : 1.54;
      float disp = (uMode == 2 ? 0.045 : (uMode == 3 ? 0.085 : 0.070)) * uPrismOn;
      float iorR = mix(iorG, iorG - disp, rimCurve);
      float iorB = mix(iorG, iorG + disp, rimCurve);

      vec3 refrR = refract(-V, N, 1.0 / iorR);
      vec3 refrG = refract(-V, N, 1.0 / iorG);
      vec3 refrB = refract(-V, N, 1.0 / iorB);

      vec2 offR = (refrR.xy / max(-refrR.z, 0.22)) * thickness + centerPull;
      vec2 offG = (refrG.xy / max(-refrG.z, 0.22)) * thickness + centerPull;
      vec2 offB = (refrB.xy / max(-refrB.z, 0.22)) * thickness + centerPull;

      float rCh = evalUnderlying(fragPx + offR).r;
      float gCh = evalUnderlying(fragPx + offG).g;
      float bCh = evalUnderlying(fragPx + offB).b;
      vec3 refracted = vec3(rCh, gCh, bCh);

      // 100% super-clear zero-tint optical glass interior (matches iOS 27 Beta 2 crystal clarity!)
      float luma = dot(refracted, vec3(0.299, 0.587, 0.114));
      vec3 lensBody = clamp(mix(vec3(luma), refracted, uMode == 2 ? 1.04 : 1.14), 0.0, 1.0);

      float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
      if (uMode == 3) {
        lensBody = mix(lensBody, vec3(1.0), fresnel * 0.10);
      }

      // Razor-crisp directional hairline specular + authentic iOS 27 Beta 2 grazing Fresnel glass edge
      vec2 keyDir2D = normalize(uLightDir);
      vec2 bounceDir2D = -keyDir2D;

      float sizeFactor = clamp(minDim / (28.0 * pxScale), 0.45, 1.0);
      float hairlineW  = mix(0.75, 1.18, sizeFactor) * pxScale;
      float keyExp     = mix(4.2, 2.8, sizeFactor);
      float bounceExp  = mix(5.0, 3.6, sizeFactor);

      float keyAlign    = max(dot(n2D, keyDir2D), 0.0);
      float bounceAlign = max(dot(n2D, bounceDir2D), 0.0);

      float hairline = smoothstep(hairlineW, 0.12 * pxScale, edgeDist) *
                       smoothstep(-0.25, 0.25, edgeDist);

      // Thin physical grazing-angle glass contour (exact iOS 27 Beta 2 crystal edge!)
      float grazingRim = smoothstep(1.9 * pxScale, 0.15 * pxScale, edgeDist) *
                         smoothstep(-0.25, 0.25, edgeDist);

      vec3 rimChroma = clamp(mix(vec3(luma), lensBody, 1.35) * 1.32 + vec3(0.26), 0.0, 1.0);

      vec3 col = lensBody;
      if (uMode == 2) {
        // Subtle physical dark-glass grazing rim (gives the exact hollow crystal look of iOS 27 Beta 2)
        col = mix(col, col * 0.58, grazingRim * 0.42);
        col += mix(vec3(1.0), rimChroma, 0.20) * hairline * pow(keyAlign, keyExp) * 0.96;
        col += mix(vec3(0.96, 0.99, 1.0), rimChroma, 0.30) * hairline * pow(bounceAlign, bounceExp) * 0.68;
      } else {
        col += mix(vec3(1.0), rimChroma, 0.22) * hairline * pow(keyAlign, keyExp) * 1.08;
        col += mix(vec3(0.96, 0.99, 1.0), rimChroma, 0.36) * hairline * pow(bounceAlign, bounceExp) * 0.78;
        col += vec3(1.0) * (hairline * (uMode == 3 ? 0.16 : 0.12));
      }
      col = clamp(col, 0.0, 1.0);

      // Smooth premultiplied alpha fade-in
      float outA = glassMask * smoothstep(0.0, 0.18, uLift);
      gl_FragColor = vec4(col * outA, outA);
    }
  `;

  // =========================================================================
  // 2. DUAL WEBGL CONTEXT SETUP (LAYER-BY-LAYER BASE GLASS + LIVE OVERLAY LENSES)
  // =========================================================================

  const baseCanvas = document.getElementById('gl-canvas');
  const floatingBarsCanvas = document.getElementById('floating-bars-canvas');
  const floatingBarsCtx = floatingBarsCanvas.getContext('2d');
  const submenuCanvas = document.getElementById('submenu-canvas');
  const submenuCanvasCtx = submenuCanvas.getContext('2d');
  const topNavEl = document.querySelector('.top-nav') || stubEl();
  const lensCanvas = document.getElementById('gl-lens-canvas');
  const scrollRoot = document.getElementById('scroll-root') || document.querySelector('.liquos-scroll') || document.documentElement;
  const fallbackNotice = document.getElementById('fallback-notice');
  const toastPill = document.getElementById('toast-pill');
  const toastText = document.getElementById('toast-text');

  let gl = null;       // Base WebGL context (4-layer Apple optical pipeline)
  let glLens = null;   // Overlay WebGL context (lifted slider/toggle/tab lenses reading live baseCanvas)

  let progBg = null, progBlur = null, progBlit = null, progGlass = null;
  let progLens = null;
  let quadBuf = null, lensQuadBuf = null;

  let bgFbo = null, sceneFboA = null, sceneFboB = null, blurFboA = null, blurFboB = null;
  let pageTextTex = null;
  const pageTextCanvas = document.createElement('canvas');
  const pageTextCtx = pageTextCanvas.getContext('2d');
  let lastPageTextKey = '';
  // activity clock drives the idle frame-rate governor (battery)
  let lastInteractionMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  let lastScrollMs = 0;
  let atlasCostEma = 0.0;
  let atlasTick = 0;
  // Cached per-element text metrics — getComputedStyle() for every text node on every
  // re-capture was the main scroll jank. Cleared on resize / font load / theme change.
  const textStyleCache = new Map();
  let capturedTextNodes = null;
  let capturedNavNodes = null;
  let capturedSwatchNodes = null;
  let lensSceneTex = null;
  let dockTex = null;
  const dockOffscreen = document.createElement('canvas');
  const dockCtx = dockOffscreen.getContext('2d');
  let lastDockTexKey = '';
  let lensTextTex = null;
  let lastLensTextKey = '';
  let progGlassOver = null;
  let overBlurTex = null;
  let overBlurCanvas = null;
  let overBlurCtx = null;

  let width = 1, height = 1, dpr = 1;
  let uG = {}, uL = {}, uO = {};

  function compileShader(ctx, type, source) {
    const shader = ctx.createShader(type);
    ctx.shaderSource(shader, source);
    ctx.compileShader(shader);
    if (!ctx.getShaderParameter(shader, ctx.COMPILE_STATUS)) {
      const info = ctx.getShaderInfoLog(shader);
      ctx.deleteShader(shader);
      throw new Error('Shader compile error: ' + info);
    }
    return shader;
  }

  function createProgram(ctx, vsSource, fsSource) {
    const vs = compileShader(ctx, ctx.VERTEX_SHADER, vsSource);
    const fs = compileShader(ctx, ctx.FRAGMENT_SHADER, fsSource);
    const prog = ctx.createProgram();
    ctx.attachShader(prog, vs);
    ctx.attachShader(prog, fs);
    ctx.linkProgram(prog);
    if (!ctx.getProgramParameter(prog, ctx.LINK_STATUS)) {
      const info = ctx.getProgramInfoLog(prog);
      ctx.deleteProgram(prog);
      throw new Error('Program link error: ' + info);
    }
    return prog;
  }

  function createFBO(ctx, w, h) {
    const tex = ctx.createTexture();
    ctx.bindTexture(ctx.TEXTURE_2D, tex);
    ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA, w, h, 0, ctx.RGBA, ctx.UNSIGNED_BYTE, null);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE);
    ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);

    const fbo = ctx.createFramebuffer();
    ctx.bindFramebuffer(ctx.FRAMEBUFFER, fbo);
    ctx.framebufferTexture2D(ctx.FRAMEBUFFER, ctx.COLOR_ATTACHMENT0, ctx.TEXTURE_2D, tex, 0);

    ctx.bindTexture(ctx.TEXTURE_2D, null);
    ctx.bindFramebuffer(ctx.FRAMEBUFFER, null);
    return { fbo, tex, w, h };
  }

  function destroyFBO(ctx, target) {
    if (!ctx || !target) return;
    ctx.deleteFramebuffer(target.fbo);
    ctx.deleteTexture(target.tex);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.max(window.innerWidth, 1);
    const cssH = Math.max(window.innerHeight, 1);
    width = Math.max(1, Math.floor(cssW * dpr));
    height = Math.max(1, Math.floor(cssH * dpr));

    baseCanvas.width = width;
    baseCanvas.height = height;
    floatingBarsCanvas.width = width;
    floatingBarsCanvas.height = height;
    submenuCanvas.width = width;
    submenuCanvas.height = height;
    lensCanvas.width = width;
    lensCanvas.height = height;
    pageTextCanvas.width = width;
    pageTextCanvas.height = height;
    lastPageTextKey = '';

    destroyFBO(gl, bgFbo);
    destroyFBO(gl, sceneFboA);
    destroyFBO(gl, sceneFboB);
    destroyFBO(gl, blurFboA);
    destroyFBO(gl, blurFboB);

    const blurW = Math.max(1, Math.floor(width / 3));
    const blurH = Math.max(1, Math.floor(height / 3));

    bgFbo = createFBO(gl, width, height);
    sceneFboA = createFBO(gl, width, height);
    sceneFboB = createFBO(gl, width, height);
    blurFboA = createFBO(gl, blurW, blurH);
    blurFboB = createFBO(gl, blurW, blurH);

    if (overBlurCanvas) {
      overBlurCanvas.width = Math.max(1, Math.floor(width / 4));
      overBlurCanvas.height = Math.max(1, Math.floor(height / 4));
    }
    lastDockTexKey = '';
    lastLensTextKey = '';
    refreshLayoutCache();
    updateDockFlatPillImmediate();
  }

  // Render exact crisp bottom tab bar icons & labels onto an offscreen 2D canvas
  // and upload to glLens so the enlarged tab bar lens genuinely refracts icons & text!
  function syncDockTexture(activeIdx) {
    if (!glLens || !dockTex) return;
    const dR = dockRectCache;
    const w = Math.max(2, Math.round(dR.width * dpr));
    const h = Math.max(2, Math.round(dR.height * dpr));
    const key = w + 'x' + h + ':' + activeIdx;
    if (key === lastDockTexKey) return;
    lastDockTexKey = key;

    dockOffscreen.width = w;
    dockOffscreen.height = h;
    dockCtx.clearRect(0, 0, w, h);

    const pad = dockPadCache * dpr;
    const innerW = Math.max(w - pad * 2, 1);
    const tabW = innerW / dockTabEls.length;
    const showLabels = window.innerWidth > 250 && window.innerHeight > 250;
    const iconSize = Math.max(13, Math.min(20, window.innerWidth * 0.043)) * dpr;
    const fontSize = Math.max(8.5, Math.min(10.5, window.innerWidth * 0.025)) * dpr;

    const labels = ['Home', 'Controls', 'Optics', 'Studio'];

    for (let i = 0; i < 4; i++) {
      const cx = pad + (i + 0.5) * tabW;
      const cy = showLabels ? h * 0.39 : h * 0.5;
      const isAct = i === activeIdx;
      const color = isAct ? '#0a84ff' : 'rgba(255, 255, 255, 0.94)';

      dockCtx.save();
      dockCtx.translate(cx, cy);
      dockCtx.strokeStyle = color;
      dockCtx.fillStyle = color;
      dockCtx.lineWidth = Math.max(1.7, 2.0 * dpr);
      dockCtx.lineCap = 'round';
      dockCtx.lineJoin = 'round';

      const s = iconSize * 0.42;
      if (i === 0) {
        // Home icon
        dockCtx.beginPath();
        dockCtx.moveTo(0, -s);
        dockCtx.lineTo(s * 1.05, -s * 0.1);
        dockCtx.lineTo(s * 0.78, -s * 0.1);
        dockCtx.lineTo(s * 0.78, s * 0.85);
        dockCtx.lineTo(s * 0.24, s * 0.85);
        dockCtx.lineTo(s * 0.24, s * 0.22);
        dockCtx.lineTo(-s * 0.24, s * 0.22);
        dockCtx.lineTo(-s * 0.24, s * 0.85);
        dockCtx.lineTo(-s * 0.78, s * 0.85);
        dockCtx.lineTo(-s * 0.78, -s * 0.1);
        dockCtx.lineTo(-s * 1.05, -s * 0.1);
        dockCtx.closePath();
        dockCtx.fill();
      } else if (i === 1) {
        // Controls sliders icon
        const xs = [-s * 0.75, 0, s * 0.75];
        const knobs = [s * 0.2, -s * 0.35, s * 0.35];
        for (let k = 0; k < 3; k++) {
          dockCtx.beginPath();
          dockCtx.moveTo(xs[k], -s * 0.88);
          dockCtx.lineTo(xs[k], knobs[k] - s * 0.25);
          dockCtx.moveTo(xs[k], knobs[k] + s * 0.25);
          dockCtx.lineTo(xs[k], s * 0.88);
          dockCtx.moveTo(xs[k] - s * 0.28, knobs[k]);
          dockCtx.lineTo(xs[k] + s * 0.28, knobs[k]);
          dockCtx.stroke();
        }
      } else if (i === 2) {
        // Optics sun/prism icon
        dockCtx.beginPath();
        dockCtx.arc(0, 0, s * 0.34, 0, Math.PI * 2);
        dockCtx.stroke();
        for (let r = 0; r < 8; r++) {
          const a = (r * Math.PI) / 4;
          dockCtx.beginPath();
          dockCtx.moveTo(Math.cos(a) * s * 0.62, Math.sin(a) * s * 0.62);
          dockCtx.lineTo(Math.cos(a) * s * 0.96, Math.sin(a) * s * 0.96);
          dockCtx.stroke();
        }
      } else {
        // Studio grid icon
        const b = s * 0.72;
        const g = s * 0.18;
        dockCtx.strokeRect(-b - g * 0.5, -b - g * 0.5, b, b);
        dockCtx.strokeRect(g * 0.5, -b - g * 0.5, b, b);
        dockCtx.strokeRect(-b - g * 0.5, g * 0.5, b, b);
        dockCtx.strokeRect(g * 0.5, g * 0.5, b, b);
      }
      dockCtx.restore();

      if (showLabels) {
        dockCtx.font = `600 ${fontSize}px 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif`;
        dockCtx.textAlign = 'center';
        dockCtx.textBaseline = 'middle';
        dockCtx.fillStyle = color;
        dockCtx.fillText(labels[i], cx, h * 0.77, tabW - 4 * dpr);
      }
    }

    // CRITICAL FIX: Upload dockTex strictly on TEXTURE1 (never TEXTURE0!)
    // so lensSceneTex on TEXTURE0 is never overwritten — eliminates the 1-frame black glitch on tab switch!
    glLens.activeTexture(glLens.TEXTURE1);
    glLens.bindTexture(glLens.TEXTURE_2D, dockTex);
    glLens.texImage2D(glLens.TEXTURE_2D, 0, glLens.RGBA, glLens.RGBA, glLens.UNSIGNED_BYTE, dockOffscreen);
  }

  // Render scrolling page text, sliders, and toggles currently near the Top Bar or Bottom Bar
  // onto pageTextTex so Layer 3 (Top Nav & Bottom Dock) genuinely BLURS & REFRACTS them!
  function drawRoundedPill(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.arcTo(x + w, y, x + w, y + rad, rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.arcTo(x + w, y + h, x + w - rad, y + h, rad);
    ctx.lineTo(x + rad, y + h);
    ctx.arcTo(x, y + h, x, y + h - rad, rad);
    ctx.lineTo(x, y + rad);
    ctx.arcTo(x, y, x + rad, y, rad);
    ctx.closePath();
    ctx.fill();
  }

  function syncPageTextTexture() {
    if (!gl || !pageTextTex) return;
    const sTop = Math.round(scrollRoot.scrollTop);
    let ctrlSig = '';
    for (let i = 0; i < sliders.length; i++) ctrlSig += Math.round(sliders[i].value * 100) + ',';
    for (let i = 0; i < toggles.length; i++) ctrlSig += (toggles[i].on ? '1' : '0') + Math.round(toggles[i].pos * 20);
    const accentSig = settings.sliderAccentCSS + '|' + settings.toggleAccentCSS;
    // The submenu's open state is deliberately NOT part of this key: opening or closing the
    // menu must never invalidate (and re-capture) the atlas. That state flip used to swap the
    // captured text set mid-frame, which is what made the title bar and page text glitch/pop.
    const key = width + 'x' + height + ':' + sTop + ':' + ctrlSig + ':' + accentSig;
    if (key === lastPageTextKey) return;

    // Adaptive budget: while the page is in motion, if rebuilding the atlas costs more than
    // the frame can spare, refresh it on alternate frames — invisible through the glass blur.
    const moving = (performance.now() - lastScrollMs) < 140 || scrollPhysics.enabled;
    if (moving && atlasCostEma > 4.5) {
      atlasTick ^= 1;
      if (atlasTick) return;
    }
    const atlasT0 = performance.now();

    lastPageTextKey = key;

    pageTextCtx.clearRect(0, 0, width, height);
    // The capture set is now purely viewport-based and state-free, so it is identical on
    // every frame: nothing enters or leaves the atlas when the menu opens or closes, and the
    // lifted slider / toggle lenses always find their label text in the atlas.
    const vpH = window.innerHeight;
    const vpW = window.innerWidth;

    function inCaptureZone(r) {
      return r.bottom > -48 && r.top < vpH + 48 && r.right > -48 && r.left < vpW + 48;
    }

    function getTextStyle(el) {
      let st = textStyleCache.get(el);
      if (st) return st;
      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize) || 12;
      st = {
        font: cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily,
        color: cs.color || 'rgba(255,255,255,0.95)',
        align: cs.textAlign === 'center' ? 'center' : (cs.textAlign === 'right' ? 'right' : 'left'),
        nowrap: cs.whiteSpace === 'nowrap',
        fontSize: fs,
        lineHeight: parseFloat(cs.lineHeight) || fs * 1.35
      };
      textStyleCache.set(el, st);
      return st;
    }

    function drawTextAccurate(el, r) {
      const cs = getTextStyle(el);
      const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt) return;

      pageTextCtx.font = cs.font;
      pageTextCtx.fillStyle = cs.color;
      const align = cs.align;
      pageTextCtx.textAlign = align;
      const tx = align === 'center' ? r.left + r.width * 0.5 : (align === 'right' ? r.right : r.left);

      const isSingleLine = cs.nowrap || r.height <= cs.fontSize * 1.65;
      if (isSingleLine) {
        pageTextCtx.fillText(txt, tx, r.top, r.width);
        return;
      }

      // Accurate multi-line word wrapping matching DOM layout so refracted text is exact 1:1
      const words = txt.split(' ');
      const lineH = cs.lineHeight;
      let line = '';
      let y = r.top;
      for (let w = 0; w < words.length; w++) {
        const test = line ? line + ' ' + words[w] : words[w];
        if (pageTextCtx.measureText(test).width > r.width + 1 && line) {
          pageTextCtx.fillText(line, tx, y);
          line = words[w];
          y += lineH;
          if (y > r.bottom + 2) break;
        } else {
          line = test;
        }
      }
      if (line && y <= r.bottom + 2) {
        pageTextCtx.fillText(line, tx, y);
      }
    }

    pageTextCtx.save();
    pageTextCtx.scale(dpr, dpr);

    // 1. Scrolling sliders & toggles passing behind Top Bar, Bottom Bar, or Open Submenu
    for (let i = 0; i < sliders.length; i++) {
      const s = sliders[i];
      const tr = s.trackEl.getBoundingClientRect();
      if (!inCaptureZone(tr)) continue;

      pageTextCtx.fillStyle = 'rgba(120, 132, 150, 0.36)';
      drawRoundedPill(pageTextCtx, tr.left, tr.top, tr.width, tr.height, tr.height * 0.5);
      pageTextCtx.fillStyle = settings.sliderAccentCSS;
      drawRoundedPill(pageTextCtx, tr.left, tr.top, Math.max(tr.height, tr.width * s.value), tr.height, tr.height * 0.5);

      if (s.lift < 0.5) {
        const thR = s.thumbEl.getBoundingClientRect();
        pageTextCtx.fillStyle = '#ffffff';
        drawRoundedPill(pageTextCtx, thR.left, thR.top, thR.width, thR.height, thR.height * 0.5);
      }
    }

    for (let i = 0; i < toggles.length; i++) {
      const t = toggles[i];
      const tr = t.el.getBoundingClientRect();
      if (!inCaptureZone(tr)) continue;

      pageTextCtx.fillStyle = t.on ? settings.toggleAccentCSS : 'rgba(120, 132, 150, 0.38)';
      drawRoundedPill(pageTextCtx, tr.left, tr.top, tr.width, tr.height, tr.height * 0.5);

      if (t.lift < 0.5) {
        const kR = t.knobEl.getBoundingClientRect();
        pageTextCtx.fillStyle = '#ffffff';
        drawRoundedPill(pageTextCtx, kR.left, kR.top, kR.width, kR.height, kR.height * 0.5);
      }
    }

    // 2. Tint swatch pills behind Open Submenu or floating bars
    if (!capturedSwatchNodes) capturedSwatchNodes = scrollRoot.querySelectorAll('.tint-swatch');
    const swatchNodes = capturedSwatchNodes;
    for (let i = 0; i < swatchNodes.length; i++) {
      const sw = swatchNodes[i];
      const sr = sw.getBoundingClientRect();
      if (!inCaptureZone(sr)) continue;
      pageTextCtx.fillStyle = sw.classList.contains('active') ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 255, 255, 0.16)';
      drawRoundedPill(pageTextCtx, sr.left, sr.top, sr.width, sr.height, sr.height * 0.5);
    }

    // 3. Scrolling text nodes + Top Nav text (when submenu overlaps Top Nav)
    if (!capturedTextNodes) {
      capturedTextNodes = scrollRoot.querySelectorAll('h1, h2, p, .hero-badge span:last-child, .btn-glass span, .glass-chip span, .control-label, .control-value, .card-desc, .card-hint, .tint-swatch');
    }
    const textNodes = capturedTextNodes;
    pageTextCtx.textBaseline = 'top';

    for (let i = 0; i < textNodes.length; i++) {
      const el = textNodes[i];
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      if (!inCaptureZone(r)) continue;
      drawTextAccurate(el, r);
    }

    // Nav-bar text is deliberately NOT captured. The nav bar is drawn at z-20 and its glass
    // sits at z-15/z-21, so any captured copy would be refracted *under* the real text and
    // double it. Capturing it only while the menu was open is exactly what made the title bar
    // flicker on every open/close — so the atlas now never contains it, and never changes.

    pageTextCtx.restore();

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pageTextTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pageTextCanvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

    atlasCostEma = atlasCostEma * 0.88 + (performance.now() - atlasT0) * 0.12;
  }

  // Blit Top Bar & Bottom Bar pills onto floatingBarsCanvas (z-index 15),
  // and blit the Morphing Submenu pill onto submenuCanvas (z-index 21, above everything!)
  // Copies only the pill's own pixels (it used to blit the whole full-screen canvas
  // three times a frame — one of the biggest per-frame costs in the whole engine).
  // offX / offY + alpha are used for the submenu's directional motion-blur trail.
  function blitPill(ctx, el, radiusPx, offX, offY, alpha) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const dx = (offX || 0) * dpr;
    const dy = (offY || 0) * dpr;
    const x = r.left * dpr;
    const y = r.top * dpr;
    const w = r.width * dpr;
    const h = r.height * dpr;
    const rad = radiusPx !== null
      ? Math.min(radiusPx * dpr, Math.min(w, h) * 0.5)
      : Math.min(w, h) * 0.5;

    const pad = 2 + Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
    const sx = Math.max(0, Math.floor(x - pad));
    const sy = Math.max(0, Math.floor(y - pad));
    const sw = Math.min(width - sx, Math.ceil(w + pad * 2));
    const sh = Math.min(height - sy, Math.ceil(h + pad * 2));
    if (sw <= 0 || sh <= 0) return;

    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(x + rad + dx, y + dy);
    ctx.lineTo(x + w - rad + dx, y + dy);
    ctx.arcTo(x + w + dx, y + dy, x + w + dx, y + rad + dy, rad);
    ctx.lineTo(x + w + dx, y + h - rad + dy);
    ctx.arcTo(x + w + dx, y + h + dy, x + w - rad + dx, y + h + dy, rad);
    ctx.lineTo(x + rad + dx, y + h + dy);
    ctx.arcTo(x + dx, y + h + dy, x + dx, y + h - rad + dy, rad);
    ctx.lineTo(x + dx, y + rad + dy);
    ctx.arcTo(x + dx, y + dy, x + rad + dx, y + dy, rad);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(baseCanvas, sx, sy, sw, sh, sx, sy, sw, sh);
    ctx.restore();
  }

  function blitFloatingBars() {
    floatingBarsCtx.clearRect(0, 0, width, height);
    blitPill(floatingBarsCtx, topNavEl, null);
    blitPill(floatingBarsCtx, dockEl, null);

    submenuCanvasCtx.clearRect(0, 0, width, height);

    // Directional motion-blur trail: ghost copies of the bubble left behind its travel vector
    const mb = submenuState.motionBlur;
    if (mb > 0.02) {
      const steps = 4;
      for (let k = steps; k >= 1; k--) {
        const t = k / steps;
        blitPill(
          submenuCanvasCtx, submenuEl, submenuState.currentRadius,
          submenuState.blurDx * t, submenuState.blurDy * t,
          (0.30 * (1.0 - t) + 0.05) * mb
        );
      }
    }

    blitPill(submenuCanvasCtx, submenuEl, submenuState.currentRadius);
  }

  // =========================================================================
  // 3. GLOBAL OPTICAL SETTINGS, WALLPAPERS, TOAST & GYROSCOPE
  // =========================================================================

  const WALLPAPERS = [
    { name: 'Botanical Sky', short: 'Sky' },
    { name: 'Tahoe Sunset',  short: 'Sunset' },
    { name: 'Neon Aurora',   short: 'Aurora' },
    { name: 'Studio Mesh',   short: 'Studio' },
    { name: 'Ocean Caustics', short: 'Ocean' }
  ];

  const settings = {
    wallpaperIdx: 0,
    refractScale: 1.0,
    blurScale: 1.0,
    depthScale: 0.55,
    specWidth: 1.0,
    aberration: 0.095,
    vibrancy: 1.30,
    globalTintRGB: [1.0, 1.0, 1.0],
    globalTintAlpha: 0.0,
    sliderAccentRGB: [0.04, 0.52, 1.0],
    toggleAccentRGB: [0.20, 0.78, 0.35],
    sliderAccentCSS: '#0a84ff',
    toggleAccentCSS: '#34c759',
    // metaball proximity — universal, tunable
    mergeRange: 18.0,       // px of edge gap at which the bridge starts
    mergeStrength: 24.0,    // px of smooth-min radius at full proximity
    mergeCurve: 1.5,        // >1 = softer onset, <1 = eager
    mergeRequiresPull: true,// only merge while a surface is being dragged / stretched
    gyroEnabled: true,
    gyroStrength: 1.0,
    gyroSmoothing: 0.06,
    gyroManual: null,
    prismOn: 1.0,
    iridescence: 0.0,
    caustics: 0.0,
    grain: 0.0
  };

  function applyAccentTheme(swatchKey, rgb) {
    const rootStyle = document.documentElement.style;
    if (swatchKey === 'clear') {
      settings.sliderAccentRGB = [0.04, 0.52, 1.0];
      settings.toggleAccentRGB = [0.20, 0.78, 0.35];
      settings.sliderAccentCSS = '#0a84ff';
      settings.toggleAccentCSS = '#34c759';
    } else {
      const r = Math.round(rgb[0] * 255);
      const g = Math.round(rgb[1] * 255);
      const b = Math.round(rgb[2] * 255);
      const cssCol = swatchKey === 'obsidian' ? '#475569' : `rgb(${r}, ${g}, ${b})`;
      const glCol = swatchKey === 'obsidian' ? [0.28, 0.33, 0.41] : [rgb[0], rgb[1], rgb[2]];
      settings.sliderAccentRGB = glCol;
      settings.toggleAccentRGB = glCol;
      settings.sliderAccentCSS = cssCol;
      settings.toggleAccentCSS = cssCol;
    }
    rootStyle.setProperty('--lg-accent-blue', settings.sliderAccentCSS);
    rootStyle.setProperty('--lg-accent-green', settings.toggleAccentCSS);
    textStyleCache.clear();
    lastPageTextKey = '';
  }

  function setSliderValue(key, val) {
    for (let i = 0; i < sliders.length; i++) {
      if (sliders[i].key === key) {
        sliders[i].targetValue = Math.max(0, Math.min(1, val));
        break;
      }
    }
  }

  function setToggleValue(key, on) {
    for (let i = 0; i < toggles.length; i++) {
      if (toggles[i].key === key) {
        toggles[i].setOn(on, true);
        break;
      }
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    if (!toastPill || !toastText) return;
    toastText.textContent = msg;
    toastPill.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastPill.classList.remove('show');
    }, 1850);
  }

  const globalState = {
    lightAngle: Math.atan2(0.78, -0.62),
    targetLightAngle: Math.atan2(0.78, -0.62),
    pointerX: window.innerWidth * 0.5,
    pointerY: window.innerHeight * 0.5,
    gyroActive: false,
    gyroRawAngle: Math.atan2(0.78, -0.62),
    gyroListenersAttached: false,
    gyroPermissionRequested: false
  };

  function wrapAngleDelta(delta) {
    let d = delta;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  // gyro lifecycle: idle -> requesting -> active | denied | inactive | unsupported
  const gyroState = { state: 'idle', lastEventMs: 0, watchdog: 0 };

  function setGyroState(next) {
    if (gyroState.state === next) return;
    gyroState.state = next;
    emit('gyro:state', { state: next });
  }

  function setToggleVisual(key, on) {
    const t = findToggle(key);
    if (!t) return;
    t.on = on;
    t.targetPos = on ? 1.0 : 0.0;
    t.el.setAttribute('data-on', on ? 'true' : 'false');
    t.el.setAttribute('aria-checked', on ? 'true' : 'false');
  }

  function attachMotionListeners() {
    if (globalState.gyroListenersAttached) return;
    globalState.gyroListenersAttached = true;

    window.addEventListener('deviceorientation', function (e) {
      if (!settings.gyroEnabled) return;
      if (e.gamma === null || e.beta === null) return;
      const gx = Math.max(-45, Math.min(45, e.gamma)) / 45;
      const gy = Math.max(-45, Math.min(45, e.beta - 35)) / 45;
      const s = settings.gyroStrength;
      globalState.gyroActive = true;
      gyroState.lastEventMs = performance.now();
      if (gyroState.state !== 'active') setGyroState('active');
      globalState.gyroRawAngle = Math.atan2(0.72 + gy * 0.95 * s, -0.58 - gx * 0.95 * s);
      if (settings.gyroSmoothing <= 0.001) globalState.targetLightAngle = globalState.gyroRawAngle;
    }, { passive: true });

    // Android fires absolute orientation; listen to both
    window.addEventListener('deviceorientationabsolute', function (e) {
      if (!settings.gyroEnabled) return;
      if (e.gamma === null || e.beta === null) return;
      const gx = Math.max(-45, Math.min(45, e.gamma)) / 45;
      const gy = Math.max(-45, Math.min(45, e.beta - 35)) / 45;
      const s = settings.gyroStrength;
      globalState.gyroActive = true;
      gyroState.lastEventMs = performance.now();
      if (gyroState.state !== 'active') setGyroState('active');
      globalState.gyroRawAngle = Math.atan2(0.72 + gy * 0.95 * s, -0.58 - gx * 0.95 * s);
      if (settings.gyroSmoothing <= 0.001) globalState.targetLightAngle = globalState.gyroRawAngle;
    }, { passive: true });

    window.addEventListener('devicemotion', function (e) {
      if (!settings.gyroEnabled || globalState.gyroActive) return;
      const acc = e.accelerationIncludingGravity;
      if (!acc || acc.x === null || acc.y === null) return;
      const nx = Math.max(-1, Math.min(1, acc.x / 9.8));
      const ny = Math.max(-1, Math.min(1, acc.y / 9.8));
      const s2 = settings.gyroStrength;
      globalState.gyroActive = true;
      globalState.gyroRawAngle = Math.atan2(0.70 + ny * 0.85 * s2, -0.60 + nx * 0.85 * s2);
      if (settings.gyroSmoothing <= 0.001) globalState.targetLightAngle = globalState.gyroRawAngle;
    }, { passive: true });
  }

  // Always returns a promise: 'granted' | 'denied' | 'already'
  function requestMotionPermissionOnce(force) {
    if (globalState.gyroPermissionRequested && !force) return Promise.resolve('already');
    globalState.gyroPermissionRequested = true;

    return new Promise(function (resolve) {
      try {
        if (typeof DeviceOrientationEvent !== 'undefined' &&
            typeof DeviceOrientationEvent.requestPermission === 'function') {
          DeviceOrientationEvent.requestPermission()
            .then(function (res) {
              if (res === 'granted') {
                attachMotionListeners();
                if (typeof DeviceMotionEvent !== 'undefined' &&
                    typeof DeviceMotionEvent.requestPermission === 'function') {
                  DeviceMotionEvent.requestPermission().catch(function () {});
                }
                resolve('granted');
              } else {
                resolve('denied');
              }
            })
            .catch(function () { resolve('denied'); });
          return;
        }
        // no permission gate (Android, desktop)
        attachMotionListeners();
        resolve('granted');
      } catch (_) {
        resolve('denied');
      }
    });
  }

  // =========================================================================
  // 3B. BOUNCE-MORPHING SUBMENU WITH 2D BLURRED HIGHLIGHTER
  // =========================================================================

  const submenuSlot = document.getElementById('submenu-slot') || stubEl();
  const submenuEl = document.getElementById('submenu-morph') || stubEl();
  const submenuBackdrop = document.getElementById('submenu-backdrop') || stubEl();
  const submenuTriggerIcon = document.getElementById('submenu-trigger-icon') || stubEl();
  const submenuContent = document.getElementById('submenu-content') || stubEl();
  const submenuHighlight = document.getElementById('submenu-2d-highlight') || stubEl();
  const submenuItems = Array.from(document.querySelectorAll('.submenu-item'));

  // ---- cached fixed-bar layout (was re-measured every single frame) ----
  const submenuSlotRect = { cx: 0, cy: 0, w: 26, h: 26, right: 0, top: 0, bottom: 0 };
  const navRectCache = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  const dockRectCache = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  let dockPadCache = 4;

  function refreshLayoutCache() {
    const sR = submenuSlot.getBoundingClientRect();
    submenuSlotRect.cx = sR.left + sR.width * 0.5;
    submenuSlotRect.cy = sR.top + sR.height * 0.5;
    submenuSlotRect.w = sR.width;
    submenuSlotRect.h = sR.height;
    submenuSlotRect.right = sR.right;
    submenuSlotRect.top = sR.top;
    submenuSlotRect.bottom = sR.bottom;

    const nR = topNavEl.getBoundingClientRect();
    navRectCache.left = nR.left; navRectCache.top = nR.top;
    navRectCache.right = nR.right; navRectCache.bottom = nR.bottom;
    navRectCache.width = nR.width; navRectCache.height = nR.height;

    const dR = dockEl.getBoundingClientRect();
    dockRectCache.left = dR.left; dockRectCache.top = dR.top;
    dockRectCache.right = dR.right; dockRectCache.bottom = dR.bottom;
    dockRectCache.width = dR.width; dockRectCache.height = dR.height;
    dockPadCache = parseFloat(getComputedStyle(dockEl).paddingLeft) || 4;

    // Exact natural height of the menu content, so the panel always fits every item
    // (the old hard-coded 206px silently clipped the last row once an item was added).
    let menuH = 0;
    if (submenuContent) {
      const ccs = getComputedStyle(submenuContent);
      const g = parseFloat(ccs.rowGap || ccs.gap) || 0;
      const kids = submenuContent.children;
      menuH = (parseFloat(ccs.paddingTop) || 0) + (parseFloat(ccs.paddingBottom) || 0);
      let counted = 0;
      for (let i = 0; i < kids.length; i++) {
        // the 2D highlighter is absolutely positioned — it must not add to the panel height
        if (kids[i].classList.contains('submenu-2d-highlight')) continue;
        menuH += kids[i].offsetHeight;
        if (counted > 0) menuH += g;
        counted++;
      }
      menuH = Math.ceil(menuH) + 6;
    }
    submenuState.contentH = menuH > 0 ? menuH : 0;

    textStyleCache.clear();
    capturedTextNodes = null;
    capturedNavNodes = null;
    capturedSwatchNodes = null;
    lastPageTextKey = '';
    lastLensTextKey = '';
  }

  // A single expanding ring from the trigger: reads as the bubble's shockwave.
  function spawnRipple(cx, cy) {
    if (!cx && !cy) return;
    const ring = document.createElement('div');
    ring.className = 'lq-ripple';
    const size = Math.min(window.innerWidth, window.innerHeight) * 0.95;
    ring.style.width = size + 'px';
    ring.style.height = size + 'px';
    ring.style.left = cx + 'px';
    ring.style.top = cy + 'px';
    ring.style.transform = 'translate(-50%,-50%) scale(0.1)';
    document.body.appendChild(ring);
    const anim = ring.animate([
      { transform: 'translate(-50%,-50%) scale(0.10)', opacity: 0.55 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }
    ], { duration: 680, easing: 'cubic-bezier(0.16, 0.84, 0.28, 1)' });
    anim.onfinish = function () { ring.remove(); };
  }

  function submenuSmoothstep(a, b, x) {
    const t = Math.max(0.0, Math.min(1.0, (x - a) / (b - a)));
    return t * t * (3.0 - 2.0 * t);
  }

  const submenuState = {
    open: false,
    morph: 0.0,
    morphV: 0.0,
    morphTarget: 0.0,
    currentRadius: 16.0,

    // 2D blurred highlighter spring (pure 2D blur, zero 3D refraction)
    hlY: 6.0,
    hlYV: 0.0,
    hlYTarget: 6.0,
    hlH: 36.0,
    hlOpacity: 0.0,
    hlOpacityTarget: 0.0,
    activeIdx: -1,
    scrubbing: false,
    scrubPointerId: null,

    // burst-bubble motion + motion-blur trail
    contentH: 0,
    prevCx: null,
    prevCy: null,
    motionBlur: 0.0,
    blurDx: 0.0,
    blurDy: 0.0,
    settled: false,
    lastIconBlur: -1,
    lastContentFade: -1
  };

  function setSubmenuOpen(nextOpen) {
    submenuState.open = nextOpen;
    submenuState.morphTarget = nextOpen ? 1.0 : 0.0;
    submenuEl.classList.toggle('is-open', nextOpen);
    submenuEl.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    submenuBackdrop.classList.toggle('open', nextOpen);
    // Reset any stretch offset cleanly when opening
    const subItem = glassItems.find(function (g) { return g.el === submenuEl; });
    if (subItem && nextOpen) {
      subItem.targetOffX = 0;
      subItem.targetOffY = 0;
      subItem.targetStretchX = 0;
      subItem.targetStretchY = 0;
      subItem.pressTarget = 0;
    }
    if (!nextOpen) {
      submenuState.hlOpacityTarget = 0.0;
      submenuState.activeIdx = -1;
      submenuState.scrubbing = false;
      submenuState.scrubPointerId = null;
    }
    // Reset the burst centre tracker so the first frame has zero measured velocity
    submenuState.prevCx = null;
    submenuState.prevCy = null;
    if (nextOpen) spawnRipple(submenuSlotRect.cx || 0, submenuSlotRect.cy || 0);
  }

  function cycleWallpaper() {
    settings.wallpaperIdx = (settings.wallpaperIdx + 1) % WALLPAPERS.length;
    const wp = WALLPAPERS[settings.wallpaperIdx];
    const badge = document.getElementById('menu-wp-badge');
    if (badge) badge.textContent = wp.short;
    showToast('Wallpaper · ' + wp.name);
  }

  function highlightSubmenuItem(idx) {
    if (idx < 0 || idx >= submenuItems.length) {
      submenuState.hlOpacityTarget = 0.0;
      submenuState.activeIdx = -1;
      return;
    }
    const el = submenuItems[idx];
    submenuState.activeIdx = idx;
    submenuState.hlYTarget = el.offsetTop;
    submenuState.hlH = el.offsetHeight || 36;
    submenuState.hlOpacityTarget = 1.0;
  }

  function executeSubmenuAction(action) {
    if (action === 'ui-stack') {
      setSubmenuOpen(false);
      setDialogOpen(true);
      return;
    }
    if (action === 'wallpaper') {
      cycleWallpaper();
    } else if (action === 'preset-crystal') {
      setSliderValue('refract', 0.72);
      setSliderValue('blur', 0.14);
      setSliderValue('depth', 0.65);
      setSliderValue('specwidth', 0.34);
      setSliderValue('aberration', 0.44);
      setSliderValue('tint', 0.0);
      setToggleValue('iridescence', false);
      setToggleValue('caustics', true);
      setToggleValue('grain', false);
      showToast('Preset · Pure Crystal');
    } else if (action === 'preset-frost') {
      setSliderValue('refract', 0.45);
      setSliderValue('blur', 0.88);
      setSliderValue('depth', 0.42);
      setSliderValue('specwidth', 0.58);
      setSliderValue('aberration', 0.25);
      setToggleValue('grain', true);
      setToggleValue('iridescence', false);
      setToggleValue('caustics', false);
      showToast('Preset · Deep Frost');
    } else if (action === 'preset-iridescent') {
      setSliderValue('refract', 0.85);
      setSliderValue('blur', 0.32);
      setSliderValue('depth', 0.82);
      setSliderValue('specwidth', 0.65);
      setSliderValue('aberration', 0.88);
      setToggleValue('prism', true);
      setToggleValue('iridescence', true);
      setToggleValue('caustics', true);
      showToast('Preset · Prism Lab');
    } else if (action === 'reset') {
      setSliderValue('refract', 0.62);
      setSliderValue('blur', 0.50);
      setSliderValue('depth', 0.55);
      setSliderValue('specwidth', 0.42);
      setSliderValue('aberration', 0.48);
      setSliderValue('vibrancy', 0.74);
      setSliderValue('tint', 0.0);
      setToggleValue('gyro', true);
      setToggleValue('prism', true);
      setToggleValue('iridescence', false);
      setToggleValue('caustics', false);
      setToggleValue('grain', false);
      showToast('Optics Reset to iOS 27 Default');
    }
    setSubmenuOpen(false);
  }

  // =========================================================================
  // 3C. LIQUID GLASS DIALOG (full-screen blur backdrop + glass sheet)
  // =========================================================================
  const dialogEl = document.querySelector('[data-liquos-dialog]');
  const dialogBackdropEl = document.querySelector('[data-liquos-dialog-backdrop]');
  let dialogOpen = false;
  let dialogLastFocus = null;
  let dialogAcceptCb = null;
  let dialogScrollLock = 0;

  function lockScroll(lock) {
    if (lock) {
      dialogScrollLock = scrollRoot.scrollTop;
      scrollRoot.style.overflow = 'hidden';
    } else {
      scrollRoot.style.overflow = '';
      scrollRoot.scrollTop = dialogScrollLock;
    }
  }

  function setDialogOpen(next, opts) {
    const open = !!next;
    if (open === dialogOpen) return dialogOpen;
    if (open && (!dialogEl || !dialogBackdropEl)) return false;

    dialogOpen = open;

    if (open) {
      if (submenuState.open) setSubmenuOpen(false);
      dialogLastFocus = document.activeElement;
      dialogAcceptCb = (opts && typeof opts.onAccept === 'function') ? opts.onAccept : null;
      if (opts && typeof opts.title === 'string') {
        const t = dialogEl.querySelector('.lq-dialog-title');
        if (t) t.textContent = opts.title;
      }
      if (opts && typeof opts.message === 'string') {
        const m = dialogEl.querySelector('.lq-dialog-body');
        if (m) m.textContent = opts.message;
      }
      if (opts && typeof opts.acceptText === 'string') {
        const a = dialogEl.querySelector('[data-liquos-dialog-accept]');
        if (a) a.textContent = opts.acceptText;
      }
      if (opts && typeof opts.cancelText === 'string') {
        const c = dialogEl.querySelector('.lq-btn-glass');
        if (c) c.textContent = opts.cancelText;
      }
      lockScroll(true);
      document.documentElement.classList.add('lq-dialog-open');
      dialogAnim.target = 1;
      // Paint frame zero BEFORE the element becomes interactive, otherwise the browser
      // paints the CSS ".open" resting state for one frame and the sheet snaps back.
      dialogAnim.value = 0;
      dialogAnim.vel = 0;
      applyDialogFrame();
      dialogBackdropEl.classList.add('open');
      dialogEl.classList.add('open');
      dialogEl.setAttribute('aria-hidden', 'false');
      // the screen blurs first, the sheet lands 60ms later
      setTimeout(function () {
        const first = dialogEl.querySelector('[data-liquos-dialog-accept]');
        if (first) { try { first.focus({ preventScroll: true }); } catch (_) {} }
      }, 160);
    } else {
      dialogEl.classList.remove('open');
      dialogBackdropEl.classList.remove('open');
      dialogEl.setAttribute('aria-hidden', 'true');
      document.documentElement.classList.remove('lq-dialog-open');
      dialogAnim.target = 0;
      lockScroll(false);
      dialogAcceptCb = null;
      if (dialogLastFocus && dialogLastFocus.focus) {
        try { dialogLastFocus.focus({ preventScroll: true }); } catch (_) {}
      }
      dialogLastFocus = null;
    }

    emit(open ? 'dialog:open' : 'dialog:close', { open: open });
    return dialogOpen;
  }

  function registerDialog() {
    if (!dialogEl || !dialogBackdropEl) return;

    dialogBackdropEl.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      setDialogOpen(false);
    });

    dialogEl.querySelectorAll('[data-liquos-dialog-close]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        setDialogOpen(false);
      });
    });

    dialogEl.querySelectorAll('[data-liquos-dialog-accept]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const cb = dialogAcceptCb;
        emit('dialog:accept', {});
        setDialogOpen(false);
        if (typeof cb === 'function') { try { cb(); } catch (err) { console.error(err); } }
      });
    });

    // Esc closes, Tab stays inside the sheet
    window.addEventListener('keydown', function (e) {
      if (!dialogOpen) return;
      if (e.key === 'Escape') { e.preventDefault(); setDialogOpen(false); return; }
      if (e.key !== 'Tab') return;
      const f = dialogEl.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  // =========================================================================
  // 3D. PHYSICS SCROLL — damped momentum, velocity clamp, rubber-band edges
  // =========================================================================
  const scrollPhysics = {
    enabled: false,
    target: 0,
    current: 0,
    vel: 0,            // px per second, applied to the target while coasting
    dragging: false,
    pointerId: null,
    lastY: 0,
    lastT: 0,
    response: 17.0,    // higher = snappier follow
    friction: 6.4      // higher = shorter glide
  };

  function scrollMax() {
    return Math.max(0, scrollRoot.scrollHeight - scrollRoot.clientHeight);
  }

  // Beyond the ends the target only moves a fraction, then springs back.
  function rubberClamp(v, max) {
    if (v < 0) return v * 0.34;
    if (v > max) return max + (v - max) * 0.34;
    return v;
  }

  function setScrollDamping(on) {
    const next = !!on;
    if (next === scrollPhysics.enabled) return scrollPhysics.enabled;
    scrollPhysics.enabled = next;
    if (next) {
      scrollPhysics.target = scrollRoot.scrollTop;
      scrollPhysics.current = scrollRoot.scrollTop;
      scrollPhysics.vel = 0;
      scrollRoot.classList.add('lq-physics-scroll');
      scrollRoot.style.touchAction = 'none';
    } else {
      scrollPhysics.vel = 0;
      scrollRoot.classList.remove('lq-physics-scroll');
      scrollRoot.style.touchAction = '';
      scrollRoot.scrollTop = scrollPhysics.current;
    }
    lastInteractionMs = performance.now();
    emit('change', { type: 'damping', value: next });
    return scrollPhysics.enabled;
  }

  const dialogAnim = { value: 0, vel: 0, target: 0 };

  function applyDialogFrame() {
    if (!dialogEl || !document.body.classList.contains('liquos-ready')) return;
    const v = dialogAnim.value;
    const scale = 0.72 + 0.28 * v;
    const alpha = Math.max(0, Math.min(1, v * 2.2));
    dialogEl.style.transform = 'translate(-50%, -50%) scale(' + scale.toFixed(4) + ')';
    dialogEl.style.opacity = alpha.toFixed(3);
    dialogEl.style.visibility = v > 0.002 ? 'visible' : 'hidden';
  }

  function stepDialogAlpha(dt) {
    // ONE spring drives the sheet, its glass and its buttons: the material and the text
    // can never drift apart, and the overshoot reads as weight rather than a CSS pop.
    // Underdamped (zeta ~0.56): the sheet springs past its resting size and settles back.
    const h = Math.min(dt, 0.05);
    dialogAnim.vel += ((dialogAnim.target - dialogAnim.value) * 260 - dialogAnim.vel * 18) * h;
    dialogAnim.value += dialogAnim.vel * h;
    if (dialogAnim.value < -0.04) { dialogAnim.value = -0.04; dialogAnim.vel = 0; }
    if (dialogAnim.value > 1.35) { dialogAnim.value = 1.35; dialogAnim.vel *= 0.4; }

    applyDialogFrame();
    const alpha = Math.max(0, Math.min(1, dialogAnim.value * 2.2));

    for (let g = 0; g < overlayGroups.length; g++) {
      const items = overlayGroups[g].items;
      for (let i = 0; i < items.length; i++) {
        items[i].alpha = alpha;
      }
    }
  }

  function stepScrollPhysics(dt) {
    if (!scrollPhysics.enabled) {
      scrollPhysics.current = scrollRoot.scrollTop;
      scrollPhysics.target = scrollRoot.scrollTop;
      return;
    }
    const max = scrollMax();

    if (!scrollPhysics.dragging) {
      // coasting: the fling velocity keeps moving the target and bleeds off
      if (scrollPhysics.vel !== 0) {
        scrollPhysics.target += scrollPhysics.vel * dt;
        scrollPhysics.vel *= Math.exp(-dt * scrollPhysics.friction);
        if (Math.abs(scrollPhysics.vel) < 24) scrollPhysics.vel = 0;
      }
      // past the edges: ease back inside
      if (scrollPhysics.target < 0) {
        scrollPhysics.target += (0 - scrollPhysics.target) * Math.min(1, dt * 9.0);
        scrollPhysics.vel *= Math.exp(-dt * 12.0);
      } else if (scrollPhysics.target > max) {
        scrollPhysics.target += (max - scrollPhysics.target) * Math.min(1, dt * 9.0);
        scrollPhysics.vel *= Math.exp(-dt * 12.0);
      }
    }

    // critically-damped follow: this is the "liquid" weight on every scroll
    const k = 1 - Math.exp(-dt * scrollPhysics.response);
    scrollPhysics.current += (scrollPhysics.target - scrollPhysics.current) * k;
    if (Math.abs(scrollPhysics.target - scrollPhysics.current) < 0.06) {
      scrollPhysics.current = scrollPhysics.target;
    }
    if (Math.abs(scrollRoot.scrollTop - scrollPhysics.current) > 0.01) {
      scrollRoot.scrollTop = scrollPhysics.current;
    }
  }

  function registerScrollPhysics() {
    if (!scrollRoot) return;

    function onWheel(e) {
      if (!scrollPhysics.enabled) return;
      e.preventDefault();
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= scrollRoot.clientHeight;
      scrollPhysics.target = rubberClamp(scrollPhysics.target + d, scrollMax());
      scrollPhysics.vel = 0;
      lastInteractionMs = performance.now();
    }

    function onDown(e) {
      if (!scrollPhysics.enabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, [data-liquos-no-drag]')) return;
      scrollPhysics.dragging = true;
      scrollPhysics.pointerId = e.pointerId;
      scrollPhysics.lastY = e.clientY;
      scrollPhysics.lastT = performance.now();
      scrollPhysics.vel = 0;
      lastInteractionMs = performance.now();
    }

    function onMove(e) {
      if (!scrollPhysics.enabled || !scrollPhysics.dragging) return;
      if (e.pointerId !== scrollPhysics.pointerId) return;
      const now = performance.now();
      const dy = e.clientY - scrollPhysics.lastY;
      const dtm = Math.max(now - scrollPhysics.lastT, 1);
      scrollPhysics.lastY = e.clientY;
      scrollPhysics.lastT = now;
      scrollPhysics.vel = scrollPhysics.vel * 0.72 + (-dy / dtm * 1000) * 0.28;
      scrollPhysics.target = rubberClamp(scrollPhysics.target - dy * 1.1, scrollMax());
      lastInteractionMs = now;
      if (Math.abs(dy) > 2 && e.cancelable) e.preventDefault();
    }

    function onUp(e) {
      if (!scrollPhysics.dragging) return;
      if (e.pointerId !== undefined && e.pointerId !== scrollPhysics.pointerId) return;
      scrollPhysics.dragging = false;
      scrollPhysics.pointerId = null;
      // A violent flick is capped so the page never shoots off.
      scrollPhysics.vel = Math.max(-6800, Math.min(6800, scrollPhysics.vel));
      if (Math.abs(scrollPhysics.vel) < 60) scrollPhysics.vel = 0;
      lastInteractionMs = performance.now();
    }

    scrollRoot.addEventListener('wheel', onWheel, { passive: false });
    scrollRoot.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
  }

  function registerSubmenu() {
    // NOTE: Opening the closed submenu happens ONLY on pointerup (release) inside registerGlassElements
    // when movedDist < 14, so the user can freely stretch the circular menu button without opening it!

    submenuBackdrop.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      if (submenuState.open) setSubmenuOpen(false);
    });

    function itemIndexFromPoint(clientX, clientY) {
      const hit = document.elementFromPoint(clientX, clientY);
      const btn = hit ? hit.closest('.submenu-item') : null;
      return btn ? submenuItems.indexOf(btn) : -1;
    }

    // Finger-scrubbing & touch selection: moving finger through submenu glides the 2D blurred highlighter
    submenuContent.addEventListener('pointerdown', function (e) {
      if (!submenuState.open) return;
      e.stopPropagation();
      submenuState.scrubbing = true;
      submenuState.scrubPointerId = e.pointerId;
      try { submenuContent.setPointerCapture(e.pointerId); } catch (_) {}
      const idx = itemIndexFromPoint(e.clientX, e.clientY);
      if (idx >= 0) highlightSubmenuItem(idx);
    });

    submenuContent.addEventListener('pointermove', function (e) {
      if (!submenuState.open) return;
      const idx = itemIndexFromPoint(e.clientX, e.clientY);
      if (idx >= 0) {
        highlightSubmenuItem(idx);
      } else if (submenuState.scrubbing) {
        submenuState.hlOpacityTarget = 0.0;
        submenuState.activeIdx = -1;
      }
    });

    function endSubmenuScrub(e, isCancel) {
      if (!submenuState.scrubbing) return;
      if (e.pointerId !== undefined && e.pointerId !== submenuState.scrubPointerId) return;
      submenuState.scrubbing = false;
      submenuState.scrubPointerId = null;
      try { submenuContent.releasePointerCapture(e.pointerId); } catch (_) {}
      if (!isCancel) {
        const idx = itemIndexFromPoint(e.clientX, e.clientY);
        if (idx >= 0) {
          executeSubmenuAction(submenuItems[idx].getAttribute('data-menu-action'));
        }
      }
    }

    submenuContent.addEventListener('pointerup', function (e) { endSubmenuScrub(e, false); });
    submenuContent.addEventListener('pointercancel', function (e) { endSubmenuScrub(e, true); });

    submenuContent.addEventListener('pointerleave', function () {
      if (!submenuState.scrubbing) submenuState.hlOpacityTarget = 0.0;
    });

    // Wire Hero Wallpaper button
    const btnWp = document.getElementById('btn-wallpaper');
    if (btnWp) {
      btnWp.addEventListener('click', function () {
        // Only trigger if user tapped (not dragged far to merge)
        const it = glassItems.find(function (g) { return g.el === btnWp; });
        if (!it || it.movedDist < 14) cycleWallpaper();
      });
    }

    // Wire Tint Swatch Buttons (also dynamically updates slider & toggle accent color!)
    const swatches = document.querySelectorAll('.tint-swatch');
    swatches.forEach(function (sw) {
      sw.addEventListener('click', function () {
        swatches.forEach(function (x) { x.classList.remove('active'); });
        sw.classList.add('active');
        const swatchKey = sw.getAttribute('data-swatch');
        const rgb = sw.getAttribute('data-rgb').split(',').map(Number);
        settings.globalTintRGB = rgb;
        applyAccentTheme(swatchKey, rgb);
        if (swatchKey === 'clear') {
          setSliderValue('tint', 0.0);
        } else if (settings.globalTintAlpha < 0.08) {
          setSliderValue('tint', 0.36);
        }
        showToast('Accent & Tint · ' + sw.textContent.trim());
      });
    });
  }

  // =========================================================================
  // 4. GLASS ELEMENTS, HIGHER-FORCE STRETCH & METABALL MERGE GROUPS
  // =========================================================================

  const glassItems = [];
  const renderGroups = []; // Each group is { items: [item, ...], isMergeGroup: bool }

  function parseTint(str) {
    if (!str) return [0, 0, 0, 0];
    const parts = str.split(',').map(Number);
    return parts.length === 4 ? parts : [0, 0, 0, 0];
  }

  const registeredGlass = new WeakSet();
  const overlayGroups = [];
  const overlayBuckets = {};
  let glassPointerBound = false;

  function registerGlassElements() {
    const nodes = document.querySelectorAll('[data-glass]');
    const mergeBuckets = {};
    // Re-seed with groups that already exist so re-registering (Liquos.glass) merges
    // a new surface into its group instead of creating a duplicate.
    for (let g = 0; g < renderGroups.length; g++) {
      const grp = renderGroups[g];
      if (grp.isMergeGroup && grp.name) mergeBuckets[grp.name] = grp;
    }

    nodes.forEach(function (el) {
      if (registeredGlass.has(el)) return;
      registeredGlass.add(el);
      const kind = el.getAttribute('data-glass') || 'button';
      const layer = parseInt(el.getAttribute('data-layer') || '1', 10);
      const noBaseGL = el.getAttribute('data-no-base-gl') === 'true';
      const stretchable = el.getAttribute('data-stretch') === 'true';
      const mergeGroup = el.getAttribute('data-merge-group') || '';
      const tint = parseTint(el.getAttribute('data-tint'));
      const radiusAttr = parseFloat(el.getAttribute('data-radius') || '24');
      const baseBlur = parseFloat(el.getAttribute('data-blur') || '0.35');

      // Only stretchable buttons & chips can move/stretch!
      // Extra horizontal travel for merge-group items so users can pull them to touch & fuse!
      const maxShift = stretchable ? (mergeGroup ? 28.0 : 12.0) : 0.0;
      const maxStretch = stretchable ? (mergeGroup ? 0.18 : 0.14) : 0.0;

      const item = {
        el: el,
        kind: kind,
        layer: layer,
        overlay: layer === 5,
        alpha: layer === 5 ? 0 : 1,
        alphaTarget: layer === 5 ? 1 : 1,
        noBaseGL: noBaseGL,
        stretchable: stretchable,
        mergeGroup: mergeGroup,
        tint: tint,
        radiusAttr: radiusAttr,
        baseBlur: baseBlur,
        maxShift: maxShift,
        maxStretch: maxStretch,
        isPressed: false,
        activePointerId: null,
        downX: 0,
        downY: 0,
        movedDist: 0,
        pointerX: 0,
        pointerY: 0,
        offX: 0,
        offY: 0,
        vx: 0,
        vy: 0,
        targetOffX: 0,
        targetOffY: 0,
        stretchX: 0,
        stretchY: 0,
        stretchVx: 0,
        stretchVy: 0,
        targetStretchX: 0,
        targetStretchY: 0,
        frost: 0,
        frostV: 0,
        frostTarget: 0,
        press: 0,
        pressV: 0,
        pressTarget: 0,
        lastInteractMs: 0,
        cx: 0,
        cy: 0,
        halfW: 1,
        halfH: 1,
        radius: 1,
        visible: false
      };

      el.addEventListener('pointerdown', function (e) {
        requestMotionPermissionOnce();
        // Do not hijack slider/toggle/dock controls inside cards or open submenu items
        if (e.target.closest('.ios-slider-row, .ios-slider, .ios-toggle, .bottom-dock')) return;
        if (item.kind === 'submenu' && submenuState.open) return;

        if (item.stretchable) {
          e.stopPropagation();
          item.isPressed = true;
          item.activePointerId = e.pointerId;
          item.downX = e.clientX;
          item.downY = e.clientY;
          item.movedDist = 0;
          item.pointerX = e.clientX;
          item.pointerY = e.clientY;
          item.pressTarget = 1.0;
          item.frostTarget = 1.0;
          item.lastInteractMs = performance.now();
          try { el.setPointerCapture(e.pointerId); } catch (_) {}
        } else {
          // Fixed cards/bars only receive subtle auto-fading touch frost, zero stretch!
          item.pointerX = e.clientX;
          item.pointerY = e.clientY;
          item.frostTarget = 0.65;
          item.lastInteractMs = performance.now();
        }
      });

      el.addEventListener('pointermove', function (e) {
        item.pointerX = e.clientX;
        item.pointerY = e.clientY;
        if (!item.isPressed && e.pointerType !== 'touch') {
          item.frostTarget = item.stretchable ? 0.85 : 0.45;
          item.lastInteractMs = performance.now();
        }
      });

      el.addEventListener('pointerleave', function () {
        if (!item.isPressed) item.frostTarget = 0.0;
      });

      glassItems.push(item);

      if (!noBaseGL) {
        const isOverlay = layer === 5;
        const groups = isOverlay ? overlayGroups : renderGroups;
        const buckets = isOverlay ? overlayBuckets : mergeBuckets;

        if (mergeGroup) {
          if (!buckets[mergeGroup]) {
            buckets[mergeGroup] = { items: [], isMergeGroup: true, layer: layer, hasSubmenu: false, name: mergeGroup };
            groups.push(buckets[mergeGroup]);
          }
          // data-merge-range / data-merge-strength override the global tuning per group
          const gRange = parseFloat(el.getAttribute('data-merge-range') || '0');
          const gStrength = parseFloat(el.getAttribute('data-merge-strength') || '0');
          if (gRange > 0) buckets[mergeGroup].range = gRange;
          if (gStrength > 0) buckets[mergeGroup].strength = gStrength;
          if (kind === 'submenu') buckets[mergeGroup].hasSubmenu = true;
          if (buckets[mergeGroup].items.length < 3) {
            buckets[mergeGroup].items.push(item);
          }
        } else {
          groups.push({ items: [item], isMergeGroup: false, layer: layer });
        }
      }
    });

    if (glassPointerBound) return;
    glassPointerBound = true;

    window.addEventListener('pointermove', function (e) {
      globalState.pointerX = e.clientX;
      globalState.pointerY = e.clientY;

      for (let i = 0; i < glassItems.length; i++) {
        const item = glassItems[i];
        if (!item.isPressed || item.activePointerId !== e.pointerId) continue;

        const dx = e.clientX - item.downX;
        const dy = e.clientY - item.downY;
        item.movedDist = Math.max(item.movedDist, Math.hypot(dx, dy));
        item.pointerX = e.clientX;
        item.pointerY = e.clientY;
        item.lastInteractMs = performance.now();

        const dist = Math.hypot(dx, dy);
        // Require deliberate pull force past a 10px deadzone before stretching
        const deadzone = 10.0;
        if (dist > deadzone) {
          const eff = dist - deadzone;
          const resistance = item.maxShift * (1.0 - Math.exp(-eff / (item.maxShift * 4.4)));
          const nx = dx / dist;
          const ny = dy / dist;
          item.targetOffX = nx * resistance;
          item.targetOffY = ny * resistance;

          const stretchMag = item.maxStretch * (1.0 - Math.exp(-eff / 125.0));
          item.targetStretchX = nx * stretchMag;
          item.targetStretchY = ny * stretchMag;
        } else {
          item.targetOffX = 0;
          item.targetOffY = 0;
          item.targetStretchX = 0;
          item.targetStretchY = 0;
        }
      }
    }, { passive: true });

    function releaseStretch(e, isCancel) {
      for (let i = 0; i < glassItems.length; i++) {
        const item = glassItems[i];
        if (!item.isPressed) {
          // Ensure fixed cards fade touch frost immediately on finger lift
          if (e.pointerType === 'touch') item.frostTarget = 0.0;
          continue;
        }
        if (e.pointerId !== undefined && item.activePointerId !== e.pointerId) continue;

        item.isPressed = false;
        item.activePointerId = null;
        try { item.el.releasePointerCapture(e.pointerId); } catch (_) {}
        item.targetOffX = 0;
        item.targetOffY = 0;
        item.targetStretchX = 0;
        item.targetStretchY = 0;
        item.pressTarget = 0.0;
        item.frostTarget = 0.0;

        if (!isCancel && item.movedDist < 14) {
          if (item.kind === 'submenu' && !submenuState.open) {
            setSubmenuOpen(true);
          } else if (item.el.getAttribute('data-dialog')) {
            setDialogOpen(true);
          } else {
            const actionMsg = item.el.getAttribute('data-action');
            if (actionMsg) showToast(actionMsg);
          }
        }
      }
    }

    window.addEventListener('pointerup', function (e) { releaseStretch(e, false); });
    window.addEventListener('pointercancel', function (e) { releaseStretch(e, true); });
  }

  // =========================================================================
  // 5. iOS 27 LIFTED-LENS SLIDERS & BETA 2 TOGGLES (WITH BOUNCY VELOCITY STRETCH)
  // =========================================================================

  const sliders = [];
  const toggles = [];

  function registerSliders() {
    const nodes = document.querySelectorAll('.ios-slider');
    nodes.forEach(function (el) {
      const rowEl = el.closest('.ios-slider-row') || el;
      const trackEl = el.querySelector('.ios-slider-track') || el;
      const key = el.getAttribute('data-slider');
      const initVal = parseFloat(el.getAttribute('data-value') || '0.5');
      const fillEl = el.querySelector('.ios-slider-fill');
      const thumbEl = el.querySelector('.ios-slider-thumb');
      const valLabel = document.getElementById('val-' + key);

      const s = {
        el: el,
        rowEl: rowEl,
        trackEl: trackEl,
        key: key,
        fillEl: fillEl,
        thumbEl: thumbEl,
        valLabel: valLabel,
        value: initVal,
        valueV: 0.0,
        targetValue: initVal,
        lift: 0.0,
        liftV: 0.0,
        liftTarget: 0.0,
        stretch: 0.0,
        stretchV: 0.0,
        dragging: false,
        pointerId: null
      };

      function setFromClientX(clientX) {
        const rect = trackEl.getBoundingClientRect();
        const t = Math.max(0.0, Math.min(1.0, (clientX - rect.left) / Math.max(rect.width, 1)));
        s.targetValue = t;
      }

      // Bind to full slider row so overhanging thumb at 0% and 100% is always grabbable
      rowEl.addEventListener('pointerdown', function (e) {
        requestMotionPermissionOnce();
        e.stopPropagation();
        s.dragging = true;
        s.pointerId = e.pointerId;
        s.liftTarget = 1.0;
        try { rowEl.setPointerCapture(e.pointerId); } catch (_) {}
        setFromClientX(e.clientX);
      });

      rowEl.addEventListener('pointermove', function (e) {
        if (!s.dragging || e.pointerId !== s.pointerId) return;
        e.stopPropagation();
        setFromClientX(e.clientX);
      });

      function endSlide(e) {
        if (!s.dragging || (e.pointerId !== undefined && e.pointerId !== s.pointerId)) return;
        s.dragging = false;
        s.pointerId = null;
        s.liftTarget = 0.0;
        try { rowEl.releasePointerCapture(e.pointerId); } catch (_) {}
      }

      rowEl.addEventListener('pointerup', endSlide);
      rowEl.addEventListener('pointercancel', endSlide);

      sliders.push(s);
    });
  }

  function registerToggles() {
    const nodes = document.querySelectorAll('.ios-toggle');
    nodes.forEach(function (el) {
      const key = el.getAttribute('data-toggle');
      const isOn = el.getAttribute('data-on') === 'true';
      const knobEl = el.querySelector('.ios-toggle-knob');

      const t = {
        el: el,
        key: key,
        knobEl: knobEl,
        on: isOn,
        pos: isOn ? 1.0 : 0.0,
        posV: 0.0,
        targetPos: isOn ? 1.0 : 0.0,
        lift: 0.0,
        liftV: 0.0,
        liftTarget: 0.0,
        stretch: 0.0,
        stretchV: 0.0,
        holding: false,
        pointerId: null,
        downX: 0,
        dragged: false,
        tapPulseUntil: 0,
        setOn: null
      };

      function applyToggleValue(nextOn, silent) {
        t.on = nextOn;
        t.targetPos = nextOn ? 1.0 : 0.0;
        el.setAttribute('data-on', nextOn ? 'true' : 'false');
        el.setAttribute('aria-checked', nextOn ? 'true' : 'false');
        if (key === 'gyro') {
          if (silent) {
            settings.gyroEnabled = nextOn;
            if (!nextOn) globalState.gyroActive = false;
          } else if (nextOn) {
            Liquos.gyro.enable().then(function (res) {
              if (res === 'denied') showToast('Motion access denied');
              else if (res === 'inactive' || res === 'unsupported') showToast('No motion sensor here');
            });
          } else {
            Liquos.gyro.disable();
            showToast('Gyro Specular Paused');
          }
        } else if (key === 'prism') {
          settings.prismOn = nextOn ? 1.0 : 0.0;
          if (!silent) showToast('Prismatic Rim ' + (nextOn ? 'On' : 'Off'));
        } else if (key === 'iridescence') {
          settings.iridescence = nextOn ? 1.0 : 0.0;
          if (!silent) showToast('Thin-Film Iridescence ' + (nextOn ? 'On' : 'Off'));
        } else if (key === 'caustics') {
          settings.caustics = nextOn ? 1.0 : 0.0;
          if (!silent) showToast('Liquid Caustics ' + (nextOn ? 'On' : 'Off'));
        } else if (key === 'grain') {
          settings.grain = nextOn ? 1.0 : 0.0;
          if (!silent) showToast('Etched Frost Grain ' + (nextOn ? 'On' : 'Off'));
        } else if (key === 'damping') {
          setScrollDamping(nextOn);
          if (!silent) showToast('Physics Scroll ' + (nextOn ? 'On' : 'Off'));
        }
      }
      t.setOn = applyToggleValue;

      el.addEventListener('pointerdown', function (e) {
        requestMotionPermissionOnce();
        e.stopPropagation();
        t.holding = true;
        t.pointerId = e.pointerId;
        t.downX = e.clientX;
        t.dragged = false;
        t.liftTarget = 1.0;
        el.setPointerCapture(e.pointerId);
      });

      el.addEventListener('pointermove', function (e) {
        if (!t.holding || e.pointerId !== t.pointerId) return;
        e.stopPropagation();
        const dx = e.clientX - t.downX;
        if (Math.abs(dx) > 5) t.dragged = true;
        const rect = el.getBoundingClientRect();
        const frac = Math.max(0.0, Math.min(1.0, (e.clientX - rect.left) / Math.max(rect.width, 1)));
        t.targetPos = frac;
      });

      function endToggle(e) {
        if (!t.holding || (e.pointerId !== undefined && e.pointerId !== t.pointerId)) return;
        t.holding = false;
        t.pointerId = null;
        try { el.releasePointerCapture(e.pointerId); } catch (_) {}

        if (t.dragged) {
          applyToggleValue(t.targetPos >= 0.5);
          t.liftTarget = 0.0;
        } else {
          // Brief snappy liquid-lens expansion pulse even on a quick tap
          applyToggleValue(!t.on);
          t.tapPulseUntil = performance.now() + 170;
        }
      }

      el.addEventListener('pointerup', endToggle);
      el.addEventListener('pointercancel', endToggle);

      toggles.push(t);
    });
  }

  // =========================================================================
  // 6. INSANE PRO BOTTOM TAB BAR LENS SWITCHER (HOLD -> LENS -> SLIDE -> SNAP)
  // =========================================================================

  const dockEl = document.getElementById('bottom-dock') || document.querySelector('[data-liquos-dock]') || stubEl();
  const dockFlatPill = document.getElementById('dock-flat-pill') || stubEl();
  const dockTabEls = Array.from(document.querySelectorAll('.dock-item'));
  const tabTargets = ['sec-home', 'sec-controls', 'sec-optics', 'sec-studio'];

  const dockState = {
    activeIdx: 0,
    holding: false,
    pointerId: null,
    downX: 0,

    // Continuous tab index (0..3) with bouncy spring
    pillPos: 0.0,
    pillPosV: 0.0,
    pillTarget: 0.0,

    // Lens lift spring (0 = flat pill at rest, 1 = enlarged refracting glass lens)
    lift: 0.0,
    liftV: 0.0,
    liftTarget: 0.0,

    // Velocity-driven elastic lens stretch
    stretch: 0.0,
    stretchV: 0.0,

    // Whole tab bar horizontal shift spring when sliding lens
    barShiftX: 0.0,
    barShiftV: 0.0,
    barShiftTarget: 0.0
  };

  function updateDockFlatPillImmediate() {
    if (!dockRectCache.width) refreshLayoutCache();
    if (!dockTabEls.length) return;
    const dRect = dockEl.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(dockEl).paddingLeft) || 4;
    const innerW = Math.max(dRect.width - pad * 2, 1);
    const tabW = innerW / dockTabEls.length;
    dockFlatPill.style.width = tabW.toFixed(2) + 'px';
    dockFlatPill.style.transform = `translate3d(${(dockState.pillPos * tabW).toFixed(2)}px, 0, 0)`;
  }

  function setActiveTab(idx, scrollToSection) {
    dockState.activeIdx = idx;
    dockTabEls.forEach(function (el, i) {
      el.classList.toggle('active', i === idx);
    });
    if (scrollToSection) {
      const sec = document.getElementById(tabTargets[idx]);
      if (sec) {
        const top = Math.max(0, sec.offsetTop - 74);
        scrollRoot.scrollTo({ top: top, behavior: 'smooth' });
      }
    }
  }

  function registerBottomDock() {
    if (!dockTabEls.length) return;

    function getTabFloatFromClientX(clientX) {
      const rect = dockRectCache;
      const pad = dockPadCache;
      const innerW = Math.max(rect.width - pad * 2, 1);
      const tabW = innerW / dockTabEls.length;
      const raw = (clientX - (rect.left + pad) - tabW * 0.5) / Math.max(tabW, 1);
      return Math.max(0.0, Math.min(dockTabEls.length - 1, raw));
    }

    dockEl.addEventListener('pointerdown', function (e) {
      requestMotionPermissionOnce();
      e.stopPropagation();
      dockState.holding = true;
      dockState.pointerId = e.pointerId;
      dockState.downX = e.clientX;
      dockState.liftTarget = 1.0;
      dockEl.setPointerCapture(e.pointerId);

      const f = getTabFloatFromClientX(e.clientX);
      dockState.pillTarget = f;
      setActiveTab(Math.round(f), false);
    });

    dockEl.addEventListener('pointermove', function (e) {
      if (!dockState.holding || e.pointerId !== dockState.pointerId) return;
      e.stopPropagation();
      const f = getTabFloatFromClientX(e.clientX);
      dockState.pillTarget = f;

      const nearest = Math.round(f);
      if (nearest !== dockState.activeIdx) {
        setActiveTab(nearest, false);
      }

      // Shift the whole tab bar subtly in the direction of sliding (rubber-band feel!)
      const dx = e.clientX - dockState.downX;
      const maxBarShift = 10.5;
      dockState.barShiftTarget = Math.sign(dx) * maxBarShift * (1.0 - Math.exp(-Math.abs(dx) / 70.0));
    });

    function endDock(e) {
      if (!dockState.holding || (e.pointerId !== undefined && e.pointerId !== dockState.pointerId)) return;
      dockState.holding = false;
      dockState.pointerId = null;
      dockState.liftTarget = 0.0;
      dockState.barShiftTarget = 0.0;
      try { dockEl.releasePointerCapture(e.pointerId); } catch (_) {}

      // Snap cleanly back into target tab slot & return to flat non-refracting pill
      const finalIdx = Math.max(0, Math.min(dockTabEls.length - 1, Math.round(dockState.pillTarget)));
      dockState.pillTarget = finalIdx;
      setActiveTab(finalIdx, true);
    }

    dockEl.addEventListener('pointerup', endDock);
    dockEl.addEventListener('pointercancel', endDock);
  }

  // =========================================================================
  // 8. SPRING PHYSICS STEP
  // =========================================================================

  // Fixed 1/120s sub-steps: springs behave identically at 60Hz, 120Hz and in a
  // throttled tab, so nothing jitters or runs at a different speed on other displays.
  function stepPhysics(dt, nowMs) {
    let remaining = Math.max(0, Math.min(dt, 0.05));
    let guard = 0;
    while (remaining > 1e-5 && guard < 8) {
      const h = Math.min(1 / 120, remaining);
      stepPhysicsOnce(h, nowMs);
      remaining -= h;
      guard++;
    }
    stepDialogAlpha(Math.min(dt, 0.05));
  }

  function stepPhysicsOnce(dt, nowMs) {
    stepScrollPhysics(dt);
    // 1. Light angle (gyro or smooth pointer parallax)
    if (settings.gyroManual !== null) {
      globalState.targetLightAngle = settings.gyroManual;
    } else if (globalState.gyroActive && settings.gyroEnabled && settings.gyroSmoothing > 0.001) {
      // one-pole smoothing of the raw device angle: silences hand tremor without lag
      const sm = Math.min(1, dt * (1.0 / Math.max(settings.gyroSmoothing, 0.016)));
      globalState.targetLightAngle += wrapAngleDelta(globalState.gyroRawAngle - globalState.targetLightAngle) * sm;
    }
    if (!globalState.gyroActive || !settings.gyroEnabled) {
      const normPx = (globalState.pointerX / Math.max(window.innerWidth, 1) - 0.5) * 0.42;
      const normPy = (globalState.pointerY / Math.max(window.innerHeight, 1) - 0.5) * 0.42;
      const scrollBias = (scrollRoot.scrollTop / Math.max(window.innerHeight, 1)) * 0.22;
      globalState.targetLightAngle = Math.atan2(0.78 + normPy + scrollBias, -0.62 - normPx);
    }
    const angleDelta = wrapAngleDelta(globalState.targetLightAngle - globalState.lightAngle);
    globalState.lightAngle += angleDelta * Math.min(1.0, dt * (globalState.gyroActive ? 5.2 : 6.0));

    // 2. Glass items (selective stretch + auto-fading touch/hover frost)
    for (let i = 0; i < glassItems.length; i++) {
      const item = glassItems[i];
      if (!item.isPressed && item.frostTarget > 0.0 && (nowMs - item.lastInteractMs) > 650) {
        item.frostTarget = 0.0;
      }

      if (item.stretchable) {
        const pStiff = item.isPressed ? 360.0 : 280.0;
        const pDamp  = item.isPressed ? 22.0  : 15.5;
        item.vx += ((item.targetOffX - item.offX) * pStiff - item.vx * pDamp) * dt;
        item.vy += ((item.targetOffY - item.offY) * pStiff - item.vy * pDamp) * dt;
        item.offX += item.vx * dt;
        item.offY += item.vy * dt;

        const sDamp = item.isPressed ? 19.0 : 14.5;
        item.stretchVx += ((item.targetStretchX - item.stretchX) * 320.0 - item.stretchVx * sDamp) * dt;
        item.stretchVy += ((item.targetStretchY - item.stretchY) * 320.0 - item.stretchVy * sDamp) * dt;
        item.stretchX += item.stretchVx * dt;
        item.stretchY += item.stretchVy * dt;
      }

      const fStiff = item.frostTarget > item.frost ? 180.0 : 72.0;
      const fDamp  = item.frostTarget > item.frost ? 21.0  : 15.5;
      item.frostV += ((item.frostTarget - item.frost) * fStiff - item.frostV * fDamp) * dt;
      item.frost = Math.max(0.0, Math.min(1.0, item.frost + item.frostV * dt));

      // Snappy, bouncy tactile press pop while holding
      item.pressV += ((item.pressTarget - item.press) * 340.0 - item.pressV * 16.0) * dt;
      item.press = Math.max(-0.08, Math.min(1.22, item.press + item.pressV * dt));
    }

    // 3. Sliders (bouncy spring tracking + velocity-driven elastic lens stretch)
    for (let i = 0; i < sliders.length; i++) {
      const s = sliders[i];
      const prevVal = s.value;
      s.valueV += ((s.targetValue - s.value) * 380.0 - s.valueV * 21.0) * dt;
      s.value = Math.max(0.0, Math.min(1.0, s.value + s.valueV * dt));
      const vel = (s.value - prevVal) / Math.max(dt, 0.001);

      // Bouncy underdamped spring for lift + velocity-based horizontal stretch
      s.liftV += ((s.liftTarget - s.lift) * 420.0 - s.liftV * 15.5) * dt;
      s.lift = Math.max(0.0, Math.min(1.24, s.lift + s.liftV * dt));

      const targetStretch = Math.max(-0.30, Math.min(0.30, vel * 0.095)) * Math.min(1.0, s.lift);
      s.stretchV += ((targetStretch - s.stretch) * 310.0 - s.stretchV * 13.5) * dt;
      s.stretch = Math.max(-0.34, Math.min(0.34, s.stretch + s.stretchV * dt));

      const pct = (s.value * 100).toFixed(1) + '%';
      s.fillEl.style.width = pct;
      s.thumbEl.style.left = pct;
      // Rapidly hide white DOM thumb as super-clear crystal WebGL lens pops in (zero milky overlap)
      s.thumbEl.style.opacity = Math.max(0, 1.0 - s.lift * 2.4).toFixed(3);
      s.thumbEl.style.transform = `translate(-50%, -50%) scale(${(1.0 + s.lift * 0.30).toFixed(3)})`;
      if (s.valLabel) s.valLabel.textContent = Math.round(s.value * 100) + '%';

      if (s.key === 'refract') {
        settings.refractScale = 0.45 + s.value * 1.15;
      } else if (s.key === 'blur') {
        settings.blurScale = 0.08 + s.value * 1.92;
      } else if (s.key === 'depth') {
        settings.depthScale = s.value;
      } else if (s.key === 'specwidth') {
        settings.specWidth = 0.50 + s.value * 1.45;
      } else if (s.key === 'aberration') {
        settings.aberration = 0.01 + s.value * 0.19;
      } else if (s.key === 'vibrancy') {
        settings.vibrancy = 0.90 + s.value * 0.65;
      } else if (s.key === 'tint') {
        settings.globalTintAlpha = s.value * 0.52;
      }
    }

    // 4. Toggles (iOS 27 Beta 2 expanding + bouncy velocity-stretching lens)
    for (let i = 0; i < toggles.length; i++) {
      const t = toggles[i];
      if (!t.holding && t.tapPulseUntil > 0 && nowMs >= t.tapPulseUntil) {
        t.tapPulseUntil = 0;
        t.liftTarget = 0.0;
      }

      const prevPos = t.pos;
      const pStiff = t.holding ? 310.0 : 350.0;
      const pDamp  = t.holding ? 19.0  : 15.5;
      t.posV += ((t.targetPos - t.pos) * pStiff - t.posV * pDamp) * dt;
      t.pos = Math.max(0.0, Math.min(1.0, t.pos + t.posV * dt));
      const vel = (t.pos - prevPos) / Math.max(dt, 0.001);

      t.liftV += ((t.liftTarget - t.lift) * 420.0 - t.liftV * 15.5) * dt;
      t.lift = Math.max(0.0, Math.min(1.24, t.lift + t.liftV * dt));

      const targetStretch = Math.max(-0.30, Math.min(0.30, vel * 0.07)) * Math.min(1.0, t.lift);
      t.stretchV += ((targetStretch - t.stretch) * 310.0 - t.stretchV * 13.5) * dt;
      t.stretch = Math.max(-0.34, Math.min(0.34, t.stretch + t.stretchV * dt));

      const rect = t.el.getBoundingClientRect();
      const knobW = t.knobEl.offsetWidth || 28;
      const travel = Math.max(rect.width - knobW - 6, 0);
      t.knobEl.style.transform = `translate3d(${(t.pos * travel).toFixed(2)}px, -50%, 0) scale(${(1.0 + t.lift * 0.30).toFixed(3)})`;
      // Rapidly hide opaque white DOM knob so the super-clear iOS 27 Beta 2 lens shows pure track underneath
      t.knobEl.style.opacity = Math.max(0, 1.0 - t.lift * 2.4).toFixed(3);
    }

    // 5. Bottom Tab Bar Lens Switcher (bouncy pop, elastic stretch, refracts dock borders + icons!)
    const prevPill = dockState.pillPos;
    const dStiff = dockState.holding ? 350.0 : 300.0;
    const dDamp  = dockState.holding ? 19.5  : 15.0;
    dockState.pillPosV += ((dockState.pillTarget - dockState.pillPos) * dStiff - dockState.pillPosV * dDamp) * dt;
    dockState.pillPos += dockState.pillPosV * dt;
    const pillVel = (dockState.pillPos - prevPill) / Math.max(dt, 0.001);

    dockState.liftV += ((dockState.liftTarget - dockState.lift) * 390.0 - dockState.liftV * 15.0) * dt;
    dockState.lift = Math.max(0.0, Math.min(1.22, dockState.lift + dockState.liftV * dt));

    const targetDockStretch = Math.max(-0.28, Math.min(0.28, pillVel * 0.042)) * Math.min(1.0, dockState.lift);
    dockState.stretchV += ((targetDockStretch - dockState.stretch) * 300.0 - dockState.stretchV * 13.0) * dt;
    dockState.stretch = Math.max(-0.32, Math.min(0.32, dockState.stretch + dockState.stretchV * dt));

    dockState.barShiftV += ((dockState.barShiftTarget - dockState.barShiftX) * 280.0 - dockState.barShiftV * 15.0) * dt;
    dockState.barShiftX += dockState.barShiftV * dt;

    // Shift whole bottom dock subtly when sliding the lens
    dockEl.style.transform = `translate3d(${dockState.barShiftX.toFixed(2)}px, 0, 0)`;

    const dRect = dockRectCache;
    const pad = dockPadCache;
    const innerW = Math.max(dRect.width - pad * 2, 1);
    const tabW = innerW / Math.max(dockTabEls.length, 1);
    dockFlatPill.style.width = tabW.toFixed(2) + 'px';
    dockFlatPill.style.transform = `translate3d(${(dockState.pillPos * tabW).toFixed(2)}px, 0, 0)`;
    // Flat pill fades out cleanly while the enlarged refracting glass lens is active
    dockFlatPill.style.opacity = Math.max(0, 1.0 - dockState.lift * 2.2).toFixed(3);

    // 6. Bounce-Morphing Submenu Spring (stretches bounce down on open, bounces up cleanly on close!)
    const mStiff = submenuState.open ? 255.0 : 320.0;
    const mDamp  = submenuState.open ? 13.8  : 16.8;
    submenuState.morphV += ((submenuState.morphTarget - submenuState.morph) * mStiff - submenuState.morphV * mDamp) * dt;
    submenuState.morph = Math.max(-0.08, Math.min(1.22, submenuState.morph + submenuState.morphV * dt));

    // 2D Blurred Highlighter Spring inside Submenu
    submenuState.hlYV += ((submenuState.hlYTarget - submenuState.hlY) * 340.0 - submenuState.hlYV * 24.0) * dt;
    submenuState.hlY += submenuState.hlYV * dt;
    submenuState.hlOpacity += (submenuState.hlOpacityTarget - submenuState.hlOpacity) * Math.min(1.0, dt * 18.0);

    const m = Math.max(0.0, submenuState.morph);
    // Elastic stretch impulse tied to morph velocity (the bounce)
    const vStretch = Math.max(-0.14, Math.min(0.18, submenuState.morphV * 0.026));

    const closedW = Math.max(submenuSlotRect.w, 26);
    const closedH = Math.max(submenuSlotRect.h, 26);
    const openW = Math.min(224, Math.max(150, window.innerWidth - 16));
    const contentH = submenuState.contentH || 206;
    const openH = Math.min(Math.max(contentH, 130), Math.max(130, window.innerHeight - 96));

    // Final panel rect: right edge locked under the trigger, growing down-left
    const panelRight = Math.min(window.innerWidth - 8, submenuSlotRect.right);
    const panelCx = panelRight - openW * 0.5;
    const panelCy = submenuSlotRect.top + openH * 0.5;

    // BURST: the bubble's CENTRE flies from the trigger to the panel centre, fast at first
    // (easeOutQuint), while the body springs open behind it. It never reads as a box growing
    // out of a corner — the button itself travels into the middle of the menu and bursts.
    const ePos = 1.0 - Math.pow(1.0 - Math.min(1.0, m), 3.2);
    const curCx = submenuSlotRect.cx + (panelCx - submenuSlotRect.cx) * ePos;
    const curCy = submenuSlotRect.cy + (panelCy - submenuSlotRect.cy) * ePos;

    const eSize = Math.min(1.06, m);
    const curW = Math.max(24, (closedW + (openW - closedW) * eSize) * (1.0 - vStretch * 0.20));
    const curH = Math.max(24, (closedH + (openH - closedH) * eSize) * (1.0 + vStretch * 0.42));
    const curLeft = Math.max(8, Math.min(window.innerWidth - 8 - curW, curCx - curW * 0.5));
    const curTop = Math.max(4, curCy - curH * 0.5);

    // Corners: pill-round for the whole burst, then un-round into the panel shape with a small
    // settle overshoot — the Apple liquid-glass morph.
    const pillR = Math.min(curW, curH) * 0.5;
    const panelR = Math.min(24, pillR);
    const unround = submenuSmoothstep(0.16, 0.90, m);
    const settleOvershoot = Math.sin(Math.min(1.0, unround) * Math.PI) * 3.2;
    const curRadius = Math.max(12, pillR + (panelR - pillR) * unround - settleOvershoot);
    submenuState.currentRadius = curRadius;

    // --- Motion blur, measured from the centre's real velocity ---
    const mdt = Math.max(dt, 0.001);
    if (submenuState.prevCx === null) {
      submenuState.prevCx = curCx;
      submenuState.prevCy = curCy;
    }
    const velX = (curCx - submenuState.prevCx) / mdt;
    const velY = (curCy - submenuState.prevCy) / mdt;
    submenuState.prevCx = curCx;
    submenuState.prevCy = curCy;
    const speed = Math.hypot(velX, velY);
    const mbTarget = Math.min(1.0, Math.max(0.0, (speed - 80.0) / 1500.0));
    submenuState.motionBlur += (mbTarget - submenuState.motionBlur) * Math.min(1.0, mdt * 24.0);
    if (submenuState.motionBlur < 0.01) submenuState.motionBlur = 0.0;
    submenuState.blurDx = Math.max(-16, Math.min(16, -velX * 0.014));
    submenuState.blurDy = Math.max(-16, Math.min(16, -velY * 0.014));

    submenuEl.style.left = curLeft.toFixed(2) + 'px';
    submenuEl.style.top = curTop.toFixed(2) + 'px';
    submenuEl.style.width = curW.toFixed(2) + 'px';
    submenuEl.style.height = curH.toFixed(2) + 'px';
    submenuEl.style.borderRadius = curRadius.toFixed(2) + 'px';

    // Cross-fade trigger dots icon <-> submenu content; content only lands after the burst
    const iconFade = Math.max(0, 1.0 - m * 3.0);
    const contentFade = Math.max(0, Math.min(1, (m - 0.52) / 0.38));
    submenuTriggerIcon.style.opacity = iconFade.toFixed(3);
    submenuTriggerIcon.style.transform = `scale(${(1.0 - (1.0 - iconFade) * 0.35).toFixed(3)})`;

    // The moving trigger icon picks up the same motion blur as the glass body
    const iconBlur = Math.round(submenuState.motionBlur * 3.6 * 10) / 10;
    if (iconBlur !== submenuState.lastIconBlur) {
      submenuState.lastIconBlur = iconBlur;
      submenuTriggerIcon.style.filter = iconBlur > 0.1 ? 'blur(' + iconBlur + 'px)' : 'none';
    }

    submenuContent.style.opacity = contentFade.toFixed(3);
    submenuContent.style.transform = `scale(${(0.94 + 0.06 * contentFade).toFixed(3)})`;

    // Rows arrive one after another, each with its own micro-spring — the Apple cascade.
    if (submenuItems.length && contentFade !== submenuState.lastContentFade) {
      submenuState.lastContentFade = contentFade;
      for (let i = 0; i < submenuItems.length; i++) {
        const local = Math.max(0, Math.min(1, (contentFade - i * 0.055) / 0.62));
        const e = 1 - Math.pow(1 - local, 3);
        const el = submenuItems[i];
        el.style.opacity = e.toFixed(3);
        el.style.transform = 'translate3d(0,' + ((1 - e) * 9).toFixed(2) + 'px,0)';
        el.style.pointerEvents = e > 0.9 ? 'auto' : 'none';
      }
    }

    // Only once the bubble has landed may its items receive taps
    const isSettled = m > 0.9;
    if (isSettled !== submenuState.settled) {
      submenuState.settled = isSettled;
      submenuEl.classList.toggle('is-settled', isSettled);
    }

    submenuHighlight.style.height = submenuState.hlH.toFixed(1) + 'px';
    submenuHighlight.style.transform = `translate3d(0, ${(submenuState.hlY - 6).toFixed(2)}px, 0)`;
    submenuHighlight.style.opacity = (submenuState.hlOpacity * contentFade).toFixed(3);
  }

  // =========================================================================
  // 9. MULTI-PASS WEBGL RENDER LOOP (BASE GLASS + OVERLAY LIFTED LENSES)
  // =========================================================================

  let lastTime = 0, startTime = 0;

  function bindQuad(ctx, prog, buf) {
    const loc = ctx.getAttribLocation(prog, 'aPos');
    ctx.bindBuffer(ctx.ARRAY_BUFFER, buf);
    ctx.enableVertexAttribArray(loc);
    ctx.vertexAttribPointer(loc, 2, ctx.FLOAT, false, 0, 0);
  }

  // Draws the layer-5 overlay groups (dialog sheet, dialog buttons, popovers) into the
  // second GL context, above the blur backdrop and under the dialog's own text.
  function renderOverlayGlass(srcTex, blurTex) {
    let anyVisible = false;
    for (let i = 0; i < overlayGroups.length; i++) {
      for (let k = 0; k < overlayGroups[i].items.length; k++) {
        if (overlayGroups[i].items[k].visible && overlayGroups[i].items[k].alpha > 0.004) { anyVisible = true; break; }
      }
      if (anyVisible) break;
    }
    if (!anyVisible) return;

    glLens.bindFramebuffer(glLens.FRAMEBUFFER, null);
    glLens.viewport(0, 0, width, height);
    glLens.enable(glLens.BLEND);
    glLens.blendFunc(glLens.SRC_ALPHA, glLens.ONE_MINUS_SRC_ALPHA);
    glLens.useProgram(progGlassOver);
    bindQuad(glLens, progGlassOver, lensQuadBuf);

    glLens.activeTexture(glLens.TEXTURE0);
    glLens.bindTexture(glLens.TEXTURE_2D, srcTex);
    glLens.uniform1i(uO.bgTex, 0);

    glLens.activeTexture(glLens.TEXTURE1);
    glLens.bindTexture(glLens.TEXTURE_2D, blurTex);
    glLens.uniform1i(uO.blurTex, 1);

    glLens.uniform2f(uO.resolution, width, height);
    glLens.uniform2f(uO.lightDir, Math.cos(globalState.lightAngle), Math.sin(globalState.lightAngle));
    glLens.uniform1f(uO.refractScale, settings.refractScale);
    glLens.uniform1f(uO.vibrancy, settings.vibrancy);
    glLens.uniform1f(uO.prismOn, settings.prismOn);
    glLens.uniform1f(uO.depthScale, settings.depthScale);
    glLens.uniform1f(uO.specWidth, settings.specWidth);
    glLens.uniform1f(uO.aberration, settings.aberration);
    glLens.uniform1f(uO.iridescence, settings.iridescence);
    glLens.uniform1f(uO.caustics, settings.caustics);
    glLens.uniform1f(uO.grain, settings.grain);
    glLens.uniform4f(uO.globalTint, settings.globalTintRGB[0], settings.globalTintRGB[1], settings.globalTintRGB[2], settings.globalTintAlpha);

    const padPx = 40 * dpr;

    for (let g = 0; g < overlayGroups.length; g++) {
      const group = overlayGroups[g];
      const vis = [];
      for (let k = 0; k < group.items.length; k++) {
        const it = group.items[k];
        if (it.visible && it.alpha > 0.004) vis.push(it);
      }
      if (!vis.length) continue;

      let minX = width, minY = height, maxX = 0, maxY = 0;
      for (let k = 0; k < vis.length; k++) {
        const it = vis[k];
        minX = Math.min(minX, it.cx - it.halfW * 1.25 - padPx);
        minY = Math.min(minY, it.cy - it.halfH * 1.25 - padPx);
        maxX = Math.max(maxX, it.cx + it.halfW * 1.25 + padPx);
        maxY = Math.max(maxY, it.cy + it.halfH * 1.25 + padPx);
      }

      let mergeK = 0.0;
      if (group.isMergeGroup && vis.length > 1) {
        let minGap = 1e9;
        for (let a = 0; a < vis.length; a++) {
          for (let b = a + 1; b < vis.length; b++) {
            const gx = Math.max(0.0, Math.abs(vis[a].cx - vis[b].cx) - (vis[a].halfW + vis[b].halfW));
            const gy = Math.max(0.0, Math.abs(vis[a].cy - vis[b].cy) - (vis[a].halfH + vis[b].halfH));
            const edgeGap = Math.hypot(gx, gy);
            if (edgeGap < minGap) minGap = edgeGap;
          }
        }
        const range = (group.range || settings.mergeRange) * dpr;
        if (minGap < range) {
          const prox = Math.max(0.0, Math.min(1.0, 1.0 - minGap / range));
          mergeK = Math.pow(prox, settings.mergeCurve) * (group.strength || settings.mergeStrength) * dpr;
        }
      }

      glLens.uniform4f(uO.quadRect, Math.max(0, minX), Math.max(0, minY), Math.min(width, maxX), Math.min(height, maxY));
      glLens.uniform1i(uO.count, vis.length);
      glLens.uniform1f(uO.mergeK, mergeK);
      // overlay surfaces are always deep-frosted: they sit over a blurred screen
      glLens.uniform1f(uO.baseBlur, Math.min(0.99, vis[0].baseBlur));
      glLens.uniform1f(uO.alpha, Math.min(vis[0].alpha, 1.0));

      for (let s = 0; s < vis.length && s < 3; s++) {
        const it = vis[s];
        glLens.uniform4f(uO['geo' + s], it.cx, it.cy, it.halfW, it.halfH);
        glLens.uniform4f(uO['param' + s], it.radius, 1.0, 0.0, it.frost);
        glLens.uniform2f(uO['stretch' + s], it.stretchX, -it.stretchY);
        glLens.uniform4f(uO['tint' + s], it.tint[0], it.tint[1], it.tint[2], it.tint[3]);
        glLens.uniform3f(uO['ptr' + s], it.pointerX * dpr, height - it.pointerY * dpr, it.press);
      }

      glLens.drawArrays(glLens.TRIANGLE_STRIP, 0, 4);
    }
  }

  function uploadGroupSlot(idx, item) {
    // Signed axis-aligned stretch vector (Y-up for WebGL) — zero tilting!
    const sX = item.stretchX;
    const sY = -item.stretchY;
    const scale = 1.0 + item.frost * 0.008 + item.press * 0.055;

    gl.uniform4f(uG['geo' + idx], item.cx, item.cy, item.halfW, item.halfH);
    gl.uniform4f(uG['param' + idx], item.radius, scale, 0.0, item.frost);
    gl.uniform2f(uG['stretch' + idx], sX, sY);
    gl.uniform4f(uG['tint' + idx], item.tint[0], item.tint[1], item.tint[2], item.tint[3]);
    gl.uniform3f(uG['ptr' + idx], item.pointerX * dpr, height - item.pointerY * dpr, item.press);
  }

  function drawFrame(now, stepSim) {
    if (!lastTime) {
      lastTime = now;
      startTime = now;
    }
    const dt = Math.max(0.0, Math.min((now - lastTime) / 1000, 0.033));
    if (stepSim) {
      lastTime = now;
      stepPhysics(dt, now);
    }
    const elapsed = (now - startTime) / 1000;

    const scrollNorm = scrollRoot.scrollTop / Math.max(window.innerHeight, 1);
    const lightX = Math.cos(globalState.lightAngle);
    const lightY = Math.sin(globalState.lightAngle);

    const blurTexLoc = gl.getUniformLocation(progBlur, 'uTex');
    const blurTexelLoc = gl.getUniformLocation(progBlur, 'uTexelSize');
    const blurDirLoc = gl.getUniformLocation(progBlur, 'uDirection');
    const blitTexLoc = gl.getUniformLocation(progBlit, 'uTex');

    function runBlur(srcTex) {
      gl.disable(gl.BLEND);
      gl.useProgram(progBlur);
      bindQuad(gl, progBlur, quadBuf);
      gl.viewport(0, 0, blurFboA.w, blurFboA.h);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(blurTexLoc, 0);
      gl.uniform2f(blurTexelLoc, 1.0 / blurFboA.w, 1.0 / blurFboA.h);

      gl.bindFramebuffer(gl.FRAMEBUFFER, blurFboA.fbo);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.uniform2f(blurDirLoc, 2.4, 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.bindFramebuffer(gl.FRAMEBUFFER, blurFboB.fbo);
      gl.bindTexture(gl.TEXTURE_2D, blurFboA.tex);
      gl.uniform2f(blurDirLoc, 0.0, 2.4);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.bindFramebuffer(gl.FRAMEBUFFER, blurFboA.fbo);
      gl.bindTexture(gl.TEXTURE_2D, blurFboB.tex);
      gl.uniform2f(blurDirLoc, 3.2, 0.0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.bindFramebuffer(gl.FRAMEBUFFER, blurFboB.fbo);
      gl.bindTexture(gl.TEXTURE_2D, blurFboA.tex);
      gl.uniform2f(blurDirLoc, 0.0, 3.2);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function blitScene(targetFbo, srcTex) {
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo);
      gl.viewport(0, 0, width, height);
      gl.useProgram(progBlit);
      bindQuad(gl, progBlit, quadBuf);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.uniform1i(blitTexLoc, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // --- Update DOM transforms and bounding rects (1:1 synced with WebGL stretch, ZERO tilt!) ---
    const cssH = window.innerHeight;

    for (let i = 0; i < glassItems.length; i++) {
      const item = glassItems[i];

      // Apply exact matching axis-aligned translation + volume-preserving stretch on DOM & text
      if (item.stretchable) {
        const scale = 1.0 + item.frost * 0.008 + item.press * 0.055;
        const ax = Math.abs(item.stretchX);
        const ay = Math.abs(item.stretchY);
        const sx = scale * (1.0 + ax * 0.95 - ay * 0.24);
        const sy = scale * (1.0 + ay * 0.95 - ax * 0.24);
        item.el.style.transform = `translate3d(${item.offX.toFixed(2)}px, ${item.offY.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      }

      if (item.noBaseGL) continue;

      const rect = item.el.getBoundingClientRect();
      item.visible = rect.width >= 2 && rect.height >= 2 && rect.bottom >= -60 && rect.top <= cssH + 60;
      if (!item.visible) continue;

      // rect already includes the exact current scroll + translate3d position!
      const centerCssX = rect.left + rect.width * 0.5;
      const centerCssY = rect.top + rect.height * 0.5;
      const baseW = item.el.offsetWidth || rect.width;
      const baseH = item.el.offsetHeight || rect.height;

      item.cx = centerCssX * dpr;
      item.cy = height - centerCssY * dpr;
      item.halfW = (baseW * 0.5) * dpr;
      item.halfH = (baseH * 0.5) * dpr;
      item.radius = item.kind === 'submenu'
        ? Math.min(submenuState.currentRadius * dpr, Math.min(item.halfW, item.halfH))
        : Math.min(item.radiusAttr * dpr, Math.min(item.halfW, item.halfH));
    }

    const padPx = 28 * dpr;

    function renderLayer(layerIdx, targetFbo, srcTex, blurTex) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo);
      gl.viewport(0, 0, width, height);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(progGlass);
      bindQuad(gl, progGlass, quadBuf);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.uniform1i(uG.bgTex, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, blurTex);
      gl.uniform1i(uG.blurTex, 1);

      gl.uniform2f(uG.resolution, width, height);
      gl.uniform2f(uG.lightDir, lightX, lightY);
      gl.uniform1f(uG.refractScale, settings.refractScale);
      gl.uniform1f(uG.vibrancy, settings.vibrancy);
      gl.uniform1f(uG.prismOn, settings.prismOn);
      gl.uniform1f(uG.depthScale, settings.depthScale);
      gl.uniform1f(uG.specWidth, settings.specWidth);
      gl.uniform1f(uG.aberration, settings.aberration);
      gl.uniform1f(uG.iridescence, settings.iridescence);
      gl.uniform1f(uG.caustics, settings.caustics);
      gl.uniform1f(uG.grain, settings.grain);
      gl.uniform4f(uG.globalTint, settings.globalTintRGB[0], settings.globalTintRGB[1], settings.globalTintRGB[2], settings.globalTintAlpha);

      for (let g = 0; g < renderGroups.length; g++) {
        const group = renderGroups[g];
        if (group.layer !== layerIdx) continue;

        const vis = [];
        for (let k = 0; k < group.items.length; k++) {
          if (group.items[k].visible) vis.push(group.items[k]);
        }
        if (vis.length === 0) continue;

        // The OPEN menu panel is no longer a bubble: draw it on its own (own tint + blur)
        // instead of sharing a metaball group with the nav CTA that it now covers.
        const sets = (group.hasSubmenu && submenuState.morph > 0.04)
          ? vis.map(function (v) { return [v]; })
          : [vis];

        for (let sI = 0; sI < sets.length; sI++) {
          const set = sets[sI];
          if (set.length === 0) continue;

          // Compute tight union quad + proximity-gated metaball mergeK!
          let minX = width, minY = height, maxX = 0, maxY = 0;
          let mergeK = 0.0;

          for (let k = 0; k < set.length; k++) {
            const it = set[k];
            minX = Math.min(minX, it.cx - it.halfW * 1.25 - padPx);
            minY = Math.min(minY, it.cy - it.halfH * 1.25 - padPx);
            maxX = Math.max(maxX, it.cx + it.halfW * 1.25 + padPx);
            maxY = Math.max(maxY, it.cy + it.halfH * 1.25 + padPx);
          }

          // Proximity-gated metaball merge. Distance is the RADIAL nearest-edge gap, so shapes
          // fuse from any direction (side by side, stacked, diagonal) instead of only along
          // one axis — and a stretch impulse alone is enough to start the neck.
          if (group.isMergeGroup && set.length > 1) {
            let minGap = 1e9;
            let anyStretched = false;
            for (let a = 0; a < set.length; a++) {
              if (Math.hypot(set[a].offX, set[a].offY) > 1.6) anyStretched = true;
              if (Math.abs(set[a].stretchX) + Math.abs(set[a].stretchY) > 0.012) anyStretched = true;
              for (let b = a + 1; b < set.length; b++) {
                const gx = Math.max(0.0, Math.abs(set[a].cx - set[b].cx) - (set[a].halfW + set[b].halfW));
                const gy = Math.max(0.0, Math.abs(set[a].cy - set[b].cy) - (set[a].halfH + set[b].halfH));
                const edgeGap = Math.hypot(gx, gy);
                if (edgeGap < minGap) minGap = edgeGap;
              }
            }
            // The nav pair starts only ~7px apart, so it gets a tighter, snappier window
            const baseRange = group.range || (group.hasSubmenu ? settings.mergeRange * 0.5 : settings.mergeRange);
            const range = baseRange * dpr;
            const strength = (group.strength || settings.mergeStrength) * dpr;
            if ((anyStretched || !settings.mergeRequiresPull) && minGap < range) {
              const prox = Math.max(0.0, Math.min(1.0, 1.0 - minGap / range));
              mergeK = Math.pow(prox, settings.mergeCurve) * strength;
            }
          }

          gl.uniform4f(uG.quadRect, Math.max(0, minX), Math.max(0, minY), Math.min(width, maxX), Math.min(height, maxY));
          gl.uniform1i(uG.count, set.length);
          gl.uniform1f(uG.mergeK, mergeK);
          // The menu frosts up as it bursts open (crisp bubble -> deep frosted panel), so the
          // page text it now refracts reads as soft light behind glass instead of sharp bleed.
          let baseBlurV = set[0].baseBlur * settings.blurScale;
          if (set[0].kind === 'submenu') {
            baseBlurV = (0.30 + 0.50 * Math.min(1.0, Math.max(0.0, submenuState.morph))) * settings.blurScale;
          }
          gl.uniform1f(uG.baseBlur, Math.min(0.86, baseBlurV));
          gl.uniform1f(uG.alpha, 1.0);

          uploadGroupSlot(0, set[0]);
          if (set.length > 1) uploadGroupSlot(1, set[1]);
          if (set.length > 2) uploadGroupSlot(2, set[2]);

          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }
    }

    // --- LAYER 0: Wallpaper -> bgFbo ---
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bgFbo.fbo);
    gl.viewport(0, 0, bgFbo.w, bgFbo.h);
    gl.useProgram(progBg);
    bindQuad(gl, progBg, quadBuf);
    gl.uniform2f(gl.getUniformLocation(progBg, 'uResolution'), bgFbo.w, bgFbo.h);
    gl.uniform1f(gl.getUniformLocation(progBg, 'uTime'), elapsed);
    gl.uniform1f(gl.getUniformLocation(progBg, 'uScroll'), scrollNorm);
    gl.uniform1i(gl.getUniformLocation(progBg, 'uWallpaper'), settings.wallpaperIdx);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // --- LAYER 1: Scrollable Cards & Hero Pill (refracts Wallpaper) -> sceneFboA ---
    runBlur(bgFbo.tex);
    blitScene(sceneFboA.fbo, bgFbo.tex);
    renderLayer(1, sceneFboA.fbo, bgFbo.tex, blurFboB.tex);

    // --- LAYER 2: Interactive Buttons & Chips on Cards (refracts Layer 1 Cards!) -> sceneFboB ---
    runBlur(sceneFboA.tex);
    blitScene(sceneFboB.fbo, sceneFboA.tex);
    renderLayer(2, sceneFboB.fbo, sceneFboA.tex, blurFboB.tex);

    // --- LAYER 2.5: Composite scrolling page text & controls ONLY into offscreen bgFbo (NEVER blitted to screen!) ---
    syncPageTextTexture();
    blitScene(bgFbo.fbo, sceneFboB.tex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bgFbo.fbo);
    gl.viewport(0, 0, width, height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(progBlit);
    bindQuad(gl, progBlit, quadBuf);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pageTextTex);
    gl.uniform1i(blitTexLoc, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // --- LAYER 3: Floating Top Nav & Bottom Dock (strictly above scrolling page, refracts bgFbo + text!) -> sceneFboA ---
    runBlur(bgFbo.tex);
    blitScene(sceneFboA.fbo, sceneFboB.tex);
    renderLayer(3, sceneFboA.fbo, bgFbo.tex, blurFboB.tex);

    // --- LAYER 4: Floating Bar Controls & Top-Most Morphing Submenu ---
    // Blit clean text-free sceneFboA to screen, then composite pageTextTex over sceneFboA into bgFbo
    // so the open submenu genuinely refracts & blurs ALL page text, cards, sliders, toggles & top bar behind it!
    blitScene(null, sceneFboA.tex);

    blitScene(bgFbo.fbo, sceneFboA.tex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, bgFbo.fbo);
    gl.viewport(0, 0, width, height);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(progBlit);
    bindQuad(gl, progBlit, quadBuf);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, pageTextTex);
    gl.uniform1i(blitTexLoc, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    runBlur(bgFbo.tex);
    renderLayer(4, null, bgFbo.tex, blurFboB.tex);

    // Mirror rendered Top Bar & Bottom Bar pills (z-index 15) and Submenu pill (z-index 21)
    blitFloatingBars();

    // --- OVERLAY PASS 5: Lifted Magnifying Lenses (Sliders, Toggles & Tab Bar) ---
    let anyLens = dockState.lift > 0.005;
    for (let i = 0; i < sliders.length && !anyLens; i++) {
      if (sliders[i].lift > 0.005) anyLens = true;
    }
    for (let i = 0; i < toggles.length && !anyLens; i++) {
      if (toggles[i].lift > 0.005) anyLens = true;
    }

    let anyOverlay = false;
    for (let i = 0; i < overlayGroups.length && !anyOverlay; i++) {
      for (let k = 0; k < overlayGroups[i].items.length; k++) {
        const it = overlayGroups[i].items[k];
        if (it.visible && it.alpha > 0.004) { anyOverlay = true; break; }
      }
    }
    if (anyOverlay) document.body.classList.add('lq-overlay-live');
    else document.body.classList.remove('lq-overlay-live');

    glLens.bindFramebuffer(glLens.FRAMEBUFFER, null);
    glLens.viewport(0, 0, width, height);
    glLens.clearColor(0.0, 0.0, 0.0, 0.0);
    glLens.clear(glLens.COLOR_BUFFER_BIT);

    if (anyLens || anyOverlay) {
      // Stream the EXACT live composited 4-layer baseCanvas into lensSceneTex
      // so toggles, sliders, and the bottom tab bar lens refract the REAL scene behind them!
      glLens.activeTexture(glLens.TEXTURE0);
      glLens.bindTexture(glLens.TEXTURE_2D, lensSceneTex);
      glLens.pixelStorei(glLens.UNPACK_FLIP_Y_WEBGL, true);
      glLens.texImage2D(glLens.TEXTURE_2D, 0, glLens.RGBA, glLens.RGBA, glLens.UNSIGNED_BYTE, baseCanvas);
      glLens.pixelStorei(glLens.UNPACK_FLIP_Y_WEBGL, false);

      // Page-text atlas for the lens (only re-uploaded when the atlas itself changed)
      glLens.activeTexture(glLens.TEXTURE2);
      glLens.bindTexture(glLens.TEXTURE_2D, lensTextTex);
      if (lastLensTextKey !== lastPageTextKey) {
        glLens.pixelStorei(glLens.UNPACK_FLIP_Y_WEBGL, true);
        glLens.texImage2D(glLens.TEXTURE_2D, 0, glLens.RGBA, glLens.RGBA, glLens.UNSIGNED_BYTE, pageTextCanvas);
        glLens.pixelStorei(glLens.UNPACK_FLIP_Y_WEBGL, false);
        lastLensTextKey = lastPageTextKey;
      }

      // A quarter-resolution copy of the scene gives the overlay glass a cheap, creamy frost
      if (anyOverlay) {
        overBlurCtx.filter = 'blur(7px)';
        overBlurCtx.drawImage(baseCanvas, 0, 0, overBlurCanvas.width, overBlurCanvas.height);
        overBlurCtx.filter = 'none';
        // Exposure reduction INSIDE the glass: the sheet refracts the same dimmed scene the
        // backdrop shows, so it darkens with the screen instead of glowing over it.
        overBlurCtx.fillStyle = 'rgba(4, 8, 18, 0.52)';
        overBlurCtx.fillRect(0, 0, overBlurCanvas.width, overBlurCanvas.height);
        glLens.activeTexture(glLens.TEXTURE3);
        glLens.bindTexture(glLens.TEXTURE_2D, overBlurTex);
        glLens.pixelStorei(glLens.UNPACK_FLIP_Y_WEBGL, true);
        glLens.texImage2D(glLens.TEXTURE_2D, 0, glLens.RGBA, glLens.RGBA, glLens.UNSIGNED_BYTE, overBlurCanvas);
        glLens.pixelStorei(glLens.UNPACK_FLIP_Y_WEBGL, false);
      }

      // Draw lifted optical glass lenses onto transparent overlay canvas (premultiplied alpha)
      glLens.bindFramebuffer(glLens.FRAMEBUFFER, null);
      glLens.viewport(0, 0, width, height);
      glLens.enable(glLens.BLEND);
      glLens.blendFunc(glLens.ONE, glLens.ONE_MINUS_SRC_ALPHA);
      glLens.useProgram(progLens);
      bindQuad(glLens, progLens, lensQuadBuf);

      glLens.activeTexture(glLens.TEXTURE0);
      glLens.bindTexture(glLens.TEXTURE_2D, lensSceneTex);
      glLens.uniform1i(uL.bgTex, 0);
      glLens.uniform1i(uL.textTex, 2);

      glLens.activeTexture(glLens.TEXTURE1);
      glLens.bindTexture(glLens.TEXTURE_2D, dockTex);
      glLens.uniform1i(uL.dockTex, 1);

      glLens.uniform2f(uL.resolution, width, height);
      glLens.uniform2f(uL.lightDir, lightX, lightY);
      glLens.uniform1f(uL.prismOn, settings.prismOn);
      glLens.uniform3f(uL.sliderAccent, settings.sliderAccentRGB[0], settings.sliderAccentRGB[1], settings.sliderAccentRGB[2]);
      glLens.uniform3f(uL.toggleAccent, settings.toggleAccentRGB[0], settings.toggleAccentRGB[1], settings.toggleAccentRGB[2]);

      const lensPad = 24 * dpr;

      // 1. Lifted Slider Lenses (Crystal clear, velocity-stretching, refracts blue/gray track!)
      for (let i = 0; i < sliders.length; i++) {
        const s = sliders[i];
        if (s.lift <= 0.005) continue;
        const tRect = s.el.querySelector('.ios-slider-track').getBoundingClientRect();
        const thW = s.thumbEl.offsetWidth || 32;
        const thH = s.thumbEl.offsetHeight || 20;

        const cx = (tRect.left + tRect.width * s.value) * dpr;
        const cy = height - (tRect.top + tRect.height * 0.5) * dpr;
        const halfW = (thW * 0.5) * (1.0 + s.lift * 0.42) * dpr;
        const halfH = (thH * 0.5) * (1.0 + s.lift * 0.48) * dpr;
        const stretchPad = Math.abs(s.stretch) * halfW * 1.4;

        glLens.uniform4f(uL.quadRect, cx - halfW - stretchPad - lensPad, cy - halfH - lensPad, cx + halfW + stretchPad + lensPad, cy + halfH + lensPad);
        glLens.uniform2f(uL.center, cx, cy);
        glLens.uniform2f(uL.halfSize, halfW, halfH);
        glLens.uniform1f(uL.radius, halfH);
        glLens.uniform1f(uL.lift, Math.min(1.0, s.lift));
        glLens.uniform1f(uL.stretch, s.stretch);
        glLens.uniform1i(uL.mode, 1);
        glLens.uniform4f(uL.trackGeo, tRect.left * dpr, cy, tRect.right * dpr, (tRect.height * 0.5) * dpr);
        glLens.uniform1f(uL.trackVal, cx);
        glLens.uniform4f(uL.dockRect, 0, 0, 1, 1);
        glLens.drawArrays(glLens.TRIANGLE_STRIP, 0, 4);
      }

      // 2. Lifted Toggle Lenses (iOS 27 Beta 2: enlarges noticeably past full toggle track & refracts cleanly!)
      for (let i = 0; i < toggles.length; i++) {
        const t = toggles[i];
        if (t.lift <= 0.005) continue;
        const r = t.el.getBoundingClientRect();
        const kW = t.knobEl.offsetWidth || 28;
        const travel = Math.max(r.width - kW - 6, 0);

        const cx = (r.left + 3 + kW * 0.5 + t.pos * travel) * dpr;
        const cy = height - (r.top + r.height * 0.5) * dpr;
        // Enlarge generously wider & taller than the entire toggle track (true iOS 27 Beta 2 look)
        const halfW = (kW * 0.5) * (1.0 + t.lift * 0.58) * dpr;
        const halfH = (r.height * 0.5) * (1.0 + t.lift * 0.44) * dpr;
        const stretchPad = Math.abs(t.stretch) * halfW * 1.5;

        glLens.uniform4f(uL.quadRect, cx - halfW - stretchPad - lensPad, cy - halfH - lensPad, cx + halfW + stretchPad + lensPad, cy + halfH + lensPad);
        glLens.uniform2f(uL.center, cx, cy);
        glLens.uniform2f(uL.halfSize, halfW, halfH);
        glLens.uniform1f(uL.radius, halfH);
        glLens.uniform1f(uL.lift, Math.min(1.0, t.lift));
        glLens.uniform1f(uL.stretch, t.stretch);
        glLens.uniform1i(uL.mode, 2);
        glLens.uniform4f(uL.trackGeo, r.left * dpr, cy, r.right * dpr, (r.height * 0.5) * dpr);
        glLens.uniform1f(uL.trackVal, t.on ? 1.0 : 0.0);
        glLens.uniform4f(uL.dockRect, 0, 0, 1, 1);
        glLens.drawArrays(glLens.TRIANGLE_STRIP, 0, 4);
      }

      // 3. Lifted Bottom Tab Bar Magnifying Lens (Overhangs dock cleanly so top & bottom borders visibly refract!)
      if (dockState.lift > 0.005) {
        syncDockTexture(dockState.activeIdx);
        const dR = dockRectCache;
        const pad = dockPadCache;
        const innerW = Math.max(dR.width - pad * 2, 1);
        const tabW = innerW / dockTabEls.length;

        const cx = (dR.left + pad + (dockState.pillPos + 0.5) * tabW) * dpr;
        const cy = height - (dR.top + dR.height * 0.5) * dpr;
        const halfW = (tabW * 0.5) * (1.0 + dockState.lift * 0.34) * dpr;
        const halfH = (dR.height * 0.5) * (1.0 + dockState.lift * 0.36) * dpr;
        const stretchPad = Math.abs(dockState.stretch) * halfW * 1.5;

        glLens.uniform4f(uL.quadRect, cx - halfW - stretchPad - lensPad, cy - halfH - lensPad, cx + halfW + stretchPad + lensPad, cy + halfH + lensPad);
        glLens.uniform2f(uL.center, cx, cy);
        glLens.uniform2f(uL.halfSize, halfW, halfH);
        glLens.uniform1f(uL.radius, halfH);
        glLens.uniform1f(uL.lift, Math.min(1.0, dockState.lift));
        glLens.uniform1f(uL.stretch, dockState.stretch);
        glLens.uniform1i(uL.mode, 3);
        glLens.uniform4f(uL.trackGeo, 0, 0, 0, 0);
        glLens.uniform1f(uL.trackVal, 0);
        glLens.uniform4f(uL.dockRect, dR.left * dpr, height - dR.bottom * dpr, dR.right * dpr, height - dR.top * dpr);
        glLens.drawArrays(glLens.TRIANGLE_STRIP, 0, 4);
      }

      // Overlay glass (dialog sheet + its buttons, popovers) on top of everything
      if (anyOverlay) renderOverlayGlass(lensSceneTex, overBlurTex);
    }
  }

  let lastDrawMs = 0;
  let idleFpsCap = 24;

  // One render per frame, never two: the scroll listener and the rAF loop both want to
  // draw, and running the whole 4-pass pipeline twice per frame was the scroll jank.
  function drawOnce(now, stepSim) {
    if (now - lastDrawMs < 6) return;
    lastDrawMs = now;
    drawFrame(now, stepSim);
  }

  function isInteracting(now) {
    if (scrollPhysics.enabled) {
      if (Math.abs(scrollPhysics.target - scrollPhysics.current) > 0.4) return true;
      if (scrollPhysics.dragging) return true;
    }
    if (submenuState.morph > 0.001 || submenuState.motionBlur > 0.02) return true;
    if (dockState.lift > 0.005) return true;
    for (let i = 0; i < sliders.length; i++) if (sliders[i].lift > 0.005) return true;
    for (let i = 0; i < toggles.length; i++) if (toggles[i].lift > 0.005) return true;
    for (let i = 0; i < glassItems.length; i++) {
      if (glassItems[i].press > 0.005 || glassItems[i].frost > 0.005) return true;
      if (Math.abs(glassItems[i].offX) + Math.abs(glassItems[i].offY) > 0.2) return true;
    }
    if (dialogOpen) return true;
    if (now - lastInteractionMs < 700) return true;
    return false;
  }

  function render(now) {
    if (!running) return;
    requestAnimationFrame(render);
    // Battery governor: once nothing is moving, the slow wallpaper drift only needs ~24fps.
    if (idleFpsCap > 0 && !isInteracting(now)) {
      if (now - lastDrawMs < (1000 / idleFpsCap) - 2) return;
    }
    drawOnce(now, true);
  }

  // =========================================================================
  // 10. INITIALIZATION
  // =========================================================================

  function init() {
    try {
      gl = baseCanvas.getContext('webgl', {
        antialias: true, alpha: false, premultipliedAlpha: false,
        preserveDrawingBuffer: true, powerPreference: 'high-performance'
      }) || baseCanvas.getContext('experimental-webgl');

      glLens = lensCanvas.getContext('webgl', {
        antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance'
      }) || lensCanvas.getContext('experimental-webgl');

      if (!gl || !glLens) {
        if (fallbackNotice) fallbackNotice.style.display = 'flex';
        return;
      }

      // Create texture for live scrolling page text so Top Bar & Bottom Bar blur & refract real text
      pageTextTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, pageTextTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));

      // Create texture for live 4-layer scene streaming from baseCanvas into glLens
      lensSceneTex = glLens.createTexture();
      glLens.bindTexture(glLens.TEXTURE_2D, lensSceneTex);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_MIN_FILTER, glLens.LINEAR);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_MAG_FILTER, glLens.LINEAR);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_WRAP_S, glLens.CLAMP_TO_EDGE);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_WRAP_T, glLens.CLAMP_TO_EDGE);
      glLens.texImage2D(glLens.TEXTURE_2D, 0, glLens.RGBA, 1, 1, 0, glLens.RGBA, glLens.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

      // Create texture for live bottom tab bar icons/text refraction
      dockTex = glLens.createTexture();
      glLens.bindTexture(glLens.TEXTURE_2D, dockTex);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_MIN_FILTER, glLens.LINEAR);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_MAG_FILTER, glLens.LINEAR);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_WRAP_S, glLens.CLAMP_TO_EDGE);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_WRAP_T, glLens.CLAMP_TO_EDGE);
      glLens.texImage2D(glLens.TEXTURE_2D, 0, glLens.RGBA, 1, 1, 0, glLens.RGBA, glLens.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));

      // Lens-side page-text atlas (separate GL context, so it needs its own texture)
      // Quarter-res frosted source + the glass program for the overlay pass
      overBlurCanvas = document.createElement('canvas');
      overBlurCanvas.width = Math.max(1, Math.floor(width / 4));
      overBlurCanvas.height = Math.max(1, Math.floor(height / 4));
      overBlurCtx = overBlurCanvas.getContext('2d');

      overBlurTex = glLens.createTexture();
      glLens.bindTexture(glLens.TEXTURE_2D, overBlurTex);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_MIN_FILTER, glLens.LINEAR);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_MAG_FILTER, glLens.LINEAR);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_WRAP_S, glLens.CLAMP_TO_EDGE);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_WRAP_T, glLens.CLAMP_TO_EDGE);
      glLens.texImage2D(glLens.TEXTURE_2D, 0, glLens.RGBA, 1, 1, 0, glLens.RGBA, glLens.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

      lensTextTex = glLens.createTexture();
      glLens.bindTexture(glLens.TEXTURE_2D, lensTextTex);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_MIN_FILTER, glLens.LINEAR);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_MAG_FILTER, glLens.LINEAR);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_WRAP_S, glLens.CLAMP_TO_EDGE);
      glLens.texParameteri(glLens.TEXTURE_2D, glLens.TEXTURE_WRAP_T, glLens.CLAMP_TO_EDGE);
      glLens.texImage2D(glLens.TEXTURE_2D, 0, glLens.RGBA, 1, 1, 0, glLens.RGBA, glLens.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));

      progBg    = createProgram(gl, FULLSCREEN_VERT_SRC, BG_FRAG_SRC);
      progBlur  = createProgram(gl, FULLSCREEN_VERT_SRC, BLUR_FRAG_SRC);
      progBlit  = createProgram(gl, FULLSCREEN_VERT_SRC, BLIT_FRAG_SRC);
      progGlass = createProgram(gl, QUAD_VERT_SRC, GLASS_GROUP_FRAG_SRC);

      progLens  = createProgram(glLens, QUAD_VERT_SRC, LENS_FRAG_SRC);
      progGlassOver = createProgram(glLens, QUAD_VERT_SRC, GLASS_GROUP_FRAG_SRC);

      uG = {
        bgTex:        gl.getUniformLocation(progGlass, 'uBgTex'),
        blurTex:      gl.getUniformLocation(progGlass, 'uBlurTex'),
        resolution:   gl.getUniformLocation(progGlass, 'uResolution'),
        quadRect:     gl.getUniformLocation(progGlass, 'uQuadRect'),
        lightDir:     gl.getUniformLocation(progGlass, 'uLightDir'),
        refractScale: gl.getUniformLocation(progGlass, 'uRefractScale'),
        vibrancy:     gl.getUniformLocation(progGlass, 'uVibrancy'),
        prismOn:      gl.getUniformLocation(progGlass, 'uPrismOn'),
        depthScale:   gl.getUniformLocation(progGlass, 'uDepthScale'),
        specWidth:    gl.getUniformLocation(progGlass, 'uSpecWidth'),
        aberration:   gl.getUniformLocation(progGlass, 'uAberration'),
        iridescence:  gl.getUniformLocation(progGlass, 'uIridescence'),
        caustics:     gl.getUniformLocation(progGlass, 'uCaustics'),
        grain:        gl.getUniformLocation(progGlass, 'uGrain'),
        globalTint:   gl.getUniformLocation(progGlass, 'uGlobalTint'),
        count:        gl.getUniformLocation(progGlass, 'uCount'),
        mergeK:       gl.getUniformLocation(progGlass, 'uMergeK'),
      alpha:        gl.getUniformLocation(progGlass, 'uAlpha'),
        baseBlur:     gl.getUniformLocation(progGlass, 'uBaseBlur')
      };
      for (let i = 0; i < 3; i++) {
        uG['geo' + i]     = gl.getUniformLocation(progGlass, 'uGeo' + i);
        uG['param' + i]   = gl.getUniformLocation(progGlass, 'uParam' + i);
        uG['stretch' + i] = gl.getUniformLocation(progGlass, 'uStretch' + i);
        uG['tint' + i]    = gl.getUniformLocation(progGlass, 'uTint' + i);
        uG['ptr' + i]     = gl.getUniformLocation(progGlass, 'uPtr' + i);
      }

      uO = {
        bgTex:        glLens.getUniformLocation(progGlassOver, 'uBgTex'),
        blurTex:      glLens.getUniformLocation(progGlassOver, 'uBlurTex'),
        resolution:   glLens.getUniformLocation(progGlassOver, 'uResolution'),
        quadRect:     glLens.getUniformLocation(progGlassOver, 'uQuadRect'),
        lightDir:     glLens.getUniformLocation(progGlassOver, 'uLightDir'),
        refractScale: glLens.getUniformLocation(progGlassOver, 'uRefractScale'),
        vibrancy:     glLens.getUniformLocation(progGlassOver, 'uVibrancy'),
        prismOn:      glLens.getUniformLocation(progGlassOver, 'uPrismOn'),
        depthScale:   glLens.getUniformLocation(progGlassOver, 'uDepthScale'),
        specWidth:    glLens.getUniformLocation(progGlassOver, 'uSpecWidth'),
        aberration:   glLens.getUniformLocation(progGlassOver, 'uAberration'),
        iridescence:  glLens.getUniformLocation(progGlassOver, 'uIridescence'),
        caustics:     glLens.getUniformLocation(progGlassOver, 'uCaustics'),
        grain:        glLens.getUniformLocation(progGlassOver, 'uGrain'),
        globalTint:   glLens.getUniformLocation(progGlassOver, 'uGlobalTint'),
        count:        glLens.getUniformLocation(progGlassOver, 'uCount'),
        mergeK:       glLens.getUniformLocation(progGlassOver, 'uMergeK'),
        baseBlur:     glLens.getUniformLocation(progGlassOver, 'uBaseBlur'),
        alpha:        glLens.getUniformLocation(progGlassOver, 'uAlpha')
      };
      for (let i = 0; i < 3; i++) {
        uO['geo' + i]     = glLens.getUniformLocation(progGlassOver, 'uGeo' + i);
        uO['param' + i]   = glLens.getUniformLocation(progGlassOver, 'uParam' + i);
        uO['stretch' + i] = glLens.getUniformLocation(progGlassOver, 'uStretch' + i);
        uO['tint' + i]    = glLens.getUniformLocation(progGlassOver, 'uTint' + i);
        uO['ptr' + i]     = glLens.getUniformLocation(progGlassOver, 'uPtr' + i);
      }

      uL = {
        bgTex:        glLens.getUniformLocation(progLens, 'uBgTex'),
        textTex:      glLens.getUniformLocation(progLens, 'uTextTex'),
        dockTex:      glLens.getUniformLocation(progLens, 'uDockTex'),
        resolution:   glLens.getUniformLocation(progLens, 'uResolution'),
        quadRect:     glLens.getUniformLocation(progLens, 'uQuadRect'),
        lightDir:     glLens.getUniformLocation(progLens, 'uLightDir'),
        prismOn:      glLens.getUniformLocation(progLens, 'uPrismOn'),
        sliderAccent: glLens.getUniformLocation(progLens, 'uSliderAccent'),
        toggleAccent: glLens.getUniformLocation(progLens, 'uToggleAccent'),
        center:       glLens.getUniformLocation(progLens, 'uCenter'),
        halfSize:     glLens.getUniformLocation(progLens, 'uHalfSize'),
        radius:       glLens.getUniformLocation(progLens, 'uRadius'),
        lift:         glLens.getUniformLocation(progLens, 'uLift'),
        stretch:      glLens.getUniformLocation(progLens, 'uStretch'),
        mode:         glLens.getUniformLocation(progLens, 'uMode'),
        trackGeo:     glLens.getUniformLocation(progLens, 'uTrackGeo'),
        trackVal:     glLens.getUniformLocation(progLens, 'uTrackVal'),
        dockRect:     glLens.getUniformLocation(progLens, 'uDockRect')
      };

      const quadVerts = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
      quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);

      lensQuadBuf = glLens.createBuffer();
      glLens.bindBuffer(glLens.ARRAY_BUFFER, lensQuadBuf);
      glLens.bufferData(glLens.ARRAY_BUFFER, quadVerts, glLens.STATIC_DRAW);

      document.body.classList.add('liquos-ready');
      if (dialogEl) {
        dialogEl.style.transform = 'translate(-50%, -50%) scale(0.72)';
        dialogEl.style.opacity = '0';
        dialogEl.style.visibility = 'hidden';
      }
      registerGlassElements();
      registerSliders();
      registerToggles();
      registerBottomDock();
      registerSubmenu();
      registerDialog();
      registerScrollPhysics();
      resize();
      // Fonts arrive after first paint — re-measure so the text atlas never uses stale metrics
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () { refreshLayoutCache(); });
      }

      window.addEventListener('resize', resize, { passive: true });

      // Scroll-driven render. Native scrolling is compositor-driven, so the DOM text can be
      // painted a frame ahead of anything drawn on a canvas — that is what made the glass
      // "lag behind the text". Drawing straight from the scroll event (which fires right after
      // the compositor commits the new offset) keeps the glass locked to the text, and
      // drawOnce()'s 6ms guard means the rAF loop will not draw the same frame again.
      scrollRoot.addEventListener('scroll', function () {
        lastScrollMs = performance.now();
        lastInteractionMs = lastScrollMs;
        if (!gl || !glLens) return;
        drawOnce(performance.now(), true);
      }, { passive: true });

      window.addEventListener('pointermove', function () {
        lastInteractionMs = performance.now();
      }, { passive: true });

      if (typeof DeviceOrientationEvent === 'undefined') {
        setGyroState('unsupported');
      } else if (typeof DeviceOrientationEvent.requestPermission !== 'function') {
        // Android / desktop: no permission gate, so start listening immediately
        attachMotionListeners();
        setGyroState('idle');
      } else {
        // iOS: the permission prompt must come from a real user gesture
        setGyroState('idle');
      }

      requestAnimationFrame(render);
      document.dispatchEvent(new CustomEvent('liquos:ready', { detail: { version: LIQUOS_VERSION } }));
    } catch (err) {
      console.error(err);
      if (fallbackNotice) {
        fallbackNotice.textContent = 'WebGL initialization failed: ' + err.message;
        fallbackNotice.style.display = 'flex';
      }
    }
  }

  // =========================================================================
  // 12. PUBLIC API
  // =========================================================================
  const listeners = Object.create(null);

  function on(evt, cb) {
    if (typeof cb !== 'function') return function () {};
    (listeners[evt] || (listeners[evt] = [])).push(cb);
    return function () { off(evt, cb); };
  }

  function off(evt, cb) {
    const a = listeners[evt];
    if (!a) return;
    const i = a.indexOf(cb);
    if (i >= 0) a.splice(i, 1);
  }

  function emit(evt, payload) {
    const a = listeners[evt];
    if (!a) return;
    for (let i = 0; i < a.length; i++) {
      try { a[i](payload); } catch (err) { console.error(err); }
    }
  }

  function findSlider(key) {
    for (let i = 0; i < sliders.length; i++) if (sliders[i].key === key) return sliders[i];
    return null;
  }

  function findToggle(key) {
    for (let i = 0; i < toggles.length; i++) if (toggles[i].key === key) return toggles[i];
    return null;
  }

  function getSettings() {
    return {
      wallpaper: settings.wallpaperIdx,
      wallpaperName: WALLPAPERS[settings.wallpaperIdx].name,
      refract: settings.refractScale,
      blur: settings.blurScale,
      depth: settings.depthScale,
      specular: settings.specWidth,
      aberration: settings.aberration,
      vibrancy: settings.vibrancy,
      tint: settings.globalTintAlpha,
      tintRGB: settings.globalTintRGB.slice(),
      mergeRange: settings.mergeRange,
      mergeStrength: settings.mergeStrength,
      gyro: !!settings.gyroEnabled,
      prism: !!settings.prismOn,
      iridescence: !!settings.iridescence,
      caustics: !!settings.caustics,
      grain: !!settings.grain,
      damping: scrollPhysics.enabled,
      dialogOpen: dialogOpen
    };
  }

  const Liquos = {
    version: LIQUOS_VERSION,
    init: init,
    isReady: function () { return !!gl && !!glLens; },

    /* controls */
    setSlider: function (key, value) {
      setSliderValue(key, value);
      emit('change', { type: 'slider', key: key, value: value });
      return Liquos;
    },
    getSlider: function (key) {
      const s = findSlider(key);
      return s ? s.targetValue : null;
    },
    setToggle: function (key, on) {
      setToggleValue(key, !!on);
      emit('change', { type: 'toggle', key: key, value: !!on });
      return Liquos;
    },
    getToggle: function (key) {
      const t = findToggle(key);
      return t ? !!t.on : null;
    },

    /* ---- runtime glass: turn any element into an optical surface ---- */
    glass: function (el, opts) {
      if (!el) return Liquos;
      const o = opts || {};
      el.setAttribute('data-glass', o.kind || 'card');
      el.setAttribute('data-layer', String(o.layer === undefined ? 2 : o.layer));
      el.setAttribute('data-radius', String(o.radius === undefined ? 24 : o.radius));
      el.setAttribute('data-blur', String(o.blur === undefined ? 0.30 : o.blur));
      el.setAttribute('data-tint', (o.tint || [0, 0, 0, 0]).join(','));
      if (o.stretch) el.setAttribute('data-stretch', 'true');
      if (o.merge) el.setAttribute('data-merge-group', o.merge);
      registerGlassElements();
      refreshLayoutCache();
      emit('change', { type: 'glass', value: el });
      return Liquos;
    },
    unglass: function (el) {
      if (!el) return Liquos;
      el.removeAttribute('data-glass');
      el.removeAttribute('data-stretch');
      el.removeAttribute('data-merge-group');
      for (let i = glassItems.length - 1; i >= 0; i--) {
        if (glassItems[i].el === el) glassItems.splice(i, 1);
      }
      for (let g = renderGroups.length - 1; g >= 0; g--) {
        const grp = renderGroups[g];
        const idx = grp.items.findIndex(function (it) { return it.el === el; });
        if (idx >= 0) {
          grp.items.splice(idx, 1);
          if (!grp.items.length) renderGroups.splice(g, 1);
        }
      }
      registeredGlass.delete(el);
      return Liquos;
    },
    magnet: function (el, group) {
      if (!el) return Liquos;
      el.setAttribute('data-merge-group', group || 'magnet');
      el.setAttribute('data-stretch', 'true');
      if (!el.hasAttribute('data-glass')) Liquos.glass(el, { kind: 'pill', layer: 2, radius: 999, blur: 0.2 });
      registerGlassElements();
      return Liquos;
    },
    stretch: function (el, on) {
      if (!el) return Liquos;
      el.setAttribute('data-stretch', on === false ? 'false' : 'true');
      registerGlassElements();
      return Liquos;
    },
    setGlassTuning: function (o) {
      if (!o) return Liquos;
      if (o.refract !== undefined) setSliderValue('refract', o.refract);
      if (o.blur !== undefined) setSliderValue('blur', o.blur);
      if (o.depth !== undefined) setSliderValue('depth', o.depth);
      if (o.specular !== undefined) setSliderValue('specwidth', o.specular);
      if (o.aberration !== undefined) setSliderValue('aberration', o.aberration);
      if (o.vibrancy !== undefined) setSliderValue('vibrancy', o.vibrancy);
      if (o.tint !== undefined) setSliderValue('tint', o.tint);
      emit('change', { type: 'tuning', value: o });
      return Liquos;
    },

    /* ---- metaball proximity, tunable at any time ---- */
    setMergeTuning: function (o) {
      if (!o) return Liquos;
      if (o.range !== undefined) settings.mergeRange = Math.max(0, Math.min(120, +o.range || 0));
      if (o.strength !== undefined) settings.mergeStrength = Math.max(0, Math.min(80, +o.strength || 0));
      if (o.curve !== undefined) settings.mergeCurve = Math.max(0.3, Math.min(4, +o.curve || 1));
      if (o.requiresPull !== undefined) settings.mergeRequiresPull = !!o.requiresPull;
      emit('change', { type: 'merge', value: Liquos.getMergeTuning() });
      return Liquos;
    },
    getMergeTuning: function () {
      return {
        range: settings.mergeRange,
        strength: settings.mergeStrength,
        curve: settings.mergeCurve,
        requiresPull: settings.mergeRequiresPull
      };
    },
    setMergeGroup: function (name, o) {
      if (!name || !o) return Liquos;
      const all = renderGroups.concat(overlayGroups);
      for (let i = 0; i < all.length; i++) {
        const grp = all[i];
        if (grp.isMergeGroup && grp.name === name) {
          if (o.range !== undefined) grp.range = Math.max(0, Math.min(120, +o.range || 0));
          if (o.strength !== undefined) grp.strength = Math.max(0, Math.min(80, +o.strength || 0));
        }
      }
      return Liquos;
    },

    /* ---- animations ---- */
    play: function (el, name, opts) {
      if (!el || !name) return Liquos;
      const o = opts || {};
      const cls = 'lq-anim-' + name;
      el.classList.remove(cls);
      void el.offsetWidth; // restart the animation
      if (o.duration) el.style.setProperty('--lq-dur', o.duration + 'ms');
      if (o.delay) el.style.setProperty('--lq-delay', o.delay + 'ms');
      if (o.easing) el.style.setProperty('--lq-ease', o.easing);
      if (o.iterations) el.style.animationIterationCount = o.iterations;
      el.classList.add(cls);
      const done = function () {
        el.classList.remove(cls);
        el.removeEventListener('animationend', done);
        if (typeof o.onEnd === 'function') o.onEnd();
      };
      el.addEventListener('animationend', done);
      return Liquos;
    },
    animate: function (el, name, opts) { return Liquos.play(el, name, opts); },

    /* ---- components ---- */
    checkbox: function (el, checked) {
      if (!el) return Liquos;
      el.classList.add('lq-check');
      if (!el.querySelector('svg')) {
        el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"></path></svg>';
      }
      el.setAttribute('role', 'checkbox');
      const set = function (on) {
        const v = !!on;
        el.setAttribute('data-checked', v ? 'true' : 'false');
        el.setAttribute('aria-checked', v ? 'true' : 'false');
        Liquos.play(el, v ? 'bounce-in' : 'press', { duration: 340 });
        emit('change', { type: 'checkbox', value: v, el: el });
      };
      el._liquosCheck = set;
      set(checked === undefined ? el.getAttribute('data-checked') === 'true' : checked);
      el.addEventListener('click', function () {
        set(el.getAttribute('data-checked') !== 'true');
      });
      return Liquos;
    },
    setCheckbox: function (el, on) {
      if (el && el._liquosCheck) el._liquosCheck(on);
      return Liquos;
    },

    /* ---- dialog component ---- */
    dialog: function (opts) {
      const o = opts || {};
      if (dialogEl) {
        if (o.title) {
          const t = dialogEl.querySelector('.lq-dialog-title');
          if (t) t.textContent = o.title;
        }
        if (o.message) {
          const m = dialogEl.querySelector('.lq-dialog-body');
          if (m) m.textContent = o.message;
        }
        if (o.acceptText) {
          const a = dialogEl.querySelector('[data-liquos-dialog-accept]');
          if (a) a.textContent = o.acceptText;
        }
        if (o.cancelText) {
          const c = dialogEl.querySelector('.lq-btn-glass');
          if (c) c.textContent = o.cancelText;
        }
      }
      return setDialogOpen(true, o);
    },

    /* ---- gyroscope ---- */
    gyro: {
      isAvailable: function () { return typeof DeviceOrientationEvent !== 'undefined'; },
      needsPermission: function () {
        return typeof DeviceOrientationEvent !== 'undefined' &&
               typeof DeviceOrientationEvent.requestPermission === 'function';
      },
      isActive: function () { return globalState.gyroActive; },
      state: function () { return gyroState.state; },

      // resolves 'active' | 'denied' | 'inactive' | 'unsupported'
      enable: function () {
        if (typeof DeviceOrientationEvent === 'undefined') {
          setGyroState('unsupported');
          setToggleVisual('gyro', false);
          return Promise.resolve('unsupported');
        }
        setGyroState('requesting');
        settings.gyroEnabled = true;

        return requestMotionPermissionOnce(true).then(function (res) {
          if (res === 'denied') {
            settings.gyroEnabled = false;
            setGyroState('denied');
            setToggleVisual('gyro', false);
            return 'denied';
          }
          attachMotionListeners();
          setToggleVisual('gyro', true);
          emit('change', { type: 'gyro', value: true });

          // watchdog: no sensor event within 1.5s means the hardware cannot do it
          return new Promise(function (resolve) {
            const started = performance.now();
            const tick = function () {
              if (globalState.gyroActive) {
                setGyroState('active');
                resolve('active');
                return;
              }
              if (performance.now() - started > 1500) {
                settings.gyroEnabled = false;
                globalState.gyroActive = false;
                setGyroState('inactive');
                setToggleVisual('gyro', false);
                resolve('inactive');
                return;
              }
              setTimeout(tick, 120);
            };
            tick();
          });
        });
      },

      disable: function () {
        settings.gyroEnabled = false;
        globalState.gyroActive = false;
        setGyroState('idle');
        setToggleVisual('gyro', false);
        emit('change', { type: 'gyro', value: false });
        return Liquos;
      },

      // convenience: ask on a real user gesture (required by iOS)
      request: function () { return Liquos.gyro.enable(); },

      setStrength: function (v) {
        settings.gyroStrength = Math.max(0, Math.min(3, +v || 0));
        return Liquos;
      },
      setSmoothing: function (v) {
        settings.gyroSmoothing = Math.max(0, Math.min(0.5, +v || 0));
        return Liquos;
      },
      setLightAngle: function (deg) {
        settings.gyroManual = deg === null ? null : (deg * Math.PI) / 180;
        if (deg === null) globalState.gyroActive = false;
        return Liquos;
      }
    },

    /* look */
    setWallpaper: function (index) {
      settings.wallpaperIdx = ((index | 0) % WALLPAPERS.length + WALLPAPERS.length) % WALLPAPERS.length;
      const badge = document.getElementById('menu-wp-badge');
      if (badge) badge.textContent = WALLPAPERS[settings.wallpaperIdx].short;
      emit('change', { type: 'wallpaper', value: settings.wallpaperIdx });
      return Liquos;
    },
    nextWallpaper: function () {
      cycleWallpaper();
      emit('change', { type: 'wallpaper', value: settings.wallpaperIdx });
      return Liquos;
    },
    setAccent: function (name) {
      const map = {
        clear: [1.0, 1.0, 1.0], sapphire: [0.06, 0.52, 1.0], rose: [0.96, 0.22, 0.56],
        emerald: [0.12, 0.82, 0.48], amber: [1.0, 0.62, 0.14], obsidian: [0.06, 0.09, 0.16]
      };
      if (!map[name]) return Liquos;
      settings.globalTintRGB = map[name].slice();
      applyAccentTheme(name, map[name]);
      emit('change', { type: 'accent', value: name });
      return Liquos;
    },

    /* behaviour */
    setScrollDamping: function (on) { return setScrollDamping(on); },
    isScrollDamping: function () { return scrollPhysics.enabled; },
    setScrollResponse: function (value) {
      scrollPhysics.response = Math.max(4, Math.min(40, +value || 17));
      return Liquos;
    },
    setIdleFps: function (fps) {
      idleFpsCap = Math.max(0, Math.min(60, +fps || 0));
      return Liquos;
    },

    /* dialog */
    openDialog: function (opts) { return setDialogOpen(true, opts || {}); },
    closeDialog: function () { return setDialogOpen(false); },
    isDialogOpen: function () { return dialogOpen; },

    /* misc */
    toast: showToast,
    getSettings: getSettings,
    refresh: function () { refreshLayoutCache(); return Liquos; },
    on: on,
    off: off,
    emit: emit,
    destroy: function () {
      running = false;
      if (gl) { try { gl.getExtension('WEBGL_lose_context').loseContext(); } catch (_) {} }
      document.body.classList.remove('liquos-ready');
    }
  };

  let running = true;

  global.Liquos = Liquos;

  function autoInit() {
    if (document.documentElement.getAttribute('data-liquos-auto') === 'false') return;
    init();
  }

  if (document.readyState === 'complete') {
    setTimeout(autoInit, 0);
  } else {
    window.addEventListener('load', autoInit, { once: true });
  }
})(typeof window !== 'undefined' ? window : this);
