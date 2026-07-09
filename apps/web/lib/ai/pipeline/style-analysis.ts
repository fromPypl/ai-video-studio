import { styleAnalysisSchema, type Reference, type StyleAnalysis } from "@ai-video-studio/schemas";
import type { LlmProvider } from "@/lib/ai/llm-provider";
import { buildStyleAnalysisPrompt } from "@/lib/ai/prompts";

export async function runStyleAnalysis(
  provider: LlmProvider,
  reference: Reference,
): Promise<StyleAnalysis> {
  const prompt = buildStyleAnalysisPrompt(reference);
  return provider.generateStructured(prompt, styleAnalysisSchema);
}
