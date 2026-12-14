import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { arcades } from '../../lib/arcade/runtime';
import { fontStack } from '../../lib/fonts';

interface ProjectSpec {
  name: string;
  genre: string;
  ink: string;
  deep: string;
  glyph: string;
}

const PROJECTS: ProjectSpec[] = [
  { name: 'FLIPKART GRID', genre: 'MACHINE LEARNING', ink: '#e7b4ff', deep: '#241436', glyph: 'GRID' },
  { name: 'CHATTY', genre: 'REAL-TIME CHAT', ink: '#9dccff', deep: '#101c2e', glyph: '•••' },
  { name: 'COVIDB', genre: 'HEALTH RECORDS', ink: '#86efbe', deep: '#0f2419', glyph: '+' },
  { name: 'HOMIE MUSIC', genre: 'MUSIC PLAYER', ink: '#ffdf9e', deep: '#2a1e0c', glyph: '♪' },
];

const NEON = '#dda9ff';
const MONO = fontStack('mono');

function marqueeTexture(spec: ProjectSpec): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = spec.deep;
  ctx.fillRect(0, 0, 512, 128);
  // Neon border like a backlit marquee retainer.
  ctx.strokeStyle = spec.ink;
  ctx.lineWidth = 6;
  ctx.strokeRect(9, 9, 494, 110);
  ctx.fillStyle = spec.ink;
  ctx.font = `700 50px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (ctx.measureText(spec.name).width > 452) ctx.font = `700 36px ${MONO}`;
  ctx.fillText(spec.name, 256, 58);
  ctx.font = `700 17px ${MONO}`;
  ctx.fillStyle = '#b9a8d6';
  ctx.fillText(spec.genre, 256, 98);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function sideTexture(spec: ProjectSpec): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = spec.deep;
  ctx.fillRect(0, 0, 128, 256);
  // Diagonal art-deco stripes, like classic cabinet side art.
  ctx.strokeStyle = spec.ink;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 8;
  for (let i = -256; i < 384; i += 40) {
    ctx.beginPath();
    ctx.moveTo(i, 256);
    ctx.lineTo(i + 256, 0);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(74, 128);
  ctx.rotate(-Math.PI / 2);
  ctx.font = `700 30px ${MONO}`;
  ctx.fillStyle = spec.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.glyph, 0, 0);
  ctx.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface CabinetSpec extends ProjectSpec {
  phase: number;
  marquee: THREE.CanvasTexture;
  side: THREE.CanvasTexture;
  screenCanvas: HTMLCanvasElement;
  screenTexture: THREE.CanvasTexture;
  lastDraw: number;
}

/** Redraw one cabinet's attract-mode screen in place (bouncing glyph, scanlines, INSERT COIN). */
function drawScreen(spec: CabinetSpec, t: number): void {
  const ctx = spec.screenCanvas.getContext('2d')!;
  ctx.fillStyle = '#05060a';
  ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = spec.ink;
  ctx.globalAlpha = 0.26;
  for (let y = 4; y < 192; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = spec.ink;
  ctx.font = `700 34px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const bounce = Math.sin(t * 2.2 + spec.phase) * 30;
  ctx.fillText(spec.glyph, 128 + Math.cos(t * 1.4 + spec.phase) * 46, 88 + bounce);
  if (Math.sin(t * 3.4 + spec.phase) > -0.25) {
    ctx.font = `700 15px ${MONO}`;
    ctx.fillStyle = '#f4ecff';
    ctx.fillText('INSERT COIN', 128, 164);
  }
  spec.screenTexture.needsUpdate = true;
}

let cachedExperience: HTMLElement | null | undefined;

function readFrame() {
  if (typeof document === 'undefined') return undefined;
  if (cachedExperience === undefined) {
    cachedExperience = document.querySelector<HTMLElement>('.experience');
  }
  return cachedExperience ? arcades.get(cachedExperience) : undefined;
}

interface CabinetProps {
  spec: CabinetSpec;
  index: number;
  position: [number, number, number];
  lowPower: boolean;
}

