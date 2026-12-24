import { z } from "zod";

/** What `GET /api/v1/status` answers. */
export const statusResponseSchema = z.strictObject({
  status: z.literal("ok"),
  version: z.string(),
});

export type StatusResponse = z.infer<typeof statusResponseSchema>;
