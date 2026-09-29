"use client";
/**
 * Allocation as a jewellery ring: each class is an extruded, bevelled arc whose sweep is
 * proportional to its share. Colour = the validated jewel palette slot; identity is also
 * carried by the linked legend beside the canvas (never colour alone).
 */
import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import "./console";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { SERIES } from "@/lib/palette";

export interface RingItem {
  id: string;
  slot: number;
  weight: number;
}

const R_IN = 1.35;
const R_OUT = 2.15;
const GAP = 0.035;

function arcGeometry(a0: number, a1: number) {
  const shape = new THREE.Shape();
  const steps = Math.max(8, Math.ceil(((a1 - a0) / (Math.PI * 2)) * 128));
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const x = Math.cos(a) * R_OUT;
    const y = Math.sin(a) * R_OUT;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / steps;
    shape.lineTo(Math.cos(a) * R_IN, Math.sin(a) * R_IN);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.05, bevelSegments: 4, curveSegments: 12 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -0.17, 0);
  return g;
}

function Segment({ item, a0, a1, active, dimmed, onHover }: { item: RingItem; a0: number; a1: number; active: boolean; dimmed: boolean; onHover: (id: string | null) => void }) {
  const geo = useMemo(() => arcGeometry(a0 + GAP / 2, a1 - GAP / 2), [a0, a1]);
  const mid = (a0 + a1) / 2;
  const dir = useMemo(() => new THREE.Vector3(Math.cos(mid), 0, -Math.sin(mid)), [mid]);
  const ref = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshPhysicalMaterial>(null);
  useFrame((_, dt) => {
    if (!ref.current || !mat.current) return;
    const k = Math.min(1, dt * 9);
    const out = active ? 0.28 : 0;
    const lift = active ? 0.22 : 0;
    ref.current.position.x += (dir.x * out - ref.current.position.x) * k;
    ref.current.position.z += (dir.z * out - ref.current.position.z) * k;
    ref.current.position.y += (lift - ref.current.position.y) * k;
    mat.current.opacity += ((dimmed ? 0.28 : 1) - mat.current.opacity) * k;
    mat.current.emissiveIntensity += ((active ? 0.45 : 0.08) - mat.current.emissiveIntensity) * k;
  });
  return (
    <mesh
      ref={ref}
      geometry={geo}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(item.id);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        onHover(null);
        document.body.style.cursor = "";
      }}
    >
      <meshPhysicalMaterial
        ref={mat}
        color={SERIES[item.slot]}
        emissive={SERIES[item.slot]}
        emissiveIntensity={0.08}
        metalness={0.55}
        roughness={0.22}
        clearcoat={1}
        clearcoatRoughness={0.08}
        envMapIntensity={1.2}
        transparent
      />
    </mesh>
  );
}

function Ring({ items, active, onHover, spin }: { items: RingItem[]; active: string | null; onHover: (id: string | null) => void; spin: boolean }) {
  const group = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((state, dt) => {
    if (!group.current) return;
    if (spin && !active) t.current += dt;
    group.current.rotation.y = t.current * 0.18;
    // gentle parallax toward the pointer
    group.current.rotation.x += (state.pointer.y * 0.12 - group.current.rotation.x) * 0.05;
    group.current.rotation.z += (-state.pointer.x * 0.08 - group.current.rotation.z) * 0.05;
  });
  let acc = Math.PI / 2;
  const segs = items
    .filter((i) => i.weight > 0.002)
    .map((i) => {
      const a0 = acc;
      acc += i.weight * Math.PI * 2;
      return { item: i, a0, a1: acc };
    });
  return (
    <group rotation={[0.9, 0, 0]}>
      <group ref={group}>
        {segs.map((s) => (
          <Segment key={s.item.id} item={s.item} a0={s.a0} a1={s.a1} active={active === s.item.id} dimmed={!!active && active !== s.item.id} onHover={onHover} />
        ))}
        {/* champagne inner band */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]}>
          <ringGeometry args={[R_IN - 0.12, R_IN - 0.06, 128]} />
          <meshStandardMaterial color="#d4af6a" metalness={1} roughness={0.25} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

export default function AllocationRing3D({ items, active, onHover, reducedMotion }: { items: RingItem[]; active: string | null; onHover: (id: string | null) => void; reducedMotion: boolean }) {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 6.3], fov: 40 }} gl={{ antialias: true, alpha: true }} role="img" aria-label="Asset allocation as a 3D ring, one arc per asset class sized by its share. The list beside it gives each value.">
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 6, 4]} intensity={1.2} />
      <Ring items={items} active={active} onHover={onHover} spin={!reducedMotion} />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={3} color="#fff4dc" position={[0, 5, -3]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#d4af6a" position={[-5, 1, 3]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={1} color="#8fa8ff" position={[5, 0, 3]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} />
      </Environment>
    </Canvas>
  );
}
