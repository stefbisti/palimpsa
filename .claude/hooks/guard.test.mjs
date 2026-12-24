import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { isBlocked } from "./guard.mjs";

// The plain spelling of every forbidden command. The managed settings file must deny these too.
const plain = [
  "git push origin main",
  "git push origin HEAD:dev",
  "git push origin HEAD:refs/heads/main",
  "git push --force origin feat/1-x",
  "git push -f",
  "git push origin +feat/1-x",
  "git push origin v1.0.0",
  "git push --tags",
  "cd x && git push origin dev",
  "gh pr review 4 --approve",
  "gh pr review 4 -a",
  "gh pr merge 4 --admin",
  "gh secret set X",
  "gh secret list",
  "gh variable set X",
  "gh api -X PUT repos/stefbisti/palimpsa/rulesets/1",
  "gh api -X PUT repos/stefbisti/palimpsa/pulls/4/merge",
  "gh api repos/stefbisti/palimpsa/pulls/4/reviews -f event=APPROVE",
  "gh api repos/stefbisti/palimpsa/pulls/4/reviews --input review.json",
  "gh api graphql -f query=x",
  "gh repo edit --visibility private",
  "gh workflow run release.yml",
  "gh release create v1.0.0",
  "gh release new v1.0.0",
  "gh variable remove X",
  "gh auth token",
  "tofu apply",
  "tofu -chdir=infra/tofu/envs/staging plan",
  "tofu destroy",
  "tofu init",
  "tofu init -upgrade",
  "tofu init -input=false",
  "tofu -chdir=infra/tofu/envs/staging init",
  "tofu -chdir=infra/tofu/envs/staging init -migrate-state",
  "terraform apply",
  "gh auth status --show-token",
  "gh auth status -t",
  "gh auth status --json hosts --show-token",
  "gh auth git-credential get",
  "git config alias.p push",
  "git config --global alias.p push",
  "tofu init --upgrade",
  "tofu -chdir=infra/tofu/envs/staging init --reconfigure",
  "rsync -a deploy/ stefan@10.80.0.1:/srv/palimpsa/",
  "rsync server:/srv/palimpsa/x .",
  "ssh-copy-id stefan@10.80.0.1",
  "ansible-playbook site.yml",
  "wg-quick up palimpsa-staging",
  "ssh stefan@10.80.0.1",
];

