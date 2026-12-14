import {
  CanvasTexture, Color, DataTexture, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RGBAFormat,
  LinearSRGBColorSpace, NoColorSpace, Scene, ShaderMaterial, Texture, UnsignedByteType, Vector2, Vector4, WebGLRenderer,
} from 'three';
import { comicFireFragment, comicFireVertex, fireBands } from '../../shaders/fire/comicFire';

import { FUEL_H, FUEL_W } from './fuel';

export { FUEL_H, FUEL_W };

export interface FireOptions {
  backdrop?: HTMLCanvasElement | null;
  lowPower?: boolean;
}

/** One WebGL canvas that draws the comic fire (and, in scene mode, the rack plate behind it). */
export class FireRenderer {
  /** Write fuel here (0..255, y up). `render` turns it into rising plumes. */
  readonly fuel = new Uint8Array(FUEL_W * FUEL_H);
  private rise = new Uint8Array(FUEL_W * FUEL_H * 4);
  /** Per-row decay of the short front plume and the tall back plume. */
  decay = { front: 0.93, back: 0.962 };
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private material: ShaderMaterial;
  private geometry = new PlaneGeometry(2, 2);
  private fuelTexture: DataTexture;
  private backdropTexture: CanvasTexture | null = null;
  private maskTexture: CanvasTexture | null = null;

  constructor(canvas: HTMLCanvasElement, options: FireOptions = {}) {
    this.renderer = new WebGLRenderer({
      canvas, alpha: !options.backdrop, antialias: false, premultipliedAlpha: true,
      powerPreference: options.lowPower ? 'low-power' : 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.fuelTexture = new DataTexture(this.rise, FUEL_W, FUEL_H, RGBAFormat, UnsignedByteType);
    this.fuelTexture.minFilter = LinearFilter;
    this.fuelTexture.magFilter = LinearFilter;
    this.fuelTexture.needsUpdate = true;

    if (options.backdrop) {
      this.backdropTexture = new CanvasTexture(options.backdrop);
      // Raw sRGB values: the shader writes them straight to the sRGB canvas.
      this.backdropTexture.colorSpace = NoColorSpace;
      this.backdropTexture.minFilter = LinearFilter;
    }

    const color = (hex: string) => new Color().setStyle(hex, LinearSRGBColorSpace);
    this.material = new ShaderMaterial({
      vertexShader: comicFireVertex,
      fragmentShader: comicFireFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uFuel: { value: this.fuelTexture },
        uBackdrop: { value: this.backdropTexture as Texture | null },
        uMask: { value: null as Texture | null },
        uUseBackdrop: { value: options.backdrop ? 1 : 0 },
        uUseMask: { value: 0 },
        uMaskFill: { value: 0 },
        uMaskRect: { value: new Vector4(0, 0, 1, 1) },
        uRes: { value: new Vector2(1, 1) },
        uTime: { value: 0 },
        uStepFps: { value: 12 },
        uIntensity: { value: 1 },
        uHaze: { value: options.lowPower ? 0 : 1 },
        uSmoke: { value: 1 },
        uBackLayer: { value: options.lowPower ? 0 : 1 },
        uC0: { value: color(fireBands.deepRed) },
        uC1: { value: color(fireBands.orange) },
        uC2: { value: color(fireBands.amber) },
        uC3: { value: color(fireBands.core) },
        uInk: { value: color(fireBands.ink) },
        uOutline: { value: 0.035 },
      },
    });
    const mesh = new Mesh(this.geometry, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    // Compile the shader off the main thread (KHR_parallel_shader_compile) before the first frame,
    // so the fire doesn't hitch the scroll the first time it appears.
    void this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
  }

  get uniforms() { return this.material.uniforms; }

  setSize(width: number, height: number, pixelRatio: number) {
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.material.uniforms.uRes.value.set(width, height);
  }

  setMask(mask: HTMLCanvasElement | null, rect?: { x: number; y: number; w: number; h: number }) {
    if (!mask) {
      this.material.uniforms.uUseMask.value = 0;
      return;
    }
    if (!this.maskTexture || this.maskTexture.image !== mask) {
      this.maskTexture?.dispose();
      this.maskTexture = new CanvasTexture(mask);
      this.maskTexture.minFilter = LinearFilter;
    }
    this.maskTexture.needsUpdate = true;
    this.material.uniforms.uMask.value = this.maskTexture;
    this.material.uniforms.uUseMask.value = 1;
    if (rect) this.material.uniforms.uMaskRect.value.set(rect.x, rect.y, rect.w, rect.h);
  }

  backdropChanged() {
    if (this.backdropTexture) this.backdropTexture.needsUpdate = true;
  }

  /** Propagate fuel upward column by column: smooth plumes, no stacked copies. */
  private buildRise() {
    const { fuel, rise } = this;
    const { front, back } = this.decay;
    for (let x = 0; x < FUEL_W; x++) {
      let r = 0;
      let g = 0;
      for (let y = 0; y < FUEL_H; y++) {
        const i = y * FUEL_W + x;
        const f = fuel[i];
        r = f > r * front ? f : r * front;
        g = f > g * back ? f : g * back;
        const o = i * 4;
        rise[o] = r;
        rise[o + 1] = g;
        rise[o + 2] = f;
        rise[o + 3] = 255;
      }
    }
  }

  render(time: number) {
    this.buildRise();
    this.fuelTexture.needsUpdate = true;
    this.material.uniforms.uTime.value = time;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.fuelTexture.dispose();
    this.backdropTexture?.dispose();
    this.maskTexture?.dispose();
    this.material.dispose();
    this.geometry.dispose();
    this.renderer.dispose();
  }
}
