// Stops Claude from running the commands CLAUDE.md forbids ("Never, even if asked").
//
// This is a second layer, not a wall: it reads the text of a command, so a script file, a
// variable or text piped into a shell can still hide one. The limited GitHub token, the branch rules and the managed
// settings file (docs/operations/claude-managed-settings.json) are the other layers.
//
// It has no dependencies, so it works before `pnpm install`, on Mac and Windows.

/**
 * @param {string} command A shell command line.
 * @returns {string | null} Why it's blocked, or null when it's allowed.
 */
export function isBlocked(command) {
  for (const { words, input } of parse(command)) {
    const reason = checkCommand(words, input);
    if (reason) return reason;
  }
  return null;
}

// --- Rules -----------------------------------------------------------------------------------

const PROTECTED = "main and dev only change through pull requests";
const SERVERS = "only founders log in to servers";
const ANSIBLE = "only founders run Ansible";

const SHELLS = new Set(["sh", "bash", "zsh", "dash", "ksh", "fish"]);
const POWERSHELLS = new Set(["powershell", "pwsh"]);
const KEYWORDS = new Set(
  "if then elif else while until do ! { time exec command builtin".split(" "),
);
// Programs that run the command given in their arguments.
const WRAPPERS = new Set(
  "sudo doas env nohup nice timeout stdbuf xargs setsid caffeinate watch npx".split(
    " ",
  ),
);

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
function checkCommand(words, input) {
  let i = 0;
  while (i < words.length && (KEYWORDS.has(words[i]) || isAssignment(words[i])))
    i++;
  if (i >= words.length) return null;

  const program = programName(words[i]);
  const args = words.slice(i + 1);

  if (program === "eval") return isBlocked(args.join(" "));
  if (SHELLS.has(program)) {
    const flag = args.findIndex((a) => /^-[a-z]*c[a-z]*$/i.test(a));
    return isBlocked(flag === -1 ? input : (args[flag + 1] ?? ""));
  }
  if (POWERSHELLS.has(program)) {
    const flag = args.findIndex((a) => /^-c(ommand)?$/i.test(a));
    return isBlocked(flag === -1 ? input : args.slice(flag + 1).join(" "));
  }
  if (WRAPPERS.has(program)) return checkWrapped(args);
  if (program === "find") {
    const action = args.findIndex((a) => /^-(exec|ok)(dir)?$/.test(a));
    return action === -1 ? null : checkCommand(args.slice(action + 1), "");
  }

  return Object.hasOwn(RULES, program) ? RULES[program](args) : null;
}

/** An option may or may not take a value, so the word after one is tried both ways. */
function checkWrapped(args) {
  for (let i = 0; i < args.length; i++) {
    if (/^(-|\d)/.test(args[i]) || isAssignment(args[i])) continue;
    const reason = checkCommand(args.slice(i), "");
    if (reason || !args[i - 1]?.startsWith("-")) return reason;
  }
  return null;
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
    if (/^--force|^-[a-z]*f/.test(arg)) return "force pushes rewrite history";
    if (/^--(tags|follow-tags)$/.test(arg) || arg === "tag")
      return "only founders push tags, because a tag deploys to production";
    if (/^--(all|branches|mirror)$/.test(arg)) return PROTECTED;
    if (arg.startsWith("-")) continue;

    if (arg.startsWith("+")) return "force pushes rewrite history";
    if (arg === ":") return PROTECTED;
    if (/[$*\0]/.test(arg))
      return "write the branch name out, so it's clear what is pushed";
    const target = arg
      .slice(arg.lastIndexOf(":") + 1)
      .replace(/^(refs\/)?heads\//, "");
    if (/^(main|dev)$/i.test(target)) return PROTECTED;
    if (/^(refs\/)?tags\/|^v\d/.test(target))
      return "only founders push tags, because a tag deploys to production";
  }
  return null;
}

const GH_SETTINGS = {
  secret: /./,
  variable: /^(set|delete)$/,
  repo: /^(edit|delete|rename|archive|unarchive|sync|deploy-key)$/,
  workflow: /^(run|enable|disable)$/,
  release: /^(create|edit|delete|delete-asset|upload)$/,
  auth: /^(?!status$)/,
  alias: /^(set|import)$/,
};

