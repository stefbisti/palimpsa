/**
 * Splits a PowerShell command line into simple commands, like parseBash does for Bash.
 * Here a backtick escapes, a backslash is part of a path, and { } hold commands.
 *
 * @returns {{ words: string[], input: string }[]}
 */
export function parsePowerShell(text) {
  const commands = [];
  let at = 0;
  readCommands("");
  return commands;

  /** Reads commands until `end`, or to the end of the text. */
  function readCommands(end) {
    let words = [];
    let word = null;
    let isRedirect = false;

    const add = (more) => (word = (word ?? "") + more);
    const endWord = () => {
      if (word !== null && !isRedirect) words.push(word);
      if (word !== null) isRedirect = false;
      word = null;
    };
    const endCommand = () => {
      endWord();
      words = withoutAssignment(words);
      if (words.length > 0) commands.push({ words, input: "" });
      words = [];
      isRedirect = false;
    };

    while (at < text.length) {
      const char = text[at];
      const rest = text.slice(at, at + 4);
      if (char === end) {
        at++;
        break;
      }
      if (/^`\r?\n/.test(rest)) {
        endWord();
        at = text.indexOf("\n", at) + 1;
      } else if (char === "`") {
        add(text[at + 1] ?? "");
        at += 2;
      } else if (/^@['"]\r?\n/.test(rest)) {
        add(readHereString(rest[1]));
      } else if (char === "'") {
        add(readLiteral());
      } else if (char === '"') {
        at++;
        add(readExpanded('"'));
      } else if (rest.startsWith("${")) {
        const close = text.indexOf("}", at);
        const stop = close === -1 ? text.length : close + 1;
        add(text.slice(at, stop));
        at = stop;
      } else if (char === "(") {
        at++;
        readCommands(")");
        add("\0");
      } else if (char === "#" && word === null) {
        while (at < text.length && text[at] !== "\n") at++;
      } else if (char === ">") {
        // The 2 in 2>&1 isn't an argument.
        if (/^[\d*]$/.test(word ?? "")) word = null;
        endWord();
        const [arrow, stream] = /^>+(&\d)?/.exec(text.slice(at));
        isRedirect = !stream;
        at += arrow.length;
      } else if (/[;&|{})\n]/.test(char)) {
        endCommand();
        at++;
      } else if (/\s/.test(char)) {
        endWord();
        at++;
      } else {
        add(char);
        at++;
      }
    }
    endCommand();
  }

  /** 'it''s' is "it's". */
  function readLiteral() {
    const [all, value] = /^'((?:[^']|'')*)'?/.exec(text.slice(at));
    at += all.length;
    return value.replaceAll("''", "'");
  }

  /** Reads text in which $(...) still runs, up to `end`. */
  function readExpanded(end) {
    let value = "";
    while (at < text.length) {
      if (text.startsWith(end, at)) {
        at += end.length;
        break;
      }
      if (text[at] === "`") {
        value += text[at + 1] ?? "";
        at += 2;
      } else if (text.startsWith("$(", at)) {
        at += 2;
        readCommands(")");
        value += "\0";
      } else {
        value += text[at];
        at++;
      }
    }
    return value;
  }

  /** A here-string runs from @' or @" to a line that starts with '@ or "@. */
  function readHereString(quote) {
    at = text.indexOf("\n", at);
    if (quote === '"') return readExpanded('\n"@');
    const close = text.indexOf("\n'@", at);
    const stop = close === -1 ? text.length : close;
    const value = text.slice(at, stop);
    at = stop + 3;
    return value;
  }
}

/** Turns "$r = gh secret list" into "gh secret list". */
function withoutAssignment(words) {
  if (/^[-+*/%]?=$/.test(words[1] ?? "")) return words.slice(2);
  const attached = /^\$[\w:]+[-+*/%]?=(.*)$/s.exec(words[0] ?? "");
  if (!attached) return words;
  return [attached[1], ...words.slice(1)].filter((word) => word !== "");
}
