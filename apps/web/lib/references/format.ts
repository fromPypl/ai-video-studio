import type { Reference } from "@ai-video-studio/schemas";

export const REFERENCE_TYPE_LABELS: Record<Reference["type"], string> = {
  youtube_url: "YouTube URL",
  tiktok_url: "TikTok URL",
  uploaded_video: "アップロード動画",
  pasted_transcript: "字幕・文字起こし",
};

export const REFERENCE_STATUS_LABELS: Record<Reference["analysisStatus"], string> = {
  metadata_only: "メタデータ取得済み",
  insufficient: "情報不足",
  ready_for_analysis: "分析準備完了",
  analyzing: "分析中",
  analyzed: "分析済み",
  failed: "失敗",
};
