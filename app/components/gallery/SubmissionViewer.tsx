"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { useState } from "react";

// three.js only loads when someone opens the 3D tab.
const GalleryModelViewer = dynamic(() => import("./GalleryModelViewer"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-slate-500">Loading 3D preview…</div>,
});

export default function SubmissionViewer({
  title,
  imageUrls,
  modelUrl,
  modelFormat,
}: {
  title: string;
  imageUrls: string[];
  modelUrl: string | null;
  modelFormat: "stl" | "glb" | null;
}) {
  const has3d = !!modelUrl && !!modelFormat;
  const [tab, setTab] = useState<"images" | "3d">("images");
  const [index, setIndex] = useState(0);

  return (
    <div>
      {has3d && (
        <div role="tablist" className="mb-3 inline-flex rounded-full bg-white p-1 text-sm font-semibold shadow-sm dark:bg-slate-900">
          {(["images", "3d"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-1.5 transition ${tab === t ? "bg-orange-500 text-white" : "text-slate-600 hover:text-orange-500 dark:text-slate-300"}`}
            >
              {t === "images" ? "Images" : "3D preview"}
            </button>
          ))}
        </div>
      )}

      <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-slate-200 dark:bg-slate-800">
        {tab === "3d" && has3d ? (
          <GalleryModelViewer url={modelUrl} format={modelFormat} />
        ) : (
          <Image
            src={imageUrls[index]}
            alt={`${title} (image ${index + 1} of ${imageUrls.length})`}
            fill
            unoptimized
            priority
            sizes="(min-width: 1024px) 60vw, 100vw"
            className="object-contain"
          />
        )}
      </div>

      {tab === "images" && imageUrls.length > 1 && (
        <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {imageUrls.map((url, i) => (
            <li key={url} className="shrink-0">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show image ${i + 1}`}
                aria-current={i === index}
                className={`relative block h-16 w-20 overflow-hidden rounded-xl border-2 transition ${i === index ? "border-orange-500" : "border-transparent opacity-70 hover:opacity-100"}`}
              >
                <Image src={url} alt="" fill unoptimized sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
