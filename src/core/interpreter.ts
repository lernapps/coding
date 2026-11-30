// The interpreter: runs a program of the IR step by step against a world. Its state is plain JSON, so the runtime can
// keep it and a playthrough can expect it. One call of `advance` runs control steps up to the next command of the
// world and that command. The limit of a challenge counts commands of the world (what the learner sees); a hard limit
// of all steps, control steps included, stops a loop that runs without any command.
import type { Expr, Program, Stmt } from "./ir.ts";
import type { Json, Msg } from "./json.ts";
import { isFailure, type World } from "./worlds/types.ts";

/** The most commands of any run. */
export const MAX_COMMANDS = 10_000;
/** The hard limit of all steps of a run, control steps included. */
export const MAX_STEPS = 50_000;
/** The most calls of subprograms inside one another. */
export const MAX_CALLS = 50;

/** The value of a variable: a number, or a truth value (from a question or a comparison). */
export type Value = number | boolean;
/** A counting loop: `left` rounds to go; with a `counter` (for i in range(n)) the name, and the round now (from 0). */
type Loop =
  | { k: "repeat"; left: number; counter?: string; round?: number }
  | { k: "while"; cond: Expr }
  | { k: "proc"; vars: Record<string, Value> };
interface Frame {
  body: Stmt[];
  at: number;
  loop?: Loop;
}

export type RunStatus = "running" | "done" | "crashed" | "limit" | "error";
export interface Run {
  world: Json;
  frames: Frame[];
  vars: Record<string, Value>;
  steps: number;
  /** World commands carried out. */
  commands: number;
  status: RunStatus;
  /** Why it crashed or failed (crashed, limit, error). */
  why?: Msg;
}

export function begin(program: Program, world: World, config: Json): Run {
  return {
    world: world.start(config),
    frames: [{ body: program.main, at: 0 }],
    vars: {},
    steps: 0,
    commands: 0,
    status: "running",
  };
}

class RunError extends Error {
  readonly why: Msg;
  constructor(why: Msg) {
    super(why.key);
    this.why = why;
  }
}

function evaluate(e: Expr, run: Run, world: World, config: Json): number | boolean {
  const num = (x: Expr): number => {
    const v = evaluate(x, run, world, config);
    return typeof v === "number" ? v : v ? 1 : 0;
  };
  const bool = (x: Expr): boolean => {
    const v = evaluate(x, run, world, config);
    return typeof v === "boolean" ? v : v !== 0;
  };
  switch (e.e) {
    case "num":
      return e.value;
    case "empty":
      throw new RunError({ key: "fail-empty-slot", params: { block: "?" } });
    case "var": {
      const v = lookup(run, e.name);
      if (v === undefined) {
        // most often a typo of a variable that has a value
        const near = Object.keys(run.vars).find((k) => close(k, e.name));
        throw new RunError(
          near === undefined
            ? { key: "fail-unknown-variable", params: { name: e.name } }
            : { key: "fail-unknown-variable-typo", params: { name: e.name, known: near } },
        );
      }
      return v;
    }
    case "len":
      return world.sense(run.world, config, "laenge", []) as number;
    case "index": {
      // the array of the world "feld": an element that is not there stops the run
      const i = num(e.i);
      const value = world.sense(run.world, config, "lesen", [i]) as number;
      if (!Number.isInteger(i) || Number.isNaN(value))
        throw new RunError({
          key: "fail-index-range",
          params: { index: String(i), max: (world.sense(run.world, config, "laenge", []) as number) - 1 },
        });
      return value;
    }
    case "sense":
      if (!(e.name in world.sensors)) throw new RunError({ key: "fail-unknown-block", params: { name: e.name } });
      return world.sense(run.world, config, e.name, e.args.map(num));
    case "not":
      return !bool(e.a);
    case "and":
      return bool(e.a) && bool(e.b);
    case "or":
      return bool(e.a) || bool(e.b);
    case "cmp": {
      const a = num(e.a);
      const b = num(e.b);
      return { "<": a < b, "<=": a <= b, "=": a === b, "!=": a !== b, ">=": a >= b, ">": a > b }[e.op];
    }
    case "arith": {
      const a = num(e.a);
      const b = num(e.b);
      if ((e.op === "/" || e.op === "%") && b === 0) throw new RunError({ key: "fail-divide-by-zero" });
      return { "+": a + b, "-": a - b, "*": a * b, "/": a / b, "%": a % b }[e.op];
    }
  }
}

