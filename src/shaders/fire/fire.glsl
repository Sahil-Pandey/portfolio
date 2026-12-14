/**
 * Stylized Comic Fire Shader
 * Hard-edged color bands, distinct flame tongues, animated on twos (12fps @ 24fps)
 * No soft gradients - pure comic book aesthetic
 */

uniform sampler2D firePlate;
uniform vec4 fireRect;
uniform vec2 hit;
uniform float fireTime;
uniform float fireMode;      // 0=off, 1=intro, 2=board
uniform float fireRise;      // 0..1 rise amount
uniform float fireSpray;     // 0/1 water active
uniform float impactHeat;    // heat at impact point

varying vec2 vUv;

float fireHash(vec2 p) {
  return fract(sin(dot(p, vec2(21.32, 64.17))) * 43758.5453);
}

float fireNoise(vec2 p) {
  vec2 id = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fireHash(id), fireHash(id + vec2(1.0, 0.0)), f.x),
    mix(fireHash(id + vec2(0.0, 1.0)), fireHash(id + 1.0), f.x), f.y);
}

float flux(vec2 p) {
  return 0.54 * fireNoise(p) + 0.29 * fireNoise(2.08 * p + 4.0) + 0.17 * fireNoise(4.17 * p + 8.0);
}

/**
 * Hard-step palette for comic fire bands
 * Returns discrete color band index (0=hottest core, 4=cool ember edge)
 */
int fireBand(float intensity) {
  if (intensity > 0.85) return 0;  // White-hot core
  if (intensity > 0.65) return 1;  // Intense yellow
  if (intensity > 0.40) return 2;  // Orange
  if (intensity > 0.20) return 3;  // Red-orange
  if (intensity > 0.08) return 4;  // Deep ember
  return -1;  // No fire
}

/**
 * Comic palette - hard stops, no gradients
 */
vec3 bandColor(int band) {
  if (band == 0) return vec3(1.00, 0.98, 0.72);  // White-hot
  if (band == 1) return vec3(1.00, 0.78, 0.12);  // Intense yellow
  if (band == 2) return vec3(1.00, 0.42, 0.04);  // Orange
  if (band == 3) return vec3(0.92, 0.18, 0.02);  // Red-orange
  if (band == 4) return vec3(0.55, 0.08, 0.01);  // Deep ember
  return vec3(0.0);
}

/**
 * Flame tongue shape - distinct comic tongues, not soft blobs
 */
float flameTongue(vec2 uv, float time, float seed) {
  // Base tongue shape - tall and narrow
  float y = uv.y * 8.0;
  float x = uv.x * 6.0 - 3.0;

  // Animated wiggle (on twos - step at 12fps)
  float frameTime = floor(time * 12.0) / 12.0;
  float wiggle = sin(x * 2.5 + frameTime * 6.0 + seed * 7.3) * 0.15;
  wiggle += sin(x * 5.0 - frameTime * 4.0 + seed * 3.1) * 0.08;

  // Tongue taper
  float taper = 1.0 - smoothstep(0.0, 1.0, y);

  // Core flame with hard edge
  float core = 1.0 - smoothstep(0.35 - wiggle, 0.45 - wiggle, abs(x));
  core *= taper;

  return core;
}

/**
 * Multiple overlapping tongues for complexity
 */
float flameField(vec2 uv, float time) {
  float field = 0.0;

  // Main central tongue
  field += flameTongue(uv, time, 0.0) * 1.0;

  // Side tongues
  vec2 uvL = vec2(uv.x + 0.25, uv.y);
  vec2 uvR = vec2(uv.x - 0.25, uv.y);
  field += flameTongue(uvL, time, 1.0) * 0.7;
  field += flameTongue(uvR, time, 2.0) * 0.7;

  // Smaller inner tongues
  vec2 uvL2 = vec2(uv.x + 0.12, uv.y);
  vec2 uvR2 = vec2(uv.x - 0.12, uv.y);
  field += flameTongue(uvL2, time, 3.0) * 0.5;
  field += flameTongue(uvR2, time, 4.0) * 0.5;

  // Flicker at top
  float topFlicker = fireNoise(vec2(uv.x * 4.0, time * 2.0)) * 0.3;
  field += topFlicker * (1.0 - uv.y) * (1.0 - uv.y);

  return clamp(field, 0.0, 1.0);
}

/**
 * Ember particles - discrete squares/dots, animated on twos
 */
