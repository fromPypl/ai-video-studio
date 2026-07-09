import { describe, expect, it } from "vitest";
import { creativeBriefSchema } from "./creative-brief";
import { outlineSchema } from "./outline";
import { scriptSchema } from "./script";
import { storyboardSchema } from "./storyboard";

describe("creativeBriefSchema", () => {
  it("accepts a well-formed brief", () => {
    expect(
      creativeBriefSchema.safeParse({
        coreMessage: "手軽さを伝える",
        toneGuidelines: "軽快",
        keyTakeaways: ["時短になる"],
        provisionalHook: "え、これだけ?",
        cta: "今すぐ試す",
        prohibitedTermsAcknowledged: [],
        risksOrCautions: [],
      }).success,
    ).toBe(true);
  });
});

describe("outlineSchema", () => {
  it("requires at least 2 sections", () => {
    expect(
      outlineSchema.safeParse({
        sections: [{ index: 0, label: "導入", purpose: "フック", estimatedDurationMs: 5000, isHook: true, isCta: false }],
      }).success,
    ).toBe(false);
  });

  it("accepts a valid multi-section outline", () => {
    expect(
      outlineSchema.safeParse({
        sections: [
          { index: 0, label: "導入", purpose: "フック", estimatedDurationMs: 5000, isHook: true, isCta: false },
          { index: 1, label: "CTA", purpose: "誘導", estimatedDurationMs: 3000, isHook: false, isCta: true },
        ],
      }).success,
    ).toBe(true);
  });
});

describe("scriptSchema", () => {
  it("accepts a valid script", () => {
    expect(
      scriptSchema.safeParse({
        sections: [
          { index: 0, narration: "こんにちは", onScreenText: ["Hi"], bRollInstructions: null, soundEffect: null },
          { index: 1, narration: "登録してね", onScreenText: [], bRollInstructions: null, soundEffect: null },
        ],
      }).success,
    ).toBe(true);
  });
});

describe("storyboardSchema", () => {
  it("accepts a valid storyboard with hook and cta flags", () => {
    const result = storyboardSchema.safeParse({
      scenes: [
        {
          sceneIndex: 0,
          estimatedDurationMs: 5000,
          narration: "フック",
          visualInstruction: "アップで話す",
          overlayText: "驚愕",
          transition: "cut",
          assetRequirements: [],
          isHook: true,
          isCta: false,
        },
        {
          sceneIndex: 1,
          estimatedDurationMs: 25000,
          narration: "本編",
          visualInstruction: "商品を映す",
          overlayText: null,
          transition: null,
          assetRequirements: ["product-shot"],
          isHook: false,
          isCta: true,
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it("rejects fewer than 2 scenes", () => {
    expect(
      storyboardSchema.safeParse({
        scenes: [
          {
            sceneIndex: 0,
            estimatedDurationMs: 30000,
            narration: "x",
            visualInstruction: "x",
            overlayText: null,
            transition: null,
            assetRequirements: [],
            isHook: true,
            isCta: true,
          },
        ],
      }).success,
    ).toBe(false);
  });
});
