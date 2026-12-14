import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { AdditiveBlending, Color, InstancedMesh, Object3D, Uniform, Vector2 } from 'three';
import { firefights } from '../../lib/firefight/runtime';

const COUNT = 1024;
const standby = new Color('#47946f');
const alarm = new Color('#ff3020');
const allClear = new Color('#a8f67a');

const emberVertex = /* glsl */ `
uniform float time;
uniform float activeHeat;
uniform vec2 aim;
varying float glow;

void main() {
  vec3 p = position;
  float phase = fract(p.y + time * (0.16 + fract(p.x * 3.41) * 0.17));
  vec2 flow = vec2(cos(p.z * 0.61 + time * 0.72), -cos(p.x * 1.4 + phase * 7.2));
  p.xz += flow * (.13 + phase * .18);
  p.x += (aim.x - .5) * phase * .88;
  p.y = -2.05 + phase * 4.3;
  glow = sin(phase * 3.14159) * activeHeat;
  vec4 view = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp((8.0 + fract(position.x * 83.1) * 11.0) / max(1.0,-view.z), 1.0, 5.5);
}
`;
const emberFragment = /* glsl */ `
varying float glow;
void main() {
  float roundness = 1.0 - smoothstep(0.15, 0.5, length(gl_PointCoord - 0.5));
  gl_FragColor = vec4(1.0, .30 + .33 * roundness, .09, glow * roundness * .72);
}
`;

export function ServiceCorridor({ lowPower }: { lowPower: boolean }) {
  const leds = useRef<InstancedMesh>(null);
  const root = useRef<HTMLElement | null>(null);
  const lastPaint = useRef(-1);
  const ink = useMemo(() => new Color(), []);
  const count = lowPower ? 300 : 2000;
  const embers = useMemo(() => {
    const points = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      points.set([(i * 37 % 215) / 32 - 3.35, (i * 41 % 223) / 223, -(i * 91 % 419) / 21], 3 * i);
    }
    return points;
  }, [count]);
  const uniforms = useMemo(() => ({
    time: new Uniform(0), activeHeat: new Uniform(0.32), aim: new Uniform(new Vector2(.5, .7)),
  }), []);

  useEffect(() => {
    const mesh = leds.current;
    if (!mesh) return;
    root.current = document.querySelector('.experience');
    const transform = new Object3D();
    for (let i = 0; i < COUNT; i++) {
      const rack = Math.floor(i / 64);
      const slot = i % 64;
      transform.position.set(
        (rack % 2 ? 1 : -1) * (3.3 + (slot % 8) * 0.075),
        -1.6 + Math.floor(slot / 8) * .24,
        -Math.floor(rack / 2) * 1.48 - .33 - (slot % 8) * .066,
      );
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
      mesh.setColorAt(i, standby);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame(({ clock }) => {
    const mesh = leds.current;
    if (!mesh || !root.current) return;
    const time = clock.elapsedTime;
    const game = firefights.get(root.current);
    const victory = game?.state === 'resolved';
    const intensity = victory ? 0 : game?.state === 'active' ? 1 - game.progress : 0.51;
    const progress = Number(root.current.querySelector<HTMLElement>('#ebay [data-level-intro]')?.style.getPropertyValue('--level-progress') || 0);
    uniforms.time.value = time;
    uniforms.activeHeat.value = intensity * Math.max(.2, progress);
    if (game?.aim) uniforms.aim.value.set(game.aim.x, game.aim.y);
    if (time - lastPaint.current < .085) return;
    lastPaint.current = time;
    const cleared = victory ? (performance.now() - game.resolvedAt) / 740 : 0;
    for (let i = 0; i < COUNT; i++) {
      const depth = Math.floor(i / 128) / 7;
      const wave = Math.max(0, Math.sin(progress * 7.5 - depth * 4.3 + time * 0.95));
      const band = (i % 64) * .003;
      ink.copy(victory ? (cleared >= depth * .9 + band ? allClear : alarm) : standby);
      if (!victory) ink.lerp(alarm, Math.max(0, wave - band) * intensity);
      mesh.setColorAt(i, ink);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={leds} args={[undefined, undefined, COUNT]} frustumCulled={false}>
        <boxGeometry args={[.045, .022, .034]} />
        <meshBasicMaterial color={[1.65, 1.48, 1.24]} toneMapped={false} />
      </instancedMesh>
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[embers, 3]} />
        </bufferGeometry>
        <shaderMaterial uniforms={uniforms} vertexShader={emberVertex} fragmentShader={emberFragment} transparent depthWrite={false} blending={AdditiveBlending} />
      </points>
    </>
  );
}
