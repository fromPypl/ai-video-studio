// URL normalization for reference registration (ARCHITECTURE.md "URL解析").
// This module only classifies/normalizes; it never fetches anything, so it
// has no SSRF surface. Only the exact canonical/embed forms Sprint 2
// supports are recognized — short links (e.g. vm.tiktok.com) are
// deliberately NOT resolved here, since doing so would require following a
// redirect just to classify the URL, which belongs in the fetch layer
// (safe-fetch.ts), not this pure function. A user pasting a short link
// gets the same "insufficient information" guidance as any other
// unrecognized URL: paste a transcript or upload the rights-owned video.

export type ReferencePlatform = "youtube" | "tiktok";

export type NormalizedReferenceUrl = {
  platform: ReferencePlatform;
  videoId: string;
  canonicalUrl: string;
};

const YOUTUBE_HOSTS = new Set(["www.youtube.com", "youtube.com", "m.youtube.com"]);
const TIKTOK_HOSTS = new Set(["www.tiktok.com", "tiktok.com"]);

// YouTube video IDs are conventionally 11 chars but we accept a slightly
// wider range to avoid false negatives on edge cases, while still
// rejecting obviously-wrong input.
const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{6,20}$/;
const TIKTOK_ID_PATTERN = /^\d{5,25}$/;

function normalizeYoutube(url: URL): NormalizedReferenceUrl | null {
  if (url.hostname.toLowerCase() === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0];
    if (id && YOUTUBE_ID_PATTERN.test(id)) {
      return { platform: "youtube", videoId: id, canonicalUrl: `https://www.youtube.com/watch?v=${id}` };
    }
    return null;
  }

  if (!YOUTUBE_HOSTS.has(url.hostname.toLowerCase())) return null;

  if (url.pathname === "/watch") {
    const id = url.searchParams.get("v");
    if (id && YOUTUBE_ID_PATTERN.test(id)) {
      return { platform: "youtube", videoId: id, canonicalUrl: `https://www.youtube.com/watch?v=${id}` };
    }
    return null;
  }

  const shortsMatch = url.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{6,20})/);
  if (shortsMatch) {
    const id = shortsMatch[1]!;
    return { platform: "youtube", videoId: id, canonicalUrl: `https://www.youtube.com/watch?v=${id}` };
  }

  return null;
}

function normalizeTiktok(url: URL): NormalizedReferenceUrl | null {
  if (!TIKTOK_HOSTS.has(url.hostname.toLowerCase())) return null;

  const match = url.pathname.match(/^\/@([\w.-]+)\/video\/(\d+)/);
  if (!match) return null;

  const [, username, id] = match;
  if (!TIKTOK_ID_PATTERN.test(id!)) return null;

  return {
    platform: "tiktok",
    videoId: id!,
    canonicalUrl: `https://www.tiktok.com/@${username}/video/${id}`,
  };
}

export function normalizeReferenceUrl(rawUrl: string): NormalizedReferenceUrl | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }

  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;

  return normalizeYoutube(url) ?? normalizeTiktok(url);
}
