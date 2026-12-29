# Notes from the foundation plan

What was decided, found and put off while doing the tasks of [the plan](2026-12-23-foundation.md). Each task adds its own section at the end, with the skill `do-task`.

- **Ruling:** a decision the plan didn't make, why, and what it costs if it's wrong.
- **minor (deferred):** a known small problem that nobody fixed yet.
- Commit hashes are from the task's branch. After a squash they're only in its pull request.

## Task 2

- Scope: Task 2 only, at the founder's request (issue #2, branch feat/2-workspace)
- Pre-flight: Task 3 consumes `check:test` (adds node --test) and `pnpm check` from Task 2: compatible. Task 4+ consume `@palimpsa/shared` statusResponseSchema: compatible.
- Task 2: Ruling: typescript-eslint 8.77.0 is under 3 days old, so 8.76.0 is used — the plan's own rule — cost if wrong: none, Dependabot bumps it.
- Task 2: Ruling: README isn't created here — its file list belongs to Task 3, which must include the setup line — cost if wrong: setup undocumented until Task 3.
- Task 2: Ruling: allowBuilds also lists lefthook — the install fails without it, as the plan foresees; its script installs the git hooks — cost if wrong: one more trusted install script.
- Task 2: Ruling: `pnpm check` builds packages/shared first and `check:build` skips it — rebuilding dist while parallel checks read it would be a race — cost if wrong: `check:build` run alone doesn't rebuild shared.
- Task 2: Ruling: added packages/shared/tsconfig.build.json (not in the file list) — tests need type checking but must not be built into dist — cost if wrong: one extra small file.
- Task 2: Ruling: Prettier skips docs/brainstorm, docs/research and docs/superpowers — approved documents shouldn't be rewritten by a formatter — cost if wrong: their formatting isn't checked.
- Task 2: complete (commits d05ddca..c7fd4a6, tests: pnpm check → exit 0 — . check:types: Done (log: task-2-tests.log))
- Final review: self-review (no subagent: the founder didn't ask for one). No Critical or Important findings.
- Final review: fresh reviewer, verdict "with fixes".
- Final: fixed unresolvable imports passing the import check — alias probe passed before, fails after; pnpm check exit 0 (1e8004c)
- Final: Ruling: missing .gitattributes re-graded to Important — the plan allows a founder on Windows, where a fresh clone failed 14 files — cost if wrong: one harmless file. Fixed, autocrlf clone RED→GREEN (273a008)
- Final: minor (deferred): a workspace package without a `typecheck` script is silently skipped (Task 9, e2e)
- Final: minor (deferred): plain JS files get no core ESLint rules (before guard.mjs, Task 3)
- Final: minor (deferred): browser globals type-check in packages/shared
- Final: minor (deferred): packages/shared needs "files": ["dist"] (Task 8)
- Final: minor (deferred): .mts and .cts files aren't linted
- Final: note: Task 3 needs a Vitest config that excludes .claude/hooks; Task 9 the same for e2e. Task 7 must make the web `@/` alias resolvable to dependency-cruiser.

## Task 3

- Scope: Task 3 only, at the founder's request (issue #3, branch chore/3-project-rules, base 5341dd6)
- Task 3: Ruling: worked in the main checkout on a feature branch, no worktree — dev was clean and the plan asks for one branch per issue — cost if wrong: none.
- Task 3: Ruling: globals 17.15.0, not 17.15.1 — the newest is under 3 days old — cost if wrong: none, Dependabot bumps it.
- Task 3: Ruling: the hook and deny rules also cover the PowerShell tool — one founder is on Windows — cost if wrong: a longer settings file.
- Task 3: Ruling: onFailure "block", so without Node every Claude command is refused — a guard that fails open is no guard — cost if wrong: Claude can't run commands until Node is installed.
- Task 3: Ruling: also blocked, beyond the plan: gh auth (except status), gh alias set, gh pr merge --admin, gh variable set/delete, pushes to a variable or wildcard — each gets around a listed rule — cost if wrong: a founder runs it.
- Task 3: Ruling: managed rules refuse gh api -X GET with fields, which the hook allows — patterns can't tell them apart — cost if wrong: query goes in the address.
- Task 3: Ruling: managed Read rules exempt .env.example and add ~/.config/palimpsa — Task 9 needs the first, the partner's token is in the second — cost if wrong: none.
- Task 3: Ruling: dependabot uses docker-compose for deploy/ — that ecosystem reads Compose files — cost if wrong: one extra entry.
- Task 3: complete (commits 5341dd6..f7cabd0, tests: pnpm check → exit 0 — . check:test: Done (log: task-3-tests.log))
- Final review: self-review (no subagent: the founder didn't ask for one). Probe found gh pr -R spelling, fixed RED→GREEN. PR #23.
- Final: fresh reviewer, verdict 'with fixes': 6 Important, all fixed RED→GREEN where testable, suite 341/341.

## Task 4

- Scope: Task 4 only, at the founder's request (issue #4, branch feat/4-status-endpoint, base f8104fd)
- Pre-flight: Task 4 consumes statusResponseSchema: compatible. Tasks 5, 6 and 10 consume loadConfig, createLogger, buildHttpServer: nothing conflicting.
- Task 4: Ruling: main checkout on a feature branch, no worktree — as in Task 3 — cost if wrong: none.
- Task 4: Ruling: added platform/shutdown.ts and tsconfig.build.json (not in the file list) — both entry points must stop the same way; tests must not be built — cost if wrong: two small files.
- Task 4: Ruling: PALIMPSA_DOMAIN may hold a port and defaults to palimpsa.localhost:8443 outside production — the local address has a port and Origin must match it — cost if wrong: Task 9 splits it in two.
- Task 4: Ruling: every host but the main one gets the 404 page, not only subdomains; /healthz also answers on loopback names — unknown is "not found" (§9.1) — cost if wrong: custom domains and the reading view must open this up anyway.
- Task 4: Ruling: logs show the route pattern, never query, headers or path parameters — tokens can sit in paths — cost if wrong: less detail when debugging.
- Task 4: Ruling: require-await off for apps/server — Fastify plugins must be async — cost if wrong: a needless async goes unnoticed.
- Task 4: complete (commits f8104fd..a027832, tests: pnpm check → exit 0 — . check:types: Done (log: task-4-tests.log))
- Final review: fresh reviewer, verdict "with fixes".
- Final: fixed shutdown waiting 9 s on kept-alive connections — "finishes requests on a kept-alive connection, then exits at once" RED→GREEN, server suite 74/74
- Final: fixed 503 for requests arriving while stopping — "answers a request that arrives on an open connection while stopping" RED→GREEN
- Final: fixed tokens logged from addresses without a route — 2 cases RED→GREEN
- Final: fixed log filter missing names such as DB_APP_PASSWORD — "other names for secrets" RED→GREEN
- Final: fixed unknown addresses skipping the rate limit when refused for origin — RED→GREEN
- Final: added origin test for PUT, PATCH and DELETE (behaviour was right, untested)
- Final: minor (deferred): malformed addresses get a JSON 400 without security headers or rate limit, also on unknown hosts (check in Task 9)
- Final: minor (deferred): unparseable HTTP gets Node/Fastify's own error format (Caddy stops most)
- Final: minor (deferred): PALIMPSA_DOMAIN accepts :443 and ports over 65535
- Final: minor (deferred): no test for uppercase hosts or for the quiet /healthz log
- Second review: fresh reviewer, verdict "with fixes".
- Final: fixed slow log filter (a long Host header blocked the server) — logger.test.ts RED→GREEN, server suite 80/80
- Final: fixed shutdown cutting off large answers — "a slow reader still gets a whole large answer" RED→GREEN
- Final: fixed logging a plain Node request throwing, and broken-off uploads logged as errors — both RED→GREEN
- Final: added entrypoints.test.ts for the SIGTERM wiring — fails with stopOnSignal removed
- Final: note for plan 2: shutdown destroys websockets without an open request, so collab's close must end them first.
- Final: note for Task 7: Vite's proxy must rewrite Host and Origin.
- Final: minor (deferred): the log filter's JSON round trip changes integers above 2^53
- Third review: fresh reviewer, nothing Critical or Important. Fixed its two minors RED→GREEN: our own upload failures logged as "the visitor left"; rawPacket bytes in trace logs.

## Issue #26

- Issue #26 (branch fix/26-guard-gaps): 14 of 15 findings from /code-review high dev fixed RED→GREEN; the Monitor one was refuted.

## Task 5

- Task 5: Ruling: added DATABASE_PORT (default 5432) — tests need the container's port — costs one unused setting if wrong
- Task 5: Ruling: pg is a direct dependency — it's the driver Drizzle and pg-boss need — none
- Task 5: Ruling: skipLibCheck in apps/server — Drizzle's types for other databases don't compile — errors in dependencies' types stay hidden
- Task 5: Ruling: migrate.ts waits for pg-boss's background work (10 min limit) — no service has the rights to do it — an upgrade's deploy takes longer
- Task 5: Ruling: CONNECT and TEMPORARY revoked from everyone — least privilege — a new user needs its own GRANT CONNECT
- Task 5: Ruling: app only gets INSERT on job tables and rights on pgboss.instance — it only queues jobs — cancelling or updating jobs from app needs a new grant
- Task 5: Ruling: DATABASE_USER/HOST/PASSWORD are optional in loadConfig, required by databaseConnection() — app and collab don't use the database yet — an entry point that forgets to call it starts without a database
- Task 5: complete (commits 85de16e..60f9076, tests: pnpm check → exit 0 — . check:test: Done (log: task-5-tests.log))
- Final review: fresh Opus reviewer, verdict "with fixes": 0 Critical, 2 Important, 7 Minor.
- Final: fixed I1 silently skipped migration — "fails when Drizzle skipped a migration" RED→GREEN, suite 136/136
- Final: fixed I2 untested refusals — added cases for app and worker, fail with weakened grants
- Final: fixed M1 admin running palimpsa_migrate's functions, M2 two runs at once — both RED→GREEN. M3, M4, M5, M6 (skill, log test, comment)
- Final: minor (deferred): M7 a failed ROLLBACK hides the first error when the connection is lost
- Final: Ruling: replacing a merged migration is allowed when a hotfix overtook it before production — nothing else lets Drizzle run it — staging must tolerate a repeat
- Second review: fresh Opus reviewer on the fixes, verdict "with fixes": 2 Important, 3 Minor.
- Final: fixed skip check ran after Drizzle committed, and losing the lock's connection went unnoticed — both RED→GREEN, suite 138/138
- Final: fixed the skill's hotfix recipe (could lose a column); the reviewer tried the new one on real databases. Lock wait limited to 15 min.
- /code-review high 28 (run by the founder): 4 findings, all reproduced and fixed RED→GREEN, suite 141/141: connection lost inside a transaction, 10-minute hang after a rollback or a refused command, log_transaction_sample_rate, rights on sequences and functions.
- Second /code-review high 28 (run by the founder): 6 findings, all fixed. 5 in code RED→GREEN, suite 147/147: password rotation during a failed deploy, extensions in public, lock_timeout 5s for migrations, functions closed to PUBLIC, other databases closed. 1 in the skill (no dev migrations during a hotfix).

## Task 6

- Scope: Task 6 only, at the founder's request (issue #6, branch feat/6-worker-jobs, base 711ea57)
- Pre-flight: Task 6 consumes createDb, startTestDatabase, Config, databaseConnection: compatible. Tasks 8, 9 and 15 consume worker.ts, EMAIL_MODE, ALERT_EMAILS, BACKUPS_EXPECTED, DISK_PATHS: compatible.
- Task 6: Ruling: main checkout on a feature branch, no worktree — as in Tasks 3 to 5 — cost if wrong: none.
- Task 6: Ruling: enqueue looks for a recent job under a lock instead of using pg-boss's singletonSeconds — that uses fixed time slots, so two checks 15 minutes apart can both send; it also counts failed emails — cost if wrong: one extra query per deduplicated job.
- Task 6: Ruling: dedupeKey and dedupeSeconds must be given together — one without the other means nothing — cost if wrong: a type change.
- Task 6: Ruling: JobContext also has jobId, sent to Brevo as idempotencyKey — jobs must be safe to run twice — cost if wrong: if Brevo remembers a key whose request failed with a 500, that email is lost until the next check after 6 hours.
- Task 6: Ruling: the worker refuses to start in production without EMAIL_MODE, and in brevo mode without BREVO_API_KEY and ALERT_EMAILS; BACKUPS_EXPECTED defaults to true — a forgotten setting must not silence alerts — cost if wrong: Task 9 must set EMAIL_MODE=log and BACKUPS_EXPECTED=false locally.
- Task 6: Ruling: jobs list in src/jobs.ts, plus tests/queue.test.ts — platform/ may not import modules/ — cost if wrong: none.
- Task 6: complete (commits 711ea57..935d3d9, tests: pnpm check → exit 0 — . check:test: Done (log: task-6-tests.log))
- Final review: fresh Opus reviewer, verdict "with fixes": 0 Critical, 4 Important, 7 Minor.
- Final: fixed I1 malformed Brevo key logged by fetch — "a key with a second line is refused, without showing it" RED→GREEN
- Final: fixed I2 query values and I3 hidden causes in logged errors — 3 tests in queue.test.ts RED→GREEN
- Final: fixed I4 one failed measurement silenced every alert — 2 tests in health.test.ts RED→GREEN
- Final: fixed M1, regraded Important (a missed check delays an alert past 15 minutes) — schedule test RED→GREEN
- Final: Ruling: a measurement that fails becomes a problem of its kind and is emailed — a founder must hear about it — cost if wrong: an email about a passing hiccup, at most one per 6 hours per kind.
- Final: minor (deferred): M2 stopping while PostgreSQL hangs ends at the 9 s deadline with a misleading log line
- Final: minor (deferred): M3 a handler that never returns stops its queue while /healthz stays 204
- Final: minor (deferred): M4 the disk formula has no test with known numbers
- Final: minor (deferred): M5 no test for a hanging email request
- Final: minor (deferred): M6 logged errors have type "Object"; the real name is in `name`
- Final: minor (deferred): M7 founders' addresses sit in pgboss.job for 7 days, readable by palimpsa_app
- Task 6: complete (commits 711ea57..4dca102, tests: pnpm check → exit 0 — . check:test: Done (log: task-6-tests.log))
- /code-review high 29 (run by the founder): 4 findings, all verified. Fixing the hanging job, the removed schedule and the refused value.
- Final: finding 1 (dedupe per code hides a different problem of the same kind for 6 hours) left to the founder: the plan asks for one email per code.
- Final: fixed a hanging job blocking its queue, and a hanging measurement silencing alerts — queue.test.ts and health.test.ts RED→GREEN
- Final: fixed a removed schedule queueing one last job — worker.test.ts RED (old order)→GREEN
- Final: fixed a value PostgreSQL refuses (class 22) reaching the log — queue.test.ts RED→GREEN
- Final: Ruling: a job that ignores ctx.signal can overlap with its retry — better than a queue that stays blocked — cost if wrong: a heavy job that ignores the signal runs twice at once.
- Final: fixed my own side effect: the cleanup query had no connection limit — client.test.ts RED→GREEN
- Task 6: complete (commits 711ea57..08c0abc, tests: pnpm check → exit 0 — . check:test: Done (log: task-6-tests.log))
- Final: founder decided (2026-12-27): email about every new problem; one that was gone at a check and returns counts as new; the same one that lasts is repeated after 6 hours. A failed measurement does not count as solved.
- Task 6: complete (commits 711ea57..a65124a, tests: pnpm check → exit 0 — . check:test: Done (log: task-6-tests.log))
- Second review: fresh Opus reviewer on the fixes and the new email rule, "with fixes": 1 Important, 3 Minor.
- Final: fixed hung queries filling the worker's pool and silencing alerts (caused by a65124a) — client.test.ts and health.test.ts RED→GREEN. Also fixes M2 (stopping during a hung query).
- Final: fixed an abandoned check acting on old measurements — health.test.ts RED→GREEN
- Final: minor (deferred): problems that flicker can approach Brevo's 300 emails a day
- Task 6: complete (commits 711ea57..5ca5663, tests: pnpm check → exit 0 — . check:test: Done (log: task-6-tests.log))
- Third review: fresh Opus reviewer on the whole PR, "with fixes": 0 Critical, 1 Important, 3 Minor. 400 simulated checks matched the founder's email rule.
- Final: Ruling: pg-boss's own queries keep having no time limit — a limit could cut off its maintenance, and they recover when the lock ends — cost if wrong: alerts wait as long as a lock on its tables lasts.
- Final: fixed a timed-out transaction staying open in the pool (caused by 5ca5663) — client.test.ts RED→GREEN; "a check that hangs leaves no query behind" RED→GREEN
- Final: fixed a solved problem going unrecorded when forgetDuplicates fails (caused by 5ca5663) — health.test.ts RED→GREEN
- Final: replaced the weak lock test; it fails without the lock
- Task 6: complete (commits 711ea57..1bf8c5c, tests: pnpm check → exit 0 — . check:test: Done (log: task-6-tests.log))
- Fourth review: same reviewer on 1bf8c5c only: safe to push, no new problems; 3 x 400 simulated checks matched the email rule.

## Task 7

- Scope: Task 7 only, at the founder's request (issue #7, branch feat/7-about-screen, base bcf4720)
- Pre-flight: Task 7 consumes statusResponseSchema and GET /api/v1/status: compatible. Task 8 (web image) and 9 (Caddy's CSP, e2e) consume apps/web/dist: compatible.
- Task 7: Founder decided (2026-12-27): Not found shows the title, "There's nothing at this address." and a "Go to Palimpsa" button. The app is light only.
- Task 7: Ruling: impeccable's product interview (PRODUCT.md) skipped — the spec holds that and the founder asked for one plain page — cost if wrong: run it before plan 2's screens.
- Task 7: Ruling: white page, dark olive as the only colour, the device's own font — visual design is the builder's (§16) — cost if wrong: a few lines in styles.css.
- Task 7: Ruling: errorResponseSchema in packages/shared, also typing the server's errorBody — apiGet must check refusals too, from one source — cost if wrong: one small file.
- Task 7: Ruling: apiGet's codes `unreachable` (status 0) and `invalid_response` are the web app's own — every failure is an ApiError — cost if wrong: a rename.
- Task 7: Ruling: the dev proxy rewrites Origin only when it's the dev server's own — else any site could use a founder's local API — cost if wrong: opening the dev server another way gives 403.
- Task 7: Ruling: Zod's code generation is off in the browser — it uses `new Function`, which the CSP forbids — cost if wrong: slightly slower checks.
- Task 7: Ruling: no Radix; Button has no asChild, links use buttonVariants() — fewer libraries — cost if wrong: add it with the first component that needs it.
- Task 7: Ruling: dependency-cruiser reads apps/web/tsconfig.json for `@/` — one definition of the alias — cost if wrong: none; probes for server→web, web→server and a missing file all fail the check.
- Task 7: Ruling: vitest.config.js lists one project per package — web needs jsdom — cost if wrong: a new package with tests must be added there.
- Task 7: complete (commits bcf4720..90e2a5f, tests: pnpm check → exit 0 — . check:test: Done (log: task-7-tests.log))
- Final review: fresh Opus reviewer, verdict "with fixes": 0 Critical, 1 Important, 6 Minor. All fixed, because later screens copy this code.
- Final: fixed I1 focus invisible in high-contrast mode — build.test.ts RED→GREEN, and checked in Chrome with forced colours. Tailwind now scans only src/.
- Final: fixed M1 Node types visible in browser code (tsconfig.app/node.json; probe compiled before, fails now), M3 a proxy's 502–504 counts as unreachable, M5 proxy pattern ^/api/ — RED→GREEN; M6 test patterns (probes skipped before, found now)
- Final: fixed M2 own fonts refused, inline limit untested, M4 broken connection untested — the new tests fail when the code is broken
- Final: minor (deferred): useQuery also retries a 404 three times, so a missing note would load for about 7 seconds (decide in plan 2)
- Final: minor (deferred): no screen for a crash inside a component; keyboard focus isn't moved after navigating; no favicon
- Second review: same reviewer on the fixes: safe to push. Fixed its one Minor (the focus test missed focus-visible:outline-none) — build.test.ts RED→GREEN.
- Task 7: complete (commits bcf4720..f341a35, tests: pnpm check → exit 0 — . check:test: Done (log: task-7-tests.log))
- Third review: new Opus reviewer on the whole PR, "with fixes": 0 Critical, 2 Important, 6 Minor. The founder chose to fix all and push.
- Final: Founder decided (2026-12-27): a crashed screen shows "Something went wrong", "Reload the page to try again." and a "Reload" button.
- Final: fixed I1 React Router showed a crash's message and stack — crash.test.tsx RED→GREEN. This corrects the earlier deferral.
- Final: fixed I2 a query's error had no `code` type (Register in lib/api.ts); the skill has an example
- Final: fixed M1 retries of refusals and loading forever offline (lib/query-client.ts), M2 scroll position, M5 outline-0, M6 proxy in the real config — RED→GREEN; M3 long versions, checked in Chrome at 320 px; M4 skill steps
- Fourth review: same reviewer on 579d720: no regressions. Fixed its N1 (the skill's example kept showing data after a not_found) and N2 (no page frame), N3 (main.tsx's query rules untested, main.test.tsx RED→GREEN), N4 (scrollTo noise in tests). The example compiles in a copy.
- Task 7: complete (commits bcf4720..eb706b5, tests: pnpm check → exit 0)
- Fix-review loop (founder asked): repeat with fresh reviewers until a round has no new Important finding. Round 1 covers f341a35..eb706b5.
- PAUSED by the founder (2026-12-27), PR #30 open at eb706b5, pnpm check green. Round 1 of the fix-review loop was started twice and stopped both times: no findings reported.
- To resume: a fresh reviewer on 90e2a5f..eb706b5, above all f341a35..eb706b5 (eb706b5 itself has had no review: the new-screen skill's example and tests). Look for problems the fixes caused; try the skill's example in a copy (failed request over old data, window focus, changed address parameter). Check each finding, fix the real ones with a failing test first, repeat with a fresh reviewer until a round has no new Important finding, then push once. Never merge.
- RESUMED 2026-12-29: round 1 of the fix-review loop, new reviewer.
- Fix-review round 1: 1 Important, 2 Minor, all fixed in a585440 (not pushed yet).
- Final: fixed gone content returning when the next request fails — queries drop their data at not_found (lib/query-client.ts), query-client.test.ts RED→GREEN
- Final: fixed main.test.tsx depending on test order (6 shuffled runs pass); the skill now says a screen without data goes back to loading when it asks again
- Round 2: fresh reviewer on eb706b5..a585440.
- Fix-review round 2: fresh Opus reviewer on a585440, "safe": 0 Important, 2 Minor. Both closed with two sentences in the skill and a test (fails when a 500 drops the data). No app code changed after round 2. Loop ended.
- Task 7: complete (commits bcf4720..34c357c, tests: pnpm check → exit 0)

## Task 8

- Scope: Task 8 only, at the founder's request (issue #8, branch build/8-container-images, base 8fa746c)
- Pre-flight: Task 8 consumes the four server entry points, dist/db/migrations and apps/web/dist: compatible. Tasks 9 (Compose), 11 (pgBackRest), 12 (CI), 15 (marker file) and 17 (registry) consume the images: nothing conflicting.
- Task 8: Ruling: main checkout on a feature branch, no worktree — the founder asked for it — cost if wrong: none.
- Task 8: Ruling: PostgreSQL also refuses when the marker is on another disk than /var/lib/postgresql — a forgotten mount gives Docker's anonymous volume, a second way to a quiet empty database — cost if wrong: a setup with two disks needs a change in the guard.
- Task 8: Ruling: the guard runs for every command, not only `postgres` — a restore into an unmounted folder is just as wrong — cost if wrong: one-off commands need `--entrypoint`.
- Task 8: Ruling: PostgreSQL's log leaves out details and queries of errors (log_error_verbosity terse, log_min_error_statement panic) — they can hold what people wrote — cost if wrong: harder debugging; one line to change.
- Task 8: Ruling: web is built on static-web-server's own empty image, not Alpine or Debian — both had fixable high problems — cost if wrong: no shell inside; Task 9 needs a small program for the health checks of web and caddy (added to the plan).
- Task 8: Ruling: Caddy's indirect modules are newer than Caddy 2.11.9 asks for (otel 1.48, compress 1.21, smallstep/certificates 0.31, crypto 0.96.1) — Caddy's own had 7 known problems; its unreleased code made the same smallstep upgrade without code changes — cost if wrong: a bug in a combination Caddy hasn't released; HTTPS with an internal certificate is tested.
- Task 8: Ruling: index.html always has the same Last-Modified — the server compares dates only, so after a rollback browsers would keep the newer page — cost if wrong: it's always sent in full (400 bytes).
- Task 8: Ruling: unknown addresses become index.html by rewrite rules, not page-fallback, because that also answers for missing assets — cost if wrong: a new file next to index.html needs a rule; a test catches a forgotten one.
- Task 8: Ruling: tests, types and source maps of packages, and npm, are removed from the server image — "no tests, no TypeScript", fewer findings — cost if wrong: a package that needs its own test folder breaks, which the image tests show.
- Task 8: Ruling: tool versions sit in deploy/tests/Dockerfile and govulncheck in go.mod — Dependabot can update them there — cost if wrong: none.
- Task 8: Ruling: hadolint 2.17.0, not 2.18.0, and the postgres digest of 19 December — newer ones are under 3 days old — cost if wrong: none, Dependabot bumps them.
- Task 8: note for Task 11: pgBackRest is pinned to 2.60.2-1.pgdg13+1; the apt repository keeps only a few versions, so an old commit may stop building.
- Task 8: committed; review round 1 started.
- Task 8: review round 1 (fresh Opus): 0 Critical, 4 Important, 5 Minor; reproducing.
- Final (round 1): fixed 1 interrupted tests kept creating containers (SIGINT and SIGTERM tried, nothing left), 2 an untagged 1.4 GB image after every run (docker images before/after), 3 ShellCheck skipped scripts in folders with a dot and non-ASCII names — "finds files with unusual names" RED→GREEN, 4 Trivy recognised nothing in the web image — now scans static-web-server's Cargo.lock (324 packages), and other images fail if nothing is recognised, 5 `answers` accepted 200 as 404 through Content-Length — RED→GREEN
- Final (round 1): fixed 6 (comment and test name promised too much), 8 (owners and modes added to Task 15), 9 (.dockerignore also refuses keys and .npmrc).
- Final: Ruling: finding 7, a renamed postgres/ folder on the right disk gives a new, empty database — the marker proves the disk, not the database; needs a second mistake and loses no data; written into Task 15 — cost if wrong: an empty site until someone puts the folder back. A setting such as PALIMPSA_NEW_DATABASE could close it.
- Second review: fresh Opus reviewer on eef7c0d, "ready with fixes": 0 Critical, 0 Important, 3 Minor. Loop ended.
- Final: fixed "Trivy recognises what's inside" passing on the base image's packages alone (RED with a wrong type→GREEN), and the weekly scan in Task 12 now names the web server's Cargo.lock.
- Final: minor (deferred): SIGTERM sent to only the script during a slow build leaves one image behind; Ctrl-C leaves nothing. `set -m` would fix it, but is untested in Git Bash.
- Final: note: the scripts were never run in Git Bash on Windows; judged by reading only.
- Task 8: complete (commits 8fa746c..HEAD of build/8-container-images, tests: images.test.sh → 115 ok, pnpm check → exit 0)
