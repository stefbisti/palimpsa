---
name: new-job
description: Use when adding or changing a background job, a scheduled task or an email
---

# Add a background job

Copy the pattern of the reference: [`modules/health/`](../../../apps/server/src/modules/health/), with its decisions in `checks.ts`, its measurements in `measure.ts`, its job in `job.ts` and its tests in [`tests/health.test.ts`](../../../apps/server/tests/health.test.ts). `defineJob` and `enqueue` are in [`platform/queue.ts`](../../../apps/server/src/platform/queue.ts).

Tests start a real PostgreSQL, so Docker must be running.

## Steps

1. **Failing tests.** Put what the job decides in a pure function and test that without a database. Test the rest by calling `job.handler` with a test database. Watch them fail.
2. **Define it** with `defineJob` in the module, and export it from the module's `index.ts`. Its `schema` is a `z.strictObject`. A job with a `cron` (in UTC) gets `{}` as its data.
3. **List it** in [`jobs.ts`](../../../apps/server/src/jobs.ts). Migrations then create its queue, and the worker runs it.
4. **Rights.** The worker reads and writes only what `db/roles.ts` allows. Add what the job needs, using the `new-migration` skill.
5. **Check.** Run `pnpm check`.

## Safe to run twice

A job runs again when it fails, when the worker stops halfway, or when the connection drops just after it finished. So:

- Write the result so that a second run changes nothing, for example with `ON CONFLICT DO NOTHING`.
- Give an outside service `ctx.jobId` as its idempotency key. It stays the same on every try.
- To limit how often something is queued, pass `dedupeKey` and `dedupeSeconds` to `enqueue`. A job that failed for good doesn't count.

## Errors

- **Any error is retried,** five tries in about 15 minutes. Throw `PermanentJobError` when trying again can't help.
- **A query through `ctx.db` may take 9 seconds.** Split work that needs longer.
- **Error messages are logged,** so never put personal data or a secret in one. Job data is never logged.
- A job fails after 15 minutes, or 7 seconds after the worker is asked to stop. Pass `ctx.signal` to what can take long, such as `fetch`, so it really ends then.

## Emails

Add a template to [`modules/email/templates.ts`](../../../apps/server/src/modules/email/templates.ts) and queue the `sendEmail` job. Never call Brevo from another module.

## Renaming or removing

Jobs of the old name stay in the database, and the health check reports them after 15 minutes. Keep the old job in the list for one release, until its queue is empty.
