// The program IR v1: a small syntax tree, the same for every world. Blockly produces it (src/ui/blocks.ts), the
// interpreter runs it, and later views (structogram, pseudocode, text) are made from it. Plain JSON.
import { isInt, isObject, type Problem } from "./json.ts";

export type Expr =
  | { e: "num"; value: number }
  /** An empty slot of a block (a "solange" without its question): the program does not run. */
  | { e: "empty" }
  | { e: "var"; name: string }
  /** The element of the world's array at the index (the world "feld"; written feld[i] in the text). */
  | { e: "index"; i: Expr }
  /** The length of the world's array (len(feld)). */
  | { e: "len" }
  | { e: "sense"; name: string; args: Expr[] }
  | { e: "not"; a: Expr }
  | { e: "and" | "or"; a: Expr; b: Expr }
  | { e: "cmp"; op: "<" | "<=" | "=" | "!=" | ">=" | ">"; a: Expr; b: Expr }
  | { e: "arith"; op: "+" | "-" | "*" | "/" | "%"; a: Expr; b: Expr };

/**
 * A statement; `id` is the id of its block in the editor (to highlight it while it runs), ignored otherwise; `locked`
 * (in a start program) keeps the block where it is: it cannot be moved or deleted, only its gaps filled.
 */
export type Stmt = (
  | { s: "cmd"; name: string; args: Expr[] }
  /** `counter`: the name of the loop's counter in a text (for i in range(n)); it counts from 0 where a task allows it. */
  | { s: "repeat"; times: Expr; body: Stmt[]; counter?: string }
  | { s: "while"; cond: Expr; body: Stmt[] }
  | { s: "if"; cond: Expr; then: Stmt[]; else?: Stmt[] }
  | { s: "set"; name: string; value: Expr }
  | { s: "call"; name: string; args: Expr[] }
  /** Puts a value into the element of the world's array at the index (feld[i] = value). */
  | { s: "setAt"; i: Expr; value: Expr }
) & { id?: string; locked?: boolean };

export interface Proc {
  name: string;
  params: string[];
  body: Stmt[];
}

export interface Program {
  main: Stmt[];
  procs?: Proc[];
}

export const EMPTY: Program = { main: [] };

/** At most this many nodes and this depth: a program from a link stays small. */
const MAX_NODES = 500;
const MAX_DEPTH = 24;
const NAME = /^[a-z][a-z0-9-]{0,31}$/;
const CMP = ["<", "<=", "=", "!=", ">=", ">"];
const ARITH = ["+", "-", "*", "/", "%"];

