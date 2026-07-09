// Magic-byte detection so an upload claiming to be video/mp4 but actually
// containing something else gets rejected (AT-11), instead of trusting the
// client-supplied Content-Type/extension, which is trivially spoofable.

export type SniffedFileType = "mp4" | "mov" | "webm" | null;

export function sniffFileType(bytes: Buffer): SniffedFileType {
  // WebM/Matroska: EBML header 0x1A45DFA3 at offset 0.
  if (bytes.length >= 4 && bytes.readUInt32BE(0) === 0x1a45dfa3) {
    return "webm";
  }

  // ISO base media file format (mp4/mov/m4v/...): a "ftyp" box at offset 4,
  // whose 4-byte "major brand" (offset 8) hints at the specific flavor.
  if (bytes.length >= 12 && bytes.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = bytes.subarray(8, 12).toString("ascii").trim().toLowerCase();
    if (brand.startsWith("qt")) return "mov";
    return "mp4";
  }

  // Older QuickTime files can start directly with a "moov"/"free"/"wide"
  // atom instead of "ftyp".
  if (bytes.length >= 8 && bytes.subarray(4, 8).toString("ascii") === "moov") {
    return "mov";
  }

  return null;
}

const ACCEPTED_SNIFFED_TYPES_BY_MIME: Record<string, SniffedFileType[]> = {
  "video/mp4": ["mp4"],
  "video/quicktime": ["mov", "mp4"],
  "video/webm": ["webm"],
};

export function matchesDeclaredMimeType(bytes: Buffer, declaredMimeType: string): boolean {
  const sniffed = sniffFileType(bytes);
  if (!sniffed) return false;
  return ACCEPTED_SNIFFED_TYPES_BY_MIME[declaredMimeType]?.includes(sniffed) ?? false;
}
