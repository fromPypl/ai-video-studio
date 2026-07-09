import { describe, expect, it } from "vitest";
import { z } from "zod";
import { toClaudeJsonSchema } from "./json-schema";

// Regression test for a bug only the real Claude API surfaced (a mocked
// provider test can't catch this — the sanitizer itself is what's under
// test): `output_config.format.schema` 400s if it contains
// minItems/maxItems (or the other keys below), so every one zod-to-json-
// schema might emit for a schema like ours must be stripped.
describe("toClaudeJsonSchema", () => {
  const schema = z.object({
    name: z.string().min(1).max(100),
    score: z.number().min(0).max(1),
    tags: z.array(z.string()).min(1).max(20),
    count: z.number().int().multipleOf(1),
  });

  it("strips length/numeric/array-size constraints Claude's structured output rejects", () => {
    const jsonSchema = toClaudeJsonSchema(schema);
    const serialized = JSON.stringify(jsonSchema);

    for (const forbiddenKey of [
      "minLength",
      "maxLength",
      "minimum",
      "maximum",
      "multipleOf",
      "minItems",
      "maxItems",
    ]) {
      expect(serialized.includes(`"${forbiddenKey}"`)).toBe(false);
    }
  });

  it("still describes the correct shape (types, required, property names)", () => {
    const jsonSchema = toClaudeJsonSchema(schema) as {
      type: string;
      properties: Record<string, { type: string }>;
      required: string[];
    };
    expect(jsonSchema.type).toBe("object");
    expect(Object.keys(jsonSchema.properties).sort()).toEqual(["count", "name", "score", "tags"]);
    expect(jsonSchema.required.sort()).toEqual(["count", "name", "score", "tags"]);
  });

  it("sets additionalProperties: false on every object node, including nested ones", () => {
    const nested = z.object({ outer: z.object({ inner: z.string() }) });
    const jsonSchema = JSON.stringify(toClaudeJsonSchema(nested));
    // Every object-typed node should get additionalProperties:false — a
    // crude but effective check is that the count of "additionalProperties"
    // occurrences matches the count of object-type nodes.
    const objectCount = (jsonSchema.match(/"type":"object"/g) ?? []).length;
    const additionalPropsFalseCount = (jsonSchema.match(/"additionalProperties":false/g) ?? []).length;
    expect(objectCount).toBeGreaterThan(0);
    expect(additionalPropsFalseCount).toBe(objectCount);
  });
});