// The same commands in other spellings, which only the guard can catch.
const disguised = [
  // Pushes to main, dev or a release tag, and force pushes
  "git push -uf origin feat/1-x",
  "git push --force-with-lease",
  "git push origin tag v1.0.0",
  "git push origin HEAD:refs/tags/v1.0.0",
  "git push --follow-tags",
  "git push --mirror",
  "git push --all origin",
  "git push origin :main",
  "git push origin --delete dev",
  "git push -o ci.skip origin main",
  'git push origin "$BRANCH"',
  "git push origin 'refs/heads/*'",
  "git -C ../palimpsa push origin main",
  "git -c push.default=current push origin main",
  "git -c alias.p=push p origin main",
  // Pushes that don't say which branch changes. The managed settings leave these alone: they
  // cover every project on the computer, where a bare "git push" can be fine.
  "git push --recurse-submodules check origin",
  "git push -uo ci.skip origin",
  "git push --push-o ci.skip origin",
  "git push --receive-pack git-receive-pack origin",
  "git push --repo origin",
  "git push --repo=origin feat/1-x",
  "git push",
  "git push -u origin",
  "git push -o ci.skip origin",
  "git push 2>&1 | tail -5",
  "git push origin HEAD",
  "git push -u origin @",
  // git aliases
  "git config set alias.p push",
  "git config $(echo alias.p) push",
  "echo alias.p push | xargs git config",
  "git --config-env=alias.p=VAR p origin main",
  "git --config-env alias.p=VAR p origin main",
  // Ways to hide a command inside a longer one
  "command -p git push origin main",
  "command -- git push origin main",
  "exec -a x git push origin main",
  "exec git push origin main",
  "builtin command git push origin main",
  "git push &>/dev/null origin main",
  "git push &>>push.log origin main",
  "echo x &>/dev/null; git push origin main",
  "function p { git push origin main; }; p",
  "function p() { git push origin main; }; p",
  "coproc git push origin main",
  "coproc p { git push origin main; }",
  "find . -maxdepth 0 -exec true \\; -exec git push origin main \\;",
  "find . -exec echo {} + -execdir git push origin main \\;",
  "find . -exec gh pr review 4 {} \\;",
  "watch -n 60 'git push origin main'",
  "watch git push origin main",
  "npx -c 'git push origin main'",
  "npx --call='git push origin main'",
  "npx -yc 'git push origin main'",
  "env -iS 'git push origin main'",
  "env -uSSH_AGENT git push origin main",
  "npx -pc git push origin main",
  "pnpm exec git push origin main",
  "pnpm --filter web exec git push origin main",
  "pnpm git push origin main",
  "npm exec -c 'git push origin main'",
  "npm exec -- git push origin main",
  // xargs and $(...) can add the forbidden part
  "echo --approve | xargs gh pr review 4",
  "echo --approve | xargs -I{} gh pr review 4 {}",
  "echo '-X PUT' | xargs gh api repos/stefbisti/palimpsa/pulls/4/merge",
  "echo review 4 --approve | xargs gh pr",
  "echo review | xargs -I{} gh pr {} 4 --approve",
  "echo pr review 4 --approve | xargs gh",
  "echo list | xargs gh secret",
  "echo --show-token | xargs gh auth status",
  "echo push origin main | xargs git",
  "echo push | xargs -I{} git {} origin main",
  "git $(echo push) origin main",
  "gh pr review 4 $(echo --approve)",
  'gh pr review 4 "$(echo --approve)"',
  "gh pr review 4 --comment --body $(echo x --approve)",
  "echo x --approve | xargs gh pr review 4 --body",
  "echo stefan@10.80.0.1:x | xargs rsync x",
  "cd x; git push origin dev",
  "true | git push origin dev",
  "true & git push origin dev",
  "echo hi\ngit push origin dev",
  "git push \\\n  origin main",
  "git push 2>&1 origin main",
  "git push origin main > push.log",
  "(git push origin main)",
  "if true; then git push origin main; fi",
  'echo "$(git push origin main)"',
  "echo `git push origin main`",
  "GIT_TRACE=1 git push origin main",
  "sudo -u root git push origin main",
  "env A=1 git push origin main",
  "timeout 30 git push origin main",
  "echo main | xargs -n 1 git push origin main",
  "find . -name x -exec git push origin main \\;",
  "bash -c 'git push origin main'",
  "bash -lc 'git push origin main'",
  'eval "git push origin main"',
  "bash <<'EOF'\ngit push origin main\nEOF",
  "cat <<EOF\n$(gh secret list)\nEOF",
  "/usr/bin/git push origin main",
  '"C:\\Program Files\\Git\\bin\\git.exe" push origin main',
  "g'i't push origin main",
  // GitHub approvals, settings, secrets and releases
  "gh -R stefbisti/palimpsa pr review 4 --approve",
  "gh pr -R stefbisti/palimpsa review 4 --approve",
  "gh secret --repo stefbisti/palimpsa list",
  "gh pr --repo=stefbisti/palimpsa review 4 --approve",
  "gh pr -Rstefbisti/palimpsa review 4 --approve",
  "gh release --repo=stefbisti/palimpsa create v1.0.0",
  "gh api -iX DELETE repos/stefbisti/palimpsa",
  // Merges the confirmation prompt wouldn't recognise
  "gh -R stefbisti/palimpsa pr merge 4 --squash",
  "gh pr -R stefbisti/palimpsa merge 4",
  "/opt/homebrew/bin/gh pr merge 4",
  "bash -c 'gh pr merge 4'",
  "exec gh pr merge 4 --squash",
  "gh pr merge 4 --squash; exec gh pr merge 5 --squash",
  "'gh' pr merge 4 --squash",
  "gh pr merge 4 $(echo --admin)",
  // More ways to push
  "git push origin --tag",
  "git push origin {main,dev}",
  "echo main | xargs git push origin",
  "time -p git push origin main",
  "env -S 'git push origin main'",
  "git commit -m $'it\\'s'; git push origin main",
  "cmd //c git push origin main",
  "gh api -XPUT repos/stefbisti/palimpsa/rulesets/1",
  "gh api --method=DELETE repos/stefbisti/palimpsa",
  "gh api repos/stefbisti/palimpsa/pulls/4/reviews -fevent=APPROVE",
  "gh api -X GET graphql",
  "gh repo delete stefbisti/palimpsa",
  "gh auth login",
  "gh alias set ok 'pr review --approve'",
  // Infrastructure and servers
  "ansible all -m ping",
  "ansible-vault view secrets.yml",
  "scp x stefan@10.80.0.1:",
];

