#!/usr/bin/env python3
"""
Axion Labs — Installer script for:
1. Improved field validation and error handling on gallery submissions
   (client + API routes), making .glb 3D model upload compulsory.
2. Download button for 2D challenge drawings (both uploaded R2 drawings via a
   same-origin attachment endpoint and inline SVG fallback drawings).

Run from the root of your `axion_labs` repository:
    python3 install_gallery_validation_and_drawing_download.py
"""

from pathlib import Path
import sys

ROOT = Path.cwd()

FILES: dict[str, str] = {}

FILES["lib/gallery/validation.ts"] = r'''import { z } from "zod";
import { MAX_IMAGES, MAX_MODEL_BYTES } from "./constants";

export const MAX_TAGS = 6;
export const MAX_TAG_LENGTH = 24;

export const uploadRequestSchema = z.object({
  images: z
    .array(
      z.object({
        contentType: z.string().min(1, "Image file type is required."),
        size: z
          .number()
          .int()
          .positive("Each image must be a non-empty file."),
      }),
    )
    .min(1, "Add at least one rendered image.")
    .max(MAX_IMAGES, `You can upload up to ${MAX_IMAGES} images.`),
  model: z.object(
    {
      fileName: z
        .string()
        .trim()
        .min(1, "Please select a .glb 3D model file.")
        .max(200, "Model file name must be 200 characters or fewer.")
        .refine(
          (name) => name.toLowerCase().endsWith(".glb"),
          "3D model must be a .glb file. STL and other formats are not accepted.",
        ),
      size: z
        .number()
        .int()
        .positive("The selected .glb file is empty.")
        .max(MAX_MODEL_BYTES, "The 3D model must be 30 MB or smaller."),
    },
    { error: "A .glb 3D model is required for gallery submissions." },
  ),
});

export const createSubmissionSchema = z.object({
  themeId: z.string().uuid("Please select a valid theme."),
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(80, "Title must be 80 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters.")
    .max(2000, "Description must be 2,000 characters or fewer."),
  tools: z
    .string()
    .trim()
    .max(120, "Software used must be 120 characters or fewer.")
    .optional()
    .default(""),
  tags: z
    .array(
      z
        .string()
        .trim()
        .min(1, "Tags cannot be empty.")
        .max(MAX_TAG_LENGTH, `Each tag must be ${MAX_TAG_LENGTH} characters or fewer.`),
    )
    .max(MAX_TAGS, `You can add up to ${MAX_TAGS} tags.`)
    .optional()
    .default([]),
  imageKeys: z
    .array(z.string().min(1).max(300))
    .min(1, "Add at least one rendered image.")
    .max(MAX_IMAGES, `You can upload up to ${MAX_IMAGES} images.`),
  modelKey: z
    .string({ error: "A .glb 3D model is required." })
    .trim()
    .min(1, "A .glb 3D model is required.")
    .max(300, "Invalid 3D model upload."),
});

export const moderationSchema = z.object({
  status: z.enum(["pending", "published", "rejected"]).optional(),
  featured: z.boolean().optional(),
});

const FIELD_KEY_MAP: Record<string, string> = {
  imageKeys: "images",
  modelKey: "model",
};

/** Flattens a ZodError into a top-level summary message and per-field errors. */
export function formatGalleryValidationError(error: z.ZodError): {
  message: string;
  fieldErrors: Record<string, string>;
} {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const rawKey = String(issue.path[0] ?? "form");
    const key = FIELD_KEY_MAP[rawKey] ?? rawKey;
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  const firstMessage =
    error.issues[0]?.message ?? "Please check the highlighted fields and try again.";
  return { message: firstMessage, fieldErrors };
}
'''

