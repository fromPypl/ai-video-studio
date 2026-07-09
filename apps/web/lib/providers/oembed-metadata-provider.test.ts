import { describe, expect, it, vi, beforeEach, beforeAll } from "vitest";
import { safeFetch } from "@/lib/security/safe-fetch";
import { MetadataUnavailableError } from "./metadata-provider";
import type { youtubeMetadataProvider as YoutubeProvider } from "./youtube-metadata-provider";
import type { tiktokMetadataProvider as TiktokProvider } from "./tiktok-metadata-provider";

vi.mock("@/lib/security/safe-fetch", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/security/safe-fetch")>();
  return { ...actual, safeFetch: vi.fn() };
});

const mockedSafeFetch = vi.mocked(safeFetch);

// Providers are imported dynamically, AFTER vi.mock has registered, rather
// than via a static top-level import. A static import here (transitively
// pulling in oembed-metadata-provider.ts -> safe-fetch.ts) was verified to
// bind to the PRE-mock module instance in this project's vitest setup —
// the mocked safeFetch's rejection value never reached the provider's
// catch block, so `instanceof SafeFetchError` silently failed and the raw
// error leaked out unwrapped instead of becoming MetadataUnavailableError.
let youtubeMetadataProvider: typeof YoutubeProvider;
let tiktokMetadataProvider: typeof TiktokProvider;

beforeAll(async () => {
  ({ youtubeMetadataProvider } = await import("./youtube-metadata-provider"));
  ({ tiktokMetadataProvider } = await import("./tiktok-metadata-provider"));
});

beforeEach(() => mockedSafeFetch.mockReset());

function jsonResult(status: number, body: unknown) {
  return {
    status,
    headers: new Headers(),
    body: Buffer.from(JSON.stringify(body)),
    finalUrl: "https://example.invalid/oembed",
  };
}

describe("youtubeMetadataProvider", () => {
  it("supports recognized YouTube URLs and rejects others", () => {
    expect(youtubeMetadataProvider.supports(new URL("https://www.youtube.com/watch?v=dQw4w9WgXcQ"))).toBe(
      true,
    );
    expect(youtubeMetadataProvider.supports(new URL("https://www.tiktok.com/@u/video/123456"))).toBe(
      false,
    );
  });

  it("fetches metadata via the oEmbed endpoint through safeFetch (never the video itself)", async () => {
    mockedSafeFetch.mockResolvedValue(
      jsonResult(200, {
        title: "Test Video",
        author_name: "Test Channel",
        thumbnail_url: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
      }) as never,
    );

    const result = await youtubeMetadataProvider.fetch(
      new URL("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    );

    expect(result).toEqual({
      platform: "youtube",
      videoId: "dQw4w9WgXcQ",
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      title: "Test Video",
      authorName: "Test Channel",
      thumbnailUrl: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
      embeddable: true,
    });

    // The provider must never touch a video/audio-download endpoint — only
    // the oEmbed metadata endpoint.
    expect(mockedSafeFetch).toHaveBeenCalledTimes(1);
    const calledUrl = mockedSafeFetch.mock.calls[0]![0] as string;
    expect(calledUrl).toContain("https://www.youtube.com/oembed?url=");
  });

  it("throws MetadataUnavailableError on a non-200 (embedding disabled / private / deleted)", async () => {
    mockedSafeFetch.mockResolvedValue(jsonResult(404, {}) as never);

    await expect(
      youtubeMetadataProvider.fetch(new URL("https://www.youtube.com/watch?v=dQw4w9WgXcQ")),
    ).rejects.toThrow(MetadataUnavailableError);
  });

  // The "safeFetch rejects outright (e.g. SSRF-blocked)" scenario is
  // covered in oembed-metadata-provider.error-wrapping.test.ts, in its own
  // file — see that file's header comment for why.

  it("rejects a URL it doesn't recognize before ever calling safeFetch", async () => {
    await expect(
      youtubeMetadataProvider.fetch(new URL("https://www.youtube.com/channel/UCxyz")),
    ).rejects.toThrow(MetadataUnavailableError);
    expect(mockedSafeFetch).not.toHaveBeenCalled();
  });
});

describe("tiktokMetadataProvider", () => {
  it("fetches metadata via TikTok's oEmbed endpoint", async () => {
    mockedSafeFetch.mockResolvedValue(
      jsonResult(200, { title: "Test TikTok", author_name: "creator" }) as never,
    );

    const result = await tiktokMetadataProvider.fetch(
      new URL("https://www.tiktok.com/@creator/video/7123456789012345678"),
    );

    expect(result.platform).toBe("tiktok");
    expect(result.title).toBe("Test TikTok");
    const calledUrl = mockedSafeFetch.mock.calls[0]![0] as string;
    expect(calledUrl).toContain("https://www.tiktok.com/oembed?url=");
  });
});
