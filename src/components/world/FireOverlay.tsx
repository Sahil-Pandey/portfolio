import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Effect } from 'postprocessing';
import {
  DataTexture, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, PlaneGeometry, RedFormat, RGBAFormat,
  Scene, ShaderMaterial, SRGBColorSpace, Texture, TextureLoader, Uniform, Vector2, Vector4, WebGLRenderTarget,
} from 'three';
import { FIELD_HEIGHT, FIELD_WIDTH, FireField, hoseRadius } from '../../lib/firefight/field';
import { firefights } from '../../lib/firefight/runtime';
import { fireDisplay, fireSimulation } from '../../shaders/firefight';

function makeDisplayUniforms() {
  return {
    heatMask: new Uniform<Texture | null>(null),
    firePlate: new Uniform<Texture | null>(null),
    fireRect: new Uniform(new Vector4()),
    hit: new Uniform(new Vector2(.48, .69)),
    fireTime: new Uniform(0),
    fireMode: new Uniform(0),
    fireSpray: new Uniform(0),
    fireRise: new Uniform(0),
    impactHeat: new Uniform(0),
  };
}

class FireOverlay extends Effect {
  readonly inputs: ReturnType<typeof makeDisplayUniforms>;
  constructor() {
    const inputs = makeDisplayUniforms();
    super('Firefight', fireDisplay, { uniforms: new Map<string, Uniform>(Object.entries(inputs)) });
    this.inputs = inputs;
  }
}

function createSimulation(size: number) {
  const fuel = new FireField().fuel;
  const data = Uint8Array.from(fuel, value => Math.round(value * 255));
  const mask = new DataTexture(data, FIELD_WIDTH, FIELD_HEIGHT, RedFormat);
  mask.minFilter = LinearFilter;
  mask.magFilter = LinearFilter;
  mask.needsUpdate = true;
  const uniforms = {
    previousHeat: { value: null as Texture | null },
    fuelMask: { value: mask },
    pixel: { value: new Vector2(1 / size, 1 / size) },
    impact: { value: new Vector2() },
    brush: { value: new Vector2() },
    seconds: { value: 0 },
    wetting: { value: 0 },
    initialize: { value: 1 },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 fieldUv; void main() { fieldUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: fireSimulation,
    depthTest: false,
    depthWrite: false,
  });
  const geometry = new PlaneGeometry(2, 2);
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new Scene();
  scene.add(mesh);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const createTarget = () => new WebGLRenderTarget(size, size, {
    type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter,
    depthBuffer: false, stencilBuffer: false,
  });
  let read = createTarget();
  let write = createTarget();

  return {
    mask, uniforms, scene, camera,
    get read() { return read; },
    get write() { return write; },
    swap() { [read, write] = [write, read]; },
    dispose() { read.dispose(); write.dispose(); mask.dispose(); material.dispose(); geometry.dispose(); },
  };
}

