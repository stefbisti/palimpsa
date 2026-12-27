import { z } from "zod";

/** What every API endpoint answers when it refuses or fails. */
export const errorResponseSchema = z.strictObject({
  error: z.strictObject({
    /** Stable and snake_case. The web app decides on it. */
    code: z.string(),
    /** For people. */
    message: z.string(),
  }),
});

export type ErrorResponse = z.infer<typeof errorResponseSchema>;
