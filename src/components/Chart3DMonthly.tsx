"use client";

import { useRef, useState, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Text, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

interface MonthData {
  month: string;
  amount: number;
}

function Bar({
  position,
  height,
  color,
  label,
  value,
  maxHeight,
}: {
  position: [number, number, number];
  height: number;
  color: string;
  label: string;
  value: number;
  maxHeight: number;
}) {
  const meshRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [animatedHeight, setAnimatedHeight] = useState(0);

  const normalizedHeight = maxHeight > 0 ? (height / maxHeight) * 2.5 : 0;

  useFrame((_state, delta) => {
    setAnimatedHeight((prev) => {
      const target = normalizedHeight;
      return THREE.MathUtils.lerp(prev, target, delta * 3);
    });
  });

  const barHeight = Math.max(animatedHeight, 0.05);

  return (
    <group ref={meshRef} position={position}>
      <RoundedBox
        args={[0.5, barHeight, 0.5]}
        radius={0.05}
        position={[0, barHeight / 2, 0]}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { setHovered(false); document.body.style.cursor = "default"; }}
      >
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

      <Text
        position={[0, -0.25, 0]}
        fontSize={0.18}
        color="#94A3B8"
        anchorX="center"
        anchorY="top"
        rotation={[-Math.PI / 2, 0, 0]}
      >
        {label}
      </Text>

      {hovered && (
        <group position={[0, barHeight + 0.5, 0]}>
          <mesh>
            <planeGeometry args={[1.6, 0.5]} />
            <meshBasicMaterial color="#1E293B" transparent opacity={0.92} side={THREE.DoubleSide} />
          </mesh>
          <Text position={[0, 0.05, 0.01]} fontSize={0.15} color="#06B6D4" fontWeight="bold" anchorX="center">
            {value.toLocaleString()}원
          </Text>
        </group>
      )}
    </group>
  );
}

function GridFloor({ width }: { width: number }) {
  const gridRef = useRef<THREE.GridHelper>(null);

  useMemo(() => {
    if (gridRef.current) {
      gridRef.current.position.y = 0;
    }
  }, []);

  return (
    <gridHelper
      ref={gridRef}
      args={[width + 2, 10, "#1E293B", "#1E293B"]}
      position={[width / 2 - 0.5, 0, 0]}
    />
  );
}

function MonthlyScene({ data }: { data: MonthData[] }) {
  const maxAmount = Math.max(...data.map((d) => d.amount), 1);
  const totalWidth = data.length * 0.9;

  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 8, 5]} intensity={0.6} color="#E2E8F0" />
      <pointLight position={[-3, 4, 2]} intensity={0.3} color="#06B6D4" />
      <pointLight position={[3, 4, -2]} intensity={0.2} color="#8B5CF6" />

      <GridFloor width={totalWidth} />

      {data.map((item, i) => {
        const x = i * 0.9 - (data.length * 0.9) / 2 + 0.45;
        const gradientT = data.length > 1 ? i / (data.length - 1) : 0;
        const color = new THREE.Color("#06B6D4").lerp(new THREE.Color("#8B5CF6"), gradientT);

        return (
          <Bar
            key={item.month}
            position={[x, 0, 0]}
            height={item.amount}
            color={`#${color.getHexString()}`}
            label={item.month}
            value={item.amount}
            maxHeight={maxAmount}
          />
        );
      })}

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 6}
        maxPolarAngle={Math.PI / 2.5}
        autoRotate
        autoRotateSpeed={0.5}
      />
    </>
  );
}

export default function Chart3DMonthly({ data }: { data: MonthData[] }) {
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
        camera={{ position: [0, 3, 5], fov: 40 }}
        gl={{ antialias: true, alpha: true }}
        style={{ background: "transparent" }}
      >
        <MonthlyScene data={data} />
      </Canvas>
    </div>
  );
}