/** Checks a program as it comes from outside; the problems, empty when it is a valid IR v1. */
export function programProblems(value: unknown, path = "program"): Problem[] {
  const problems: Problem[] = [];
  let nodes = 0;
  const bad = (at: string): void => {
    problems.push({ path: at, key: "problem-program" });
  };
  const name = (v: unknown): v is string => typeof v === "string" && NAME.test(v);
  const expr = (v: unknown, at: string, depth: number): void => {
    if (++nodes > MAX_NODES || depth > MAX_DEPTH || !isObject(v)) return bad(at);
    switch (v["e"]) {
      case "num":
        if (typeof v["value"] !== "number" || !Number.isFinite(v["value"])) bad(at);
        return;
      case "empty":
        return;
      case "var":
        if (!name(v["name"])) bad(at);
        return;
      case "len":
        return;
      case "index":
        return expr(v["i"], `${at}.i`, depth + 1);
      case "sense":
        if (!name(v["name"]) || !Array.isArray(v["args"])) return bad(at);
        (v["args"] as unknown[]).forEach((a, i) => expr(a, `${at}.args[${i}]`, depth + 1));
        return;
      case "not":
        return expr(v["a"], `${at}.a`, depth + 1);
      case "and":
      case "or":
        expr(v["a"], `${at}.a`, depth + 1);
        return expr(v["b"], `${at}.b`, depth + 1);
      case "cmp":
      case "arith":
        if (!(v["e"] === "cmp" ? CMP : ARITH).includes(v["op"] as string)) bad(at);
        expr(v["a"], `${at}.a`, depth + 1);
        return expr(v["b"], `${at}.b`, depth + 1);
      default:
        return bad(at);
    }
  };
  const block = (v: unknown, at: string, depth: number): void => {
    if (!Array.isArray(v)) return bad(at);
    v.forEach((s, i) => stmt(s, `${at}[${i}]`, depth));
  };
  const stmt = (v: unknown, at: string, depth: number): void => {
    if (++nodes > MAX_NODES || depth > MAX_DEPTH || !isObject(v)) return bad(at);
    if (v["locked"] !== undefined && typeof v["locked"] !== "boolean") return bad(`${at}.locked`);
    switch (v["s"]) {
      case "cmd":
      case "call":
        if (!name(v["name"]) || !Array.isArray(v["args"])) return bad(at);
        (v["args"] as unknown[]).forEach((a, i) => expr(a, `${at}.args[${i}]`, depth + 1));
        return;
      case "repeat":
        if (v["counter"] !== undefined && !name(v["counter"])) bad(`${at}.counter`);
        expr(v["times"], `${at}.times`, depth + 1);
        return block(v["body"], `${at}.body`, depth + 1);
      case "while":
        expr(v["cond"], `${at}.cond`, depth + 1);
        return block(v["body"], `${at}.body`, depth + 1);
      case "if":
        expr(v["cond"], `${at}.cond`, depth + 1);
        block(v["then"], `${at}.then`, depth + 1);
        if (v["else"] !== undefined) block(v["else"], `${at}.else`, depth + 1);
        return;
      case "set":
        if (!name(v["name"])) bad(at);
        return expr(v["value"], `${at}.value`, depth + 1);
      case "setAt":
        expr(v["i"], `${at}.i`, depth + 1);
        return expr(v["value"], `${at}.value`, depth + 1);
      default:
        return bad(at);
    }
  };
  if (!isObject(value)) return [{ path, key: "problem-program" }];
  block(value["main"], `${path}.main`, 0);
  if (value["procs"] !== undefined) {
    if (!Array.isArray(value["procs"])) bad(`${path}.procs`);
    else
      value["procs"].forEach((p: unknown, i: number) => {
        const at = `${path}.procs[${i}]`;
        if (!isObject(p) || !name(p["name"]) || !Array.isArray(p["params"]) || !p["params"].every(name)) return bad(at);
        block(p["body"], `${at}.body`, 1);
      });
  }
  return problems.slice(0, 5);
}

/** The block type of a statement or expression, as the toolbox names it (number literals are fields, not blocks). */
function blockOf(node: Stmt | Expr): string | null {
  if ("s" in node) {
    switch (node.s) {
      case "cmd":
        return node.name;
      case "repeat":
        return "wiederhole";
      case "while":
        return "solange";
      case "if":
        return node.else === undefined ? "wenn" : "wenn-sonst";
      case "set":
        return "setze";
      case "call":
        return "aufruf";
      case "setAt":
        return "feld";
    }
  }
  switch (node.e) {
    case "num":
    case "empty":
      return null;
    case "sense":
      return node.name;
    case "not":
      return "nicht";
    case "var":
      return "variable";
    case "index":
    case "len":
      return "feld";
    case "and":
    case "or":
      return node.e === "and" ? "und" : "oder";
    case "cmp":
      return "vergleich";
    case "arith":
      return "rechne";
  }
}

function children(node: Stmt | Expr): (Stmt | Expr)[] {
  if ("s" in node) {
    switch (node.s) {
      case "cmd":
      case "call":
        return node.args;
      case "repeat":
        return [node.times, ...node.body];
      case "while":
        return [node.cond, ...node.body];
      case "if":
        return [node.cond, ...node.then, ...(node.else ?? [])];
      case "set":
        return [node.value];
      case "setAt":
        return [node.i, node.value];
    }
  }
  switch (node.e) {
    case "index":
      return [node.i];
    case "sense":
      return node.args;
    case "not":
      return [node.a];
    case "and":
    case "or":
    case "cmp":
    case "arith":
      return [node.a, node.b];
    default:
      return [];
  }
}

/** The blocks a program uses, one entry per block (for `hoechstens-bloecke` and `benutzt-block`). */
/** How a view counts the parts of a program: lines of pseudocode, blocks of a structogram, boxes of a flowchart. */
export type Count = "lines" | "blocks" | "boxes" | "code";

