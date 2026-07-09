import { safeFetch } from "@/lib/security/safe-fetch";
import { normalizeReferenceUrl, type ReferencePlatform } from "@/lib/references/url";
import { MetadataUnavailableError, type MetadataProvider, type ReferenceMetadata } from "./metadata-provider";

type OembedResponse = {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
};

// Both YouTube and TikTok expose a public, unauthenticated oEmbed endpoint
// that returns title/author/thumbnail metadata (and an embed snippet) for
// a given watch URL — never the media file itself, which is exactly the
// "公開メタデータ取得" + "埋め込み可否確認" CLAUDE.md permits. A successful
// 200 response IS the embeddability signal: the endpoint 404s (YouTube) or
// returns an error (TikTok) when embedding is disabled/the video is
// private/unavailable.
export function createOembedMetadataProvider(
  platform: ReferencePlatform,
  oembedEndpoint: string,
): MetadataProvider {
  return {
    supports(url: URL): boolean {
      return normalizeReferenceUrl(url.toString())?.platform === platform;
    },

    async fetch(url: URL): Promise<ReferenceMetadata> {
      const normalized = normalizeReferenceUrl(url.toString());
      if (!normalized || normalized.platform !== platform) {
        throw new MetadataUnavailableError(`${platform}のURLとして認識できませんでした`);
      }

      const oembedUrl = `${oembedEndpoint}?url=${encodeURIComponent(normalized.canonicalUrl)}&format=json`;

      // Any failure to fetch (SSRF-blocked, network error, timeout, ...)
      // uniformly means "insufficient information" from this provider's
      // point of view — there is no case where a raw fetch failure should
      // propagate past this boundary instead of triggering the paste-
      // transcript/upload guidance (AT-03).
      let result;
      try {
        result = await safeFetch(oembedUrl);
      } catch (err) {
        throw new MetadataUnavailableError(
          `メタデータの取得に失敗しました: ${err instanceof Error ? err.message : String(err)}`,
        );
      }

      if (result.status !== 200) {
        throw new MetadataUnavailableError(
          `公開メタデータを取得できませんでした（埋め込みが無効か、動画が非公開/削除されている可能性があります。status=${result.status}）`,
        );
      }

      let data: OembedResponse;
      try {
        data = JSON.parse(result.body.toString("utf8"));
      } catch {
        throw new MetadataUnavailableError("メタデータの解析に失敗しました");
      }

      return {
        platform,
        videoId: normalized.videoId,
        canonicalUrl: normalized.canonicalUrl,
        title: data.title ?? null,
        authorName: data.author_name ?? null,
        thumbnailUrl: data.thumbnail_url ?? null,
        embeddable: true,
      };
    },
  };
}
