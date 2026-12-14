import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  CanvasTexture, DoubleSide, InstancedMesh, MathUtils, MeshBasicMaterial, Object3D, SRGBColorSpace,
} from 'three';
import { markets } from '../../lib/market/runtime';

export type MarketRoot = RefObject<HTMLElement | null>;

export function noteSeed(index: number) {
  const x = ((index * 47 % 311) / 310 - .5) * 7.6;
  const z = 2.2 - (index * 131 % 307) / 306 * 9.0;
  const y = 2.3 + (index * 31 % 379) / 379 * 8.8;
  return { x, y, z, lean: (index % 11) * .39, twist: (index % 17) * .37, roll: (index % 13) * .41 };
}

function drawMonogram() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#173628';
  ctx.fillRect(0, 0, 256, 128);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#dbbf77';
  ctx.strokeRect(7, 7, 242, 114);
  ctx.strokeRect(13, 13, 230, 102);
  ctx.strokeStyle = '#86a076';
  for (let i = 0; i < 11; i++) {
    ctx.beginPath();
    ctx.ellipse(128, 64, 107 - i * 6.1, 47 - i * 1.9, .1 * Math.sin(i), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#122b20';
  ctx.fillRect(89, 35, 78, 53);
  ctx.fillStyle = '#f1d693';
  ctx.textAlign = 'center';
  ctx.font = '700 41px monospace';
  ctx.fillText('SP', 128, 75);
  ctx.font = '8px monospace';
  ctx.fillText('ON THE LINE  /  FICTIONAL', 128, 104);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function useNoteMaterial(root: MarketRoot) {
  const art = useMemo(() => {
    const texture = drawMonogram();
    const time = { value: 0 };
    const burn = { value: 0 };
    const material = new MeshBasicMaterial({ map: texture, side: DoubleSide, toneMapped: false });
    material.onBeforeCompile = shader => {
      shader.uniforms.noteTime = time;
      shader.uniforms.noteBurn = burn;
      shader.vertexShader = 'uniform float noteTime; varying float noteId;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        noteId = fract(sin(instanceMatrix[3].x * 12.43 + instanceMatrix[3].z * 3.27) * 117.32);
        transformed.z += sin(position.x * 8.9 + noteTime * (3.5 + noteId * 5.5) + noteId * 13.2)
          * (.026 + .031 * pow(abs(position.x * 3.4), 1.5));
      `);
      shader.fragmentShader = 'uniform float noteBurn; varying float noteId;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        if (noteId > .955 && noteBurn > .02) {
          float edge = vMapUv.y + .36 * vMapUv.x + .08 * sin(vMapUv.x * 18.7);
          float cutoff = 1.45 * noteBurn;
          if (edge < cutoff) discard;
          diffuseColor.rgb += vec3(.93, .38, .04) * (1.0 - smoothstep(.0, .064, edge - cutoff));
        }
      `);
    };
    material.customProgramCacheKey = () => 'sp-flutter-ink';
    return { texture, material, time, burn };
  }, []);

  useEffect(() => () => {
    art.material.dispose();
    art.texture.dispose();
  }, [art]);

  useFrame(({ clock }) => {
    const state = root.current ? markets.get(root.current) : undefined;
    art.time.value = clock.elapsedTime;
    const age = (performance.now() - (state?.burnAt ?? -Infinity)) / 1850;
    art.burn.value = age > 1 ? 0 : Math.max(0, age);
  });

  return art.material;
}

export function BakedNotes({ root }: { root: MarketRoot }) {
  const mesh = useRef<InstancedMesh>(null);
  const matrix = useMemo(() => new Object3D(), []);
  const notes = useMemo(() => Array.from({ length: 54 }, (_, i) => noteSeed(i)), []);
  const material = useNoteMaterial(root);
  const drop = useRef({ id: -1, at: 0 });

  useFrame(({ clock }) => {
    const model = mesh.current;
    if (!model) return;
    const state = root.current ? markets.get(root.current) : undefined;
    if (drop.current.id !== (state?.drop ?? 0)) drop.current = { id: state?.drop ?? 0, at: clock.elapsedTime };
    const age = clock.elapsedTime - drop.current.at;

    notes.forEach((note, i) => {
      const a = Math.max(0, age - (i % 13) * .095);
      const atFloor = note.y - a * a * 2.35 <= -1.58;
      const settle = Math.min(.45, a * .31);
      matrix.position.set(note.x + Math.sin(note.lean + settle * 7) * settle, Math.max(-1.58, note.y - a * a * 2.35), note.z);
      matrix.rotation.set(atFloor ? -Math.PI / 2 : note.lean + a * 2.1, note.twist, note.roll);
      matrix.updateMatrix();
      model.setMatrixAt(i, matrix.matrix);
    });
    model.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, material, notes.length]} frustumCulled={false}>
      <boxGeometry args={[.57, .29, .025]} />
    </instancedMesh>
  );
}
