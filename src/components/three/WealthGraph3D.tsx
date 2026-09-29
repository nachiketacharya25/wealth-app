"use client";
/**
 * 3D wealth graph. Net worth sits at the centre; asset classes orbit above the plane as
 * clusters of their holdings (size ∝ √value), liabilities hang below as hollow wireframe
 * nodes pulling the other way. Colour = allocation class (same validated palette as the
 * 2D bar); liabilities are distinguished by shape and position, not hue alone.
 */
import { Html, Line, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import type * as THREE from "three";
import "./console";
import { formatINRCompact, formatPct } from "@/lib/format";
import { SERIES } from "@/lib/palette";

export interface GraphClass {
  id: string;
  label: string;
  slot: number;
  value: number;
  weight: number;
  items: { id: string; name: string; value: number }[];
}

export interface GraphInput {
  netWorth: number;
  assets: number;
  classes: GraphClass[];
  liabilities: { id: string; label: string; value: number }[];
}

interface NodeSpec {
  id: string;
  label: string;
  sub: string;
  pos: [number, number, number];
  r: number;
  color: string;
  kind: "center" | "class" | "item" | "liability";
  classId?: string;
  parent?: [number, number, number];
}

function layout(input: GraphInput): NodeSpec[] {
  const nodes: NodeSpec[] = [];
  const maxV = Math.max(...input.classes.map((c) => c.value), ...input.liabilities.map((l) => l.value), 1);
  const scale = (v: number, k: number) => Math.max(0.08, Math.sqrt(v / maxV) * k);
  nodes.push({ id: "nw", label: "Net worth", sub: formatINRCompact(input.netWorth), pos: [0, 0, 0], r: 0.55, color: "#e6c47e", kind: "center" });

  const classes = input.classes.filter((c) => c.value > 0);
  classes.forEach((c, i) => {
    const a = (i / classes.length) * Math.PI * 2;
    const pos: [number, number, number] = [Math.cos(a) * 3.1, 0.7 + (i % 2) * 0.5, Math.sin(a) * 3.1];
    nodes.push({ id: c.id, label: c.label, sub: `${formatINRCompact(c.value)} · ${formatPct(c.weight, { dp: 1 })}`, pos, r: scale(c.value, 0.5), color: SERIES[c.slot], kind: "class", classId: c.id, parent: [0, 0, 0] });
    const items = c.items.slice(0, 8);
    items.forEach((it, j) => {
      const b = a + ((j - (items.length - 1) / 2) * 0.42);
      const rad = 4.35 + (j % 2) * 0.45;
      nodes.push({
        id: `${c.id}:${it.id}`,
        label: it.name,
        sub: formatINRCompact(it.value),
        pos: [Math.cos(b) * rad, pos[1] + 0.35 * Math.sin(j * 1.7), Math.sin(b) * rad],
        r: scale(it.value, 0.32),
        color: SERIES[c.slot],
        kind: "item",
        classId: c.id,
        parent: pos,
      });
    });
  });

  input.liabilities.forEach((l, i) => {
    const a = (i / Math.max(1, input.liabilities.length)) * Math.PI * 2 + Math.PI / 5;
    nodes.push({ id: `l:${l.id}`, label: l.label, sub: `owed ${formatINRCompact(l.value)}`, pos: [Math.cos(a) * 1.9, -2.3, Math.sin(a) * 1.9], r: scale(l.value, 0.5), color: "#aba496", kind: "liability", parent: [0, 0, 0] });
  });
  return nodes;
}

function Node({ n, hovered, dimmed, onHover }: { n: NodeSpec; hovered: boolean; dimmed: boolean; onHover: (id: string | null) => void }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const target = hovered ? 1.18 : 1;
    const s = ref.current.scale.x + (target - ref.current.scale.x) * Math.min(1, dt * 10);
    ref.current.scale.setScalar(s);
  });
  const liability = n.kind === "liability";
  return (
    <group position={n.pos}>
      <mesh
        ref={ref}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(n.id);
        }}
        onPointerOut={() => onHover(null)}
      >
        {liability ? <icosahedronGeometry args={[n.r, 1]} /> : <sphereGeometry args={[n.r, 40, 40]} />}
        <meshStandardMaterial
          color={n.color}
          wireframe={liability}
          transparent
          opacity={dimmed ? 0.18 : n.kind === "item" ? 0.85 : 1}
          roughness={0.35}
          metalness={n.kind === "center" ? 0.6 : 0.15}
          emissive={n.color}
          emissiveIntensity={n.kind === "center" ? 0.08 : hovered ? 0.35 : 0.12}
        />
      </mesh>
      {(hovered || n.kind === "center") && (
        <Html center distanceFactor={6} position={[0, n.r + 0.32, 0]} style={{ pointerEvents: "none" }} zIndexRange={[20, 0]}>
          <div className="whitespace-nowrap rounded-md border border-line-strong bg-surface-2/90 px-2 py-1 text-center backdrop-blur">
            <div className="text-[11px] font-medium text-ink">{n.label}</div>
            <div className="num text-[10px] text-ink-2">{n.sub}</div>
          </div>
        </Html>
      )}
    </group>
  );
}

