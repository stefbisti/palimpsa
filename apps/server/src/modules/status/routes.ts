import { statusResponseSchema } from "@palimpsa/shared";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";

/** `GET /api/v1/status`: is the server up, and which version is it? */
export function statusRoutes(version: string): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(
      "/api/v1/status",
      {
        schema: {
          querystring: z.strictObject({}),
          response: { 200: statusResponseSchema },
        },
      },
      () => ({ status: "ok" as const, version }),
    );
  };
}
