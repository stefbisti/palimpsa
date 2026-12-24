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
4. **Read the SQL.** Look for `DROP`, for a rename that became a drop and an add, and for a new `NOT NULL` column without a default: it fails on a table with rows.
5. **Rights.** Add a `GRANT` in `serviceRights` for each user that needs one, and only for what it does. A new table is closed to every service until then. Changing only rights needs no migration.
6. **Check.** Run `pnpm check`.

## Forward only

The previous version keeps running against the new database during a deploy, and after a rollback.

- **Add first, remove one release later.** To rename a column: add the new one, write both, move the data, read the new one. Remove the old one in the next release.
- **Never edit or delete a merged migration.** Fix it with a new one.
- **Two branches with a migration conflict.** Take `dev`'s `db/migrations/`, delete your own migration file, and generate it again. Drizzle skips a migration that's older than the last one it ran, without an error, so yours must be the newest.

## Users

| User               | Is for                                               |
| ------------------ | ---------------------------------------------------- |
| `palimpsa_app`     | The API                                              |
| `palimpsa_collab`  | Live editing                                         |
| `palimpsa_worker`  | Background jobs                                      |
| `palimpsa_migrate` | Owns every table. Only `migrate.ts` connects with it |

`migrate.ts` applies `roles.ts` from scratch on every run, so a right you remove there is taken away. Never give a service rights on `pgboss.bam`: pg-boss runs what's in it as `palimpsa_migrate`.

Values from outside never go into SQL text. Use Drizzle's query builder, or `sql` with `${value}`.
