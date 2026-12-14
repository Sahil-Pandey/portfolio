import { useFrame, useLoader } from '@react-three/fiber';
import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending, CanvasTexture, Color, InstancedMesh, MeshBasicMaterial,
  Object3D, SRGBColorSpace, TextureLoader, Uniform,
} from 'three';
import { candleHeights, isUpCandle } from '../../lib/market/chart';
import { markets } from '../../lib/market/runtime';
import { BakedNotes, type MarketRoot } from './MarketNotes';

const MoneyPhysics = lazy(() => import('./MarketMoney'));
const gateNames = ['INGEST', 'TRANSFORM', 'REPORT', 'DEPLOY'] as const;
const gold = new Color('#f5cf80');
const green = new Color('#8be2ab');
const red = new Color('#ff6656');
const dark = new Color('#2d6956');

const rainVertex = /* glsl */ `
varying vec2 paneUV;
void main() {
  paneUV = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const rainFragment = /* glsl */ `
uniform sampler2D windowPlate;
uniform float elapsed;
varying vec2 paneUV;
float hashPane(vec2 p) { return fract(sin(dot(p, vec2(47.42, 121.7))) * 56783.5); }
void main() {
  vec2 cell = paneUV * vec2(56.0, 8.0);
  cell.y += elapsed * (1.12 + hashPane(vec2(floor(cell.x), 1.0)) * 1.8);
  vec2 id = floor(cell);
  vec2 point = fract(cell) - vec2(.5, .48);
  point.x -= (hashPane(id) - .5) * .69;
  float drop = exp(-dot(point * vec2(10.7, 2.4), point * vec2(10.7, 2.4)));
  float trail = exp(-abs(point.x) * 24.0) * smoothstep(-.48, .27, point.y) * (1.0 - smoothstep(.27, .49, point.y));
  vec2 refract = vec2(point.x * drop * .032, (trail - drop) * .016);
  vec3 night = texture2D(windowPlate, clamp(paneUV + refract, 0.0, 1.0)).rgb;
  vec2 edge = smoothstep(vec2(0.0), vec2(.15), paneUV) * smoothstep(vec2(0.0), vec2(.15), 1.0 - paneUV);
  float mullion = 1.0 - smoothstep(.015, .04, abs(fract(paneUV.x * 8.0) - .5));
  vec3 glass = night * .20 + vec3(.10, .20, .14) * (drop * .19 + trail * .12);
  gl_FragColor = vec4(glass * (1.0 - mullion * .68), .39 * edge.x * edge.y);
}
`;

function RainGlass() {
  const plate = useLoader(TextureLoader, '/media/cme.jpg');
  const uniforms = useMemo(() => {
    plate.colorSpace = SRGBColorSpace;
    return { windowPlate: new Uniform(plate), elapsed: new Uniform(0) };
  }, [plate]);
  useFrame(({ clock }) => { uniforms.elapsed.value = clock.elapsedTime; });

  return (
    <mesh position={[0, 1.85, -12.1]}>
      <planeGeometry args={[23, 9]} />
      <shaderMaterial
        vertexShader={rainVertex} fragmentShader={rainFragment} uniforms={uniforms}
        transparent depthWrite={false} blending={AdditiveBlending}
      />
    </mesh>
  );
}

function NightWindows() {
  const buildings = useRef<InstancedMesh>(null);
  const windows = useRef<InstancedMesh>(null);

  useEffect(() => {
    const mesh = buildings.current;
    const lights = windows.current;
    if (!mesh || !lights) return;
    const pose = new Object3D();
    for (let i = 0; i < 24; i++) {
      const x = (i - 11.5) * .87;
      const height = 1.7 + i * 29 % 57 / 13;
      pose.position.set(x, -1.9 + height * .5, -13.3 - i % 3 * 1.2);
      pose.scale.set(.69 + i % 3 * .14, height, .8);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 3; col++) {
          pose.position.set(x - .17 + col * .17, -1.5 + row * height / 8, -12.89 - i % 3 * 1.2);
          pose.scale.set(.064, .075, .054);
          pose.updateMatrix();
          const index = i * 21 + row * 3 + col;
          lights.setMatrixAt(index, pose.matrix);
          lights.setColorAt(index, index * 19 % 100 > 58 ? gold : dark);
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    lights.instanceMatrix.needsUpdate = true;
    if (lights.instanceColor) lights.instanceColor.needsUpdate = true;
  }, []);

  return (
    <>
      <instancedMesh ref={buildings} args={[undefined, undefined, 24]} frustumCulled={false}>
        <boxGeometry args={[1,1,1]} /><meshBasicMaterial color="#10211e" />
      </instancedMesh>
      <instancedMesh ref={windows} args={[undefined, undefined, 504]} frustumCulled={false}>
        <boxGeometry args={[1,1,1]} /><meshBasicMaterial color="#75826e" />
      </instancedMesh>
    </>
  );
}

function CandleTerrain({ root }: { root: MarketRoot }) {
  const bodies = useRef<InstancedMesh>(null);
  const wicks = useRef<InstancedMesh>(null);
  const model = useMemo(() => new Object3D(), []);
  const previous = useRef<string | undefined>(undefined);
  const ink = useMemo(() => new Color(), []);

  useFrame(() => {
    if (!bodies.current || !wicks.current) return;
    const frame = root.current ? markets.get(root.current) : undefined;
    const trend = frame?.shorted ? 'selloff' : frame?.trend ?? 'steady';
    if (trend === previous.current) return;
    previous.current = trend;
    for (let row = 0; row < 3; row++) {
      candleHeights.forEach((value, index) => {
        const slot = row * candleHeights.length + index;
        const height = .41 + (trend === 'selloff' ? 81 - value : value) * (trend === 'rally' ? .043 : .030);
        const x = (index - 11.5) * .48;
        const z = -.88 - row * 2.9 - index * .055;
        model.position.set(x, -1.65 + height * .5, z);
        model.scale.set(.26, height, .33);
        model.updateMatrix();
        bodies.current!.setMatrixAt(slot, model.matrix);
        ink.copy(trend === 'selloff' ? red : isUpCandle(index) ? green : gold);
        if (row) ink.multiplyScalar(.78 - row * .18);
        bodies.current!.setColorAt(slot, ink);
        model.scale.set(.025, height + .39, .026);
        model.updateMatrix();
        wicks.current!.setMatrixAt(slot, model.matrix);
        wicks.current!.setColorAt(slot, ink);
      });
    }
    for (const mesh of [bodies.current, wicks.current]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <>
      <instancedMesh ref={bodies} args={[undefined, undefined, candleHeights.length * 3]} frustumCulled={false}>
        <boxGeometry args={[1,1,1]} />
        <meshBasicMaterial color="#c8ddd0" transparent opacity={.46} />
      </instancedMesh>
      <instancedMesh ref={wicks} args={[undefined, undefined, candleHeights.length * 3]} frustumCulled={false}>
        <boxGeometry args={[1,1,1]} /><meshBasicMaterial color="#b2cebc" />
      </instancedMesh>
    </>
  );
}

function Pipeline({ root }: { root: MarketRoot }) {
  const packets = useRef<InstancedMesh>(null);
  const gateMaterials = useRef<(MeshBasicMaterial | null)[]>([]);
  const phase = useRef(0);
  const pose = useMemo(() => new Object3D(), []);
  const signs = useMemo(() => gateNames.map(name => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 54;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#13271d';
    ctx.fillRect(0, 0, 256, 54);
    ctx.strokeStyle = '#82bd94';
    ctx.strokeRect(2, 2, 252, 50);
    ctx.fillStyle = '#e7f2d6';
    ctx.textAlign = 'center';
    ctx.font = '700 26px monospace';
    ctx.fillText(name, 128, 36);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    return map;
  }), []);

  useEffect(() => () => signs.forEach(texture => texture.dispose()), [signs]);

  useFrame((_, delta) => {
    if (!packets.current) return;
    const state = root.current ? markets.get(root.current) : undefined;
    const current = state?.gate ?? 0;
    phase.current = (phase.current + delta * (state?.active && current === 0 ? 1.4 : 1)) % 17;
    for (let i = 0; i < 64; i++) {
      const rail = i % 4;
      const travel = (phase.current * 1.7 + i * .22) % 9.0;
      pose.position.set(-4.48 + travel, .56 + rail * .12, 1.15 + rail * .13);
      pose.updateMatrix();
      packets.current.setMatrixAt(i, pose.matrix);
    }
    packets.current.instanceMatrix.needsUpdate = true;
    gateMaterials.current.forEach((material, i) => {
      if (material) material.color.copy(i === current ? gold : dark).multiplyScalar(i === current ? 2.1 : 1.1);
    });
  });

  return (
    <>
      {gateNames.map((name, index) => (
        <group key={name} position={[-3.85 + index * 2.48, .79, 1.34]} rotation={[0, Math.PI / 2, 0]}>
          <mesh>
            <torusGeometry args={[.48, .033, 6, 4]} />
            <meshBasicMaterial ref={material => { gateMaterials.current[index] = material; }} color="#78b792" toneMapped={false} />
          </mesh>
          <sprite position={[0,.68,0]} scale={[1.30,.28,1]}><spriteMaterial map={signs[index]} /></sprite>
        </group>
      ))}
      <instancedMesh ref={packets} args={[undefined, undefined, 64]} frustumCulled={false}>
        <boxGeometry args={[.083,.068,.068]} /><meshBasicMaterial color={[.67,1.55,1.05]} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

function Ash({ root }: { root: MarketRoot }) {
  const particles = useRef<InstancedMesh>(null);
  const pose = useMemo(() => new Object3D(), []);
  useFrame(() => {
    const mesh = particles.current;
    if (!mesh) return;
    const state = root.current ? markets.get(root.current) : undefined;
    const age = (performance.now() - (state?.burnAt ?? -Infinity)) / 1000;
    mesh.visible = age < 2.3;
    if (!mesh.visible) return;
    for (let i = 0; i < 48; i++) {
      const angle = i * 2.4;
      const speed = .1 + i % 9 * .04;
      pose.position.set(-.65 + Math.cos(angle) * speed * age * 2, -.51 + speed * age * 2, -.7 + Math.sin(angle) * speed * age * 2);
      pose.scale.setScalar(Math.max(.05, 1 - age / 2.3));
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={particles} args={[undefined, undefined, 48]} frustumCulled={false}>
      <boxGeometry args={[.046,.036,.036]} /><meshBasicMaterial color="#a9d258" />
    </instancedMesh>
  );
}

export function MarketWorld({ lowPower }: { lowPower: boolean }) {
  const root = useRef<HTMLElement | null>(null);
  useEffect(() => { root.current = document.querySelector('.experience'); }, []);

  return (
    <>
      <NightWindows />
      <Suspense fallback={null}><RainGlass /></Suspense>
      <CandleTerrain root={root} />
      <Pipeline root={root} />
      <Ash root={root} />
      <mesh position={[-.65,-.755,-.7]}>
        <boxGeometry args={[2.46,.19,1.44]} /><meshBasicMaterial color="#374b3d" />
      </mesh>
      <gridHelper args={[24, 28, '#3e8c67', '#20352b']} position={[0,-1.69,-3.9]} />
      {lowPower
        ? <BakedNotes root={root} />
        : <Suspense fallback={<BakedNotes root={root} />}><MoneyPhysics root={root} /></Suspense>}
    </>
  );
}
