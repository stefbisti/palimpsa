// Stops Claude from running the commands CLAUDE.md forbids ("Never, even if asked").
//
// This is a second layer, not a wall: it reads the text of a command, so a script file, a
// variable or text piped into a shell can still hide one. The limited GitHub token, the branch
// rules and the managed settings file (docs/operations/claude-managed-settings.json) are the
// other layers.
//
// It has no dependencies, so it works before `pnpm install`, on Mac and Windows.

import { parseBash } from "./parse-bash.mjs";
import { parsePowerShell } from "./parse-powershell.mjs";
import { readPowerShell } from "./read-powershell.mjs";

/**
 * @param {string} command A command line.
 * @param {"bash" | "powershell"} shell The shell that will run it.
 * @returns {string | null} Why it's blocked, or null when it's allowed.
 */
export function isBlocked(command, shell = "bash") {
  return checkLine(command, { shell, nested: false });
}

/** Claude Code asks the founder to confirm a merge that's written like this. */
const PLAIN_MERGE = /^\s*(?:[A-Za-z_]\w*=\S*\s+)*gh pr merge(?=\s|$)/;

function checkLine(line, context) {
  const parse = context.shell === "powershell" ? parsePowerShell : parseBash;
  const commands = parse(line);
  const merges = commands.filter(({ words }) => words.includes("merge"));
  const isPlainMerge =
    !context.nested && PLAIN_MERGE.test(line) && merges.length === 1;
  for (const { words, input } of commands) {
    const reason = checkCommand(words, input, { ...context, isPlainMerge });
    if (reason) return reason;
  }
  return null;
}

// --- Rules -----------------------------------------------------------------------------------

const PROTECTED = "main and dev only change through pull requests";
const WRITE_OUT = "write the branch name out, so it's clear what is pushed";
const TAGS = "only founders push tags, because a tag deploys to production";
const SERVERS = "only founders log in to servers";
const ANSIBLE = "only founders run Ansible";
const GIT_ALIAS = "a git alias can hide a forbidden command";
const HIDDEN =
  "write the command out: xargs, find and $(…) hide what it really does";

const SHELLS = new Set(["sh", "bash", "zsh", "dash", "ksh", "fish"]);
const POWERSHELLS = new Set(["powershell", "pwsh"]);
const KEYWORDS = new Set("if then elif else while until do ! {".split(" "));

// Programs that run the command in their arguments, with the short options that take a value.
const WRAPPERS = {
  command: "",
  builtin: "",
  exec: "a",
  sudo: "ugpCrtTUD",
  doas: "uC",
  env: "uCP",
  nohup: "",
  nice: "n",
  time: "of",
  timeout: "sk",
  stdbuf: "ioe",
  xargs: "nPILsEdaJRS",
  setsid: "",
  caffeinate: "tw",
  watch: "nq",
  npx: "p",
};
const WRAPPER_LONG_OPTIONS =
  /^--(user|group|unset|chdir|adjustment|signal|kill-after|max-args|max-procs|max-chars|delimiter|arg-file|interval|equexit|package)$/;

const RULES = {
  git: checkGit,
  gh: checkGh,
  tofu: checkTofu,
  terraform: checkTofu,
  ansible: () => ANSIBLE,
  "ansible-playbook": () => ANSIBLE,
  "ansible-pull": () => ANSIBLE,
  "ansible-console": () => ANSIBLE,
  "ansible-vault": () => ANSIBLE,
  ssh: () => SERVERS,
  "ssh-copy-id": () => SERVERS,
  rsync: checkRsync,
  scp: () => SERVERS,
  sftp: () => SERVERS,
  mosh: () => SERVERS,
  wg: () => SERVERS,
  "wg-quick": () => SERVERS,
};