FILES["app/api/gallery/uploads/route.ts"] = r'''import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCaller } from "@/lib/gallery/admin";
import {
  IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_MODEL_BYTES,
  MODEL_TYPES,
} from "@/lib/gallery/constants";
import { galleryKey } from "@/lib/gallery/keys";
import {
  formatGalleryValidationError,
  uploadRequestSchema,
} from "@/lib/gallery/validation";
import { presignChunkUpload } from "@/lib/storage-r2";

function errorResponse(
  error: string,
  status: number,
  fieldErrors?: Record<string, string>,
) {
  return NextResponse.json(
    fieldErrors ? { error, fieldErrors } : { error },
    { status },
  );
}

// Step 1 of a submission: hand back short-lived presigned PUT URLs so the browser
// uploads straight to R2. Files never pass through our server (no bandwidth cost here).
export async function POST(request: Request) {
  const { userId } = await getCaller();
  if (!userId) return errorResponse("Sign in to upload your design.", 401);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return errorResponse("Invalid upload request payload.", 400);
  }

  const parsed = uploadRequestSchema.safeParse(body);
  if (!parsed.success) {
    const { message, fieldErrors } = formatGalleryValidationError(parsed.error);
    return errorResponse(message, 400, fieldErrors);
  }
  const { images, model } = parsed.data;

  const uploads: {
    kind: "image" | "model";
    key: string;
    uploadUrl: string;
    contentType: string;
  }[] = [];

  try {
    for (let i = 0; i < images.length; i++) {
      const image = images[i];
      const ext = IMAGE_TYPES[image.contentType];
      if (!ext) {
        return errorResponse(
          `Image ${i + 1} must be a JPEG, PNG, or WebP file.`,
          400,
          { images: `Image ${i + 1} must be a JPEG, PNG, or WebP file.` },
        );
      }
      if (image.size > MAX_IMAGE_BYTES) {
        return errorResponse(
          `Image ${i + 1} is larger than 5 MB. Please use a smaller image.`,
          413,
          { images: `Image ${i + 1} exceeds the 5 MB limit.` },
        );
      }
      const key = galleryKey(userId, randomUUID(), ext);
      uploads.push({
        kind: "image",
        key,
        contentType: image.contentType,
        uploadUrl: await presignChunkUpload(key, image.contentType),
      });
    }

    const modelExt = model.fileName.split(".").pop()?.toLowerCase() ?? "";
    if (modelExt !== "glb") {
      return errorResponse(
        "3D model must be a .glb file. STL and other formats are not accepted.",
        400,
        {
          model:
            "3D model must be a .glb file. STL and other formats are not accepted.",
        },
      );
    }
    if (model.size > MAX_MODEL_BYTES) {
      return errorResponse("The 3D model must be 30 MB or smaller.", 413, {
        model: "The 3D model exceeds the 30 MB limit.",
      });
    }

    const modelKey = galleryKey(userId, randomUUID(), "glb");
    const contentType = MODEL_TYPES.glb;
    uploads.push({
      kind: "model",
      key: modelKey,
      contentType,
      uploadUrl: await presignChunkUpload(modelKey, contentType),
    });

    return NextResponse.json({ uploads });
  } catch (err) {
    console.error("Failed to presign gallery upload:", err);
    return errorResponse(
      "Could not prepare file uploads right now. Please try again shortly.",
      500,
    );
  }
}
'''