const allowed = [
  "git push -u origin feat/12-main-menu",
  "git push origin HEAD:feat/12-main-menu",
  "git push origin fix/dev",
  "git push -o ci.skip origin feat/12-main-menu",
  "git push origin feat/12-main-menu 2>&1 | tail -5",
  "git push origin feat/12-main-menu &>push.log",
  "git config user.signingkey",
  "git config --get-regexp alias",
  "git log main..dev",
  "git fetch origin main dev",
  "git stash push -m main",
  "gh pr create --base dev",
  'gh pr create --title "docs: explain gh pr review --approve"',
  "gh pr view 4",
  "gh pr review 4 --comment -b 'looks good'",
  "gh api repos/stefbisti/palimpsa",
  "gh api -X GET search/issues -f q=x",
  "gh api repos/stefbisti/palimpsa --jq .default_branch",
  "gh release list",
  "gh workflow view ci.yml",
  "gh auth status",
  "tofu fmt -check",
  "tofu validate",
  "tofu test",
  "tofu --version",
  "tofu providers lock",
  "gh auth status --active",
  "gh auth --help",
  "gh secret --help",
  'gh pr review 4 --comment --body "$(cat review.md)"',
  "gh pr review 4 --comment -b \"$(cat <<'EOF'\nlooks good\nEOF\n)\"",
  'gh pr merge 4 --squash --subject "$(cat title.txt)"',
  "gh pr merge 4 --squash",
  "GH_PAGER= gh pr merge 4 --squash",
  "git push origin vendor-update",
  "git ls-files | xargs -0 grep -l ssh",
  "git ls-files | xargs -I{} grep -n ansible {}",
  "git ls-files | xargs -n 1 grep ssh",
  "timeout -s KILL 30 grep ssh notes.md",
  "names=(ssh scp)",
  "command -v ssh",
  "command -v gh git",
  "find . -name '*.md' -exec grep -l ssh {} +",
  "watch -n 5 'gh pr checks 4'",
  "npx prettier --check .",
  "pnpm exec prettier --check .",
  "pnpm --filter server db:generate --name x",
  "npx -c 'prettier --check .'",
  "rsync -a dist/ backup/",
  "gh pr list --json number --jq '.[].number' | xargs -n 1 gh pr view",
  'gh pr create --title "$(cat title.txt)"',
  'gh api "repos/$(cat repo.txt)/pulls"',
  "tofu init -backend=false",
  "tofu -chdir=infra/tofu/envs/staging validate",
  "ansible-lint infra/ansible",
  "ls ~/.ssh # ssh is only a word here",
  "grep -r 'ssh ' docs",
  "ssh-keygen -l -f key.pub",
  'git commit -m "docs: explain tofu apply"',
  'git commit -m "docs: rules\n\ngit push origin main is refused"',
  "git commit -m \"$(cat <<'EOF'\ndocs: rules\n\ngit push origin main is refused\nEOF\n)\"",
  "cat > notes.md <<'EOF'\ntofu apply\n$(gh secret list)\nEOF",
  "",
];

