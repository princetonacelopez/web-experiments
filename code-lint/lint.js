const WORDS = new Set("async await break case catch class const continue default delete do else export extends false finally for from function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while yield".split(" "));
const PATTERN = /(?<note>\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|(?<text>`(?:\\[\s\S]|[^`\\])*(?:`|$)|"(?:\\.|[^"\\\n])*(?:"|(?=\n)|$)|'(?:\\.|[^'\\\n])*(?:'|(?=\n)|$))|(?<number>\b\d[\d_]*(?:\.\d+)?\b)|(?<name>[A-Za-z_$][\w$]*)|(?<mark>===|!==|==|!=|=>|\+\+|--|[-+*/%]=|&&|\|\||\?\?|\S)/g;

/** Cuts code into pieces with a kind, a start and an end. */
export function read(code) {
  return [...code.matchAll(PATTERN)].map((match) => {
    let [kind, value] = Object.entries(match.groups).find(([, found]) => found !== undefined);
    const start = match.index;
    const end = start + value.length;
    if (kind === "name") kind = WORDS.has(value) ? "word" : /^\s*\(/.test(code.slice(end)) ? "call" : "name";
    return { kind, value, start, end };
  });
}

/**
 * Finds problems. Each has a place, a message and a fix, which is a list of
 * [start, end, replacement]. It reads pieces, not grammar, so it knows nothing about scope.
 */
export function lint(code) {
  const pieces = read(code).filter(({ kind }) => kind !== "note");
  const problems = [];
  const report = (piece, title, why, ...fix) => problems.push({ start: piece.start, end: piece.end, title, why, fix });
  const uses = (name) => pieces.filter((piece) => (piece.kind === "name" || piece.kind === "call") && piece.value === name);
  // Names inside `${ }` count as used too
  const isInText = (name) => pieces.some(({ kind, value }) => kind === "text" && value.startsWith("`") && new RegExp(`\\$\\{[^}]*\\b${name.replace(/\$/g, "\\$")}\\b`).test(value));
  const isChanged = (name) => pieces.some((piece, i) => piece.value === name && piece.kind === "name" && pieces[i - 1]?.value !== "." && !["let", "var", "const"].includes(pieces[i - 1]?.value) && (/^(=|\+\+|--|[-+*/%]=)$/.test(pieces[i + 1]?.value ?? "") || /^(\+\+|--)$/.test(pieces[i - 1]?.value ?? "")));

  pieces.forEach((piece, i) => {
    const next = pieces[i + 1];
    if (piece.kind === "mark" && (piece.value === "==" || piece.value === "!=")) {
      report(piece, `Use ${piece.value}= here`, "Two signs convert types first, so \"0\" equals 0.", [piece.start, piece.end, `${piece.value}=`]);
    }
    if (piece.kind === "word" && ["var", "let", "const"].includes(piece.value) && next?.kind === "name") {
      const wanted = isChanged(next.value) ? "let" : "const";
      const isUnused = uses(next.value).length === 1 && !isInText(next.value) && pieces[i - 1]?.value !== "export";
      if (isUnused && pieces[i + 2]?.value === "=") {
        const lineStart = code.lastIndexOf("\n", piece.start) + 1;
        const lineEnd = code.indexOf("\n", piece.end);
        report(next, `${next.value} is never used`, "Remove it, or use it.", [lineStart, lineEnd < 0 ? code.length : lineEnd + 1, ""]);
      } else if (piece.value === "var" || (piece.value === "let" && wanted === "const" && pieces[i + 2]?.value === "=")) {
        report(piece, `Use ${wanted} instead of ${piece.value}`, wanted === "const" ? "This value never changes." : "It stays inside its own block.", [piece.start, piece.end, wanted]);
      }
    }
    if (piece.value === "console" && next?.value === "." && pieces[i + 2]?.kind === "call") {
      const end = code.indexOf("\n", piece.start);
      const start = code.lastIndexOf("\n", piece.start) + 1;
      report({ start: piece.start, end: pieces[i + 2].end }, `Leftover console.${pieces[i + 2].value}`, "Handy while testing, noise afterwards.", [start, end < 0 ? code.length : end + 1, ""]);
    }
    if (piece.value === "debugger") report(piece, "Leftover debugger", "It stops the page for anyone with tools open.", [piece.start, piece.end, ""]);
  });
  for (const match of code.matchAll(/[ \t]+$/gm)) {
    if (match[0] && code.slice(code.lastIndexOf("\n", match.index - 1) + 1, match.index).trim()) report({ start: match.index, end: match.index + match[0].length }, "Spaces at the end of the line", "They show up as changes in every review.", [match.index, match.index + match[0].length, ""]);
  }
  return problems.sort((a, b) => a.start - b.start);
}

export function apply(code, fixes) {
  // From the end backwards, so earlier places stay right
  let limit = Infinity;
  return [...fixes].sort((a, b) => b[0] - a[0]).reduce((text, [start, end, value]) => {
    if (end > limit) return text;
    limit = start;
    return text.slice(0, start) + value + text.slice(end);
  }, code);
}
