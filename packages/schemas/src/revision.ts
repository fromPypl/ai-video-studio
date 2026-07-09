import { z } from "zod";
import { creativeBriefSchema } from "./creative-brief";
import { outlineSchema } from "./outline";
import { scriptSchema } from "./script";

export const REVISION_CREATED_BY = ["ai", "user", "system"] as const;

export const normalizedSceneSchema = z.object({
  id: z.string().uuid(),
  sceneIndex: z.number().int(),
  startMs: z.number().int(),
  endMs: z.number().int(),
  narration: z.string(),
  visualInstruction: z.string(),
  overlayText: z.string().nullable(),
  transition: z.string().nullable(),
  assetRequirements: z.array(z.string()),
});

export type NormalizedScene = z.infer<typeof normalizedSceneSchema>;

export const revisionSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  parentRevisionId: z.string().uuid().nullable(),
  revisionNumber: z.number().int(),
  creativeBrief: creativeBriefSchema.nullable(),
  outline: outlineSchema.nullable(),
  script: scriptSchema.nullable(),
  targetDurationMs: z.number().int(),
  estimatedDurationMs: z.number().int().nullable(),
  actualDurationMs: z.number().int().nullable(),
  createdBy: z.enum(REVISION_CREATED_BY),
  createdAt: z.string(),
  scenes: z.array(normalizedSceneSchema),
});

export type Revision = z.infer<typeof revisionSchema>;

export const analyzeRequestSchema = z.object({
  referenceId: z.string().uuid().optional(),
});
export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;

export const generateRevisionRequestSchema = z.object({
  referenceId: z.string().uuid().optional(),
});
export type GenerateRevisionRequest = z.infer<typeof generateRevisionRequestSchema>;
