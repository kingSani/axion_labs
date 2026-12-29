import { z } from "zod";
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
