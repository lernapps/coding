// The text language of the workshop: a small part of Python. Kiko's commands are functions in the page's language
// (vorwaerts() / forward()), the Python words stay as they are: for … in range(n):, while …:, if …: / else:, not, and,
// or (and/or without a block of their own), pass, and # for a comment. Blocks are indented (4 spaces a level, as Python's style guide says; any consistent
// number of spaces works). Parsed to the same IR as the blocks, without eval; every error names its line and reason.
import type { Expr, Proc, Program, Stmt } from "./ir.ts";
import type { Msg } from "./json.ts";

/** The function name of each command and question of the IR, in German and English. */
export const NAMES: Readonly<Record<string, { de: string; en: string }>> = {
  vorwaerts: { de: "vorwaerts", en: "forward" },
  links: { de: "links", en: "left" },
  rechts: { de: "rechts", en: "right" },
  "wand-voraus": { de: "wand_voraus", en: "wall_ahead" },
  "wand-links": { de: "wand_links", en: "wall_left" },
  "wand-rechts": { de: "wand_rechts", en: "wall_right" },
  "am-ziel": { de: "am_ziel", en: "at_goal" },
  "weg-frei": { de: "weg_frei", en: "path_clear" },
  gehe: { de: "gehe", en: "move" },
  "drehe-links-um": { de: "drehe_links", en: "turn_left" },
  "drehe-rechts-um": { de: "drehe_rechts", en: "turn_right" },
  "stift-hoch": { de: "stift_hoch", en: "pen_up" },
  "stift-runter": { de: "stift_runter", en: "pen_down" },
  farbe: { de: "farbe", en: "color" },
};
/** Words of the blocks a learner may write for the words of Python. */
const GERMAN: Readonly<Record<string, string>> = {
  wiederhole: "for",
  solange: "while",
  wenn: "if",
  sonst: "else",
  nicht: "not",
  und: "and",
  oder: "or",
};
/** Words of Python a counter may not be named. */
const KEYWORDS = new Set(
  (
    "False None True and as assert async await break class continue def del elif else except finally for from feld len " +
    "global if import in is lambda nonlocal not or pass raise return try while with yield print range"
  ).split(" "),
);
/** The longest text the workshop reads. */
export const MAX_TEXT = 4000;
/** The most times a counting loop may run (as the number field of the block). */
const MAX_REPEAT = 100;

/** What a text may use: the commands and questions of the world (with their number of arguments and ranges), the blocks of the task. */
export interface Vocabulary {
  commands: Readonly<Record<string, number>>;
  sensors: Readonly<Record<string, number>>;
  ranges?: Readonly<Record<string, readonly (readonly [number, number])[]>>;
  /** The blocks of the task's toolbox: a command or a loop of another task is not allowed. */
  toolbox: readonly string[];
}

export interface TextError {
  line: number;
  why: Msg;
}

const lang = (l: string): "de" | "en" => (l === "en" ? "en" : "de");
/** The function name of an IR name in a language. */
export const nameOf = (ir: string, l: string): string => NAMES[ir]?.[lang(l)] ?? ir.replace(/-/g, "_");
/** The IR name of a function name (German or English). */
function irOf(name: string): string | undefined {
  for (const [ir, n] of Object.entries(NAMES)) if (n.de === name || n.en === name) return ir;
  return undefined;
}

// ---------------------------------------------------------------- printing

