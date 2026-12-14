/**
 * Stylized 2D-FX comic fire (Spider-Verse / Arcane style).
 *
 * - Four hard colour bands with a thin ink outline, never a soft gradient.
 * - Flame tongues come from domain-warped fbm multiplied by drifting sine lobes.
 * - Time is stepped at `uStepFps` (12 fps, "on twos") for a hand-animated feel.
 * - Fuel is a low-res texture (R channel) that the game writes every frame; flames
 *   rise from wherever fuel is. Title mode adds a text mask whose interior fills.
 */
export const comicFireVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const comicFireFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D uFuel;
  uniform sampler2D uBackdrop;
  uniform sampler2D uMask;
  uniform float uUseBackdrop;
  uniform float uUseMask;
  uniform float uMaskFill;
  uniform vec4 uMaskRect;      // x, y, w, h of the text box in uv (y up)
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uStepFps;
  uniform float uIntensity;
  uniform float uHaze;
  uniform float uSmoke;
  uniform float uBackLayer;
  uniform vec3 uC0;
  uniform vec3 uC1;
  uniform vec3 uC2;
  uniform vec3 uC3;
  uniform vec3 uInk;
  uniform float uOutline;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  // R: front plume (short), G: back plume / smoke (tall), B: raw fuel (glow). Built on the CPU.
  vec3 riseAt(vec2 uv) {
    return texture2D(uFuel, clamp(uv, vec2(0.0), vec2(1.0))).rgb;
  }
  float fuelAt(vec2 uv) { return riseAt(uv).b; }

  float textHeat(vec2 uv, float t) {
    if (uUseMask < 0.5) return 0.0;
    vec2 local = (uv - uMaskRect.xy) / uMaskRect.zw;
    if (local.x < 0.0 || local.x > 1.0 || local.y < 0.0 || local.y > 1.0) return 0.0;
    float inside = texture2D(uMask, local).r;
    float wobble = (noise(vec2(local.x * 7.0, t * 2.3)) - 0.5) * 0.14;
    float filled = 1.0 - smoothstep(uMaskFill - 0.06, uMaskFill + 0.06, local.y + wobble);
    return inside * filled;
  }

  float flameField(vec2 uv, float t, float scale, float speed, float channel, float seed, out float heat) {
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 p = vec2(uv.x * aspect, uv.y) * scale;
    vec2 w = vec2(
      fbm(p * 0.8 + vec2(seed, -t * speed * 0.6)),
      fbm(p * 0.8 + vec2(seed + 5.2, -t * speed * 0.6 + 3.1))
    );
    float n = fbm(vec2(p.x + w.x * 1.5, p.y * 0.55 - t * speed + w.y * 1.25) + seed);
    float lobes = 0.5 + 0.5 * sin(p.x * 3.3 + sin(p.x * 1.7 + t * 0.9 + seed) * 1.7 + t * 0.8);
    lobes = mix(0.5, 1.0, lobes);
    // Sample the plume through a rising, warped lookup so tongues lick upward.
    vec2 q = uv + vec2((w.x - 0.5) * 0.06, -(w.y * 0.07));
    vec3 rise = riseAt(q);
    heat = max(mix(rise.r, rise.g, channel), textHeat(uv, t));
    float f = heat * (0.3 + 1.25 * n * lobes);
    f -= (1.0 - heat) * 0.32;
    return f * uIntensity;
  }

  // Hard bands with a 1px anti-aliased edge and an ink outline below the first band.
  vec4 bands(float f, vec3 c0, vec3 c1, vec3 c2, vec3 c3, float ink) {
    float aa = max(fwidth(f), 0.002);
    float edge = 0.2;
    float outline = smoothstep(edge - uOutline * ink - aa, edge - uOutline * ink, f);
    float b0 = smoothstep(edge - aa, edge + aa, f);
    float b1 = smoothstep(0.42 - aa, 0.42 + aa, f);
    float b2 = smoothstep(0.6 - aa, 0.6 + aa, f);
    float b3 = smoothstep(0.78 - aa, 0.78 + aa, f);
    vec3 col = uInk;
    col = mix(col, c0, b0);
    col = mix(col, c1, b1);
    col = mix(col, c2, b2);
    col = mix(col, c3, b3);
    return vec4(col, outline);
  }

  void main() {
    vec2 uv = vUv;
    float t = floor(uTime * uStepFps) / uStepFps;

    // Back layer: larger, slower, darker.
    float backHeat;
    float back = flameField(uv, t, 2.2, 0.55, 1.0, 3.7, backHeat) * uBackLayer;
    // Front layer: brighter, faster.
    float frontHeat;
    float front = flameField(uv, t, 4.1, 1.05, 0.0, 0.0, frontHeat);

    // Smoke: soft halftone puffs above the flames.
    float smokeHeat = riseAt(uv - vec2(0.0, 0.12)).g;
    float smoke = smokeHeat * smoothstep(0.35, 0.75, fbm(vec2(uv.x * 5.0, uv.y * 3.0 - uTime * 0.12))) * uSmoke * smoothstep(0.16, 0.36, uv.y);
    vec2 cell = fract(gl_FragCoord.xy / 5.0) - 0.5;
    float dotSize = 0.12 + 0.36 * smoke;
    float halftone = 1.0 - smoothstep(dotSize - 0.06, dotSize, length(cell));
    float smokeAlpha = clamp(smoke * 0.55 + halftone * smoke * 0.35, 0.0, 0.75);

    vec3 color = vec3(0.0);
    float alpha = 0.0;

    if (uUseBackdrop > 0.5) {
      float haze = riseAt(uv - vec2(0.0, 0.03)).g * uHaze;
      vec2 wobble = vec2(
        noise(vec2(uv.x * 46.0, uv.y * 31.0 - uTime * 5.0)) - 0.5,
        noise(vec2(uv.x * 37.0 + 4.0, uv.y * 41.0 - uTime * 4.0)) - 0.5
      ) * 0.009 * haze;
      vec3 plate = texture2D(uBackdrop, uv + wobble).rgb;
      // Light spill: the low-res fuel texture is already a soft blur.
      float glow = riseAt(uv).g * 0.55 + fuelAt(uv + vec2(0.0, -0.06)) * 0.45 + fuelAt(uv + vec2(0.06, -0.1)) * 0.2 + fuelAt(uv - vec2(0.06, 0.1)) * 0.2;
      float flicker = 0.85 + 0.15 * noise(vec2(uTime * 7.0, 1.0));
      plate += uC1 * glow * 0.55 * flicker * uIntensity;
      plate += uC2 * pow(glow, 2.0) * 0.25 * flicker * uIntensity;
      color = plate;
      alpha = 1.0;
    }

    color = mix(color, vec3(0.06, 0.045, 0.04), smokeAlpha);
    alpha = max(alpha, smokeAlpha);

    vec4 b = bands(back, uC0 * 1.1, uC1 * 0.8, uC1, uC2 * 0.9, 0.0);
    b.a *= 0.92;
    color = mix(color, b.rgb, b.a);
    alpha = max(alpha, b.a);

    vec4 f = bands(front, uC0, uC1, uC2, uC3, 1.0);
    color = mix(color, f.rgb, f.a);
    alpha = max(alpha, f.a);

    // The canvas uses premultiplied alpha.
    gl_FragColor = vec4(color * alpha, alpha);
  }
`;

export const fireBands = {
  deepRed: '#5A0E07',
  orange: '#E2541B',
  amber: '#FFA62B',
  core: '#FFF3C4',
  ink: '#120604',
} as const;