function Scene({ input, highlight, onHighlight, autoRotate }: { input: GraphInput; highlight: string | null; onHighlight: (id: string | null) => void; autoRotate: boolean }) {
  const nodes = useMemo(() => layout(input), [input]);
  const [hover, setHover] = useState<string | null>(null);
  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (autoRotate && group.current && !hover) group.current.rotation.y += dt * 0.06;
  });
  const hoveredNode = nodes.find((n) => n.id === hover);
  const activeClass = hoveredNode?.classId ?? highlight;

  return (
    <group ref={group}>
      {nodes.map((n) =>
        n.parent ? (
          <Line
            key={`e-${n.id}`}
            points={[n.parent, n.pos]}
            color={n.kind === "liability" ? "#8a8477" : n.color}
            lineWidth={1}
            transparent
            opacity={activeClass && n.classId !== activeClass ? 0.05 : n.kind === "item" ? 0.25 : 0.4}
            dashed={n.kind === "liability"}
            dashSize={0.12}
            gapSize={0.08}
          />
        ) : null,
      )}
      {nodes.map((n) => (
        <Node
          key={n.id}
          n={n}
          hovered={hover === n.id || (!hover && n.kind === "class" && highlight === n.id)}
          dimmed={!!activeClass && n.kind !== "center" && n.classId !== activeClass}
          onHover={(id) => {
            setHover(id);
            const node = nodes.find((x) => x.id === id);
            onHighlight(node?.classId ?? null);
          }}
        />
      ))}
      <gridHelper args={[14, 14, "#2a2418", "#15171c"]} position={[0, -3.2, 0]} />
    </group>
  );
}

export default function WealthGraph3D({ input, highlight, onHighlight, reducedMotion }: { input: GraphInput; highlight: string | null; onHighlight: (id: string | null) => void; reducedMotion: boolean }) {
  return (
    <Canvas camera={{ position: [0, 4.2, 10.5], fov: 42 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }} role="img" aria-label="Interactive 3D map of your assets and liabilities around net worth, sized by value. The legend lists each asset class and its share.">
      <ambientLight intensity={0.55} />
      <directionalLight position={[5, 8, 5]} intensity={1.1} />
      <pointLight position={[-6, -2, -4]} intensity={0.6} color="#d4af6a" />
      <Scene input={input} highlight={highlight} onHighlight={onHighlight} autoRotate={!reducedMotion} />
      <OrbitControls enablePan={false} enableDamping dampingFactor={0.08} minDistance={6} maxDistance={16} maxPolarAngle={Math.PI * 0.62} />
    </Canvas>
  );
}