function Cabinet({ spec, index, position, lowPower }: CabinetProps) {
  const group = useRef<THREE.Group>(null);
  const screen = useRef<THREE.Mesh>(null);
  const trimMaterial = useRef<THREE.MeshStandardMaterial>(null);
  const ring = useRef<THREE.Mesh>(null);
  const ringMaterial = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(state => {
    const t = state.clock.elapsedTime;
    if (group.current && !lowPower) {
      // Idle sway, each cabinet out of phase with its neighbours.
      group.current.rotation.y = Math.sin(t * 0.45 + spec.phase) * 0.07;
      group.current.rotation.x = Math.sin(t * 0.3 + spec.phase) * 0.012;
    }
    // Attract mode: throttle redraws (harder on lowPower).
    const interval = lowPower ? 0.1 : 0.033;
    if (t - spec.lastDraw >= interval) {
      spec.lastDraw = t;
      drawScreen(spec, t);
    }
    if (trimMaterial.current) {
      trimMaterial.current.emissiveIntensity = 0.55 + Math.sin(t * 2 + spec.phase) * 0.25;
    }
    if (screen.current) {
      // CRT flicker.
      (screen.current.material as THREE.MeshBasicMaterial).color.setScalar(
        0.84 + Math.sin(t * 23 + spec.phase * 4) * 0.07,
      );
    }
    // The cabinet matching the DOM shelf selection gets a pulsing floor ring.
    const selected = readFrame()?.selected ?? 0;
    const on = selected === index;
    if (ring.current && ringMaterial.current) {
      ring.current.visible = on;
      if (on) {
        ringMaterial.current.opacity = 0.45 + Math.sin(t * 3) * 0.2;
        ring.current.rotation.z = t * 0.6;
      }
    }
  });

  return (
    <group ref={group} position={position}>
      {/* Body */}
      <mesh position={[0, 1.05, 0]}>
        <boxGeometry args={[1.15, 2.1, 0.85]} />
        <meshStandardMaterial color="#171420" roughness={0.55} metalness={0.25} />
      </mesh>
      {/* Neon crown trim */}
      <mesh position={[0, 2.14, 0]}>
        <boxGeometry args={[1.2, 0.1, 0.9]} />
        <meshStandardMaterial ref={trimMaterial} color={NEON} emissive={NEON} emissiveIntensity={0.6} toneMapped={false} />
      </mesh>
      {/* Marquee */}
      <mesh position={[0, 1.86, 0.436]}>
        <planeGeometry args={[1.06, 0.32]} />
        <meshBasicMaterial map={spec.marquee} toneMapped={false} />
      </mesh>
      {/* Screen */}
      <mesh ref={screen} position={[0, 1.28, 0.436]} rotation={[-0.16, 0, 0]}>
        <planeGeometry args={[0.92, 0.72]} />
        <meshBasicMaterial map={spec.screenTexture} toneMapped={false} />
      </mesh>
      {/* Control deck */}
      <mesh position={[0, 0.86, 0.52]} rotation={[-0.5, 0, 0]}>
        <boxGeometry args={[1.06, 0.34, 0.1]} />
        <meshStandardMaterial color="#221c30" roughness={0.4} metalness={0.3} />
      </mesh>
      {/* Joystick + buttons */}
      <mesh position={[-0.18, 0.99, 0.58]}>
        <cylinderGeometry args={[0.022, 0.032, 0.13, 8]} />
        <meshStandardMaterial color={spec.ink} emissive={spec.ink} emissiveIntensity={0.4} toneMapped={false} />
      </mesh>
      <mesh position={[0.06, 0.96, 0.6]}>
        <sphereGeometry args={[0.034, 10, 10]} />
        <meshStandardMaterial color="#ff8854" emissive="#ff8854" emissiveIntensity={0.35} toneMapped={false} />
      </mesh>
      <mesh position={[0.2, 0.96, 0.58]}>
        <sphereGeometry args={[0.034, 10, 10]} />
        <meshStandardMaterial color="#dffe70" emissive="#dffe70" emissiveIntensity={0.35} toneMapped={false} />
      </mesh>
      {/* Side art on both cheeks */}
      <mesh position={[-0.578, 1.05, 0]}>
        <planeGeometry args={[0.85, 1.7]} />
        <meshBasicMaterial map={spec.side} toneMapped={false} />
      </mesh>
      <mesh position={[0.578, 1.05, 0]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.85, 1.7]} />
        <meshBasicMaterial map={spec.side} toneMapped={false} />
      </mesh>
      {/* Coin door */}
      <mesh position={[0, 0.32, 0.436]}>
        <planeGeometry args={[0.5, 0.36]} />
        <meshStandardMaterial color="#2c2538" roughness={0.3} metalness={0.6} />
      </mesh>
      {/* Selection ring on the floor */}
      <mesh ref={ring} position={[0, 0.02, 0.3]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.72, 0.86, 40]} />
        <meshBasicMaterial ref={ringMaterial} color={NEON} transparent opacity={0.6} toneMapped={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function CoinBurst({ count }: { count: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(
    () => Array.from({ length: count }, (_, i) => ({
      angle: (i / count) * Math.PI * 2 + Math.random() * 0.6,
      speed: 0.9 + Math.random() * 0.8,
      spin: Math.random() * 8 - 4,
    })),
    [count],
  );
  const burst = useRef<{ seen: number; started: number; active: boolean }>({ seen: -Infinity, started: 0, active: false });

  useFrame(state => {
    const instanced = mesh.current;
    if (!instanced) return;
    const t = state.clock.elapsedTime;
    const frame = readFrame();
    if (frame && frame.coinAt !== burst.current.seen) {
      burst.current.seen = frame.coinAt;
      burst.current.started = t;
      burst.current.active = true;
    }
    if (!burst.current.active) {
      instanced.count = 0;
      return;
    }
    const elapsed = t - burst.current.started;
    if (elapsed > 1.5) {
      burst.current.active = false;
      instanced.count = 0;
      return;
    }
    instanced.count = seeds.length;
    seeds.forEach((seed, i) => {
      const dist = seed.speed * elapsed;
      const height = 0.5 + 2.4 * elapsed - 3.8 * elapsed * elapsed;
      dummy.position.set(
        Math.cos(seed.angle) * dist,
        Math.max(height, 0.06),
        0.5 + Math.sin(seed.angle) * dist,
      );
      dummy.rotation.set(Math.PI / 2, 0, seed.spin * elapsed);
      dummy.scale.setScalar(Math.max(1 - elapsed * 0.35, 0.25));
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);
    });
    instanced.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
      <cylinderGeometry args={[0.055, 0.055, 0.014, 12]} />
      <meshStandardMaterial color="#eece76" emissive="#eece76" emissiveIntensity={0.55} metalness={0.8} roughness={0.25} toneMapped={false} />
    </instancedMesh>
  );
}

export function ArcadeWorld({ lowPower }: { lowPower: boolean }) {
  // WorldCanvas mounts client-only (dynamic, ssr:false), so document exists here.
  const specs = useMemo<CabinetSpec[]>(
    () => PROJECTS.map((project, i) => {
      const screenCanvas = document.createElement('canvas');
      screenCanvas.width = 256;
      screenCanvas.height = 192;
      const screenTexture = new THREE.CanvasTexture(screenCanvas);
      screenTexture.colorSpace = THREE.SRGBColorSpace;
      return {
        ...project,
        phase: i * 1.7,
        marquee: marqueeTexture(project),
        side: sideTexture(project),
        screenCanvas,
        screenTexture,
        lastDraw: -1,
      };
    }),
    [],
  );

  useEffect(() => () => {
    specs.forEach(spec => {
      spec.marquee.dispose();
      spec.side.dispose();
      spec.screenTexture.dispose();
    });
  }, [specs]);

  const spacing = lowPower ? 1.35 : 1.5;
  const floorY = -1.9;

  return (
    <group>
      {/* Cabinets in a gentle arc facing the camera path */}
      {specs.map((spec, i) => (
        <Cabinet
          key={spec.name}
          spec={spec}
          index={i}
          position={[i * spacing - spacing * 1.5, floorY, Math.abs(i - 1.5) * -0.24]}
          lowPower={lowPower}
        />
      ))}
      {/* Floor */}
      <mesh position={[0, floorY - 0.06, 0]}>
        <boxGeometry args={[9, 0.1, 4]} />
        <meshStandardMaterial color="#0d0a14" roughness={0.7} metalness={0.2} />
      </mesh>
      <gridHelper args={[9, 18, NEON, '#241b33']} position={[0, floorY, 0]} />
      {/* Ceiling strip lights */}
      {!lowPower && (
        <group position={[0, floorY + 3.1, -0.4]}>
          {[-2.2, -0.75, 0.75, 2.2].map(x => (
            <mesh key={x} position={[x, 0, 0]}>
              <boxGeometry args={[0.5, 0.05, 0.14]} />
              <meshStandardMaterial color={NEON} emissive={NEON} emissiveIntensity={1.4} toneMapped={false} />
            </mesh>
          ))}
        </group>
      )}
      <CoinBurst count={lowPower ? 14 : 26} />
    </group>
  );
}
