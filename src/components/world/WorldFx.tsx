import { useEffect, useMemo, type RefObject } from 'react';
import { Bloom, ChromaticAberration, EffectComposer, Noise, Vignette } from '@react-three/postprocessing';
import { BlendFunction, Effect } from 'postprocessing';
import { Vector2 } from 'three';
import { usePanelTransition, type PanelFrame } from './PanelTransition';

export const defaultPasses = {
  bloom: true,
  noise: true,
  vignette: true,
  aberration: true,
  ink: true,
};

export type WorldPasses = typeof defaultPasses;

class ComicInk extends Effect {
  constructor() {
    super('ComicInk', /* glsl */ `
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        const vec3 luma = vec3(0.2126, 0.7152, 0.0722);
        float tone = dot(inputColor.rgb, luma);
        float neighbour = dot(texture2D(inputBuffer, uv + texelSize * vec2(1.5, 1.5)).rgb, luma);
        float edge = smoothstep(0.06, 0.38, abs(tone - neighbour));
        vec2 cell = fract(uv * resolution / 5.5) - 0.5;
        float dotMask = 1.0 - smoothstep(0.19, 0.33, length(cell));
        float shadows = 1.0 - smoothstep(0.08, 0.54, tone);
        vec3 inked = inputColor.rgb * (1.0 - 0.24 * edge - 0.26 * shadows * dotMask);
        outputColor = vec4(inked, inputColor.a);
      }
    `);
  }
}

export function WorldFx({ passes, lowPower, panel }: { passes: WorldPasses; lowPower: boolean; panel: RefObject<PanelFrame> }) {
  const ink = useMemo(() => new ComicInk(), []);
  const rgbOffset = useMemo(() => new Vector2(0.00042, 0.00021), []);
  const transition = usePanelTransition(panel);
  useEffect(() => () => ink.dispose(), [ink]);

  const effects = [
    passes.bloom && !lowPower ? <Bloom key="bloom" intensity={0.6} luminanceThreshold={1} luminanceSmoothing={0.18} mipmapBlur /> : null,
    passes.noise && !lowPower ? <Noise key="noise" blendFunction={BlendFunction.SOFT_LIGHT} opacity={0.16} /> : null,
    passes.vignette ? <Vignette key="vignette" offset={0.23} darkness={0.54} /> : null,
    passes.aberration && !lowPower ? <ChromaticAberration key="aberration" offset={rgbOffset} radialModulation modulationOffset={0.65} /> : null,
    passes.ink ? <primitive key="ink" object={ink} dispose={null} /> : null,
    <primitive key="panels" object={transition} dispose={null} />,
  ].filter((effect) => effect !== null);

  return <EffectComposer multisampling={0}>{effects}</EffectComposer>;
}