/** Shares the portfolio renderer and discards the floating-point targets on exit. */
export function useFireOverlay(lowPower: boolean) {
  const renderer = useThree(state => state.gl);
  const overlay = useMemo(() => new FireOverlay(), []);
  const view = useRef<HTMLElement | null>(null);
  const host = useRef<HTMLElement | null>(null);
  const title = useRef<HTMLElement | null>(null);
  const experience = useRef<HTMLElement | null>(null);
  const plate = useRef<Texture | null>(null);
  const simulation = useRef<ReturnType<typeof createSimulation> | null>(null);
  const attempt = useRef(-1);
  const lastInset = useRef('');
  const supported = useRef(false);

  useEffect(() => {
    host.current = document.querySelector('.world-layer');
    experience.current = host.current?.closest<HTMLElement>('.experience') ?? null;
    title.current = experience.current?.querySelector<HTMLElement>('#ebay .level-card-artboard') ?? null;
    supported.current = renderer.extensions.has('EXT_color_buffer_float');
    plate.current = new TextureLoader().load('/media/ebay.webp');
    plate.current.colorSpace = SRGBColorSpace;
    return () => {
      host.current?.removeAttribute('data-fire-view');
      host.current?.style.removeProperty('--fire-inset');
      view.current?.removeAttribute('data-fire-gpu');
      simulation.current?.dispose();
      simulation.current = null;
      attempt.current = -1;
      plate.current?.dispose();
      overlay.dispose();
    };
  }, [overlay, renderer]);

  useFrame(({ clock }, delta) => {
    const currentHost = host.current;
    const inputs = overlay.inputs;
    if (!currentHost || !experience.current) return;
    const game = firefights.get(experience.current);
    const board = game?.state === 'active' ? game.board : null;
    const boardBounds = board?.getBoundingClientRect();
    const intro = title.current;
    const titleProgress = Number(intro?.closest<HTMLElement>('[data-level-intro]')?.style.getPropertyValue('--level-progress') || 0);
    const introBounds = intro?.getBoundingClientRect();
    const useBoard = Boolean(boardBounds && boardBounds.bottom > 0 && boardBounds.top < innerHeight);
    const useIntro = !useBoard && !currentHost.hasAttribute('data-panel-active') &&
      titleProgress > .88 && Boolean(introBounds && introBounds.bottom > 0.46 * innerHeight && introBounds.top < 0.2 * innerHeight);
    const showing = supported.current && Boolean(plate.current?.image) && (useBoard || useIntro);

    if (!showing) {
      if (view.current) {
        view.current.removeAttribute('data-fire-gpu');
        view.current = null;
        currentHost.removeAttribute('data-fire-view');
        currentHost.style.removeProperty('--fire-inset');
        lastInset.current = '';
      }
      if (simulation.current) {
        simulation.current.dispose();
        simulation.current = null;
      }
      inputs.fireMode.value = 0;
      return;
    }

    const element = useBoard ? board! : intro!;
    const rect = useBoard ? boardBounds! : introBounds!;
    const size = lowPower ? 128 : 256;
    if (!simulation.current || simulation.current.read.width !== size) {
      simulation.current?.dispose();
      simulation.current = createSimulation(size);
      attempt.current = -1;
    }
    const sim = simulation.current;
    if (view.current !== element) {
      view.current?.removeAttribute('data-fire-gpu');
      view.current = element;
      if (useBoard) element.setAttribute('data-fire-gpu', '');
      currentHost.setAttribute('data-fire-view', useBoard ? 'board' : 'intro');
    }

    const top = Math.max(rect.top, document.querySelector<HTMLElement>('.site-header')?.offsetHeight ?? 0);
    const inset = [top, innerWidth - rect.right, innerHeight - rect.bottom, rect.left]
      .map(value => Math.round(Math.max(0, value)) + 'px').join(' ');
    if (inset !== lastInset.current) {
      currentHost.style.setProperty('--fire-inset', inset);
      lastInset.current = inset;
    }

    inputs.fireMode.value = useBoard ? 1 : 2;
    inputs.fireRect.value.set(rect.left / innerWidth, (innerHeight - rect.bottom) / innerHeight, rect.width / innerWidth, rect.height / innerHeight);
    inputs.firePlate.value = plate.current;
    inputs.fireTime.value = clock.elapsedTime;
    inputs.fireRise.value = useBoard ? 1 : Math.min(1, (titleProgress - .88) * 8.4);
    inputs.fireSpray.value = 0;
    inputs.heatMask.value = sim.mask;

    if (!useBoard || !game) return;

    const { spray, aim } = game;
    const fresh = attempt.current !== game.attempt;
    const [radiusX, radiusY] = hoseRadius(spray?.wide ?? false);
    sim.uniforms.previousHeat.value = sim.read.texture;
    sim.uniforms.impact.value.set(aim.x, aim.y);
    sim.uniforms.brush.value.set(radiusX, radiusY);
    sim.uniforms.seconds.value = Math.min(0.045, delta);
    sim.uniforms.wetting.value = Number(Boolean(spray));
    sim.uniforms.initialize.value = Number(fresh);
    attempt.current = game.attempt;

    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(sim.write);
    renderer.render(sim.scene, sim.camera);
    renderer.setRenderTarget(before);
    sim.swap();

    inputs.heatMask.value = sim.read.texture;
    inputs.hit.value.set(aim.x, aim.y);
    inputs.fireSpray.value = Number(Boolean(spray));
    const ix = Math.min(FIELD_WIDTH - 1, Math.floor(aim.x * FIELD_WIDTH));
    const iy = Math.min(FIELD_HEIGHT - 1, Math.floor(aim.y * FIELD_HEIGHT));
    inputs.impactHeat.value = game.field.heat[iy * FIELD_WIDTH + ix];
  });

  return overlay;
}
