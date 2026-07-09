// SECURITY_AND_RIGHTS.md §2 "類似性ガード": generated output must not reuse
// long verbatim expressions from the reference material. CLAUDE.md 3.1
// lists "元動画の映像・音声・字幕・台本をそのまま再利用する" as an absolute
// prohibition, not a soft preference — so unlike the metadata-insufficient
// case (Sprint 2), a detected verbatim match hard-fails the pipeline call
// rather than proceeding with a warning attached.
//
// Full plagiarism detection isn't possible (per SECURITY_AND_RIGHTS.md:
// "完全な判定はできないため、警告とユーザー確認を組み合わせる") — this is a
// verbatim/near-verbatim substring guard, not a semantic-similarity
// detector. It catches copy-pasted phrasing; it does not catch paraphrase.

export type SimilarityFinding = {
  matchedText: string;
  length: number;
};

// Tuned for Japanese, where information density per character is much
// higher than in space-delimited scripts — 12 consecutive matching
// characters is already a specific phrase, not a coincidence (common
// particles/verb endings are far shorter). Callers may override for other
// scripts.
const DEFAULT_MIN_MATCH_LENGTH = 12;

// Sliding-window substring matching (not full LCS/DP, which would be
// O(n*m) and too slow for reference transcripts up to 50k chars): index
// every `minLength`-character window of the reference text once, then scan
// the generated text once, extending any hit to its full contiguous
// overlap. Overall cost is close to O(n+m).
export function findVerbatimOverlaps(
  referenceText: string,
  generatedText: string,
  minLength: number = DEFAULT_MIN_MATCH_LENGTH,
): SimilarityFinding[] {
  if (referenceText.length < minLength || generatedText.length < minLength) {
    return [];
  }

  const referenceWindowIndex = new Map<string, number>();
  for (let i = 0; i <= referenceText.length - minLength; i++) {
    const window = referenceText.slice(i, i + minLength);
    if (!referenceWindowIndex.has(window)) {
      referenceWindowIndex.set(window, i);
    }
  }

  const findings: SimilarityFinding[] = [];
  let i = 0;
  while (i <= generatedText.length - minLength) {
    const window = generatedText.slice(i, i + minLength);
    const refStart = referenceWindowIndex.get(window);

    if (refStart === undefined) {
      i += 1;
      continue;
    }

    let length = minLength;
    while (
      i + length < generatedText.length &&
      refStart + length < referenceText.length &&
      generatedText[i + length] === referenceText[refStart + length]
    ) {
      length += 1;
    }

    findings.push({ matchedText: generatedText.slice(i, i + length), length });
    i += length; // skip past this match instead of re-scanning inside it
  }

  return findings;
}

export class SimilarityGuardError extends Error {
  findings: SimilarityFinding[];
  constructor(findings: SimilarityFinding[]) {
    const examples = findings
      .slice(0, 3)
      .map((f) => `"${f.matchedText.slice(0, 40)}${f.matchedText.length > 40 ? "…" : ""}"`)
      .join(", ");
    super(
      `生成された台本に参考動画の文字起こしと一致する表現が見つかりました（${findings.length}件: ${examples}）。元動画の固有表現の再利用は禁止されています。`,
    );
    this.name = "SimilarityGuardError";
    this.findings = findings;
  }
}

// No reference transcript (e.g. a URL-only reference with no pasted
// subtitles) means there is nothing to compare against — that's not a
// pass, it's "not applicable", and callers should treat it that way.
export function assertNoVerbatimReuse(
  referenceText: string | null | undefined,
  generatedText: string,
  minLength?: number,
): void {
  if (!referenceText) return;
  const findings = findVerbatimOverlaps(referenceText, generatedText, minLength);
  if (findings.length > 0) {
    throw new SimilarityGuardError(findings);
  }
}
