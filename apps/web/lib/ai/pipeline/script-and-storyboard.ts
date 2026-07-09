import {
  scriptAndStoryboardSchema,
  scriptSchema,
  storyboardSchema,
  type CreativeBrief,
  type Outline,
  type Project,
  type Script,
  type Storyboard,
} from "@ai-video-studio/schemas";
import type { LlmProvider } from "@/lib/ai/llm-provider";
import { buildScriptAndStoryboardPrompt } from "@/lib/ai/prompts";
import { assertNoVerbatimReuse } from "@/lib/ai/similarity-guard";
import { normalizeSceneTimings, type TimedScene } from "@/lib/ai/scene-timing";

export type ScriptAndStoryboardResult = {
  script: Script;
  storyboard: Storyboard;
  timedScenes: TimedScene[];
};

export async function runScriptAndStoryboard(
  provider: LlmProvider,
  creativeBrief: CreativeBrief,
  outline: Outline,
  project: Project,
  referenceTranscriptText: string | null,
): Promise<ScriptAndStoryboardResult> {
  const prompt = buildScriptAndStoryboardPrompt(creativeBrief, outline, project);
  const raw = await provider.generateStructured(prompt, scriptAndStoryboardSchema);

  // Split the combined per-section wire format into the two independently
  // validated shapes DATA_MODEL.md stores separately (revisions.script /
  // revisions.storyboard). This re-validation is not redundant with the
  // provider's own schema check — it verifies OUR mapping from the wire
  // format is itself well-formed, not just that Claude's raw output was.
  const script = scriptSchema.parse({
    sections: raw.sections.map((s) => ({
      index: s.sectionIndex,
      narration: s.narration,
      onScreenText: s.onScreenText,
      bRollInstructions: s.bRollInstructions,
      soundEffect: s.soundEffect,
    })),
  });

  const storyboard = storyboardSchema.parse({
    scenes: raw.sections.map((s) => ({
      sceneIndex: s.sectionIndex,
      estimatedDurationMs: s.estimatedDurationMs,
      narration: s.narration,
      visualInstruction: s.visualInstruction,
      overlayText: s.overlayText,
      transition: s.transition,
      assetRequirements: s.assetRequirements,
      isHook: s.isHook,
      isCta: s.isCta,
    })),
  });

  // SECURITY_AND_RIGHTS.md §2: hard-block on verbatim reuse of the
  // reference transcript, checked across the full generated narration.
  const combinedNarration = script.sections.map((s) => s.narration).join("\n");
  assertNoVerbatimReuse(referenceTranscriptText, combinedNarration);

  const timedScenes = normalizeSceneTimings(storyboard.scenes, project.targetDurationMs);

  return { script, storyboard, timedScenes };
}