/** Whether two names differ in at most two letters (a typo: one missing, added, swapped or wrong). */
function close(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 2) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) (d[0] as number[])[j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const row = d[i] as number[];
      const up = d[i - 1] as number[];
      row[j] = Math.min((up[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (up[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  return ((d[a.length] as number[])[b.length] ?? 9) <= 2;
}

/** A variable of the subprogram that runs (only its own, as in Python), else of the program. */
function lookup(run: Run, name: string): Value | undefined {
  for (let i = run.frames.length - 1; i >= 0; i--) {
    const loop = run.frames[i]?.loop;
    if (loop?.k === "proc") {
      if (name in loop.vars) return loop.vars[name];
      break;
    }
  }
  return run.vars[name];
}

/** The variables Kiko sees now: those of the subprogram that runs, over those of the program. */
export function visibleVars(run: Run): Record<string, Value> {
  for (let i = run.frames.length - 1; i >= 0; i--) {
    const loop = run.frames[i]?.loop;
    if (loop?.k === "proc") return { ...run.vars, ...loop.vars };
  }
  return run.vars;
}

/** Sets a variable: inside a subprogram its own (a parameter, or a new one), as in Python; else of the program. */
function setVar(run: Run, name: string, value: Value): void {
  const frame = [...run.frames].reverse().find((f) => f.loop?.k === "proc");
  if (frame?.loop?.k === "proc") frame.loop = { k: "proc", vars: { ...frame.loop.vars, [name]: value } };
  else run.vars[name] = value;
}

const truthy = (v: number | boolean): boolean => (typeof v === "boolean" ? v : v !== 0);

/** Runs control steps up to and including the next world command; the run as it is then. */
export function advance(start: Run, program: Program, world: World, config: Json, limit: number): Run {
  if (start.status !== "running") return start;
  const run: Run = { ...start, frames: start.frames.map((f) => ({ ...f })), vars: { ...start.vars } };
  const max = Math.min(limit, MAX_COMMANDS);
  try {
    while (run.frames.length > 0) {
      if (run.commands >= max) return { ...run, status: "limit", why: { key: "fail-limit", params: { steps: max } } };
      if (run.steps >= MAX_STEPS) return { ...run, status: "limit", why: { key: "fail-endless" } };
      const top = run.frames[run.frames.length - 1];
      if (top === undefined) break;
      if (top.at >= top.body.length) {
        run.steps++;
        const loop = top.loop;
        if (loop?.k === "repeat" && loop.left > 1) {
          const round = (loop.round ?? 0) + 1;
          top.loop = {
            k: "repeat",
            left: loop.left - 1,
            ...(loop.counter === undefined ? {} : { counter: loop.counter, round }),
          };
          if (loop.counter !== undefined) setVar(run, loop.counter, round);
          top.at = 0;
        } else if (loop?.k === "while" && truthy(evaluate(loop.cond, run, world, config))) {
          top.at = 0;
        } else run.frames.pop();
        continue;
      }
      const s = top.body[top.at++];
      if (s === undefined) continue;
      run.steps++;
      switch (s.s) {
        case "repeat": {
          const n = Number(evaluate(s.times, run, world, config));
          if (!Number.isFinite(n) || n > 100)
            throw new RunError({ key: "fail-value-times", params: { value: String(n), max: 100 } });
          if (n >= 1 && s.body.length > 0) {
            run.frames.push({
              body: s.body,
              at: 0,
              loop: {
                k: "repeat",
                left: Math.floor(n),
                ...(s.counter === undefined ? {} : { counter: s.counter, round: 0 }),
              },
            });
            if (s.counter !== undefined) setVar(run, s.counter, 0);
          } else if (n >= 1) run.steps += Math.min(Math.floor(n), MAX_STEPS);
          continue;
        }
        case "while":
          if (truthy(evaluate(s.cond, run, world, config)))
            run.frames.push({ body: s.body, at: 0, loop: { k: "while", cond: s.cond } });
          continue;
        case "if": {
          const branch = truthy(evaluate(s.cond, run, world, config)) ? s.then : (s.else ?? []);
          if (branch.length > 0) run.frames.push({ body: branch, at: 0 });
          continue;
        }
        case "set": {
          // Inside a subprogram a variable of its own (a parameter, or a new one), as in Python; else of the program.
          // a question gives a truth value, a calculation a number
          const raw = evaluate(s.value, run, world, config);
          const value: Value = typeof raw === "boolean" ? raw : Number(raw);
          if (typeof value === "number" && (!Number.isFinite(value) || Math.abs(value) > 1e6))
            throw new RunError({ key: "fail-value-big", params: { name: s.name, max: 1000000 } });
          setVar(run, s.name, value);
          // a step of its own: with "Ein Schritt" learners see the line that changed the variable, and its new value
          return run;
        }
        case "setAt": {
          // feld[i] = value: a command of the world "feld", with its range of values
          const i = Number(evaluate(s.i, run, world, config));
          const value = Number(evaluate(s.value, run, world, config));
          const [min, max] = world.ranges?.["schreibe"]?.[1] ?? [-1e6, 1e6];
          if (!Number.isFinite(value) || value < min || value > max)
            throw new RunError({
              key: "fail-value-range",
              params: { block: "feld[…]", value: String(value), min, max },
            });
          const next = world.command(run.world, config, "schreibe", [i, value]);
          run.commands++;
          if (isFailure(next)) return { ...run, status: "crashed", why: next.fail };
          run.world = next;
          return run;
        }
        case "call": {
          const proc = program.procs?.find((p) => p.name === s.name);
          if (proc === undefined) throw new RunError({ key: "fail-unknown-block", params: { name: s.name } });
          // a subprogram that calls itself without end
          if (run.frames.filter((f) => f.loop?.k === "proc").length >= MAX_CALLS)
            throw new RunError({ key: "fail-calls-deep", params: { name: s.name, max: MAX_CALLS } });
          const vars: Record<string, Value> = {};
          proc.params.forEach((p, i) => {
            const arg = s.args[i];
            vars[p] = arg === undefined ? 0 : Number(evaluate(arg, run, world, config));
          });
          run.frames.push({ body: proc.body, at: 0, loop: { k: "proc", vars } });
          continue;
        }
        case "cmd": {
          if (!(s.name in world.commands)) throw new RunError({ key: "fail-unknown-block", params: { name: s.name } });
          const args = s.args.map((a) => Number(evaluate(a, run, world, config)));
          // a number from a calculation: in the range a number written out must have
          args.forEach((value, i) => {
            const [min, max] = world.ranges?.[s.name]?.[i] ?? [-1e6, 1e6];
            if (!Number.isFinite(value) || value < min || value > max)
              throw new RunError({
                key: "fail-value-range",
                params: { block: s.name, value: String(value), min, max },
              });
          });
          const next = world.command(run.world, config, s.name, args);
          run.commands++;
          if (isFailure(next)) return { ...run, status: "crashed", why: next.fail };
          run.world = next;
          if (world.finished?.(next, config) === true) return { ...run, frames: [], status: "done" };
          return run;
        }
      }
    }
  } catch (error) {
    if (error instanceof RunError) return { ...run, status: "error", why: error.why };
    throw error;
  }
  return { ...run, status: "done" };
}

/** The id of the block of the statement that ran last (to highlight it in the editor). */
export function currentBlock(run: Run): string | null {
  for (let i = run.frames.length - 1; i >= 0; i--) {
    const f = run.frames[i];
    const s = f?.body[f.at - 1];
    if (s !== undefined) return s.id ?? null;
  }
  return null;
}

/** Runs a program to its end, without pictures (checks, the check script, playthroughs). */
export function runToEnd(program: Program, world: World, config: Json, limit: number): Run {
  let run = begin(program, world, config);
  while (run.status === "running") run = advance(run, program, world, config, limit);
  return run;
}