for (const c of [...plain, ...disguised])
  test(`blocks: ${c}`, () => assert.ok(isBlocked(c)));
for (const c of allowed)
  test(`allows: ${c}`, () => assert.equal(isBlocked(c), null));

const powershellBlocked = [
  "git push origin main",
  "gh pr review 4 `\n  --approve",
  "gh pr review 4 `\r\n  --approve",
  "gh api repos/a/b/pulls/4/merge `\n  -X PUT",
  "gh api repos/a/b/pulls/$(4)/merge -X PUT",
  "$r = gh secret list",
  "$r=gh secret list",
  "$env:A = 1; git push origin main",
  "try { git push origin main } catch { }",
  "if ($?) {git push origin main}",
  'Write-Output "a`nb"; git push origin main',
  'Write-Output "$(gh secret list)"',
  "Write-Output 'it''s'; git push origin main",
  "C:\\Git\\bin\\git.exe push origin main",
  '& "C:\\Program Files\\Git\\bin\\git.exe" push origin main',
  "git push origin main 2>&1 | Out-Null",
  "git push 2>$null origin main",
  "GIT.EXE push origin main",
  "Invoke-Expression 'git push origin main'",
  "iex 'git push origin main'",
  "Start-Process ssh a@b",
  "Start-Process -NoNewWindow -Wait git -ArgumentList 'push','origin','main'",
  "Start-Process -NoNewWindow git 'push', 'origin', 'main'",
  "Start-Process git -ArgumentList @('push','origin','main')",
  "Start-Process gh -ArgumentList 'pr', 'review', '4', '-a'",
  "Start-Process -RSO out.txt git 'push origin main'",
  "Start-Process -ea Stop git 'push origin main'",
  "Start-Process pwsh '-EncodedCommand ZwBpAHQA'",
  "cmd /c start gh pr review 4 -a",
  "cmd /c start gh api -X PUT repos/a/b/pulls/4/merge",
  "cmd /c start git push -f origin main",
  "pwsh -Interactive -EncodedCommand ZwBpAHQA",
  "Start-Process -ArgumentList 'push origin main' -FilePath git",
  "Start-Process -WorkingDirectory C:\\x -FilePath:git -Args 'push origin main'",
  "Start-Process 'C:\\Program Files\\Git\\bin\\git.exe' 'push origin main'",
  "Start-Process -Wait pwsh '-Command git push origin main'",
  "cmd /c start /b git push origin main",
  'powershell "git push origin main"',
  "powershell -NoProfile -ExecutionPolicy Bypass git push origin main",
  "pwsh -NoProfile -c git push origin main",
  "powershell -EncodedCommand ZwBpAHQA",
  "powershell -NoProfile -enc ZwBpAHQA",
  "powershell -e ZwBpAHQA",
  "$r = gh pr merge 4 --squash",
  "Start-Process -FilePath git -ArgumentList 'push','origin','main'",
  "cmd /c git push origin main",
  "bash -c 'git push origin main'",
  "pwsh -Command git push origin main",
  "git push origin $branch",
];

const powershellAllowed = [
  "git push `\n  -u origin feat/3-x",
  "git push origin feat/3-x 2>&1 | Select-Object -Last 3",
  "git commit -m @'\ndocs: rules\n\ngit push origin main is refused\n'@",
  'git commit -m @"\ndocs: rules\n\ngit push origin main is refused\n"@',
  "$ports = @{ ssh = 1; wg = 2 }",
  "Get-Content C:\\Users\\a\\ssh",
  "Select-String ssh docs\\*.md # ssh is only a word here",
  "git stash drop stash@{0}",
  "gh pr merge 4 --squash",
  "Start-Process -Wait notepad ssh.md",
  "Start-Process https://palimpsa.app",
  "gh pr review 4 --comment --body (Get-Content -Raw review.md)",
  "powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1",
  "powershell -NoProfile Get-ChildItem",
  "Write-Output ${env:PATH}",
  "Write-Output 'unterminated",
];

