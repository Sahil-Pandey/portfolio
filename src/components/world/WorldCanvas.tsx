'use client';

import dynamic from 'next/dynamic';
import { Canvas, useFrame } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { gsap } from 'gsap';
import { Component, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AdditiveBlending, CatmullRomCurve3, Color, Group, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial, Object3D, Points, PointsMaterial, Vector3 } from 'three';
import { chapters } from '../../lib/chapters';
import type { PanelFrame } from './PanelTransition';
import { ServiceCorridor } from './ServiceCorridor';
import { MarketWorld } from './MarketWorld';
import { ArcadeWorld } from './ArcadeWorld';
import { defaultPasses, WorldFx } from './WorldFx';

const DevControls = process.env.NODE_ENV === 'development'
  ? dynamic(() => import('./WorldFxControls'), { ssr: false })
  : null;

const centers = [0, -22, -44, -66, -88];
const curve = new CatmullRomCurve3(centers.map((z, i) => new Vector3(i % 2 ? -0.65 : 0, i % 2 ? 0.6 : 0.15, z + 8)));
const coreGreen = new Color('#f2c879');
const emberOrange = new Color('#ff692c');

type Flow = RefObject<{ position: number }>;

class WorldBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

function CameraFlight({ flow }: { flow: Flow }) {
  const progress = useRef(flow.current.position);
  const point = useMemo(() => new Vector3(), []);
  const target = useMemo(() => new Vector3(), []);

  useFrame(({ camera }, delta) => {
    progress.current = MathUtils.damp(progress.current, flow.current.position, 11, Math.min(delta, 0.1));
    const position = progress.current / 4;
    curve.getPoint(position, point);
    camera.position.copy(point);
    target.set(point.x * 0.45, -0.17, point.z - 7);
    camera.lookAt(target);
  });
  return null;
}

