import { z } from "zod";

export const materialSchema = z.enum(["PLA", "PETG", "ABS", "TPU"]);

export const checkoutSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(50),
  material: materialSchema,
  color: z.string().trim().min(1).max(40),
  scalePercent: z.number().int().min(50).max(150),
  modificationNotes: z.string().trim().max(1000).optional().default(""),
});

export const quoteSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().min(1).max(50),
  material: materialSchema,
  color: z.string().trim().min(1).max(40),
  scalePercent: z.number().int().min(50).max(150),
  request: z.string().trim().min(10).max(2000),
});
