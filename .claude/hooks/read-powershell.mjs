// Finds the command inside `powershell …`.
// PowerShell accepts any unambiguous start of an option's name: -NoP is -NoProfile.

const POWERSHELL_VALUES =
  /^(ex\w*|ep|version|v|wi\w*|w|wo\w*|wd|inp\w*|if|o\w*|config\w*|custom\w*|settings\w*|psconsolefile)$/;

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
    // An option that follows another one is never its value.
    if (POWERSHELL_VALUES.test(name) && !args[i + 1]?.startsWith("-")) i++;
  }
  return { line: input };

  /** "-" means: read the commands from stdin. */
  function orInput(words) {
    return words.length === 1 && words[0] === "-" ? input : words.join(" ");
  }
}