/** The program as text; each statement gets its line number as id ("L3") in the parse, not here. */
export function print(program: Program, l: string): string {
  const out: string[] = [];
  // the counters of the loops: names no variable or parameter of the program has
  const taken = new Set<string>();
  const collect = (e: Expr): void => {
    if (e.e === "var") taken.add(e.name);
    if (e.e === "index") collect(e.i);
    if ("a" in e) collect(e.a);
    if ("b" in e) collect(e.b);
  };
  const scan = (stmts: readonly Stmt[]): void =>
    stmts.forEach((s) => {
      if (s.s === "set") taken.add(s.name);
      if (s.s === "set") collect(s.value);
      if (s.s === "setAt") {
        collect(s.i);
        collect(s.value);
      }
      if (s.s === "cmd" || s.s === "call") s.args.forEach(collect);
      if (s.s === "repeat") {
        collect(s.times);
        if (s.counter !== undefined) taken.add(s.counter);
      }
      if (s.s === "while" || s.s === "if") collect(s.cond);
      if (s.s === "repeat" || s.s === "while") scan(s.body);
      if (s.s === "if") {
        scan(s.then);
        scan(s.else ?? []);
      }
    });
  scan(program.main);
  for (const p of program.procs ?? []) {
    p.params.forEach((x) => taken.add(x));
    scan(p.body);
  }
  const vars = ["i", "j", "k", "m", "n", "a", "b", "c", "d"].filter((x) => !taken.has(x));
  const expr = (e: Expr | undefined): string => {
    if (e === undefined) return "?";
    switch (e.e) {
      case "num":
        return String(e.value);
      case "var":
        return e.name;
      case "index":
        return `feld[${expr(e.i)}]`;
      case "len":
        return "len(feld)";
      case "arith": {
        // 0 - x is written -x (the IR has no minus of its own)
        if (e.op === "-" && e.a.e === "num" && e.a.value === 0 && !(e.b.e === "num" && e.b.value === 0)) {
          const inner = expr(e.b);
          return e.b.e === "arith" ? `-(${inner})` : `-${inner}`;
        }
        // brackets only where the order needs them: (a + b) * c, a - (b + c)
        const rank = (x: Expr): number =>
          x.e === "arith" ? (x.op === "*" || x.op === "/" || x.op === "%" ? 2 : 1) : 3;
        const me = rank(e);
        const left = rank(e.a) < me ? `(${expr(e.a)})` : expr(e.a);
        const right = rank(e.b) < me || (rank(e.b) === me && e.op === "-") ? `(${expr(e.b)})` : expr(e.b);
        return `${left} ${e.op === "/" ? "//" : e.op} ${right}`;
      }
      case "cmp":
        return `${expr(e.a)} ${e.op === "=" ? "==" : e.op} ${expr(e.b)}`;
      case "sense":
        return `${nameOf(e.name, l)}()`;
      case "not":
        return `not ${e.a.e === "and" || e.a.e === "or" ? `(${expr(e.a)})` : expr(e.a)}`;
      case "and":
      case "or": {
        const side = (x: Expr): string => (x.e === "or" && e.e === "and" ? `(${expr(x)})` : expr(x));
        return `${side(e.a)} ${e.e} ${side(e.b)}`;
      }
      default:
        return "?";
    }
  };
  // the counter of a loop is named by how many loops are around it (i, j, …), also inside a def
  const body = (stmts: readonly Stmt[], depth: number, loops = depth): void => {
    const pad = "    ".repeat(depth);
    if (stmts.length === 0) out.push(`${pad}pass`);
    for (const s of stmts)
      switch (s.s) {
        case "repeat":
          out.push(`${pad}for ${s.counter ?? vars[loops] ?? `i${loops}`} in range(${expr(s.times)}):`);
          body(s.body, depth + 1, loops + 1);
          break;
        case "while":
          out.push(`${pad}while ${expr(s.cond)}:`);
          body(s.body, depth + 1, loops + 1);
          break;
        case "if":
          out.push(`${pad}if ${expr(s.cond)}:`);
          body(s.then, depth + 1, loops + 1);
          if (s.else !== undefined) {
            out.push(`${pad}else:`);
            body(s.else, depth + 1, loops + 1);
          }
          break;
        case "cmd":
          out.push(`${pad}${nameOf(s.name, l)}(${s.args.map((a) => expr(a)).join(", ")})`);
          break;
        case "set":
          out.push(`${pad}${s.name} = ${expr(s.value)}`);
          break;
        case "call":
          out.push(`${pad}${s.name}(${s.args.map((a) => expr(a)).join(", ")})`);
          break;
        case "setAt":
          out.push(`${pad}feld[${expr(s.i)}] = ${expr(s.value)}`);
          break;
        default:
          out.push(`${pad}# ?`);
      }
  };
  // the subprograms first (Python knows a name only after its def), each followed by an empty line
  for (const p of program.procs ?? []) {
    out.push(`def ${p.name}(${p.params.join(", ")}):`);
    body(p.body, 1, 0);
    out.push("");
  }
  if (program.main.length > 0) body(program.main, 0);
  return out.join("\n") + (out.length > 0 ? "\n" : "");
}

// ---------------------------------------------------------------- parsing

