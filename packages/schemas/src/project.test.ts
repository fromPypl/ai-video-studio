import { describe, expect, it } from "vitest";
import { createProjectSchema, targetDurationMsSchema } from "./project";

const validInput = {
  title: "新商品紹介",
  platform: "tiktok",
  aspectRatio: "9:16",
  targetDurationMs: 30_000,
  purpose: "商品理解",
  audience: "20代会社員",
  topic: "新しいタスク管理アプリ",
};

describe("createProjectSchema", () => {
  it("accepts a valid project with sensible defaults", () => {
    const result = createProjectSchema.parse(validInput);
    expect(result.language).toBe("ja");
    expect(result.prohibitedTerms).toEqual([]);
  });

  it("rejects an empty title", () => {
    const result = createProjectSchema.safeParse({ ...validInput, title: "" });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown platform", () => {
    const result = createProjectSchema.safeParse({ ...validInput, platform: "facebook" });
    expect(result.success).toBe(false);
  });

  it("rejects an unknown aspect ratio", () => {
    const result = createProjectSchema.safeParse({ ...validInput, aspectRatio: "4:3" });
    expect(result.success).toBe(false);
  });
});

describe("targetDurationMsSchema", () => {
  it("accepts CLAUDE.md's preset durations (15s-5min)", () => {
    for (const ms of [15_000, 30_000, 45_000, 60_000, 90_000, 180_000, 300_000]) {
      expect(targetDurationMsSchema.safeParse(ms).success).toBe(true);
    }
  });

  it("accepts a custom duration within the allowed range", () => {
    expect(targetDurationMsSchema.safeParse(12_000).success).toBe(true);
  });

  it("rejects zero or negative durations", () => {
    expect(targetDurationMsSchema.safeParse(0).success).toBe(false);
    expect(targetDurationMsSchema.safeParse(-1000).success).toBe(false);
  });

  it("rejects durations beyond the 10 minute ceiling", () => {
    expect(targetDurationMsSchema.safeParse(700_000).success).toBe(false);
  });
});
