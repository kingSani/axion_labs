"use client";

import { Suspense, useEffect, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import {
  Bounds,
  Environment,
  Center,
  OrbitControls,
  useGLTF,
} from "@react-three/drei";
import { Box3, Vector3 } from "three";
import type { ModelMeasurements } from "./types";

function getMeshVolumeInCm3(root: import("three").Object3D): number | null {
  root.updateWorldMatrix(true, true);
  let totalVolumeM3 = 0;
  let foundMesh = false;

  root.traverse((object) => {
    const mesh = object as import("three").Mesh;
    if (!mesh.isMesh || !mesh.geometry?.attributes.position) return;

    const geometry = mesh.geometry;
    const position = geometry.attributes.position;
    const index = geometry.index;
    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    let signedVolume = 0;

    const triangleCount = index ? index.count / 3 : position.count / 3;
    for (let i = 0; i < triangleCount; i += 1) {
      const ia = index ? index.getX(i * 3) : i * 3;
      const ib = index ? index.getX(i * 3 + 1) : i * 3 + 1;
      const ic = index ? index.getX(i * 3 + 2) : i * 3 + 2;

      a.fromBufferAttribute(position, ia).applyMatrix4(mesh.matrixWorld);
      b.fromBufferAttribute(position, ib).applyMatrix4(mesh.matrixWorld);
      c.fromBufferAttribute(position, ic).applyMatrix4(mesh.matrixWorld);
      signedVolume += a.dot(b.clone().cross(c)) / 6;
    }

    if (Number.isFinite(signedVolume) && Math.abs(signedVolume) > 0) {
      totalVolumeM3 += Math.abs(signedVolume);
      foundMesh = true;
    }
  });

  // glTF uses metres. Convert m³ to cm³.
  return foundMesh ? Math.round(totalVolumeM3 * 1_000_000 * 100) / 100 : null;
}

function LoadedModel({
  url,
  onMeasurements,
}: {
  url: string;
  onMeasurements: (measurements: ModelMeasurements) => void;
}) {
  const { scene } = useGLTF(url);
  const model = useMemo(() => scene.clone(true), [scene]);

  useEffect(() => {
    model.updateWorldMatrix(true, true);
    const bounds = new Box3().setFromObject(model);
    const size = bounds.getSize(new Vector3());
    const volumeCm3 = getMeshVolumeInCm3(model);

    // glTF linear units are metres; expose dimensions as millimetres.
    onMeasurements({
      widthMm: Math.round(size.x * 1000 * 10) / 10,
      heightMm: Math.round(size.y * 1000 * 10) / 10,
      depthMm: Math.round(size.z * 1000 * 10) / 10,
      volumeCm3,
    });
  }, [model, onMeasurements]);

  return (
    <Bounds fit clip observe margin={1.25}>
      <Center>
        <primitive object={model} scale={10} />
      </Center>
    </Bounds>
  );
}

export default function ModelViewer({
  url,
  onMeasurements,
}: {
  url: string;
  onMeasurements: (measurements: ModelMeasurements) => void;
}) {
  return (
    <div className="h-full min-h-72 w-full">
      <Canvas
        camera={{ position: [3, 2.5, 4], fov: 38 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, toneMappingExposure: 1.3 }}
      >
        <ambientLight intensity={0.4} />

        {/* key */}
        <directionalLight position={[4, 6, 5]} intensity={2.5} />
        {/* rim: behind and above, separates dark silhouettes from the background */}
        <directionalLight
          position={[-3, 4, -5]}
          intensity={3}
          color="#ffffff"
        />
        {/* your existing warm accent, as a gentle fill */}
        <directionalLight
          position={[-4, 2, 3]}
          intensity={0.8}
          color="#fb923c"
        />

        <Suspense fallback={null}>
          <Environment preset="studio" environmentIntensity={1} />
          <LoadedModel url={url} onMeasurements={onMeasurements} />
        </Suspense>
        <OrbitControls
          makeDefault
          enablePan={false}
          enableZoom
          minDistance={0.5}
          maxDistance={12}
          enableDamping
          dampingFactor={0.07}
        />
      </Canvas>
    </div>
  );
}
