import { useFrame } from '@react-three/fiber';
import { CuboidCollider, InstancedRigidBodies, Physics, RigidBody, type InstancedRigidBodyProps, type RapierRigidBody } from '@react-three/rapier';
import { useEffect, useMemo, useRef } from 'react';
import { Euler, Group, Quaternion, Vector3 } from 'three';
import { markets } from '../../lib/market/runtime';
import { noteSeed, useNoteMaterial, type MarketRoot } from './MarketNotes';

const COUNT = 300;

export default function MarketMoney({ root }: { root: MarketRoot }) {
  const parent = useRef<Group>(null);
  const bodyRefs = useRef<RapierRigidBody[]>([]);
  const material = useNoteMaterial(root);
  const point = useMemo(() => new Vector3(), []);
  const rotation = useMemo(() => new Euler(), []);
  const quaternion = useMemo(() => new Quaternion(), []);
  const drop = useRef(0);
  const instances = useMemo<InstancedRigidBodyProps[]>(() => Array.from({ length: COUNT }, (_, i) => {
    const { x, y, z, lean, twist, roll } = noteSeed(i);
    return { key: 'SP-' + i, position: [x, y, z], rotation: [lean, twist, roll] };
  }), []);
  useEffect(() => {
    const stage = document.querySelector('[data-market]');
    stage?.setAttribute('data-market-physics', String(COUNT));
    return () => stage?.removeAttribute('data-market-physics');
  }, []);

  useFrame(() => {
    const state = root.current ? markets.get(root.current) : undefined;
    if (!parent.current || bodyRefs.current.length !== COUNT || !state || state.drop === drop.current) return;
    drop.current = state.drop;
    parent.current.updateWorldMatrix(true, false);
    bodyRefs.current.forEach((body, index) => {
      const { x, y, z, lean, twist, roll } = noteSeed(index);
      parent.current!.localToWorld(point.set(x, y, z));
      quaternion.setFromEuler(rotation.set(lean, twist, roll));
      body.setTranslation(point, true);
      body.setRotation(quaternion, true);
      body.setLinvel({ x: Math.sin(index * 3.1) * .24, y: 0, z: Math.cos(index * 1.38) * .28 }, true);
      body.setAngvel({ x: Math.cos(index * 5.31) * 1.6, y: .49, z: Math.sin(index * 2.7) }, true);
    });
  });

  return (
    <group ref={parent}>
      <Physics gravity={[0, -8.4, 0]} timeStep={1 / 60}>
        <RigidBody type="fixed" colliders={false}>
          <CuboidCollider args={[5, .11, 6.8]} position={[0, -1.78, -3.9]} friction={.76} />
          <CuboidCollider args={[1.23, .095, .72]} position={[-.65, -.66, -.7]} friction={.91} />
          <CuboidCollider args={[.09, 3.2, 6.8]} position={[5, 1.41, -3.9]} />
          <CuboidCollider args={[.09, 3.2, 6.8]} position={[-5, 1.41, -3.9]} />
          <CuboidCollider args={[5, 3.2, .08]} position={[0, 1.41, 2.9]} />
          <CuboidCollider args={[5, 3.2, .08]} position={[0, 1.41, -10.7]} />
        </RigidBody>
        <InstancedRigidBodies ref={bodyRefs} instances={instances} colliders="cuboid"
          friction={.63} restitution={.14} linearDamping={1.65} angularDamping={1.32} canSleep>
          <instancedMesh args={[undefined, material, COUNT]} frustumCulled={false}>
            <boxGeometry args={[.57, .29, .025]} />
          </instancedMesh>
        </InstancedRigidBodies>
      </Physics>
    </group>
  );
}
