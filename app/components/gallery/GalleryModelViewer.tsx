"use client";

import { Suspense, useMemo } from "react";
import { Canvas, useLoader } from "@react-three/fiber";
import { Bounds, Center, Environment, OrbitControls, useGLTF } from "@react-three/drei";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";

function StlModel({ url }: { url: string }) {
  const geometry = useLoader(STLLoader, url);
  useMemo(() => geometry.computeVertexNormals(), [geometry]);
  return (
    <Bounds fit clip observe margin={1.25}>
      <Center>
        {/* CAD exports are Z-up; three.js is Y-up. */}
        <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]}>
          <meshStandardMaterial color="#cbd5e1" metalness={0.3} roughness={0.45} />
        </mesh>
      </Center>
    </Bounds>
  );
}

function GlbModel({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  const model = useMemo(() => scene.clone(true), [scene]);
  return (
    <Bounds fit clip observe margin={1.25}>
      <Center>
        <primitive object={model} />
      </Center>
    </Bounds>
  );
}

export default function GalleryModelViewer({ url, format }: { url: string; format: "stl" | "glb" }) {
  return (
    <div className="h-full min-h-72 w-full touch-none">
      <Canvas camera={{ position: [3, 2.5, 4], fov: 38 }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: true, toneMappingExposure: 1.3 }}>
        <ambientLight intensity={0.4} />
        <directionalLight position={[4, 6, 5]} intensity={2.5} />
        <directionalLight position={[-3, 4, -5]} intensity={3} color="#ffffff" />
        <directionalLight position={[-4, 2, 3]} intensity={0.8} color="#fb923c" />
        <Suspense fallback={null}>
          <Environment preset="studio" environmentIntensity={1} />
          {format === "stl" ? <StlModel url={url} /> : <GlbModel url={url} />}
        </Suspense>
        <OrbitControls makeDefault enablePan={false} enableDamping dampingFactor={0.07} />
      </Canvas>
    </div>
  );
}
