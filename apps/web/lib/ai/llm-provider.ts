import type { ZodType } from "zod";

// Per ARCHITECTURE.md §7: `generateStructured<T>(input, schema): Promise<T>`.
// No vendor-specific type leaks past this interface — callers (the
// pipeline stages) only ever see this shape, never the Anthropic SDK
// directly, so swapping providers later doesn't touch pipeline code.
export type GenerateStructuredInput = {
  systemPrompt: string;
  userPrompt: string;
};

export interface LlmProvider {
  generateStructured<T>(input: GenerateStructuredInput, schema: ZodType<T>): Promise<T>;
}

export class LlmGenerationError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "LlmGenerationError";
  }
}
