---
name: new-endpoint
description: Use when adding or changing an HTTP endpoint
---

# Add an endpoint

Copy the pattern of the reference: [`modules/status/routes.ts`](../../../apps/server/src/modules/status/routes.ts), with its schema in [`packages/shared/src/status.ts`](../../../packages/shared/src/status.ts) and its test in [`tests/status.test.ts`](../../../apps/server/tests/status.test.ts).

## Steps

1. **Schema.** Write the Zod schemas for the body, query, path parameters and response in `packages/shared/src/<feature>.ts`, with a test. Export them and their types from `index.ts`. Use `z.strictObject`, so unknown fields are refused. Then run `pnpm --filter @palimpsa/shared build`, because the server imports the built files.
2. **Failing test.** In `apps/server/tests/<feature>.test.ts`, build the app with `createApp` and call it with `app.inject`. Set the `host` header to `domain`, and `origin` too for anything but GET. Cover the good answer, a refused unknown field and every error. Watch it fail.
3. **Route.** Add it to `apps/server/src/modules/<feature>/routes.ts`. Write the full address, starting with `/api/v1/`. Name path parameters (`/:token`): the log shows the name, not the value.
4. **Schemas on the route.** Always give `querystring`, also when it's empty, and `body` and `params` when there are any. Give a `response` schema for each success status, so nothing extra leaks out.
5. **Register.** Export the routes from the module's `index.ts` and list them in `createApp` in `apps/server/src/app.ts`.
6. **Check.** Run `pnpm check`.

## Errors

Throw `new AppError(statusCode, code, message)` from `platform/errors.ts`, or `notFound()`.

- `code` is snake_case and stable: the web app decides on it. `message` is for people and holds nothing internal.
- Private, missing and keyless things all throw the same `notFound()` (spec §4.5).
- Don't catch unexpected errors. They're logged and answered as a plain 500.

## Rate limit

Every endpoint gets 300 requests a minute per IP address without doing anything. Set a stricter `config.rateLimit` (`max`, `timeWindow`) on the route for logins, signups, password resets, creating notes, reports, uploads and invites. Test that the request after the last allowed one gets a 429. Never turn the limit off.

## Already done for you

`platform/http.ts` checks the origin of every request that isn't GET, HEAD or OPTIONS, answers other hosts with a 404, and sets the security headers. So a GET must never change anything.

Never log a header, a full address or a body.
