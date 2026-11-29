"use client";

import { useCallback } from "react";
import ModelViewer from "@/app/components/store/ModelViewer";
import type { ModelMeasurements } from "@/app/components/store/types";

export default function AuthModelPanel() {
  const handleMeasurements = useCallback(
    (_measurements: ModelMeasurements) => {},
    [],
  );

  return (
    <aside className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-[58%] items-center justify-center lg:flex">
      <div className="pointer-events-auto relative flex h-[min(72svh,560px)] w-full max-w-[760px] items-center justify-center">
        {/* Subtle glow behind the actual model */}
        <div className="pointer-events-none absolute left-[42%] top-1/2 h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-500/[0.10] blur-[100px]" />

        {/* Transparent 3D object */}
        <div className="relative z-10 h-full w-[82%]">
          <ModelViewer
            url="/models/HardHat.glb"
            onMeasurements={handleMeasurements}
          />
        </div>

        {/* Caption belongs to the object */}
        <div className="absolute bottom-[15%] right-[3%] z-20 max-w-[125px]">
          <span className="mb-2 block h-[2px] w-7 rounded-full bg-orange-500" />
          <p className="text-sm font-medium leading-5 text-white/80">
            Ideas, made tangible.
          </p>
        </div>
      </div>
    </aside>
  );
}
