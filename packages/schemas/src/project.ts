import { z } from "zod";

export const PROJECT_PLATFORMS = [
  "youtube",
  "youtube_shorts",
  "tiktok",
  "instagram_reels",
  "generic",
] as const;

export const PROJECT_ASPECT_RATIOS = ["16:9", "9:16", "1:1"] as const;

export const PROJECT_STATUSES = [
  "draft",
  "analyzing",
  "planned",
  "rendering",
  "ready",
  "revising",
  "failed",
  "archived",
] as const;

// CLAUDE.md 3.3: preset durations the UI offers, plus a free "custom" input.
export const PROJECT_DURATION_PRESETS_MS = [
  15_000, 30_000, 45_000, 60_000, 90_000, 180_000, 300_000,
] as const;

const MIN_DURATION_MS = 1_000;
const MAX_DURATION_MS = 600_000; // 10 minutes, matches MAX_UPLOAD_DURATION_SECONDS ceiling

export const projectPlatformSchema = z.enum(PROJECT_PLATFORMS);
export const projectAspectRatioSchema = z.enum(PROJECT_ASPECT_RATIOS);
export const projectStatusSchema = z.enum(PROJECT_STATUSES);

export const targetDurationMsSchema = z
  .number()
  .int()
  .min(MIN_DURATION_MS, "動画尺は1秒以上で指定してください")
  .max(MAX_DURATION_MS, "動画尺は10分以内で指定してください");

export const createProjectSchema = z.object({
  title: z.string().trim().min(1, "タイトルを入力してください").max(200),
  platform: projectPlatformSchema,
  aspectRatio: projectAspectRatioSchema,
  targetDurationMs: targetDurationMsSchema,
  language: z.string().trim().min(1).max(20).default("ja"),
  purpose: z.string().trim().min(1, "目的を入力してください").max(500),
  audience: z.string().trim().min(1, "対象者を入力してください").max(500),
  topic: z.string().trim().min(1, "テーマを入力してください").max(500),
  cta: z.string().trim().max(200).optional(),
  brandTone: z.string().trim().max(200).optional(),
  prohibitedTerms: z.array(z.string().trim().min(1)).max(50).default([]),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export const updateProjectSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    purpose: z.string().trim().min(1).max(500),
    audience: z.string().trim().min(1).max(500),
    topic: z.string().trim().min(1).max(500),
    cta: z.string().trim().max(200).nullable(),
    brandTone: z.string().trim().max(200).nullable(),
    prohibitedTerms: z.array(z.string().trim().min(1)).max(50),
  })
  .partial();

export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

export const projectSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  title: z.string(),
  platform: projectPlatformSchema,
  aspectRatio: projectAspectRatioSchema,
  targetDurationMs: z.number().int(),
  language: z.string(),
  purpose: z.string(),
  audience: z.string(),
  topic: z.string(),
  cta: z.string().nullable(),
  brandTone: z.string().nullable(),
  prohibitedTerms: z.array(z.string()),
  status: projectStatusSchema,
  currentRevisionId: z.string().uuid().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Project = z.infer<typeof projectSchema>;
