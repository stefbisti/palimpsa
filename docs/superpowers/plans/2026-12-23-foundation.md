# Palimpsa Foundation Implementation Plan (1 of 6)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A working, empty Palimpsa: one repository, one check command, one Compose stack that runs on laptops, staging and production, with signed deploys and backups that are proven to restore.

**Architecture:** A pnpm workspace holds the React app, one server codebase with three entry points, and a shared package. GitHub Actions builds signed images once. Servers created by OpenTofu and configured by Ansible verify those signatures before running anything. Backups go to a locked bucket in a separate Hetzner project, and a monthly workflow restores them.

**Tech Stack:** Node 26 LTS, TypeScript 6, pnpm 12, Fastify, Zod, Drizzle, pg-boss, PostgreSQL 18, pgBackRest, React 19, Vite 8, Tailwind 4, Vitest, Testcontainers, Playwright, Caddy 2.11, Docker Compose, OpenTofu 1.13, Ansible, WireGuard, cosign.

**Spec:** `docs/superpowers/specs/2026-12-22-palimpsa-design.md`. Read both. Section numbers below (§) refer to it.

## Read first: where the spec needs a founder's eye

The spec stays the authority. These are the places where checking it against current documentation (December 2026) turned up a conflict, or where it contradicts itself. The plan uses the "This plan does" column. **One row still needs a founder's answer: row 2, before Task 14.** The spec was corrected on 2026-12-23 to match the other rows.

| # | Finding | This plan does |
| --- | --- | --- |
| 1 **DECIDED 2026-12-23** | GitHub's fine-grained tokens can't reach a repository owned by another person's account. The partner therefore can't have the token §14.5 describes while the repo is `stefbisti/palimpsa`. | Keeps the address. The partner's terminal uses a classic token with only the `public_repo` scope. It can't edit workflows, and a collaborator has no admin rights, but it does reach the partner's other public repositories. The founders chose two separate personal accounts, no organisation. Each token stays on its owner's machine, for that founder's own Claude. |
| 2 **DECIDE before Task 14** | Hetzner's cheap server types (CX23, CX33) cost about €5.49 and €8.49 a month, but trackers report they're often sold out. The orderable CPX line costs far more than §18 assumes. | Server type is an input. Try `cx23` for staging and `cx33` for production. If they're sold out, a founder decides whether to wait or pay. All types must be x86: images are built for one architecture. |
| 3 **DECIDED 2026-12-23** | Hetzner refuses `staging.palimpsa.app` as its own DNS zone (a founder tested it). | Staging's records live in the `palimpsa.app` zone. Staging holds no DNS key and gets ordinary certificates for a fixed list of names. The wildcard certificate therefore gets its first real run in production, and Task 18 tests it long before launch. |
| 4 **DECIDED 2026-12-23** | §9.5 limits outgoing traffic to the services each container needs. Docker and the firewall work with IP addresses, and the addresses of Brevo and Sentry change. | Blocks the metadata address and private networks, gives `web` and `collab` no internet at all, and allows other containers only HTTPS out. The founders accepted this for now. Limiting by service name needs a filtering proxy, a seventh service; plan 6 decides on it. |
| 5 | §9.6 lets only `dev` use the `staging` environment, but §12.1 deploys hotfix images built from `main` to staging. | `staging` accepts `dev` and `main`. `infra-staging` accepts only `dev`. |
| 6 | §12.4 posts `tofu plan` on pull requests. §11.3 forbids it. | Follows §11.3, the security review. |
| 7 | §9.9 names pnpm's `onlyBuiltDependencies`. pnpm removed it. | Uses its replacement, `allowBuilds`. |
| 8 | §11.2 puts all OpenTofu state in `palimpsa-backup`, so staging's workflow would need a key to the project that holds production backups. | Staging state goes in a bucket in `palimpsa-staging`. Production state stays in `palimpsa-backup`. |
| 9 | §9.6 lists four environments. The monthly restore test needs production's backup key without a human waiting to click. | Adds a fifth, `restore-test`, which accepts only `main`. It holds a read-only backup key, the backup password, and a token that can create servers in `palimpsa-backup`. |
| 10 | Object Lock keeps data 40 days from upload, then clean-up runs. "Gone within 40 days" (§11.9) can be late by a day or two. | Keeps the 40-day lock. The spec now promises 45 days. |
| 11 | MinIO's repository is archived. | Not needed here. Plan 5 must pick another local S3 store. |
| 12 | §11.2 says `palimpsa-dns` holds only the DNS zone. | It also issues three narrow S3 keys, because a project with no buckets gives them access to nothing by default. |
| 13 | The server's WireGuard private key must be there at first boot, so it goes through cloud-init, which Hetzner stores. | Accepted and recorded. Containers can't reach the metadata address. No other secret goes that way. |

**Builder questions from the spec, answered:**

- Hetzner Object Storage does **not** encrypt data at rest by default (§8.1). The privacy policy must say so. pgBackRest encrypts backups itself.
- Hetzner charges the Object Storage base price per **account**, not per project (§18). `palimpsa-backup` adds no second fee.
- pgBackRest supports versioned buckets with Object Lock on AWS (§11.9). Task 18 proves it on Hetzner. If it fails there, switch to WAL-G as the spec says.

## Global Constraints

- TypeScript `strict` with `noUncheckedIndexedAccess`. **TypeScript 6.0.x, not 7:** typescript-eslint 8.77 supports only versions below 6.1.
- Runtime dependencies come only from §7.8. Anything else needs a reason in the pull request.
- Versions are exact, never ranges. Docker base images are pinned by digest, GitHub Actions by full commit hash with the version in a comment.
- `minimumReleaseAge: 4320` (3 days, in minutes). `allowBuilds` lists each package allowed to run an install script.
- `pnpm check` passes before every commit and takes under five minutes.
- One GitHub issue, one branch off the latest `dev` and one pull request per task. Follow "Working in parallel" in §12.1. Conventional Commits, atomic and signed. Pull requests into `dev` are squashed, with a Conventional Commit title. Releases, hotfixes and `main` back into `dev` use a merge commit (§12.1, changed 2026-12-24). This replaces the merge setting in Task 1 Step 5: allow both squash (default message **Pull request title**) and merge commits, not rebase.
- Containers: non-root, read-only root filesystem, all capabilities dropped, `no-new-privileges`, memory and CPU limits, health check.
- Every Dockerfile passes hadolint and every shell script passes ShellCheck, in CI too: `deploy/tests/lint.test.sh` finds new ones by itself.
- Only `caddy` publishes ports, and only TCP 80 and 443. No HTTP/3.
- No secret in the repository, an image, a build argument or a log.
- Subdomains never set or receive cookies.
- Hetzner locations are German or Finnish only.
- The repository is public. No founder's personal email address, home IP address or token goes in a file.
- **Claude never** pushes to `main` or `dev`, approves, changes settings, reads staging or production secrets, logs in to a server, or applies OpenTofu or Ansible (§14.4).
- **Founder tasks** are marked **FOUNDER**. Claude stops there, hands over the steps, and waits for "done".

### How a workflow file reaches GitHub

Claude's token can't push commits that touch `.github/workflows/`, so GitHub refuses the whole branch. Whenever a step says **FOUNDER PUSH**:

1. Claude commits the workflow on the feature branch and shows the founder `git diff dev...HEAD -- .github/workflows`.
2. The founder reads it, then runs this in **their own Terminal window**, not in Claude Code. Touch ID confirms it:

   ```bash
   cd ~/development/projects/palimpsa   # or wherever your clone is
   git push git@github.com:stefbisti/palimpsa.git HEAD
   ```

3. Claude opens the pull request with `gh pr create --base dev`.

Later commits on that branch that don't touch workflows can go up with Claude's own token.

## Review Focus

1. **The data volume isn't mounted after a reboot.** Postgres must refuse to start, never create a fresh empty database. Pinned in Task 9.
2. **A deploy fails halfway, for example on a migration.** The old version keeps running and the workflow goes red. Pinned in Task 17.
3. **Someone sends a malformed version or an unsigned image to the deploy command.** The server refuses before running anything from it. Pinned in Task 17.
4. **Backups stop quietly.** Founders get an email within 15 minutes of the newest backup being too old, and not one every 15 minutes after that. Pinned in Task 6.
5. **A visitor opens a host that doesn't exist, such as `nobody.palimpsa.app`.** They get a plain 404 with security headers and no cookie, never the React app or a proxy error. Pinned in Task 9.

## File map

| Path | Responsibility | Task |
| --- | --- | --- |
| `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.js`, `.dependency-cruiser.cjs`, `lefthook.yml` | Workspace and `pnpm check` | 2 |
| `packages/shared/src/status.ts` | First shared Zod schema | 2 |
| `CLAUDE.md`, `LICENSE`, `SECURITY.md`, `.github/*` (not workflows), `.claude/*` | Rules, templates, limits | 3 |
| `apps/server/src/{app,collab,worker,migrate}.ts` | Entry points | 4, 5, 6 |
| `apps/server/src/platform/{config,logger,http,errors,sentry}.ts` | Plumbing shared by the entry points | 4, 10 |
| `apps/server/src/db/{schema,client}.ts`, `src/db/migrations/` | Database | 5 |
| `apps/server/src/modules/{status,health,email}/` | Endpoint, job and email patterns | 4, 6 |
| `apps/web/src/{main,routes/about,lib/api}` | Screen pattern | 7 |
| `apps/*/Dockerfile`, `deploy/{caddy,postgres}/` | Images | 8 |
| `deploy/compose*.yaml` | The stack | 9 |
| `e2e/` | Playwright | 9 |
| `deploy/scripts/` | Deploy, backup and restore | 11, 17 |
| `infra/tofu/`, `infra/ansible/` | Servers | 13, 15 |
| `.github/workflows/{ci,commits,scheduled,infra-staging,staging,infra-production,release,restore-test}.yml` | Automation | 12, 16–20 |
| `docs/operations/`, `docs/decisions/` | Runbooks and records | throughout |

---

### Task 1: FOUNDER: accounts, tokens and the `dev` branch

**Files:** none.

**Produces:** the branch `dev`; the partner as a collaborator; a limited GitHub token and a commit signing key on each founder's machine. `PARTNER` below means the partner's GitHub username; give it to Claude, because Task 3 needs it.

- [x] **Step 1: Decide where the repository lives.** Decided: it stays at `stefbisti/palimpsa`, with two personal accounts.

- [ ] **Step 2: Secure both GitHub accounts.** github.com → your picture → Settings → Password and authentication. Turn on two-factor authentication, then **Add a passkey**. Save the recovery codes in **both** founders' password managers.

- [x] **Step 3 (Stefan): Add the partner.** Repository → Settings → Collaborators → Add people → `PARTNER`. The partner accepts by email.

- [x] **Step 4 (Stefan): Create `dev`.** Repository → branch menu → View all branches → New branch → name `dev`, source `main`. Then Settings → General → Default branch → switch to `dev`.

- [x] **Step 5 (Stefan): Set merge options.** Settings → General → Pull Requests: tick only **Allow merge commits**, and tick **Automatically delete head branches**.

- [ ] **Step 6: Create the limited token for Claude's terminal.**
  - **Stefan:** Settings → Developer settings → Fine-grained tokens. Check the current token against this list, or create `palimpsa-claude`: 90 days; Only select repositories → `palimpsa`; Contents, Issues, Pull requests: **Read and write**; Actions, Commit statuses: **Read-only**; nothing else.
  - **Partner:** Settings → Developer settings → Tokens (classic) → name `palimpsa-claude`, 90 days, tick only `public_repo`.
  - **Stefan:** in the terminal Claude uses, run `gh auth login --hostname github.com --git-protocol https --with-token`, paste the token, press Enter, then Ctrl-D. Then run `gh auth setup-git`.
  - **Partner:** `gh auth login` refuses a `public_repo` token, so don't use it. Save the token in a file only you can read, `~/.config/palimpsa/gh-token` (mode 600). Start Claude Code with `GH_TOKEN="$(cat ~/.config/palimpsa/gh-token)" claude`, after running `gh auth setup-git --hostname github.com --force` once.
  - **Partner: never tick `repo`,** even if a tool asks for it. That scope could approve production deploys and change environment secrets.
  - Put a reminder in your calendar for day 85.

