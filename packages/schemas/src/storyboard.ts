import { z } from "zod";

// Scenes carry an estimated duration, not start/end times. The model is
// unreliable at cumulative arithmetic across many scenes (rounding drift,
// occasional overlaps); start_ms/end_ms are instead computed deterministically
// from scene order + normalized durations in lib/ai/scene-timing.ts, which is
// what guarantees the sum equals the target duration exactly (AT-05).
export const storyboardSceneSchema = z.object({
  sceneIndex: z.number().int().min(0),
  estimatedDurationMs: z.number().int().min(0),
  narration: z.string().max(2000),
  visualInstruction: z.string().max(500),
  overlayText: z.string().max(200).nullable(),
  transition: z.string().max(100).nullable(),
  assetRequirements: z.array(z.string().max(200)).max(10),
  isHook: z.boolean(),
  isCta: z.boolean(),
});

export const storyboardSchema = z.object({
  scenes: z.array(storyboardSceneSchema).min(2).max(30),
});

export type Storyboard = z.infer<typeof storyboardSchema>;
export type StoryboardScene = z.infer<typeof storyboardSceneSchema>;
