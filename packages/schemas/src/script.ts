import { z } from "zod";

export const scriptSectionSchema = z.object({
  index: z.number().int().min(0),
  narration: z.string().max(2000),
  onScreenText: z.array(z.string().max(200)).max(10),
  bRollInstructions: z.string().max(500).nullable(),
  soundEffect: z.string().max(200).nullable(),
});

export const scriptSchema = z.object({
  sections: z.array(scriptSectionSchema).min(2).max(20),
});

export type Script = z.infer<typeof scriptSchema>;
export type ScriptSection = z.infer<typeof scriptSectionSchema>;
