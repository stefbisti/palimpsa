# Palimpsa brainstorm notes

Status: brainstorm in progress, not an approved design. Last updated 2026-12-21.

These notes record what is decided, so nothing gets lost before the full spec is written. Once everything is settled, they become the design doc in `docs/superpowers/specs/`.

Legend: **Decided** = agreed. **Claude's call** = Claude decided, open to change. **Open** = still to discuss.


## 1. What Palimpsa is

Palimpsa is a real product for real users, built by Stefan and a partner to earn money. It is a fresh start: nothing from the earlier project is carried over.

The sentence: "Open Palimpsa and start writing. Share the name, and anyone can join instantly. When you want more, claim your own space and make it public."

Short version: "Notes anyone can open. Pages you own."

The edge is the bridge between private and public: write without an account, turn a private page public with one switch, give it your own address, let others copy it. Private notes are where writing starts; sharing and publishing are the point.

How we decide what to build: a feature goes in only if it helps someone write, then share what they wrote when they choose. Everything else waits until after launch.

It is not a blogging app. It is for publishing anything, from a grocery list to a portfolio to a blog. Bloggers are the group most likely to pay.

Growth comes from the product itself (every shared note and public page shows Palimpsa to someone new), not from pre-selling or marketing.


## 2. Open notes

Open notes are for quick sharing. Anyone can open one and type, with no account.

- **Starting.** Opening `palimpsa.app` shows an empty page. When you type the first letter, the note gets a free random name, such as `palimpsa.app/happy-cheetah`, and the address changes to match. Nothing is created before that, so bots and passing visitors don't create notes.
- **Picking a name.** You can also go straight to any address, such as `palimpsa.app/groceries`. If no note has that name, you get an empty one.
- **Joining.** Share the name or the link. The homepage has a small box for typing a name.
- **Random names** have two words. When those run low, we add a third.
- **Editing.** Anyone can edit. There are no locks or passwords: open is open, and control comes with an account.
- **Content.** Text only: no images, no child pages.
- **No version history.** Open notes have no owner and are meant to be short-lived. To keep a note safe, copy it to your own space.
- **Expiry.** A note is deleted after 60 days with no visits, and its name becomes free again. Every note shows this. Only real visits count (a browser loading the editor), not bots or crawlers.
- **Report link** on every open note (EU Digital Services Act).
- **Limits.** Size and rate limits, so nobody can flood a note.


## 3. Personal spaces

### Address and accounts

- One account, one space. Your username is your address: `stefan.palimpsa.app`.
- Reserved names: `admin`, `login`, `support`, `api`, `mail`, `security`, `www` and similar.
- Blocked names: anything containing "palimpsa"; words like support, official, admin, help; lookalikes such as `paIimpsa`.
- Every page in a space has a small footer: "Made with Palimpsa · Report".

### Pages

- There are no folders, only pages (like Notion). A page holds Markdown text, images and child pages. Its place in the tree gives its address: `stefan.palimpsa.app/work/meeting`.
- Text is Markdown and formats as you type, including checklists and tables.
- Home is a page of its own. Top-level pages sit beside Home and inherit nothing from it.
- Every new top-level page starts private.
- Child pages follow their parent's sharing, unless set otherwise on purpose. Example: `journal` private, `journal/monday` shared. A stranger opening `/journal` gets "not found"; `/journal/monday` opens. The app warns that the address reveals the word "journal".
- The owner sees private pages marked with a lock. Visitors never see private pages in menus or lists.
- A private address shows the same "not found" page as one that doesn't exist.
- Renamed pages: the old address leads to the renamed page, until a new page takes that name. A real page always wins.

### Images

- Images allowed in personal spaces, not in open notes. No PDFs or other files at launch.
- Images are resized for the web on upload (about 300 KB each).
- Deleted images stay in a trash bin for 30 days.

### Sharing

| Who gets in          | Read            | Edit                           |
| -------------------- | --------------- | ------------------------------ |
| Only me              | Me              | Me                             |
| People I invite      | With an account | With an account                |
| Anyone with the link | No account      | With an account, if I allow it |
| Public on my site    | No account      | Only people I invite           |

Change requests with owner approval: after launch.

### Copy to my space

- Any page can be copied into your own space ("Copy to my space").
- The copy starts private, is yours, and never changes when the original does.
- It includes the subpages you're allowed to see. Its images count toward your storage.
- It credits the original if the original is public.
- On by default for public pages; the owner can turn it off. Works on open notes too.

### Look

