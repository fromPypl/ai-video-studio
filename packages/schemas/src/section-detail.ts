import { z } from "zod";

// Sprint 3 scope simplification (see ADR-0003): script and storyboard are
// generated in a single call, one section == one scene (no sub-cuts within
// a section yet — that's a Sprint 4+ rendering refinement). The pipeline
// splits each item into a script-shaped and a storyboard-shaped object and
// validates each independently against scriptSchema/storyboardSchema, so
// this combined schema is only ever the wire format for that one call —
// revisions.script and revisions.storyboard stay separately shaped in the
// database, matching DATA_MODEL.md.
export const sectionDetailSchema = z.object({
  sectionIndex: z.number().int().min(0),
  narration: z.string().max(2000),
  onScreenText: z.array(z.string().max(200)).max(10),
  bRollInstructions: z.string().max(500).nullable(),
  soundEffect: z.string().max(200).nullable(),
  visualInstruction: z.string().max(500),
  overlayText: z.string().max(200).nullable(),
  transition: z.string().max(100).nullable(),
  assetRequirements: z.array(z.string().max(200)).max(10),
  estimatedDurationMs: z.number().int().min(0),
  isHook: z.boolean(),
  isCta: z.boolean(),
});

export const scriptAndStoryboardSchema = z.object({
  sections: z.array(sectionDetailSchema).min(2).max(20),
});

export type SectionDetail = z.infer<typeof sectionDetailSchema>;
export type ScriptAndStoryboard = z.infer<typeof scriptAndStoryboardSchema>;
