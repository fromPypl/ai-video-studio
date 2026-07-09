import {
  creativeAndOutlineSchema,
  type CreativeAndOutline,
  type Project,
  type StyleAnalysis,
} from "@ai-video-studio/schemas";
import type { LlmProvider } from "@/lib/ai/llm-provider";
import { buildCreativeAndOutlinePrompt } from "@/lib/ai/prompts";

export async function runCreativeAndOutline(
  provider: LlmProvider,
  styleAnalysis: StyleAnalysis,
  project: Project,
): Promise<CreativeAndOutline> {
  const prompt = buildCreativeAndOutlinePrompt(styleAnalysis, project);
  return provider.generateStructured(prompt, creativeAndOutlineSchema);
}
