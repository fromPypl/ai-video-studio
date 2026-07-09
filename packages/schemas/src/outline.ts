import { z } from "zod";

export const outlineSectionSchema = z.object({
  index: z.number().int().min(0),
  label: z.string().max(100),
  purpose: z.string().max(300),
  // The LLM's own duration estimate. This is NOT trusted to sum exactly to
  // the target — lib/ai/scene-timing.ts deterministically renormalizes the
  // eventual storyboard scenes so the acceptance criterion (sum === target)
  // holds regardless of the model's arithmetic.
  estimatedDurationMs: z.number().int().min(0),
  isHook: z.boolean(),
  isCta: z.boolean(),
});

export const outlineSchema = z.object({
  sections: z.array(outlineSectionSchema).min(2).max(20),
});

export type Outline = z.infer<typeof outlineSchema>;
export type OutlineSection = z.infer<typeof outlineSectionSchema>;
