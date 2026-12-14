export const panelWipe = /* glsl */ `
uniform sampler2D outgoingPlate;
uniform sampler2D incomingPlate;
uniform vec2 outgoingSize;
uniform vec2 incomingSize;
uniform vec3 incomingInk;
uniform float panelProgress;
uniform float panelLevel;
uniform float arcadeIncoming;
uniform float contentHeight;

vec2 panelSeed(int i) {
  if (i == 0) return vec2(0.14, 0.22);
  if (i == 1) return vec2(0.47, 0.17);
  if (i == 2) return vec2(0.83, 0.26);
  if (i == 3) return vec2(0.20, 0.78);
  if (i == 4) return vec2(0.52, 0.61);
  return vec2(0.85, 0.81);
}

vec2 coverPlate(vec2 uv, vec2 imageSize, float viewportAspect) {
  float ratio = viewportAspect / (imageSize.x / imageSize.y);
  vec2 scale = vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0));
  return (uv - 0.5) * scale + 0.5;
}

float panelHash(vec2 point) {
  return fract(sin(dot(point, vec2(127.1, 311.7))) * 43758.5453);
}

float panelEdge(vec2 uv, int current, float aspectRatio) {
  vec2 scale = vec2(aspectRatio, 1.0);
  vec2 seed = panelSeed(current) * scale;
  vec2 point = uv * scale;
  float edge = 1.0;
  for (int i = 0; i < 6; i++) {
    if (i == current) continue;
    vec2 other = panelSeed(i) * scale;
    vec2 middle = (seed + other) * 0.5;
    edge = min(edge, dot(middle - point, normalize(other - seed)));
  }
  return edge;
}

vec3 arcadePlate(vec2 uv) {
  vec2 cell = abs(fract(uv * vec2(18.0, 13.0)) - 0.5);
  float grid = smoothstep(0.456, 0.485, max(cell.x, cell.y));
  float light = exp(-4.8 * length(uv - vec2(0.65, 0.55)));
  return vec3(0.009, 0.005, 0.02) + incomingInk * (0.13 * light + grid * light * 0.06);
}

void mainImage(const in vec4 inputColor, const in vec2 screenUv, out vec4 outputColor) {
  if (panelProgress <= 0.0 || panelProgress >= 1.0) {
    outputColor = inputColor;
    return;
  }

  vec2 uv = vec2(screenUv.x, screenUv.y / contentHeight);
  float aspectRatio = resolution.x / (resolution.y * contentHeight);
  vec3 incoming = texture2D(incomingPlate, coverPlate(uv, incomingSize, aspectRatio)).rgb;
  if (arcadeIncoming > 0.5) incoming = arcadePlate(uv);
  vec2 dotCell = uv * vec2(aspectRatio, 1.0) * 102.0;
  vec2 dotId = floor(dotCell);
  float dotRadius = length(fract(dotCell) - 0.5);
  float inkBleed = panelProgress * 1.65 - 0.36 * (1.0 - uv.y) - 0.23 * panelHash(dotId + panelLevel);
  float reveal = smoothstep(-0.04, 0.035, inkBleed - dotRadius * 0.31);
  vec3 paper = vec3(0.007, 0.009, 0.006) + incomingInk * 0.05;
  vec3 color = mix(paper, incoming * 0.70 + incomingInk * 0.065, reveal);

  for (int i = 0; i < 6; i++) {
    vec2 seed = panelSeed(i);
    float ranks = (seed.x * 0.13 + (1.0 - seed.y) * 0.1);
    float travel = smoothstep(ranks, ranks + 0.66, panelProgress);
    if (travel > 0.999) continue;
    vec2 radial = normalize((seed - vec2(0.5, 0.5)) * vec2(aspectRatio, 1.0));
    vec2 shift = radial * travel * 0.96;
    float angle = (i < 3 ? -1.0 : 1.0) * (0.14 + seed.x * 0.20) * travel;
    float c = cos(angle);
    float s = sin(angle);
    vec2 panelUv = mat2(c, -s, s, c) * ((uv - seed) * vec2(aspectRatio, 1.0) - shift);
    vec2 source = panelUv / vec2(aspectRatio, 1.0) + seed;
    if (source.x < 0.0 || source.y < 0.0 || source.x > 1.0 || source.y > 1.0) continue;
    float edge = panelEdge(source, i, aspectRatio);
    if (edge < 0.0) continue;

    float crease = (0.0035 + 0.0065 * sin(panelProgress * 3.14159));
    float body = smoothstep(crease, crease + 0.003, edge);
    float rim = 1.0 - smoothstep(crease + 0.003, crease + 0.011, edge);
    vec3 outgoing = texture2D(outgoingPlate, coverPlate(source, outgoingSize, aspectRatio)).rgb * 0.62;
    vec3 fracture = mix(vec3(0.008), incomingInk * 0.26, rim);
    color = mix(fracture, outgoing + incomingInk * rim * 0.19, body);
  }
  color *= mix(0.40, 0.92, smoothstep(0.0, 0.62, uv.y));
  outputColor = vec4(color, 1.0);
}
`;
