import { z } from "zod";

// Matches PRD F-03's list of style features a user can ask the analysis to
// focus on when a reference is registered.
export const REFERENCE_FEATURES = [
  "hook",
  "structure",
  "tempo",
  "captions",
  "tone",
  "cut",
  "cta",
] as const;

export const referenceFeatureSchema = z.enum(REFERENCE_FEATURES);

export const registerUrlReferenceSchema = z.object({
  url: z.string().trim().url("正しいURLを入力してください"),
  featuresToReference: z.array(referenceFeatureSchema).max(REFERENCE_FEATURES.length).default([]),
});

export type RegisterUrlReferenceInput = z.infer<typeof registerUrlReferenceSchema>;

// rightsAttested must literally be `true` — omitting it or sending `false`
// fails validation before the route handler even runs (AT-04's spirit,
// applied broadly per CLAUDE.md §3.1: any user-provided content reference
// requires the rights confirmation, not just uploads).
export const transcriptReferenceSchema = z.object({
  text: z.string().trim().min(1, "文字起こし・字幕を入力してください").max(50_000),
  sourceLabel: z.string().trim().max(200).optional(),
  rightsAttested: z.literal(true, {
    errorMap: () => ({ message: "権利確認のチェックが必要です" }),
  }),
});

export type TranscriptReferenceInput = z.infer<typeof transcriptReferenceSchema>;

export const ALLOWED_UPLOAD_MIME_TYPES = ["video/mp4", "video/quicktime", "video/webm"] as const;

const MAX_UPLOAD_BYTES = 524_288_000; // 500MiB, matches .env.example's MAX_UPLOAD_BYTES

export const uploadInitSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.enum(ALLOWED_UPLOAD_MIME_TYPES, {
    errorMap: () => ({ message: "対応していないファイル形式です（mp4 / mov / webmのみ）" }),
  }),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(MAX_UPLOAD_BYTES, "ファイルサイズが上限（500MB）を超えています"),
});

export type UploadInitInput = z.infer<typeof uploadInitSchema>;

export const uploadCompleteSchema = z.object({
  fileId: z.string().uuid(),
  rightsAttested: z.literal(true, {
    errorMap: () => ({ message: "権利確認のチェックが必要です" }),
  }),
});

export type UploadCompleteInput = z.infer<typeof uploadCompleteSchema>;

export const REFERENCE_TYPES = ["youtube_url", "tiktok_url", "uploaded_video", "pasted_transcript"] as const;
export const REFERENCE_ANALYSIS_STATUSES = [
  "metadata_only",
  "insufficient",
  "ready_for_analysis",
  "analyzing",
  "analyzed",
  "failed",
] as const;

export const referenceSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  type: z.enum(REFERENCE_TYPES),
  originalUrl: z.string().nullable(),
  canonicalUrl: z.string().nullable(),
  platform: z.string().nullable(),
  featuresToReference: z.array(z.string()),
  metadata: z.record(z.unknown()),
  transcriptText: z.string().nullable(),
  uploadedFileId: z.string().uuid().nullable(),
  rightsAttested: z.boolean(),
  rightsAttestedAt: z.string().nullable(),
  analysisStatus: z.enum(REFERENCE_ANALYSIS_STATUSES),
  createdAt: z.string(),
});

export type Reference = z.infer<typeof referenceSchema>;
