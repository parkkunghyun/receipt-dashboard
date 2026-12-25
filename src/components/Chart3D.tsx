"use client";

import { useRef, useState, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Text, RoundedBox, Float } from "@react-three/drei";
import * as THREE from "three";

interface BarData {
  name: string;
  amount: number;
}

function Bar3D({
  position,
  height,
  label,
  value,
  index,
  maxHeight,
}: {
  position: [number, number, number];
  height: number;
  label: string;
  value: number;
  index: number;
  maxHeight: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const [currentHeight, setCurrentHeight] = useState(0);

  const color = useMemo(() => {
    const colors = ["#06B6D4", "#8B5CF6", "#10B981", "#F59E0B", "#EC4899", "#3B82F6"];
    return colors[index % colors.length];
  }, [index]);

  useFrame((_state, delta) => {
    if (currentHeight < height) {
      setCurrentHeight(Math.min(currentHeight + delta * height * 1.5, height));
    }
    if (meshRef.current) {
      meshRef.current.scale.y = THREE.MathUtils.lerp(
        meshRef.current.scale.y,
        hovered ? 1.08 : 1,
        0.1
      );
    }
  });

  const normalizedH = (currentHeight / maxHeight) * 3.5;

  return (
    <group position={position}>
      {/* Bar */}
      <mesh
        ref={meshRef}
        position={[0, normalizedH / 2, 0]}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { setHovered(false); document.body.style.cursor = "default"; }}
      >
        <RoundedBox args={[0.7, normalizedH || 0.01, 0.7]} radius={0.08} smoothness={4}>
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={hovered ? 0.6 : 0.15}
            metalness={0.3}
            roughness={0.4}
            transparent
            opacity={0.9}
          />
        </RoundedBox>
      </mesh>

      {/* Glow plane at top */}
      {normalizedH > 0.1 && (
        <mesh position={[0, normalizedH + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.75, 0.75]} />
          <meshBasicMaterial color={color} transparent opacity={hovered ? 0.4 : 0.15} />
        </mesh>
      )}

      {/* Label */}
      <Text
        position={[0, -0.3, 0]}
        fontSize={0.22}
        color="#94A3B8"
        anchorY="top"
        font="/fonts/inter.woff"
      >
        {label}
      </Text>

      {/* Hover tooltip */}
      {hovered && (
        <Float speed={3} floatIntensity={0.3}>
          <group position={[0, normalizedH + 0.6, 0]}>
            <mesh>
              <RoundedBox args={[2.2, 0.7, 0.05]} radius={0.08}>
                <meshBasicMaterial color="#1E293B" transparent opacity={0.92} />
              </RoundedBox>
            </mesh>
            <Text position={[0, 0.08, 0.03]} fontSize={0.18} color="#06B6D4" fontWeight="bold">
              {value.toLocaleString()}원
            </Text>
            <Text position={[0, -0.15, 0.03]} fontSize={0.13} color="#94A3B8">
              {label}
            </Text>
          </group>
        </Float>
      )}
    </group>
  );
}

function GridFloor() {
  return (
    <group>
      <gridHelper args={[12, 12, "#1E293B", "#1E293B"]} position={[0, -0.01, 0]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <planeGeometry args={[12, 12]} />
        <meshBasicMaterial color="#0F172A" transparent opacity={0.8} />
      </mesh>
    </group>
  );
}

function Scene({ data }: { data: BarData[] }) {
  const maxAmount = Math.max(...data.map((d) => d.amount), 1);
  const spacing = 1.3;
  const startX = -((data.length - 1) * spacing) / 2;

  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight position={[5, 8, 5]} intensity={0.8} color="#E2E8F0" />
      <pointLight position={[-3, 5, -3]} intensity={0.4} color="#06B6D4" />
      <pointLight position={[3, 5, 3]} intensity={0.3} color="#8B5CF6" />

      <GridFloor />

      {data.map((item, i) => (
        <Bar3D
          key={item.name}
          position={[startX + i * spacing, 0, 0]}
          height={item.amount}
          label={item.name}
          value={item.amount}
          index={i}
          maxHeight={maxAmount}
        />
      ))}

      <OrbitControls
        enablePan={false}
        minDistance={4}
        maxDistance={12}
        minPolarAngle={Math.PI / 6}
        maxPolarAngle={Math.PI / 2.2}
        autoRotate
        autoRotateSpeed={0.5}
      />
    </>
  );
}

export default function Chart3D({ data }: { data: BarData[] }) {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500 text-sm">
        데이터가 없습니다
      </div>
    );
  }

  return (
    <div className="canvas-container w-full h-full">
      <Canvas
        camera={{ position: [5, 4, 5], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: "transparent" }}
      >
        <Scene data={data} />
      </Canvas>
    </div>
  );
}
