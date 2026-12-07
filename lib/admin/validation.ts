import { z } from "zod";

const slug = z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const productSchema = z.object({
  slug,
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(1).max(5000),
  category: z.string().trim().min(1).max(100),
  modelUrl: z.string().trim().min(1).max(2000),
  volumeCm3: z.coerce.number().positive().max(1_000_000),
  serviceFeeKobo: z.coerce.number().int().min(0).max(100_000_000),
  published: z.boolean(),
});

export const challengeSchema = z.object({
  slug,
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(1).max(5000),
  drawingSvgKey: z.string().min(1).max(500),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  material: z.string().trim().min(1).max(120),
  densityGCm3: z.coerce.number().positive().max(100),
  targetMassG: z.coerce.number().positive().max(1_000_000),
  tolerancePct: z.coerce.number().positive().max(100),
  randomiseTarget: z.boolean(),
  randomisePct: z.coerce.number().int().min(0).max(100),
  isActive: z.boolean(),
});

export const themeSchema = z.object({
  slug,
  monthKey: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(1).max(5000),
  thumbnailKey: z.string().min(1).max(500),
  submissionsOpen: z.boolean(),
});

export const orderUpdateSchema = z.object({
  fulfillmentStatus: z.enum(["unfulfilled", "processing", "shipped", "completed", "cancelled"]).optional(),
  modificationNotes: z.string().max(5000).nullable().optional(),
}).refine((data) => Object.keys(data).length > 0);

export const quoteUpdateSchema = z.object({
  status: z.enum(["pending", "contacted", "quoted", "accepted", "completed", "cancelled"]),
});

export const galleryUpdateSchema = z.object({
  status: z.enum(["pending", "published", "rejected"]).optional(),
  featured: z.boolean().optional(),
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().min(1).max(5000).optional(),
  tools: z.string().max(1000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
}).refine((data) => Object.keys(data).length > 0);

export const attemptReviewSchema = z.object({
  reviewStatus: z.enum(["none", "approved", "rejected"]),
});

export const staffRoleSchema = z.object({
  email: z.string().trim().email().max(320),
  role: z.enum(["operations", "content"]),
});