function SignalCore({ flow, lowPower }: { flow: Flow; lowPower: boolean }) {
  const ring = useRef<Group>(null);
  const shards = useRef<InstancedMesh>(null);
  const plume = useRef<Points>(null);
  const embers = useRef<PointsMaterial>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const count = lowPower ? 125 : 520;
  const emberCount = lowPower ? 160 : 1520;
  const emberPositions = useMemo(() => {
    const positions = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      const angle = i * 2.399963;
      const radius = 0.4 + (i * 53 % 311) / 82;
      positions.set([Math.cos(angle) * radius, (i * 61 % 401) / 83 - 2, (i * 23 % 301) / 24 - 12], i * 3);
    }
    return positions;
  }, [emberCount]);

  useFrame(({ clock }) => {
    if (!ring.current || !shards.current || !embers.current) return;
    const time = clock.elapsedTime;
    const open = MathUtils.smoothstep(flow.current.position, 0.08, 0.85);
    const active = flow.current.position < 1.6;
    ring.current.visible = active && open < 0.96;
    shards.current.visible = active;
    ring.current.rotation.set(-0.32 + time * 0.11, 0.2 + time * 0.18, time * 0.08);
    ring.current.scale.setScalar(1 + open * 0.61);
    for (const child of ring.current.children) {
      if (child instanceof Mesh) (child.material as MeshBasicMaterial).opacity = 0.6 * (1 - open);
    }
    embers.current.opacity = open * 0.68;
    embers.current.color.copy(coreGreen).lerp(emberOrange, open);
    if (plume.current) {
      plume.current.rotation.z = Math.sin(time * 0.28) * 0.18 * open;
      plume.current.position.y = 0.35 * Math.sin(time * 0.6) * open;
    }
    if (!active) return;

    for (let i = 0; i < count; i++) {
      const angle = i * 2.399963 + time * 0.13;
      const radius = 1.45 + (i % 9) * 0.071 + open * (1.4 + i % 7 * 0.33);
      const fall = (i * 19 % 103) / 103;
      const size = (0.018 + i % 11 * 0.006) * (0.47 + 0.95 * open);
      dummy.position.set(
        2.15 + Math.cos(angle) * radius,
        Math.sin(angle) * radius + open * (fall * 4.4 - 0.8),
        -0.8 - open * (4.4 + 16 * fall) + Math.sin(i) * 0.54,
      );
      dummy.rotation.set(angle + time, fall + time * 0.83, angle * 0.68);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      shards.current.setMatrixAt(i, dummy.matrix);
    }
    shards.current.instanceMatrix.needsUpdate = true;
    (shards.current.material as MeshBasicMaterial).color.copy(coreGreen).lerp(emberOrange, open);
  });

  return (
    <>
      <group ref={ring} position={[2.15, 0, -0.45]}>
        {[0, 1, 2, 3].map(index => (
          <mesh key={index} rotation={[index * 0.28, index * 0.4, index * 0.7]}>
            <torusGeometry args={[1.38 + index * 0.22, index === 0 ? 0.028 : 0.014, 8, 100]} />
            <meshBasicMaterial color={index === 0 ? [2.3, 1.62, 0.62] : '#c9a15a'} transparent opacity={0.66} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <instancedMesh ref={shards} args={[undefined, undefined, count]} frustumCulled={false}>
        <tetrahedronGeometry args={[1]} />
        <meshBasicMaterial color="#f2c879" toneMapped={false} />
      </instancedMesh>
      <points ref={plume} position={[2.1, 0, -9]}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" array={emberPositions} count={emberCount} itemSize={3} args={[emberPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial ref={embers} color="#ff783d" transparent opacity={0} blending={AdditiveBlending} size={0.037} depthWrite={false} />
      </points>
    </>
  );
}

const shapes = [
  [1.1, 2.6, 0.65],
  [0.31, 1.9, 0.33],
  [0.93, 0.09, 0.93],
  [0.8, 1.3, 0.67],
] as const;

function LevelSet({ level, lowPower }: { level: number; lowPower: boolean }) {
  const boxes = useRef<InstancedMesh>(null);
  const group = useRef<Group>(null);
  const count = lowPower ? 20 : 44;
  const [width, height, depth] = shapes[level - 1];
  const ink = chapters[level - 1].color;

  useEffect(() => {
    const mesh = boxes.current;
    if (!mesh) return;
    const transform = new Object3D();
    for (let i = 0; i < count; i++) {
      const x = i % 8 - 3.5;
      const row = Math.floor(i / 8);
      const size = 0.35 + (i * 29 % 83) / 80;
      transform.position.set(x * (level === 1 ? 1.35 : 0.86), level === 3 ? 0 : size * height * 0.25 - 1.7, -row * 1.65);
      transform.scale.set(1, size, 1);
      transform.rotation.set(0, level === 4 ? x * 0.12 : 0, 0);
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [count, height, level]);

  useFrame(({ clock }) => {
    if (group.current) group.current.rotation.y = 0.06 * Math.sin(clock.elapsedTime * 0.42 + level);
  });

  if (level === 1) {
    // The eBay scene itself is drawn by the Blaze stage; the world keeps only the server corridor.
    return <group position={[2.25, -0.2, centers[level]]}><ServiceCorridor lowPower={lowPower} /></group>;
  }

  if (level === 3) {
    // Intel has its own dive canvas; no decorative wireframe boxes here.
    return null;
  }

  if (level === 2) {
    return <group position={[1.65, -.2, centers[level]]}><MarketWorld lowPower={lowPower} /></group>;
  }

  if (level === 4) {
    return <group position={[1.4, -.2, centers[level]]}><ArcadeWorld lowPower={lowPower} /></group>;
  }

  return (
    <group ref={group} position={[2.25, -0.2, centers[level]]} rotation={level === 3 ? [0.35, 0, 0.16] : [0, 0, 0]}>
      <instancedMesh ref={boxes} args={[undefined, undefined, count]} frustumCulled={false}>
        <boxGeometry args={[width, height, depth]} />
        <meshBasicMaterial color={ink} wireframe transparent opacity={0.24} />
      </instancedMesh>
      <gridHelper args={[18, 24, ink, '#202723']} position={[0, -1.9, -4]} />
      {level === 1 && <ServiceCorridor lowPower={lowPower} />}
    </group>
  );
}

export default function WorldCanvas() {
  const [passes, setPasses] = useState(defaultPasses);
  const [lowPower, setLowPower] = useState(() => typeof window !== 'undefined' && matchMedia('(max-width: 767px)').matches);
  const [hidden, setHidden] = useState(typeof document !== 'undefined' && document.hidden);
  // Nothing of the world is visible: an opaque full-screen stage covers it, or we scrolled past the last level.
  const [idle, setIdle] = useState(false);
  const [debug, setDebug] = useState(false);
  const [mounted, setMounted] = useState<number[]>([]);

  useEffect(() => {
    setDebug(new URLSearchParams(window.location.search).has('debug'));
  }, []);
  const flow = useRef({ position: 0 });
  const panel = useRef<PanelFrame>({ level: 0, progress: 0, contentHeight: 1 });

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const scenes = [...document.querySelectorAll<HTMLElement>('.experience [data-scene]')];
    if (scenes.length !== centers.length) return;
    const header = document.querySelector<HTMLElement>('.site-header');
    const intros = scenes.flatMap((scene, i) => {
      const intro = scene.querySelector<HTMLElement>('[data-level-intro]');
      const card = intro?.querySelector<HTMLElement>('.level-card');
      return intro && card ? [{ intro, card, level: i, last: -1 }] : [];
    });

    function measure() {
      const height = window.innerHeight;
      const focus = height * 0.42;
      const bounds = scenes.map(section => section.getBoundingClientRect());
      const headerHeight = header?.offsetHeight ?? 0;
      const covered = [...document.querySelectorAll<HTMLElement>('[data-blaze-stage], [data-inspect-stage]')].some(stage => {
        const rect = stage.getBoundingClientRect();
        return rect.top <= headerHeight + 1 && rect.bottom >= height - 1;
      });
      const pastWorld = bounds[bounds.length - 1].bottom < headerHeight + height * 0.15;
      const nextIdle = covered || pastWorld;
      setIdle(previous => (previous === nextIdle ? previous : nextIdle));
      document.querySelector('.world-layer')?.toggleAttribute('data-world-idle', pastWorld);
      const index = Math.max(0, bounds.findLastIndex(bounds => bounds.top <= focus));
      const next = bounds[index + 1];
      const current = bounds[index];
      const across = next ? MathUtils.clamp((focus - current.top) / (next.top - current.top), 0, 1) : 0;
      // Dwell over the CME trading floor while the visitor works through its pipeline.
      const travel = index === 2
        ? MathUtils.lerp(across * .24, across, MathUtils.smoothstep(across, .73, 1))
        : across;
      flow.current.position = index + travel;

      const top = header?.offsetHeight ?? 0;
      const contentHeight = Math.max(0.1, (height - top) / height);
      const titleProgress = intros.map(title => {
        const range = title.intro.offsetHeight - title.card.offsetHeight;
        const traveled = top - title.intro.getBoundingClientRect().top;
        return { title, progress: range > 8 ? MathUtils.clamp(traveled / range, 0, 1) : 1 };
      });
      let activeLevel = 0;
      let wipe = 0;
      for (const { title, progress } of titleProgress) {
        if (progress !== title.last) {
          title.intro.style.setProperty('--level-progress', progress.toFixed(4));
          title.last = progress;
        }
        // Keep the outgoing level's art on screen only briefly, so a title card never shows the previous level.
        if (progress > 0 && progress < 0.34) {
          activeLevel = title.level;
          wipe = progress / 0.34;
        }
      }
      panel.current.level = activeLevel;
      panel.current.progress = wipe;
      panel.current.contentHeight = contentHeight;

      setMounted(previous => {
        const nextLevels = bounds.flatMap((section, i) => {
          if (!i || Math.abs(i - index) >= 2) return [];
          const nearby = section.top < 2 * height && section.bottom > -height;
          return nearby || previous.includes(i) ? [i] : [];
        });
        return previous.join() === nextLevels.join() ? previous : nextLevels;
      });
    }

    const trigger = ScrollTrigger.create({
      trigger: '.experience',
      start: 'top top', end: 'bottom bottom',
      onUpdate: measure, onRefresh: measure,
    });
    measure();
    const visibility = () => setHidden(document.hidden);
    const compact = matchMedia('(max-width: 767px)');
    const changePower = () => setLowPower(compact.matches);
    document.addEventListener('visibilitychange', visibility);
    compact.addEventListener('change', changePower);
    return () => {
      trigger.kill();
      intros.forEach(({ intro }) => intro.style.removeProperty('--level-progress'));
      document.removeEventListener('visibilitychange', visibility);
      compact.removeEventListener('change', changePower);
    };
  }, []);

  return (
    <WorldBoundary>
      {DevControls && debug && <DevControls onChange={setPasses} />}
      <Canvas
        style={{ pointerEvents: 'none' }}
        dpr={lowPower ? 1 : [1, 1.35]}
        frameloop={hidden || idle ? 'never' : 'always'}
        gl={{ antialias: false, alpha: false, powerPreference: 'low-power' }}
        camera={{ fov: 44, near: 0.1, far: 55, position: [0, 0.15, 8] }}
        fallback={null}
      >
        <color attach="background" args={['#000000']} />
        <fog attach="fog" args={['#000000', 7, 28]} />
        <CameraFlight flow={flow} />
        <PerformanceMonitor onDecline={() => setLowPower(true)} />
        <SignalCore flow={flow} lowPower={lowPower} />
        {mounted.map(level => <LevelSet key={level} level={level} lowPower={lowPower} />)}
        <WorldFx passes={passes} lowPower={lowPower} panel={panel} />
      </Canvas>
    </WorldBoundary>
  );
}
