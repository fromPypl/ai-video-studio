import type { Project } from "@ai-video-studio/schemas";

export const PLATFORM_LABELS: Record<Project["platform"], string> = {
  youtube: "YouTube",
  youtube_shorts: "YouTube Shorts",
  tiktok: "TikTok",
  instagram_reels: "Instagram Reels",
  generic: "汎用",
};

export const STATUS_LABELS: Record<Project["status"], string> = {
  draft: "下書き",
  analyzing: "分析中",
  planned: "構成案作成済み",
  rendering: "レンダリング中",
  ready: "完成",
  revising: "修正中",
  failed: "失敗",
  archived: "アーカイブ済み",
};

export function formatDurationMs(ms: number): string {
  if (ms % 60_000 === 0 && ms >= 60_000) {
    return `${ms / 60_000}分`;
  }
  return `${Math.round(ms / 1000)}秒`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
