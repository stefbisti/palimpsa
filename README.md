# Palimpsa

Notes anyone can open. Pages you own.

Palimpsa will be a web app for writing and sharing, at `palimpsa.app`. It's being built, and there is nothing to use yet.

- [Design spec](docs/superpowers/specs/2026-12-22-palimpsa-design.md): what it will be
- [Foundation plan](docs/superpowers/plans/2026-12-23-foundation.md): what is being built now
- [CLAUDE.md](CLAUDE.md): the rules of the project, for people and for Claude

## Set up

You need Git, Node 26 (26.13 or later), pnpm, gitleaks, the GitHub CLI and Docker.

### 1. Install the tools

**Mac**, with [Homebrew](https://brew.sh), in Terminal:

```bash
brew install git node pnpm gitleaks gh
brew install --cask docker-desktop
```

**Windows**, in PowerShell:

```powershell
winget install --exact --id Git.Git
winget install --exact --id OpenJS.NodeJS.LTS
winget install --exact --id pnpm.pnpm
winget install --exact --id Gitleaks.Gitleaks
winget install --exact --id GitHub.cli
winget install --exact --id Docker.DockerDesktop
```

Then close PowerShell and open **Git Bash** from the Start menu. It came with Git, and every command below works in it as on a Mac.

On both, open Docker Desktop once and finish its setup. It must be running whenever you run the tests, because they start a real PostgreSQL.

### 2. Get the code

```bash
git clone https://github.com/stefbisti/palimpsa.git
cd palimpsa
pnpm install
pnpm check
```

`pnpm install` also sets up the git hooks. `pnpm check` must end without errors.

If a tool isn't found, open a new terminal window. If `node --version` shows something older than 26.13, update it: `brew upgrade node`, or `winget upgrade --exact --id OpenJS.NodeJS.LTS`.

### 3. Sign your commits (founders)

GitHub refuses to merge unsigned commits. Your commit email is public, so use the private address GitHub gives you: Settings → Emails, ending in `@users.noreply.github.com`. In the `palimpsa` folder:

```bash
git config user.name "Your name"
git config user.email "YOUR-ADDRESS@users.noreply.github.com"
ssh-keygen -t ed25519 -f ~/.ssh/palimpsa_signing -N "" -C "palimpsa commit signing"
git config gpg.format ssh
git config user.signingkey ~/.ssh/palimpsa_signing.pub
git config commit.gpgsign true
cat ~/.ssh/palimpsa_signing.pub
```

Copy the printed line to GitHub → Settings → SSH and GPG keys → New SSH key → Key type **Signing Key**.

### 4. Set up Claude Code (founders)

1. Install it: `brew install --cask claude-code` on a Mac, `winget install --exact --id Anthropic.ClaudeCode` on Windows. `claude --version` must show 2.1.295 or later: older versions let commands through when the guard can't run.
2. Give it a limited GitHub token, never your full login: [foundation plan](docs/superpowers/plans/2026-12-23-foundation.md), Task 1, Step 6. The two founders' tokens differ.
3. Always start Claude Code in the `palimpsa` folder itself. In a subfolder such as `apps/web`, it doesn't load the project's guard, which refuses forbidden commands.
4. Install the plugin that our way of working builds on: type `/plugin` in Claude Code, search for `superpowers` and install it.
5. Ask Claude to run `gh secret list`. It must be refused.

### 5. Lock Claude's limits (founders, before Task 14)

**Not needed yet.** Until real servers and secrets exist, the project's guard is enough. This step repeats its limits in a file Claude can't edit.

1. Read [claude-managed-settings.json](docs/operations/claude-managed-settings.json). It applies to **every** project on your computer: nowhere can Claude push to `main` or `dev`, use `ssh`, publish releases, write through `gh api`, run Ansible or `tofu apply`, or read `.env` files.
2. Install it, from the `palimpsa` folder.

   **Mac**, in Terminal:

   ```bash
   sudo mkdir -p "/Library/Application Support/ClaudeCode"
   sudo cp docs/operations/claude-managed-settings.json "/Library/Application Support/ClaudeCode/managed-settings.json"
   sudo chown root:wheel "/Library/Application Support/ClaudeCode/managed-settings.json"
   sudo chmod 644 "/Library/Application Support/ClaudeCode/managed-settings.json"
   ```

   **Windows**, in PowerShell opened with **Run as administrator**, after `cd` to the `palimpsa` folder:

   ```powershell
   New-Item -ItemType Directory -Force "C:\Program Files\ClaudeCode"
   Copy-Item docs\operations\claude-managed-settings.json "C:\Program Files\ClaudeCode\managed-settings.json"
   ```

3. Restart Claude Code and run `/status`. The **Setting sources** line must include `Enterprise managed settings (file)`. If it doesn't, the file is in the wrong place.

Repeat steps 2 and 3 whenever that file changes.

## Every day

| Command       | Does                                          |
| ------------- | --------------------------------------------- |
| `pnpm check`  | Checks everything. Run it before every commit |
| `pnpm test`   | Runs the tests                                |
| `pnpm format` | Fixes formatting                              |

Work happens on a branch per issue, with a pull request into `dev`. The rules are in [CLAUDE.md](CLAUDE.md).

To have Claude do a task, start a new conversation in the `palimpsa` folder and type `/do-task` with its number, for example `/do-task 9`. One conversation per task: type `/clear` before the next one.

## Security

Found a vulnerability? Report it privately, as [SECURITY.md](SECURITY.md) explains.

## License

[FSL-1.1-ALv2](LICENSE): you may read, use and change the code, but not offer it as a competing service. Each version becomes Apache 2.0 two years after its release.