/** The values of a call, split at the commas that are not inside brackets. */
function splitArgs(raw: string): string[] {
  if (raw.trim() === "") return [];
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === "(") depth++;
    else if (raw[i] === ")") depth--;
    else if (raw[i] === "," && depth === 0) {
      out.push(raw.slice(from, i).trim());
      from = i + 1;
    }
  }
  out.push(raw.slice(from).trim());
  return out;
}
/** The message for a call with the wrong number of values: one parameter, or several. */
const callKey = (count: number): string => (count === 1 ? "fail-text-call-arg" : "fail-text-call-args");
/** Whether an expression reads the variable. */
function uses(e: Expr, name: string): boolean {
  switch (e.e) {
    case "var":
      return e.name === name;
    case "index":
      return uses(e.i, name);
    case "not":
      return uses(e.a, name);
    case "and":
    case "or":
    case "cmp":
    case "arith":
      return uses(e.a, name) || uses(e.b, name);
    default:
      return false;
  }
}

interface Line {
  n: number;
  indent: number;
  text: string;
}

class Stop extends Error {
  readonly error: TextError;
  constructor(error: TextError) {
    super(error.why.key);
    this.error = error;
  }
}
const fail = (n: number, key: string, params: Record<string, string | number> = {}): never => {
  throw new Stop({ line: n, why: { key, params: { line: n, ...params } } });
};