/**
 * The parts of a program in reading order (commands first, then the main program), ids aside, as a view shows them:
 * `lines` with the lines that close a loop, a selection or a command; `blocks` each block with its depth; `boxes` the
 * boxes of a flowchart (start, the end symbol of a counting loop, end), with the depth too. Markers that start with
 * "-" are no part of their own: they tell a block in the else part from one after the selection.
 */
function partsOf(program: Program, by: Count): string[] {
  const out: string[] = [];
  const lines = by === "lines";
  // the lines of the text (Python): no closing lines, "pass" for an empty body
  const code = by === "code";
  const boxes = by === "boxes";
  const key = (v: unknown): string =>
    JSON.stringify(v, (k, x: unknown) => (k === "id" || k === "locked" ? undefined : x));
  const body = (stmts: readonly Stmt[], depth: number): void => {
    if (code && stmts.length === 0) out.push(`pass-${depth}`);
    for (const s of stmts) {
      if (s.s === "repeat" || s.s === "while") {
        out.push(key({ s: s.s, head: s.s === "repeat" ? s.times : s.cond, depth }));
        body(s.body, depth + 1);
        if (lines || (boxes && s.s === "repeat")) out.push(`end-${s.s}-${depth}`);
      } else if (s.s === "if") {
        out.push(key({ s: "if", cond: s.cond, depth }));
        body(s.then, depth + 1);
        if (lines || code) {
          if (s.else !== undefined) out.push(`else-${depth}`);
        } else out.push(`-else-${depth}`);
        if (!code || s.else !== undefined) body(s.else ?? [], depth + 1);
        if (lines) out.push("end-if");
      } else out.push(key({ ...s, depth }));
    }
  };
  for (const p of program.procs ?? []) {
    out.push(key({ proc: p.name, params: p.params }));
    body(p.body, 1);
    if (by !== "blocks" && by !== "code") out.push("end-proc");
  }
  if (boxes) out.push("start");
  body(program.main, 0);
  return out;
}

/**
 * Where two programs first differ, from 1, counted as the view shows them (see `Count`); null when they have the same
 * structure.
 */
export function firstDifference(a: Program, b: Program, by: Count = "lines"): number | null {
  return differenceOf(a, b, by)?.at ?? null;
}

/**
 * Where two programs first differ (as `firstDifference`), and whether the part there says the same and only stands at
 * another depth: inside a loop or a selection instead of after it, or the reverse.
 */
export function differenceOf(a: Program, b: Program, by: Count = "lines"): { at: number; nesting: boolean } | null {
  const x = partsOf(a, by);
  const y = partsOf(b, by);
  const count = (list: string[], i: number): number => list.slice(0, i).filter((k) => !k.startsWith("-")).length;
  const bare = (k: string | undefined): string | undefined => k?.replace(/,?"depth":\d+/, "");
  for (let i = 0; i < Math.max(x.length, y.length); i++)
    if (x[i] !== y[i]) {
      const nesting = x[i]?.startsWith("{") === true && bare(x[i]) === bare(y[i]);
      return { at: count(x, i) + 1, nesting };
    }
  return null;
}

/** How many lines of the text of `b` differ from those of `a` (a line added or removed shifts the ones after it). */
export function changedLines(a: Program, b: Program): number {
  const x = partsOf(a, "code");
  const y = partsOf(b, "code");
  let n = 0;
  for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) n++;
  return n;
}

/** How the view `ansicht` counts its parts. */
export const countOf = (ansicht: string): Count =>
  ansicht === "pseudocode" ? "lines" : ansicht === "pap" ? "boxes" : ansicht === "text" ? "code" : "blocks";

export function blocksOf(program: Program): string[] {
  const out: string[] = [];
  const walk = (node: Stmt | Expr): void => {
    const type = blockOf(node);
    if (type !== null) out.push(type);
    children(node).forEach(walk);
  };
  program.main.forEach(walk);
  for (const p of program.procs ?? []) p.body.forEach(walk);
  return out;
}

export { isInt };

/** The block with an empty slot, if any (its toolbox id). */
export function emptySlot(program: Program): string | null {
  let found: string | null = null;
  const walk = (node: Stmt | Expr, owner: string | null): void => {
    if (found !== null) return;
    if ("e" in node && node.e === "empty") {
      found = owner;
      return;
    }
    const type = blockOf(node);
    children(node).forEach((child) => walk(child, type ?? owner));
  };
  program.main.forEach((s) => walk(s, null));
  return found;
}
