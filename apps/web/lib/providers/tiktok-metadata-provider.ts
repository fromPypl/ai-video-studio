import { createOembedMetadataProvider } from "./oembed-metadata-provider";

export const tiktokMetadataProvider = createOembedMetadataProvider(
  "tiktok",
  "https://www.tiktok.com/oembed",
);