- [ ] **Step 7: Create a signing key.** This key can only sign commits. It can't push or log in, so it's safe for Claude to use:

  ```bash
  ssh-keygen -t ed25519 -f ~/.ssh/palimpsa_signing -N "" -C "palimpsa commit signing"
  cd ~/development/projects/palimpsa
  git config gpg.format ssh
  git config user.signingkey ~/.ssh/palimpsa_signing.pub
  git config commit.gpgsign true
  cat ~/.ssh/palimpsa_signing.pub
  ```

  GitHub → Settings → SSH and GPG keys → New SSH key → Key type **Signing Key** → paste.

- [ ] **Step 8: Create your push and server key.** Install Secretive (`brew install --cask secretive`), create a key named `palimpsa` that requires authentication, and follow its instructions for `~/.ssh/config`. Add the public key to GitHub as an **Authentication Key**. On Windows, use a key protected by Windows Hello.

- [x] **Step 9 (Stefan): Delete the old packages.** github.com/stefbisti?tab=packages. For each package whose name starts with `palimpsa-`, open it, confirm nothing uses it, then Package settings → Delete.

- [ ] **Step 10 (Stefan): Set up mail.** Porkbun → `palimpsa.app` → Email → Forwarding. Forward `contact@palimpsa.app` to both founders. Send a test from an outside account and check that both receive it.

- [x] **Step 11: Claude verifies.**

  Run: `gh api repos/stefbisti/palimpsa --jq .default_branch`
  Expected: `dev`

  Run: `git switch -c chore/signing-test && git commit --allow-empty -m "chore: test signing" && git cat-file commit HEAD | grep -c gpgsig`
  Expected: `1`. Then `git switch - && git branch -D chore/signing-test`

---

### Task 2: Workspace, shared package and `pnpm check`

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `.node-version`, `.gitignore`, `.editorconfig`, `tsconfig.base.json`, `eslint.config.js`, `.prettierrc.json`, `.prettierignore`, `.dependency-cruiser.cjs`, `commitlint.config.js`, `lefthook.yml`, `.gitleaks.toml`
- Create: `packages/shared/{package.json,tsconfig.json,src/index.ts,src/status.ts}`
- Test: `packages/shared/tests/status.test.ts`

**Interfaces:**
- Produces: package `@palimpsa/shared`, exporting `statusResponseSchema` and the type `StatusResponse = { status: "ok"; version: string }`.
- Produces root scripts: `check`, `check:types`, `check:lint`, `check:format`, `check:imports`, `check:test`, `check:build`, `format`.

- [x] **Step 1: Create the workspace.** Use these values:
  - `.node-version`: `26.15.1`. `package.json`: `"engines": {"node": ">=26.13 <27"}`, `"packageManager": "pnpm@12.30.1"`, `"private": true`, `"type": "module"`.
  - `pnpm-workspace.yaml`: packages `apps/*`, `packages/*`, `e2e`; `minimumReleaseAge: 4320`; `strictDepBuilds: true`; `allowBuilds: { esbuild: true }`, adding others only when an install fails without them; `saveExact: true`.
  - Dev tools: typescript 6.0.3, eslint 10, typescript-eslint 8, prettier 3, vitest 5, dependency-cruiser 18, @commitlint/cli 21 with config-conventional, lefthook 2, tsx 4. If the newest version is under three days old, take the one before it.
  - `tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `verbatimModuleSyntax`, `module` and `moduleResolution` `nodenext`, `target` `es2024`.
  - ESLint uses `strictTypeChecked`.

- [x] **Step 2: Write the failing test.**

  ```ts
  import { expect, test } from "vitest";
  import { statusResponseSchema } from "../src/index.js";

  test("accepts a valid status", () => {
    const value = { status: "ok", version: "dev" };
    expect(statusResponseSchema.parse(value)).toEqual(value);
  });

  test("rejects unknown fields", () => {
    const value = { status: "ok", version: "dev", secret: "x" };
    expect(statusResponseSchema.safeParse(value).success).toBe(false);
  });
  ```

- [x] **Step 3: Run it.** `pnpm vitest run packages/shared`. Expected: FAIL, `statusResponseSchema` isn't exported.

- [x] **Step 4: Implement `statusResponseSchema`** with `z.strictObject` in `packages/shared/src/status.ts`, re-exported from `index.ts`. The package builds to `dist/` with `tsc`.

- [x] **Step 5: Wire up `pnpm check`.** It builds `packages/shared` first, then runs `check:types`, `check:lint`, `check:format`, `check:imports`, `check:test` and `check:build` in parallel (`pnpm run "/^check:/"`). Any failure fails the command.

- [x] **Step 6: Add the import rules** to `.dependency-cruiser.cjs`, all at severity `error`:
  - `no-circular`;
  - `apps/web` can't import `apps/server`, and the other way round;
  - `packages/shared` can't import from `apps/`;
  - a folder in `apps/server/src/modules/` imports another module only through its `index.ts`;
  - `platform/` and `db/` can't import from `modules/`.

- [x] **Step 7: Prove the rules bite.** Temporarily create `apps/server/src/probe.ts` and import it from a shared file. `pnpm check:imports` must fail and name the rule. Remove both.

- [x] **Step 8: Add git hooks.** Lefthook `pre-commit`: gitleaks on staged files, Prettier and ESLint on staged files. `commit-msg`: commitlint, with `body-max-line-length` off, because Dependabot writes long lines. The README line for setup is `brew install gitleaks && pnpm install`.

- [x] **Step 9: Verify.** `pnpm check` exits 0. `git commit --allow-empty -m "bad message"` is refused by commitlint.

- [x] **Step 10: Commit** as `chore: set up pnpm workspace and checks`.

---

### Task 3: `CLAUDE.md`, repository files and Claude's limits

**Files:**
- Create: `CLAUDE.md`, `README.md`, `LICENSE`, `SECURITY.md`, `.github/CODEOWNERS`, `.github/dependabot.yml`, `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/{feature,bug,config}.yml`
- Create: `.claude/settings.json`, `.claude/hooks/guard.mjs`, `docs/operations/claude-managed-settings.json`
- Test: `.claude/hooks/guard.test.mjs`

**Interfaces:**
- Produces: `isBlocked(command: string): string | null`, exported by `guard.mjs`. It returns the reason, or `null` when the command is allowed. Run as a script, it's a `PreToolUse` hook for Bash that reads JSON on stdin and exits 2 with the reason on stderr when blocked.

- [x] **Step 1: Write the failing test** (`node --test`, added to `check:test`):

  ```js
  import test from "node:test";
  import assert from "node:assert/strict";
  import { isBlocked } from "./guard.mjs";

  const blocked = [
    "git push origin main", "git push origin HEAD:dev", "git push origin HEAD:refs/heads/main",
    "git push --force origin feat/1-x", "git push -f", "git push origin +feat/1-x",
    "git push origin v1.0.0", "git push --tags", "cd x && git push origin dev",
    "gh pr review 4 --approve", "gh secret set X", "gh secret list",
    "gh api -X PUT repos/stefbisti/palimpsa/rulesets/1", "gh api -X PUT repos/stefbisti/palimpsa/pulls/4/merge",
    "gh api repos/stefbisti/palimpsa/pulls/4/reviews -f event=APPROVE", "gh api graphql -f query=x", "gh repo edit --visibility private",
    "gh workflow run release.yml", "gh release create v1.0.0",
    "tofu apply", "tofu -chdir=infra/tofu/envs/staging plan", "tofu destroy",
    "ansible-playbook site.yml", "wg-quick up palimpsa-staging", "ssh stefan@10.80.0.1",
  ];
  const allowed = [
    "git push -u origin feat/12-main-menu", "git push", "git log main..dev",
    "gh pr create --base dev", "gh pr view 4", "gh api repos/stefbisti/palimpsa",
    "tofu fmt -check", "tofu validate", "tofu -chdir=infra/tofu/envs/staging validate",
    "ansible-lint infra/ansible", 'git commit -m "docs: explain tofu apply"',
  ];
  for (const c of blocked) test(`blocks: ${c}`, () => assert.ok(isBlocked(c)));
  for (const c of allowed) test(`allows: ${c}`, () => assert.equal(isBlocked(c), null));
  ```

- [x] **Step 2: Run it.** `node --test .claude/hooks/`. Expected: FAIL, module not found.

- [x] **Step 3: Implement `guard.mjs`** with no dependencies. Split the command on `&&`, `||`, `;`, `|` and newlines outside quotes, then test each part's words. A push must name its branch (changed in #26): a bare `git push` would go to `dev` when that is checked out, and the branch rules only arrive in Task 12. Block every `gh api` call that writes: a method other than GET, any field or `--input` without an explicit GET, and `graphql`. This matters: GitHub would let Claude's token approve or merge the other founder's pull request, so these rules are what stops it (§14.5).

- [x] **Step 4: Write `.claude/settings.json`:** the hook, an `ask` rule for `gh pr merge` (§14.4 allows it only with a confirmation), and an allow list for `pnpm check`, `pnpm test`, `git status|diff|log|add|commit`, `gh pr view|create|list`, `gh issue *`, `tofu fmt`, `tofu validate`.

- [x] **Step 5: Write `docs/operations/claude-managed-settings.json`:** the same blocked commands as `permissions.deny` rules, plus `Read` denied for `~/.ssh/**`, `~/.config/wireguard/**` and `**/.env*`. Check the format against the current Claude Code settings documentation first. Signing still works, because git reads the key, not Claude.

- [x] **Step 6: Write `CLAUDE.md`**, under 150 lines: commands; the §7.9 layout in short form; the §14.2 rules; the §14.4 table copied exactly, with the paragraph on what counts as a confirmation; git rules (§12.1); how a workflow reaches GitHub; a table of skills; and "When a founder corrects you, add the rule here".

- [x] **Step 7: Write the other files.**
  - `LICENSE`: the official FSL-1.1-ALv2 text, copyright 2026 the Palimpsa authors.
  - `SECURITY.md`: report through GitHub's private vulnerability reporting. Abuse reports go to `contact@palimpsa.app`.
  - `CODEOWNERS`: `* @stefbisti @PARTNER`, then the same owners repeated for `/.github/`, `/infra/`, `/deploy/`, `/.claude/` and `/CLAUDE.md`.
  - `dependabot.yml`: weekly, target `dev`, for npm, docker (each Dockerfile folder and `deploy/`), github-actions, gomod (`/deploy/caddy`) and opentofu (each env folder). Minor and patch updates grouped, with a 3-day cooldown and the commit prefix `chore`.
  - Pull request template: What changed, Why, How it was tested, and a security checklist with one line per bullet of §9.3.
  - Labels are listed in `docs/operations/github-setup.md`: `feature`, `bug`, `security`, `infra`, `docs`, `founder`, `1.0`, `1.1`.

- [x] **Step 8: Verify.** `node --test .claude/hooks/` and `pnpm check` pass.

- [x] **Step 9: Commit** as `docs: add project rules and repository files` and `chore: block forbidden commands for Claude`.

- [ ] **Step 10: FOUNDER (each, on their own machine). Postponed to Task 14 on 2026-12-24,** because the file limits Claude in every project on the computer. Until then, the hook is the only layer. Read the managed settings file, then:

  ```bash
  sudo mkdir -p "/Library/Application Support/ClaudeCode"
  sudo cp docs/operations/claude-managed-settings.json "/Library/Application Support/ClaudeCode/managed-settings.json"
  sudo chown root:wheel "/Library/Application Support/ClaudeCode/managed-settings.json"
  sudo chmod 644 "/Library/Application Support/ClaudeCode/managed-settings.json"
  ```

  On Windows, copy it to `C:\Program Files\ClaudeCode\managed-settings.json` as administrator. Restart Claude Code and ask it to run `gh secret list`. It must be refused.

---

### Task 4: The endpoint pattern and `new-endpoint`

**Files:**
- Create: `apps/server/{package.json,tsconfig.json}`, `src/app.ts`, `src/collab.ts`, `src/platform/{config,logger,http,errors}.ts`, `src/modules/status/{index,routes}.ts`
- Create: `.claude/skills/new-endpoint/SKILL.md`
- Test: `apps/server/tests/{config,http,status,collab}.test.ts`

**Interfaces:**
- Consumes: `statusResponseSchema`.
- Produces:
  - `loadConfig(env: NodeJS.ProcessEnv): Config`, a Zod-checked object. Any variable `X` can come from `X_FILE`, a path to a Docker secret. Setting both is an error. Fields here: `NODE_ENV`, `PALIMPSA_DOMAIN`, `APP_VERSION` (default `dev`), `PORT`, `LOG_LEVEL`.
  - `createLogger(config: Config): Logger` (pino JSON).
  - `buildHttpServer(config: Config, deps: { logger: Logger; routes: FastifyPluginAsyncZod[] }): Promise<FastifyInstance>`.
  - `class AppError extends Error { constructor(statusCode: number, code: string, message: string) }`. Error body: `{ error: { code, message } }`.
  - `GET /api/v1/status` returns `StatusResponse`. `GET /healthz` returns 204, for Docker only.
  - `createCollabServer(config: Config, logger: Logger): http.Server`, with `GET /collab/health` returning 204 and everything else 404. Plan 2 replaces its insides with Hocuspocus.

- [x] **Step 1: Write the failing tests.** Names and assertions:
  - `config`: "reads a value from X_FILE and trims the newline"; "throws when X and X_FILE are both set"; "names the missing variable in the error, never a value".
  - `status`: "GET /api/v1/status returns ok and the version", body equal to `{ status: "ok", version: "test" }`.
  - `http`, using `app.inject`:
    - unknown route → 404 `{ error: { code: "not_found", message: "Not found" } }`;
    - a handler that throws `new Error("db password")` → 500, code `internal`, body doesn't contain `password`;
    - an unknown query field on `/api/v1/status` → 400, code `invalid_request`;
    - `POST` with `Origin: https://evil.example`, or with no `Origin` → 403, code `bad_origin`;
    - `POST` with `Origin: https://<PALIMPSA_DOMAIN>` reaches the handler;
    - request for host `nobody.<PALIMPSA_DOMAIN>` → 404 HTML, no `set-cookie`, and `/api/v1/status` on that host is also 404;
    - log lines never contain the values of `key`, `token`, `authorization` or `cookie`, tested with `/x?key=SECRET123`.
  - `collab`: "health is 204"; "a websocket upgrade is refused".