- Your space has one style: accent colour, font, light or dark.
- Each page can have a cover image.
- Child pages can be listed by date (enough for a blog).
- No custom HTML, CSS or scripts, ever (they would allow fake login pages on Palimpsa addresses).
- Public pages are rendered on the server as clean, fast reading pages, not as the editor.


## 4. Everywhere

- Live editing on every page: people see each other's cursors; anonymous visitors get names like "Blue Otter".
- Version history for text on personal space pages, free. (Not on open notes.)
- Privacy: data encrypted on disk, staff access restricted and logged, the privacy policy says exactly that. No end-to-end encryption (it would break search, sharing and password recovery).
- Abuse reporting and takedowns (EU Digital Services Act): a monitored contact address, a takedown tool that works from a phone, written steps for urgent orders (terrorist content must come down within one hour of an order). Brand and bank names are blocked as usernames.
- **One domain, risk accepted.** Everything runs on `palimpsa.app`, including open notes and `name.palimpsa.app` spaces. The research warned that one phishing page could get the whole domain blocked (as happened to Notion); Stefan and partner accept that for now. Mitigations: login cookies subdomains can't read or overwrite (`__Host-` prefix), no user scripts, strict content security policy, sign-in to spaces through a one-time handoff from the main site, blocked names, fast takedowns. A later version may move to a new name with two domains (one for accounts, one for user content). palimpsa.com is an unrelated live product with the same name; Stefan and partner don't consider it a problem.
- Browser-based, works well on phones. No app-store apps at launch.
- English only.
- At launch: accounts, password reset, email verification, account deletion, data export, terms of service, privacy policy.


## 5. Pricing

