"use client";

import { useRef, useState, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Text, Float } from "@react-three/drei";
import * as THREE from "three";

const COLORS = ["#06B6D4", "#8B5CF6", "#10B981", "#F59E0B", "#EC4899", "#3B82F6"];

interface PieData {
  name: string;
  amount: number;
}

function createArcShape(startAngle: number, endAngle: number, innerR: number, outerR: number) {
  const shape = new THREE.Shape();
  const seg = 48;

  shape.moveTo(Math.cos(startAngle) * outerR, Math.sin(startAngle) * outerR);
  for (let i = 1; i <= seg; i++) {
    const a = startAngle + (endAngle - startAngle) * (i / seg);
    shape.lineTo(Math.cos(a) * outerR, Math.sin(a) * outerR);
  }
  shape.lineTo(Math.cos(endAngle) * innerR, Math.sin(endAngle) * innerR);
  for (let i = seg - 1; i >= 0; i--) {
    const a = startAngle + (endAngle - startAngle) * (i / seg);
    shape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  shape.closePath();
  return shape;
}

function PieSegment({
  startAngle,
  endAngle,
  color,
  label,
  value,
  pct,
}: {
  startAngle: number;
  endAngle: number;
  color: string;
  label: string;
  value: number;
  pct: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const geometry = useMemo(() => {
    const gap = 0.03;
    const shape = createArcShape(startAngle + gap, endAngle - gap, 0.6, 1.4);
    return new THREE.ExtrudeGeometry(shape, {
      depth: 0.35,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
  }, [startAngle, endAngle]);

  const midAngle = (startAngle + endAngle) / 2;
  const explodeDir = useMemo(() => new THREE.Vector3(Math.cos(midAngle), Math.sin(midAngle), 0), [midAngle]);

  useFrame(() => {
    if (!meshRef.current) return;
    const targetOffset = hovered ? 0.12 : 0;
    meshRef.current.position.lerp(
      new THREE.Vector3(explodeDir.x * targetOffset, explodeDir.y * targetOffset, hovered ? 0.05 : 0),
      0.12
    );
  });

  const labelPos: [number, number, number] = [
    Math.cos(midAngle) * 1.85,
    Math.sin(midAngle) * 1.85,
    0.5,
  ];

  return (
    <group>
      <mesh
        ref={meshRef}
        geometry={geometry}
        rotation={[0, 0, 0]}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { setHovered(false); document.body.style.cursor = "default"; }}
      >
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={hovered ? 0.5 : 0.1}
          metalness={0.2}
          roughness={0.5}
          transparent
          opacity={0.92}
        />
      </mesh>

      {hovered && (
        <Float speed={3} floatIntensity={0.2}>
          <group position={labelPos}>
            <mesh>
              <planeGeometry args={[1.8, 0.7]} />
              <meshBasicMaterial color="#1E293B" transparent opacity={0.92} side={THREE.DoubleSide} />
            </mesh>
            <Text position={[0, 0.12, 0.01]} fontSize={0.17} color={color} fontWeight="bold" anchorX="center">
              {label} {pct}%
            </Text>
            <Text position={[0, -0.12, 0.01]} fontSize={0.14} color="#94A3B8" anchorX="center">
              {value.toLocaleString()}원
            </Text>
          </group>
        </Float>
      )}
    </group>
  );
}

function PieScene({ data }: { data: PieData[] }) {
  const groupRef = useRef<THREE.Group>(null);
  const total = data.reduce((s, d) => s + d.amount, 0);

  useFrame((_state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.z += delta * 0.1;
    }
  });

  let currentAngle = -Math.PI / 2;

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 5, 4]} intensity={0.7} color="#E2E8F0" />
      <pointLight position={[-2, 3, 2]} intensity={0.3} color="#06B6D4" />
      <pointLight position={[2, -3, 2]} intensity={0.2} color="#8B5CF6" />

      <group ref={groupRef} rotation={[-Math.PI / 5, 0, 0]}>
        {data.map((item, i) => {
          const angle = (item.amount / total) * Math.PI * 2;
          const startAngle = currentAngle;
          const endAngle = currentAngle + angle;
          currentAngle = endAngle;
          const pct = total > 0 ? Math.round((item.amount / total) * 100) : 0;

          return (
            <PieSegment
              key={item.name}
              startAngle={startAngle}
              endAngle={endAngle}
              color={COLORS[i % COLORS.length]}
              label={item.name}
              value={item.amount}
              pct={pct}
            />
          );
        })}
      </group>

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 4}
        maxPolarAngle={Math.PI / 2}
      />
    </>
  );
}

export default function Chart3DPie({ data }: { data: PieData[] }) {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500 text-sm">
        데이터 없음
      </div>
    );
  }

  return (
    <div className="canvas-container w-full h-full">
      <Canvas
        camera={{ position: [0, 2.5, 3.5], fov: 40 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: "transparent" }}
      >
        <PieScene data={data} />
      </Canvas>
    </div>
  );
}
