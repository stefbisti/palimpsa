// Finds the command inside `powershell …` and `Start-Process …`.
// PowerShell accepts any unambiguous start of an option's name: -NoP is -NoProfile.

const POWERSHELL_VALUES =
  /^(ex\w*|ep|version|v|wi\w*|w|wo\w*|wd|in\w*|if|o\w*|config\w*|custom\w*|settings\w*|psconsolefile)$/;

/**
 * @param {string[]} args What follows `powershell` or `pwsh`.
 * @param {string} input The text it gets on stdin.
 * @returns {{ line: string, isEncoded?: boolean }}
 */
export function readPowerShell(args, input) {
  for (let i = 0; i < args.length; i++) {
    const name = /^(?:--?|\/)([a-z]+)$/i.exec(args[i])?.[1].toLowerCase();
    const isStart = (option) => option.startsWith(name);
    if (name === undefined) return { line: orInput(args.slice(i)) };
    if (isStart("command")) return { line: orInput(args.slice(i + 1)) };
    if (isStart("encodedcommand") || name === "ec")
      return { line: "", isEncoded: true };
    if (isStart("file"))
      return { line: args[i + 1] === "-" ? input : (args[i + 1] ?? "") };
    if (POWERSHELL_VALUES.test(name)) i++;
  }
  return { line: input };

  /** "-" means: read the commands from stdin. */
  function orInput(words) {
    return words.length === 1 && words[0] === "-" ? input : words.join(" ");
  }
}

const START_PROCESS_VALUES = [
  "workingdirectory",
  "windowstyle",
  "verb",
  "credential",
  "redirectstandardinput",
  "redirectstandardoutput",
  "redirectstandarderror",
  "environment",
  "erroraction",
];

/**
 * Turns `-Wait git -ArgumentList 'push','origin'` into `'git' push origin`.
 *
 * @param {string[]} args What follows `Start-Process`.
 * @returns {string} A PowerShell command line.
 */
export function readStartProcess(args) {
  let file = null;
  const list = [];

  for (let i = 0; i < args.length; i++) {
    // In "cmd /c start", options look like /b and the first "" is a title.
    if (/^\/[a-z]+$/i.test(args[i]) || args[i] === "") continue;

    const option = /^-([a-z]+)(?::(.*))?$/is.exec(args[i]);
    const name = option?.[1].toLowerCase();
    const isOption = (...options) =>
      name !== undefined && options.some((o) => o.startsWith(name));
    // The value is behind the colon, or in the next word.
    const value = () => option[2] || (args[++i] ?? "");

    if (isOption("filepath", "path", "pspath")) file = value();
    else if (isOption("argumentlist") || name === "args") list.push(value());
    else if (isOption(...START_PROCESS_VALUES)) value();
    else if (option) continue;
    else if (file === null && !list.at(-1)?.endsWith(",")) file = args[i];
    else list.push(args[i]);
  }
  if (file === null) return "";
  const quoted = `'${file.replaceAll("'", "''")}'`;
  return `${quoted} ${list.join(" ").replaceAll(",", " ")}`;
}
