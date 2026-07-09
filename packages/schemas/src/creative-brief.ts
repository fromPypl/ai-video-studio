import { z } from "zod";

export const creativeBriefSchema = z.object({
  coreMessage: z.string().max(300),
  toneGuidelines: z.string().max(300),
  keyTakeaways: z.array(z.string().max(200)).max(10),
  provisionalHook: z.string().max(300),
  cta: z.string().max(200),
  // Explicit acknowledgement that the brief respected each of the
  // project's NG表現 (prohibited_terms) rather than silently ignoring them.
  prohibitedTermsAcknowledged: z.array(z.string().max(200)).max(50),
  risksOrCautions: z.array(z.string().max(300)).max(10),
});

export type CreativeBrief = z.infer<typeof creativeBriefSchema>;
