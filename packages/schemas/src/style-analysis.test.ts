import { describe, expect, it } from "vitest";
import { styleAnalysisSchema } from "./style-analysis";

const validAnalysis = {
  summary: "テスト動画の要約",
  targetAudience: "20代",
  hookStyle: "驚きの数字から始める",
  sectionStructure: [{ label: "導入", description: "フック" }],
  estimatedTempo: "fast",
  captionPolicy: "大きめ",
  audioPolicy: "BGMなし",
  emotionalArc: "驚き→納得",
  cta: "登録してね",
  reproducibleAbstractElements: ["テンポの速さ"],
  nonReproducibleSpecificElements: ["固有のキャッチコピー"],
  confidence: 0.4,
  missingInformation: ["映像の色使いは不明"],
};

describe("styleAnalysisSchema", () => {
  it("accepts a well-formed analysis", () => {
    expect(styleAnalysisSchema.safeParse(validAnalysis).success).toBe(true);
  });

  it("requires confidence between 0 and 1", () => {
    expect(styleAnalysisSchema.safeParse({ ...validAnalysis, confidence: 1.5 }).success).toBe(
      false,
    );
    expect(styleAnalysisSchema.safeParse({ ...validAnalysis, confidence: -0.1 }).success).toBe(
      false,
    );
  });

  it("requires missingInformation to be an array (can be empty, but must be present)", () => {
    const { missingInformation: _omit, ...withoutField } = validAnalysis;
    expect(styleAnalysisSchema.safeParse(withoutField).success).toBe(false);
    expect(
      styleAnalysisSchema.safeParse({ ...validAnalysis, missingInformation: [] }).success,
    ).toBe(true);
  });

  it("rejects an invalid tempo enum value", () => {
    expect(
      styleAnalysisSchema.safeParse({ ...validAnalysis, estimatedTempo: "extreme" }).success,
    ).toBe(false);
  });

  it("allows a null CTA (reference may not have one)", () => {
    expect(styleAnalysisSchema.safeParse({ ...validAnalysis, cta: null }).success).toBe(true);
  });
});
