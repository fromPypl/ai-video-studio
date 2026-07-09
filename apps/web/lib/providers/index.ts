import { youtubeMetadataProvider } from "./youtube-metadata-provider";
import { tiktokMetadataProvider } from "./tiktok-metadata-provider";
import type { MetadataProvider } from "./metadata-provider";

const metadataProviders: MetadataProvider[] = [youtubeMetadataProvider, tiktokMetadataProvider];

export function getMetadataProvider(url: URL): MetadataProvider | null {
  return metadataProviders.find((provider) => provider.supports(url)) ?? null;
}

export * from "./metadata-provider";
