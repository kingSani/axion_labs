"use client";

import { useRef } from "react";
import Image from "next/image";
import { Download } from "lucide-react";

type Props = { title: string; slug: string; material: string; drawingUrl?: string };

const ink = "#334155";
const orange = "#f97316";

function Dimension({
  x1,
  y1,
  x2,
  y2,
  label,
  tx,
  ty,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
  tx: number;
  ty: number;
}) {
  return (
    <g stroke={orange} fill={orange} strokeWidth="1.4">
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        markerStart="url(#arrow)"
        markerEnd="url(#arrow)"
      />
      <text x={tx} y={ty} textAnchor="middle" stroke="none" fontSize="11">
        {label}
      </text>
    </g>
  );
}

const downloadBtnClass =
  "inline-flex items-center gap-1.5 rounded-xl border-2 border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-700 shadow-sm transition hover:border-orange-500 hover:text-orange-600 active:translate-y-0.5 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-orange-400 dark:hover:text-orange-400";

export default function ChallengeDrawing({
  title,
  slug,
  material,
  drawingUrl,
}: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const bracket = slug.includes("bracket");
  const hub = slug.includes("hub");
  const drawingTitle = bracket
    ? "MOUNTING BRACKET"
    : hub
      ? "FLANGED HUB"
      : "CALIBRATION BLOCK";

  function handleDownloadInlineSvg() {
    const svg = svgRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    if (!clone.getAttribute("xmlns")) {
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    }
    const serialized = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([serialized], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slug.replace(/[^a-zA-Z0-9_-]/g, "-")}-drawing.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <section
      aria-labelledby="drawing-title"
      className="mt-8 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-7">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-orange-500">
            Reference sheet · Orthographic views
          </p>
          <h2 id="drawing-title" className="mt-1 text-lg font-semibold">
            2D challenge drawing
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {drawingUrl
              ? "Admin-provided orthographic drawing"
              : "Concept reference · dimensions illustrative"}
          </p>
          {drawingUrl ? (
            <a
              href={`/api/challenges/${encodeURIComponent(slug)}/drawing`}
              download
              className={downloadBtnClass}
            >
              <Download size={14} aria-hidden="true" />
              Download drawing
            </a>
          ) : (
            <button
              type="button"
              onClick={handleDownloadInlineSvg}
              className={downloadBtnClass}
            >
              <Download size={14} aria-hidden="true" />
              Download drawing
            </button>
          )}
        </div>
      </div>
      <div className="overflow-x-auto bg-white p-3 sm:p-5">
        {drawingUrl ? (
          <div className="relative mx-auto aspect-[900/470] w-full max-w-5xl">
            <Image
              src={drawingUrl}
              alt={`${title} orthographic views`}
              fill
              unoptimized
              sizes="(max-width: 1024px) 100vw, 1024px"
              className="object-contain"
            />
          </div>
        ) : (
          <svg
            ref={svgRef}
            role="img"
            aria-labelledby="sheet-title sheet-desc"
            viewBox="0 0 900 470"
            className="mx-auto min-w-[680px] max-w-full text-slate-700"
          >
            <title id="sheet-title">{drawingTitle} orthographic drawing</title>
            <desc id="sheet-desc">
              Top, front, and side views with center lines, dimension arrows,
              and an engineering title block.
            </desc>
            <defs>
              <marker
                id="arrow"
                markerWidth="7"
                markerHeight="7"
                refX="3.5"
                refY="3.5"
                orient="auto-start-reverse"
              >
                <path
                  d="M7 0 0 3.5 7 7"
                  fill="none"
                  stroke={orange}
                  strokeWidth="1.2"
                />
              </marker>
              <pattern
                id="grid"
                width="20"
                height="20"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M20 0H0V20"
                  fill="none"
                  stroke="#94a3b8"
                  strokeOpacity=".12"
                  strokeWidth=".6"
                />
              </pattern>
            </defs>
            <rect
              x="5"
              y="5"
              width="890"
              height="460"
              rx="2"
              fill="url(#grid)"
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
            <g fill="none" stroke={ink} strokeWidth="2.2">
              {hub ? (
                <>
                  <circle cx="250" cy="160" r="69" />
                  <circle cx="250" cy="160" r="23" />
                  {[0, 90, 180, 270].map((angle) => (
                    <circle
                      key={angle}
                      cx={250 + 48 * Math.cos((angle * Math.PI) / 180)}
                      cy={160 + 48 * Math.sin((angle * Math.PI) / 180)}
                      r="7"
                    />
                  ))}
                  <path d="M476 96h124v20h18v88h-18v20H476z" />
                  <path d="M487 116v88m102-88v88" strokeDasharray="5 4" />
                  <circle cx="250" cy="330" r="58" />
                  <circle cx="250" cy="330" r="20" />
                </>
              ) : bracket ? (
                <>
                  <path d="M170 102h128v30h-96v100h-32z" />
                  <circle cx="230" cy="117" r="9" />
                  <circle cx="186" cy="190" r="9" />
                  <path d="M456 102h130v30H488v100h-32z" />
                  <path d="M467 116h105" strokeDasharray="5 4" />
                  <path d="M170 315h128v25h-96v70h-32z" />
                </>
              ) : (
                <>
                  <rect x="160" y="112" width="170" height="96" rx="1" />
                  <path d="M170 122h150v76H170z" strokeDasharray="4 4" />
                  <rect x="460" y="112" width="170" height="62" rx="1" />
                  <path d="M470 122h150v42H470z" strokeDasharray="4 4" />
                  <rect x="160" y="300" width="170" height="62" rx="1" />
                </>
              )}
            </g>
            <g stroke="#64748b" strokeWidth="1" strokeDasharray="8 4 2 4">
              <line x1="135" y1="160" x2="355" y2="160" />
              <line x1="250" y1="76" x2="250" y2="244" />
              <line x1="435" y1="146" x2="650" y2="146" />
              <line x1="545" y1="84" x2="545" y2="240" />
            </g>
            <g fill={ink} fontFamily="ui-monospace, monospace" fontSize="11">
              <text x="160" y="72" fontWeight="700">
                FRONT VIEW
              </text>
              <text x="460" y="72" fontWeight="700">
                SIDE VIEW
              </text>
              <text x="160" y="278" fontWeight="700">
                TOP VIEW
              </text>
              <text x="160" y="390">
                SCALE NTS
              </text>
              <text x="160" y="407">
                THIRD ANGLE PROJECTION
              </text>
            </g>
            <Dimension
              x1={160}
              y1={225}
              x2={330}
              y2={225}
              label={hub ? "Ø68 REF" : bracket ? "80 REF" : "100 REF"}
              tx={245}
              ty={220}
            />
            <Dimension
              x1={350}
              y1={112}
              x2={350}
              y2={208}
              label={hub ? "Ø68 REF" : bracket ? "60 REF" : "60 REF"}
              tx={367}
              ty={164}
            />
            <g fill="none" stroke="#64748b" strokeWidth="1">
              <path d="M620 410h265v45H620zM730 410v45M810 410v45M620 432h265M810 432v23" />
            </g>
            <g fill={ink} fontFamily="ui-monospace, monospace">
              <text x="628" y="423" fontSize="8">
                PART / CHALLENGE
              </text>
              <text x="628" y="446" fontSize="11" fontWeight="700">
                {title.slice(0, 27)}
              </text>
              <text x="738" y="423" fontSize="8">
                MATERIAL
              </text>
              <text x="738" y="446" fontSize="10">
                {material.slice(0, 14)}
              </text>
              <text x="818" y="423" fontSize="8">
                SHEET
              </text>
              <text x="818" y="446" fontSize="10">
                01 / 01
              </text>
            </g>
            <text
              x="20"
              y="447"
              fill={orange}
              fontSize="9"
              fontFamily="ui-monospace, monospace"
            >
              AXION LABS · CHALLENGE SERIES
            </text>
          </svg>
        )}
      </div>
    </section>
  );
}