function checkGh(args) {
  // gh takes these options anywhere, also between "pr" and "review".
  const words = args.filter(
    (a, i) => !isRepoOption(a) && !isRepoOption(args[i - 1] ?? ""),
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

function isRepoOption(word) {
  return /^(-R|--repo|--hostname)$/.test(word);
}

/** GitHub would let Claude's token approve or merge, so only plain reads are allowed. */
function checkGhApi(args) {
  const reason = "gh api may only read: no write methods, fields or graphql";
  if (args.some((a) => /^\/?graphql$/.test(a))) return reason;

  const methods = [];
  let sendsFields = false;
  args.forEach((arg, i) => {
    if (arg === "-X" || arg === "--method") methods.push(args[i + 1] ?? "");
    else if (/^(-X|--method=)/.test(arg))
      methods.push(arg.replace(/^(-X=?|--method=)/, ""));
    else if (/^(-f|-F|--field|--raw-field|--input)/.test(arg))
      sendsFields = true;
  });
  if (methods.some((m) => m.toUpperCase() !== "GET")) return reason;
  return sendsFields && methods.length === 0 ? reason : null;
}

function checkTofu(args) {
  const [action, ...rest] = args.filter(
    (a) => !/^-(chdir=|help|version)/.test(a),
  );
  if (!action || /^(fmt|validate|test|version)$/.test(action)) return null;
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

// --- Reading the command line ----------------------------------------------------------------

/**
 * Splits a command line into simple commands, including those inside $(...) and backticks.
 * `input` is the text a command gets from a here-document or here-string.
 * A \0 in a word marks where a command's output would go.
 *
 * @returns {{ words: string[], input: string }[]}
 */
function parse(text) {
  const commands = [];
  let at = 0;
  readCommands("");
  return commands;

  /** Reads commands until `end`, or to the end of the text. */
  function readCommands(end) {
    let current = { words: [], input: "" };
    let word = null;
    let redirect = null;
    let quoted = false;
    let heredocs = [];

    const endWord = () => {
      if (word === null) return;
      if (redirect === null) current.words.push(word);
      else if (redirect.startsWith("<<<")) current.input += word;
      else if (redirect.startsWith("<<"))
        heredocs.push({ command: current, delimiter: word, quoted });
      word = null;
      redirect = null;
      quoted = false;
    };
    const endCommand = () => {
      endWord();
      if (current.words.length > 0) commands.push(current);
      current = { words: [], input: "" };
    };

    while (at < text.length) {
      const char = text[at];
      if (char === end) {
        at++;
        break;
      }
      if (char === "\\") {
        if (text[at + 1] !== "\n") {
          word = (word ?? "") + (text[at + 1] ?? "");
          quoted = true;
        }
        at += 2;
      } else if (char === "'") {
        const close = text.indexOf("'", at + 1);
        const stop = close === -1 ? text.length : close;
        word = (word ?? "") + text.slice(at + 1, stop);
        quoted = true;
        at = stop + 1;
      } else if (char === '"') {
        at++;
        word = (word ?? "") + readExpanded('"');
        quoted = true;
      } else if (char === "`" || text.startsWith("$(", at)) {
        word = (word ?? "") + readSubstitution();
      } else if (char === "#" && word === null) {
        while (at < text.length && text[at] !== "\n") at++;
      } else if (char === "<" || char === ">") {
        // The 2 in 2>&1 isn't an argument.
        if (word !== null && /^\d+$/.test(word)) word = null;
        endWord();
        redirect = /^[<>]+[&|-]?/.exec(text.slice(at))[0];
        at += redirect.length;
      } else if (char === "\n") {
        endCommand();
        at++;
        heredocs.forEach(readHeredoc);
        heredocs = [];
      } else if (/[;&|()]/.test(char)) {
        endCommand();
        at++;
        if (char === "(") readCommands(")");
      } else if (/\s/.test(char)) {
        endWord();
        at++;
      } else {
        word = (word ?? "") + char;
        at++;
      }
    }
    endCommand();
  }

  /** Reads text in which $(...) and backticks still run, up to `end`. */
  function readExpanded(end) {
    let value = "";
    while (at < text.length) {
      const char = text[at];
      if (char === end) {
        at++;
        break;
      }
      if (char === "\\" && /["\\$`\n]/.test(text[at + 1] ?? "")) {
        value += text[at + 1] === "\n" ? "" : text[at + 1];
        at += 2;
      } else if (char === "`" || text.startsWith("$(", at)) {
        value += readSubstitution();
      } else {
        value += char;
        at++;
      }
    }
    return value;
  }

  function readSubstitution() {
    const backtick = text[at] === "`";
    at += backtick ? 1 : 2;
    readCommands(backtick ? "`" : ")");
    return "\0";
  }

  function readHeredoc({ command, delimiter, quoted }) {
    const start = at;
    let stop = text.length;
    let next = text.length;
    for (let line = start; line < text.length;) {
      const newline = text.indexOf("\n", line);
      const lineEnd = newline === -1 ? text.length : newline;
      if (text.slice(line, lineEnd).trim() === delimiter) {
        stop = line;
        next = lineEnd;
        break;
      }
      line = lineEnd + 1;
    }
    const body = text.slice(start, stop);
    command.input += body;
    if (!quoted) commands.push(...parse(`: "${body.replaceAll('"', "")}"`));
    at = next;
  }
}

// --- The hook --------------------------------------------------------------------------------

/** Exit code 2 blocks the command and shows Claude the reason. */
async function runHook() {
  let reason;
  try {
    let input = "";
    for await (const chunk of process.stdin) input += chunk;
    const { command } = JSON.parse(input).tool_input;
    if (typeof command !== "string") throw new Error("no command");
    reason = isBlocked(command);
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
