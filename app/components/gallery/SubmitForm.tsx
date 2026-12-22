"use client";

import { useState } from "react";
import Link from "next/link";
import { resizeImage } from "./resize-image";

type ThemeOption = { id: string; slug: string; title: string; label: string };

const inputClass =
  "w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-orange-500 dark:border-slate-700 dark:bg-slate-900";

export default function SubmitForm({ themes }: { themes: ThemeOption[] }) {
  const [themeId, setThemeId] = useState(themes[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tools, setTools] = useState("");
  const [tags, setTags] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [model, setModel] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  function startAnotherSubmission() {
    setTitle("");
    setDescription("");
    setTools("");
    setTags("");
    setImages([]);
    setModel(null);
    setError("");
    setDone(false);
  }

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (images.length === 0) return setError("Add at least one image.");
    setBusy(true);
    try {
      setStatus("Preparing images…");
      const blobs = await Promise.all(images.map((f) => resizeImage(f)));

      setStatus("Requesting upload…");
      const presign = await fetch("/api/gallery/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: blobs.map((b) => ({ contentType: b.type, size: b.size })),
          model: model ? { fileName: model.name, size: model.size } : null,
        }),
      });
      const presigned = await presign.json();
      if (!presign.ok)
        throw new Error(presigned.error ?? "Could not start the upload.");

      const uploads = presigned.uploads as {
        kind: "image" | "model";
        key: string;
        uploadUrl: string;
        contentType: string;
      }[];
      const imageSlots = uploads.filter((u) => u.kind === "image");
      const modelSlot = uploads.find((u) => u.kind === "model");

      setStatus("Uploading files…");
      const puts = [
        ...imageSlots.map((slot, i) => ({ slot, body: blobs[i] as Blob })),
        ...(modelSlot && model
          ? [{ slot: modelSlot, body: model as Blob }]
          : []),
      ];
      await Promise.all(
        puts.map(async ({ slot, body }) => {
          const res = await fetch(slot.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": slot.contentType },
            body,
          });
          if (!res.ok)
            throw new Error("A file failed to upload. Please try again.");
        }),
      );

      setStatus("Saving…");
      const res = await fetch("/api/gallery/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          themeId,
          title,
          description,
          tools,
          tags: tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          imageKeys: imageSlots.map((s) => s.key),
          modelKey: modelSlot?.key ?? null,
        }),
      });
      const saved = await res.json();
      if (!res.ok)
        throw new Error(saved.error ?? "Could not save your submission.");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  if (done) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center shadow-sm dark:bg-slate-900">
        <h2 className="text-xl font-semibold">Submitted for review</h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Thanks! Your design will appear in the gallery once a moderator
          approves it.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={startAnotherSubmission}
            className="inline-flex rounded-full bg-orange-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600"
          >
            Submit another design
          </button>
          <Link
            href="/gallery"
            className="inline-flex rounded-full border border-slate-200 px-6 py-2.5 text-sm font-semibold transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
          >
            Back to the gallery
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-3xl bg-white p-6 shadow-sm sm:p-8 dark:bg-slate-900"
    >
      <label className="block text-sm font-semibold">
        Theme
        <select
          className={`${inputClass} mt-2`}
          value={themeId}
          onChange={(e) => setThemeId(e.target.value)}
        >
          {themes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label} · {t.title}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm font-semibold">
        Title
        <input
          className={`${inputClass} mt-2`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          minLength={3}
          maxLength={80}
        />
      </label>

      <label className="block text-sm font-semibold">
        About your design
        <textarea
          className={`${inputClass} mt-2 min-h-32`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          minLength={10}
          maxLength={2000}
        />
      </label>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Software used
          <input
            className={`${inputClass} mt-2`}
            value={tools}
            onChange={(e) => setTools(e.target.value)}
            maxLength={120}
            placeholder="SolidWorks, Fusion 360…"
          />
        </label>
        <label className="block text-sm font-semibold">
          Tags{" "}
          <span className="font-normal text-slate-500">(comma separated)</span>
          <input
            className={`${inputClass} mt-2`}
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="gears, assembly"
          />
        </label>
      </div>

      <label className="block text-sm font-semibold">
        Images{" "}
        <span className="font-normal text-slate-500">
          (1–6 rendered images; the first is the cover)
        </span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="mt-2 block w-full text-sm"
          onChange={(e) =>
            setImages(Array.from(e.target.files ?? []).slice(0, 6))
          }
        />
      </label>
      <p className="-mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
        Upload rendered views of your design that are suitable for gallery
        thumbnails. Submissions without rendered images may be rejected.
      </p>
      {images.length > 0 && (
        <p className="text-xs text-slate-500">
          {images.length} image{images.length > 1 ? "s" : ""} selected
        </p>
      )}

      <label className="block text-sm font-semibold">
        3D model{" "}
        <span className="font-normal text-slate-500">
          ( .glb only · max 30 MB; STL files are not accepted)
        </span>
        <input
          type="file"
          accept=".glb,model/gltf-binary"
          className="mt-2 block w-full text-sm"
          onChange={(e) => setModel(e.target.files?.[0] ?? null)}
        />
      </label>

      {error && (
        <p
          role="alert"
          className="rounded-2xl bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-600 dark:text-rose-400"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={busy || !themeId}
        className="w-full rounded-full bg-orange-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:opacity-50"
      >
        {busy ? status || "Working…" : "Submit for review"}
      </button>
    </form>
  );
}