- [x] **Step 2: Run them.** `pnpm vitest run apps/server`. Expected: FAIL, modules missing.

- [x] **Step 3: Implement.** Use fastify, @fastify/helmet, @fastify/rate-limit (300 requests a minute per IP address; IPv6 grouped by /64) and fastify-type-provider-zod, which needs `@fastify/swagger` and `openapi-types` as peers. Trust `X-Forwarded-For` only from the `edge` network, `172.30.0.0/24` (Task 9). `NODE_ENV=production` refuses to start without `PALIMPSA_DOMAIN`. On SIGTERM each entry point stops accepting, finishes requests and exits within 10 seconds.

- [x] **Step 4: Run them again.** Expected: PASS. Then `pnpm check`.

- [x] **Step 5: Write the skill `new-endpoint`.** Frontmatter `name` and `description` ("Use when adding or changing an HTTP endpoint"). Body, under 60 lines: schema in `packages/shared` first, failing `inject` test, `routes.ts` in the module, register in `app.ts`, which errors to throw, rate limit choice, `pnpm check`. Link to `modules/status/routes.ts` as the reference and copy no code from it.

- [x] **Step 6: Commit** as `feat: add server with status endpoint` and `docs: add new-endpoint skill`.

---

### Task 5: The migration pattern and `new-migration`

**Files:**
- Create: `apps/server/drizzle.config.ts`, `src/db/{schema,client,roles}.ts`, `src/db/migrations/` (generated), `src/migrate.ts`, `tests/helpers/database.ts`
- Create: `.claude/skills/new-migration/SKILL.md`
- Test: `apps/server/tests/{migrate,roles}.test.ts`

**Interfaces:**
- Consumes: `loadConfig`.
- Produces:
  - Tables `setting` (`key` text primary key, `value` jsonb not null, `updated_at` timestamptz not null default now) and `backup_run` (`id` bigint identity, `kind` text checked in `full`, `incr`, `images`, `finished_at` timestamptz not null default now).
  - `type DbConnection = { host: string; port: number; database: string; user: string; password: string }`.
  - `createDb(connection: DbConnection): { db: Database; close(): Promise<void> }`.
  - `runMigrations(admin: DbConnection, passwords: Record<"app" | "collab" | "worker" | "migrate", string>): Promise<void>`, safe to run twice.
  - Database users `palimpsa_app`, `palimpsa_collab`, `palimpsa_worker`, `palimpsa_migrate`.
  - Config fields: `DATABASE_HOST`, `DATABASE_NAME` (`palimpsa`), `DATABASE_USER` and `DATABASE_PASSWORD`, passed to the driver as separate fields, never joined into a URL. `migrate.ts` also reads `DATABASE_ADMIN_PASSWORD`, `DB_APP_PASSWORD`, `DB_COLLAB_PASSWORD`, `DB_WORKER_PASSWORD` and `DB_MIGRATE_PASSWORD`. On servers, each password comes from its secret file through `_FILE`.
  - `startTestDatabase(): Promise<{ connectionFor(role: string): DbConnection; stop(): Promise<void> }>`, using the Testcontainers image `postgres:18.7-trixie`, with migrations applied.

- [x] **Step 1: Write the failing tests.**
  - "running migrations twice changes nothing";
  - "palimpsa_app can read and write `setting`" and "can't create a table" (SQLSTATE `42501`);
  - "palimpsa_collab can read `setting` and can't write it";
  - "palimpsa_worker can read `backup_run`";
  - "no service user is a superuser, can create roles or can create databases";
  - "palimpsa_app can add a pg-boss job but can't change the pg-boss schema".

- [x] **Step 2: Run them.** Expected: FAIL.

- [x] **Step 3: Implement.** `migrate.ts` runs in this order: create or update the four users as admin; connect as `palimpsa_migrate`; run Drizzle migrations; install pg-boss's schema and create its queues; grant rights. Grants live in `roles.ts` and run every time. Follow pg-boss's own "Runtime roles" document for its grants. Revoke `CREATE` on `public` from everyone. Passwords go into SQL through `format('%L')`, never string joining.

- [x] **Step 4: Run them again.** Expected: PASS. Then `pnpm check`.

- [x] **Step 5: Write the skill `new-migration`:** edit `schema.ts`, run `pnpm --filter server db:generate --name <what>`, read the SQL, add grants for each user that needs them, add a role test. Include the forward-only rule: add first, remove one release later, never edit a merged migration.

- [x] **Step 6: Commit** as `feat: add database schema, users and migrations` and `docs: add new-migration skill`.

---

### Task 6: The job pattern and `new-job`

**Files:**
- Create: `apps/server/src/worker.ts`, `src/platform/{queue,describe-error}.ts`, `src/modules/email/{index,send,templates}.ts`, `src/modules/health/{index,checks,measure,job}.ts`, `src/jobs.ts`
- Create: `.claude/skills/new-job/SKILL.md`
- Test: `apps/server/tests/{health,email,queue,worker}.test.ts`

**Interfaces:**
- Consumes: `createDb`, `startTestDatabase`, `Config`.
- Produces:
  - `defineJob<T>(options: { name: string; schema: z.ZodType<T>; cron?: string; handler(data: T, ctx: JobContext): Promise<void> }): Job<T>` and `enqueue<T>(boss: PgBoss, job: Job<T>, data: T, dedupe?: { dedupeKey: string; dedupeSeconds: number }): Promise<void>`. `JobContext = { db: Database; boss: PgBoss; config: Config; logger: Logger; jobId: string; signal: AbortSignal }`.
  - `jobs: Job<unknown>[]`, the one list that `worker.ts` and `migrate.ts` both read.
  - `evaluateHealth(input: HealthInput): HealthProblem[]`, a pure function. `HealthInput = { now: Date; diskUsedPercent: Record<string, number>; lastBackupAt: Date | null; oldestUnarchivedWalSeconds: number | null; oldestPendingJobSeconds: number | null; backupsExpected: boolean }`. `HealthProblem = { code: "disk" | "backup" | "wal" | "queue"; key: string; message: string }`.
  - `sendEmail` job with data `{ template: "health-alert"; to: string[]; problems: string[] }`.
  - Config: `EMAIL_MODE` (`log` or `brevo`), `BREVO_API_KEY`, `ALERT_EMAILS` (comma separated), `BACKUPS_EXPECTED` (boolean), `DISK_PATHS` (comma separated).

- [x] **Step 1: Write the failing tests for `evaluateHealth`.** Limits: disk over 80%; last full or incremental backup over 26 hours old; WAL waiting over 15 minutes; job waiting over 15 minutes.

  ```ts
  const now = new Date("2027-01-10T12:00:00Z");
  const healthy: HealthInput = {
    now, diskUsedPercent: { "/": 40 }, lastBackupAt: new Date("2027-01-10T02:00:00Z"),
    oldestUnarchivedWalSeconds: null, oldestPendingJobSeconds: null, backupsExpected: true,
  };
  const codes = (change: Partial<HealthInput>) =>
    evaluateHealth({ ...healthy, ...change }).map((p) => p.code);

  test("healthy is silent", () => expect(codes({})).toEqual([]));
  test("disk at 81%", () => expect(codes({ diskUsedPercent: { "/": 81 } })).toEqual(["disk"]));
  test("backup 27 hours old", () =>
    expect(codes({ lastBackupAt: new Date("2027-01-09T09:00:00Z") })).toEqual(["backup"]));
  test("no backup ever", () => expect(codes({ lastBackupAt: null })).toEqual(["backup"]));
  test("no backups expected locally", () =>
    expect(codes({ lastBackupAt: null, backupsExpected: false })).toEqual([]));
  test("WAL stuck for 16 minutes", () =>
    expect(codes({ oldestUnarchivedWalSeconds: 960 })).toEqual(["wal"]));
  ```

- [x] **Step 2: Write the failing integration tests.**
  - "an old backup queues exactly one email across three checks in a row", and one that lasts is repeated after 6 hours. A problem that was gone at one check and is back at the next is new, and so is a second disk (decided 2026-12-27);
  - "Brevo returning 500 makes the job retry, and 400 fails it at once", against a local HTTP server;
  - "the API key and recipient addresses never appear in the log";
  - "`EMAIL_MODE=log` sends nothing over the network";
  - "job data that doesn't match its schema fails without calling the handler".

- [x] **Step 3: Run them.** Expected: FAIL.

- [x] **Step 4: Implement.** The health job runs on cron `*/15 * * * *`. Services start pg-boss with `migrate: false`. Email goes to `https://api.brevo.com/v3/smtp/email` with `fetch`, from `no-reply@palimpsa.app`, as plain text, with a 10-second timeout and 5 tries with backoff. The worker answers `GET /healthz` on `PORT`, returning 503 when pg-boss has stopped.

- [x] **Step 5: Run them again.** Expected: PASS. Then `pnpm check`.

- [x] **Step 6: Write the skill `new-job`:** define it with `defineJob`, add it to `jobs`, make it safe to run twice, test the pure part apart from the database part.

- [x] **Step 7: Commit** as `feat: add worker with health checks and email` and `docs: add new-job skill`.

---

### Task 7: The screen pattern and `new-screen`

**Files:**
- Create: `apps/web/{package.json,tsconfig.json,vite.config.ts,index.html,components.json}`, `src/{main.tsx,router.tsx,styles.css}`, `src/routes/{about,not-found}.tsx`, `src/lib/api.ts`, `src/components/ui/button.tsx`
- Create: `.claude/skills/new-screen/SKILL.md`
- Test: `apps/web/tests/{about,api}.test.tsx`

**Interfaces:**
- Consumes: `statusResponseSchema`, `GET /api/v1/status`.
- Produces: `apiGet<T>(path: string, schema: z.ZodType<T>): Promise<T>`, which throws `ApiError { status: number; code: string }`. Routes `/about` and a not-found screen for everything else. `/` shows About until plan 2 puts the editor there.

