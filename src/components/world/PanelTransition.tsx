import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Effect } from 'postprocessing';
import { Color, MathUtils, SRGBColorSpace, Texture, TextureLoader, Uniform, Vector2 } from 'three';
import { chapters } from '../../lib/chapters';
import { panelWipe } from '../../shaders/panelWipe';

export interface PanelFrame {
  level: number;
  progress: number;
  contentHeight: number;
}

const plates = ['/media/opening.webp', ...chapters.map(chapter => chapter.artwork)];

class PanelWipe extends Effect {
  constructor() {
    const values = new Map<string, Uniform>([
      ['outgoingPlate', new Uniform(null)], ['incomingPlate', new Uniform(null)],
      ['outgoingSize', new Uniform(new Vector2(1, 1))], ['incomingSize', new Uniform(new Vector2(1, 1))],
      ['incomingInk', new Uniform(new Color())], ['panelProgress', new Uniform(0)],
      ['panelLevel', new Uniform(0)], ['arcadeIncoming', new Uniform(0)],
      ['contentHeight', new Uniform(1)],
    ]);
    super('PanelWipe', panelWipe, { uniforms: values });
  }

  show(frame: PanelFrame, outgoing: Texture, incoming: Texture | null) {
    this.uniforms.get('outgoingPlate')!.value = outgoing;
    this.uniforms.get('incomingPlate')!.value = incoming ?? outgoing;
    this.uniforms.get('outgoingSize')!.value.set(outgoing.image.width, outgoing.image.height);
    if (incoming) this.uniforms.get('incomingSize')!.value.set(incoming.image.width, incoming.image.height);
    this.uniforms.get('incomingInk')!.value.set(chapters[frame.level - 1].color);
    this.uniforms.get('panelProgress')!.value = frame.progress;
    this.uniforms.get('panelLevel')!.value = frame.level;
    this.uniforms.get('arcadeIncoming')!.value = incoming ? 0 : 1;
    this.uniforms.get('contentHeight')!.value = frame.contentHeight;
  }

  reset() {
    this.uniforms.get('panelProgress')!.value = 0;
  }
}

/** The wipe is rendered in the existing world composer, without another WebGL canvas. */
export function usePanelTransition(frame: RefObject<PanelFrame>) {
  const effect = useMemo(() => new PanelWipe(), []);
  const host = useRef<HTMLElement | null>(null);
  const textures = useRef<(Texture | null)[]>([]);
  const previous = useRef({ level: 0, progress: 0, contentHeight: 1 });

  useEffect(() => {
    host.current = document.querySelector('.world-layer');
    const loader = new TextureLoader();
    const loaded = plates.map(url => {
      if (!url) return null;
      const texture = loader.load(url);
      texture.colorSpace = SRGBColorSpace;
      return texture;
    });
    textures.current = loaded;
    return () => {
      host.current?.removeAttribute('data-panel-active');
      host.current?.style.removeProperty('--panel-opacity');
      host.current = null;
      textures.current = [];
      loaded.forEach(texture => texture?.dispose());
      effect.dispose();
    };
  }, [effect]);

  useFrame(() => {
    const next = frame.current;
    const last = previous.current;
    const outgoing = textures.current[next.level - 1];
    const incoming = textures.current[next.level];
    const active = next.level > 0 && next.progress > 0 && next.progress < 1 &&
      outgoing?.image && (next.level === plates.length - 1 || incoming?.image);
    if (!active || !outgoing) {
      if (last.level) {
        host.current?.removeAttribute('data-panel-active');
        host.current?.style.removeProperty('--panel-opacity');
        effect.reset();
        last.level = 0;
      }
      return;
    }
    if (next.level === last.level && next.progress === last.progress && next.contentHeight === last.contentHeight) return;

    effect.show(next, outgoing, incoming ?? null);
    if (!last.level) host.current?.setAttribute('data-panel-active', '');
    const opacity = MathUtils.smoothstep(next.progress, 0, 0.09) * (1 - MathUtils.smoothstep(next.progress, 0.79, 1));
    host.current?.style.setProperty('--panel-opacity', String(opacity));
    Object.assign(last, next);
  });

  return effect;
}
