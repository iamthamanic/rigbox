import { z } from "zod";

export const loginBodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const tokenPairSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  token_type: z.string().default("bearer"),
});

export type LoginBody = z.infer<typeof loginBodySchema>;
export type TokenPair = z.infer<typeof tokenPairSchema>;
