# GitHub setup

What a founder sets up by hand on [stefbisti/palimpsa](https://github.com/stefbisti/palimpsa). Claude can't change these settings.

## Security reports

`SECURITY.md` sends people to private vulnerability reporting, so it must be on: Settings → Advanced Security → **Private vulnerability reporting** → Enable.

## Merging

Settings → General → Pull Requests: allow squash merging (default message **Pull request title**) and merge commits, not rebase merging. Tick **Automatically delete head branches**.

- Feature branches into `dev`: **squash**.
- `dev` into `main`, `hotfix/…` into `main`, and `main` back into `dev`: **merge commit**, never squash.

## Labels

| Label      | For                              |
| ---------- | -------------------------------- |
| `feature`  | New functionality                |
| `bug`      | Something isn't working          |
| `security` | Security work that can be public |
| `infra`    | Servers, CI, deploys, backups    |
| `docs`     | Documentation and rules          |
| `founder`  | Needs a founder, not Claude      |
| `1.0`      | Version 1.0                      |
| `1.1`      | Version 1.1                      |

Create a missing one under Issues → Labels → New label.
