import { describe, expect, it } from "vitest";
import { assertNoVerbatimReuse, findVerbatimOverlaps, SimilarityGuardError } from "./similarity-guard";

const REFERENCE_TRANSCRIPT =
  "今日は誰も教えてくれない副業の始め方について徹底的に解説します。まず最初に必要なのは正しい情報収集です。" +
  "多くの人が失敗する理由は準備不足にあります。";

describe("findVerbatimOverlaps", () => {
  it("finds no overlap between unrelated texts", () => {
    const findings = findVerbatimOverlaps(
      REFERENCE_TRANSCRIPT,
      "全く違うテーマの動画についてオリジナルの構成でお話しします。参考にしたのは構成とテンポだけです。",
    );
    expect(findings).toEqual([]);
  });

  it("detects a long verbatim copy of the reference wording", () => {
    const generated = "この動画では、今日は誰も教えてくれない副業の始め方について徹底的に解説します。";
    const findings = findVerbatimOverlaps(REFERENCE_TRANSCRIPT, generated);
    expect(findings.length).toBeGreaterThan(0);
    expect(findings[0]!.length).toBeGreaterThanOrEqual(12);
  });

  it("does not flag short incidental overlaps (common particles/phrasing)", () => {
    // Shares only short, generic fragments like "について" — should not
    // trip a 12-character verbatim threshold.
    const generated = "この件について、少し違う切り口から新しい話をしてみます。";
    const findings = findVerbatimOverlaps(REFERENCE_TRANSCRIPT, generated, 12);
    expect(findings).toEqual([]);
  });

  it("extends a match to its full contiguous length, not just the minimum window", () => {
    const generated = REFERENCE_TRANSCRIPT.slice(0, 40); // exact 40-char prefix copy
    const findings = findVerbatimOverlaps(REFERENCE_TRANSCRIPT, generated, 12);
    expect(findings[0]!.length).toBeGreaterThanOrEqual(40);
  });

  it("finds multiple separate overlaps", () => {
    const generated = `${REFERENCE_TRANSCRIPT.slice(0, 20)}...オリジナルの内容...${REFERENCE_TRANSCRIPT.slice(40, 60)}`;
    const findings = findVerbatimOverlaps(REFERENCE_TRANSCRIPT, generated, 12);
    expect(findings.length).toBeGreaterThanOrEqual(2);
  });

  it("returns no findings when either text is shorter than minLength", () => {
    expect(findVerbatimOverlaps("短い", "短い", 12)).toEqual([]);
  });
});

describe("assertNoVerbatimReuse", () => {
  it("does not throw when there is no reference transcript to compare against", () => {
    expect(() => assertNoVerbatimReuse(null, "何を書いても比較対象がないので問題ない")).not.toThrow();
    expect(() => assertNoVerbatimReuse(undefined, "同上")).not.toThrow();
    expect(() => assertNoVerbatimReuse("", "同上")).not.toThrow();
  });

  it("does not throw for genuinely original generated text", () => {
    expect(() =>
      assertNoVerbatimReuse(
        REFERENCE_TRANSCRIPT,
        "全く新しい切り口でオリジナルの商品を紹介する動画を作成しました。構成のテンポだけを参考にしています。",
      ),
    ).not.toThrow();
  });

  it("throws SimilarityGuardError when generated text copies the reference verbatim", () => {
    const generated = `${REFERENCE_TRANSCRIPT.slice(0, 50)}という内容でオリジナル動画を作ります。`;
    expect(() => assertNoVerbatimReuse(REFERENCE_TRANSCRIPT, generated)).toThrow(
      SimilarityGuardError,
    );
  });

  it("the thrown error lists the matched findings", () => {
    const generated = REFERENCE_TRANSCRIPT.slice(0, 50);
    try {
      assertNoVerbatimReuse(REFERENCE_TRANSCRIPT, generated);
      expect.unreachable("should have thrown");
    } catch (err) {
      expect(err).toBeInstanceOf(SimilarityGuardError);
      expect((err as InstanceType<typeof SimilarityGuardError>).findings.length).toBeGreaterThan(0);
    }
  });
});
