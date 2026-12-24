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

/**
 * @param {string} command A command line.
 * @param {"bash" | "powershell"} shell The shell that will run it.
 * @returns {string | null} Why it's blocked, or null when it's allowed.
 */
export function isBlocked(command, shell = "bash") {
  return checkLine(command, { shell, nested: false });
}

function checkLine(line, context) {
  const parse = context.shell === "powershell" ? parsePowerShell : parseBash;
  for (const { words, input } of parse(line)) {
    const reason = checkCommand(words, input, context);
    if (reason) return reason;
  }
  return null;
}

// --- Rules -----------------------------------------------------------------------------------

const PROTECTED = "main and dev only change through pull requests";
const TAGS = "only founders push tags, because a tag deploys to production";
const SERVERS = "only founders log in to servers";
const ANSIBLE = "only founders run Ansible";

const SHELLS = new Set(["sh", "bash", "zsh", "dash", "ksh", "fish"]);
const POWERSHELLS = new Set(["powershell", "pwsh"]);
const KEYWORDS = new Set(
  "if then elif else while until do ! { exec command builtin".split(" "),
);

// Programs that run the command in their arguments, with the short options that take a value.
const WRAPPERS = {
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
  watch: "n",
  npx: "p",
};
const WRAPPER_LONG_OPTIONS =
  /^--(user|group|unset|chdir|adjustment|signal|kill-after|max-args|max-procs|max-chars|delimiter|arg-file|interval|package)$/;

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
  scp: () => SERVERS,
  sftp: () => SERVERS,
  mosh: () => SERVERS,
  wg: () => SERVERS,
  "wg-quick": () => SERVERS,
};

/** @returns {string | null} */
function checkCommand(words, input, context) {
  let i = 0;
  while (i < words.length && (KEYWORDS.has(words[i]) || isAssignment(words[i])))
    i++;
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
    const flag = args.findIndex((a) => /^-c(ommand)?$/i.test(a));
    const line = flag === -1 ? input : args.slice(flag + 1).join(" ");
    return run(line, "powershell");
  }
  if (program === "cmd") {
    const flag = args.findIndex((a) => /^\/+[ck]$/i.test(a));
    return flag === -1 ? null : run(args.slice(flag + 1).join(" "));
  }
  if (/^(start-process|saps|start)$/.test(program)) {
    const line = args.filter(
      (a) => !/^-(filepath|argumentlist|args)$/i.test(a),
    );
    return run(line.join(" ").replaceAll(",", " "));
  }
  if (Object.hasOwn(WRAPPERS, program))
    return checkWrapped(program, args, context);
  if (program === "find") {
    const action = args.findIndex((a) => /^-(exec|ok)(dir)?$/.test(a));
    return action === -1 ? null : checkNested(args.slice(action + 1), context);
  }

  const asTyped = !context.nested && words[i] === program;
  return Object.hasOwn(RULES, program) ? RULES[program](args, asTyped) : null;
}

function checkNested(words, context) {
  return checkCommand(words, "", { ...context, nested: true });
}

/** Skips the wrapper's own options, then checks the command it runs. */
function checkWrapped(program, args, context) {
  const takesValue = new RegExp(`^-[a-zA-Z0-9]*[${WRAPPERS[program]}]$`);
  let i = 0;
  while (
    i < args.length &&
    (args[i].startsWith("-") || isAssignment(args[i]))
  ) {
    if (program === "env" && /^(-S|--split-string)/.test(args[i])) {
      const line = args
        .slice(i)
        .join(" ")
        .replace(/^(-S|--split-string=?)/, "");
      return checkLine(line, { ...context, nested: true });
    }
    i += takesValue.test(args[i]) || WRAPPER_LONG_OPTIONS.test(args[i]) ? 2 : 1;
  }
  if (program === "timeout") i++; // The duration
  const command = args.slice(i);
  // xargs adds words that can't be seen here.
  if (program === "xargs") command.push("\0");
  return checkNested(command, context);
}

function checkGit(args) {
  let i = 0;
  while (args[i]?.startsWith("-")) {
    if (args[i] === "-c" && /^alias\./i.test(args[i + 1] ?? ""))
      return "a git alias can hide a forbidden command";
    i += /^(-C|-c|--(git-dir|work-tree|namespace|config-env))$/.test(args[i])
      ? 2
      : 1;
  }
  if (args[i] === "send-pack") return PROTECTED;
  if (args[i] !== "push") return null;

  for (const arg of args.slice(i + 1)) {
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
    if (arg.startsWith("-")) continue;

    if (arg.startsWith("+")) return "force pushes rewrite history";
    if (arg === ":") return PROTECTED;
    if (/[$*{\0]/.test(arg))
      return "write the branch name out, so it's clear what is pushed";
    const target = arg
      .slice(arg.lastIndexOf(":") + 1)
      .replace(/^(refs\/)?heads\//, "");
    if (/^(main|dev)$/i.test(target)) return PROTECTED;
    if (/^(refs\/)?tags\/|^v\d/.test(target)) return TAGS;
  }
  return null;
}

const GH_SETTINGS = {
  secret: /^(set|list|ls|delete|remove)$/,
  variable: /^(set|delete|remove)$/,
  repo: /^(edit|delete|rename|archive|unarchive|sync|deploy-key)$/,
  workflow: /^(run|enable|disable)$/,
  release: /^(create|new|edit|delete|delete-asset|upload)$/,
  auth: /^(login|logout|refresh|switch|token|setup-git)$/,
  alias: /^(set|import)$/,
};

function checkGh(args, asTyped) {
  // gh takes these options anywhere, also between "pr" and "review".
  const words = args.filter(
    (a, i) =>
      !/^(-R|--(repo|hostname)(=|$))/.test(a) &&
      !/^(-R|--repo|--hostname)$/.test(args[i - 1] ?? ""),
  );
  const start = words.findIndex((a) => !a.startsWith("-"));
  if (start === -1) return null;
  const [group, action = "", ...rest] = words.slice(start);

  if (group === "api") return checkGhApi([action, ...rest]);
  if (group === "pr") {
    if (action === "review" && rest.some((a) => /^--approve|^-[a-z]*a/.test(a)))
      return "only founders approve pull requests";
    if (action === "merge" && rest.some((a) => a.startsWith("--admin")))
      return "nobody goes around the branch rules";
    // The confirmation prompt recognises only this spelling.
    const isPlain = asTyped && args[0] === "pr" && args[1] === "merge";
    if (action === "merge" && !isPlain)
      return 'write it as "gh pr merge …" on its own, so the founder is asked to confirm';
    return null;
  }
  if (
    Object.hasOwn(GH_SETTINGS, group) &&
    action &&
    GH_SETTINGS[group].test(action)
  )
    return `only founders use gh ${group} ${action}`;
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