for (const c of powershellBlocked)
  test(`blocks in PowerShell: ${c}`, () =>
    assert.ok(isBlocked(c, "powershell")));
for (const c of powershellAllowed)
  test(`allows in PowerShell: ${c}`, () =>
    assert.equal(isBlocked(c, "powershell"), null));

const guard = fileURLToPath(new URL("./guard.mjs", import.meta.url));
const runHook = (input) =>
  spawnSync(process.execPath, [guard], { input, encoding: "utf8" });
const bash = (command) =>
  JSON.stringify({ tool_name: "Bash", tool_input: { command } });

test("hook: reads commands from the PowerShell tool as PowerShell", () => {
  const command = "gh pr review 4 `\n  --approve";
  const input = { tool_name: "PowerShell", tool_input: { command } };
  assert.equal(runHook(JSON.stringify(input)).status, 2);
});

test("hook: a blocked command exits 2 with the reason on stderr", () => {
  const result = runHook(bash("tofu apply"));
  assert.equal(result.status, 2);
  assert.match(result.stderr, /OpenTofu/);
});

test("hook: commands from the Monitor tool are checked too", () => {
  const input = { tool_name: "Monitor", tool_input: { command: "tofu apply" } };
  assert.equal(runHook(JSON.stringify(input)).status, 2);
});

test("hook: an allowed command exits 0 and says nothing", () => {
  const result = runHook(bash("git status"));
  assert.equal(result.status, 0);
  assert.equal(result.stderr, "");
});

test("hook: input it can't read is blocked, not let through", () => {
  assert.equal(runHook("not json").status, 2);
  assert.equal(runHook("{}").status, 2);
});

const project = JSON.parse(
  readFileSync(new URL("../settings.json", import.meta.url), "utf8"),
);
const managed = JSON.parse(
  readFileSync(
    new URL(
      "../../docs/operations/claude-managed-settings.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

/**
 * Claude Code's matching: * is any text, a lone trailing " *" also matches nothing, and a
 * trailing ":*" is another way to write " *".
 */
function matches(rule, command) {
  const pattern = rule.replace(/:\*$/, " *");
  if (pattern.indexOf("*") === pattern.length - 1 && pattern.endsWith(" *"))
    if (command === pattern.slice(0, -2)) return true;
  return new RegExp(
    `^${pattern
      .split("*")
      .map((part) => RegExp.escape(part))
      .join("[^]*")}$`,
  ).test(command);
}

for (const tool of ["Bash", "PowerShell"]) {
  const patterns = managed.permissions.deny
    .filter((rule) => rule.startsWith(`${tool}(`))
    .map((rule) => rule.slice(tool.length + 1, -1));
  const denied = (command) =>
    command.split(" && ").some((c) => patterns.some((p) => matches(p, c)));

  for (const c of plain)
    test(`managed settings deny in ${tool}: ${c}`, () => assert.ok(denied(c)));
  for (const c of allowed) {
    // The rules can't tell a GET with fields from a write, so they refuse both.
    if (c.startsWith("gh api -X GET")) continue;
    test(`managed settings leave alone in ${tool}: ${c}`, () =>
      assert.ok(!denied(c)));
  }
}

for (const [name, settings] of Object.entries({ project, managed }))
  for (const tool of ["Bash", "PowerShell"])
    for (const c of ["gh pr merge 4 --squash", "gh issue delete 5 --yes"])
      test(`${name} settings ask first in ${tool}: ${c}`, () =>
        assert.ok(
          settings.permissions.ask.some(
            (r) =>
              r.startsWith(`${tool}(`) &&
              matches(r.slice(tool.length + 1, -1), c),
          ),
        ));
