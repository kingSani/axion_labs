"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { useRef } from "react";
import * as THREE from "three";

function BouncingBall() {
  const ball = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const time = clock.getElapsedTime();
    const bounce = Math.abs(Math.sin(time * 2.1));

    if (ball.current) {
      ball.current.position.y = 0.7 + bounce * 1.15;
      ball.current.rotation.x = time * 0.25;
      ball.current.rotation.y = time * 0.55;
    }

    if (shadow.current) {
      const scale = 1 + bounce * 0.3;
      shadow.current.scale.set(scale, scale * 0.45, 1);
    }
  });

  return (
    <>
      <group ref={ball} position={[0, 0.7, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.58, 64, 64]} />
          <meshStandardMaterial
            color="#ff633e"
            roughness={0.2}
            metalness={0.25}
          />
        </mesh>

        {/* Subtle orbiting detail */}
        <mesh rotation={[0.7, 0.3, 0.2]}>
          <torusGeometry args={[0.61, 0.012, 12, 100]} />
          <meshStandardMaterial
            color="#ffb08f"
            metalness={0.8}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Soft shadow beneath the ball */}
      <mesh
        ref={shadow}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.015, 0]}
      >
        <circleGeometry args={[0.75, 64]} />
        <meshBasicMaterial
          color="#ff633e"
          transparent
          opacity={0.16}
          depthWrite={false}
        />
      </mesh>

      <ContactShadows
        position={[0, 0, 0]}
        opacity={0.35}
        scale={3}
        blur={2.5}
        far={2}
      />
    </>
  );
}

export default function NotFoundScene() {
  return (
    <div className="h-[190px] w-full sm:h-[220px] lg:h-[250px]">
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: [0, 1.2, 5], fov: 38 }}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={1.2} />

        <directionalLight position={[3, 5, 4]} intensity={3} castShadow />

        <pointLight position={[-3, 2, -2]} intensity={2} color="#ff633e" />

        <BouncingBall />
      </Canvas>
    </div>
  );
}
