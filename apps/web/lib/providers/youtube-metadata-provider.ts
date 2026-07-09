import { createOembedMetadataProvider } from "./oembed-metadata-provider";

export const youtubeMetadataProvider = createOembedMetadataProvider(
  "youtube",
  "https://www.youtube.com/oembed",
);
