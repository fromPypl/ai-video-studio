import Anthropic from "@anthropic-ai/sdk";
import type { ZodType } from "zod";
import { LlmGenerationError, type GenerateStructuredInput, type LlmProvider } from "./llm-provider";
import { toClaudeJsonSchema } from "./json-schema";

// claude-opus-4-8 per project default. `effort: "medium"` trades some
// intelligence for latency — these pipeline calls run synchronously inside
// a Next.js API route (no job queue until Sprint 4), so keeping each call
// in the tens-of-seconds range rather than minutes matters more here than
// in an offline batch job. See ADR-0003.
const MODEL = "claude-opus-4-8";
const MAX_TOKENS = 8_000;

// IMPORTANT: this project's Zod schemas are v3 (`import { z } from "zod"`),
// but the Anthropic SDK's `zodOutputFormat` helper (the documented
// "recommended" path for structured outputs) imports `zod/v4` internally
// and only accepts actual Zod v4 schema instances — passing a v3 schema
// fails to typecheck (confirmed empirically: `tsc` rejected it, missing
// v4-only internals like `def`/`type`/`clone`). Migrating every existing
// schema in packages/schemas to Zod v4 was out of scope for Sprint 3 and
// risked regressing Sprint 1/2 validation behavior, so instead: generate
// the JSON Schema ourselves with `zod-to-json-schema` (Zod v3-compatible),
// pass it via the raw `output_config.format` shape, and validate the
// response with our own v3 schema's `.safeParse()` — functionally the same
// pipeline `zodOutputFormat` + `.parse()` would give us, assembled from
// v3-compatible parts instead.
export function createClaudeProvider(apiKey: string | undefined = process.env.ANTHROPIC_API_KEY): LlmProvider {
  if (!apiKey) {
    throw new LlmGenerationError("ANTHROPIC_API_KEY is not set");
  }
  const client = new Anthropic({ apiKey });

  return {
    async generateStructured<T>(input: GenerateStructuredInput, schema: ZodType<T>): Promise<T> {
      const jsonSchema = toClaudeJsonSchema(schema);

      let response;
      try {
        response = await client.messages.create({
          model: MODEL,
          max_tokens: MAX_TOKENS,
          system: input.systemPrompt,
          thinking: { type: "adaptive" },
          output_config: {
            effort: "medium",
            format: { type: "json_schema", schema: jsonSchema },
          },
          messages: [{ role: "user", content: input.userPrompt }],
        } as Anthropic.MessageCreateParamsNonStreaming);
      } catch (err) {
        throw new LlmGenerationError("Claude APIの呼び出しに失敗しました", { cause: err });
      }

      if (response.stop_reason === "refusal") {
        throw new LlmGenerationError("Claudeが安全性の理由で応答を拒否しました");
      }
      if (response.stop_reason === "max_tokens") {
        throw new LlmGenerationError("出力が上限に達し、生成が完了しませんでした");
      }

      const textBlock = response.content.find((block) => block.type === "text");
      if (!textBlock || textBlock.type !== "text") {
        throw new LlmGenerationError("Claudeの応答にテキストが含まれていませんでした");
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(textBlock.text);
      } catch (err) {
        throw new LlmGenerationError("Claudeの応答をJSONとして解析できませんでした", { cause: err });
      }

      const result = schema.safeParse(parsedJson);
      if (!result.success) {
        throw new LlmGenerationError(
          `Claudeの応答が期待したスキーマに一致しませんでした: ${result.error.issues.map((i) => i.path.join(".") + ": " + i.message).join("; ")}`,
        );
      }

      return result.data;
    },
  };
}