/** @returns {string | null} */
function checkCommand(words, input, context) {
  const i = findProgram(words);
  if (i >= words.length) return null;

  const program = programName(words[i]);
  const args = words.slice(i + 1);
  const run = (line, shell = context.shell) =>
    checkLine(line, { shell, nested: true });

  if (/^(eval|iex|invoke-expression)$/.test(program))
    return run(args.join(" "));
  if (SHELLS.has(program)) {
    const flag = args.findIndex((a) => /^-[a-z]*c[a-z]*$/i.test(a));
    return run(flag === -1 ? input : (args[flag + 1] ?? ""), "bash");
  }
  if (POWERSHELLS.has(program)) {
    const { line, isEncoded } = readPowerShell(args, input);
    if (isEncoded) return "an encoded command can't be checked";
    return run(line, "powershell");
  }
  if (program === "cmd") {
    const flag = args.findIndex((a) => /^\/+[ck]$/i.test(a));
    return flag === -1 ? null : run(args.slice(flag + 1).join(" "));
  }
  if (/^(start-process|saps|start)$/.test(program)) return checkStart(args);
  if (/^(npm|pnpm|yarn)$/.test(program))
    return checkPackageManager(args, context);
  if (Object.hasOwn(WRAPPERS, program))
    return checkWrapped(program, args, context);
  if (program === "find") return checkFind(args, context);
  return Object.hasOwn(RULES, program) ? RULES[program](args, context) : null;
}

/** Skips what can stand before a program: "if", "A=1", "function name {". */
function findProgram(words) {
  let i = 0;
  while (i < words.length) {
    if (words[i] === "function") i += 2;
    else if (words[i] === "coproc") i += KEYWORDS.has(words[i + 2]) ? 2 : 1;
    else if (KEYWORDS.has(words[i]) || isAssignment(words[i])) i++;
    else break;
  }
  return i;
}

/**
 * Start-Process has many options, in any order and spelling. Nobody needs it
 * for these programs, so naming one is enough to refuse it.
 */
