// Provider interface per ARCHITECTURE.md §7 and CLAUDE.md §4 ("特定ベンダー
// をコード全体へ直書きしない。すべて providers/ 配下のinterface経由にする").
// Only ever returns metadata (title/author/thumbnail) obtained from each
// platform's public oEmbed endpoint — never the video/audio file itself.

import type { ReferencePlatform } from "@/lib/references/url";

export type ReferenceMetadata = {
  platform: ReferencePlatform;
  videoId: string;
  canonicalUrl: string;
  title: string | null;
  authorName: string | null;
  thumbnailUrl: string | null;
  embeddable: boolean;
};

// Thrown whenever public metadata could not be obtained (private video,
// embedding disabled, deleted, provider error, etc.) — the caller is
// expected to guide the user toward pasting a transcript or uploading a
// rights-owned video instead of fabricating an analysis (see AT-03).
export class MetadataUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MetadataUnavailableError";
  }
}

export interface MetadataProvider {
  supports(url: URL): boolean;
  fetch(url: URL): Promise<ReferenceMetadata>;
}