- Rule: charge only for what costs money to run. Every feature is free, including `name.palimpsa.app`.
- Free: 100 MB per space (about 300 web-sized images). Can be raised later, never lowered. Version history doesn't count toward storage.
- When a space is full, new uploads stop. Nothing is deleted or hidden.
- One paid plan: at least 10 GB, your own domain (included from launch; certificates are automated by Caddy), and later emailing posts to subscribers (capped at about 1,000 subscribers).
- **Decided (Claude's call from research):** Price: €5 a month or €50 a year, VAT included. No lifetime plans.
- **Decided (Claude's call from research):** Payments: Stripe Managed Payments (handles VAT worldwide), once they confirm we qualify; Paddle as the fallback.
- **Decided (Claude's call from research):** No paid branding removal: it costs nothing to run, so it would break the rule.
- **Decided (Claude's call from research):** The pitch: "Every feature is free. Pay for your own domain and more room." Not "pay our costs".
- Reality check: €1,000 a month net needs about 300 payers, so 10,000–30,000 active accounts at 1–3% conversion.
- Most users will never pay, and that's fine.
Source: [market research](../research/2026-12-21-market-research.md).


## 6. Tech stack

- **Decided:** TypeScript everywhere. Code is written by Claude; Stefan and partner review.
- **Decided:** React for the editor, probably with shadcn.
- **Decided:** Docker Compose, several services, on the existing Hetzner server. Domain `palimpsa.app` already bought (DNS currently at Porkbun).
- **Claude's call:** PostgreSQL for data; Hetzner's S3-compatible storage for images.
- **Claude's call:** no Next.js (Vercel-centric, recent serious security holes). A small Node server instead.
- **Decided** (Claude's design, Stefan agreed): services split by how they run, not by feature:

| Service  | Job                                                 |
| -------- | --------------------------------------------------- |
| caddy    | The front door: HTTPS, subdomains, custom domains; routes requests. Changes rarely, so restarts never drop live editors |
| web      | Serves the built React files (editor, login, settings). Redeploys often without touching `caddy` |
| app      | API, plus server-rendered public pages              |
| collab   | Live editing over websockets (Yjs); kept separate so deploys of `app` don't disconnect editors |
| worker   | Image resizing, note expiry, emails                 |
| postgres | Data                                                |

`app`, `collab` and `worker` share one codebase with different entry points. The React app runs in the browser; `web` only delivers its files. Login (`palimpsa.app/login`) is a screen of the React app; it sends the credentials to `app`, which sets the login cookie.

Repo layout (Claude's call): `apps/web` (React), `apps/server` (`app`, `collab`, `worker` entry points), `packages/shared` (data schemas and types used by both).

- **Decided:** OpenTofu manages everything outside the app: server, firewall, image bucket, DNS. Changes only through a reviewed pull request.
- **Decided:** Hetzner Object Storage for images, in a private bucket. `app` checks permission, then hands out short-lived links.
- **Decided:** heavy focus on security; it gets its own section in the spec.
- **Decided:** the Claude-friendly rules: strict types from one schema, one repo with small files, one thorough way to do each thing (services, workflows, endpoints), well-established libraries only, `pnpm check` runs everything, tests first, local setup matches production, written rules in `CLAUDE.md` plus skills and hooks.

- **Decided (Claude's calls, delegated by Stefan and partner):** see section 7.
- **Open:** libraries, CI details, tests, backups, monitoring, email provider. Claude decides these in the spec.


## 7. Git, releases and roles

### Branches

- `main` holds the released app. Every change to it is a release.
- `dev` collects finished work. It is GitHub's **default branch**, so pull requests target it by default and "Closes #42" closes issues when merged.
- Feature branches come off `dev`, one per issue: `feat/42-open-notes`, `fix/57-login-redirect`. Atomic commits, each with a Conventional Commit message (`feat: add random note names`).
- Feature branches merge into `dev` with **rebase and merge**, which keeps every atomic commit in a straight line. (Replaces the earlier "squash" idea, which would have collapsed them.)
- No extra testing branch. Testing happens on a **staging server** instead (below).
- Urgent fixes: branch from `main`, pull request into `main`, release, then merge `main` back into `dev`.
- `main` and `dev` are protected: no direct pushes (Claude included), CI must pass, one approval required, no force pushes.
- Commits are signed (SSH signing). Dependabot targets `dev`.

### Staging and releases

- Every merge into `dev` builds the Docker images once and deploys them to a separate small Hetzner staging server (same OpenTofu code as production). Address: `staging.palimpsa.app`, closed to the public with a password. `staging` is a reserved username.
- A release is a pull request from `dev` into `main`, merged with a merge commit, then tagged `vMAJOR.MINOR.PATCH` (v1.0.0, v1.1.0). Release notes are generated from the commit messages.
- The tag deploys to production **the same images that ran on staging**: nothing is rebuilt between testing and release.
- The production deploy waits for a manual approval by one of the two (GitHub environment "production" with required reviewers).
- Every release can be rolled back by redeploying the previous tag. Database changes must be backward compatible for one release, so a rollback never breaks the database.

### Issues and reviews

- Work is planned as GitHub issues, with templates for features and bugs, labels, and a project board.
- Each issue is assigned to one of the two. The assignee works on it with Claude and opens the pull request.
- **The other person reviews and approves.** Nobody approves their own pull request. Claude's automatic review runs on every pull request as well.

### Who does what

- Releases: either of the two approves the production deploy.
- Abuse reports and alerts go to both phones. One person is on duty each week; the other covers when needed. Urgent removal orders must be handled within one hour.
- Legal texts (terms, privacy policy): Claude drafts, both approve; a lawyer check is recommended before taking payments.
- **Claude never:** merges pull requests, pushes to `main` or `dev`, approves deploys, runs `tofu apply`, touches production servers, data or secrets, spends money, publishes anything new, or changes legal texts on its own. Enforced by branch protection, Claude Code permission rules and hooks, and by keeping production credentials out of Claude's reach.

### Logging in

- Version 1.0: email and password (checked against known leaked passwords), email verification, password reset, optional two-factor login with an authenticator app.
- Version 1.1: passkeys and "Sign in with Google".
- Built on a well-established auth library, not hand-written.

### Versions

- **1.0, free:** open notes, accounts, personal spaces, pages, sharing, public pages, images, Copy to my space, version history, live editing, abuse tools, legal pages, account deletion and data export.
- **1.1, paid plan:** €5 a month or €50 a year, more storage, your own domain, passkeys, Google sign-in.
- **1.2:** emailing posts to subscribers.
- Later: change requests with approval, PDFs and other files, more than one space.
- Before 1.1: a legal entity to sell through (business form and tax registration), which only Stefan and partner can set up.

### Public repository

- The repo stays public: free branch protection, deploy approvals, Actions minutes, secret scanning and code scanning.
- No secrets in the repo, ever: gitleaks in CI and GitHub push protection.
- Outside contributors' workflows need approval before running; no risky workflow triggers.
- Security issues are reported privately (GitHub private vulnerability reporting), never as public issues. Abuse reports go through the app, not GitHub.
- **Open:** the licence (decides whether others may legally reuse the code).


## 8. Next steps

1. Decide the licence.
2. Claude writes the full spec in `docs/superpowers/specs/`, deciding libraries, CI, tests, security details, backups, monitoring and email provider. A fresh reviewer checks it.
3. Stefan and partner read and approve it.
4. Claude turns it into a step-by-step build plan.

Owed before launch: email forwarding for `contact@palimpsa.app` (no mail records exist on the domain yet).