function checkStart(args) {
  const names = args
    .flatMap((a) => a.split(/[\s,;:'"()]+/))
    .map((a) => programName(a));
  const isChecked = names.some(
    (n) =>
      Object.hasOwn(RULES, n) ||
      SHELLS.has(n) ||
      POWERSHELLS.has(n) ||
      n === "cmd",
  );
  return isChecked ? "run it directly, without Start-Process" : null;
}

/** "pnpm exec git …", and "pnpm git …" does the same. */
function checkPackageManager(args, context) {
  const exec = args.findIndex((a) => /^(exec|x|dlx)$/.test(a));
  if (exec !== -1) return checkWrapped("npx", args.slice(exec + 1), context);
  const first = args.findIndex((a) => !a.startsWith("-"));
  return first === -1 ? null : checkNested(args.slice(first), context);
}

/** find can run several commands, each up to its ";" or "+". */
function checkFind(args, context) {
  for (const [i, arg] of args.entries()) {
    if (!/^-(exec|ok)(dir)?$/.test(arg)) continue;
    const rest = args.slice(i + 1);
    const end = rest.findIndex(
      (a, j) => a === ";" || (a === "+" && rest[j - 1] === "{}"),
    );
    const command = end === -1 ? rest : rest.slice(0, end);
    // {} becomes a file name that can't be seen here.
    const reason = checkNested(
      command.map((a) => (a === "{}" ? "\0" : a)),
      context,
    );
    if (reason) return reason;
  }
  return null;
}

function checkNested(words, context) {
  return checkCommand(words, "", { ...context, nested: true });
}

/** Skips the wrapper's own options, then checks the command it runs. */
function checkWrapped(program, args, context) {
  const takesValue = new RegExp(`^-[a-zA-Z0-9]*[${WRAPPERS[program]}]$`);
  const run = (line) => checkLine(line, { ...context, nested: true });
  let i = 0;
  while (
    i < args.length &&
    (args[i].startsWith("-") || isAssignment(args[i]))
  ) {
    // "command -v ssh" only looks the program up.
    if (program === "command" && /^-p*[vV]/.test(args[i])) return null;
    if (program === "npx" && /^(-[^-p]*c|--call)$/.test(args[i]))
      return run(args[i + 1] ?? "");
    if (program === "npx" && args[i].startsWith("--call="))
      return run(args[i].slice("--call=".length));
    if (program === "env" && /^(-[^-uCP]*S|--split-string)/.test(args[i])) {
      const line = args
        .slice(i)
        .join(" ")
        .replace(/^(-[^-uCP]*?S|--split-string=?)/, "");
      return run(line);
    }
    i += takesValue.test(args[i]) || WRAPPER_LONG_OPTIONS.test(args[i]) ? 2 : 1;
  }
  if (program === "timeout") i++; // The duration
  const command = args.slice(i);
  // watch hands its words to a shell.
  if (program === "watch") return run(command.join(" "));
  // xargs can add any number of words that can't be seen here.
  if (program === "xargs") command.push("\0", "\0");
  return checkNested(command, context);
}

function checkGit(args) {
  let i = 0;
  while (args[i]?.startsWith("-")) {
    if (
      /^(-c|--config-env)$/.test(args[i]) &&
      /^alias\./i.test(args[i + 1] ?? "")
    )
      return GIT_ALIAS;
    if (/^--config-env=alias\./i.test(args[i])) return GIT_ALIAS;
    i += /^(-C|-c|--(git-dir|work-tree|namespace|config-env))$/.test(args[i])
      ? 2
      : 1;
  }
  const [action, ...rest] = args.slice(i);
  if (isHidden(action, args)) return HIDDEN;
  if (action === "config") {
    if (rest.some((a) => a.includes("\0"))) return HIDDEN;
    return rest.some((a) => /^alias\./i.test(a)) ? GIT_ALIAS : null;
  }
  if (action === "send-pack") return PROTECTED;
  if (action !== "push") return null;

  // The first name is the remote. Without a branch, git pushes the current one.
  let names = 0;
  let isValue = false;
  for (const arg of rest) {
    if (isValue) {
      isValue = false;
      continue;
    }
    // git accepts a shortened option: --tag is --tags.
    const name = arg.replace(/=.*/, "");
    const isOption = (...options) =>
      /^--\w/.test(name) && options.some((o) => o.startsWith(name));

    if (
      isOption("--force", "--force-with-lease", "--force-if-includes") ||
      /^-[a-z]*f/.test(arg)
    )
      return "force pushes rewrite history";
    if (isOption("--tags", "--follow-tags") || arg === "tag") return TAGS;
    if (isOption("--all", "--branches", "--mirror")) return PROTECTED;
    // --repo only counts without a remote, so it never replaces the first name.
    isValue =
      /^-[a-zA-Z0-9]*o$/.test(arg) ||
      (!arg.includes("=") &&
        isOption(
          "--push-option",
          "--repo",
          "--receive-pack",
          "--exec",
          "--recurse-submodules",
        ));
    if (arg.startsWith("-")) continue;
    names++;

    if (arg.startsWith("+")) return "force pushes rewrite history";
    if (arg === ":") return PROTECTED;
    if (/[$*{\0]/.test(arg)) return WRITE_OUT;
    const target = arg
      .slice(arg.lastIndexOf(":") + 1)
      .replace(/^(refs\/)?heads\//, "");
    if (/^(HEAD|@)$/i.test(target)) return WRITE_OUT;
    if (/^(main|dev)$/i.test(target)) return PROTECTED;
    if (/^(refs\/)?tags\/|^v\d/.test(target)) return TAGS;
  }
  return names < 2 ? WRITE_OUT : null;
}

/** Copying between local folders is fine. */
function checkRsync(args) {
  const isRemote = (a) =>
    /^[^-/\s][^/\s]*:/.test(a) && !/^[a-z]:[\\/]/i.test(a);
  return args.some((a) => a === "\0" || isRemote(a)) ? SERVERS : null;
}

const GH_SETTINGS = {
  secret: /^(set|list|ls|delete|remove)$/,
  variable: /^(set|delete|remove)$/,
  repo: /^(edit|delete|rename|archive|unarchive|sync|deploy-key)$/,
  workflow: /^(run|enable|disable)$/,
  release: /^(create|new|edit|delete|delete-asset|upload)$/,
  auth: /^(login|logout|refresh|switch|token|setup-git|git-credential)$/,
  alias: /^(set|import)$/,
};

function checkGh(args, { isPlainMerge }) {
  // gh takes these options anywhere, also between "pr" and "review".
  const words = args.filter(
    (a, i) =>
      !/^(-R|--(repo|hostname)(=|$))/.test(a) &&
      !/^(-R|--repo|--hostname)$/.test(args[i - 1] ?? ""),
  );
  const start = words.findIndex((a) => !a.startsWith("-"));
  if (start === -1) return null;
  const [group, action = "", ...rest] = words.slice(start);

  if (isHidden(group, words)) return HIDDEN;
  if (group === "api")
    return words.includes("\0") ? HIDDEN : checkGhApi([action, ...rest]);
  if (group === "pr") {
    if (isHidden(action, words)) return HIDDEN;
    // The text of a comment may come from a file.
    const seen = rest.filter(
      (_, i) =>
        !/^(-[bFt]|--(body|body-file|subject))$/.test(rest[i - 1] ?? ""),
    );
    if (/^(review|merge)$/.test(action) && seen.includes("\0")) return HIDDEN;
    if (action === "review" && rest.some((a) => /^--approve|^-[a-z]*a/.test(a)))
      return "only founders approve pull requests";
    if (action === "merge" && rest.some((a) => a.startsWith("--admin")))
      return "nobody goes around the branch rules";
    if (action === "merge" && !isPlainMerge)
      return 'write it as "gh pr merge …" on its own, so the founder is asked to confirm';
    return null;
  }
  if (!Object.hasOwn(GH_SETTINGS, group) || !action) return null;
  if (isHidden(action, words)) return HIDDEN;
  if (GH_SETTINGS[group].test(action))
    return `only founders use gh ${group} ${action}`;
  if (
    group === "auth" &&
    rest.some((a) => /^--show-token|^-[a-z]*t|^\0$/.test(a))
  )
    return "the GitHub token must not appear in the conversation";
  return null;
}

/** GitHub would let Claude's token approve or merge, so only plain reads are allowed. */
function checkGhApi(args) {
  const reason = "gh api may only read: no write methods, fields or graphql";
  if (args.some((a) => /^\/?graphql$/.test(a))) return reason;

  const methods = [];
  let sendsFields = false;
  args.forEach((arg, i) => {
    // -i takes no value, so it can stand before another letter: -iX DELETE.
    const method = /^(?:-i*X|--method(?==|$))=?(.*)$/s.exec(arg);
    if (method) methods.push(method[1] || (args[i + 1] ?? ""));
    else if (/^(-i*[fF]|--field|--raw-field|--input)/.test(arg))
      sendsFields = true;
  });
  if (methods.some((m) => m.toUpperCase() !== "GET")) return reason;
  return sendsFields && methods.length === 0 ? reason : null;
}

function checkTofu(args) {
  const [action, ...rest] = args.filter(
    (a) => !/^--?(chdir=|help|version)/.test(a),
  );
  if (!action || /^(fmt|validate|test|version|providers)$/.test(action))
    return null;
  if (action === "init" && rest.includes("-backend=false")) return null;
  return "only founders and the workflows run OpenTofu; fmt, validate, test and init -backend=false are fine";
}

/**
 * A lone \0 stands for words nobody can see. Then a subcommand must be a plain
 * word, not the \0 itself or a placeholder such as {}.
 */
function isHidden(subcommand = "", words) {
  return words.includes("\0") && !/^[a-z][a-z-]*$/.test(subcommand);
}

function isAssignment(word) {
  return /^[A-Za-z_]\w*\+?=/.test(word);
}

/** "/usr/bin/git" and "C:\Program Files\Git\bin\git.exe" are both "git". */
function programName(word) {
  return word
    .split(/[\\/]/)
    .at(-1)
    .toLowerCase()
    .replace(/\.(exe|cmd)$/, "");
}

// --- The hook --------------------------------------------------------------------------------

/** Exit code 2 blocks the command and shows Claude the reason. */
async function runHook() {
  let reason;
  try {
    let input = "";
    for await (const chunk of process.stdin) input += chunk;
    const { tool_name: tool, tool_input: toolInput } = JSON.parse(input);
    const { command } = toolInput;
    if (typeof command !== "string") throw new Error("no command");
    reason = isBlocked(command, tool === "PowerShell" ? "powershell" : "bash");
  } catch (error) {
    reason = `the guard couldn't read this command (${error.message})`;
  }
  if (reason) {
    process.stderr.write(
      `Blocked: ${reason}. See "What Claude may and may not do" in CLAUDE.md. Don't look for a way around it; hand the step to a founder.\n`,
    );
    process.exitCode = 2;
  }
}

// An older Node doesn't know import.meta.main. Then this still runs as a hook.
if (import.meta.main !== false) await runHook();