- [x] **Step 1: Write the failing tests.** (jsdom and Testing Library, dev only.)
  - About shows the heading "Notes anyone can open. Pages you own." and the paragraph "Open Palimpsa and start writing. Share the name, and anyone can join instantly. When you want more, claim your own space and make it public." Both come from §1.
  - About shows `Version test` in the footer when the API answers, and still shows the page with no version when it fails.
  - `apiGet` throws when the body doesn't match the schema.
  - An unknown address shows "Not found".

- [x] **Step 2: Run them.** Expected: FAIL.

- [x] **Step 3: Implement** with React Router, TanStack Query, Tailwind and shadcn/ui's Button. Use the `impeccable` skill for the layout, kept to one plain page. No inline scripts or styles, because the security policy blocks them. No outside fonts. Vite's dev server passes `/api` to port 3000.

- [x] **Step 4: Verify.** Tests and `pnpm check` pass. `grep -c "<script>" apps/web/dist/index.html` prints `0`.

- [x] **Step 5: Write the skill `new-screen`:** one file per screen in `routes/`, data through `apiGet` and TanStack Query, loading, error and empty states, a phone-width check, and the new top-level route added to the reserved names (§4.3) once plan 2 creates that list.

- [x] **Step 6: Commit** as `feat: add web app with About screen` and `docs: add new-screen skill`.

---

### Task 8: Container images

**Files:**
- Create: `.dockerignore`, `apps/server/Dockerfile`, `apps/web/{Dockerfile,sws.toml}`
- Create: `deploy/caddy/{main.go,go.mod,go.sum,Dockerfile}`, `deploy/postgres/{Dockerfile,entrypoint-guard.sh,postgresql.conf}`
- Test: `deploy/tests/{images.test.sh,lint.test.sh,helpers.sh,Dockerfile}`. The last one only holds the versions of the tools, for Dependabot
- Modify: `apps/server/package.json`, `packages/shared/package.json` (`"files": ["dist"]`), `.github/dependabot.yml`

**Interfaces:**
- Produces: images `palimpsa-server` (commands `node dist/app.js`, `dist/collab.js`, `dist/worker.js`, `dist/migrate.js`), `palimpsa-web` (port 8080), `palimpsa-caddy` and `palimpsa-postgres`.
- Produces: `/palimpsa-data/.palimpsa-volume`, the marker file that must be on the data volume. Postgres refuses to start without it unless `PALIMPSA_ALLOW_UNMARKED_VOLUME=1`, which only the local setup uses. It also refuses when the marker is on another disk than `/var/lib/postgresql`.

- [x] **Step 1: Write the failing test script.** It builds all four, then checks:
  - `docker inspect` shows a non-root user for each;
  - `docker run --rm palimpsa-caddy caddy list-modules` includes `dns.providers.hetzner`;
  - `palimpsa-postgres` has `pgbackrest version` 2.60 or newer;
  - `palimpsa-postgres` with an empty volume and no marker exits non-zero, prints `data volume is not mounted`, and leaves the volume empty;
  - `palimpsa-web` returns `index.html` with status 200 for `/happy-quiet-cheetah`, and 404 for `/assets/missing.js`;
  - no image contains `.env`, `.git`, `tests/` or a `.ts` source file;
  - every image runs as non-root with a read-only root filesystem and no capabilities, and stops cleanly;
  - `lint.test.sh`, which it runs first: hadolint on every Dockerfile and ShellCheck on every shell script in the repository, so also the ones that later tasks add;
  - Trivy finds no fixable high or critical problem and no secret in the four images, and govulncheck finds nothing;
  - the images also build for `linux/amd64`, the servers' processor.

  All tools run from Docker images pinned by digest.

- [x] **Step 2: Run it.** `bash deploy/tests/images.test.sh`. Expected: FAIL, no Dockerfiles.

- [x] **Step 3: Implement.**
  - Server: multi-stage from `node:26.15.1-trixie-slim`, installed with `--frozen-lockfile`, production dependencies only (`pnpm deploy`).
  - Web: files served by static-web-server. Assets with a hash in the name get a one-year cache; `index.html` gets `no-cache`.
  - Caddy: a Go module importing Caddy v2.11.9's standard modules and `github.com/caddy-dns/hetzner/v2` v2.0.1. Final image from distroless static. It listens on 8080 and 8443 inside, so it needs no capability.
  - Postgres: `postgres:18.7-trixie` plus `pgbackrest` from the PostgreSQL apt repository, version pinned. PostgreSQL 18 images keep data in `/var/lib/postgresql/18/docker`; mount the volume at `/var/lib/postgresql`.

- [x] **Step 4: Run it again.** Expected: PASS. This includes govulncheck. To run only that: `docker build --target govulncheck --no-cache-filter govulncheck --output type=cacheonly deploy/caddy`.

- [x] **Step 5: Commit** as `build: add container images`.

---

### Task 9: The Compose stack, local setup, first end-to-end tests and `new-compose-service`

**Files:**
- Create: `deploy/{compose.yaml,compose.dev.yaml,compose.staging.yaml}`, `deploy/caddy/{Caddyfile,tls-internal.caddy,tls-names.caddy,tls-hetzner.caddy,auth-none.caddy,auth-staging.caddy}`, `deploy/scripts/dev-secrets.sh`
- Create: `e2e/{package.json,playwright.config.ts,tests/foundation.spec.ts}`, `.claude/skills/new-compose-service/SKILL.md`
- Test: `deploy/tests/compose.test.sh`

**Interfaces:**
- Consumes from Task 8:
  - `web` and `caddy` have no shell, `wget` or `curl`, so their health checks need a small program in the image;
  - with a read-only root filesystem, `postgres` needs `tmpfs` at `/run/postgresql` (uid and gid 999, mode 3775) and `/tmp`, and Caddy needs `persist_config off` or a writable `/config`;
  - `postgres` looks for the marker in `/palimpsa-data`: mount `${DATA_DIR}` there, read-only;
  - users: `app`, `collab`, `worker` and `migrate` 1000, `web` and `caddy` 65532, `postgres` 999. Folders on the data volume need these owners.
- Produces commands: `pnpm stack:up`, `pnpm stack:down`, `pnpm test:e2e`. The local address is `https://palimpsa.localhost:8443`.
- Produces environment variables read by `compose.yaml`: `PALIMPSA_DOMAIN`, `APP_VERSION`, `IMAGE_SERVER`, `IMAGE_WEB`, `IMAGE_CADDY`, `IMAGE_POSTGRES` (full references with digests on servers), `SECRETS_DIR`, `DATA_DIR`.
- Produces secret file names, also used by Tasks 14 and 17: `postgres_admin_password`, `db_app_password`, `db_collab_password`, `db_worker_password`, `db_migrate_password`, `hetzner_dns_token`, `brevo_api_key`, `alert_emails`, `sentry_dsn`, `backup_s3_key`, `backup_s3_secret`, `backup_cipher_pass`, `images_backup_s3_key`, `images_backup_s3_secret`, `staging_auth.caddy`. The last one only exists on staging. Unused ones are empty files locally.
- Produces networks. Docker prefers a non-internal network when two containers share several, so no two services that talk to each other may share an outgoing one:

  | Network | Members | Kind |
  | --- | --- | --- |
  | `front` (bridge `pal-front`, IPv6 on) | caddy | Published ports and Caddy's outgoing traffic |
  | `edge` (`172.30.0.0/24`) | caddy, web, app, collab | internal |
  | `data` | postgres, app, collab, worker, migrate | internal |
  | `egress-app` (bridge `pal-egress-app`) | app, worker | outgoing |
  | `egress-db` (bridge `pal-egress-db`) | postgres | outgoing, for backups |
- Fixed values: the Compose project is named `palimpsa`; Caddy's certificates persist in `${DATA_DIR}/caddy`; `USER_HOSTS` lists the hosts of the reading view: `*.palimpsa.localhost`, `*.palimpsa.app`, or on staging `nobody.staging.palimpsa.app, alice.staging.palimpsa.app, bob.staging.palimpsa.app`.

- [ ] **Step 1: Write the failing check on the configuration.** `compose.test.sh` runs `docker compose config --format json` for local, staging and production and asserts with `jq`, for every service: `read_only` true, `cap_drop` is `["ALL"]`, `security_opt` has `no-new-privileges:true`, memory and CPU limits set, a health check, `user` not root, the `journald` log driver on servers, so the 14-day limit in Task 15 covers container logs (`json-file`, 10 MB, 5 files locally, because Docker Desktop has no journald). Only `caddy` has `ports`, and only TCP. No environment value has a name ending in `PASSWORD`, `TOKEN` or `KEY`.

- [ ] **Step 2: Write the failing end-to-end tests.**

  ```ts
  import { expect, test } from "@playwright/test";

  test("About loads through the front door", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto("/about");
    await expect(page.getByRole("heading", { level: 1 }))
      .toHaveText("Notes anyone can open. Pages you own.");
    expect(errors).toEqual([]); // the security policy blocks nothing we need
  });

  test("headers are strict", async ({ request }) => {
    const h = (await request.get("/about")).headers();
    expect(h["content-security-policy"]).toContain("default-src 'self'");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["content-security-policy"]).toContain("require-trusted-types-for 'script'");
    expect(h["strict-transport-security"]).toBe("max-age=63072000; includeSubDomains; preload");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["cross-origin-opener-policy"]).toBe("same-origin");
    expect(h["server"]).toBeUndefined();
  });

  test("an unclaimed subdomain is a plain 404", async ({ page }) => {
    const r = await page.goto(userHost("nobody"));
    expect(r?.status()).toBe(404);
    expect(r?.headers()["set-cookie"]).toBeUndefined();
    expect(r?.headers()["x-content-type-options"]).toBe("nosniff");
    await expect(page.locator("#root")).toHaveCount(0); // not the React app
  });
  ```

  `userHost(name)` puts the name in front of the host in Playwright's `baseURL`, which comes from `E2E_BASE_URL` (default `https://palimpsa.localhost:8443`). `E2E_USER` and `E2E_PASSWORD` set HTTP credentials for staging.

  Add five more: `permissions-policy` turns off camera, microphone, geolocation and payment; two requests with different client addresses reach `app` as different addresses, over IPv4 and IPv6; `/api/v1/status` returns `ok`; `/collab/health` returns 204; `www.` redirects to the main host with 308 and keeps the path.

- [ ] **Step 3: Run both.** Expected: FAIL.

- [ ] **Step 4: Implement.**
  - Routing exactly as §7.2. Caddy imports one TLS snippet and one auth snippet, chosen by mounted file. Certificates come only from Let's Encrypt. Protocols `h1 h2`. `tls-names.caddy` (staging) uses ordinary challenges for the names in `USER_HOSTS` and needs no DNS key. `auth-staging.caddy` asks for a login everywhere except exactly `/api/v1/status`, which the uptime monitor needs. `tls-hetzner.caddy` (production) gets the wildcard. There, set `propagation_delay 60s` and `propagation_timeout -1`: Caddy's own propagation check talks to outside name servers on port 53, which the firewall in Task 15 blocks.
  - `migrate` is a one-off service in the profile `tools`. `stack:up` runs it before the services start.
  - Secret files on servers are mode 0444 inside a folder only root can open, because Compose mounts keep the host's owner and the containers aren't root.
  - The worker mounts an empty folder of the data volume read-only at `/probe/data`, so `DISK_PATHS=/,/probe/data` measures both disks without seeing any data.
  - `dev-secrets.sh` makes random local secrets in `deploy/.dev-secrets/`, which git ignores, and keeps ones that exist.
  - Postgres stops with a 60-second grace period. Every service has `restart: unless-stopped`.

- [ ] **Step 5: Run both again.** `pnpm stack:up && bash deploy/tests/compose.test.sh && pnpm test:e2e`. Expected: all pass.

- [ ] **Step 6: Test a restart.** Write a row to `setting`, run `docker compose restart`, wait for health, read it back. Then remove the volume marker and restart postgres without `PALIMPSA_ALLOW_UNMARKED_VOLUME`: it must stay down with `data volume is not mounted`. Add both to `compose.test.sh`.

- [ ] **Step 7: Write the skill `new-compose-service`:** the rules Step 1 checks, which network to join and why, where secrets come from, and the reminder that a new service needs a spec change.

- [ ] **Step 8: Commit** as `feat: run the whole stack with Docker Compose`, `test: add end-to-end tests` and `docs: add new-compose-service skill`.

