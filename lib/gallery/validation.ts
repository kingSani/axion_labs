import { z } from "zod";
import { MAX_IMAGES } from "./constants";

export const uploadRequestSchema = z.object({
  images: z
    .array(z.object({ contentType: z.string(), size: z.number().int().positive() }))
    .min(1)
    .max(MAX_IMAGES),
  model: z
    .object({ fileName: z.string().max(200), size: z.number().int().positive() })
    .nullable()
    .optional(),
});

export const createSubmissionSchema = z.object({
  themeId: z.string().uuid(),
  title: z.string().trim().min(3).max(80),
  description: z.string().trim().min(10).max(2000),
  tools: z.string().trim().max(120).optional().default(""),
  tags: z.array(z.string().trim().min(1).max(24)).max(6).optional().default([]),
  imageKeys: z.array(z.string().max(300)).min(1).max(MAX_IMAGES),
  modelKey: z.string().max(300).nullable().optional(),
});

export const moderationSchema = z.object({
  status: z.enum(["pending", "published", "rejected"]).optional(),
  featured: z.boolean().optional(),
});
