import { z } from "zod";

// Matches PRD F-05's required output fields exactly. `confidence` and
// `missingInformation` are not decorative — CLAUDE.md 3.1 requires that
// when a URL alone doesn't give enough information, the analysis must not
// fabricate specifics, and must instead say what's missing. The schema
// makes that structurally unavoidable: an LLM call that fills in a
// confident-sounding summary with an empty missingInformation array is a
// distinct, checkable case from one that honestly reports gaps.
export const styleAnalysisSchema = z.object({
  summary: z.string().max(500),
  targetAudience: z.string().max(300),
  hookStyle: z.string().max(300),
  sectionStructure: z
    .array(
      z.object({
        label: z.string().max(100),
        description: z.string().max(300),
      }),
    )
    .max(20),
  estimatedTempo: z.enum(["slow", "medium", "fast"]),
  captionPolicy: z.string().max(300),
  audioPolicy: z.string().max(300),
  emotionalArc: z.string().max(500),
  cta: z.string().max(200).nullable(),
  // 模倣してよい抽象要素
  reproducibleAbstractElements: z.array(z.string().max(200)).max(20),
  // 複製してはいけない固有要素 (verbatim phrases, brand names, etc. the
  // analysis itself flags as off-limits to copy — separate from the
  // similarity guard, which independently checks the generated script)
  nonReproducibleSpecificElements: z.array(z.string().max(200)).max(20),
  confidence: z.number().min(0).max(1),
  missingInformation: z.array(z.string().max(200)).max(20),
});

export type StyleAnalysis = z.infer<typeof styleAnalysisSchema>;
