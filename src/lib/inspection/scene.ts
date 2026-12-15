import {
  AdditiveBlending, AmbientLight, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry,
  DirectionalLight, Float32BufferAttribute, Group, InstancedMesh, LinearFilter, LineBasicMaterial, LineSegments,
  MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, OrthographicCamera, PerspectiveCamera, PlaneGeometry, PointLight,
  Points, PointsMaterial, Scene, ShaderMaterial, SRGBColorSpace, TorusGeometry, Vector2, Vector3, Vector4,
  WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { defects, paintCircuit } from './circuit';

/** Pipeline stages shown on the monitors. */
export const STAGES = ['RAW', 'DENOISE', 'EDGE DETECT', 'DEFECT SCAN'] as const;

const thinFilmVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vWorld;
  void main() {
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
    #endif
    vec4 world = m * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(m) * normal);
    vView = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const thinFilmFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uBase;
  uniform float uSelected;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vWorld;
  void main() {
    vec3 n = normalize(vNormal);
    float facing = clamp(dot(n, normalize(vView)), 0.0, 1.0);
    float fresnel = pow(1.0 - facing, 1.6);
    float hue = fresnel * 1.8 + (vWorld.x - vWorld.z) * 0.16 + uTime * 0.015;
    vec3 film = 0.5 + 0.5 * cos(6.2831 * (hue + vec3(0.0, 0.33, 0.67)));
    vec3 light = normalize(vec3(-0.4, 1.0, 0.35));
    float spec = pow(max(dot(reflect(-light, n), normalize(vView)), 0.0), 40.0);
    vec3 color = uBase + film * film * (0.035 + 0.42 * fresnel * fresnel) + vec3(0.55, 0.9, 1.0) * spec * 0.45;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

const filterVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** One pass for every pipeline stage; also draws the inspection lens on the macro view. */
const filterFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tSrc;
  uniform vec2 uTexel;
  uniform float uStage;     // -1 clean, 0 raw, 1 denoise, 2 edge, 3 defect
  uniform float uTime;
  uniform float uScan;      // 0..1 sweep position (defect stage)
  uniform float uGlow;      // overclock heat
  uniform float uCrt;       // monitor scanlines
  uniform vec4 uLens;       // center.xy, radius (in uv, aspect-corrected y), active
  uniform float uAspect;
  uniform float uLensStage;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

  vec3 sampleStage(vec2 uv, float stage) {
    vec3 c = texture2D(tSrc, uv).rgb;
    if (stage < -0.5) return c;
    if (stage < 0.5) {
      vec3 blur = (c * 4.0
        + texture2D(tSrc, uv + vec2(uTexel.x, 0.0)).rgb + texture2D(tSrc, uv - vec2(uTexel.x, 0.0)).rgb
        + texture2D(tSrc, uv + vec2(0.0, uTexel.y)).rgb + texture2D(tSrc, uv - vec2(0.0, uTexel.y)).rgb) / 8.0;
      float grain = hash(uv * 900.0 + fract(uTime * 13.0)) - 0.5;
      vec3 raw = mix(blur, vec3(luma(blur)), 0.35) + grain * 0.22;
      return raw * vec3(0.92, 1.0, 0.95);
    }
    if (stage < 1.5) {
      // Bilateral-style smoothing: average neighbours that look like the centre.
      vec3 sum = vec3(0.0);
      float weight = 0.0;
      for (int x = -2; x <= 2; x++) {
        for (int y = -2; y <= 2; y++) {
          vec3 s = texture2D(tSrc, uv + vec2(float(x), float(y)) * uTexel * 1.5).rgb;
          float w = exp(-dot(s - c, s - c) * 18.0) * exp(-float(x * x + y * y) * 0.18);
          sum += s * w;
          weight += w;
        }
      }
      return sum / weight;
    }
    // Sobel edges on luminance.
    float tl = luma(texture2D(tSrc, uv + uTexel * vec2(-1.0, 1.0)).rgb);
    float tc = luma(texture2D(tSrc, uv + uTexel * vec2(0.0, 1.0)).rgb);
    float tr = luma(texture2D(tSrc, uv + uTexel * vec2(1.0, 1.0)).rgb);
    float ml = luma(texture2D(tSrc, uv + uTexel * vec2(-1.0, 0.0)).rgb);
    float mr = luma(texture2D(tSrc, uv + uTexel * vec2(1.0, 0.0)).rgb);
    float bl = luma(texture2D(tSrc, uv + uTexel * vec2(-1.0, -1.0)).rgb);
    float bc = luma(texture2D(tSrc, uv + uTexel * vec2(0.0, -1.0)).rgb);
    float br = luma(texture2D(tSrc, uv + uTexel * vec2(1.0, -1.0)).rgb);
    float gx = -tl - 2.0 * ml - bl + tr + 2.0 * mr + br;
    float gy = -bl - 2.0 * bc - br + tl + 2.0 * tc + tr;
    float edge = clamp(length(vec2(gx, gy)) * 2.4, 0.0, 1.0);
    vec3 cyan = vec3(0.35, 0.95, 1.0);
    vec3 e = cyan * edge * (1.0 + uGlow * 1.6) + vec3(0.0, 0.03, 0.04);
    if (stage > 2.5) {
      float d = abs(uv.y - (1.0 - uScan));
      float line = smoothstep(0.012, 0.0, d);
      float trail = smoothstep(0.18, 0.0, (uv.y - (1.0 - uScan))) * step(1.0 - uScan, uv.y);
      e *= 0.55 + 0.45 * trail;
      e += vec3(0.85, 1.0, 0.35) * line * 0.9;
    }
    return e;
  }

  void main() {
    vec2 uv = vUv;
    vec3 color = sampleStage(uv, uStage);

    if (uLens.w > 0.5) {
      vec2 d = uv - uLens.xy;
      d.y /= uAspect;
      float r = length(d);
      if (r < uLens.z) {
        vec2 zoomed = uLens.xy + (uv - uLens.xy) / 2.5;
        color = sampleStage(zoomed, uLensStage);
      }
      float rim = smoothstep(uLens.z + 0.006, uLens.z, r) * smoothstep(uLens.z - 0.014, uLens.z - 0.004, r);
      vec2 dir = normalize(d + 1e-5);
      vec3 fringe = vec3(
        texture2D(tSrc, uv + dir * 0.006).r,
        texture2D(tSrc, uv).g,
        texture2D(tSrc, uv - dir * 0.006).b
      );
      color = mix(color, fringe + vec3(0.25, 0.8, 0.9) * 0.6, rim);
    }

    if (uCrt > 0.5) {
      float lines = 0.86 + 0.14 * sin(gl_FragCoord.y * 3.14159);
      vec2 v = uv - 0.5;
      color *= lines * (1.0 - dot(v, v) * 0.9);
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

export interface Rect { x: number; y: number; w: number; h: number }

export class InspectionScene {
  readonly renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(40, 1, 0.01, 60);
  private monitorCams: PerspectiveCamera[] = [];
  private wafer = new Group();
  private dies: InstancedMesh;
  private die = new Group();
  private ipu: Mesh;
  private traces: LineSegments;
  private dust: Points;
  private ringLight: Mesh;
  private filmMaterial: ShaderMaterial;
  private ipuMaterial: MeshStandardMaterial;
  private filter: ShaderMaterial;
  private quad: Mesh;
  private quadScene = new Scene();
  private quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private targets: WebGLRenderTarget[] = [];
  private macroTarget: WebGLRenderTarget;
  private disposables: { dispose(): void }[] = [];
  private selected = new Vector3();
  private dieHome = new Vector3();
  private width = 1;
  private height = 1;
  private pixelRatio = 1;
  /** World positions of each defect on the IPU top surface. */
  readonly defectPoints = defects.map(() => new Vector3());
  readonly labels: { name: string; position: Vector3 }[] = [];
  feedSize: number;

  constructor(canvas: HTMLCanvasElement, lowPower: boolean) {
    this.renderer = new WebGLRenderer({ canvas, antialias: !lowPower, alpha: false, powerPreference: lowPower ? 'low-power' : 'high-performance' });
    this.renderer.setClearColor(0x040708, 1);
    this.renderer.autoClear = false;
    this.feedSize = lowPower ? 256 : 512;
    this.scene.background = new Color('#040708');

    // Lights: cold cyan key, warm fill, rim.
    this.scene.add(new AmbientLight('#20323a', 0.9));
    const key = new DirectionalLight('#9fefff', 2.2);
    key.position.set(-3, 6, 2);
    this.scene.add(key);
    const fill = new DirectionalLight('#ffb37a', 0.6);
    fill.position.set(4, 3, -3);
    this.scene.add(fill);
    const rim = new PointLight('#5ff2ff', 6, 6);
    rim.position.set(0, 1.2, -1.4);
    this.scene.add(rim);

    // Wafer disc and die tiles with a thin-film interference look.
    this.filmMaterial = new ShaderMaterial({
      vertexShader: thinFilmVertex, fragmentShader: thinFilmFragment,
      uniforms: { uTime: { value: 0 }, uBase: { value: new Color('#0d1217') }, uSelected: { value: 0 } },
    });
    const disc = new Mesh(new CylinderGeometry(3, 3, 0.06, 128, 1), this.filmMaterial);
    disc.position.y = -0.03;
    this.wafer.add(disc);
    const notch = new Mesh(new BoxGeometry(0.18, 0.08, 0.1), new MeshStandardMaterial({ color: '#040708' }));
    notch.position.set(0, -0.02, 3);
    this.wafer.add(notch);

    const tile = 0.26;
    const gap = 0.03;
    const cells: Vector3[] = [];
    for (let i = -11; i <= 11; i++) {
      for (let j = -11; j <= 11; j++) {
        const x = i * (tile + gap);
        const z = j * (tile + gap);
        if (Math.hypot(Math.abs(x) + tile / 2, Math.abs(z) + tile / 2) < 2.86) cells.push(new Vector3(x, 0.015, z));
      }
    }
    const chosen = cells.reduce((best, c) => (c.distanceTo(new Vector3(0.58, 0, 0.29)) < best.distanceTo(new Vector3(0.58, 0, 0.29)) ? c : best), cells[0]);
    this.selected.copy(chosen);
    const tileGeometry = new BoxGeometry(tile, 0.03, tile);
    this.dies = new InstancedMesh(tileGeometry, this.filmMaterial, cells.length);
    const dummy = new Object3D();
    cells.forEach((cell, index) => {
      dummy.position.copy(cell);
      dummy.scale.setScalar(cell === chosen ? 0.0001 : 1);
      dummy.updateMatrix();
      this.dies.setMatrixAt(index, dummy.matrix);
    });
    this.wafer.add(this.dies);
    this.scene.add(this.wafer);

    // The selected die: a 1×1 floorplan, scaled to a tile while it sits in the wafer.
    const metal = (color: string, metalness = 0.6, roughness = 0.4) => new MeshStandardMaterial({ color, metalness, roughness });
    const base = new Mesh(new BoxGeometry(1, 0.05, 1), metal('#151c20', 0.5, 0.5));
    base.position.y = -0.025;
    this.die.add(base);
    const block = (w: number, h: number, d: number, x: number, z: number, material: MeshStandardMaterial, name?: string) => {
      const mesh = new Mesh(new BoxGeometry(w, h, d), material);
      mesh.position.set(x, h / 2, z);
      this.die.add(mesh);
      if (name) this.labels.push({ name, position: new Vector3(x, h + 0.02, z) });
      return mesh;
    };
    const core = metal('#33424d', 0.75, 0.3);
    for (let i = 0; i < 4; i++) block(0.2, 0.06, 0.2, -0.33 + (i % 2) * 0.23, -0.3 + Math.floor(i / 2) * 0.23, core, i === 0 ? 'CORES' : undefined);
    const cache = metal('#24333c', 0.6, 0.35);
    block(0.44, 0.045, 0.12, -0.22, 0.17, cache, 'CACHE');
    block(0.44, 0.045, 0.12, -0.22, 0.32, cache);
    const io = metal('#7a6531', 0.9, 0.3);
    block(0.96, 0.02, 0.04, 0, -0.46, io, 'I/O RING');
    block(0.96, 0.02, 0.04, 0, 0.46, io);
    block(0.04, 0.02, 0.96, -0.46, 0, io);
    block(0.04, 0.02, 0.96, 0.46, 0, io);

    const circuit = new CanvasTexture(paintCircuit(lowPower ? 512 : 1024));
    circuit.colorSpace = SRGBColorSpace;
    circuit.anisotropy = 4;
    this.disposables.push(circuit);
    this.ipuMaterial = new MeshStandardMaterial({
      color: '#ffffff', map: circuit, emissive: new Color('#38d8e6'), emissiveMap: circuit, emissiveIntensity: 0.35,
      metalness: 0.35, roughness: 0.55,
    });
    const side = metal('#1d2a2f', 0.6, 0.4);
    this.ipu = new Mesh(new BoxGeometry(0.38, 0.04, 0.38), [side, side, this.ipuMaterial, side, side, side]);
    this.ipu.position.set(0.22, 0.02, 0.22);
    this.die.add(this.ipu);
    this.labels.push({ name: 'IMAGE PROC.', position: new Vector3(0.22, 0.06, 0.22) });
    // Defects sit on the IPU top face (u → +x, v → +z).
    defects.forEach((defect, index) => {
      this.defectPoints[index].set(0.22 + (defect.u - 0.5) * 0.38, 0.041, 0.22 + (defect.v - 0.5) * 0.38);
    });

    // Emissive traces between blocks.
    const points = [
      -0.33, 0.07, -0.3, -0.1, 0.07, -0.3, -0.1, 0.07, -0.3, -0.1, 0.07, -0.07,
      -0.1, 0.07, -0.07, 0.22, 0.05, 0.03, -0.22, 0.05, 0.17, 0.03, 0.05, 0.17,
      0.03, 0.05, 0.17, 0.03, 0.05, 0.22, -0.33, 0.07, -0.07, -0.33, 0.05, 0.17,
      0.22, 0.05, 0.41, 0.22, 0.03, 0.45, 0.41, 0.05, 0.22, 0.45, 0.03, 0.22,
    ];
    const traceGeometry = new BufferGeometry();
    traceGeometry.setAttribute('position', new Float32BufferAttribute(points, 3));
    this.traces = new LineSegments(traceGeometry, new LineBasicMaterial({ color: '#6ff4ff', transparent: true, opacity: 0.8, blending: AdditiveBlending }));
    this.die.add(this.traces);

    this.dieHome.set(chosen.x, 0.03, chosen.z);
    this.die.position.copy(this.dieHome);
    this.die.scale.setScalar(tile);
    this.scene.add(this.die);

    // Ring light that appears over the bench.
    this.ringLight = new Mesh(new TorusGeometry(0.75, 0.012, 8, 64), new MeshBasicMaterial({ color: '#bff8ff' }));
    this.ringLight.rotation.x = Math.PI / 2;
    this.ringLight.visible = false;
    this.scene.add(this.ringLight);

    // Dust motes in the light beam.
    const dustCount = lowPower ? 220 : 700;
    const dust = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dust.set([(Math.random() - 0.5) * 6, Math.random() * 3, (Math.random() - 0.5) * 6], i * 3);
    }
    const dustGeometry = new BufferGeometry();
    dustGeometry.setAttribute('position', new Float32BufferAttribute(dust, 3));
    this.dust = new Points(dustGeometry, new PointsMaterial({ color: '#9fefff', size: 0.012, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }));
    this.scene.add(this.dust);

    // Post-process quad.
    this.filter = new ShaderMaterial({
      vertexShader: filterVertex, fragmentShader: filterFragment, depthTest: false, depthWrite: false,
      uniforms: {
        tSrc: { value: null }, uTexel: { value: new Vector2() }, uStage: { value: -1 }, uTime: { value: 0 },
        uScan: { value: 0 }, uGlow: { value: 0 }, uCrt: { value: 0 }, uLens: { value: new Vector4() },
        uAspect: { value: 1 }, uLensStage: { value: 0 },
      },
    });
    this.quad = new Mesh(new PlaneGeometry(2, 2), this.filter);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    for (let i = 0; i < 4; i++) {
      this.targets.push(new WebGLRenderTarget(this.feedSize, this.feedSize, { minFilter: LinearFilter, magFilter: LinearFilter }));
      this.monitorCams.push(new PerspectiveCamera(34, 1, 0.005, 20));
    }
    this.macroTarget = new WebGLRenderTarget(4, 4, { minFilter: LinearFilter, magFilter: LinearFilter });

    this.scene.traverse(object => {
      const mesh = object as Mesh;
      if (mesh.geometry) this.disposables.push(mesh.geometry);
      const material = mesh.material as { dispose?: () => void } | { dispose?: () => void }[] | undefined;
      if (Array.isArray(material)) material.forEach(m => m.dispose && this.disposables.push(m as { dispose(): void }));
      else if (material?.dispose) this.disposables.push(material as { dispose(): void });
    });
    // Pre-compile every material (scene + filter quad) in the background so the first frames don't hitch.
    void this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
    void this.renderer.compileAsync(this.quadScene, this.quadCamera).catch(() => undefined);
  }

  setSize(width: number, height: number, pixelRatio: number) {
    this.width = width;
    this.height = height;
    this.pixelRatio = pixelRatio;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
  }

  /** World position of the IPU block's centre, top surface. */
  ipuCenter(target = new Vector3()) {
    const point = this.ipu.getWorldPosition(target);
    point.y += 0.02 * this.die.scale.y;
    return point;
  }

  /** Place the die and main camera for dive progress d (0..1). Returns the readout phase. */
  setDive(d: number, time: number) {
    const lift = MathUtils.smoothstep(d, 0.32, 0.72);
    const land = MathUtils.smoothstep(d, 0.7, 1);
    this.wafer.rotation.y = time * 0.05 * (1 - lift);
    // The die stays in the wafer's rotating frame until it lifts.
    const spin = this.wafer.rotation.y;
    const home = this.dieHome.clone().applyAxisAngle(new Vector3(0, 1, 0), spin);
    this.die.rotation.y = spin * (1 - lift);
    this.die.position.set(home.x * (1 - lift), MathUtils.lerp(0.03, 0.9, lift), home.z * (1 - lift));
    this.die.scale.setScalar(MathUtils.lerp(0.26, 1.0, lift));
    this.dies.visible = lift < 0.999;
    this.wafer.position.y = -lift * 0.8;
    this.filmMaterial.uniforms.uTime.value = time;

    const ipu = this.ipuCenter();
    const waferView = new Vector3(Math.sin(0.6) * 6.2, 3.9, Math.cos(0.6) * 6.2);
    const dieView = this.die.position.clone().add(new Vector3(0.9, 1.25, 1.35));
    const topView = ipu.clone().add(new Vector3(0, 0.62, 0.02));
    const position = waferView.clone().lerp(dieView, lift).lerp(topView, land);
    const look = new Vector3(0, 0, 0).lerp(this.die.position, lift).lerp(ipu, land);
    this.camera.position.copy(position);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(look);
    this.camera.fov = MathUtils.lerp(40, 34, land);
    this.dust.visible = lift < 0.6;
    (this.dust.material as PointsMaterial).opacity = 0.55 * (1 - lift);
    this.dust.rotation.y = time * 0.02;
    this.traces.visible = lift > 0.2;
    (this.traces.material as LineBasicMaterial).opacity = 0.45 + 0.45 * Math.sin(time * 4);
    this.ringLight.visible = false;
    return d < 0.36 ? 0 : d < 0.72 ? 1 : 2;
  }

  /** Bench pose: the die is landed under the ring light. */
  setBench(time: number, heat: number) {
    this.setDive(1, time);
    this.dies.visible = false;
    this.wafer.visible = false;
    this.ringLight.visible = true;
    const ipu = this.ipuCenter();
    this.ringLight.position.copy(ipu).add(new Vector3(0, 0.75, 0));
    this.ipuMaterial.emissiveIntensity = 0.3 + 0.5 * heat + 0.08 * Math.sin(time * 3);
    (this.traces.material as LineBasicMaterial).opacity = 0.5 + 0.4 * Math.sin(time * (4 + heat * 14));
    // Four inspection cameras: top, 45° left, 45° right, low grazing.
    const poses = [
      new Vector3(0, 0.62, 0.001),
      new Vector3(-0.42, 0.42, 0.12),
      new Vector3(0.42, 0.42, 0.12),
      new Vector3(0.1, 0.12, 0.62),
    ];
    this.monitorCams.forEach((camera, i) => {
      camera.position.copy(ipu).add(poses[i]);
      camera.up.set(0, i === 0 ? 0 : 1, i === 0 ? -1 : 0);
      camera.lookAt(ipu);
    });
  }

  setWaferVisible(visible: boolean) { this.wafer.visible = visible; }

  defectWorld(index: number, target = new Vector3()) {
    this.die.updateMatrixWorld();
    return this.die.localToWorld(target.copy(this.defectPoints[index]));
  }

  labelWorld(index: number, target = new Vector3()) {
    this.die.updateMatrixWorld();
    return this.die.localToWorld(target.copy(this.labels[index].position));
  }

  /** Project a world point with the main or a monitor camera into a CSS-pixel rect. */
  project(point: Vector3, rect: Rect, camera: number | 'main') {
    const cam = camera === 'main' ? this.camera : this.monitorCams[camera];
    const v = point.clone().project(cam);
    return { x: rect.x + (v.x * 0.5 + 0.5) * rect.w, y: rect.y + (1 - (v.y * 0.5 + 0.5)) * rect.h, visible: v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 };
  }

  /** Full-canvas render of the dive. */
  renderDive() {
    this.wafer.visible = true;
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.renderer.setRenderTarget(null);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, this.width, this.height);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
  }

  private blit(target: WebGLRenderTarget, rect: Rect, options: { stage: number; crt: boolean; scan: number; glow: number; time: number; lens?: Vector4; lensStage?: number }) {
    const u = this.filter.uniforms;
    u.tSrc.value = target.texture;
    u.uTexel.value.set(1 / target.width, 1 / target.height);
    u.uStage.value = options.stage;
    u.uCrt.value = options.crt ? 1 : 0;
    u.uScan.value = options.scan;
    u.uGlow.value = options.glow;
    u.uTime.value = options.time;
    u.uLens.value.copy(options.lens ?? new Vector4());
    u.uLensStage.value = options.lensStage ?? options.stage;
    u.uAspect.value = rect.w / Math.max(1, rect.h);
    const y = this.height - rect.y - rect.h;
    this.renderer.setRenderTarget(null);
    this.renderer.setScissorTest(true);
    this.renderer.setScissor(rect.x, y, rect.w, rect.h);
    this.renderer.setViewport(rect.x, y, rect.w, rect.h);
    this.renderer.render(this.quadScene, this.quadCamera);
  }

  /**
   * Bench render: the macro view into `macro`, and the four feeds into `monitors`.
   * `live[i]` false keeps a feed's last frame (low-tier GPUs).
   */
  renderBench(macro: Rect, slot: Rect, monitors: Rect[], state: { stage: number; scans: number[]; glow: number; time: number; lens: { x: number; y: number; radius: number } | null; live: boolean[] }) {
    this.renderer.setRenderTarget(null);
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, this.width, this.height);
    this.renderer.clear();

    // Macro.
    // Keep the render target stable while the macro view animates into its slot.
    const mw = Math.max(4, Math.round(slot.w * this.pixelRatio));
    const mh = Math.max(4, Math.round(slot.h * this.pixelRatio));
    if (this.macroTarget.width !== mw || this.macroTarget.height !== mh) this.macroTarget.setSize(mw, mh);
    this.camera.aspect = macro.w / Math.max(1, macro.h);
    this.camera.updateProjectionMatrix();
    this.renderer.setRenderTarget(this.macroTarget);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.blit(this.macroTarget, macro, {
      stage: -1, crt: false, scan: 0, glow: state.glow, time: state.time,
      lens: state.lens ? new Vector4(state.lens.x, state.lens.y, state.lens.radius, 1) : undefined, lensStage: state.stage,
    });

    monitors.forEach((rect, i) => {
      if (!rect.w || !rect.h) return;
      const camera = this.monitorCams[i];
      camera.aspect = rect.w / rect.h;
      camera.updateProjectionMatrix();
      if (state.live[i]) {
        this.renderer.setScissorTest(false);
        this.renderer.setRenderTarget(this.targets[i]);
        this.renderer.clear();
        this.renderer.render(this.scene, camera);
      }
      this.blit(this.targets[i], rect, { stage: state.stage, crt: true, scan: state.scans[i], glow: state.glow, time: state.time });
    });
    this.renderer.setScissorTest(false);
  }

  dispose() {
    this.disposables.forEach(item => item.dispose());
    this.targets.forEach(target => target.dispose());
    this.macroTarget.dispose();
    this.filter.dispose();
    this.quad.geometry.dispose();
    this.dies.dispose();
    this.renderer.dispose();
  }
}