FILES["app/api/gallery/submissions/route.ts"] = r'''import { after, NextResponse } from "next/server";
import { and, count, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { galleryThemesTable, gallerySubmissionsTable } from "@/db/schema";
import { notifyGallerySubmitted } from "@/lib/email/notifications";
import { getCaller } from "@/lib/gallery/admin";
import {
  MAX_IMAGE_BYTES,
  MAX_MODEL_BYTES,
  MAX_SUBMISSIONS_PER_THEME,
} from "@/lib/gallery/constants";
import {
  isImageKey,
  isModelKey,
  modelFormatOf,
  ownsKey,
} from "@/lib/gallery/keys";
import {
  createSubmissionSchema,
  formatGalleryValidationError,
} from "@/lib/gallery/validation";
import { headChunk } from "@/lib/storage-r2";

function errorResponse(
  error: string,
  status: number,
  fieldErrors?: Record<string, string>,
) {
  return NextResponse.json(
    fieldErrors ? { error, fieldErrors } : { error },
    { status },
  );
}

// Step 2: files are already in R2; record the submission as "pending" for moderation.
export async function POST(request: Request) {
  const { userId, name } = await getCaller();
  if (!userId) return errorResponse("Sign in to submit your design.", 401);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return errorResponse("Invalid submission payload.", 400);
  }

  const parsed = createSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    const { message, fieldErrors } = formatGalleryValidationError(parsed.error);
    return errorResponse(message, 400, fieldErrors);
  }
  const input = parsed.data;

  const [theme] = await db
    .select()
    .from(galleryThemesTable)
    .where(eq(galleryThemesTable.id, input.themeId))
    .limit(1);
  if (!theme) {
    return errorResponse("Selected theme was not found.", 404, {
      themeId: "Selected theme was not found.",
    });
  }
  if (!theme.submissionsOpen) {
    return errorResponse("Submissions for this theme are closed.", 409, {
      themeId: "Submissions for this theme are closed.",
    });
  }

  const [{ total }] = await db
    .select({ total: count() })
    .from(gallerySubmissionsTable)
    .where(
      and(
        eq(gallerySubmissionsTable.themeId, theme.id),
        eq(gallerySubmissionsTable.userId, userId),
        ne(gallerySubmissionsTable.status, "rejected"),
      ),
    );
  if (total >= MAX_SUBMISSIONS_PER_THEME) {
    return errorResponse(
      `You can submit up to ${MAX_SUBMISSIONS_PER_THEME} designs per theme.`,
      409,
    );
  }

  // Keys must be the caller's own, correctly typed, and really present in R2.
  for (let i = 0; i < input.imageKeys.length; i++) {
    const key = input.imageKeys[i];
    if (!ownsKey(userId, key) || !isImageKey(key)) {
      return errorResponse(`Image ${i + 1} upload is invalid.`, 400, {
        images: `Image ${i + 1} upload is invalid. Please re-select your images.`,
      });
    }
    const size = await headChunk(key);
    if (size === null) {
      return errorResponse(
        `Image ${i + 1} did not finish uploading. Please retry.`,
        400,
        { images: `Image ${i + 1} did not finish uploading. Please retry.` },
      );
    }
    if (size > MAX_IMAGE_BYTES) {
      return errorResponse(`Image ${i + 1} is larger than 5 MB.`, 413, {
        images: `Image ${i + 1} is larger than 5 MB.`,
      });
    }
  }

  // Compulsory .glb 3D model verification.
  if (
    !ownsKey(userId, input.modelKey) ||
    !isModelKey(input.modelKey) ||
    modelFormatOf(input.modelKey) !== "glb"
  ) {
    return errorResponse(
      "A valid .glb 3D model is required. STL and other formats are not accepted.",
      400,
      { model: "A valid .glb 3D model is required." },
    );
  }
  const modelSize = await headChunk(input.modelKey);
  if (modelSize === null) {
    return errorResponse(
      "The .glb 3D model did not finish uploading. Please retry.",
      400,
      { model: "The .glb 3D model did not finish uploading. Please retry." },
    );
  }
  if (modelSize > MAX_MODEL_BYTES) {
    return errorResponse("The 3D model is larger than 30 MB.", 413, {
      model: "The 3D model is larger than 30 MB.",
    });
  }

  try {
    const [created] = await db
      .insert(gallerySubmissionsTable)
      .values({
        themeId: theme.id,
        userId,
        creatorName: name,
        title: input.title,
        description: input.description,
        tools: input.tools,
        tags: input.tags,
        imageKeys: input.imageKeys,
        modelKey: input.modelKey,
        modelFormat: "glb",
      })
      .returning({ id: gallerySubmissionsTable.id });

    after(() =>
      notifyGallerySubmitted({
        userId,
        creatorName: name,
        submissionTitle: input.title,
        themeTitle: theme.title,
        themeSlug: theme.slug,
      }),
    );

    return NextResponse.json(
      { id: created.id, status: "pending" },
      { status: 201 },
    );
  } catch (err) {
    console.error("Failed to save gallery submission:", err);
    return errorResponse(
      "Could not save your submission right now. Please try again.",
      500,
    );
  }
}
'''

