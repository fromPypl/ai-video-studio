import { describe, expect, it, vi, beforeEach } from "vitest";
import { z } from "zod";
import { LlmGenerationError } from "./llm-provider";

const mockCreate = vi.fn();

vi.mock("@anthropic-ai/sdk", () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      messages: { create: mockCreate },
    })),
  };
});

const { createClaudeProvider } = await import("./claude-provider");

const testSchema = z.object({
  title: z.string(),
  count: z.number().int(),
});

function textResponse(json: unknown, overrides: Record<string, unknown> = {}) {
  return {
    stop_reason: "end_turn",
    content: [{ type: "text", text: JSON.stringify(json) }],
    ...overrides,
  };
}

beforeEach(() => mockCreate.mockReset());

describe("createClaudeProvider", () => {
  it("throws if no API key is available", () => {
    expect(() => createClaudeProvider(undefined)).toThrow(LlmGenerationError);
  });

  it("parses and validates a well-formed structured response", async () => {
    mockCreate.mockResolvedValue(textResponse({ title: "テスト", count: 3 }));
    const provider = createClaudeProvider("fake-key");

    const result = await provider.generateStructured(
      { systemPrompt: "sys", userPrompt: "user" },
      testSchema,
    );

    expect(result).toEqual({ title: "テスト", count: 3 });
  });

  it("sends a JSON-schema output_config derived from the Zod schema", async () => {
    mockCreate.mockResolvedValue(textResponse({ title: "x", count: 1 }));
    const provider = createClaudeProvider("fake-key");
    await provider.generateStructured({ systemPrompt: "sys", userPrompt: "user" }, testSchema);

    const call = mockCreate.mock.calls[0]![0];
    expect(call.model).toBe("claude-opus-4-8");
    expect(call.output_config.format.type).toBe("json_schema");
    expect(call.output_config.format.schema.properties).toHaveProperty("title");
    expect(call.output_config.format.schema.properties).toHaveProperty("count");
  });

  it("throws LlmGenerationError on stop_reason refusal", async () => {
    mockCreate.mockResolvedValue(textResponse({}, { stop_reason: "refusal" }));
    const provider = createClaudeProvider("fake-key");

    await expect(
      provider.generateStructured({ systemPrompt: "sys", userPrompt: "user" }, testSchema),
    ).rejects.toThrow(LlmGenerationError);
  });

  it("throws LlmGenerationError on stop_reason max_tokens", async () => {
    mockCreate.mockResolvedValue(textResponse({}, { stop_reason: "max_tokens" }));
    const provider = createClaudeProvider("fake-key");

    await expect(
      provider.generateStructured({ systemPrompt: "sys", userPrompt: "user" }, testSchema),
    ).rejects.toThrow(LlmGenerationError);
  });

  it("throws LlmGenerationError when the response body isn't valid JSON", async () => {
    mockCreate.mockResolvedValue({
      stop_reason: "end_turn",
      content: [{ type: "text", text: "not json" }],
    });
    const provider = createClaudeProvider("fake-key");

    await expect(
      provider.generateStructured({ systemPrompt: "sys", userPrompt: "user" }, testSchema),
    ).rejects.toThrow(LlmGenerationError);
  });

  it("throws LlmGenerationError when the JSON doesn't match the schema", async () => {
    mockCreate.mockResolvedValue(textResponse({ title: "x" })); // missing `count`
    const provider = createClaudeProvider("fake-key");

    await expect(
      provider.generateStructured({ systemPrompt: "sys", userPrompt: "user" }, testSchema),
    ).rejects.toThrow(LlmGenerationError);
  });
});
