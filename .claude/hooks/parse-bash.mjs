/**
 * Splits a Bash command line into simple commands, including those inside $(...) and backticks.
 * `input` is the text a command gets from a here-document or here-string.
 * A \0 in a word marks where a command's output would go. Two in a row, each on its own, stand
 * for any number of words.
 *
 * @returns {{ words: string[], input: string }[]}
 */
export function parseBash(text) {
  const commands = [];
  let at = 0;
  readCommands("");
  return commands;

  /** Reads commands until `end`, or to the end of the text. */
  function readCommands(end, firstWords = []) {
    let current = { words: firstWords, input: "" };
    let word = null;
    let redirect = null;
    let quoted = false;
    let heredocs = [];

    const endWord = () => {
      if (word === null) return;
      if (redirect === null) {
        current.words.push(word);
        // Without quotes, the output can become several words.
        if (word === "\0" && !quoted) current.words.push(word);
      } else if (redirect.startsWith("<<<")) current.input += word;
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
      } else if (text.startsWith("$'", at)) {
        const [all, value] = /^\$'((?:[^\\']|\\[^])*)'?/.exec(text.slice(at));
        word = (word ?? "") + value.replace(/\\(['"\\])/g, "$1");
        quoted = true;
        at += all.length;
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
      } else if (text.startsWith("&>", at)) {
        endWord();
        redirect = /^&>>?/.exec(text.slice(at))[0];
        at += redirect.length;
      } else if (char === "\n") {
        endCommand();
        at++;
        heredocs.forEach(readHeredoc);
        heredocs = [];
      } else if (/[;&|()]/.test(char)) {
        // In names=(a b) the words are values, not a command. ":" does nothing.
        const isArray = char === "(" && /^\w+\+?=$/.test(word ?? "");
        endCommand();
        at++;
        if (char === "(") readCommands(")", isArray ? [":"] : []);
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
    if (!quoted) commands.push(...parseBash(`: "${body.replaceAll('"', "")}"`));
    at = next;
  }
}
