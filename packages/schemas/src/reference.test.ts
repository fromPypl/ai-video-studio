import { describe, expect, it } from "vitest";
import {
  registerUrlReferenceSchema,
  transcriptReferenceSchema,
  uploadCompleteSchema,
  uploadInitSchema,
} from "./reference";

describe("registerUrlReferenceSchema", () => {
  it("accepts a valid URL with feature selections", () => {
    const result = registerUrlReferenceSchema.parse({
      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      featuresToReference: ["hook", "cta"],
    });
    expect(result.featuresToReference).toEqual(["hook", "cta"]);
  });

  it("defaults featuresToReference to an empty array", () => {
    const result = registerUrlReferenceSchema.parse({ url: "https://www.youtube.com/watch?v=x" });
    expect(result.featuresToReference).toEqual([]);
  });

  it("rejects an invalid URL string", () => {
    expect(registerUrlReferenceSchema.safeParse({ url: "not a url" }).success).toBe(false);
  });

  it("rejects an unknown feature", () => {
    expect(
      registerUrlReferenceSchema.safeParse({
        url: "https://www.youtube.com/watch?v=x",
        featuresToReference: ["nonexistent"],
      }).success,
    ).toBe(false);
  });
});

describe("transcriptReferenceSchema", () => {
  it("accepts text with rightsAttested true", () => {
    expect(
      transcriptReferenceSchema.safeParse({ text: "こんにちは", rightsAttested: true }).success,
    ).toBe(true);
  });

  it("rejects rightsAttested: false", () => {
    expect(
      transcriptReferenceSchema.safeParse({ text: "こんにちは", rightsAttested: false }).success,
    ).toBe(false);
  });

  it("rejects a missing rightsAttested field", () => {
    expect(transcriptReferenceSchema.safeParse({ text: "こんにちは" }).success).toBe(false);
  });

  it("rejects empty text", () => {
    expect(
      transcriptReferenceSchema.safeParse({ text: "", rightsAttested: true }).success,
    ).toBe(false);
  });
});

describe("uploadInitSchema", () => {
  it("accepts an allowed mime type within the size limit", () => {
    expect(
      uploadInitSchema.safeParse({ fileName: "clip.mp4", mimeType: "video/mp4", sizeBytes: 1000 })
        .success,
    ).toBe(true);
  });

  it("rejects a disallowed mime type", () => {
    expect(
      uploadInitSchema.safeParse({ fileName: "clip.exe", mimeType: "application/x-msdownload", sizeBytes: 1000 })
        .success,
    ).toBe(false);
  });

  it("rejects a file over the size limit", () => {
    expect(
      uploadInitSchema.safeParse({
        fileName: "clip.mp4",
        mimeType: "video/mp4",
        sizeBytes: 600_000_000,
      }).success,
    ).toBe(false);
  });
});

describe("uploadCompleteSchema", () => {
  it("rejects rightsAttested: false (AT-04)", () => {
    expect(
      uploadCompleteSchema.safeParse({
        fileId: "11111111-1111-1111-1111-111111111111",
        rightsAttested: false,
      }).success,
    ).toBe(false);
  });

  it("accepts a valid uuid with rightsAttested true", () => {
    expect(
      uploadCompleteSchema.safeParse({
        fileId: "11111111-1111-1111-1111-111111111111",
        rightsAttested: true,
      }).success,
    ).toBe(true);
  });
});
