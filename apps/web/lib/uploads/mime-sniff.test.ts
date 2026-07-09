import { describe, expect, it } from "vitest";
import { matchesDeclaredMimeType, sniffFileType } from "./mime-sniff";

function bytesFrom(hexOrAscii: (string | number)[]): Buffer {
  const buf = Buffer.alloc(hexOrAscii.length);
  hexOrAscii.forEach((v, i) => {
    buf[i] = typeof v === "number" ? v : v.charCodeAt(0);
  });
  return buf;
}

// A minimal, realistic MP4 header: [size:4][ftyp][isom][...padding]
function mp4Header(brand = "isom"): Buffer {
  const header = Buffer.alloc(16);
  header.writeUInt32BE(0x18, 0); // box size
  header.write("ftyp", 4, "ascii");
  header.write(brand.padEnd(4, " "), 8, "ascii");
  return header;
}

function webmHeader(): Buffer {
  const header = Buffer.alloc(16);
  header.writeUInt32BE(0x1a45dfa3, 0);
  return header;
}

describe("sniffFileType", () => {
  it("detects mp4 via the ftyp box", () => {
    expect(sniffFileType(mp4Header("isom"))).toBe("mp4");
  });

  it("detects mov via a qt-prefixed brand", () => {
    expect(sniffFileType(mp4Header("qt  "))).toBe("mov");
  });

  it("detects webm via the EBML header", () => {
    expect(sniffFileType(webmHeader())).toBe("webm");
  });

  it("detects legacy mov starting with a moov atom", () => {
    const header = Buffer.alloc(16);
    header.writeUInt32BE(0x14, 0);
    header.write("moov", 4, "ascii");
    expect(sniffFileType(header)).toBe("mov");
  });

  it("returns null for unrecognized content (e.g. a renamed text/PDF/exe file)", () => {
    expect(sniffFileType(bytesFrom(["%", "P", "D", "F", "-", "1", ".", "4"]))).toBeNull();
    expect(sniffFileType(bytesFrom([0x4d, 0x5a, 0x90, 0x00]))).toBeNull(); // PE/EXE "MZ" header
  });

  it("returns null for a too-short buffer", () => {
    expect(sniffFileType(Buffer.from([0x00, 0x01]))).toBeNull();
  });
});

describe("matchesDeclaredMimeType — AT-11 (extension says mp4, content is something else)", () => {
  it("accepts real mp4 bytes declared as video/mp4", () => {
    expect(matchesDeclaredMimeType(mp4Header("isom"), "video/mp4")).toBe(true);
  });

  it("accepts real webm bytes declared as video/webm", () => {
    expect(matchesDeclaredMimeType(webmHeader(), "video/webm")).toBe(true);
  });

  it("rejects a PDF renamed to look like an mp4", () => {
    const fakeMp4 = bytesFrom(["%", "P", "D", "F", "-", "1", ".", "4", "\n", "1", "0"]);
    expect(matchesDeclaredMimeType(fakeMp4, "video/mp4")).toBe(false);
  });

  it("rejects an executable renamed with a .mp4 extension / mp4 mime type", () => {
    const fakeExe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00]);
    expect(matchesDeclaredMimeType(fakeExe, "video/mp4")).toBe(false);
  });

  it("rejects webm bytes declared as video/mp4 (mismatched real container)", () => {
    expect(matchesDeclaredMimeType(webmHeader(), "video/mp4")).toBe(false);
  });
});
