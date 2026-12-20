# Palimpsa brainstorm notes

Status: brainstorm in progress, not an approved design. Started 2026-12-20.

These notes record what we've decided so far, what Claude proposed, and what's still open, so we can pick up from here. Once everything is settled they become the design doc in `docs/superpowers/specs/`.

Legend: **Decided** = we agreed. **Proposal** = Claude's suggestion, not yet confirmed. **Open** = still to discuss.

---

## 1. What Palimpsa is

**Decided.** Palimpsa is a real product for real users, with the aim of making money from it eventually. It is not a DevOps showcase any more.

**Decided.** It has two spaces:

| Space | Address | Who can edit | What it's for |
| --- | --- | --- | --- |
| Open notes | `palimpsa.app/anything` | Anyone, no account | Quick sharing (paste a link on a page, the other person opens it); a live board people can watch |
| Personal space | `stef.palimpsa.app` (see section 5 for the address form) | The owner and people they trust | Private notes and folders; notes shared with chosen people; public pages, up to a blog to promote your own work |

The hook: no signup to start, then you claim your own space when you want privacy and control. That is also the natural free-to-paid path.

**Decided.** The professor case is handled by personal spaces. A professor who wants students to watch but not edit makes a page in their own account and sets it to read-only. Open notes stay fully open: there is no lock or password on them. The rule is simple: open is open, and control comes with an account.

**Deferred.** Turning this app into a template for future apps waits until the end. For now, every decision serves Palimpsa only.

## 2. What changes from the old spec

The old spec (a live shared-notes app built as a DevOps CV project) is inspiration only. Nothing is copied over without agreeing on it.

**Agreed:**

- **Infrastructure gets lighter at first.** Hardened containers, automated deploys and real backups stay, because losing users' data is the one unforgivable failure. These can wait until there are users: the full monitoring stack, weekly security scans, the chaos drill and the possible Kubernetes move.
- **Product basics become required:** password reset and email verification, account deletion and data export (GDPR), terms of service and a privacy policy. Payments come later, but the data model leaves room for plans and limits from day one.
- **Speed to real users matters more than completeness.** Users come first, the full DevOps polish later.
- **Still Docker-based**, as asked at the start.

## 3. Competitors

Full analysis, with tables and sources, in the shared doc: [Palimpsa competitor analysis](https://claude.ai/artifact/9RmRnsujQpFB93eTJjbyHN).

In short:

- **Nobody does both halves.** Dontpad, Rentry and Etherpad do open notes but look dated, mostly lack proper formatting, and have no accounts. Notion, Bear Blog and Obsidian do personal spaces and publishing, but strangers can't open a page and type.
- **The risk is building two average products.** Open notes must be as fast as Dontpad; public pages must read as well as Bear Blog.
- **Combine one idea from each app**, not whole feature sets:

| From | Idea for Palimpsa |
| --- | --- |
| Dontpad | The URL is the note; typing a name creates it, no buttons or popups |
| Google Docs | Live cursors with names; anonymous visitors get a playful name like "Blue Otter" |
| Rentry | Claiming a name is what an account is for |
| Notion | Roles per page (owner, editor, viewer) and one-click publishing |
| Bear Blog | Public pages render as a clean, fast reading page, not as the editor |
| Bear Blog, Notion Sites | Free basics; charge for custom domain, storage, analytics, themes |
| CryptPad, Dontpad | Unused open notes expire |

Leave out for now: Notion databases, Obsidian's local files and plugins, newsletters, developer-only features.

Prices in the analysis come mostly from third-party reviews and must be checked on the official pages before any pricing decision.

## 4. Proposals not yet confirmed

- **Open notes expire after a period with no visits** (for example 90 days). Frees names, limits spam, and fits quick sharing.
- **Version history** ("restore an earlier version"), because anyone can wipe an open note.
- **Public pages get a proper reading view**: clean type, fast loading, good link previews.
- **Safety from day one:** abuse reporting and takedowns (EU Digital Services Act), spam and rate limits, protection against vandalism.
- **Name policy:** reserved names (`admin`, `support`, `login`, `api`, `mail`, `security`, `www` and similar) can't be claimed; names that imitate Palimpsa are blocked; every user page shows "by @username".

## 5. Open questions

### 5.1 Address form for personal spaces (being discussed)

User pages on subdomains of the main domain can, in some setups, read or plant login cookies, or pose as Palimpsa for phishing. We rejected the separate-domain fix (github.com / github.io). The two remaining options:

- **A. Keep `stef.palimpsa.app` and make it safe on one domain** (as Substack does with `name.substack.com`):
  - users never run their own code: Palimpsa renders all content from its own templates, with no custom HTML or scripts and a strict content security policy;
  - locked login cookies (host-only cookies with the `__Host-` prefix): no subdomain can read or overwrite another's;
  - signing in to a personal space uses a one-time redirect handoff from the main site, not one cookie shared by every subdomain;
  - reserved and blocked names (section 4).

  Cost: more work up front (the login handoff and a wildcard certificate).
- **B. Paths instead of subdomains: `palimpsa.app/@stef`** (as Medium and TikTok do). One site, simpler, cookie and phishing problems mostly gone. Cost: loses the "my own address" feel; the `@` is needed to avoid clashing with open notes.

Claude's pick: **A**, because the personal subdomain is part of what makes Palimpsa different. B is the fallback.

### 5.2 Images and files in notes

Text only, or images and files too? Useful for quick sharing, but it's the biggest remaining decision for cost and safety: storage costs, malware, and illegal images on open pages that nobody owns.

### 5.3 Still to cover later

- What exactly is free and what is paid
- Editor features (rich text set, mobile experience)
- Limits for open notes (size, number of visitors, rate limits)
- Who on the team does what: code review, approving releases, handling alerts
- Architecture and technology choices (after the product questions are settled)
- The reusable template (at the end)

## 6. Next steps

1. Settle 5.1 and 5.2, then the rest of 5.3.
2. Claude lays out two or three ways to build it, with a recommendation.
3. Write the full design doc in `docs/superpowers/specs/`, with a reviewer check.
4. Once approved, turn it into a build plan.