FILES["app/components/gallery/SubmitForm.tsx"] = r'''"use client";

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
'''

FILES["app/api/challenges/[slug]/drawing/route.ts"] = r'''import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { challengesTable } from "@/db/schema";
import { publicUrl } from "@/lib/gallery/keys";

const MIME_BY_EXT: Record<string, string> = {
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  pdf: "application/pdf",
};

const EXT_BY_MIME: Record<string, string> = {
  "image/svg+xml": "svg",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const [challenge] = await db
    .select({
      slug: challengesTable.slug,
      drawingSvgKey: challengesTable.drawingSvgKey,
    })
    .from(challengesTable)
    .where(
      and(eq(challengesTable.slug, slug), eq(challengesTable.isActive, true)),
    )
    .limit(1);

  if (!challenge?.drawingSvgKey) {
    return NextResponse.json({ error: "Drawing not found." }, { status: 404 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(publicUrl(challenge.drawingSvgKey));
  } catch {
    return NextResponse.json(
      { error: "Could not retrieve the challenge drawing right now." },
      { status: 502 },
    );
  }

  if (!upstream.ok) {
    return NextResponse.json(
      { error: "Could not retrieve the challenge drawing." },
      { status: 502 },
    );
  }

  const keyExt = challenge.drawingSvgKey.split(".").pop()?.toLowerCase() ?? "";
  const upstreamType =
    upstream.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ??
    "";
  const ext =
    keyExt in MIME_BY_EXT
      ? keyExt
      : EXT_BY_MIME[upstreamType] ?? "png";
  const contentType =
    upstreamType || MIME_BY_EXT[ext] || "application/octet-stream";

  const safeSlug = challenge.slug.replace(/[^a-zA-Z0-9_-]/g, "-");
  const filename = `${safeSlug}-drawing.${ext}`;

  const buffer = await upstream.arrayBuffer();
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
'''

FILES["app/components/challenges/ChallengeDrawing.tsx"] = r'''"use client";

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
'''


def patch_submit_page() -> None:
    target = ROOT / "app/gallery/submit/page.tsx"
    if not target.exists():
        print(f"Warning: {target} not found; skipping copy update.")
        return
    src = target.read_text(encoding="utf-8")
    old = "Share your renders and optional 3D model for this month&apos;s theme."
    new = "Share your renders and a .glb 3D model for this month&apos;s theme."
    if old in src:
        target.write_text(src.replace(old, new, 1), encoding="utf-8")
        print(f"Updated {target.relative_to(ROOT)} (removed 'optional' from 3D model copy)")
    elif new in src:
        print(f"Already up to date: {target.relative_to(ROOT)}")
    else:
        print(f"Note: could not find expected subtitle in {target.relative_to(ROOT)}; left unchanged.")


def main() -> None:
    expected = ROOT / "app/components/gallery/SubmitForm.tsx"
    if not expected.exists():
        print(
            "Error: run this script from the root of your `axion_labs` repository "
            f"(could not find {expected}).",
            file=sys.stderr,
        )
        sys.exit(1)

    for rel_path, content in FILES.items():
        dest = ROOT / rel_path
        dest.parent.mkdir(parents=True, exist_ok=True)
        existed = dest.exists()
        dest.write_text(content, encoding="utf-8")
        action = "Updated" if existed else "Created"
        print(f"{action} {rel_path}")

    patch_submit_page()

    print("\nDone! Next steps:")
    print("  npm run lint && npm run build")


if __name__ == "__main__":
    main()
