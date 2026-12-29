"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, FileBox, Image as ImageIcon, X } from "lucide-react";
import { resizeImage } from "./resize-image";
import {
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_IMAGES,
  MAX_MODEL_BYTES,
} from "@/lib/gallery/constants";
import { MAX_TAG_LENGTH, MAX_TAGS } from "@/lib/gallery/validation";

type ThemeOption = { id: string; slug: string; title: string; label: string };

type FieldName =
  | "themeId"
  | "title"
  | "description"
  | "tools"
  | "tags"
  | "images"
  | "model";

type FieldErrors = Partial<Record<FieldName, string>>;

const baseInputClass =
  "w-full rounded-2xl border bg-white px-4 py-3 text-sm outline-none transition dark:bg-slate-900";

function inputClass(hasError?: boolean) {
  return `${baseInputClass} ${
    hasError
      ? "border-rose-500 focus:border-rose-500 ring-2 ring-rose-500/15"
      : "border-slate-200 focus:border-orange-500 dark:border-slate-700"
  }`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function parseTags(raw: string): string[] {
  return raw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

async function readJsonSafe(
  res: Response,
): Promise<{ error?: string; fieldErrors?: FieldErrors; [key: string]: unknown } | null> {
  const text = await res.text().catch(() => "");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [done, setDone] = useState(false);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const modelInputRef = useRef<HTMLInputElement | null>(null);

  const parsedTags = parseTags(tags);

  function setFieldError(field: FieldName, message?: string) {
    setFieldErrors((prev) => {
      if (!message) {
        if (!(field in prev)) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      }
      return { ...prev, [field]: message };
    });
  }

  function validateTitle(value: string): string | undefined {
    const trimmed = value.trim();
    if (!trimmed) return "Please enter a title for your design.";
    if (trimmed.length < 3) return "Title must be at least 3 characters.";
    if (trimmed.length > 80) return "Title must be 80 characters or fewer.";
    return undefined;
  }

  function validateDescription(value: string): string | undefined {
    const trimmed = value.trim();
    if (!trimmed) return "Please tell us a bit about your design.";
    if (trimmed.length < 10)
      return "Description must be at least 10 characters.";
    if (trimmed.length > 2000)
      return "Description must be 2,000 characters or fewer.";
    return undefined;
  }

  function validateTools(value: string): string | undefined {
    if (value.trim().length > 120) {
      return "Software used must be 120 characters or fewer.";
    }
    return undefined;
  }

  function validateTags(value: string): string | undefined {
    const list = parseTags(value);
    if (list.length > MAX_TAGS) {
      return `You can add up to ${MAX_TAGS} tags (currently ${list.length}).`;
    }
    const tooLong = list.find((t) => t.length > MAX_TAG_LENGTH);
    if (tooLong) {
      return `Tag "${tooLong.slice(0, 18)}…" is too long (max ${MAX_TAG_LENGTH} characters per tag).`;
    }
    return undefined;
  }

  function validateImages(list: File[]): string | undefined {
    if (list.length === 0) return "Add at least one rendered image.";
    if (list.length > MAX_IMAGES) {
      return `You can upload up to ${MAX_IMAGES} images.`;
    }
    for (const file of list) {
      if (!(file.type in IMAGE_TYPES)) {
        return `"${file.name}" is not a supported image. Use JPEG, PNG, or WebP.`;
      }
      if (file.size === 0) {
        return `"${file.name}" appears to be empty.`;
      }
    }
    return undefined;
  }

  function validateModel(file: File | null): string | undefined {
    if (!file) return "Uploading a .glb 3D model is required.";
    if (!file.name.toLowerCase().endsWith(".glb")) {
      return `"${file.name}" is not a .glb file. Please export your 3D model as .glb (STL is not accepted).`;
    }
    if (file.size === 0) {
      return `"${file.name}" appears to be empty.`;
    }
    if (file.size > MAX_MODEL_BYTES) {
      return `"${file.name}" is ${formatBytes(file.size)} — maximum allowed size is 30 MB.`;
    }
    return undefined;
  }

  function validateAll(): FieldErrors {
    const next: FieldErrors = {};
    if (!themeId) next.themeId = "Please select a theme.";
    const titleErr = validateTitle(title);
    if (titleErr) next.title = titleErr;
    const descErr = validateDescription(description);
    if (descErr) next.description = descErr;
    const toolsErr = validateTools(tools);
    if (toolsErr) next.tools = toolsErr;
    const tagsErr = validateTags(tags);
    if (tagsErr) next.tags = tagsErr;
    const imgErr = validateImages(images);
    if (imgErr) next.images = imgErr;
    const modelErr = validateModel(model);
    if (modelErr) next.model = modelErr;
    return next;
  }

  function handleImagesChange(filesList: FileList | null) {
    const picked = Array.from(filesList ?? []);
    if (picked.length === 0) {
      setImages([]);
      setFieldError("images", "Add at least one rendered image.");
      return;
    }

    const unsupported = picked.find((f) => !(f.type in IMAGE_TYPES));
    if (unsupported) {
      setImages([]);
      if (imageInputRef.current) imageInputRef.current.value = "";
      setFieldError(
        "images",
        `"${unsupported.name}" is not a JPEG, PNG, or WebP image.`,
      );
      return;
    }

    if (picked.length > MAX_IMAGES) {
      setImages(picked.slice(0, MAX_IMAGES));
      setFieldError(
        "images",
        `Only the first ${MAX_IMAGES} images were kept (maximum ${MAX_IMAGES} allowed).`,
      );
      return;
    }

    setImages(picked);
    setFieldError("images", validateImages(picked));
  }

  function removeImage(index: number) {
    const next = images.filter((_, i) => i !== index);
    setImages(next);
    if (next.length === 0 && imageInputRef.current) {
      imageInputRef.current.value = "";
    }
    setFieldError("images", validateImages(next));
  }

  function handleModelChange(file: File | null) {
    if (!file) {
      setModel(null);
      setFieldError("model", "Uploading a .glb 3D model is required.");
      return;
    }
    const err = validateModel(file);
    if (err) {
      setModel(null);
      if (modelInputRef.current) modelInputRef.current.value = "";
      setFieldError("model", err);
      return;
    }
    setModel(file);
    setFieldError("model", undefined);
  }

  function clearModel() {
    setModel(null);
    if (modelInputRef.current) modelInputRef.current.value = "";
    setFieldError("model", "Uploading a .glb 3D model is required.");
  }

  function startAnotherSubmission() {
    setTitle("");
    setDescription("");
    setTools("");
    setTags("");
    setImages([]);
    setModel(null);
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (modelInputRef.current) modelInputRef.current.value = "";
    setError("");
    setFieldErrors({});
    setDone(false);
  }

  async function handleSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const errors = validateAll();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError("Please fix the highlighted fields before submitting.");
      return;
    }
    setFieldErrors({});
    if (!model) return;

    setBusy(true);
    try {
      setStatus("Preparing images…");
      const blobs: Blob[] = [];
      for (const file of images) {
        try {
          const blob = await resizeImage(file);
          if (blob.size > MAX_IMAGE_BYTES) {
            setFieldError(
              "images",
              `"${file.name}" is still over 5 MB after compression. Please use a smaller image.`,
            );
            throw new Error(
              `"${file.name}" exceeds the 5 MB limit even after compression.`,
            );
          }
          blobs.push(blob);
        } catch (imgErr) {
          if (imgErr instanceof Error && imgErr.message.includes("5 MB")) {
            throw imgErr;
          }
          setFieldError(
            "images",
            `Could not process "${file.name}". Please re-export it as a standard JPEG, PNG, or WebP.`,
          );
          throw new Error(`Could not process image "${file.name}".`);
        }
      }

      setStatus("Requesting upload…");
      let presign: Response;
      try {
        presign = await fetch("/api/gallery/uploads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            images: blobs.map((b) => ({ contentType: b.type, size: b.size })),
            model: { fileName: model.name, size: model.size },
          }),
        });
      } catch {
        throw new Error(
          "Network error while contacting the server. Check your connection and try again.",
        );
      }

      const presigned = await readJsonSafe(presign);
      if (!presign.ok) {
        if (presigned?.fieldErrors) {
          setFieldErrors(presigned.fieldErrors);
        }
        throw new Error(
          presigned?.error ??
            `Could not start the upload (HTTP ${presign.status}). Please try again.`,
        );
      }

      const uploads = (presigned?.uploads ?? []) as {
        kind: "image" | "model";
        key: string;
        uploadUrl: string;
        contentType: string;
      }[];
      const imageSlots = uploads.filter((u) => u.kind === "image");
      const modelSlot = uploads.find((u) => u.kind === "model");

      if (imageSlots.length !== blobs.length || !modelSlot) {
        throw new Error(
          "Upload session was incomplete. Please try submitting again.",
        );
      }

      setStatus("Uploading files…");
      const puts = [
        ...imageSlots.map((slot, i) => ({
          slot,
          body: blobs[i] as Blob,
          label: images[i]?.name ?? `image ${i + 1}`,
          field: "images" as FieldName,
        })),
        {
          slot: modelSlot,
          body: model as Blob,
          label: model.name,
          field: "model" as FieldName,
        },
      ];

      await Promise.all(
        puts.map(async ({ slot, body, label, field }) => {
          let putRes: Response;
          try {
            putRes = await fetch(slot.uploadUrl, {
              method: "PUT",
              headers: { "Content-Type": slot.contentType },
              body,
            });
          } catch {
            setFieldError(
              field,
              `Network error while uploading "${label}". Check your connection and try again.`,
            );
            throw new Error(
              `Could not upload "${label}" due to a network error. Please try again.`,
            );
          }
          if (!putRes.ok) {
            setFieldError(
              field,
              `Failed to upload "${label}" (HTTP ${putRes.status}). Please retry.`,
            );
            throw new Error(
              `Failed to upload "${label}" (HTTP ${putRes.status}). Please try again.`,
            );
          }
        }),
      );

      setStatus("Saving…");
      let res: Response;
      try {
        res = await fetch("/api/gallery/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            themeId,
            title: title.trim(),
            description: description.trim(),
            tools: tools.trim(),
            tags: parseTags(tags),
            imageKeys: imageSlots.map((s) => s.key),
            modelKey: modelSlot.key,
          }),
        });
      } catch {
        throw new Error(
          "Network error while saving your submission. Please try again.",
        );
      }

      const saved = await readJsonSafe(res);
      if (!res.ok) {
        if (saved?.fieldErrors) {
          setFieldErrors(saved.fieldErrors);
        }
        throw new Error(
          saved?.error ??
            `Could not save your submission (HTTP ${res.status}). Please try again.`,
        );
      }
      setDone(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while submitting. Please try again.",
      );
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  if (done) {
    return (
      <div className="rounded-3xl border-2 border-emerald-200 bg-white p-8 text-center shadow-sm dark:border-emerald-900/50 dark:bg-slate-900">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 size={26} />
        </div>
        <h2 className="mt-4 text-xl font-extrabold">Submitted for review</h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Thanks! Your design and 3D model will appear in the gallery once a
          moderator approves them.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={startAnotherSubmission}
            className="inline-flex rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-2.5 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0"
          >
            Submit another design
          </button>
          <Link
            href="/gallery"
            className="inline-flex rounded-2xl border-2 border-slate-200 px-6 py-2.5 text-xs font-extrabold uppercase tracking-wide transition hover:border-orange-500 hover:text-orange-500 dark:border-slate-700"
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
      noValidate
      className="space-y-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900"
    >
      <label className="block text-sm font-semibold">
        Theme <span className="text-rose-500">*</span>
        <select
          className={`${inputClass(!!fieldErrors.themeId)} mt-2`}
          value={themeId}
          aria-invalid={!!fieldErrors.themeId}
          onChange={(e) => {
            setThemeId(e.target.value);
            setFieldError(
              "themeId",
              e.target.value ? undefined : "Please select a theme.",
            );
          }}
        >
          {themes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label} · {t.title}
            </option>
          ))}
        </select>
        {fieldErrors.themeId && (
          <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {fieldErrors.themeId}
          </p>
        )}
      </label>

      <label className="block text-sm font-semibold">
        <span className="flex items-center justify-between gap-2">
          <span>
            Title <span className="text-rose-500">*</span>
          </span>
          <span className="text-xs font-normal text-slate-400">
            {title.trim().length}/80
          </span>
        </span>
        <input
          className={`${inputClass(!!fieldErrors.title)} mt-2`}
          value={title}
          aria-invalid={!!fieldErrors.title}
          onChange={(e) => {
            const val = e.target.value;
            setTitle(val);
            if (fieldErrors.title) setFieldError("title", validateTitle(val));
          }}
          onBlur={() => setFieldError("title", validateTitle(title))}
          maxLength={80}
          placeholder="e.g. Planetary Gear Assembly"
        />
        {fieldErrors.title && (
          <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {fieldErrors.title}
          </p>
        )}
      </label>

      <label className="block text-sm font-semibold">
        <span className="flex items-center justify-between gap-2">
          <span>
            About your design <span className="text-rose-500">*</span>
          </span>
          <span className="text-xs font-normal text-slate-400">
            {description.trim().length}/2000
          </span>
        </span>
        <textarea
          className={`${inputClass(!!fieldErrors.description)} mt-2 min-h-32`}
          value={description}
          aria-invalid={!!fieldErrors.description}
          onChange={(e) => {
            const val = e.target.value;
            setDescription(val);
            if (fieldErrors.description) {
              setFieldError("description", validateDescription(val));
            }
          }}
          onBlur={() =>
            setFieldError("description", validateDescription(description))
          }
          maxLength={2000}
          placeholder="Describe your design intent, key features, or modeling approach…"
        />
        {fieldErrors.description && (
          <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {fieldErrors.description}
          </p>
        )}
      </label>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Software used
          <input
            className={`${inputClass(!!fieldErrors.tools)} mt-2`}
            value={tools}
            aria-invalid={!!fieldErrors.tools}
            onChange={(e) => {
              const val = e.target.value;
              setTools(val);
              setFieldError("tools", validateTools(val));
            }}
            maxLength={120}
            placeholder="SolidWorks, Fusion 360…"
          />
          {fieldErrors.tools && (
            <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {fieldErrors.tools}
            </p>
          )}
        </label>

        <label className="block text-sm font-semibold">
          <span className="flex items-center justify-between gap-2">
            <span>
              Tags{" "}
              <span className="font-normal text-slate-500">
                (comma separated)
              </span>
            </span>
            <span className="text-xs font-normal text-slate-400">
              {parsedTags.length}/{MAX_TAGS}
            </span>
          </span>
          <input
            className={`${inputClass(!!fieldErrors.tags)} mt-2`}
            value={tags}
            aria-invalid={!!fieldErrors.tags}
            onChange={(e) => {
              const val = e.target.value;
              setTags(val);
              setFieldError("tags", validateTags(val));
            }}
            placeholder="gears, assembly"
          />
          {fieldErrors.tags && (
            <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {fieldErrors.tags}
            </p>
          )}
        </label>
      </div>

      <div>
        <label className="block text-sm font-semibold">
          Rendered images <span className="text-rose-500">*</span>{" "}
          <span className="font-normal text-slate-500">
            (1–{MAX_IMAGES} JPEG, PNG or WebP; first image is the cover)
          </span>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            aria-invalid={!!fieldErrors.images}
            className={`mt-2 block w-full rounded-2xl border p-2.5 text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-slate-100 file:px-3.5 file:py-1.5 file:text-xs file:font-bold file:text-slate-700 hover:file:bg-slate-200 dark:file:bg-slate-800 dark:file:text-slate-200 ${
              fieldErrors.images
                ? "border-rose-500 ring-2 ring-rose-500/15"
                : "border-slate-200 dark:border-slate-700"
            }`}
            onChange={(e) => handleImagesChange(e.target.files)}
          />
        </label>
        <p className="mt-1.5 text-xs leading-5 text-slate-500 dark:text-slate-400">
          Upload rendered views of your design suitable for gallery thumbnails.
          Submissions without rendered images may be rejected.
        </p>
        {fieldErrors.images && (
          <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {fieldErrors.images}
          </p>
        )}
        {images.length > 0 && (
          <ul className="mt-2.5 space-y-1.5">
            {images.map((file, idx) => (
              <li
                key={`${file.name}-${idx}`}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70"
              >
                <span className="flex min-w-0 items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                  <ImageIcon size={14} className="shrink-0 text-orange-500" />
                  <span className="truncate">{file.name}</span>
                  {idx === 0 && (
                    <span className="shrink-0 rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold text-orange-600 dark:text-orange-400">
                      Cover
                    </span>
                  )}
                  <span className="shrink-0 text-slate-400">
                    {formatBytes(file.size)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => removeImage(idx)}
                  aria-label={`Remove ${file.name}`}
                  className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-200 hover:text-rose-600 dark:hover:bg-slate-700"
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <label className="block text-sm font-semibold">
          3D model <span className="text-rose-500">*</span>{" "}
          <span className="font-normal text-slate-500">
            (Required · .glb only · max 30 MB; STL files are not accepted)
          </span>
          <input
            ref={modelInputRef}
            type="file"
            accept=".glb,model/gltf-binary"
            aria-invalid={!!fieldErrors.model}
            className={`mt-2 block w-full rounded-2xl border p-2.5 text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-slate-100 file:px-3.5 file:py-1.5 file:text-xs file:font-bold file:text-slate-700 hover:file:bg-slate-200 dark:file:bg-slate-800 dark:file:text-slate-200 ${
              fieldErrors.model
                ? "border-rose-500 ring-2 ring-rose-500/15"
                : "border-slate-200 dark:border-slate-700"
            }`}
            onChange={(e) => handleModelChange(e.target.files?.[0] ?? null)}
          />
        </label>
        {fieldErrors.model && (
          <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {fieldErrors.model}
          </p>
        )}
        {model && (
          <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70">
            <span className="flex min-w-0 items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
              <FileBox size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span className="truncate">{model.name}</span>
              <span className="shrink-0 text-slate-400">
                {formatBytes(model.size)}
              </span>
            </span>
            <button
              type="button"
              onClick={clearModel}
              aria-label={`Remove ${model.name}`}
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-200 hover:text-rose-600 dark:hover:bg-slate-700"
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-600 dark:text-rose-400"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={busy || !themeId}
        className="w-full rounded-2xl border-b-4 border-orange-700 bg-orange-500 px-6 py-3.5 text-xs font-extrabold uppercase tracking-wide text-white transition hover:bg-orange-400 active:translate-y-0.5 active:border-b-0 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? status || "Working…" : "Submit for review"}
      </button>
    </form>
  );
}