float emberField(vec2 uv, float time) {
  float frameTime = floor(time * 12.0) / 12.0;
  vec2 grid = floor(uv * 16.0);
  float hash = fireHash(grid + floor(frameTime * 3.0));

  // Only emit from upper flame region
  float emitZone = 1.0 - smoothstep(0.3, 0.6, uv.y);

  // Discrete embers
  float ember = step(0.92, hash) * emitZone * (1.0 - uv.y);

  // Animate upward
  float drift = fract(time * 0.8 + hash * 7.0);
  float emberY = uv.y - drift * 0.5;

  // Reconstruct ember at drifted position
  vec2 emberUv = vec2(uv.x, emberY);
  vec2 emberGrid = floor(emberUv * 16.0);
  float emberHash = fireHash(emberGrid + floor(frameTime * 3.0));

  return step(0.92, emberHash) * (1.0 - emberY) * 0.6;
}

void mainImage(const in vec4 inputColor, const in vec2 screenUv, out vec4 outputColor) {
  if (fireMode < 0.5) {
    outputColor = inputColor;
    return;
  }

  vec2 uv = (screenUv - fireRect.xy) / fireRect.zw;
  if (min(uv.x, uv.y) < 0.0 || max(uv.x, uv.y) > 1.0) {
    outputColor = inputColor;
    return;
  }

  float t = fireTime;
  float frameTime = floor(t * 12.0) / 12.0;  // Animate on twos

  // Flip Y for flame (origin at bottom)
  vec2 flameUv = vec2(uv.x, 1.0 - uv.y);

  // Generate flame field
  float flame = flameField(flameUv, frameTime) * fireRise;

  // Heat haze displacement - subtle
  float haze = flux(vec2(uv.x * 5.0, uv.y * 4.0 - frameTime * 1.5)) * 0.02;
  vec2 displacedUv = uv + vec2(haze, 0.0);

  // Sample plate through heat haze
  vec3 plateColor = texture2D(firePlate, clamp(displacedUv, 0.0, 1.0)).rgb;

  // Comic banding - hard steps
  int band = fireBand(flame);
  vec3 fireColor = vec3(0.0);
  float fireAlpha = 0.0;

  if (band >= 0) {
    fireColor = bandColor(band);
    fireAlpha = 0.95;
  }

  // Add embers
  float embers = emberField(flameUv, frameTime) * fireRise;
  fireColor += vec3(1.0, 0.6, 0.15) * embers;
  fireAlpha = max(fireAlpha, embers * 0.8);

  // Composite: fire over plate
  vec3 color = mix(plateColor, fireColor, fireAlpha * smoothstep(0.0, 0.15, flame));

  // Water spray overlay
  if (fireSpray > 0.5) {
    vec2 target = vec2(hit.x, 1.0 - hit.y);
    vec2 nozzle = vec2(0.5, 0.0);  // Bottom center

    // Water stream - comic style droplets
    float water = 0.0;
    float frameTimeWater = floor(t * 12.0) / 12.0;

    for (int i = 0; i < 12; i++) {
      float seed = float(i);
      float travel = fract(t * 4.0 + seed * 0.083);
      vec2 bead = mix(nozzle, target, travel);
      bead.y += travel * (1.0 - travel) * 0.35;
      bead += (vec2(fireHash(vec2(seed, 1.0)), fireHash(vec2(seed, 5.0))) - 0.5) * travel * 0.12;

      // Comic droplet - hard circle
      vec2 delta = (uv - bead) * vec2(1.5, 1.0);
      float droplet = 1.0 - smoothstep(0.015, 0.035, length(delta));
      water += droplet * (0.9 - travel * 0.5);
    }

    // Steam at impact - comic puffs
    float steam = 0.0;
    for (int i = 0; i < 6; i++) {
      float seed = float(i);
      float puffTime = fract(t * 3.0 + seed * 0.166);
      vec2 dir = vec2(sin(seed * 2.5), 0.7 + cos(seed * 3.5) * 0.3);
      vec2 puff = target + dir * puffTime * 0.12 - vec2(0.0, puffTime * puffTime * 0.04);
      steam += (1.0 - smoothstep(0.02, 0.05, length(uv - puff))) * (1.0 - puffTime) * impactHeat;
    }

    // Comic water color - cyan/blue
    color += vec3(0.15, 0.65, 0.95) * min(0.9, water);
    color += vec3(0.6, 0.8, 0.9) * steam * 0.4;
  }

  outputColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}