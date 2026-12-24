---
name: new-migration
description: Use when adding or changing a database table, column, index, constraint or a database user's rights
---

# Change the database

Copy the pattern of the reference: the tables in [`db/schema.ts`](../../../apps/server/src/db/schema.ts), their rights in [`db/roles.ts`](../../../apps/server/src/db/roles.ts) and the tests in [`tests/roles.test.ts`](../../../apps/server/tests/roles.test.ts).

Tests start a real PostgreSQL, so Docker must be running.

## Steps

1. **Failing test.** In `roles.test.ts`, test what each user can do with the table and what it can't. A refusal has code `42501`. Test a constraint in `client.test.ts`. Watch them fail.
2. **Schema.** Edit `schema.ts`. Give every constraint a name, and use `withTimezone: true` for times.
3. **Generate.** Run `pnpm --filter server db:generate --name <what>`, for example `--name add_pages`. Never write or edit the files in `db/migrations/` by hand, except to add SQL that Drizzle can't write, before the migration is merged.
4. **Read the SQL.** Look for `DROP`, for a rename that became a drop and an add, and for a new `NOT NULL` column without a default: it fails on a table with rows. If `db:generate` asks whether something was renamed, it can't get an answer from Claude: add and remove in separate migrations instead.
5. **Rights.** Add a `GRANT` in `serviceRights` for each user that needs one, and only for what it does. A new table is closed to every service until then. Changing only rights needs no migration.
6. **Check.** Run `pnpm check`.

## Forward only

The previous version keeps running against the new database during a deploy, and after a rollback.

- **Add first, remove one release later.** To rename a column: add the new one, write both, move the data, read the new one. Remove the old one in the next release.
- **Never edit or delete a merged migration.** Fix it with a new one.
- **Yours must be the newest.** Drizzle skips a migration that's older than the last one it ran, so `migrate.ts` refuses to start then. If two branches conflict, take `dev`'s `db/migrations/`, delete your own migration file and generate it again.
- **The one exception: a hotfix with a migration.** Generate the hotfix's migration last, just before it merges, and merge no migration into `dev` until `main` is merged back. Otherwise staging can run that one first and refuse the hotfix on every deploy, and only a founder can repair its database. The hotfix comes after migrations that are in `dev` but not in production, so production refuses those. When `main` is merged back into `dev`:
  1. Take `main`'s whole `db/migrations/` folder, `meta/` included, and keep the merged `schema.ts`.
  2. Run `db:generate` once. It writes one new migration with everything that isn't in `main` yet. Copy over any SQL that was added by hand.
  3. Staging already ran the old ones, so make the new SQL safe to repeat: `IF NOT EXISTS`, and `DROP CONSTRAINT IF EXISTS` before an `ADD CONSTRAINT`.
  4. Tell the founders in the pull request.

## Users

| User               | Is for                                               |
| ------------------ | ---------------------------------------------------- |
| `palimpsa_app`     | The API                                              |
| `palimpsa_collab`  | Live editing                                         |
| `palimpsa_worker`  | Background jobs                                      |
| `palimpsa_migrate` | Owns every table. Only `migrate.ts` connects with it |

`migrate.ts` applies `roles.ts` from scratch on every run, so a right you remove there is taken away. This includes functions: a new one is closed to every service until it gets a `GRANT EXECUTE`. That happens before the services restart, so remove it one release after the code stops using it. Never give a service rights on `pgboss.bam`: pg-boss runs what's in it as `palimpsa_migrate`.

Values from outside never go into SQL text. Use Drizzle's query builder, or `sql` with `${value}`.