---

### Task 10: Error reports with personal data removed

**Files:**
- Create: `apps/server/src/platform/sentry.ts`, `apps/web/src/lib/sentry.ts`, `packages/shared/src/scrub.ts`
- Test: `packages/shared/tests/scrub.test.ts`, `apps/server/tests/sentry.test.ts`

**Interfaces:**
- Produces: `scrubEvent<T extends object>(event: T): T` and `initSentry(config: { dsn: string | undefined; version: string; environment: string }): void`, which does nothing without a DSN. `app`, `worker` and the browser use it. `collab` doesn't: it has no internet access, and plan 2 makes it record failed saves in the database for the health job. The browser reads its DSN from `GET /api/v1/status`, which gains an optional field `sentryDsn?: string`; update `StatusResponse` and its tests.

- [ ] **Step 1: Write the failing tests.** `scrubEvent` removes `user.ip_address`, `user.email`, cookies, `authorization` and request bodies. It turns `https://x.palimpsa.app/a?key=abc&b=1` into `https://x.palimpsa.app/a?key=[removed]&b=1`, does the same for `token`, and replaces the token in `/invite/<token>`. It replaces email addresses inside messages with `[email]`. The server test points the SDK at a local HTTP server, throws an error containing `someone@example.com`, and checks the received body doesn't contain it.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** with `@sentry/node` and `@sentry/react`, `sendDefaultPii: false`, no tracing and no session replay. The browser's policy gets Sentry's EU ingest host in `connect-src` only when a DSN is set.
- [ ] **Step 4: Verify.** Tests, `pnpm check` and `pnpm test:e2e` pass.
- [ ] **Step 5: Commit** as `feat: report errors to Sentry without personal data`.

---

### Task 11: Backup and restore scripts, proven locally

**Files:**
- Create: `deploy/postgres/{pgbackrest.conf.tmpl,render-config.sh}`, `deploy/scripts/{backup.sh,backup-images.sh,restore.sh,verify-restore.sh}`, `docs/operations/restore.md`
- Test: `deploy/tests/backup.test.sh`

**Interfaces:**
- Produces:
  - `backup.sh full|incr` runs pgBackRest in the postgres container, then adds a `backup_run` row.
  - `restore.sh --target latest|<ISO timestamp> --into <empty folder>` refuses a folder that isn't empty, and always starts the copy with `archive_mode=off`, so a restored copy never writes into the live backups.
  - `verify-restore.sh <container>` prints `pass` or `fail: <reason>` as its last line and exits 0 or 1.
  - `backup-images.sh` copies the image bucket to `images/` in the backup bucket with rclone, running on the host as root, then adds a `backup_run` row of kind `images`.
- Repository settings: `BACKUP_REPO_TYPE` (`posix` locally, `s3` on servers), `BACKUP_S3_BUCKET`, `BACKUP_S3_ENDPOINT`, `BACKUP_S3_REGION`, `BACKUP_REPO_PATH`.

- [ ] **Step 1: Write the failing test** against the local stack with a `posix` repository:
  1. insert `setting` row `a`, take a full backup, insert `b`, take an incremental;
  2. insert `c`, note the time, wait 2 seconds, delete all three, force a WAL switch;
  3. restore to the noted time into an empty folder and start Postgres on it: `a`, `b` and `c` are there;
  4. restore `latest`: none are there;
  5. `verify-restore.sh` prints `pass`;
  6. restoring into a folder with a file in it fails and leaves the file alone;
  7. the repository contains no readable copy of a known string, so encryption is on.

- [ ] **Step 2: Run it.** Expected: FAIL.

- [ ] **Step 3: Implement.** pgBackRest settings: stanza `palimpsa`, `repo1-cipher-type=aes-256-cbc`, `repo1-retention-full-type=time`, `repo1-retention-full=30`, zstd compression, `archive-async=y`. Postgres: `archive_mode=on`, `archive_timeout=300`, so at most about five minutes of writing is at risk if the server is destroyed. `verify-restore.sh` checks that Postgres starts, `pg_amcheck` finds no damage, every migration in the image is recorded in the database, and the newest `backup_run` row is under 26 hours old.

- [ ] **Step 4: Run it again.** Expected: PASS.

