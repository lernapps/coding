// The text language of the workshop: a small part of Python. Kiko's commands are functions in the page's language
// (vorwaerts() / forward()), the Python words stay as they are: for … in range(n):, while …:, if …: / else:, not, and,
// or (and/or without a block of their own), pass, and # for a comment. Blocks are indented (4 spaces a level, as Python's style guide says; any consistent
// number of spaces works). Parsed to the same IR as the blocks, without eval; every error names its line and reason.
import type { Expr, Program, Stmt } from "./ir.ts";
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
  "weg-frei": { de: "weg_frei", en: "way_clear" },
  gehe: { de: "gehe", en: "move" },
  "drehe-links-um": { de: "drehe_links", en: "turn_left" },
  "drehe-rechts-um": { de: "drehe_rechts", en: "turn_right" },
  "stift-hoch": { de: "stift_hoch", en: "pen_up" },
  "stift-runter": { de: "stift_runter", en: "pen_down" },
  farbe: { de: "farbe", en: "colour" },
};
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
  const vars = ["i", "j", "k", "m", "n"];
  const expr = (e: Expr | undefined): string => {
    if (e === undefined) return "?";
    switch (e.e) {
      case "num":
        return String(e.value);
      case "var":
        return e.name;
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
  const body = (stmts: readonly Stmt[], depth: number): void => {
    const pad = "    ".repeat(depth);
    if (stmts.length === 0) out.push(`${pad}pass`);
    for (const s of stmts)
      switch (s.s) {
        case "repeat":
          out.push(`${pad}for ${vars[depth] ?? `i${depth}`} in range(${expr(s.times)}):`);
          body(s.body, depth + 1);
          break;
        case "while":
          out.push(`${pad}while ${expr(s.cond)}:`);
          body(s.body, depth + 1);
          break;
        case "if":
          out.push(`${pad}if ${expr(s.cond)}:`);
          body(s.then, depth + 1);
          if (s.else !== undefined) {
            out.push(`${pad}else:`);
            body(s.else, depth + 1);
          }
          break;
        case "cmd":
          out.push(`${pad}${nameOf(s.name, l)}(${s.args.map((a) => expr(a)).join(", ")})`);
          break;
        default:
          out.push(`${pad}# ?`);
      }
  };
  if (program.main.length > 0) body(program.main, 0);
  return out.join("\n") + (out.length > 0 ? "\n" : "");
}

// ---------------------------------------------------------------- parsing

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
      const lead = /^[ \t]*/.exec(noComment)?.[0] ?? "";
      if (lead.includes("\t")) fail(n, "fail-text-tab");
      lines.push({ n, indent: lead.length, text: noComment.trim() });
    });
    let at = 0;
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
        if (!t.endsWith(":")) fail(line.n, "fail-text-colon", { word });
        return t.slice(word.length, -1).trim();
      };
      if (/^for\b/.test(t)) {
        allow(line.n, "wiederhole", "for");
        const m = /^[A-Za-z_]\w*\s+in\s+range\s*\(\s*(\d+)\s*\)$/.exec(head("for"));
        if (m === null) fail(line.n, "fail-text-for");
        const times = Number(m?.[1]);
        if (times < 1 || times > MAX_REPEAT) fail(line.n, "fail-text-times", { max: MAX_REPEAT });
        return { s: "repeat", times: { e: "num", value: times }, body: inner(line), id };
      }
      if (/^while\b/.test(t)) {
        allow(line.n, "solange", "while");
        return { s: "while", cond: condition(head("while"), line.n), body: inner(line), id };
      }
      if (/^if\b/.test(t)) {
        const cond = condition(head("if"), line.n);
        const then = inner(line);
        // an else directly after, on the same level
        const next = lines[at];
        if (next !== undefined && next.indent === line.indent && /^else\b/.test(next.text)) {
          allow(line.n, "wenn-sonst", "else");
          at++;
          if (next.text.replace(/\s+/g, "") !== "else:") fail(next.n, "fail-text-colon", { word: "else" });
          return { s: "if", cond, then, else: inner(next), id };
        }
        // a task with only "wenn … sonst": every if has its else
        if (!v.toolbox.includes("wenn") && v.toolbox.includes("wenn-sonst")) fail(line.n, "fail-text-if-else");
        allow(line.n, "wenn", "if");
        return { s: "if", cond, then, id };
      }
      if (/^elif\b/.test(t)) fail(line.n, "fail-text-elif");
      if (/^else\b/.test(t)) fail(line.n, before.at(-1)?.s === "if" ? "fail-text-else-indent" : "fail-text-else");
      if (t === "pass") return null;
      return command(t, line.n, id);
    };
    const allow = (n: number, block: string, word: string): void => {
      if (!v.toolbox.includes(block)) fail(n, "fail-text-not-here", { name: word });
    };
    const command = (t: string, n: number, id: string): Stmt => {
      const m = /^([A-Za-z_]\w*)\s*(\((.*)\))?$/.exec(t);
      if (m === null) fail(n, "fail-text-statement");
      const name = m?.[1] ?? "";
      const ir = irOf(name);
      if (ir !== undefined && v.sensors[ir] !== undefined) fail(n, "fail-text-question", { name });
      if (ir === undefined || v.commands[ir] === undefined) fail(n, "fail-text-unknown", { name });
      if (m?.[2] === undefined) fail(n, "fail-text-parens", { name });
      const ir2 = ir as string;
      if (!v.toolbox.includes(ir2)) fail(n, "fail-text-not-here", { name: `${name}()` });
      const raw = (m?.[3] ?? "").trim();
      const args = raw === "" ? [] : raw.split(",").map((a) => a.trim());
      const count = v.commands[ir2] ?? 0;
      if (args.length !== count) fail(n, count === 0 ? "fail-text-no-args" : "fail-text-args", { name, count });
      return {
        s: "cmd",
        name: ir2,
        args: args.map((a, k) => {
          if (!/^\d+$/.test(a)) fail(n, "fail-text-number", { name });
          const value = Number(a);
          const [min, max] = v.ranges?.[ir2]?.[k] ?? [0, 1000];
          if (value < min || value > max) fail(n, "fail-text-range", { name, min, max });
          return { e: "num", value };
        }),
        id,
      };
    };
    const condition = (src: string, n: number): Expr => {
      const tokens = src.match(/\(|\)|[A-Za-z_]\w*|\S/g) ?? [];
      let k = 0;
      const peek = (): string | undefined => tokens[k];
      const or = (): Expr => {
        let a = and();
        while (peek() === "or") {
          k++;
          a = { e: "or", a, b: and() };
        }
        return a;
      };
      const and = (): Expr => {
        let a = not();
        while (peek() === "and") {
          k++;
          a = { e: "and", a, b: not() };
        }
        return a;
      };
      const not = (): Expr => {
        if (peek() === "not") {
          k++;
          allow(n, "nicht", "not");
          return { e: "not", a: not() };
        }
        return atom();
      };
      const atom = (): Expr => {
        const t = tokens[k++];
        if (t === "(") {
          const e = or();
          if (tokens[k++] !== ")") fail(n, "fail-text-condition");
          return e;
        }
        if (t === undefined || !/^[A-Za-z_]\w*$/.test(t)) return fail(n, "fail-text-condition");
        const ir = irOf(t);
        if (ir === undefined || v.sensors[ir] === undefined)
          return fail(
            n,
            ir !== undefined && v.commands[ir] !== undefined ? "fail-text-not-question" : "fail-text-unknown",
            {
              name: t,
            },
          );
        if (tokens[k] !== "(" || tokens[k + 1] !== ")") return fail(n, "fail-text-parens", { name: t });
        k += 2;
        if (!v.toolbox.includes(ir)) fail(n, "fail-text-not-here", { name: `${t}()` });
        return { e: "sense", name: ir, args: [] };
      };
      if (tokens.length === 0) fail(n, "fail-text-condition");
      const e = or();
      if (k < tokens.length) fail(n, "fail-text-condition");
      return e;
    };
    const main = block(lines[0]?.indent ?? 0);
    if (at < lines.length) fail((lines[at] as Line).n, "fail-text-dedent");
    if ((lines[0]?.indent ?? 0) > 0) fail((lines[0] as Line).n, "fail-text-indent");
    return { program: { main } };
  } catch (e) {
    if (e instanceof Stop) return { error: e.error };
    throw e;
  }
}
