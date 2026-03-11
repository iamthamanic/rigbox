import { z } from "zod";

export const shotStatusSchema = z.enum([
  "draft",
  "ready",
  "rendering",
  "needs_review",
  "approved",
  "failed",
]);

export const shotStubSchema = z.object({
  id: z.string(),
  project_id: z.string(),
  sequence_id: z.string(),
  name: z.string(),
  status: shotStatusSchema,
});

export type ShotStatus = z.infer<typeof shotStatusSchema>;
export type ShotStub = z.infer<typeof shotStubSchema>;
