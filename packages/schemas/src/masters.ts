import { z } from "zod";

export const masterTypeSchema = z.enum(["character", "object", "environment", "vehicle"]);
export const masterStatusSchema = z.enum(["draft", "approved"]);

export const masterStubSchema = z.object({
  id: z.string(),
  type: masterTypeSchema,
  name: z.string(),
  status: masterStatusSchema,
});

export type MasterType = z.infer<typeof masterTypeSchema>;
export type MasterStatus = z.infer<typeof masterStatusSchema>;
export type MasterStub = z.infer<typeof masterStubSchema>;
