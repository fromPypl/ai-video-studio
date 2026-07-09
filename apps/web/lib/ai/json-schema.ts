import { zodToJsonSchema } from "zod-to-json-schema";
import type { ZodType } from "zod";

// Claude's structured-output JSON Schema subset doesn't support numeric,
// string, or array-length constraints, and requires `additionalProperties:
// false` on every object. The Anthropic SDK's own `zodOutputFormat` helper
// handles this via a Zod-v4-only transform — unusable here since this
// project's schemas are Zod v3 (see claude-provider.ts's header comment for
// why). This does the same sanitization by hand against zod-to-json-
// schema's (spec-general, not Claude-aware) output.
//
// `minItems`/`maxItems` were discovered missing from this list only by
// actually calling the API (a real `z.array().max(20)` field 400'd with
// "property 'maxItems' is not supported") — the mocked provider unit tests
// don't exercise the real API's schema acceptance rules, only this
// project's own sanitizer, so a gap here is invisible to them by
// construction. Worth remembering if new unsupported keys turn up later.
const UNSUPPORTED_KEYS = new Set([
  "minLength",
  "maxLength",
  "minimum",
  "maximum",
  "multipleOf",
  "minItems",
  "maxItems",
]);

function sanitize(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(sanitize);
  if (node && typeof node === "object") {
    const obj = node as Record<string, unknown>;
    const next: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (UNSUPPORTED_KEYS.has(key)) continue;
      next[key] = sanitize(value);
    }
    if (next.type === "object" && !("additionalProperties" in next)) {
      next.additionalProperties = false;
    }
    return next;
  }
  return node;
}

export function toClaudeJsonSchema(schema: ZodType): Record<string, unknown> {
  const raw = zodToJsonSchema(schema, { target: "jsonSchema7", $refStrategy: "none" });
  return sanitize(raw) as Record<string, unknown>;
}
