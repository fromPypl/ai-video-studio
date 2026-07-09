import { z } from "zod";
import { creativeBriefSchema } from "./creative-brief";
import { outlineSchema } from "./outline";

// Wire format for the combined creative-brief + outline call (see
// ADR-0003 for why these two stages share one request). Callers still
// validate `creativeBrief`/`outline` independently against their own
// schemas after receiving this.
export const creativeAndOutlineSchema = z.object({
  creativeBrief: creativeBriefSchema,
  outline: outlineSchema,
});

export type CreativeAndOutline = z.infer<typeof creativeAndOutlineSchema>;
