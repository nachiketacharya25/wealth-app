"use client";
import { Environment, Float, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import "./console";

/** A rippling surface of gold dust, animated entirely in the vertex shader. */
function DustWave({ cols, rows, spacing }: { cols: number; rows: number; spacing: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(cols * rows * 3);
    const seed = new Float32Array(cols * rows);
    let i = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        pos[i * 3] = (c - cols / 2) * spacing;
        pos[i * 3 + 1] = 0;
        pos[i * 3 + 2] = (r - rows / 2) * spacing;
        seed[i] = Math.random();
        i++;
      }
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
    return g;
  }, [cols, rows, spacing]);

  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uPixel: { value: 1 } }), []);
  const { gl } = useThree();
  useFrame((_, dt) => {
    if (!mat.current) return;
    mat.current.uniforms.uTime.value += dt;
    mat.current.uniforms.uPixel.value = gl.getPixelRatio();
  });

  return (
    <points geometry={geometry}>
      <shaderMaterial
        ref={mat}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={uniforms}
        vertexShader={`
          uniform float uTime; uniform float uPixel;
          attribute float seed;
          varying float vH; varying float vA;
          void main() {
            vec3 p = position;
            float w = sin(p.x * 0.32 + uTime * 0.55) * 0.55 + cos(p.z * 0.45 + uTime * 0.4) * 0.4
                    + sin((p.x + p.z) * 0.18 - uTime * 0.3) * 0.5;
            p.y += w + seed * 0.08;
            vH = w;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            float twinkle = 0.65 + 0.35 * sin(uTime * 1.6 + seed * 40.0);
            gl_PointSize = (1.6 + seed * 2.2) * uPixel * twinkle * (9.0 / -mv.z);
            vA = smoothstep(26.0, 4.0, -mv.z);
          }
        `}
        fragmentShader={`
          varying float vH; varying float vA;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            if (d > 0.5) discard;
            float core = smoothstep(0.5, 0.0, d);
            vec3 deep = vec3(0.55, 0.40, 0.18);
            vec3 bright = vec3(1.0, 0.90, 0.68);
            vec3 col = mix(deep, bright, clamp(vH * 0.6 + 0.55, 0.0, 1.0));
            gl_FragColor = vec4(col, core * vA * 0.75);
          }
        `}
      />
    </points>
  );
}

/** Faceted gold gem with physically based reflections from local light formers. */
function Gem({ scale = 1, position = [0, 0, 0] as [number, number, number] }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (!ref.current) return;
    ref.current.rotation.y += dt * 0.25;
    ref.current.rotation.x += dt * 0.08;
  });
  return (
    <Float speed={1.4} rotationIntensity={0.4} floatIntensity={0.8}>
      <mesh ref={ref} position={position} scale={scale}>
        <octahedronGeometry args={[1, 0]} />
        <meshPhysicalMaterial color="#e8c67f" emissive="#6b4a15" emissiveIntensity={0.35} metalness={1} roughness={0.14} clearcoat={1} clearcoatRoughness={0.05} envMapIntensity={3} flatShading />
        {/* bright facet edges, like a cut stone catching light */}
        <lineSegments>
          <edgesGeometry args={[new THREE.OctahedronGeometry(1.002, 0)]} />
          <lineBasicMaterial color="#fff1cf" transparent opacity={0.75} />
        </lineSegments>
      </mesh>
    </Float>
  );
}

function Rig() {
  const { camera, pointer } = useThree();
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    target.set(pointer.x * 1.2, 2.6 + pointer.y * 0.5, 9);
    camera.position.lerp(target, 0.03);
    camera.lookAt(0, 0, 0);
  });
  return null;
}

export default function GoldField({ variant, active }: { variant: "login" | "hero"; active: boolean }) {
  const login = variant === "login";
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={{ position: [0, 2.6, 9], fov: 45 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <Rig />
      <group position={[0, login ? -2.2 : -1.6, 0]} rotation={[0, login ? 0 : -0.35, 0]}>
        <DustWave cols={login ? 150 : 110} rows={login ? 70 : 50} spacing={0.22} />
      </group>
      {login && (
        <>
          <Gem position={[-4.6, 1.4, -1]} scale={0.75} />
          <Gem position={[4.8, 0.2, -2.5]} scale={0.5} />
        </>
      )}
      <ambientLight intensity={0.5} />
      <hemisphereLight args={["#fff1cf", "#1a1408", 0.9]} />
      <pointLight position={[-3, 3, 3]} intensity={60} color="#ffe2a8" />
      <pointLight position={[4, 2, 2]} intensity={40} color="#fff4dc" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={4} color="#fff4dc" position={[0, 5, -5]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={2.5} color="#fff4dc" position={[0, -4, 5]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#d4af6a" position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="ring" intensity={2} color="#6f8fe8" position={[6, -1, 2]} rotation-y={-Math.PI / 2} scale={3} />
      </Environment>
    </Canvas>
  );
}