/** The program of a text, or the first error with its line. */
export function parse(text: string, v: Vocabulary): { program: Program } | { error: TextError } {
  try {
    if (text.length > MAX_TEXT) fail(1, "fail-text-long", { max: MAX_TEXT });
    const lines: Line[] = [];
    text.split("\n").forEach((raw, i) => {
      const n = i + 1;
      const noComment = raw.replace(/#.*$/, "").replace(/\s+$/, "");
      if (noComment.trim() === "") return;
      const lead = /^\s*/.exec(noComment)?.[0] ?? "";
      if (lead.includes("\t")) fail(n, "fail-text-tab");
      // a space of another kind (pasted from a web page): it would look like an indent and not be one
      if (/[^ ]/.test(lead) || /[\u00a0\u2000-\u200b\u3000]/.test(noComment)) fail(n, "fail-text-space");
      const text = noComment.trim();
      // one bracket open and not closed (or closed too often) makes every message after it wrong
      const open = (text.match(/\(/g) ?? []).length - (text.match(/\)/g) ?? []).length;
      if (open > 0) fail(n, "fail-text-bracket");
      if (open < 0) fail(n, "fail-text-bracket-extra");
      if (text.includes(";")) fail(n, "fail-text-semicolon");
      lines.push({ n, indent: lead.length, text });
    });
    if ((lines[0]?.indent ?? 0) > 0) fail((lines[0] as Line).n, "fail-text-indent");
    let at = 0;
    /** The subprograms read so far, in order (a call needs its def above it, as in Python). */
    const procs = new Map<string, Proc>();
    /** The names of all defs of the text: a call to one of them before its def gets its own message. */
    const later = new Set(lines.map((l) => /^def\s+([a-z_]\w*)/.exec(l.text)?.[1]).filter((x) => x !== undefined));
    /** The parameters of the def being read (variables there, also without the block "variable"). */
    let params: readonly string[] = [];
    /** The def being read, and the variables it has set so far (its own, as in Python); null in the main program. */
    let inDef: string | null = null;
    let locals = new Set<string>();
    /** Calls in a def of a def further down (Python looks them up when they run): checked at the end. */
    const pending: { name: string; count: number; n: number }[] = [];
    /** The names of the counters of the loops (they count, but the workshop does not give them a value). */
    let counters = new Set<string>();
    const block = (indent: number): Stmt[] => {
      const out: Stmt[] = [];
      while (at < lines.length) {
        const line = lines[at] as Line;
        if (line.indent < indent) break;
        // deeper than this block: an indent too many, or back out to a depth no block above has
        if (line.indent > indent)
          fail(line.n, at > 0 && (lines[at - 1]?.indent ?? 0) > line.indent ? "fail-text-dedent" : "fail-text-indent");
        at++;
        const s = statement(line, out);
        if (s !== null) out.push(s);
      }
      return out;
    };
    // the body of a line that ends with ":": the next line, indented deeper
    const inner = (line: Line): Stmt[] => {
      const next = lines[at];
      if (next === undefined || next.indent <= line.indent) fail(line.n, "fail-text-no-body");
      return block((next as Line).indent);
    };
    const statement = (line: Line, before: Stmt[]): Stmt | null => {
      const t = line.text;
      const id = `L${line.n}`;
      const head = (word: string): string => {
        // "for i in range(3): vorwaerts()": Python allows it, this workshop wants the body below
        if (!t.endsWith(":")) fail(line.n, /:\s*\S/.test(t) ? "fail-text-same-line" : "fail-text-colon", { kw: word });
        return t.slice(word.length, -1).trim();
      };
      // a word of Python with a capital letter (For, While, If, Else)
      const capital = /^(For|While|If|Else|Elif|Not|And|Or|Pass)\b/.exec(t);
      if (capital !== null) fail(line.n, "fail-text-capital", { kw: (capital[1] ?? "").toLowerCase() });
      if (/^for\b/.test(t)) {
        allow(line.n, "wiederhole", "for");
        const m = /^([A-Za-z_]\w*)\s+in\s+range\s*\((.+)\)$/.exec(head("for"));
        if (m === null) fail(line.n, "fail-text-for");
        if (splitArgs(m?.[2] ?? "").length > 1) fail(line.n, "fail-text-range-args");
        // the name of the counter: no word of Python, no command (it would hide the command)
        const counter = m?.[1] ?? "";
        if (KEYWORDS.has(counter) || irOf(counter) !== undefined) fail(line.n, "fail-text-counter", { fn: counter });
        counters.add(counter);
        const times = expression(m?.[2] ?? "", line.n, "number");
        if (times.e === "num" && (times.value < 1 || times.value > MAX_REPEAT))
          fail(line.n, "fail-text-times", { max: MAX_REPEAT });
        // a task with the array reads the counter (feld[i]); the others do not give it a value
        return {
          s: "repeat",
          times,
          body: inner(line),
          id,
          ...(v.toolbox.includes("feld") ? { counter } : {}),
        };
      }
      if (/^while\b/.test(t)) {
        allow(line.n, "solange", "while");
        return { s: "while", cond: condition(head("while"), line.n), body: inner(line), id };
      }
      if (/^if\b/.test(t)) {
        // no if in this task at all: say so first, not something about its condition
        if (!v.toolbox.includes("wenn") && !v.toolbox.includes("wenn-sonst"))
          fail(line.n, "fail-text-not-here", { fn: "if" });
        const cond = condition(head("if"), line.n);
        const then = inner(line);
        // an else directly after, on the same level
        const next = lines[at];
        if (next !== undefined && next.indent === line.indent && /^else\b/.test(next.text)) {
          allow(line.n, "wenn-sonst", "else");
          at++;
          if (next.text.replace(/\s+/g, "") !== "else:") fail(next.n, "fail-text-colon", { kw: "else" });
          return { s: "if", cond, then, else: inner(next), id };
        }
        // a task with only "wenn … sonst": every if has its else
        if (!v.toolbox.includes("wenn") && v.toolbox.includes("wenn-sonst")) fail(line.n, "fail-text-if-else");
        allow(line.n, "wenn", "if");
        return { s: "if", cond, then, id };
      }
      if (/^def\b/.test(t)) {
        allow(line.n, "unterprogramm", "def");
        if (line.indent > 0) fail(line.n, "fail-text-def-nested");
        const m = /^([A-Za-z_]\w*)\s*\(([^()]*)\)$/.exec(head("def"));
        if (m === null) fail(line.n, "fail-text-def");
        const name = m?.[1] ?? "";
        if (!/^[a-z_]\w*$/.test(name) || KEYWORDS.has(name) || irOf(name) !== undefined || procs.has(name))
          fail(line.n, "fail-text-def-name", { fn: name });
        const list = (m?.[2] ?? "").trim() === "" ? [] : (m?.[2] ?? "").split(",").map((p) => p.trim());
        if (list.length > 0) allow(line.n, "parameter", "def …(…)");
        list.forEach((p) => {
          if (
            !/^[a-z_]\w*$/.test(p) ||
            KEYWORDS.has(p) ||
            irOf(p) !== undefined ||
            p === name ||
            list.indexOf(p) !== list.lastIndexOf(p)
          )
            fail(line.n, "fail-text-param-name", { fn: p });
        });
        // known in its own body (it may call itself), its parameters are variables there; its variables and counters
        // are its own, as in Python
        const proc: Proc = { name, params: list, body: [] };
        procs.set(name, proc);
        const outer = { types, counters };
        types = new Map([...types, ...list.map((p): [string, "number"] => [p, "number"])]);
        counters = new Set();
        params = list;
        inDef = name;
        locals = new Set(list);
        proc.body = inner(line);
        ({ types, counters } = outer);
        params = [];
        inDef = null;
        return null;
      }
      if (/^return\b/.test(t)) fail(line.n, "fail-text-return");
      if (/^elif\b/.test(t)) fail(line.n, "fail-text-elif");
      if (/^else\b/.test(t)) fail(line.n, before.at(-1)?.s === "if" ? "fail-text-else-indent" : "fail-text-else");
      if (t === "pass") return null;
      // feld[i] = value, or feld[i] += value
      const put = /^feld\s*\[(.+)\]\s*(\+=|-=|\*=|=)(?!=)\s*(.*)$/.exec(t);
      if (put !== null) {
        allow(line.n, "feld", "feld[…]");
        if ((put[3] ?? "") === "") fail(line.n, "fail-text-number-expected");
        const i = expression(put[1] ?? "", line.n, "number");
        const value = expression(put[3] ?? "", line.n, "number");
        if (put[2] === "=") return { s: "setAt", i, value, id };
        allow(line.n, "rechne", put[2] ?? "");
        const op = put[2] === "+=" ? "+" : put[2] === "-=" ? "-" : "*";
        return { s: "setAt", i, value: { e: "arith", op, a: { e: "index", i }, b: value }, id };
      }
      // an assignment: name = value, or name += value / name -= value
      const set = /^([\p{L}_][\p{L}\p{N}_]*)\s*(\+=|-=|\*=|=)(?!=)\s*(.*)$/u.exec(t);
      if (set !== null) {
        allow(line.n, "setze", "=");
        const name = set[1] ?? "";
        if (/^\+/.test(set[3] ?? "") && set[2] === "=") fail(line.n, "fail-text-plus-equals", { fn: name });
        if (
          /^[A-Za-z_]\w*$/.test(name) &&
          name !== name.toLowerCase() &&
          !KEYWORDS.has(name) &&
          irOf(name.toLowerCase()) === undefined
        )
          fail(line.n, "fail-text-variable-lower", { fn: name, fnRight: name.toLowerCase() });
        if (!/^[a-z_]\w*$/.test(name) || KEYWORDS.has(name) || irOf(name) !== undefined || counters.has(name))
          fail(line.n, "fail-text-variable-name", { fn: name });
        if ((set[3] ?? "") === "") fail(line.n, "fail-text-number-expected");
        if (/^(not\s+)?(True|False)$/.test((set[3] ?? "").trim())) fail(line.n, "fail-text-true-assign");
        // "=" may give a truth value (frei = not wand_voraus()); +=, -=, *= calculate with numbers
        const value = expression(set[3] ?? "", line.n, set[2] === "=" ? "any" : "number");
        // in a def: a variable of the main program can be read, not changed (Python would stop with an error)
        if (inDef !== null && !locals.has(name) && (set[2] !== "=" || uses(value, name)))
          fail(line.n, "fail-text-def-global", { fn: name });
        if (inDef !== null) locals.add(name);
        const kind = isQuestion(value) ? "question" : "number";
        const before = types.get(name);
        if (before !== undefined && before !== kind) fail(line.n, "fail-text-variable-type", { fn: name });
        types.set(name, kind);
        if (set[2] === "=") return { s: "set", name, value, id };
        allow(line.n, "rechne", set[2] ?? "");
        return {
          s: "set",
          name,
          value: {
            e: "arith",
            op: set[2] === "+=" ? "+" : set[2] === "-=" ? "-" : "*",
            a: { e: "var", name },
            b: value,
          },
          id,
        };
      }
      // a calculation that goes nowhere: "seite + 10", "seite == seite + 10", "seite + 10 = seite"
      if (
        v.toolbox.includes("setze") &&
        /^[a-z_]\w*\s*(\+|-|\*|==|=)/.test(t) &&
        irOf(/^\w+/.exec(t)?.[0] ?? "") === undefined
      )
        fail(line.n, "fail-text-assign");
      return command(t, line.n, id);
    };
    const allow = (n: number, block: string, word: string): void => {
      if (!v.toolbox.includes(block)) fail(n, "fail-text-not-here", { fn: word });
    };
    const command = (t: string, n: number, id: string): Stmt => {
      // a call of a subprogram: its def above (or, inside a def, further down), as many values as parameters
      const call = /^([a-z_]\w*)\s*\((.*)\)$/.exec(t);
      const callee = call?.[1] ?? "";
      if (call !== null && (procs.has(callee) || later.has(callee))) {
        const args = splitArgs(call[2] ?? "");
        const proc = procs.get(callee);
        if (proc === undefined) {
          if (inDef === null) fail(n, "fail-text-def-later", { fn: callee });
          pending.push({ name: callee, count: args.length, n });
        } else if (args.length !== proc.params.length)
          fail(n, proc.params.length === 0 ? "fail-text-no-args" : callKey(proc.params.length), {
            fn: callee,
            count: proc.params.length,
          });
        return { s: "call", name: callee, args: args.map((a) => expression(a, n, "number")), id };
      }
      if (/^(True|False)\b/.test(t)) fail(n, "fail-text-true");
      // feld(i) = … : the round brackets of a command where the locker takes square ones
      if (/^feld\s*\(/.test(t) && v.toolbox.includes("feld")) fail(n, "fail-text-feld-brackets");
      const first = /^[a-zäöü]+/i.exec(t)?.[0]?.toLowerCase() ?? "";
      if (GERMAN[first] !== undefined) fail(n, "fail-text-german", { fn: first, kw: GERMAN[first] ?? "" });
      // "drehe rechts(60)": a space where the name has "_"; "gehe 50": the number without brackets
      const two = /^([A-Za-z]+)\s+([A-Za-z]+)/.exec(t);
      if (two !== null && irOf(`${two[1]}_${two[2]}`) !== undefined)
        fail(n, "fail-text-underscore", { fn: `${two[1]}_${two[2]}` });
      const bare = /^([A-Za-z_]\w*)\s+(\d+)$/.exec(t);
      if (bare !== null && irOf(bare[1] ?? "") !== undefined)
        fail(n, "fail-text-number-brackets", { fn: bare[1] ?? "", n: bare[2] ?? "" });
      // a name with ä, ö, ü or ß, or with a capital letter: say how it is written
      const word = /^([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)/.exec(t)?.[1] ?? "";
      const plain = word.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
      if (word !== "" && word !== plain && irOf(plain) !== undefined)
        fail(n, "fail-text-spelling", { fn: word, fnRight: plain });
      const m = /^([A-Za-z_]\w*)\s*(\(([^()]*)\))?$/.exec(t);
      if (m === null) fail(n, "fail-text-statement");
      const name = m?.[1] ?? "";
      const ir = irOf(name);
      // a call of a subprogram: its def above, as many values as it has parameters
      const proc = procs.get(name);
      if (proc !== undefined) {
        if (m?.[2] === undefined) fail(n, "fail-text-parens", { fn: name });
        const raw = (m?.[3] ?? "").trim();
        const args = raw === "" ? [] : raw.split(",").map((a) => a.trim());
        if (args.length !== proc.params.length)
          fail(n, proc.params.length === 0 ? "fail-text-no-args" : callKey(proc.params.length), {
            fn: name,
            count: proc.params.length,
          });
        return { s: "call", name, args: args.map((a) => expression(a, n, "number")), id };
      }
      if (ir === undefined && later.has(name)) fail(n, "fail-text-def-later", { fn: name });
      if (ir !== undefined && v.sensors[ir] !== undefined) fail(n, "fail-text-question", { fn: name });
      if (ir === undefined || v.commands[ir] === undefined) fail(n, "fail-text-unknown", { fn: name });
      if (m?.[2] === undefined) fail(n, "fail-text-parens", { fn: name });
      const ir2 = ir as string;
      if (!v.toolbox.includes(ir2)) fail(n, "fail-text-not-here", { fn: `${name}()` });
      const raw = (m?.[3] ?? "").trim();
      const args = raw === "" ? [] : raw.split(",").map((a) => a.trim());
      const count = v.commands[ir2] ?? 0;
      if (args.length !== count) fail(n, count === 0 ? "fail-text-no-args" : "fail-text-args", { fn: name, count });
      return {
        s: "cmd",
        name: ir2,
        args: args.map((a, k): Expr => {
          const [min, max] = v.ranges?.[ir2]?.[k] ?? [0, 1000];
          if (/^-\d+$/.test(a)) fail(n, "fail-text-range", { fn: name, min, max });
          // a number written out: whole, in its range; else a calculation with variables (checked as it runs)
          if (/^\d+[.,]\d*$|^\d+\s*[a-z%°]+$|^0\d+$/i.test(a)) fail(n, "fail-text-number", { fn: name });
          const e = expression(a, n, "number");
          if (e.e === "num" && (e.value < min || e.value > max)) fail(n, "fail-text-range", { fn: name, min, max });
          return e;
        }),
        id,
      };
    };
    /** The kind of each variable, from its first assignment: a number, or a truth value (a question). */
    let types = new Map<string, "number" | "question">();
    /** Whether an expression is a question (yes or no) or a number. */
    const isQuestion = (e: Expr): boolean =>
      e.e === "sense" ||
      e.e === "not" ||
      e.e === "and" ||
      e.e === "or" ||
      e.e === "cmp" ||
      (e.e === "var" && types.get(e.name) === "question");
    /** An expression: a question (`want` "question"), a number (`want` "number") or either (`want` "any"). */
    const expression = (src: string, n: number, want: "question" | "number" | "any"): Expr => {
      if (/(^|[^=!<>])=([^=]|$)/.test(src)) fail(n, "fail-text-equals");
      const tokens = src.match(/\d+|==|!=|<=|>=|[A-Za-z_]\w*|\S/g) ?? [];
      let k = 0;
      const peek = (): string | undefined => tokens[k];
      const question = (e: Expr): Expr => (isQuestion(e) ? e : fail(n, "fail-text-condition"));
      const number = (e: Expr): Expr => (isQuestion(e) ? fail(n, "fail-text-number-expected") : e);
      const or = (): Expr => {
        let a = and();
        while (peek() === "or") {
          k++;
          a = { e: "or", a: question(a), b: question(and()) };
        }
        return a;
      };
      const and = (): Expr => {
        let a = not();
        while (peek() === "and") {
          k++;
          a = { e: "and", a: question(a), b: question(not()) };
        }
        return a;
      };
      const not = (): Expr => {
        if (peek() === "not") {
          k++;
          allow(n, "nicht", "not");
          return { e: "not", a: question(not()) };
        }
        return compare();
      };
      const OPS: Record<string, "<" | "<=" | "=" | "!=" | ">=" | ">"> = {
        "<": "<",
        "<=": "<=",
        "==": "=",
        "!=": "!=",
        ">=": ">=",
        ">": ">",
      };
      const compare = (): Expr => {
        const a = sum();
        const op = OPS[peek() ?? ""];
        if (op === undefined) return a;
        k++;
        allow(n, "vergleich", "==, <, >");
        const cmp: Expr = { e: "cmp", op, a: number(a), b: number(sum()) };
        if (OPS[peek() ?? ""] !== undefined) fail(n, "fail-text-chain");
        return cmp;
      };
      const sum = (): Expr => {
        let a = product();
        while (peek() === "+" || peek() === "-") {
          const op = tokens[k++] as "+" | "-";
          allow(n, "rechne", op);
          a = { e: "arith", op, a: number(a), b: number(product()) };
        }
        return a;
      };
      const product = (): Expr => {
        let a = atom();
        if (peek() === "/" || peek() === "%") fail(n, "fail-text-divide");
        while (peek() === "*") {
          k++;
          allow(n, "rechne", "*");
          a = { e: "arith", op: "*", a: number(a), b: number(atom()) };
        }
        return a;
      };
      const atom = (): Expr => {
        const t = tokens[k++];
        if (t === "(") {
          const e = or();
          if (tokens[k++] !== ")") fail(n, "fail-text-condition");
          return e;
        }
        if (t === "-") {
          allow(n, "rechne", "-");
          const a = atom();
          return { e: "arith", op: "-", a: { e: "num", value: 0 }, b: number(a) };
        }
        if (t !== undefined && /^\d+$/.test(t) && tokens[k] === ".") return fail(n, "fail-text-whole");
        if (t !== undefined && /^\d+$/.test(t)) {
          if (!/^(0|[1-9]\d*)$/.test(t)) fail(n, "fail-text-whole");
          return { e: "num", value: Number(t) };
        }
        if (t === "/" || t === "%") return fail(n, "fail-text-divide");
        if (t === undefined || !/^[A-Za-z_]\w*$/.test(t))
          return fail(n, want === "question" ? "fail-text-condition" : "fail-text-number-expected");
        if (GERMAN[t] !== undefined) return fail(n, "fail-text-german", { fn: t, kw: GERMAN[t] ?? "" });
        if (t === "True" || t === "False") return fail(n, "fail-text-true");
        if (t === "feld") {
          allow(n, "feld", "feld[…]");
          if (tokens[k] !== "[") return fail(n, "fail-text-feld-brackets");
          k++;
          const i = number(or());
          if (tokens[k++] !== "]") return fail(n, "fail-text-feld-brackets");
          return { e: "index", i };
        }
        if (t === "len") {
          allow(n, "feld", "len(feld)");
          if (tokens[k] !== "(" || tokens[k + 1] !== "feld" || tokens[k + 2] !== ")") return fail(n, "fail-text-len");
          k += 3;
          return { e: "len" };
        }
        const joined = `${t}_${tokens[k] ?? ""}`;
        if (/^[A-Za-z]+$/.test(tokens[k] ?? "") && irOf(joined) !== undefined)
          return fail(n, "fail-text-underscore", { fn: joined });
        const ir = irOf(t);
        // a name without brackets that is no command: a variable
        if (counters.has(t)) {
          if (v.toolbox.includes("feld")) return { e: "var", name: t };
          return fail(n, "fail-text-counter-use", { fn: t });
        }
        if (ir === undefined && tokens[k] !== "(" && (v.toolbox.includes("variable") || params.includes(t))) {
          if (KEYWORDS.has(t))
            return fail(n, want === "question" ? "fail-text-condition" : "fail-text-number-expected");
          return { e: "var", name: t };
        }
        // inside a def, a name it does not know: perhaps meant as its parameter
        if (ir === undefined && inDef !== null && tokens[k] !== "(" && v.toolbox.includes("parameter"))
          return fail(n, "fail-text-not-param", { fn: t, kw: inDef });
        if (ir === undefined || v.sensors[ir] === undefined)
          return fail(
            n,
            ir !== undefined && v.commands[ir] !== undefined ? "fail-text-not-question" : "fail-text-unknown",
            {
              fn: t,
            },
          );
        if (tokens[k] !== "(" || tokens[k + 1] !== ")") return fail(n, "fail-text-parens", { fn: t });
        k += 2;
        if (!v.toolbox.includes(ir)) fail(n, "fail-text-not-here", { fn: `${t}()` });
        return { e: "sense", name: ir, args: [] };
      };
      if (tokens.length === 0) fail(n, want === "question" ? "fail-text-condition" : "fail-text-number-expected");
      const e = or();
      if (k < tokens.length) fail(n, want === "question" ? "fail-text-condition" : "fail-text-number-expected");
      return want === "question" ? question(e) : want === "number" ? number(e) : e;
    };
    const condition = (src: string, n: number): Expr => expression(src, n, "question");
    const main = block(0);
    if (at < lines.length) fail((lines[at] as Line).n, "fail-text-dedent");
    for (const c of pending) {
      const count = procs.get(c.name)?.params.length ?? 0;
      if (c.count !== count) fail(c.n, count === 0 ? "fail-text-no-args" : callKey(count), { fn: c.name, count });
    }
    return { program: procs.size > 0 ? { main, procs: [...procs.values()] } : { main } };
  } catch (e) {
    if (e instanceof Stop) return { error: e.error };
    throw e;
  }
}

/**
 * The program with the line of the printed text as id on each statement ("L3" is line 3), so the line that ran can be
 * marked and a trace table can name a line. Unchanged when the text does not parse again (it always should).
 */
export function withLines(program: Program, v: Omit<Vocabulary, "toolbox">): Program {
  const toolbox = [
    ...Object.keys(v.commands),
    ...Object.keys(v.sensors),
    ...["wiederhole", "solange", "wenn", "wenn-sonst", "nicht", "setze", "variable", "rechne", "vergleich"],
    ...["unterprogramm", "parameter", "feld"],
  ];
  const r = parse(print(program, "de"), { ...v, toolbox });
  return "program" in r ? r.program : program;
}
