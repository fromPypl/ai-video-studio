import { describe, expect, it } from "vitest";
import { normalizeReferenceUrl } from "./url";

describe("normalizeReferenceUrl — YouTube", () => {
  it("normalizes a standard watch URL", () => {
    expect(normalizeReferenceUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({
      platform: "youtube",
      videoId: "dQw4w9WgXcQ",
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });
  });

  it("normalizes a bare youtube.com host", () => {
    expect(normalizeReferenceUrl("https://youtube.com/watch?v=dQw4w9WgXcQ")?.videoId).toBe(
      "dQw4w9WgXcQ",
    );
  });

  it("normalizes a youtu.be short link", () => {
    expect(normalizeReferenceUrl("https://youtu.be/dQw4w9WgXcQ")).toEqual({
      platform: "youtube",
      videoId: "dQw4w9WgXcQ",
      canonicalUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });
  });

  it("normalizes a youtu.be link with a trailing query string", () => {
    expect(normalizeReferenceUrl("https://youtu.be/dQw4w9WgXcQ?t=30")?.videoId).toBe("dQw4w9WgXcQ");
  });

  it("normalizes a Shorts URL", () => {
    expect(normalizeReferenceUrl("https://www.youtube.com/shorts/abc123XYZ_-")).toEqual({
      platform: "youtube",
      videoId: "abc123XYZ_-",
      canonicalUrl: "https://www.youtube.com/watch?v=abc123XYZ_-",
    });
  });

  it("normalizes m.youtube.com", () => {
    expect(normalizeReferenceUrl("https://m.youtube.com/watch?v=dQw4w9WgXcQ")?.platform).toBe(
      "youtube",
    );
  });

  it("preserves extra query params without breaking id extraction", () => {
    expect(
      normalizeReferenceUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLxyz&index=3")
        ?.videoId,
    ).toBe("dQw4w9WgXcQ");
  });

  it("rejects a watch URL with no v param", () => {
    expect(normalizeReferenceUrl("https://www.youtube.com/watch")).toBeNull();
  });
});

describe("normalizeReferenceUrl — TikTok", () => {
  it("normalizes a standard video URL", () => {
    expect(normalizeReferenceUrl("https://www.tiktok.com/@someuser/video/7123456789012345678")).toEqual(
      {
        platform: "tiktok",
        videoId: "7123456789012345678",
        canonicalUrl: "https://www.tiktok.com/@someuser/video/7123456789012345678",
      },
    );
  });

  it("strips tracking query params from the canonical form", () => {
    const result = normalizeReferenceUrl(
      "https://www.tiktok.com/@someuser/video/7123456789012345678?lang=en&is_from_webapp=1",
    );
    expect(result?.canonicalUrl).toBe("https://www.tiktok.com/@someuser/video/7123456789012345678");
  });

  it("accepts usernames with dots/underscores/hyphens", () => {
    expect(normalizeReferenceUrl("https://tiktok.com/@user.name-1_2/video/7123456789012345678")?.videoId).toBe(
      "7123456789012345678",
    );
  });
});

describe("normalizeReferenceUrl — rejections", () => {
  it("rejects unsupported hosts", () => {
    expect(normalizeReferenceUrl("https://vimeo.com/12345")).toBeNull();
  });

  it("rejects TikTok short links (vm.tiktok.com) — not resolved by this pure function", () => {
    expect(normalizeReferenceUrl("https://vm.tiktok.com/ZMabcdefg/")).toBeNull();
  });

  it("rejects non-https URLs", () => {
    expect(normalizeReferenceUrl("http://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
  });

  it("rejects malformed URLs", () => {
    expect(normalizeReferenceUrl("not a url")).toBeNull();
  });

  it("rejects URLs with embedded userinfo", () => {
    expect(normalizeReferenceUrl("https://user:pass@www.youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
  });

  it("rejects a YouTube host with an unrecognized path", () => {
    expect(normalizeReferenceUrl("https://www.youtube.com/channel/UCxyz")).toBeNull();
  });

  it("rejects a TikTok host with an unrecognized path", () => {
    expect(normalizeReferenceUrl("https://www.tiktok.com/foryou")).toBeNull();
  });
});