- [ ] **Step 5: Write `docs/operations/restore.md`** for a tired founder at 3 am: numbered steps, exact commands, three cases: undo a mistake, lost server, and backups hidden by a stolen key (the data is still there; read it with pgBackRest's `--repo-target-time`). Task 18 tries the third once.

- [ ] **Step 6: Commit** as `feat: add encrypted backups with point-in-time restore`.

---

### Task 12: Continuous integration, `new-workflow` and branch rules

**Files:**
- Create: `.github/workflows/{ci,commits,scheduled}.yml`, `.github/actions/setup/action.yml`, `.claude/skills/new-workflow/SKILL.md`, `docs/operations/github-setup.md`

**Interfaces:**
- Produces check names, which the branch rules use exactly: `check`, `e2e`, `images`, `secrets`, `codeql`, `dependencies`, `workflows`, `caddy-module`, `infra`, `commits`.

- [ ] **Step 1: Write `ci.yml`** for `pull_request` and for pushes to `dev` and `main`. Top-level `permissions: {}`, and each job asks for what it needs. Every checkout uses `persist-credentials: false`. Get each action's hash with `gh api repos/OWNER/REPO/commits/TAG --jq .sha`.

  | Job | Does |
  | --- | --- |
  | `check` | `pnpm check` |
  | `e2e` | `pnpm stack:up`, `compose.test.sh`, `backup.test.sh`, Playwright, and from Task 17 `deploy.test.sh` and `resolve-build.test.sh`; uploads the trace on failure |
  | `images` | `images.test.sh`. It runs hadolint on every Dockerfile, ShellCheck on every shell script, and Trivy on each image: fails on fixable high or critical problems, and on any secret |
  | `secrets` | gitleaks over the pull request's commits |
  | `codeql` | JavaScript/TypeScript, Go and Actions |
  | `dependencies` | dependency review on pull requests, Trivy on files |
  | `workflows` | actionlint and zizmor |
  | `caddy-module` | govulncheck: `docker build --target govulncheck --no-cache-filter govulncheck --output type=cacheonly deploy/caddy` |
  | `infra` | `tofu fmt -check`, `tofu validate` with `-backend=false`, `tofu test`, ansible-lint. No secrets. Always runs, and skips its work when `infra/` is unchanged, because a required check that never starts blocks merging |

  Then write `commits.yml` with one job, `commits`: commitlint over the pull request's commits and its title, because the title becomes the commit message on `dev`. It has its own file so that it can also run on the `edited` event: a changed title is checked again without rerunning everything else. Pass the title through `env:`, never `${{ }}` inside `run:`, because anyone who opens a pull request can choose it.

- [ ] **Step 2: Write `scheduled.yml`:** weekly OpenSSF Scorecard and a weekly Trivy scan of the images in the registry. Trivy recognises nothing in the web image, so scan static-web-server's `Cargo.lock` too, as `images.test.sh` does. Task 17 adds the ZAP scan.

- [ ] **Step 3: Check locally.** `actionlint` and `zizmor .github/` report nothing.

- [ ] **Step 4: Write the skill `new-workflow`:** hash-pinned actions, minimum permissions, no `pull_request_target`, no `${{ }}` inside `run:` (pass values through `env:`), a `concurrency` group, a timeout on every job, and the FOUNDER PUSH steps.

- [ ] **Step 5: Commit** as `ci: check every pull request` and `docs: add new-workflow skill`. **FOUNDER PUSH.** Every job must be green on the pull request.

- [ ] **Step 6: FOUNDER (Stefan): set the repository rules.** Do this after the pull request merges, so GitHub knows the check names.

  1. **Settings → Actions → General:** require approval for all outside contributors; require actions to be pinned to a full-length commit SHA; Workflow permissions **Read repository contents**; untick "Allow GitHub Actions to create and approve pull requests".
  2. **Settings → Advanced Security:** turn on private vulnerability reporting, Dependabot alerts, secret scanning and push protection.
  3. **Settings → Rules → Rulesets → New branch ruleset.** Name `protected-branches`, Active, **bypass list empty**, targets `main` and `dev`. Tick:
     - Restrict deletions; Block force pushes; Require signed commits;
     - Require a pull request: 1 approval, dismiss stale approvals, require review from Code Owners, require approval of the most recent push, allowed merge methods **Merge** and **Squash**;
     - Require status checks: add the ten names above and set the source of each to **GitHub Actions**. Leave "Require branches to be up to date" unticked.

     Then add a second branch ruleset, `main-merge-commits-only`: Active, bypass list empty, target `main`. Tick Require a pull request, with **Merge** as the only allowed merge method. GitHub applies the strictest version of overlapping rules, so `main` refuses a squash while `dev` still accepts one.
  4. **New tag ruleset.** Name `release-tags-immutable`, Active, bypass list empty, target `v*`. Tick Restrict updates, Restrict deletions.
  5. **New tag ruleset.** Name `release-tags-create`, Active, target `v*`, bypass list **Repository admin**. Tick Restrict creations. On a personal repository only the owner is an admin, so Stefan creates the tags and the partner approves the deploys.
  6. **Issues → Labels:** create the labels in `docs/operations/github-setup.md`. **Projects → New project** → Board, name `Palimpsa`, linked to the repository.

- [ ] **Step 7: Verify the rules.** A founder, in their own Terminal, tries `git push git@github.com:stefbisti/palimpsa.git HEAD:dev` with an empty commit. GitHub must refuse. Claude opens a pull request with a failing test, confirms merging is blocked, and closes it. Then test the release rule: after the partner merges a pull request into `dev`, open one from `dev` to `main` as Stefan and see whether the partner can approve it. Check that its merge button offers only a merge commit, then close it. If GitHub refuses because the partner pushed last, the `release` skill must require that **whoever merged last into `dev` opens the release**.

- [ ] **Step 8: FOUNDER: decide on Claude's automatic review** (§12.3). Check how your plan bills it (§18). To turn it on, Stefan runs `/install-github-app` in their own Claude Code session with their full login, or follows the current Claude Code documentation. It isn't a required check.

---

### Task 13: OpenTofu

**Files:**
- Create: `infra/tofu/modules/environment/{main,variables,outputs}.tf`, `infra/tofu/modules/environment/cloud-init.yaml.tftpl`
- Create: `infra/tofu/envs/staging/{main,variables,outputs,backend,encryption}.tf`, `infra/tofu/envs/production/{main,dns,backup,variables,outputs,backend,encryption}.tf`, and a committed `.terraform.lock.hcl` in each
- Test: `infra/tofu/modules/environment/tests/environment.tftest.hcl`

**Interfaces:**
- Produces outputs `server_ipv4`, `server_ipv6`, `volume_device`.
- Produces variables, all from GitHub (Task 14): `hcloud_token`, `s3_access_key`, `s3_secret_key`, `state_passphrase`, `server_type`, `location`, `wireguard_server_private_key`, `wireguard_peers` (JSON: name → public key and address), `ansible_ssh_public_key`. Production adds `hcloud_dns_token`, `staging_ipv4`, `staging_ipv6`, `backup_s3_access_key`, `backup_s3_secret_key`, `backup_writer_principal`, `restore_reader_principal`, `images_backup_principal`, `brevo_dns_records` (JSON) and `mail_dns_records` (JSON).
- WireGuard: UDP 51820. Staging `10.80.0.0/24`, production `10.90.0.0/24`. Server `.1`, Stefan `.2`, partner `.3`, `deploy` `.10`, `infra` `.11`.

- [ ] **Step 1: Write the failing tests** with `tofu test` and mocked providers:
  - the firewall's inbound rules are exactly TCP 80, TCP 443 and UDP 51820;
  - `location` accepts only `nbg1`, `fsn1`, `hel1`;
  - `server_type` rejects ARM types (names starting with `cax`);
  - the volume has delete protection and `prevent_destroy`;
  - the image bucket is private.

- [ ] **Step 2: Run them.** `tofu -chdir=infra/tofu/modules/environment test`. Expected: FAIL.

- [ ] **Step 3: Implement the module:** server (Ubuntu 26.04, backups off, delete protection), primary IPv4 and IPv6 that survive a rebuild, firewall, a 20 GB ext4 volume, and the image bucket. Use the hcloud provider 1.72 and, for buckets, `aminueza/minio` 3.49, since the Hetzner provider can't manage them.
  - Cloud-init installs WireGuard and its peers, and creates the user `ansible`. SSH is reachable only through the tunnel, because Hetzner's firewall never opens port 22. This is how the first Ansible run gets in without public SSH.
  - Set `ignore_changes` on `user_data`. Otherwise a new WireGuard peer would rebuild the server. After the first boot, Ansible owns that file.

- [ ] **Step 4: Implement both environments.**
  - **State:** S3 backend, buckets `palimpsa-tofu-staging` and `palimpsa-tofu-prod`. Founders create them (Task 14); OpenTofu turns their versioning on. Production's backend uses the `tofu-backup` key, because its bucket is in `palimpsa-backup`. No lock file: Hetzner doesn't support conditional writes on versioned buckets. Only one workflow writes each state, and its `concurrency` group makes runs queue.
  - **Encryption:** `state` and `plan` blocks with `enforced = true`, PBKDF2 key from `state_passphrase`, AES-GCM.
  - **Staging:** bucket `palimpsa-images-staging`. No DNS.
  - **Production:** zone `palimpsa.app` through the DNS token, with A and AAAA for `@`, `*` and `www`; A and AAAA for `staging` and `*.staging` pointing at the staging server; MX and SPF for Porkbun forwarding plus Brevo; Brevo's DKIM records; DMARC `v=DMARC1; p=quarantine; rua=mailto:contact@palimpsa.app`; CAA `0 issue "letsencrypt.org"` and `0 issuewild "letsencrypt.org"`. Bucket `palimpsa-images-prod`.
  - **Backup bucket** `palimpsa-backups` in `hel1` while servers are in Germany. Object Lock in COMPLIANCE mode for 40 days. Old versions expire after 1 day under `pgbackrest/` and 30 days under `images/`; the lock always wins.
  - **Backup bucket policy:** the writer key may list, read, write, and delete without naming a version, which only adds a delete marker. The reader key may list and read (`s3:GetObject` and `s3:GetObjectVersion`; Hetzner needs both on versioned buckets). Neither may change the policy, the lock or the lifecycle.

- [ ] **Step 5: Verify.** `tofu fmt -check -recursive infra/tofu`, `tofu init -backend=false && tofu validate` in both environments, and `tofu test` all pass.

- [ ] **Step 6: Commit** as `feat: describe servers, DNS and buckets with OpenTofu`.

---

### Task 14: FOUNDER: Hetzner, WireGuard keys, services and GitHub environments

Do this together, in one sitting. **Never paste a secret into Claude, a chat or an issue.** Values go straight from the provider's page into GitHub, and those marked 🔑 also into both password managers.

- [x] **Step 1: Test the subdomain zone.** Done: Hetzner refused it. Keep the project `palimpsa-staging`. Don't add `palimpsa.app` to it.

- [ ] **Before anything else: each founder installs the managed settings file** (README, "Lock Claude's limits"), postponed from Task 3. No server or secret is created before `/status` shows it on both machines.

- [ ] **Step 2: Create the other projects:** `palimpsa-prod`, `palimpsa-dns`, `palimpsa-backup`. Save Hetzner's recovery codes 🔑. While you're there, start creating a server in `palimpsa-staging` to see whether `cx23` and `cx33` can be ordered in Nuremberg or Falkenstein, then cancel. Answer DECIDE row 2.

- [ ] **Step 3: Create the state buckets.** Object Storage → Create bucket, visibility **Private**: `palimpsa-tofu-staging` in `palimpsa-staging`, location Nuremberg; `palimpsa-tofu-prod` in `palimpsa-backup`, location Helsinki.

- [ ] **Step 4: Create API tokens and S3 keys.** In each project: Security → API tokens (Read & Write), or Security → S3 credentials.

  | Project | Create | Description |
  | --- | --- | --- |
  | `palimpsa-staging` | API token, S3 key | `tofu-staging`, `tofu-staging` |
  | `palimpsa-prod` | API token, S3 key | `tofu-prod`, `tofu-prod` |
  | `palimpsa-dns` | API token ×2 | `tofu-dns`, `caddy-prod` |
  | `palimpsa-dns` | S3 key ×3 | `backup-writer`, `restore-reader`, `images-backup` |
  | `palimpsa-backup` | API token, S3 key | `restore-test`, `tofu-backup` |

  The three narrow S3 keys belong in `palimpsa-dns` on purpose. That project has no buckets, so they start with access to nothing, and bucket policies grant only what they need.

- [ ] **Step 5: Create your own WireGuard keys.** Each founder, on their own machine. Install the WireGuard app, choose Add empty tunnel, and do it twice: `palimpsa-staging` and `palimpsa-prod`. The app makes the keys. Send Claude only the **public** keys, plus your Secretive (or Windows Hello) SSH **public** key from Task 1 and the username you want on the servers. This plan uses `stefan` as the example.

- [ ] **Step 6: Create the server, `deploy` and `infra` keys.** One founder, in their own Terminal, for each environment:

  ```bash
  mkdir -m 700 ~/palimpsa-keys && cd ~/palimpsa-keys
  for env in staging prod; do
    for who in server deploy infra; do
      wg genkey | tee "$env-$who.key" | wg pubkey > "$env-$who.pub"
    done
    ssh-keygen -q -t ed25519 -N "" -C "deploy-$env" -f "$env-deploy-ssh"
    ssh-keygen -q -t ed25519 -N "" -C "ansible-$env" -f "$env-ansible-ssh"
    for s in state-passphrase backup-cipher postgres-admin db-app db-collab db-worker db-migrate; do
      openssl rand -hex 32 | tr -d '\n' > "$env-$s.txt"
    done
  done
  ```

  `wg` comes from `brew install wireguard-tools`. Send Claude the `.pub` files; they're public. Delete the folder after Step 9, once the 🔑 values are in both password managers. Hand them to the other founder in person, by AirDrop or a USB stick you then wipe, never by chat or email.

- [ ] **Step 7: Create the service accounts.** Save recovery codes 🔑 and accept each data processing agreement.
  - **Brevo:** Senders, Domains → add `palimpsa.app` and send Claude the DNS records it shows (they're public). SMTP & API → API keys → `palimpsa-staging` and `palimpsa-prod`. New accounts reject unknown addresses: leave that on, and add each server's IPv4 under Security → Authorized IPs once it exists (Tasks 16 and 18).
  - **Sentry:** choose the **EU** data region when creating the organisation. One project, `palimpsa`. Copy its DSN.
  - **UptimeRobot:** an account only for now, registered with `contact@palimpsa.app`: the free plan alerts one address, and that one reaches both of you. Check that its free plan still allows commercial use (§18).

- [ ] **Step 8: Send Claude the current DNS records.** Porkbun → `palimpsa.app` → DNS. Copy the MX and TXT records. They're public, and Task 13 needs them so `contact@palimpsa.app` survives the move. While you're there, turn on two-factor login at Porkbun and save its recovery codes 🔑.

- [ ] **Step 9 (Stefan): Create the GitHub environments.** Only the repository owner can. Settings → Environments. For all of them, untick **Allow administrators to bypass configured protection rules**.

  | Environment | Deployment branches and tags | Protection |
  | --- | --- | --- |
  | `staging` | `dev`, `main` | none |
  | `infra-staging` | `dev` | none |
  | `production` | `main`, tag `v*` | Required reviewers: both founders; **Prevent self-review** |
  | `infra-production` | `main`, tag `v*` | Required reviewers: both founders; **Prevent self-review** |
  | `restore-test` | `main` | none |

  Then add the environment secrets. "Staging / prod" means one value for each side.

  | Environments | Secret | Value |
  | --- | --- | --- |
  | `infra-*` | `HCLOUD_TOKEN` | token `tofu-staging` / `tofu-prod` |
  | `infra-*` | `S3_ACCESS_KEY`, `S3_SECRET_KEY` | S3 key `tofu-staging` / `tofu-prod` |
  | `infra-*` | `STATE_PASSPHRASE` 🔑 | `*-state-passphrase.txt` |
  | `infra-*` | `WG_SERVER_PRIVATE_KEY` | `*-server.key` |
  | `infra-*` | `WG_CLIENT_PRIVATE_KEY` | `*-infra.key` |
  | `infra-*` | `ANSIBLE_SSH_KEY` | `*-ansible-ssh` |
  | `infra-production` | `HCLOUD_DNS_TOKEN` | token `tofu-dns` |
  | `infra-production` | `BACKUP_S3_ACCESS_KEY`, `BACKUP_S3_SECRET_KEY` | S3 key `tofu-backup` |
  | `infra-production` | `BACKUP_WRITER_PRINCIPAL`, `RESTORE_READER_PRINCIPAL`, `IMAGES_BACKUP_PRINCIPAL` | `p<palimpsa-dns project number>:<access key>`; the number is in the project's address in the console |
  | `staging`, `production` | `WG_CLIENT_PRIVATE_KEY` | `*-deploy.key` |
  | `staging`, `production` | `DEPLOY_SSH_KEY` | `*-deploy-ssh` |
  | `staging`, `production` | `POSTGRES_ADMIN_PASSWORD`, `DB_APP_PASSWORD`, `DB_COLLAB_PASSWORD`, `DB_WORKER_PASSWORD`, `DB_MIGRATE_PASSWORD` | the matching `.txt` files |
  | `production` | `HETZNER_DNS_TOKEN` | token `caddy-prod` |
  | `staging`, `production` | `BREVO_API_KEY`, `SENTRY_DSN` | from Step 7 |
  | `staging`, `production` | `ALERT_EMAILS` | both founders' addresses, comma separated |
  | `staging`, `production` | `BACKUP_CIPHER_PASS` 🔑 | `*-backup-cipher.txt` |
  | `staging`, `production` | `BACKUP_S3_KEY`, `BACKUP_S3_SECRET` | S3 key `tofu-staging` / `backup-writer` |
  | `production` | `IMAGES_BACKUP_S3_KEY`, `IMAGES_BACKUP_S3_SECRET` | S3 key `images-backup` |
  | `staging` | `STAGING_AUTH` | one line: a username, a space, and the output of `docker run --rm -it caddy:2 caddy hash-password` |
  | `staging` | `STAGING_USER`, `STAGING_PASSWORD` | the same username and the plain password, for the workflow's own checks |
  | `restore-test` | `HCLOUD_TOKEN` | token `restore-test` |
  | `restore-test` | `BACKUP_S3_KEY`, `BACKUP_S3_SECRET` | S3 key `restore-reader` |
  | `restore-test` | `BACKUP_CIPHER_PASS` | same as production |

  Add the environment **variables** (not secret). Claude prepares the JSON from the public keys and records you sent.

  | Environments | Variables |
  | --- | --- |
  | `infra-staging`, `infra-production` | `SERVER_TYPE`, `LOCATION`, `WG_PEERS`, `ANSIBLE_SSH_PUBLIC_KEY` |
  | `infra-production` | `BREVO_DNS_RECORDS`, `MAIL_DNS_RECORDS`, `STAGING_IPV4`, `STAGING_IPV6` (the last two after Task 16) |

- [ ] **Step 10: Claude verifies names only.** A founder sends a screenshot of each environment page. It shows names, never values. Claude compares it with the table.

---

### Task 15: Ansible

**Files:**
- Create: `infra/ansible/{ansible.cfg,requirements.yml,site.yml}`, `inventory/{staging,production}.yml`, `group_vars/{all,staging,production}.yml`
- Create roles: `infra/ansible/roles/{base,founders,wireguard,docker,firewall,data_volume,deploy_user,backup_timers}/`
- Test: `infra/ansible/tests/{run.sh,assert.yml}`

**Interfaces:**
- Consumes: the WireGuard addresses and `volume_device` from Task 13. Public keys (founders' SSH keys, `deploy` SSH keys, WireGuard keys) live in `group_vars/`, taken from the `.pub` files founders sent in Task 14.
- Produces on each server:
  - `/srv/palimpsa/data`, the mounted volume, mode 0755, with the marker file, an empty `probe/` folder, `postgres/` (owner 999) and `caddy/` (owner 65532). Renaming `postgres/` later would make PostgreSQL start a new, empty database: the marker only proves that the disk is there;
  - `/etc/palimpsa/secrets/`, mode 0700, root;
  - `/etc/palimpsa/environment` with `PALIMPSA_ENV`, `PALIMPSA_DOMAIN`, `USER_HOSTS`, `EMAIL_MODE=brevo`, `BACKUPS_EXPECTED=true`, `DISK_PATHS` and the `BACKUP_*` settings;
  - one login per founder, SSH key only, with passwordless `sudo`: every use of the key already needs Touch ID or Windows Hello;
  - the user `deploy`, whose key has `restrict,command="/usr/local/bin/palimpsa-deploy-entry"`. That small script checks `SSH_ORIGINAL_COMMAND` and runs `sudo /usr/local/sbin/palimpsa-deploy <version>`. The version travels as an argument because `sudo` clears the variable;
  - `/usr/local/sbin/palimpsa-deploy`, installed from `deploy/scripts/palimpsa-deploy` (Task 17; a stub that exits 1 until then);
  - systemd timers `palimpsa-backup-full` (Sunday 02:30 UTC), `palimpsa-backup-incr` (other days 02:30) and, in production, `palimpsa-backup-images` (daily 03:30).

- [ ] **Step 1: Write the failing test.** `run.sh` starts an Ubuntu 26.04 systemd container, applies the playbook twice and runs `assert.yml`. The second run must report `changed=0`. Assertions:
  - `sshd -T` shows `passwordauthentication no`, and `permitrootlogin no`; the host firewall accepts port 22 only on `wg0`. SSH listens on every address, so a slow tunnel at boot can't stop it from starting;
  - `sudo -l -U deploy` lists only `palimpsa-deploy`;
  - each founder can log in with their key and use `sudo`; nobody can log in with a password;
  - with the real rules loaded, test containers show that `app` reaches `postgres` and `caddy` reaches `app`; `caddy` can't reach `postgres`; nothing reaches `169.254.169.254` or a private range outside its own networks; the three outgoing bridges allow only TCP 443 out; `web` and `collab` reach nothing outside;
  - unattended upgrades reboot at 04:00 UTC when needed;
  - the marker file is written only to a mounted volume, never to the folder underneath it.

- [ ] **Step 2: Run it.** Expected: FAIL.

- [ ] **Step 3: Implement.** Use `devsec.hardening` 11.0.0 (OS and SSH roles), and Docker from Docker's own repository with `live-restore` on and `icc` off. Install cosign 3.1.7 and rclone (version pinned) by checksum. `backup-images.sh` reads its two keys from `/etc/palimpsa/secrets`. Journald keeps logs, containers included, for at most 14 days (`MaxRetentionSec=14day`) and 2 GB. The firewall rules match the bridges `pal-front`, `pal-egress-app` and `pal-egress-db`, in this order: accept established connections, accept traffic within the same bridge, drop the metadata address and private ranges, accept TCP 443, drop the rest. They live in the `DOCKER-USER` chain through a systemd unit that runs after Docker, including after a Docker restart. dev-sec turns IP forwarding off by default; turn it back on, because Docker needs it.

- [ ] **Step 4: Run it again.** Expected: PASS, and `ansible-lint` is clean. Add `run.sh` to CI's `infra` job (**FOUNDER PUSH**).

- [ ] **Step 5: Commit** as `feat: configure and harden servers with Ansible`.

---

### Task 16: The staging server

**Files:**
- Create: `.github/workflows/infra-staging.yml`, `.github/actions/wireguard/action.yml`, `docs/operations/infrastructure.md`

**Interfaces:**
- Produces: `deploy/environments/staging.json` and, in Task 18, `production.json`: `{ "endpoint", "wireguardPublicKey", "sshHostKey" }`. All three are public. The infra workflow prints them in its summary, reading the host key through the tunnel, and deploy jobs use them. Host key checking is never turned off.
- Produces: the action `wireguard`, with inputs `private-key`, `server-public-key`, `endpoint`, `address`. It brings the tunnel up, waits for a handshake and always takes it down.

- [ ] **Step 1: Write `infra-staging.yml`.** It runs by hand and on pushes to `dev` that change `infra/`, `deploy/scripts/palimpsa-deploy*`, `.github/actions/wireguard/` or this workflow. Environment `infra-staging`, concurrency group `infra-staging` without cancelling. Steps: `tofu init`, `plan` to a file, print a summary, `apply` that file, bring up WireGuard, run Ansible.
  - The summary comes from `tofu show -json` through `jq` and prints only resource addresses and actions. Send raw output to a file that is never uploaded.
  - Fail if the plan would delete or replace a server or volume, unless the manual input `allow_replace` is ticked.

- [ ] **Step 2: Check** with `actionlint` and `zizmor`. Commit as `ci: create and configure the staging server`. **FOUNDER PUSH.**

- [ ] **Step 3: FOUNDER: approve and merge.** This starts the first paid server. If the run says the server type is unavailable, change the variable `SERVER_TYPE` or `LOCATION` and run it again.

- [ ] **Step 4: FOUNDER (Stefan): point staging's name at the server.** Porkbun → `palimpsa.app` → DNS. Add A and AAAA records for the hosts `staging` and `*.staging` with the addresses from the workflow summary. Add the same addresses as `STAGING_IPV4` and `STAGING_IPV6` on `infra-production`, and the IPv4 to Brevo's authorized IPs. Claude opens a pull request that fills in `deploy/environments/staging.json`.

- [ ] **Step 5: FOUNDER: finish your WireGuard tunnel.** Add this to `palimpsa-staging` in the WireGuard app, with values from the workflow summary, and activate it:

  ```ini
  [Interface]
  Address = 10.80.0.2/32        # the partner uses 10.80.0.3/32

  [Peer]
  PublicKey = <staging server public key>
  Endpoint = <staging IPv4>:51820
  AllowedIPs = 10.80.0.1/32
  PersistentKeepalive = 25
  ```

- [ ] **Step 6: Claude verifies from outside.**

  Run: `dig +short staging.palimpsa.app A`
  Expected: the server's address

  Run: `nc -z -G 5 <staging IPv4> 22; echo $?`
  Expected: `1` (no public SSH)

---

### Task 17: Signed builds and staging deploys

**Files:**
- Create: `.github/workflows/staging.yml`, `deploy/bundle/Dockerfile`, `deploy/scripts/{palimpsa-deploy-entry,palimpsa-deploy,deploy.sh,resolve-build.sh}`, `docs/operations/{deploy,rollback}.md`
- Modify: `.github/workflows/scheduled.yml` (add ZAP), `infra/ansible/roles/deploy_user/` (install the real script)
- Test: `deploy/tests/{deploy,resolve-build}.test.sh`

**Interfaces:**
- Produces images in `ghcr.io/stefbisti/`: `palimpsa-server`, `-web`, `-caddy`, `-postgres` and `-bundle`, tagged with the full commit hash.
- The bundle is an image `FROM scratch` with the Compose files, Caddy files, scripts and `images.json`: `{ "commit": "<hash>", "images": { "server": "ghcr.io/…@sha256:…", "web": …, "caddy": …, "postgres": … } }`. The server needs no extra tool to fetch it.
- `palimpsa-deploy` is the server's fixed, trusted part. `palimpsa-deploy-entry` accepts only `^deploy ([0-9a-f]{40}|v[0-9]+\.[0-9]+\.[0-9]+)$`, and `palimpsa-deploy` checks its argument again. Staging accepts only hashes and production only `v` versions. It reads secrets as JSON on stdin and accepts exactly the names Task 9 lists for its environment: `staging_auth.caddy` exists only on staging; `hetzner_dns_token` and the two `images_backup_*` names only on production.
- `resolve-build.sh <commit>` prints the commit whose images belong to a release: the second parent when the merge has exactly the same files as it, otherwise the commit itself.

- [ ] **Step 1: Write the failing tests.** `deploy.test.sh` runs the scripts in an Ubuntu 26.04 container with a local registry and a cosign test key. Every case goes through real SSH and `sudo`, as the workflow does:
  - refuses `deploy main`, `deploy v1.0`, `deploy <hash>; id`, `deploy ../x`, an empty command, and a hash on production;
  - refuses an unsigned bundle, a bundle signed by another identity, and a good bundle that lists one unsigned image. In each case, nothing from the bundle runs and running containers keep their IDs;
  - refuses secrets JSON with an unknown name or a missing name, and names it without printing a value;
  - a failing migration exits non-zero, and the old `app` still answers with the old version;
  - a new version that never becomes healthy within 120 seconds exits non-zero and puts the old version back;
  - two deploys at once: the second waits for the lock.

  `resolve-build.test.sh` builds small git histories: a normal release gives the `dev` commit, a hotfix merge gives the merge commit, and a commit that isn't on `main` fails.

- [ ] **Step 2: Run them.** Expected: FAIL.

- [ ] **Step 3: Implement the server side.** Order: check the command; take the lock; pull the bundle and resolve its digest; `cosign verify` with issuer `https://token.actions.githubusercontent.com` and identity `^https://github\.com/stefbisti/palimpsa/\.github/workflows/staging\.yml@refs/heads/(dev|main)$`; unpack it; verify every image the same way; write secrets; run the bundle's `deploy.sh`. That script pulls, runs `migrate`, runs `docker compose up -d --wait`, creates the pgBackRest stanza if it's missing, points the link `/srv/palimpsa/current` at `/srv/palimpsa/releases/<commit>` and removes images older than the last three releases.

- [ ] **Step 4: Run the tests again.** Expected: PASS.

- [ ] **Step 5: Write `staging.yml`** for pushes to `dev` and `main`, and by hand with an optional `commit`:
  1. `build` works out the commit: the manual input `commit` if given, otherwise `resolve-build.sh` on `main`, otherwise the pushed commit. It outputs `commit` and `deploy`. If a signed bundle for that commit exists, it builds nothing, on either branch, so a tag never moves to new images. A manual `commit` must already have a signed bundle, or the run fails: nobody can use this input to build and sign unmerged code. Otherwise it builds all images, scans them with Trivy, pushes, attaches an SBOM and signs by digest with keyless cosign, then does the same for the bundle. Only this job gets `packages: write` and `id-token: write`.
     - `deploy` is `false` only for a normal release merge into `main`, because those images already ran on staging. `deploy` and `verify` are then skipped, and the run is green.
  2. `deploy`: environment `staging`; WireGuard and host key from `deploy/environments/staging.json`; `ssh deploy@10.80.0.1 "deploy <commit>"` with the secrets JSON on stdin, built by `jq` from environment variables. One deploy at a time.
  3. `verify`: poll `https://staging.palimpsa.app/api/v1/status` with the staging login until `version` equals the hash, then run the Playwright tests against staging.

- [ ] **Step 6: Add the weekly ZAP baseline scan** of staging to `scheduled.yml`. Scheduled workflows run from `dev`, which the `staging` environment allows.

- [ ] **Step 7: Commit** as `feat: verify signatures before every deploy` and `ci: build, sign and deploy to staging`. **FOUNDER PUSH**, then approve and merge.

- [ ] **Step 8: FOUNDER (Stefan): make the packages public.** The first run pushes the images, then fails at `deploy` because new packages start private. For each of the five: github.com/stefbisti?tab=packages → package → Package settings → Change visibility → **Public**. Check that the latest `infra-staging` run is green, because it installs the real deploy script. Then re-run the failed jobs.

- [ ] **Step 9: Verify staging.** The workflow is green. Claude confirms `curl -s -o /dev/null -w '%{http_code}' https://staging.palimpsa.app/about` prints `401`. A founder opens it in a browser, logs in and sees the About page.

- [ ] **Step 10: FOUNDER: check the staging server.** Connect the tunnel, then `ssh stefan@10.80.0.1`:

  ```bash
  sudo systemctl start palimpsa-backup-full && sudo journalctl -u palimpsa-backup-full -n 5
  sudo docker exec palimpsa-app-1 node -e "fetch('http://169.254.169.254/hetzner/v1/metadata',{signal:AbortSignal.timeout(3000)}).then(()=>console.log('REACHABLE'),()=>console.log('blocked'))"
  sudo reboot
  ```

  Expected: a finished backup, `blocked`, and staging back within two minutes. Log in again over the tunnel after the reboot. If you ever can't, use the Console button on the server's page at Hetzner. Staging backups go to `pgbackrest/` in `palimpsa-images-staging`, without Object Lock: the data is fake.

- [ ] **Step 11: Write the runbooks** `deploy.md` and `rollback.md`. To roll back staging, run `staging.yml` by hand with an older `commit`.

---

### Task 18: Production

**Files:**
- Create: `.github/workflows/{infra-production,release}.yml`, `.claude/skills/release/SKILL.md`, `deploy/scripts/check-object-lock.sh`
- Modify: `docs/operations/{infrastructure,deploy,rollback}.md`

**Interfaces:**
- Consumes: `resolve-build.sh`, `palimpsa-deploy`, the `wireguard` action.

- [ ] **Step 1: Write `infra-production.yml`** for pushes to `main` that change the paths listed in Task 16 (with this workflow's own file), and by hand. Job `plan` saves the plan file, which OpenTofu encrypts, as an artifact kept for one day, and writes the summary. Job `apply` downloads and applies exactly that file, then runs Ansible. Both use the environment `infra-production`, so a founder approves twice: once to let the plan read secrets, once to apply after reading the summary. It keeps the replace guard from Task 16.

- [ ] **Step 2: Write `release.yml`** for tags `v*`, and by hand with an old tag as the ref, which is how production rolls back:
  1. `prepare`, with no secrets: the tag must match `^v[0-9]+\.[0-9]+\.[0-9]+$` and its commit must be on `main`. Run `resolve-build.sh`. Fail unless the staging deployment of that commit succeeded. Verify the signatures, then add the version tag to the existing images. Nothing is rebuilt.
  2. `deploy`: environment `production`; the same steps as staging, with `deploy <tag>` to `10.90.0.1`.
  3. `verify`: `https://palimpsa.app/api/v1/status` returns the commit that ran on staging.
  4. `notes`: create the GitHub release with notes from the commit messages.

- [ ] **Step 3: Write the skill `release`:** confirm staging is green, list the pull requests merged since the last tag, propose the version, open the pull request from `dev` to `main` with the notes, then stop. A founder merges and tags. Include the hotfix path (§12.1) with its merge back into `dev`. Say each time that these pull requests need **Create a merge commit**, not a squash.

- [ ] **Step 4: Check** with `actionlint` and `zizmor`. Commit as `ci: release to production` and `docs: add release skill`. **FOUNDER PUSH**, approve, merge into `dev`.

- [ ] **Step 5: FOUNDER: first release into `main`.** Ask Claude to run the `release` skill for `v0.1.0`. One founder merges, the other approves both steps of `infra-production`. This starts production's monthly cost. Then finish the `palimpsa-prod` tunnel as in Task 16 Step 5, with `10.90.0.2/32` (partner `10.90.0.3/32`), `AllowedIPs = 10.90.0.1/32` and the values from the summary. Add the server's IPv4 to Brevo's authorized IPs. Claude fills in `deploy/environments/production.json` through `dev`, and a second release pull request takes it to `main` before the tag.

- [ ] **Step 6: FOUNDER (Stefan): move DNS the same day.**
  1. Compare the records in Hetzner (`palimpsa-dns` → DNS → `palimpsa.app`) with Porkbun's list. MX, SPF and the `staging` and `*.staging` records must be there.
  2. Porkbun → `palimpsa.app` → DNSSEC: remove any DS record. Leaving one breaks the domain after the move.
  3. Porkbun → Authoritative nameservers → replace them with the ones Hetzner shows.
  4. Claude checks `dig +short NS palimpsa.app @1.1.1.1` until it shows Hetzner, which can take a day.
  5. Send a mail to `contact@palimpsa.app` from outside. Both founders must receive it. If not, put Porkbun's name servers back.

- [ ] **Step 7: FOUNDER (Stefan): tag the release.** Repository → Releases → Draft a new release → new tag `v0.1.0`, target `main` → Publish. The partner approves `production`. If the release already exists, the `notes` job updates it.

- [ ] **Step 8: Verify.** Claude confirms:
  - `https://palimpsa.app/about` returns 200 and `https://nobody.palimpsa.app/` returns 404;
  - the certificate covers `*.palimpsa.app` and comes from Let's Encrypt. This is the wildcard's first real run, so also force one renewal and check it succeeds;
  - port 22 is closed.

- [ ] **Step 9: FOUNDER: prove Object Lock works with pgBackRest.** On the production server, over the tunnel:

  ```bash
  sudo systemctl start palimpsa-backup-full
  sudo docker exec palimpsa-postgres-1 pgbackrest --stanza=palimpsa check
  sudo docker exec palimpsa-postgres-1 pgbackrest --stanza=palimpsa info
  ```

  Expected: `check` finishes without errors and `info` shows `status: ok`. Then run `infra-production` by hand with the input `prove_object_lock`. It runs `check-object-lock.sh` with the `tofu-backup` key, which no bucket policy restricts, so only the lock can stop it. The script checks that a real backup file has COMPLIANCE retention of 39 to 41 days, uploads a small test object, tries to delete that exact version and expects a refusal. It prints `locked`. Wait 15 minutes after the bucket is created before the first backup, because Hetzner applies lock settings with a delay. If the backup or `check` fails because of the lock, stop and switch to WAL-G (§11.9).

  Then try the "hidden backups" case in `restore.md` once, with the test object.

- [ ] **Step 10: Test a rollback on staging.** Run `staging.yml` by hand with the previous `commit`, watch the version change back, then run it with the newest. Record the time in `rollback.md`. For production, write there: Actions → Release → Run workflow → pick the previous **tag** → the other founder approves.

---

### Task 19: The monthly restore test

**Files:**
- Create: `.github/workflows/restore-test.yml`, `deploy/scripts/restore-test-remote.sh`
- Modify: `.github/workflows/scheduled.yml`, `docs/operations/restore.md`

**Interfaces:**
- Consumes: `restore.sh`, `verify-restore.sh`, environment `restore-test`.

- [ ] **Step 1: Write the trigger.** Scheduled workflows run from `dev`, but this one needs secrets that only `main` may use. So `scheduled.yml` runs `gh workflow run restore-test.yml --ref main` on the 1st of each month at 05:00 UTC, with `actions: write` and no secrets.

- [ ] **Step 2: Write `restore-test.yml`** (`workflow_dispatch`, environment `restore-test`, 60-minute limit):
  1. Create a one-time SSH key and a server named `restore-test-<run id>` in `palimpsa-backup`. Hetzner's cheap types sell out, so try `cx23`, `cx33`, then `cpx22`, each in `hel1`, `fsn1` and `nbg1`.
  2. Its firewall allows SSH only from this runner's IP address. The spec's "no public SSH" covers permanent servers; this one lives for minutes. Set its SSH host key through cloud-init and check it when connecting.
  3. Send the read-only backup key and the cipher password over SSH stdin, never in cloud-init, where Hetzner would store them.
  4. The remote script verifies the image signature, restores `latest` and runs `verify-restore.sh`. All its output stays on the server. Only the last line comes back, and the workflow accepts only `pass` or `fail: ` followed by a reason from a fixed list.
  5. Always, even after a failure or cancellation: delete the server, firewall and key. Then delete any other `restore-test-*` server more than two hours old.
  6. Open a GitHub issue `Restore test <date>: pass` or `: fail`, assigned to both founders, and close it on a pass. GitHub emails both. This needs only `issues: write`, and no email key: Brevo would reject the runner's changing address. No issue on the 1st is itself a warning.

- [ ] **Step 3: Test the parsing locally** with a stubbed remote: a reply of `pass` passes; `fail: amcheck` fails; an empty reply, a timeout, or any other text counts as a failure and isn't printed. Add it to `check:test`.

- [ ] **Step 4: Commit** as `ci: restore the latest backup every month`. **FOUNDER PUSH**, merge into `dev`, then release `v0.1.1` with the steps from Task 18.

- [ ] **Step 5: FOUNDER: run it now.** Actions → Restore test → Run workflow → branch `main`. Expected: green, a "pass" issue emailed to both founders, and no server left in `palimpsa-backup`.

- [ ] **Step 6: FOUNDER (Stefan): prove it can fail.** Change `BACKUP_CIPHER_PASS` in `restore-test` to a wrong value and run it again. Expected: red, a "fail" issue, and no server left. Put the right value back from your password manager, which also proves that copy is good, and run it once more.

---

### Task 20: Image backups, monitoring and the final check

**Files:**
- Create: `docs/operations/{monitoring,incidents,founder-access,secret-rotation}.md`
- Modify: `infra/tofu/modules/environment/main.tf` (image bucket policy), `CLAUDE.md`

- [ ] **Step 1: Turn on the nightly image copy.** Give the principal `images-backup` read access to `palimpsa-images-prod`, and write access to `images/` in `palimpsa-backups`. Test `backup-images.sh` locally first, with two folders as rclone remotes: a new file is copied; a file deleted at the source gets deleted in the copy; an empty or unreachable source copies nothing, deletes nothing and exits 1 unless `ALLOW_EMPTY=1`. Until plan 5 adds images, production sets `ALLOW_EMPTY=1`. Plan 5 must remove it.

- [ ] **Step 2: Release it,** then **FOUNDER:** put a test file in `palimpsa-images-prod` through the Hetzner console, run `sudo systemctl start palimpsa-backup-images` on the server, and confirm it finishes without errors. Delete the test file.

- [ ] **Step 3: FOUNDER: set up monitoring.** UptimeRobot, every 5 minutes, alerts to `contact@palimpsa.app`: `https://palimpsa.app/about`, `https://palimpsa.app/api/v1/status`, `https://palimpsa.app/collab/health`, and `https://staging.palimpsa.app/api/v1/status`. The reading-page check waits for plan 4. Google Search Console → Add property → Domain → `palimpsa.app` → send Claude the TXT record, which goes into OpenTofu.

- [ ] **Step 4: FOUNDER: test the alerts.** On **staging**, run `sudo docker stop palimpsa-app-1`, wait for the UptimeRobot email, then `sudo docker start palimpsa-app-1`. For the health email, run `sudo docker exec palimpsa-postgres-1 psql -U postgres palimpsa -c "update backup_run set finished_at = now() - interval '2 days'"` and wait 15 minutes. One email arrives, not two in the next half hour. Then run a backup to clear it.

- [ ] **Step 5: Write the runbooks.** `incidents.md` (first ten minutes, who does what, how to rotate every secret), `founder-access.md` (tunnels, server login, lost laptop: which keys to remove and where), `secret-rotation.md` (yearly table), `monitoring.md` (every alert, what it means, what to do).

- [ ] **Step 6: Final check.** On a clean clone, following only the README: `pnpm install`, `pnpm check` (under five minutes), `pnpm stack:up`, `pnpm test:e2e`. All pass. Then confirm:
  - every skill in §14.3 exists and its reference file exists;
  - `CLAUDE.md` still matches the code;
  - both founders have opened both tunnels;
  - every 🔑 value is in both password managers;
  - The findings table at the top of this plan holds the answer to every DECIDE row.

- [ ] **Step 7: Commit** as `docs: add operations runbooks` and release `v0.1.2`.

---

## Left for later plans

| Item | Plan |
| --- | --- |
| Hocuspocus in `collab`, Tiptap, name rules, word lists, reserved names, ALTCHA | 2 |
| Better Auth, audit log, app-level rate limits | 3 |
| Reading view, its own security policy, uptime check on a reading page | 4 |
| Local S3 store that replaces MinIO, bucket access from `app`, removing `ALLOW_EMPTY` | 5 |
| Admin stats page, `abuse.md`, legal pages, privacy wording (finding 10, and no encryption at rest), `security.txt`, limiting outgoing traffic by name | 6 |

Notes from Task 4 (#25) for these plans:

- **Plan 2:** on shutdown, `platform/shutdown.ts` cuts every connection without an open request, websockets included. `collab`'s `close` must first save the documents and end its websockets, before the first sweep after 100 ms, or change how the sweep treats them.
- **Plan 4:** `platform/http.ts` answers every host except the main one with a plain 404. The reading view must open this up for `<username>.palimpsa.app`, and only for its own routes: the API stays a 404 there.
