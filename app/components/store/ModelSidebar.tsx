"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  X,
  Rotate3D,
  Ruler,
  Minus,
  Plus,
  LoaderCircle,
  LockKeyhole,
} from "lucide-react";
import { authClient } from "@/lib/auth/client";
import { MATERIALS, formatNaira, type PrintMaterial } from "@/lib/pricing";
import type { ModelMeasurements, StoreProduct } from "./types";

const ModelViewer = dynamic(() => import("./ModelViewer"), { ssr: false });

const colors = ["Black", "White", "Grey", "Orange", "Red", "Blue"];

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export default function ModelSidebar({
  product,
  onClose,
}: {
  product: StoreProduct;
  onClose: () => void;
}) {
  const { data: session, isPending } = authClient.useSession();
  const [quantity, setQuantity] = useState(1);
  const [material, setMaterial] = useState<PrintMaterial>("PLA");
  const [color, setColor] = useState("Black");
  const [scalePercent, setScalePercent] = useState(100);
  const [notes, setNotes] = useState("");
  const [measurements, setMeasurements] = useState<ModelMeasurements | null>(
    null,
  );
  const [priceKobo, setPriceKobo] = useState<number | null>(null);
  const [weightGrams, setWeightGrams] = useState<number | null>(null);
  const [busy, setBusy] = useState<"checkout" | "quote" | null>(null);
  const [message, setMessage] = useState("");

  const handleMeasurements = useCallback((value: ModelMeasurements) => {
    setMeasurements(value);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function updateEstimate() {
      try {
        const response = await fetch("/api/pricing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            productId: product.id,
            quantity,
            material,
            scalePercent,
          }),
        });

        const result = await parseJsonSafe<{
          totalKobo?: number;
          estimatedWeightGrams?: number;
          error?: string;
        }>(response);

        if (!active) return;

        if (
          response.ok &&
          result &&
          typeof result.totalKobo === "number" &&
          result.estimatedWeightGrams !== undefined
        ) {
          setPriceKobo(result.totalKobo);
          setWeightGrams(Number(result.estimatedWeightGrams));
        } else {
          console.error(
            `[/api/pricing] failed with status ${response.status}`,
            result ?? "(empty response body)",
          );
          setPriceKobo(null);
          setWeightGrams(null);
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (!active) return;
        console.error("[/api/pricing] request error:", error);
        setPriceKobo(null);
        setWeightGrams(null);
      }
    }

    void updateEstimate();
    return () => {
      active = false;
      controller.abort();
    };
  }, [product.id, quantity, material, scalePercent]);

  async function requireSignIn() {
    if (session?.user?.id) return true;
    window.location.href = `/auth/signin?callbackURL=${encodeURIComponent("/store")}`;
    return false;
  }

  async function startCheckout() {
    setMessage("");
    if (!(await requireSignIn())) return;
    setBusy("checkout");
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          quantity,
          material,
          color,
          scalePercent,
          modificationNotes: notes,
        }),
      });
      const result = await parseJsonSafe<{
        accessCode?: string;
        error?: string;
      }>(response);

      if (!response.ok || !result?.accessCode) {
        throw new Error(
          result?.error || `Unable to start checkout (${response.status}).`,
        );
      }

      const { default: Paystack } = await import("@paystack/inline-js");
      const popup = new Paystack();
      popup.resumeTransaction(result.accessCode);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Checkout failed.");
    } finally {
      setBusy(null);
    }
  }

  async function requestQuote() {
    setMessage("");
    if (!(await requireSignIn())) return;
    if (notes.trim().length < 10) {
      setMessage("Describe the custom change in at least 10 characters.");
      return;
    }
    setBusy("quote");
    try {
      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          quantity,
          material,
          color,
          scalePercent,
          request: notes,
        }),
      });
      const result = await parseJsonSafe<{ error?: string }>(response);
      if (!response.ok) {
        throw new Error(
          result?.error ||
            `Could not submit your request (${response.status}).`,
        );
      }
      setMessage(
        "Your custom request has been sent. Axion Labs will follow up with a quote.",
      );
      setNotes("");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Quote request failed.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm md:p-4 lg:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full flex-col overflow-y-auto bg-white shadow-2xl md:mx-auto md:max-w-6xl md:flex-row md:overflow-hidden md:rounded-3xl xl:max-w-7xl dark:bg-slate-950">
        {/* Mobile-only sticky top bar */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xl sm:px-5 md:hidden dark:border-slate-800 dark:bg-slate-950/95">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-orange-500">
              Model preview
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold">
              {product.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close model details"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 transition hover:bg-orange-100 dark:bg-slate-900 dark:hover:bg-orange-500/20"
          >
            <X size={18} />
          </button>
        </div>

        {/* LEFT PANE: 3D Model Viewer */}
        <div className="relative h-72 shrink-0 bg-gradient-to-br from-slate-100 to-orange-50 sm:h-96 md:h-full md:min-w-0 md:flex-1 dark:from-slate-900 dark:to-orange-950/20">
          <div className="pointer-events-none hidden md:block">
            <div className="absolute left-6 top-6 z-10 rounded-2xl bg-white/85 px-4 py-2.5 backdrop-blur-md dark:bg-slate-950/80">
              <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {product.title}
              </p>
            </div>
          </div>

          <ModelViewer
            url={product.modelUrl}
            onMeasurements={handleMeasurements}
          />

          <div className="pointer-events-none absolute bottom-3 left-4 flex items-center gap-2 rounded-full bg-white/85 px-3 py-1.5 text-[10px] font-medium text-slate-600 backdrop-blur sm:bottom-6 sm:left-6 sm:py-2 dark:bg-slate-950/85 dark:text-slate-300">
            <Rotate3D size={13} /> Drag to rotate · Pinch/scroll to zoom
          </div>
        </div>

        {/* RIGHT PANE: Scrollable Configuration Sidebar */}
        <aside className="flex w-full flex-col md:h-full md:w-[420px] md:shrink-0 md:overflow-y-auto md:border-l md:border-slate-200 lg:w-[460px] dark:md:border-slate-800">
          <div className="sticky top-0 z-20 hidden items-center justify-between border-b border-slate-200 bg-white/90 px-6 py-4 backdrop-blur-xl md:flex dark:border-slate-800 dark:bg-slate-950/90">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-orange-500">
                Print configuration
              </p>
              <p className="mt-0.5 text-sm font-semibold">{product.title}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close model details"
              className="rounded-full bg-slate-100 p-2 transition hover:bg-orange-100 dark:bg-slate-900 dark:hover:bg-orange-500/20"
            >
              <X size={18} />
            </button>
          </div>

          <div className="space-y-6 px-4 py-6 sm:space-y-7 sm:px-7 sm:py-7 md:px-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-500">
                {product.category}
              </p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
                {product.title}
              </h2>
              <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-400">
                {product.description}
              </p>
            </div>

            <section>
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Ruler size={16} className="text-orange-500" /> Model dimensions
              </div>
              {measurements ? (
                <div className="grid grid-cols-3 gap-2">
                  {[
                    ["Width", measurements.widthMm],
                    ["Height", measurements.heightMm],
                    ["Depth", measurements.depthMm],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-xl bg-slate-100 p-2.5 sm:p-3 dark:bg-slate-900"
                    >
                      <p className="text-[10px] text-slate-500">{label}</p>
                      <p className="mt-1 text-xs font-semibold tabular-nums sm:text-sm">
                        {Number(value).toLocaleString()}{" "}
                        <span className="text-[10px] font-normal text-slate-500">
                          mm
                        </span>
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl bg-slate-100 p-4 text-xs text-slate-500 dark:bg-slate-900">
                  Measuring model geometry…
                </p>
              )}
              <p className="mt-2 text-[10px] leading-5 text-slate-500">
                Dimensions are calculated from the GLB bounding box. GLB files
                should be exported using standard glTF metre units.
              </p>
            </section>

            <section className="space-y-4">
              <h3 className="text-sm font-semibold">Configure your print</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Filament
                  <select
                    value={material}
                    onChange={(event) =>
                      setMaterial(event.target.value as PrintMaterial)
                    }
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-orange-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                  >
                    {Object.entries(MATERIALS).map(([key, item]) => (
                      <option key={key} value={key}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Colour
                  <select
                    value={color}
                    onChange={(event) => setColor(event.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-orange-500 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                  >
                    {colors.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Print scale
                  </p>
                  <div className="mt-2 flex h-11 items-center justify-between rounded-xl border border-slate-200 px-1.5 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() =>
                        setScalePercent((value) => Math.max(50, value - 10))
                      }
                      aria-label="Decrease scale"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-orange-500 dark:hover:bg-slate-800"
                    >
                      <Minus size={15} />
                    </button>
                    <span className="text-sm font-semibold tabular-nums">
                      {scalePercent}%
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setScalePercent((value) => Math.min(150, value + 10))
                      }
                      aria-label="Increase scale"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-orange-500 dark:hover:bg-slate-800"
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Quantity
                  </p>
                  <div className="mt-2 flex h-11 items-center justify-between rounded-xl border border-slate-200 px-1.5 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((value) => Math.max(1, value - 1))
                      }
                      aria-label="Decrease quantity"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-orange-500 dark:hover:bg-slate-800"
                    >
                      <Minus size={15} />
                    </button>
                    <span className="text-sm font-semibold tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((value) => Math.min(50, value + 1))
                      }
                      aria-label="Increase quantity"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-orange-500 dark:hover:bg-slate-800"
                    >
                      <Plus size={15} />
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <section>
              <label className="text-sm font-semibold" htmlFor="custom-request">
                Custom modifications{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                id="custom-request"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={3}
                placeholder="Describe any changes you need. You can request a custom quote below."
                className="mt-3 w-full resize-y rounded-2xl border border-slate-200 bg-white p-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-orange-500 sm:p-4 dark:border-slate-800 dark:bg-slate-900"
              />
              <p className="mt-2 text-[10px] leading-5 text-slate-500">
                Scale, material, colour and quantity are priced automatically.
                More involved design changes can be sent for a separate
                quotation.
              </p>
            </section>

            <section className="rounded-2xl bg-slate-100 p-4 sm:p-5 dark:bg-slate-900">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Estimated filament usage</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {weightGrams === null
                    ? "Calculating…"
                    : `${weightGrams} g / unit`}
                </span>
              </div>
              <div className="mt-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">Estimated total</p>
                  <p className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">
                    {priceKobo === null ? "—" : formatNaira(priceKobo)}
                  </p>
                </div>
                <p className="text-right text-[10px] leading-5 text-slate-500">
                  For {quantity} {quantity === 1 ? "print" : "prints"}
                  <br />
                  Final quote may vary after slicing.
                </p>
              </div>
            </section>

            {message && (
              <p
                role="status"
                className="rounded-xl bg-orange-50 p-3 text-xs leading-5 text-orange-800 dark:bg-orange-500/10 dark:text-orange-200"
              >
                {message}
              </p>
            )}

            {!isPending && !session?.user?.id && (
              <p className="flex items-center gap-2 text-xs text-slate-500">
                <LockKeyhole size={14} /> Sign in is required before payment or
                quote requests.
              </p>
            )}

            <div className="grid gap-3 pb-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={startCheckout}
                disabled={busy !== null || priceKobo === null}
                className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-orange-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy === "checkout" ? (
                  <LoaderCircle className="animate-spin" size={16} />
                ) : null}
                Buy physical print
              </button>
              <button
                type="button"
                onClick={requestQuote}
                disabled={busy !== null || notes.trim().length < 10}
                className="min-h-12 rounded-full border border-slate-300 px-5 py-3 text-sm font-semibold transition hover:border-orange-500 hover:text-orange-500 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700"
              >
                {busy === "quote" ? "Sending request…" : "Request custom quote"}
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
