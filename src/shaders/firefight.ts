export const fireSimulation = /* glsl */ `
uniform sampler2D previousHeat;
uniform sampler2D fuelMask;
uniform vec2 pixel;
uniform vec2 impact;
uniform vec2 brush;
uniform float seconds;
uniform float wetting;
uniform float initialize;
varying vec2 fieldUv;
void main() {
  float fuel = texture2D(fuelMask, fieldUv).r;
  if (initialize > 0.5) {
    gl_FragColor = vec4(fuel, 0.0, 0.0, 1.0);
    return;
  }
  vec2 state = texture2D(previousHeat, fieldUv).rg;
  float nearby = (
    texture2D(previousHeat, fieldUv + vec2(pixel.x, 0.0)).r +
    texture2D(previousHeat, fieldUv - vec2(pixel.x, 0.0)).r +
    texture2D(previousHeat, fieldUv + vec2(0.0, pixel.y)).r +
    texture2D(previousHeat, fieldUv - vec2(0.0, pixel.y)).r
  ) * 0.25;
  vec2 offset = (fieldUv - impact) / brush;
  float spray = wetting * clamp((1.0 - dot(offset, offset)) * 2.7, 0.0, 1.0);
  float soaked = clamp(state.g + seconds * (spray * 5.0 - 0.105), 0.0, 1.0);
  float growth = (fuel - state.r) * (1.0 - soaked * 0.93) * 0.16;
  float diffuse = (nearby - state.r) * (1.0 - soaked) * 0.18;
  float heat = clamp(state.r + seconds * (growth + diffuse - spray * 2.55), 0.0, fuel);
  gl_FragColor = vec4(heat, soaked, 0.0, 1.0);
}
`;

export const fireDisplay = /* glsl */ `
uniform sampler2D heatMask;
uniform sampler2D firePlate;
uniform vec4 fireRect;
uniform vec2 hit;
uniform float fireTime;
uniform float fireMode;
uniform float fireSpray;
uniform float fireRise;
uniform float impactHeat;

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
  float vertical = max(0.0, uv.y - 0.035);
  float curl = flux(vec2(uv.x * 5.6, uv.y * 6.0 - t * 1.9));
  vec2 warped = vec2(uv.x * 11.0 + curl * 2.4, uv.y * 5.0 - t * 2.1);
  float lick = flux(warped + vec2(flux(warped * 1.25), curl));
  vec2 fieldPoint = vec2(clamp(uv.x + (curl - .5) * 0.045, 0.0, 1.0), 1.0 - uv.y);
  float heat = texture2D(heatMask, fieldPoint).r;
  float flame = max(0.0, (heat * 0.63 + lick * 0.51 - vertical * 0.93 - 0.26)) * fireRise;
  float inner = smoothstep(0.04, 0.30, flame);
  vec3 rim = mix(vec3(0.24, 0.024, 0.006), vec3(0.99, 0.22, 0.037), inner);
  vec3 fire = mix(rim, vec3(1.0, 0.82, 0.37), smoothstep(.24, .48, flame)) * smoothstep(.004, .2, flame);
  float floorHeat = texture2D(heatMask, vec2(fieldPoint.x, .84)).r;
  fire += vec3(.24, .036, .008) * floorHeat * fireRise * exp(-8.0 * uv.y);
  float updraft = texture2D(heatMask, vec2(fieldPoint.x, min(fieldPoint.y + .27, .89))).r;
  vec2 pixel = vec2(curl - 0.5, lick - 0.5) * (heat + updraft * .55) * fireRise * 0.013;
  vec3 haze = texture2D(inputBuffer, clamp(screenUv + pixel, 0.0, 1.0)).rgb;
  vec3 displacedPlate = texture2D(firePlate, clamp(uv + pixel, 0.0, 1.0)).rgb;
  vec3 color = fire + haze * (fireMode > 1.5 ? 0.24 : 0.1)
             + displacedPlate * (0.10 * heat * fireRise * smoothstep(0.03, 0.34, vertical));

  if (fireSpray > 0.5) {
    vec2 target = vec2(hit.x, 1.0 - hit.y);
    vec2 nozzle = vec2(0.72, 0.28);
    float water = 0.0;
    for (int i = 0; i < 30; i++) {
      float seed = float(i);
      float travel = fract(t * 3.15 + seed * 0.071);
      vec2 bead = mix(nozzle, target, travel);
      bead.y += travel * (1.0 - travel) * 0.29;
      bead += (vec2(fireHash(vec2(seed, 1.0)), fireHash(vec2(seed, 5.0))) - 0.5) * travel * 0.093;
      vec2 delta = (uv - bead) * vec2(1.45, 1.0);
      water += (1.0 - smoothstep(.003, .012, length(delta))) * (.9 - travel * .4);
    }
    float steam = exp(-24.0 * length((uv - target - vec2(0.0, 0.041)) * vec2(1.0, 0.62)));
    for (int i = 0; i < 8; i++) {
      float seed = float(i);
      float splashTime = fract(t * 5.0 + seed * .147);
      vec2 direction = vec2(sin(seed * 2.39), .6 + cos(seed * 3.18) * .38);
      vec2 splash = target + direction * splashTime * .086 - vec2(0.0, splashTime * splashTime * .029);
      water += (1.0 - smoothstep(.002, .006, length(uv - splash))) * (1.0 - splashTime);
    }
    color += vec3(.29, .68, .99) * min(.86, water);
    color += vec3(.72, .80, .83) * steam * curl * min(.35, impactHeat);
  }
  outputColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;
