// source: 6204cd05235c8c66
import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
// node_modules/@lernapps/tooling/dist/i18n.mjs
/** The text of `key`, with its placeholders filled; a placeholder without a value stays as it is. */
function translator(messages, locale = "de-DE") {
  const numbers = new Intl.NumberFormat(locale);
  return (key, params = {}) =>
    (messages[key] ?? key).replace(/\{(\w+)\}/g, (placeholder, name) => {
      const value = params[name];
      if (value === void 0) return placeholder;
      return typeof value === "number" ? numbers.format(value) : value;
    });
}
// src/core/fits.ts
/** The range of the number in "wiederhole … mal". */
var REPEAT_RANGE = [1, 99];
function fitProblems(program, world, path, text = false) {
  const problems = [];
  const bad = (at, name) => {
    problems.push(
      name === void 0
        ? {
            path: at,
            key: "problem-program",
          }
        : {
            path: at,
            key: "problem-block",
            params: { name },
          },
    );
  };
  const literal = (e, [min, max], at) => {
    if (text && e.e !== "num") return number(e, at);
    if (e.e !== "num" || !Number.isFinite(e.value) || e.value < min || e.value > max)
      problems.push({
        path: at,
        key: "problem-number",
        params: {
          min,
          max,
        },
      });
  };
  const number = (e, at) => {
    if (e.e === "num" || e.e === "var" || e.e === "len") return;
    if (e.e === "index") return number(e.i, `${at}.i`);
    if (e.e === "arith") {
      number(e.a, `${at}.a`);
      return number(e.b, `${at}.b`);
    }
    bad(at);
  };
  const expr = (e, at) => {
    if (e.e === "empty") return;
    if (e.e === "not") return expr(e.a, `${at}.a`);
    if (text && (e.e === "and" || e.e === "or")) {
      expr(e.a, `${at}.a`);
      return expr(e.b, `${at}.b`);
    }
    if (text && e.e === "var") return;
    if (text && e.e === "cmp") {
      number(e.a, `${at}.a`);
      return number(e.b, `${at}.b`);
    }
    if (e.e === "sense" && e.name in world.sensors && e.args.length === 0) return;
    bad(at, e.e === "sense" ? e.name : void 0);
  };
  const block = (stmts, at) =>
    stmts.forEach((s, i) => {
      const here = `${at}[${i}]`;
      switch (s.s) {
        case "cmd": {
          if (!(s.name in world.commands) || s.args.length !== world.commands[s.name]) return bad(here, s.name);
          const ranges = world.ranges?.[s.name] ?? [];
          s.args.forEach((a, j) => literal(a, ranges[j] ?? [-1e6, 1e6], `${here}.args[${j}]`));
          return;
        }
        case "repeat":
          literal(s.times, REPEAT_RANGE, `${here}.times`);
          return block(s.body, `${here}.body`);
        case "while":
          expr(s.cond, `${here}.cond`);
          return block(s.body, `${here}.body`);
        case "if":
          expr(s.cond, `${here}.cond`);
          block(s.then, `${here}.then`);
          if (s.else !== void 0) block(s.else, `${here}.else`);
          return;
        case "set":
          if (text) {
            const v = s.value;
            return v.e === "sense" || v.e === "not" || v.e === "and" || v.e === "or" || v.e === "cmp"
              ? expr(v, `${here}.value`)
              : number(v, `${here}.value`);
          }
          return bad(here);
        case "setAt":
          if (!text) return bad(here);
          number(s.i, `${here}.i`);
          return number(s.value, `${here}.value`);
        case "call": {
          const proc = (program.procs ?? []).find((p) => p.name === s.name);
          if (!text || proc === void 0 || proc.params.length !== s.args.length) return bad(here, s.name);
          s.args.forEach((a, j) => number(a, `${here}.args[${j}]`));
          return;
        }
        default:
          return bad(here);
      }
    });
  block(program.main, `${path}.main`);
  if (!text && (program.procs ?? []).length > 0) bad(`${path}.procs`);
  (program.procs ?? []).forEach((p, i) => {
    if (text) block(p.body, `${path}.procs[${i}].body`);
  });
  return problems.slice(0, 5);
}
// src/core/json.ts
var isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var isInt = (value, min, max) => typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
// src/core/ir.ts
/** At most this many nodes and this depth: a program from a link stays small. */
var MAX_NODES = 500;
var MAX_DEPTH = 24;
var NAME = /^[a-z][a-z0-9-]{0,31}$/;
var CMP = ["<", "<=", "=", "!=", ">=", ">"];
var ARITH = ["+", "-", "*", "/", "%"];
/** Checks a program as it comes from outside; the problems, empty when it is a valid IR v1. */
function programProblems(value, path = "program") {
  const problems = [];
  let nodes = 0;
  const bad = (at) => {
    problems.push({
      path: at,
      key: "problem-program",
    });
  };
  const name = (v) => typeof v === "string" && NAME.test(v);
  const expr = (v, at, depth) => {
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
        v["args"].forEach((a, i) => expr(a, `${at}.args[${i}]`, depth + 1));
        return;
      case "not":
        return expr(v["a"], `${at}.a`, depth + 1);
      case "and":
      case "or":
        expr(v["a"], `${at}.a`, depth + 1);
        return expr(v["b"], `${at}.b`, depth + 1);
      case "cmp":
      case "arith":
        if (!(v["e"] === "cmp" ? CMP : ARITH).includes(v["op"])) bad(at);
        expr(v["a"], `${at}.a`, depth + 1);
        return expr(v["b"], `${at}.b`, depth + 1);
      default:
        return bad(at);
    }
  };
  const block = (v, at, depth) => {
    if (!Array.isArray(v)) return bad(at);
    v.forEach((s, i) => stmt(s, `${at}[${i}]`, depth));
  };
  const stmt = (v, at, depth) => {
    if (++nodes > MAX_NODES || depth > MAX_DEPTH || !isObject(v)) return bad(at);
    if (v["locked"] !== void 0 && typeof v["locked"] !== "boolean") return bad(`${at}.locked`);
    switch (v["s"]) {
      case "cmd":
      case "call":
        if (!name(v["name"]) || !Array.isArray(v["args"])) return bad(at);
        v["args"].forEach((a, i) => expr(a, `${at}.args[${i}]`, depth + 1));
        return;
      case "repeat":
        if (v["counter"] !== void 0 && !name(v["counter"])) bad(`${at}.counter`);
        expr(v["times"], `${at}.times`, depth + 1);
        return block(v["body"], `${at}.body`, depth + 1);
      case "while":
        expr(v["cond"], `${at}.cond`, depth + 1);
        return block(v["body"], `${at}.body`, depth + 1);
      case "if":
        expr(v["cond"], `${at}.cond`, depth + 1);
        block(v["then"], `${at}.then`, depth + 1);
        if (v["else"] !== void 0) block(v["else"], `${at}.else`, depth + 1);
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
  if (!isObject(value))
    return [
      {
        path,
        key: "problem-program",
      },
    ];
  block(value["main"], `${path}.main`, 0);
  if (value["procs"] !== void 0) {
    if (!Array.isArray(value["procs"])) bad(`${path}.procs`);
    else
      value["procs"].forEach((p, i) => {
        const at = `${path}.procs[${i}]`;
        if (!isObject(p) || !name(p["name"]) || !Array.isArray(p["params"]) || !p["params"].every(name)) return bad(at);
        block(p["body"], `${at}.body`, 1);
      });
  }
  return problems.slice(0, 5);
}
/** The block type of a statement or expression, as the toolbox names it (number literals are fields, not blocks). */
function blockOf(node) {
  if ("s" in node)
    switch (node.s) {
      case "cmd":
        return node.name;
      case "repeat":
        return "wiederhole";
      case "while":
        return "solange";
      case "if":
        return node.else === void 0 ? "wenn" : "wenn-sonst";
      case "set":
        return "setze";
      case "call":
        return "aufruf";
      case "setAt":
        return "feld";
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
function children(node) {
  if ("s" in node)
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
/**
 * The parts of a program in reading order (commands first, then the main program), ids aside, as a view shows them:
 * `lines` with the lines that close a loop, a selection or a command; `blocks` each block with its depth; `boxes` the
 * boxes of a flowchart (start, the end symbol of a counting loop, end), with the depth too. Markers that start with
 * "-" are no part of their own: they tell a block in the else part from one after the selection.
 */
function partsOf(program, by) {
  const out = [];
  const lines = by === "lines";
  const code = by === "code";
  const boxes = by === "boxes";
  const key = (v) => JSON.stringify(v, (k, x) => (k === "id" || k === "locked" ? void 0 : x));
  const body = (stmts, depth) => {
    if (code && stmts.length === 0) out.push(`pass-${depth}`);
    for (const s of stmts)
      if (s.s === "repeat" || s.s === "while") {
        out.push(
          key({
            s: s.s,
            head: s.s === "repeat" ? s.times : s.cond,
            depth,
          }),
        );
        body(s.body, depth + 1);
        if (lines || (boxes && s.s === "repeat")) out.push(`end-${s.s}-${depth}`);
      } else if (s.s === "if") {
        out.push(
          key({
            s: "if",
            cond: s.cond,
            depth,
          }),
        );
        body(s.then, depth + 1);
        if (lines || code) {
          if (s.else !== void 0) out.push(`else-${depth}`);
        } else out.push(`-else-${depth}`);
        if (!code || s.else !== void 0) body(s.else ?? [], depth + 1);
        if (lines) out.push("end-if");
      } else
        out.push(
          key({
            ...s,
            depth,
          }),
        );
  };
  for (const p of program.procs ?? []) {
    out.push(
      key({
        proc: p.name,
        params: p.params,
      }),
    );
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
function firstDifference(a, b, by = "lines") {
  return differenceOf(a, b, by)?.at ?? null;
}
/**
 * Where two programs first differ (as `firstDifference`), and whether the part there says the same and only stands at
 * another depth: inside a loop or a selection instead of after it, or the reverse.
 */
function differenceOf(a, b, by = "lines") {
  const x = partsOf(a, by);
  const y = partsOf(b, by);
  const count = (list, i) => list.slice(0, i).filter((k) => !k.startsWith("-")).length;
  const bare = (k) => k?.replace(/,?"depth":\d+/, "");
  for (let i = 0; i < Math.max(x.length, y.length); i++)
    if (x[i] !== y[i]) {
      const nesting = x[i]?.startsWith("{") === true && bare(x[i]) === bare(y[i]);
      return {
        at: count(x, i) + 1,
        nesting,
      };
    }
  return null;
}
/** How many lines of the text of `b` differ from those of `a` (a line added or removed shifts the ones after it). */
function changedLines(a, b) {
  const x = partsOf(a, "code");
  const y = partsOf(b, "code");
  let n = 0;
  for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) n++;
  return n;
}
/** How the view `ansicht` counts its parts. */
var countOf = (ansicht) =>
  ansicht === "pseudocode" ? "lines" : ansicht === "pap" ? "boxes" : ansicht === "text" ? "code" : "blocks";
function blocksOf(program) {
  const out = [];
  const walk = (node) => {
    const type = blockOf(node);
    if (type !== null) out.push(type);
    children(node).forEach(walk);
  };
  program.main.forEach(walk);
  for (const p of program.procs ?? []) p.body.forEach(walk);
  return out;
}
/** The block with an empty slot, if any (its toolbox id). */
function emptySlot(program) {
  let found = null;
  const walk = (node, owner) => {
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
// src/core/worlds/types.ts
var isFailure = (value) => typeof value === "object" && value !== null && "fail" in value;
// src/core/interpreter.ts
/** The most commands of any run. */
var MAX_COMMANDS = 1e4;
/** The hard limit of all steps of a run, control steps included. */
var MAX_STEPS = 5e4;
function begin(program, world, config) {
  return {
    world: world.start(config),
    frames: [
      {
        body: program.main,
        at: 0,
      },
    ],
    vars: {},
    steps: 0,
    commands: 0,
    status: "running",
  };
}
var RunError = class extends Error {
  why;
  constructor(why) {
    super(why.key);
    this.why = why;
  }
};
function evaluate(e, run, world, config) {
  const num = (x) => {
    const v = evaluate(x, run, world, config);
    return typeof v === "number" ? v : v ? 1 : 0;
  };
  const bool = (x) => {
    const v = evaluate(x, run, world, config);
    return typeof v === "boolean" ? v : v !== 0;
  };
  switch (e.e) {
    case "num":
      return e.value;
    case "empty":
      throw new RunError({
        key: "fail-empty-slot",
        params: { block: "?" },
      });
    case "var": {
      const v = lookup(run, e.name);
      if (v === void 0) {
        const near = Object.keys(run.vars).find((k) => close(k, e.name));
        throw new RunError(
          near === void 0
            ? {
                key: "fail-unknown-variable",
                params: { name: e.name },
              }
            : {
                key: "fail-unknown-variable-typo",
                params: {
                  name: e.name,
                  known: near,
                },
              },
        );
      }
      return v;
    }
    case "len":
      return world.sense(run.world, config, "laenge", []);
    case "index": {
      const i = num(e.i);
      const value = world.sense(run.world, config, "lesen", [i]);
      if (!Number.isInteger(i) || Number.isNaN(value))
        throw new RunError({
          key: "fail-index-range",
          params: {
            index: String(i),
            max: world.sense(run.world, config, "laenge", []) - 1,
          },
        });
      return value;
    }
    case "sense":
      if (!(e.name in world.sensors))
        throw new RunError({
          key: "fail-unknown-block",
          params: { name: e.name },
        });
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
      return {
        "<": a < b,
        "<=": a <= b,
        "=": a === b,
        "!=": a !== b,
        ">=": a >= b,
        ">": a > b,
      }[e.op];
    }
    case "arith": {
      const a = num(e.a);
      const b = num(e.b);
      if ((e.op === "/" || e.op === "%") && b === 0) throw new RunError({ key: "fail-divide-by-zero" });
      return {
        "+": a + b,
        "-": a - b,
        "*": a * b,
        "/": a / b,
        "%": a % b,
      }[e.op];
    }
  }
}
/** Whether two names differ in at most two letters (a typo: one missing, added, swapped or wrong). */
function close(a, b) {
  if (Math.abs(a.length - b.length) > 2) return false;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const row = d[i];
      const up = d[i - 1];
      row[j] = Math.min((up[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (up[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  return (d[a.length][b.length] ?? 9) <= 2;
}
/** A variable of the subprogram that runs (only its own, as in Python), else of the program. */
function lookup(run, name) {
  for (let i = run.frames.length - 1; i >= 0; i--) {
    const loop = run.frames[i]?.loop;
    if (loop?.k === "proc") {
      if (name in loop.vars) return loop.vars[name];
      break;
    }
  }
  return run.vars[name];
}
/** Sets a variable: inside a subprogram its own (a parameter, or a new one), as in Python; else of the program. */
function setVar(run, name, value) {
  const frame = [...run.frames].reverse().find((f) => f.loop?.k === "proc");
  if (frame?.loop?.k === "proc")
    frame.loop = {
      k: "proc",
      vars: {
        ...frame.loop.vars,
        [name]: value,
      },
    };
  else run.vars[name] = value;
}
var truthy = (v) => (typeof v === "boolean" ? v : v !== 0);
/** Runs control steps up to and including the next world command; the run as it is then. */
function advance(start, program, world, config, limit) {
  if (start.status !== "running") return start;
  const run = {
    ...start,
    frames: start.frames.map((f) => ({ ...f })),
    vars: { ...start.vars },
  };
  const max = Math.min(limit, MAX_COMMANDS);
  try {
    while (run.frames.length > 0) {
      if (run.commands >= max)
        return {
          ...run,
          status: "limit",
          why: {
            key: "fail-limit",
            params: { steps: max },
          },
        };
      if (run.steps >= 5e4)
        return {
          ...run,
          status: "limit",
          why: { key: "fail-endless" },
        };
      const top = run.frames[run.frames.length - 1];
      if (top === void 0) break;
      if (top.at >= top.body.length) {
        run.steps++;
        const loop = top.loop;
        if (loop?.k === "repeat" && loop.left > 1) {
          const round = (loop.round ?? 0) + 1;
          top.loop = {
            k: "repeat",
            left: loop.left - 1,
            ...(loop.counter === void 0
              ? {}
              : {
                  counter: loop.counter,
                  round,
                }),
          };
          if (loop.counter !== void 0) setVar(run, loop.counter, round);
          top.at = 0;
        } else if (loop?.k === "while" && truthy(evaluate(loop.cond, run, world, config))) top.at = 0;
        else run.frames.pop();
        continue;
      }
      const s = top.body[top.at++];
      if (s === void 0) continue;
      run.steps++;
      switch (s.s) {
        case "repeat": {
          const n = Number(evaluate(s.times, run, world, config));
          if (!Number.isFinite(n) || n > 100)
            throw new RunError({
              key: "fail-value-times",
              params: {
                value: String(n),
                max: 100,
              },
            });
          if (n >= 1 && s.body.length > 0) {
            run.frames.push({
              body: s.body,
              at: 0,
              loop: {
                k: "repeat",
                left: Math.floor(n),
                ...(s.counter === void 0
                  ? {}
                  : {
                      counter: s.counter,
                      round: 0,
                    }),
              },
            });
            if (s.counter !== void 0) setVar(run, s.counter, 0);
          } else if (n >= 1) run.steps += Math.min(Math.floor(n), MAX_STEPS);
          continue;
        }
        case "while":
          if (truthy(evaluate(s.cond, run, world, config)))
            run.frames.push({
              body: s.body,
              at: 0,
              loop: {
                k: "while",
                cond: s.cond,
              },
            });
          continue;
        case "if": {
          const branch = truthy(evaluate(s.cond, run, world, config)) ? s.then : (s.else ?? []);
          if (branch.length > 0)
            run.frames.push({
              body: branch,
              at: 0,
            });
          continue;
        }
        case "set": {
          const raw = evaluate(s.value, run, world, config);
          const value = typeof raw === "boolean" ? raw : Number(raw);
          if (typeof value === "number" && (!Number.isFinite(value) || Math.abs(value) > 1e6))
            throw new RunError({
              key: "fail-value-big",
              params: {
                name: s.name,
                max: 1e6,
              },
            });
          setVar(run, s.name, value);
          return run;
        }
        case "setAt": {
          const i = Number(evaluate(s.i, run, world, config));
          const value = Number(evaluate(s.value, run, world, config));
          const [min, max] = world.ranges?.["schreibe"]?.[1] ?? [-1e6, 1e6];
          if (!Number.isFinite(value) || value < min || value > max)
            throw new RunError({
              key: "fail-value-range",
              params: {
                block: "feld[…]",
                value: String(value),
                min,
                max,
              },
            });
          const next = world.command(run.world, config, "schreibe", [i, value]);
          run.commands++;
          if (isFailure(next))
            return {
              ...run,
              status: "crashed",
              why: next.fail,
            };
          run.world = next;
          return run;
        }
        case "call": {
          const proc = program.procs?.find((p) => p.name === s.name);
          if (proc === void 0)
            throw new RunError({
              key: "fail-unknown-block",
              params: { name: s.name },
            });
          if (run.frames.filter((f) => f.loop?.k === "proc").length >= 50)
            throw new RunError({
              key: "fail-calls-deep",
              params: {
                name: s.name,
                max: 50,
              },
            });
          const vars = {};
          proc.params.forEach((p, i) => {
            const arg = s.args[i];
            vars[p] = arg === void 0 ? 0 : Number(evaluate(arg, run, world, config));
          });
          run.frames.push({
            body: proc.body,
            at: 0,
            loop: {
              k: "proc",
              vars,
            },
          });
          continue;
        }
        case "cmd": {
          if (!(s.name in world.commands))
            throw new RunError({
              key: "fail-unknown-block",
              params: { name: s.name },
            });
          const args = s.args.map((a) => Number(evaluate(a, run, world, config)));
          args.forEach((value, i) => {
            const [min, max] = world.ranges?.[s.name]?.[i] ?? [-1e6, 1e6];
            if (!Number.isFinite(value) || value < min || value > max)
              throw new RunError({
                key: "fail-value-range",
                params: {
                  block: s.name,
                  value: String(value),
                  min,
                  max,
                },
              });
          });
          const next = world.command(run.world, config, s.name, args);
          run.commands++;
          if (isFailure(next))
            return {
              ...run,
              status: "crashed",
              why: next.fail,
            };
          run.world = next;
          if (world.finished?.(next, config) === true)
            return {
              ...run,
              frames: [],
              status: "done",
            };
          return run;
        }
      }
    }
  } catch (error) {
    if (error instanceof RunError)
      return {
        ...run,
        status: "error",
        why: error.why,
      };
    throw error;
  }
  return {
    ...run,
    status: "done",
  };
}
/** The id of the block of the statement that ran last (to highlight it in the editor). */
function currentBlock(run) {
  for (let i = run.frames.length - 1; i >= 0; i--) {
    const f = run.frames[i];
    const s = f?.body[f.at - 1];
    if (s !== void 0) return s.id ?? null;
  }
  return null;
}
/** Runs a program to its end, without pictures (checks, the check script, playthroughs). */
function runToEnd(program, world, config, limit) {
  let run = begin(program, world, config);
  while (run.status === "running") run = advance(run, program, world, config, limit);
  return run;
}
// src/core/text.ts
/** The function name of each command and question of the IR, in German and English. */
var NAMES$1 = {
  vorwaerts: {
    de: "vorwaerts",
    en: "forward",
  },
  links: {
    de: "links",
    en: "left",
  },
  rechts: {
    de: "rechts",
    en: "right",
  },
  "wand-voraus": {
    de: "wand_voraus",
    en: "wall_ahead",
  },
  "wand-links": {
    de: "wand_links",
    en: "wall_left",
  },
  "wand-rechts": {
    de: "wand_rechts",
    en: "wall_right",
  },
  "am-ziel": {
    de: "am_ziel",
    en: "at_goal",
  },
  "weg-frei": {
    de: "weg_frei",
    en: "path_clear",
  },
  gehe: {
    de: "gehe",
    en: "move",
  },
  "drehe-links-um": {
    de: "drehe_links",
    en: "turn_left",
  },
  "drehe-rechts-um": {
    de: "drehe_rechts",
    en: "turn_right",
  },
  "stift-hoch": {
    de: "stift_hoch",
    en: "pen_up",
  },
  "stift-runter": {
    de: "stift_runter",
    en: "pen_down",
  },
  farbe: {
    de: "farbe",
    en: "color",
  },
};
/** Words of the blocks a learner may write for the words of Python. */
var GERMAN = {
  wiederhole: "for",
  solange: "while",
  wenn: "if",
  sonst: "else",
  nicht: "not",
  und: "and",
  oder: "or",
};
/** Words of Python a counter may not be named. */
var KEYWORDS$1 = new Set(
  "False None True and as assert async await break class continue def del elif else except finally for from feld len global if import in is lambda nonlocal not or pass raise return try while with yield print range".split(
    " ",
  ),
);
/** The longest text the workshop reads. */
var MAX_TEXT = 4e3;
/** The most times a counting loop may run (as the number field of the block). */
var MAX_REPEAT = 100;
var lang = (l) => (l === "en" ? "en" : "de");
/** The function name of an IR name in a language. */
var nameOf = (ir, l) => NAMES$1[ir]?.[lang(l)] ?? ir.replace(/-/g, "_");
/** The IR name of a function name (German or English). */
function irOf(name) {
  for (const [ir, n] of Object.entries(NAMES$1)) if (n.de === name || n.en === name) return ir;
}
/** The program as text; each statement gets its line number as id ("L3") in the parse, not here. */
function print(program, l) {
  const out = [];
  const taken = /* @__PURE__ */ new Set();
  const collect = (e) => {
    if (e.e === "var") taken.add(e.name);
    if (e.e === "index") collect(e.i);
    if ("a" in e) collect(e.a);
    if ("b" in e) collect(e.b);
  };
  const scan = (stmts) =>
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
        if (s.counter !== void 0) taken.add(s.counter);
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
  const expr = (e) => {
    if (e === void 0) return "?";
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
        if (e.op === "-" && e.a.e === "num" && e.a.value === 0 && !(e.b.e === "num" && e.b.value === 0)) {
          const inner = expr(e.b);
          return e.b.e === "arith" ? `-(${inner})` : `-${inner}`;
        }
        const rank = (x) => (x.e === "arith" ? (x.op === "*" || x.op === "/" || x.op === "%" ? 2 : 1) : 3);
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
        const side = (x) => (x.e === "or" && e.e === "and" ? `(${expr(x)})` : expr(x));
        return `${side(e.a)} ${e.e} ${side(e.b)}`;
      }
      default:
        return "?";
    }
  };
  const body = (stmts, depth, loops = depth) => {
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
          if (s.else !== void 0) {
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
  for (const p of program.procs ?? []) {
    out.push(`def ${p.name}(${p.params.join(", ")}):`);
    body(p.body, 1, 0);
    out.push("");
  }
  if (program.main.length > 0) body(program.main, 0);
  return out.join("\n") + (out.length > 0 ? "\n" : "");
}
/** The values of a call, split at the commas that are not inside brackets. */
function splitArgs(raw) {
  if (raw.trim() === "") return [];
  const out = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < raw.length; i++)
    if (raw[i] === "(") depth++;
    else if (raw[i] === ")") depth--;
    else if (raw[i] === "," && depth === 0) {
      out.push(raw.slice(from, i).trim());
      from = i + 1;
    }
  out.push(raw.slice(from).trim());
  return out;
}
/** The message for a call with the wrong number of values: one parameter, or several. */
var callKey = (count) => (count === 1 ? "fail-text-call-arg" : "fail-text-call-args");
/** Whether an expression reads the variable. */
function uses(e, name) {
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
var Stop = class extends Error {
  error;
  constructor(error) {
    super(error.why.key);
    this.error = error;
  }
};
var fail = (n, key, params = {}) => {
  throw new Stop({
    line: n,
    why: {
      key,
      params: {
        line: n,
        ...params,
      },
    },
  });
};
/** The program of a text, or the first error with its line. */
function parse$1(text, v) {
  try {
    if (text.length > 4e3) fail(1, "fail-text-long", { max: MAX_TEXT });
    const lines = [];
    text.split("\n").forEach((raw, i) => {
      const n = i + 1;
      const noComment = raw.replace(/#.*$/, "").replace(/\s+$/, "");
      if (noComment.trim() === "") return;
      const lead = /^\s*/.exec(noComment)?.[0] ?? "";
      if (lead.includes("	")) fail(n, "fail-text-tab");
      if (/[^ ]/.test(lead) || /[\u00a0\u2000-\u200b\u3000]/.test(noComment)) fail(n, "fail-text-space");
      const text = noComment.trim();
      const open = (text.match(/\(/g) ?? []).length - (text.match(/\)/g) ?? []).length;
      if (open > 0) fail(n, "fail-text-bracket");
      if (open < 0) fail(n, "fail-text-bracket-extra");
      if (text.includes(";")) fail(n, "fail-text-semicolon");
      lines.push({
        n,
        indent: lead.length,
        text,
      });
    });
    if ((lines[0]?.indent ?? 0) > 0) fail(lines[0].n, "fail-text-indent");
    let at = 0;
    /** The subprograms read so far, in order (a call needs its def above it, as in Python). */
    const procs = /* @__PURE__ */ new Map();
    /** The names of all defs of the text: a call to one of them before its def gets its own message. */
    const later = new Set(lines.map((l) => /^def\s+([a-z_]\w*)/.exec(l.text)?.[1]).filter((x) => x !== void 0));
    /** The parameters of the def being read (variables there, also without the block "variable"). */
    let params = [];
    /** The def being read, and the variables it has set so far (its own, as in Python); null in the main program. */
    let inDef = null;
    let locals = /* @__PURE__ */ new Set();
    /** Calls in a def of a def further down (Python looks them up when they run): checked at the end. */
    const pending = [];
    /** The names of the counters of the loops (they count, but the workshop does not give them a value). */
    let counters = /* @__PURE__ */ new Set();
    const block = (indent) => {
      const out = [];
      while (at < lines.length) {
        const line = lines[at];
        if (line.indent < indent) break;
        if (line.indent > indent)
          fail(line.n, at > 0 && (lines[at - 1]?.indent ?? 0) > line.indent ? "fail-text-dedent" : "fail-text-indent");
        at++;
        const s = statement(line, out);
        if (s !== null) out.push(s);
      }
      return out;
    };
    const inner = (line) => {
      const next = lines[at];
      if (next === void 0 || next.indent <= line.indent) fail(line.n, "fail-text-no-body");
      return block(next.indent);
    };
    const statement = (line, before) => {
      const t = line.text;
      const id = `L${line.n}`;
      const head = (word) => {
        if (!t.endsWith(":")) fail(line.n, /:\s*\S/.test(t) ? "fail-text-same-line" : "fail-text-colon", { kw: word });
        return t.slice(word.length, -1).trim();
      };
      const capital = /^(For|While|If|Else|Elif|Not|And|Or|Pass)\b/.exec(t);
      if (capital !== null) fail(line.n, "fail-text-capital", { kw: (capital[1] ?? "").toLowerCase() });
      if (/^for\b/.test(t)) {
        allow(line.n, "wiederhole", "for");
        const m = /^([A-Za-z_]\w*)\s+in\s+range\s*\((.+)\)$/.exec(head("for"));
        if (m === null) fail(line.n, "fail-text-for");
        if (splitArgs(m?.[2] ?? "").length > 1) fail(line.n, "fail-text-range-args");
        const counter = m?.[1] ?? "";
        if (KEYWORDS$1.has(counter) || irOf(counter) !== void 0) fail(line.n, "fail-text-counter", { fn: counter });
        counters.add(counter);
        const times = expression(m?.[2] ?? "", line.n, "number");
        if (times.e === "num" && (times.value < 1 || times.value > MAX_REPEAT))
          fail(line.n, "fail-text-times", { max: MAX_REPEAT });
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
        return {
          s: "while",
          cond: condition(head("while"), line.n),
          body: inner(line),
          id,
        };
      }
      if (/^if\b/.test(t)) {
        if (!v.toolbox.includes("wenn") && !v.toolbox.includes("wenn-sonst"))
          fail(line.n, "fail-text-not-here", { fn: "if" });
        const cond = condition(head("if"), line.n);
        const then = inner(line);
        const next = lines[at];
        if (next !== void 0 && next.indent === line.indent && /^else\b/.test(next.text)) {
          allow(line.n, "wenn-sonst", "else");
          at++;
          if (next.text.replace(/\s+/g, "") !== "else:") fail(next.n, "fail-text-colon", { kw: "else" });
          return {
            s: "if",
            cond,
            then,
            else: inner(next),
            id,
          };
        }
        if (!v.toolbox.includes("wenn") && v.toolbox.includes("wenn-sonst")) fail(line.n, "fail-text-if-else");
        allow(line.n, "wenn", "if");
        return {
          s: "if",
          cond,
          then,
          id,
        };
      }
      if (/^def\b/.test(t)) {
        allow(line.n, "unterprogramm", "def");
        if (line.indent > 0) fail(line.n, "fail-text-def-nested");
        const m = /^([A-Za-z_]\w*)\s*\(([^()]*)\)$/.exec(head("def"));
        if (m === null) fail(line.n, "fail-text-def");
        const name = m?.[1] ?? "";
        if (!/^[a-z_]\w*$/.test(name) || KEYWORDS$1.has(name) || irOf(name) !== void 0 || procs.has(name))
          fail(line.n, "fail-text-def-name", { fn: name });
        const list = (m?.[2] ?? "").trim() === "" ? [] : (m?.[2] ?? "").split(",").map((p) => p.trim());
        if (list.length > 0) allow(line.n, "parameter", "def …(…)");
        list.forEach((p) => {
          if (
            !/^[a-z_]\w*$/.test(p) ||
            KEYWORDS$1.has(p) ||
            irOf(p) !== void 0 ||
            p === name ||
            list.indexOf(p) !== list.lastIndexOf(p)
          )
            fail(line.n, "fail-text-param-name", { fn: p });
        });
        const proc = {
          name,
          params: list,
          body: [],
        };
        procs.set(name, proc);
        const outer = {
          types,
          counters,
        };
        types = new Map([...types, ...list.map((p) => [p, "number"])]);
        counters = /* @__PURE__ */ new Set();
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
      const put = /^feld\s*\[(.+)\]\s*(\+=|-=|\*=|=)(?!=)\s*(.*)$/.exec(t);
      if (put !== null) {
        allow(line.n, "feld", "feld[…]");
        if ((put[3] ?? "") === "") fail(line.n, "fail-text-number-expected");
        const i = expression(put[1] ?? "", line.n, "number");
        const value = expression(put[3] ?? "", line.n, "number");
        if (put[2] === "=")
          return {
            s: "setAt",
            i,
            value,
            id,
          };
        allow(line.n, "rechne", put[2] ?? "");
        return {
          s: "setAt",
          i,
          value: {
            e: "arith",
            op: put[2] === "+=" ? "+" : put[2] === "-=" ? "-" : "*",
            a: {
              e: "index",
              i,
            },
            b: value,
          },
          id,
        };
      }
      const set = /^([\p{L}_][\p{L}\p{N}_]*)\s*(\+=|-=|\*=|=)(?!=)\s*(.*)$/u.exec(t);
      if (set !== null) {
        allow(line.n, "setze", "=");
        const name = set[1] ?? "";
        if (/^\+/.test(set[3] ?? "") && set[2] === "=") fail(line.n, "fail-text-plus-equals", { fn: name });
        if (
          /^[A-Za-z_]\w*$/.test(name) &&
          name !== name.toLowerCase() &&
          !KEYWORDS$1.has(name) &&
          irOf(name.toLowerCase()) === void 0
        )
          fail(line.n, "fail-text-variable-lower", {
            fn: name,
            fnRight: name.toLowerCase(),
          });
        if (!/^[a-z_]\w*$/.test(name) || KEYWORDS$1.has(name) || irOf(name) !== void 0 || counters.has(name))
          fail(line.n, "fail-text-variable-name", { fn: name });
        if ((set[3] ?? "") === "") fail(line.n, "fail-text-number-expected");
        if (/^(not\s+)?(True|False)$/.test((set[3] ?? "").trim())) fail(line.n, "fail-text-true-assign");
        const value = expression(set[3] ?? "", line.n, set[2] === "=" ? "any" : "number");
        if (inDef !== null && !locals.has(name) && (set[2] !== "=" || uses(value, name)))
          fail(line.n, "fail-text-def-global", { fn: name });
        if (inDef !== null) locals.add(name);
        const kind = isQuestion(value) ? "question" : "number";
        const before = types.get(name);
        if (before !== void 0 && before !== kind) fail(line.n, "fail-text-variable-type", { fn: name });
        types.set(name, kind);
        if (set[2] === "=")
          return {
            s: "set",
            name,
            value,
            id,
          };
        allow(line.n, "rechne", set[2] ?? "");
        return {
          s: "set",
          name,
          value: {
            e: "arith",
            op: set[2] === "+=" ? "+" : set[2] === "-=" ? "-" : "*",
            a: {
              e: "var",
              name,
            },
            b: value,
          },
          id,
        };
      }
      if (
        v.toolbox.includes("setze") &&
        /^[a-z_]\w*\s*(\+|-|\*|==|=)/.test(t) &&
        irOf(/^\w+/.exec(t)?.[0] ?? "") === void 0
      )
        fail(line.n, "fail-text-assign");
      return command(t, line.n, id);
    };
    const allow = (n, block, word) => {
      if (!v.toolbox.includes(block)) fail(n, "fail-text-not-here", { fn: word });
    };
    const command = (t, n, id) => {
      const call = /^([a-z_]\w*)\s*\((.*)\)$/.exec(t);
      const callee = call?.[1] ?? "";
      if (call !== null && (procs.has(callee) || later.has(callee))) {
        const args = splitArgs(call[2] ?? "");
        const proc = procs.get(callee);
        if (proc === void 0) {
          if (inDef === null) fail(n, "fail-text-def-later", { fn: callee });
          pending.push({
            name: callee,
            count: args.length,
            n,
          });
        } else if (args.length !== proc.params.length)
          fail(n, proc.params.length === 0 ? "fail-text-no-args" : callKey(proc.params.length), {
            fn: callee,
            count: proc.params.length,
          });
        return {
          s: "call",
          name: callee,
          args: args.map((a) => expression(a, n, "number")),
          id,
        };
      }
      if (/^(True|False)\b/.test(t)) fail(n, "fail-text-true");
      if (/^feld\s*\(/.test(t) && v.toolbox.includes("feld")) fail(n, "fail-text-feld-brackets");
      const first = /^[a-zäöü]+/i.exec(t)?.[0]?.toLowerCase() ?? "";
      if (GERMAN[first] !== void 0)
        fail(n, "fail-text-german", {
          fn: first,
          kw: GERMAN[first] ?? "",
        });
      const two = /^([A-Za-z]+)\s+([A-Za-z]+)/.exec(t);
      if (two !== null && irOf(`${two[1]}_${two[2]}`) !== void 0)
        fail(n, "fail-text-underscore", { fn: `${two[1]}_${two[2]}` });
      const bare = /^([A-Za-z_]\w*)\s+(\d+)$/.exec(t);
      if (bare !== null && irOf(bare[1] ?? "") !== void 0)
        fail(n, "fail-text-number-brackets", {
          fn: bare[1] ?? "",
          n: bare[2] ?? "",
        });
      const word = /^([A-Za-zÄÖÜäöüß_][\wÄÖÜäöüß]*)/.exec(t)?.[1] ?? "";
      const plain = word.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
      if (word !== "" && word !== plain && irOf(plain) !== void 0)
        fail(n, "fail-text-spelling", {
          fn: word,
          fnRight: plain,
        });
      const m = /^([A-Za-z_]\w*)\s*(\(([^()]*)\))?$/.exec(t);
      if (m === null) fail(n, "fail-text-statement");
      const name = m?.[1] ?? "";
      const ir = irOf(name);
      const proc = procs.get(name);
      if (proc !== void 0) {
        if (m?.[2] === void 0) fail(n, "fail-text-parens", { fn: name });
        const raw = (m?.[3] ?? "").trim();
        const args = raw === "" ? [] : raw.split(",").map((a) => a.trim());
        if (args.length !== proc.params.length)
          fail(n, proc.params.length === 0 ? "fail-text-no-args" : callKey(proc.params.length), {
            fn: name,
            count: proc.params.length,
          });
        return {
          s: "call",
          name,
          args: args.map((a) => expression(a, n, "number")),
          id,
        };
      }
      if (ir === void 0 && later.has(name)) fail(n, "fail-text-def-later", { fn: name });
      if (ir !== void 0 && v.sensors[ir] !== void 0) fail(n, "fail-text-question", { fn: name });
      if (ir === void 0 || v.commands[ir] === void 0) fail(n, "fail-text-unknown", { fn: name });
      if (m?.[2] === void 0) fail(n, "fail-text-parens", { fn: name });
      const ir2 = ir;
      if (!v.toolbox.includes(ir2)) fail(n, "fail-text-not-here", { fn: `${name}()` });
      const raw = (m?.[3] ?? "").trim();
      const args = raw === "" ? [] : raw.split(",").map((a) => a.trim());
      const count = v.commands[ir2] ?? 0;
      if (args.length !== count)
        fail(n, count === 0 ? "fail-text-no-args" : "fail-text-args", {
          fn: name,
          count,
        });
      return {
        s: "cmd",
        name: ir2,
        args: args.map((a, k) => {
          const [min, max] = v.ranges?.[ir2]?.[k] ?? [0, 1e3];
          if (/^-\d+$/.test(a))
            fail(n, "fail-text-range", {
              fn: name,
              min,
              max,
            });
          if (/^\d+[.,]\d*$|^\d+\s*[a-z%°]+$|^0\d+$/i.test(a)) fail(n, "fail-text-number", { fn: name });
          const e = expression(a, n, "number");
          if (e.e === "num" && (e.value < min || e.value > max))
            fail(n, "fail-text-range", {
              fn: name,
              min,
              max,
            });
          return e;
        }),
        id,
      };
    };
    /** The kind of each variable, from its first assignment: a number, or a truth value (a question). */
    let types = /* @__PURE__ */ new Map();
    /** Whether an expression is a question (yes or no) or a number. */
    const isQuestion = (e) =>
      e.e === "sense" ||
      e.e === "not" ||
      e.e === "and" ||
      e.e === "or" ||
      e.e === "cmp" ||
      (e.e === "var" && types.get(e.name) === "question");
    /** An expression: a question (`want` "question"), a number (`want` "number") or either (`want` "any"). */
    const expression = (src, n, want) => {
      if (/(^|[^=!<>])=([^=]|$)/.test(src)) fail(n, "fail-text-equals");
      const tokens = src.match(/\d+|==|!=|<=|>=|[A-Za-z_]\w*|\S/g) ?? [];
      let k = 0;
      const peek = () => tokens[k];
      const question = (e) => (isQuestion(e) ? e : fail(n, "fail-text-condition"));
      const number = (e) => (isQuestion(e) ? fail(n, "fail-text-number-expected") : e);
      const or = () => {
        let a = and();
        while (peek() === "or") {
          k++;
          a = {
            e: "or",
            a: question(a),
            b: question(and()),
          };
        }
        return a;
      };
      const and = () => {
        let a = not();
        while (peek() === "and") {
          k++;
          a = {
            e: "and",
            a: question(a),
            b: question(not()),
          };
        }
        return a;
      };
      const not = () => {
        if (peek() === "not") {
          k++;
          allow(n, "nicht", "not");
          return {
            e: "not",
            a: question(not()),
          };
        }
        return compare();
      };
      const OPS = {
        "<": "<",
        "<=": "<=",
        "==": "=",
        "!=": "!=",
        ">=": ">=",
        ">": ">",
      };
      const compare = () => {
        const a = sum();
        const op = OPS[peek() ?? ""];
        if (op === void 0) return a;
        k++;
        allow(n, "vergleich", "==, <, >");
        const cmp = {
          e: "cmp",
          op,
          a: number(a),
          b: number(sum()),
        };
        if (OPS[peek() ?? ""] !== void 0) fail(n, "fail-text-chain");
        return cmp;
      };
      const sum = () => {
        let a = product();
        while (peek() === "+" || peek() === "-") {
          const op = tokens[k++];
          allow(n, "rechne", op);
          a = {
            e: "arith",
            op,
            a: number(a),
            b: number(product()),
          };
        }
        return a;
      };
      const product = () => {
        let a = atom();
        if (peek() === "/" || peek() === "%") fail(n, "fail-text-divide");
        while (peek() === "*") {
          k++;
          allow(n, "rechne", "*");
          a = {
            e: "arith",
            op: "*",
            a: number(a),
            b: number(atom()),
          };
        }
        return a;
      };
      const atom = () => {
        const t = tokens[k++];
        if (t === "(") {
          const e = or();
          if (tokens[k++] !== ")") fail(n, "fail-text-condition");
          return e;
        }
        if (t === "-") {
          allow(n, "rechne", "-");
          const a = atom();
          return {
            e: "arith",
            op: "-",
            a: {
              e: "num",
              value: 0,
            },
            b: number(a),
          };
        }
        if (t !== void 0 && /^\d+$/.test(t) && tokens[k] === ".") return fail(n, "fail-text-whole");
        if (t !== void 0 && /^\d+$/.test(t)) {
          if (!/^(0|[1-9]\d*)$/.test(t)) fail(n, "fail-text-whole");
          return {
            e: "num",
            value: Number(t),
          };
        }
        if (t === "/" || t === "%") return fail(n, "fail-text-divide");
        if (t === void 0 || !/^[A-Za-z_]\w*$/.test(t))
          return fail(n, want === "question" ? "fail-text-condition" : "fail-text-number-expected");
        if (GERMAN[t] !== void 0)
          return fail(n, "fail-text-german", {
            fn: t,
            kw: GERMAN[t] ?? "",
          });
        if (t === "True" || t === "False") return fail(n, "fail-text-true");
        if (t === "feld") {
          allow(n, "feld", "feld[…]");
          if (tokens[k] !== "[") return fail(n, "fail-text-feld-brackets");
          k++;
          const i = number(or());
          if (tokens[k++] !== "]") return fail(n, "fail-text-feld-brackets");
          return {
            e: "index",
            i,
          };
        }
        if (t === "len") {
          allow(n, "feld", "len(feld)");
          if (tokens[k] !== "(" || tokens[k + 1] !== "feld" || tokens[k + 2] !== ")") return fail(n, "fail-text-len");
          k += 3;
          return { e: "len" };
        }
        const joined = `${t}_${tokens[k] ?? ""}`;
        if (/^[A-Za-z]+$/.test(tokens[k] ?? "") && irOf(joined) !== void 0)
          return fail(n, "fail-text-underscore", { fn: joined });
        const ir = irOf(t);
        if (counters.has(t)) {
          if (v.toolbox.includes("feld"))
            return {
              e: "var",
              name: t,
            };
          return fail(n, "fail-text-counter-use", { fn: t });
        }
        if (ir === void 0 && tokens[k] !== "(" && (v.toolbox.includes("variable") || params.includes(t))) {
          if (KEYWORDS$1.has(t))
            return fail(n, want === "question" ? "fail-text-condition" : "fail-text-number-expected");
          return {
            e: "var",
            name: t,
          };
        }
        if (ir === void 0 && inDef !== null && tokens[k] !== "(" && v.toolbox.includes("parameter"))
          return fail(n, "fail-text-not-param", {
            fn: t,
            kw: inDef,
          });
        if (ir === void 0 || v.sensors[ir] === void 0)
          return fail(n, ir !== void 0 && v.commands[ir] !== void 0 ? "fail-text-not-question" : "fail-text-unknown", {
            fn: t,
          });
        if (tokens[k] !== "(" || tokens[k + 1] !== ")") return fail(n, "fail-text-parens", { fn: t });
        k += 2;
        if (!v.toolbox.includes(ir)) fail(n, "fail-text-not-here", { fn: `${t}()` });
        return {
          e: "sense",
          name: ir,
          args: [],
        };
      };
      if (tokens.length === 0) fail(n, want === "question" ? "fail-text-condition" : "fail-text-number-expected");
      const e = or();
      if (k < tokens.length) fail(n, want === "question" ? "fail-text-condition" : "fail-text-number-expected");
      return want === "question" ? question(e) : want === "number" ? number(e) : e;
    };
    const condition = (src, n) => expression(src, n, "question");
    const main = block(0);
    if (at < lines.length) fail(lines[at].n, "fail-text-dedent");
    for (const c of pending) {
      const count = procs.get(c.name)?.params.length ?? 0;
      if (c.count !== count)
        fail(c.n, count === 0 ? "fail-text-no-args" : callKey(count), {
          fn: c.name,
          count,
        });
    }
    return {
      program:
        procs.size > 0
          ? {
              main,
              procs: [...procs.values()],
            }
          : { main },
    };
  } catch (e) {
    if (e instanceof Stop) return { error: e.error };
    throw e;
  }
}
/**
 * The program with the line of the printed text as id on each statement ("L3" is line 3), so the line that ran can be
 * marked and a trace table can name a line. Unchanged when the text does not parse again (it always should).
 */
function withLines(program, v) {
  const toolbox = [
    ...Object.keys(v.commands),
    ...Object.keys(v.sensors),
    ...["wiederhole", "solange", "wenn", "wenn-sonst", "nicht", "setze", "variable", "rechne", "vergleich"],
    ...["unterprogramm", "parameter", "feld"],
  ];
  const r = parse$1(print(program, "de"), {
    ...v,
    toolbox,
  });
  return "program" in r ? r.program : program;
}
var VALUE_RANGE = [-999, 999];
var list = (v) => Array.isArray(v) && v.length >= 1 && v.length <= 12 && v.every((x) => isInt(x, ...VALUE_RANGE));
var feld = {
  id: "feld",
  version: 1,
  configProblems(config, path) {
    if (!isObject(config))
      return [
        {
          path,
          key: "problem-config",
        },
      ];
    const problems = [];
    for (const key of Object.keys(config))
      if (key !== "werte" && key !== "ziel")
        problems.push({
          path: `${path}.${key}`,
          key: "problem-unknown-field",
        });
    for (const key of ["werte", "ziel"])
      if ((key === "werte" || config[key] !== void 0) && !list(config[key]))
        problems.push({
          path: `${path}.${key}`,
          key: "problem-feld-list",
          params: {
            max: 12,
            min: VALUE_RANGE[0],
            top: VALUE_RANGE[1],
          },
        });
    return problems;
  },
  commands: {},
  sensors: {},
  /** Index and value of `schreibe` (the index is checked by the world, with a message of its own). */
  ranges: { schreibe: [[0, 11], VALUE_RANGE] },
  checks: {
    "feld-gleich": (s, c) => {
      const want = c.ziel ?? [];
      const i = want.findIndex((v, k) => s.werte[k] !== v);
      return i < 0 && s.werte.length === want.length
        ? { ok: true }
        : {
            ok: false,
            why: {
              key: "fail-feld-different",
              params: {
                index: Math.max(i, 0),
                want: want[Math.max(i, 0)] ?? 0,
                got: s.werte[Math.max(i, 0)] ?? 0,
              },
            },
          };
    },
  },
  start: (c) => ({
    werte: [...c.werte],
    geschrieben: -1,
  }),
  command(s, _c, name, args) {
    const [i, value] = args;
    if (name !== "schreibe" || i === void 0 || value === void 0)
      return {
        fail: {
          key: "fail-unknown-block",
          params: { name },
        },
      };
    if (!Number.isInteger(i) || i < 0 || i >= s.werte.length)
      return {
        fail: {
          key: "fail-index-range",
          params: {
            index: String(i),
            max: s.werte.length - 1,
          },
        },
      };
    return {
      werte: s.werte.map((v, k) => (k === i ? value : v)),
      geschrieben: i,
    };
  },
  /** `lesen(i)`: the value, or NaN when there is no locker i; `laenge()`: how many lockers. */
  sense(s, _c, name, args) {
    if (name === "laenge") return s.werte.length;
    const i = args[0] ?? -1;
    return Number.isInteger(i) && i >= 0 && i < s.werte.length ? (s.werte[i] ?? NaN) : NaN;
  },
  describe: (s, c) => {
    const say = (w) => w.map((v, i) => `${i}: ${v}`).join(", ");
    return c.ziel === void 0
      ? {
          key: "describe-feld",
          params: {
            count: s.werte.length,
            list: say(s.werte),
          },
        }
      : {
          key: "describe-feld-ziel",
          params: {
            count: s.werte.length,
            list: say(s.werte),
            goal: say(c.ziel),
          },
        };
  },
};
// src/core/worlds/html.ts
/** The computed styles the UI reads: what tasks of grades 7-8 ask for. */
var STYLES = [
  "color",
  "background-color",
  "font-size",
  "font-weight",
  "font-style",
  "text-align",
  "text-decoration-line",
  "display",
  "border-top-style",
  "border-top-width",
  "border-top-color",
  "width",
  "margin-top",
  "padding-top",
];
var MAX_CODE = 4e3;
/** Colours by name (CSS basic and a few more learners use), as rgb. */
var NAMES = {
  black: "0,0,0",
  white: "255,255,255",
  red: "255,0,0",
  green: "0,128,0",
  lime: "0,255,0",
  blue: "0,0,255",
  yellow: "255,255,0",
  orange: "255,165,0",
  purple: "128,0,128",
  pink: "255,192,203",
  gray: "128,128,128",
  grey: "128,128,128",
  brown: "165,42,42",
  navy: "0,0,128",
  teal: "0,128,128",
  silver: "192,192,192",
  maroon: "128,0,0",
  darkred: "139,0,0",
  darkgreen: "0,100,0",
  lightblue: "173,216,230",
  lightyellow: "255,255,224",
  lightgreen: "144,238,144",
  olive: "128,128,0",
  aqua: "0,255,255",
  fuchsia: "255,0,255",
};
/** A colour as "r,g,b", from a name, #rgb, #rrggbb or rgb()/rgba(); else the value as it is. */
function normal(value) {
  const v = value.trim().toLowerCase();
  if (v in NAMES) return NAMES[v] ?? v;
  if (v === "bold" || v === "bolder" || (/^[1-9]00$/.test(v) && Number(v) >= 600)) return "bold";
  if (v === "normal" || v === "lighter" || /^[1-9]00$/.test(v)) return "normal";
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v)?.[1];
  if (hex !== void 0) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)).join(",");
  }
  if (v === "transparent" || /^rgba\([^)]*[\s,/]0(\.0*)?\)$/.test(v)) return "transparent";
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(v);
  if (rgb !== null) return `${rgb[1]},${rgb[2]},${rgb[3]}`;
  return v.replace(/\s+/g, " ");
}
var COMPOUND = /^([a-z][a-z0-9]*|\*)?((?:[#.][a-z_-][a-z0-9_-]*)*)(?::nth-child\((\d+)\))?$/i;
/** A selector of compounds joined by spaces (descendant); null when it uses anything else. */
function parse(selector) {
  const parts = selector.trim().split(/\s+/);
  const out = [];
  for (const part of parts) {
    const m = COMPOUND.exec(part);
    if (m === null || part === "") return null;
    const rest = m[2] ?? "";
    const id = /#([a-z_-][a-z0-9_-]*)/i.exec(rest)?.[1];
    const classes = [...rest.matchAll(/\.([a-z_-][a-z0-9_-]*)/gi)].map((c) => c[1] ?? "");
    out.push({
      ...(m[1] && m[1] !== "*" ? { tag: m[1].toLowerCase() } : {}),
      ...(id ? { id } : {}),
      ...(m[3] ? { nth: Number(m[3]) } : {}),
      classes,
    });
  }
  return out;
}
var fits = (n, c, index) =>
  (c.nth === void 0 || c.nth === index) &&
  (c.tag === void 0 || n.tag === c.tag) &&
  (c.id === void 0 || n.attrs["id"] === c.id) &&
  c.classes.every((k) => (n.attrs["class"] ?? "").split(/\s+/).includes(k));
/** The elements of the tree a selector finds, in document order. */
function select(root, selector) {
  const compounds = parse(selector);
  if (compounds === null || compounds.length === 0) return [];
  const found = [];
  const walk = (n, index, path) => {
    const last = compounds[compounds.length - 1];
    if (last !== void 0 && fits(n, last, index)) {
      let i = compounds.length - 2;
      for (let a = path.length - 1; a >= 0 && i >= 0; a--) {
        const c = compounds[i];
        const anc = path[a];
        if (c !== void 0 && anc !== void 0 && fits(anc[0], c, anc[1])) i--;
      }
      if (i < 0) found.push(n);
    }
    n.children.forEach((child, k) => walk(child, k + 1, [...path, [n, index]]));
  };
  root.children.forEach((child, k) => walk(child, k + 1, []));
  return found;
}
/** The first expectation the DOM does not meet, as a message for the learner. */
function check(dom, erwartet) {
  for (const e of erwartet) {
    const v = meets(dom, e);
    if (!v.ok)
      return e.meldung === void 0
        ? v
        : {
            ok: false,
            why: {
              key: "fail-html-hint",
              params: {
                de: e.meldung.de,
                en: e.meldung.en ?? e.meldung.de,
              },
            },
          };
  }
  return { ok: true };
}
/** A link with or without "/" at the end of the address is the same link. */
var same = (name, have, want) => {
  const h = (have ?? "").trim();
  if (name === "href") return h.replace(/\/$/, "") === want.replace(/\/$/, "");
  if (name === "src") return h.replace(/^\.\//, "") === want.replace(/^\.\//, "");
  return have === want;
};
/** The text of an element with the text of its children (<h1><em>Kiko</em></h1> says "Kiko"). */
var deepText = (n) => [n.text, ...n.children.map(deepText)].filter((t) => t.trim() !== "").join(" ");
/** Whether the DOM meets one expectation; if not, why (naming the selector). */
function meets(dom, e) {
  {
    const nodes = select(dom, e.selektor);
    const want = e.anzahl ?? 1;
    if (want === 0)
      return nodes.length > 0
        ? {
            ok: false,
            why: {
              key: "fail-html-none",
              params: { selektor: e.selektor },
            },
          }
        : { ok: true };
    if (nodes.length < want)
      return {
        ok: false,
        why: {
          key: "fail-html-count",
          params: {
            selektor: e.selektor,
            want,
            found: nodes.length,
          },
        },
      };
    for (const n of nodes) {
      const said = deepText(n).replace(/\s+/g, " ").trim();
      if (e.text !== void 0 && (e.text === "*" ? said === "" : said !== e.text.trim()))
        return {
          ok: false,
          why: {
            key: "fail-html-text",
            params: {
              selektor: e.selektor,
              text: e.text,
            },
          },
        };
      for (const [name, value] of Object.entries(e.attribut ?? {}))
        if (value === "*" ? (n.attrs[name] ?? "").trim() === "" : !same(name, n.attrs[name], value))
          return {
            ok: false,
            why: {
              key: value === "*" ? "fail-html-attr-any" : "fail-html-attr",
              params: {
                selektor: e.selektor,
                name,
                value,
              },
            },
          };
      for (const [prop, value] of Object.entries(e.stil ?? {}))
        if (normal(n.style[prop] ?? "") !== normal(value))
          return {
            ok: false,
            why: {
              key: "fail-html-style",
              params: {
                selektor: e.selektor,
                prop,
                value,
                found: n.style[prop] ?? "",
              },
            },
          };
    }
  }
  return { ok: true };
}
/** The vocabulary of a challenge's toolbox: elements and properties it names (a reference, not blocks). */
var ELEMENTS = ["h1", "h2", "h3", "p", "strong", "em", "ul", "ol", "li", "a", "img", "div", "span"];
var PROPERTIES$1 = STYLES.map((s) => s.replace(/-top/, "")).filter((v, i, a) => a.indexOf(v) === i);
var html = {
  id: "html",
  version: 1,
  configProblems(config, path) {
    if (!isObject(config))
      return [
        {
          path,
          key: "problem-config",
        },
      ];
    const p = [];
    for (const key of Object.keys(config))
      if (!["html", "css", "erwartet", "bearbeiten", "ziel", "dokument"].includes(key))
        p.push({
          path: `${path}.${key}`,
          key: "problem-unknown-field",
        });
    for (const key of ["html", "css"])
      if (typeof config[key] !== "string" || config[key].length > 4e3)
        p.push({
          path: `${path}.${key}`,
          key: "problem-html-code",
          params: { max: MAX_CODE },
        });
    const ziel = config["ziel"];
    if (
      ziel !== void 0 &&
      !(
        isObject(ziel) &&
        Object.keys(ziel).every((k) => k === "html" || k === "css") &&
        typeof ziel["html"] === "string" &&
        typeof ziel["css"] === "string" &&
        ziel["html"].length <= 4e3 &&
        ziel["css"].length <= 4e3
      )
    )
      p.push({
        path: `${path}.ziel`,
        key: "problem-html-target",
      });
    if (config["bearbeiten"] !== void 0 && !["beides", "html", "css"].includes(config["bearbeiten"]))
      p.push({
        path: `${path}.bearbeiten`,
        key: "problem-html-edit",
      });
    if (
      config["dokument"] !== void 0 &&
      (typeof config["dokument"] !== "boolean" || (config["dokument"] && config["bearbeiten"] === "css"))
    )
      p.push({
        path: `${path}.dokument`,
        key: "problem-html-document",
      });
    const erwartet = config["erwartet"];
    if (!Array.isArray(erwartet) || erwartet.length < 1 || erwartet.length > 20)
      p.push({
        path: `${path}.erwartet`,
        key: "problem-html-expect",
      });
    else
      erwartet.forEach((e, i) => {
        if (!isObject(e) || typeof e["selektor"] !== "string" || parse(e["selektor"]) === null)
          p.push({
            path: `${path}.erwartet[${i}].selektor`,
            key: "problem-html-selector",
          });
      });
    return p;
  },
  commands: Object.fromEntries([...ELEMENTS, ...PROPERTIES$1].map((w) => [w, 0])),
  sensors: {},
  checks: {
    "syntax-ok": () => ({ ok: true }),
    "dom-passt": (s, c) =>
      s.dom === null
        ? {
            ok: false,
            why: { key: "fail-html-unchecked" },
          }
        : check(s.dom, c.erwartet),
  },
  start: () => ({ dom: null }),
  command: (s) => s,
  sense: () => false,
  describe: (s) => ({
    key: "describe-html",
    params: { elements: s.dom === null ? 0 : count(s.dom) - 1 },
  }),
};
var count = (n) => 1 + n.children.reduce((sum, c) => sum + count(c), 0);
/** A snapshot of the preview from the UI: a tree of elements; null when it is not one. */
function domOf(value, depth = 0) {
  if (depth > 200 || typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const v = value;
  const str = (x) => typeof x === "string";
  const record = (x) =>
    typeof x === "object" && x !== null && !Array.isArray(x) && Object.values(x).every(str) ? x : null;
  const attrs = record(v["attrs"]);
  const style = record(v["style"]);
  if (!str(v["tag"]) || !str(v["text"]) || attrs === null || style === null || !Array.isArray(v["children"]))
    return null;
  const children = v["children"].map((ch) => domOf(ch, depth + 1));
  if (children.some((ch) => ch === null)) return null;
  return {
    tag: v["tag"],
    text: v["text"],
    attrs,
    style,
    children,
  };
}
// src/core/worlds/labyrinth.ts
var FACINGS = ["north", "east", "south", "west"];
var DELTA = {
  north: [0, -1],
  east: [1, 0],
  south: [0, 1],
  west: [-1, 0],
};
var at = (c, x, y) => c.map[y]?.[x] ?? "#";
var turn = (f, by) => FACINGS[(FACINGS.indexOf(f) + by + 4) % 4] ?? f;
var wall = (s, c, by) => {
  const [dx, dy] = DELTA[turn(s.facing, by)];
  return at(c, s.x + dx, s.y + dy) === "#";
};
var field = (s) => ({
  x: s.x + 1,
  y: s.y + 1,
});
function find(c, ch) {
  for (let y = 0; y < c.map.length; y++) {
    const x = c.map[y]?.indexOf(ch) ?? -1;
    if (x >= 0)
      return {
        x,
        y,
      };
  }
  return {
    x: 0,
    y: 0,
  };
}
var labyrinth = {
  id: "labyrinth",
  version: 1,
  configProblems(config, path) {
    if (!isObject(config))
      return [
        {
          path,
          key: "problem-config",
        },
      ];
    const map = config["map"];
    const problems = [];
    for (const key of Object.keys(config))
      if (key !== "map" && key !== "facing")
        problems.push({
          path: `${path}.${key}`,
          key: "problem-unknown-field",
        });
    if (!FACINGS.includes(config["facing"]))
      problems.push({
        path: `${path}.facing`,
        key: "problem-facing",
      });
    if (!Array.isArray(map) || map.length < 1 || map.length > 12 || !map.every((r) => typeof r === "string"))
      return [
        ...problems,
        {
          path: `${path}.map`,
          key: "problem-map-size",
          params: { max: 12 },
        },
      ];
    const rows = map;
    const width = rows[0]?.length ?? 0;
    if (width < 1 || width > 12 || rows.some((r) => r.length !== width))
      problems.push({
        path: `${path}.map`,
        key: "problem-map-size",
        params: { max: 12 },
      });
    if (rows.some((r) => /[^#.SZ]/.test(r)))
      problems.push({
        path: `${path}.map`,
        key: "problem-map-chars",
      });
    const count = (ch) => rows.join("").split(ch).length - 1;
    if (count("S") !== 1)
      problems.push({
        path: `${path}.map`,
        key: "problem-map-start",
      });
    if (count("Z") < 1)
      problems.push({
        path: `${path}.map`,
        key: "problem-map-goal",
      });
    return problems;
  },
  commands: {
    vorwaerts: 0,
    links: 0,
    rechts: 0,
  },
  /** "weg-frei" is "wand-voraus" turned round, for beginners: no "nicht" needed. */
  sensors: {
    "wand-voraus": 0,
    "wand-links": 0,
    "wand-rechts": 0,
    "am-ziel": 0,
    "weg-frei": 0,
  },
  checks: {
    "ziel-erreicht": (s, c) =>
      at(c, s.x, s.y) === "Z"
        ? { ok: true }
        : {
            ok: false,
            why: {
              key: "fail-not-at-goal",
              params: field(s),
            },
          },
  },
  start(c) {
    const s = find(c, "S");
    return {
      ...s,
      facing: c.facing,
      trail: [`${s.x},${s.y}`],
    };
  },
  command(s, c, name) {
    if (name === "links")
      return {
        ...s,
        facing: turn(s.facing, -1),
      };
    if (name === "rechts")
      return {
        ...s,
        facing: turn(s.facing, 1),
      };
    if (wall(s, c, 0))
      return {
        fail: {
          key: s.trail.some((k) => {
            const [x, y] = k.split(",").map(Number);
            return at(c, x ?? -1, y ?? -1) === "Z";
          })
            ? "fail-wall-after-goal"
            : "fail-wall",
          params: field(s),
        },
      };
    const [dx, dy] = DELTA[s.facing];
    const x = s.x + dx;
    const y = s.y + dy;
    return {
      x,
      y,
      facing: s.facing,
      trail: [...s.trail, `${x},${y}`],
    };
  },
  sense(s, c, name) {
    if (name === "am-ziel") return at(c, s.x, s.y) === "Z";
    if (name === "weg-frei") return !wall(s, c, 0);
    return wall(s, c, name === "wand-links" ? -1 : name === "wand-rechts" ? 1 : 0);
  },
  describe: (s, c) => ({
    key: "describe-labyrinth",
    params: {
      ...field(s),
      facing: s.facing,
      goal: at(c, s.x, s.y) === "Z" ? "yes" : "no",
    },
  }),
};
var TOLERANCE$1 = 2;
var MAX_LINES = 1e3;
/** The grid of the comparison: one cell per unit, a margin of 50 around the sheet. */
var MARGIN = 50;
var GRID = 300;
var round = (v) => Math.round(v * 100) / 100;
function startOf(c) {
  const s = c.start ?? {
    x: 100,
    y: 100,
    winkel: 0,
  };
  return {
    x: s.x,
    y: s.y,
    winkel: s.winkel,
    pen: true,
    colour: 1,
    lines: [],
  };
}
/** The cells a picture covers: every line sampled twice per unit (at most 2000 samples a line), off the grid clamped. */
function cover(lines) {
  const grid = new Uint8Array(GRID * GRID);
  const cell = (v) => Math.min(299, Math.max(0, Math.floor(v + MARGIN)));
  for (const [x1, y1, x2, y2] of lines) {
    const n = Math.min(2e3, Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2)));
    for (let i = 0; i <= n; i++) grid[cell(y1 + ((y2 - y1) * i) / n) * GRID + cell(x1 + ((x2 - x1) * i) / n)] = 1;
  }
  return grid;
}
/** The cells within TOLERANCE of a covered cell. */
function widen(grid) {
  const out = new Uint8Array(grid.length);
  for (let y = 0; y < GRID; y++)
    for (let x = 0; x < GRID; x++) {
      if (grid[y * GRID + x] !== 1) continue;
      for (let dy = -2; dy <= TOLERANCE$1; dy++)
        for (let dx = -2; dx <= TOLERANCE$1; dx++) {
          const yy = y + dy;
          const xx = x + dx;
          if (yy >= 0 && yy < GRID && xx >= 0 && xx < GRID) out[yy * GRID + xx] = 1;
        }
    }
  return out;
}
/** The first cell of `a` that `near` does not cover, as a point of the sheet; null when there is none. */
function firstOutside(a, near) {
  for (let i = 0; i < a.length; i++)
    if (a[i] === 1 && near[i] !== 1)
      return {
        x: (i % GRID) - MARGIN,
        y: Math.floor(i / GRID) - MARGIN,
      };
  return null;
}
/** The lines of the target picture. */
function targetLines(c) {
  return runToEnd(c.ziel, turtle, c, 1e4).world.lines;
}
var turtle = {
  id: "turtle",
  version: 1,
  configProblems(config, path) {
    if (!isObject(config))
      return [
        {
          path,
          key: "problem-config",
        },
      ];
    const problems = [];
    for (const key of Object.keys(config))
      if (key !== "ziel" && key !== "start")
        problems.push({
          path: `${path}.${key}`,
          key: "problem-unknown-field",
        });
    const ziel = config["ziel"];
    const syntax = programProblems(ziel, `${path}.ziel`);
    const fit = syntax.length > 0 ? syntax : fitProblems(ziel, turtle, `${path}.ziel`);
    problems.push(...fit);
    const start = config["start"];
    if (
      start !== void 0 &&
      !(isObject(start) && isInt(start["x"], 0, 200) && isInt(start["y"], 0, 200) && isInt(start["winkel"], 0, 359))
    )
      problems.push({
        path: `${path}.start`,
        key: "problem-turtle-start",
        params: { size: 200 },
      });
    if (fit.length === 0 && problems.length === 0) {
      const run = runToEnd(ziel, turtle, config, 1e4);
      const lines = run.world.lines.length;
      if (run.status !== "done" || lines > 200)
        problems.push({
          path: `${path}.ziel`,
          key: "problem-target-lines",
          params: { max: 200 },
        });
    }
    return problems;
  },
  commands: {
    gehe: 1,
    "drehe-links-um": 1,
    "drehe-rechts-um": 1,
    "stift-hoch": 0,
    "stift-runter": 0,
    farbe: 1,
  },
  ranges: {
    gehe: [[1, 200]],
    "drehe-links-um": [[1, 360]],
    "drehe-rechts-um": [[1, 360]],
    farbe: [[1, 4]],
  },
  sensors: {},
  checks: {
    "bild-gleich": (s, c) => {
      const target = cover(targetLines(c).filter((l) => l[0] !== l[2] || l[1] !== l[3]));
      const drawn = cover(s.lines.filter((l) => l[0] !== l[2] || l[1] !== l[3]));
      const missing = firstOutside(target, widen(drawn));
      if (missing !== null)
        return {
          ok: false,
          why: {
            key: "fail-picture-missing",
            params: missing,
          },
        };
      const extra = firstOutside(drawn, widen(target));
      if (extra !== null)
        return {
          ok: false,
          why: {
            key: "fail-picture-extra",
            params: extra,
          },
        };
      return { ok: true };
    },
  },
  start: startOf,
  command(s, _c, name, args) {
    const a = args[0] ?? 0;
    switch (name) {
      case "gehe": {
        const rad = (s.winkel * Math.PI) / 180;
        const x = round(s.x + a * Math.sin(rad));
        const y = round(s.y - a * Math.cos(rad));
        if (s.pen && s.lines.length >= MAX_LINES)
          return {
            fail: {
              key: "fail-too-many-lines",
              params: { max: MAX_LINES },
            },
          };
        const lines = s.pen ? [...s.lines, [s.x, s.y, x, y, s.colour]] : s.lines;
        return {
          ...s,
          x,
          y,
          lines,
        };
      }
      case "drehe-links-um":
        return {
          ...s,
          winkel: (((s.winkel - a) % 360) + 360) % 360,
        };
      case "drehe-rechts-um":
        return {
          ...s,
          winkel: (((s.winkel + a) % 360) + 360) % 360,
        };
      case "stift-hoch":
        return {
          ...s,
          pen: false,
        };
      case "stift-runter":
        return {
          ...s,
          pen: true,
        };
      case "farbe":
        return {
          ...s,
          colour: Math.min(4, Math.max(1, Math.round(a))),
        };
      default:
        return s;
    }
  },
  sense: () => false,
  describe: (s) => ({
    key: "describe-turtle",
    params: {
      x: Math.round(s.x),
      y: Math.round(s.y),
      winkel: Math.round(s.winkel),
      lines: s.lines.length,
    },
  }),
};
// src/core/worlds/index.ts
var as = (world) => world;
var WORLDS = {
  labyrinth: { 1: as(labyrinth) },
  turtle: { 1: as(turtle) },
  html: { 1: as(html) },
  feld: { 1: as(feld) },
};
function worldOf(type, version) {
  return WORLDS[type]?.[version];
}
var newestVersion = (type) => Math.max(0, ...Object.keys(WORLDS[type] ?? {}).map(Number));
/** Points of a line closer than this are the same (as the check "bild-gleich"). */
var TOLERANCE = 2;
/** A value as Python prints it: 3, -2, True, False; "" when the variable has none yet. */
var shown = (v) => (v === void 0 ? "" : typeof v === "boolean" ? (v ? "True" : "False") : String(v));
/** The program of a trace table with the lines as ids (as the text shows it). */
function linedStart(c) {
  const world = worldOf(c.world.type, c.world.version);
  return world === void 0 || c.start === null ? null : withLines(c.start, world);
}
/** The rows of the trace table of test case `n`, each with the step of the run after which it is complete. */
function traceRows(c, n) {
  const table = c.vorhersage?.tabelle;
  const world = worldOf(c.world.type, c.world.version);
  const program = linedStart(c);
  if (table === void 0 || world === void 0 || program === null) return [];
  const config = configAt(c, n);
  const limit = c.limits.steps ?? 1e3;
  const rows = [];
  let run = begin(program, world, config);
  while (run.status === "running" && rows.length <= 12) {
    run = advance(run, program, world, config, limit);
    if (currentBlock(run) === `L${table.zeile}`)
      rows.push({
        steps: run.steps,
        row: table.variablen.map((v) => shown(run.vars[v])),
      });
  }
  return rows;
}
/** The rows of the trace table of test case `n`: after each run of the line, the values of its variables. */
function traceOf(c, n) {
  return traceRows(c, n).map((r) => r.row);
}
/** The lines of a picture, without lines of length 0. */
var linesOf = (run) => (run.world.lines ?? []).filter((l) => l[0] !== l[2] || l[1] !== l[3]);
var point = (v) => Math.round(v);
/** The run of the challenge's program on test case `n`. */
function runOf(c, n, program = c.start) {
  const world = worldOf(c.world.type, c.world.version);
  if (world === void 0 || program === null) return null;
  return runToEnd(program, world, configAt(c, n), c.limits.steps ?? 1e3);
}
var near = (a, b) =>
  Math.hypot(a[0] - b[0], a[1] - b[1]) <= TOLERANCE && Math.hypot(a[2] - b[2], a[3] - b[3]) <= TOLERANCE;
/** Compares the lines Kiko drew with the lines of the picture chosen. */
function comparePicture(run, chosen) {
  const drawn = linesOf(run);
  const i = drawn.findIndex((l, k) => chosen[k] === void 0 || !near(l, chosen[k]));
  const at = i < 0 ? (chosen.length > drawn.length ? drawn.length : -1) : i;
  if (at < 0) return { ok: true };
  const kiko = drawn[at];
  const yours = chosen[at];
  const ends = (l) => ({
    x1: point(l[0]),
    y1: point(l[1]),
    x2: point(l[2]),
    y2: point(l[3]),
  });
  if (kiko !== void 0 && yours !== void 0)
    return {
      ok: false,
      why: {
        key: at === 0 ? "fail-predict-line-first" : "fail-predict-line",
        params: {
          ok: at,
          line: at + 1,
          ...ends(kiko),
          px: point(yours[2]),
          py: point(yours[3]),
        },
      },
    };
  if (kiko !== void 0)
    return {
      ok: false,
      why: {
        key: "fail-predict-line-more",
        params: {
          ok: at,
          line: at + 1,
          ...ends(kiko),
        },
      },
    };
  return {
    ok: false,
    why: {
      key: "fail-predict-line-less",
      params: {
        ok: at,
        lines: drawn.length,
      },
    },
  };
}
/** Problems of a challenge with the check "vorhersage" (after the general checks found none in its parts). */
function predictionProblems(value, world, valid) {
  const checks = Array.isArray(value["checks"]) ? value["checks"] : [];
  const field = value["vorhersage"];
  if (!checks.includes("vorhersage"))
    return field === void 0
      ? []
      : [
          {
            path: "vorhersage",
            key: "problem-predict-field",
          },
        ];
  const p = [];
  if (checks.length !== 1)
    p.push({
      path: "checks",
      key: "problem-predict-checks",
    });
  const start = value["start"];
  if (start === null || start === void 0 || programProblems(start).length > 0 || blocksOf(start).length === 0)
    return [
      ...p,
      {
        path: "start",
        key: "problem-predict-start",
      },
    ];
  if (world === void 0) return p;
  if (isObject(field) && "ansicht" in field)
    return [...p, ...choiceProblems(value, field, world, valid && p.length === 0)];
  if (isObject(field) && "tabelle" in field)
    return [...p, ...traceProblems(value, field, world, valid && p.length === 0)];
  if (world.id === "turtle") {
    const bilder = isObject(field) ? field["bilder"] : void 0;
    if (
      !isObject(field) ||
      Object.keys(field).some((k) => k !== "bilder") ||
      !Array.isArray(bilder) ||
      bilder.length < 2 ||
      bilder.length > 3
    )
      return [
        ...p,
        {
          path: "vorhersage",
          key: "problem-predict-pictures",
        },
      ];
    bilder.forEach((b, i) => {
      const syntax = programProblems(b, `vorhersage.bilder[${i}]`);
      p.push(...(syntax.length > 0 ? syntax : fitProblems(b, world, `vorhersage.bilder[${i}]`)));
    });
  } else if (field !== void 0)
    p.push({
      path: "vorhersage",
      key: "problem-predict-field",
    });
  if (p.length > 0 || !valid) return p;
  const c = value;
  for (let n = 1; n <= testCount(c); n++) {
    const run = runOf(c, n);
    if (run === null || run.status !== "done") {
      p.push({
        path: "start",
        key: "problem-predict-run",
        params: { n },
      });
      continue;
    }
    if (world.id !== "turtle") continue;
    (c.vorhersage?.bilder ?? []).forEach((b, i) => {
      const wrong = runOf(c, n, b);
      if (wrong === null || wrong.status !== "done" || linesOf(wrong).length > 200)
        p.push({
          path: `vorhersage.bilder[${i}]`,
          key: "problem-target-lines",
          params: { max: 200 },
        });
      else if (comparePicture(run, linesOf(wrong)).ok)
        p.push({
          path: `vorhersage.bilder[${i}]`,
          key: "problem-predict-same",
          params: { n },
        });
    });
  }
  return p;
}
/** Problems of a view choice: 2 or 3 wrong programs, each fits the world and differs from the given one; one test case. */
function choiceProblems(value, field, world, valid) {
  const p = [];
  const programme = field["programme"];
  if (
    !VIEWS.includes(field["ansicht"]) ||
    Object.keys(field).some((k) => k !== "ansicht" && k !== "programme") ||
    !Array.isArray(programme) ||
    programme.length < 2 ||
    programme.length > 3
  )
    return [
      {
        path: "vorhersage",
        key: "problem-choice",
      },
    ];
  programme.forEach((b, i) => {
    const syntax = programProblems(b, `vorhersage.programme[${i}]`);
    p.push(...(syntax.length > 0 ? syntax : fitProblems(b, world, `vorhersage.programme[${i}]`)));
  });
  if (p.length > 0 || !valid) return p;
  const c = value;
  if (testCount(c) !== 1)
    p.push({
      path: "tests",
      key: "problem-choice-tests",
    });
  const all = [c.start, ...programme];
  all.forEach((a, i) => {
    if (i > 0 && all.slice(0, i).some((b) => firstDifference(a, b) === null))
      p.push({
        path: `vorhersage.programme[${i - 1}]`,
        key: "problem-choice-same",
      });
  });
  const run = runOf(c, 1);
  if (run === null || run.status !== "done")
    p.push({
      path: "start",
      key: "problem-predict-run",
      params: { n: 1 },
    });
  if (
    c.vorlage !== void 0 &&
    (c.vorlage.ansicht === c.vorhersage?.ansicht || firstDifference(c.vorlage.programm, c.start) !== null)
  )
    p.push({
      path: "vorlage",
      key: "problem-choice-template",
    });
  return p;
}
/**
 * Problems of a trace table: a line that sets a variable, 1 to 3 variables the program sets, one test case, and a run
 * to the end in which the line runs 1 to 12 times.
 */
function traceProblems(value, field, world, valid) {
  const table = field["tabelle"];
  const names = isObject(table) ? table["variablen"] : void 0;
  const line = isObject(table) ? table["zeile"] : void 0;
  if (
    Object.keys(field).length !== 1 ||
    !isObject(table) ||
    Object.keys(table).some((k) => k !== "zeile" && k !== "variablen") ||
    typeof line !== "number" ||
    !Number.isInteger(line) ||
    !Array.isArray(names) ||
    names.length < 1 ||
    names.length > 3 ||
    new Set(names).size !== names.length ||
    !names.every((n) => typeof n === "string")
  )
    return [
      {
        path: "vorhersage.tabelle",
        key: "problem-trace",
      },
    ];
  if (!valid) return [];
  const c = value;
  const p = [];
  if (testCount(c) !== 1)
    p.push({
      path: "tests",
      key: "problem-trace-tests",
    });
  const program = withLines(c.start, world);
  const set = /* @__PURE__ */ new Set();
  let target;
  const walk = (body) =>
    body.forEach((s) => {
      if (s.s === "set") set.add(s.name);
      if (s.id === `L${line}`) target = s;
      if (s.s === "repeat" || s.s === "while") walk(s.body);
      if (s.s === "if") {
        walk(s.then);
        walk(s.else ?? []);
      }
    });
  walk(program.main);
  if (target?.s !== "set")
    p.push({
      path: "vorhersage.tabelle.zeile",
      key: "problem-trace-line",
    });
  names.forEach((n, i) => {
    if (!set.has(n))
      p.push({
        path: `vorhersage.tabelle.variablen[${i}]`,
        key: "problem-trace-name",
        params: { name: n },
      });
  });
  if (p.length > 0) return p;
  const run = runOf(c, 1);
  if (run === null || run.status !== "done")
    return [
      {
        path: "start",
        key: "problem-predict-run",
        params: { n: 1 },
      },
    ];
  const rows = traceOf(c, 1).length;
  if (rows < 1 || rows > 12)
    p.push({
      path: "vorhersage.tabelle.zeile",
      key: "problem-trace-rows",
      params: { max: 12 },
    });
  return p;
}
/** Whether the given program fails on test case `n` (the mistake shows there). */
function failsOn(c, n) {
  const world = worldOf(c.world.type, c.world.version);
  if (world === void 0 || c.start === null) return false;
  return !judgeRun(c, world, n, runToEnd(c.start, world, configAt(c, n), c.limits.steps ?? 1e3)).ok;
}
/** Problems of a testing challenge: it stands alone, and some puzzles show the mistake while others do not. */
function testingProblems(value, valid) {
  const checks = Array.isArray(value["checks"]) ? value["checks"] : [];
  const field = value["testen"];
  if (!checks.includes("testfall-findet-fehler"))
    return field === void 0
      ? []
      : [
          {
            path: "testen",
            key: "problem-testing-field",
          },
        ];
  const p = [];
  if (
    checks.some(
      (k) =>
        typeof k === "string" &&
        (k === "vorhersage" ||
          k === "wie-vorlage" ||
          k === "hoechstens-bloecke" ||
          k.startsWith("hoechstens-geaendert") ||
          k.startsWith("benutzt-block:")),
    )
  )
    p.push({
      path: "checks",
      key: "problem-testing-checks",
    });
  const w = value["world"];
  if (value["view"] !== "bloecke" || (isObject(w) && w["type"] === "html"))
    p.push({
      path: "view",
      key: "problem-testing-view",
    });
  if (value["start"] === null || value["start"] === void 0)
    p.push({
      path: "start",
      key: "problem-testing-start",
    });
  const tests = Array.isArray(value["tests"]) ? value["tests"].length + 1 : 1;
  const auswahl = isObject(field) ? field["auswahl"] : void 0;
  if (
    !isObject(field) ||
    Object.keys(field).some((k) => k !== "auswahl" && k !== "fehler") ||
    (field["fehler"] !== void 0 && !(isObject(field["fehler"]) && typeof field["fehler"]["de"] === "string")) ||
    typeof auswahl !== "number" ||
    !Number.isInteger(auswahl) ||
    auswahl < 1 ||
    auswahl > 9 ||
    auswahl >= tests
  )
    p.push({
      path: "testen",
      key: "problem-testing-choice",
    });
  if (p.length > 0 || !valid) return p;
  const c = value;
  const fails = Array.from({ length: testCount(c) }, (_, i) => failsOn(c, i + 1));
  if (!fails.some(Boolean) || fails.every(Boolean))
    p.push({
      path: "tests",
      key: "problem-testing-mix",
    });
  else if ((c.testen?.auswahl ?? 1) > fails.filter((f) => !f).length)
    p.push({
      path: "testen.auswahl",
      key: "problem-testing-too-many",
    });
  return p;
}
// src/core/challenge.ts
/** The views of a program besides the blocks. */
var VIEWS = ["struktogramm", "pap", "pseudocode", "text"];
var LANGUAGES = ["de", "en"];
var MAX_LINK = 2e3;
/** Blocks of the workshop, in every world. */
var CONTROL_BLOCKS = ["wiederhole", "solange", "wenn", "wenn-sonst", "nicht"];
/** What only the text knows (no block of its own yet): variables, calculating, comparing. */
var TEXT_BLOCKS = ["setze", "variable", "rechne", "vergleich", "unterprogramm", "parameter", "feld"];
/** The blocks of control, in every world. */
var CONTROL = ["wiederhole", "solange", "wenn", "wenn-sonst", "nicht"];
var ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** A path on lernapps.net, with an optional query; no fragment (the workshop adds #werkstatt=…). */
var BACK_URL = /^\/[a-z0-9/-]*\/(\?[a-z0-9=&-]*)?$/;
var KEYS = [
  "format",
  "id",
  "title",
  "task",
  "world",
  "toolbox",
  "start",
  "limits",
  "tests",
  "checks",
  "hints",
  "view",
  "back",
  "vorhersage",
  "vorlage",
  "ansichten",
  "testen",
];
var WORKSHOP_CHECKS = ["hoechstens-bloecke", "vorhersage", "wie-vorlage", "testfall-findet-fehler"];
function textProblems(value, path, max) {
  if (!isObject(value))
    return [
      {
        path,
        key: "problem-text",
      },
    ];
  const problems = [];
  if (typeof value["de"] !== "string")
    problems.push({
      path: `${path}.de`,
      key: "problem-text-german",
    });
  for (const [lang, text] of Object.entries(value))
    if (!LANGUAGES.includes(lang))
      problems.push({
        path: `${path}.${lang}`,
        key: "problem-language",
      });
    else if (typeof text !== "string" || text.trim() === "" || text.length > max)
      problems.push({
        path: `${path}.${lang}`,
        key: "problem-text-length",
        params: { max },
      });
  return problems;
}
/** Problems of the views: `ansichten` (tabs) and `vorlage` (a program shown in a view; needed by "wie-vorlage"). */
function viewProblems(value, world) {
  const p = [];
  const tabs = value["ansichten"];
  if (tabs !== void 0 && (!Array.isArray(tabs) || tabs.some((t) => !VIEWS.includes(t))))
    p.push({
      path: "ansichten",
      key: "problem-views",
    });
  const v = value["vorlage"];
  if (v !== void 0) {
    if (
      !isObject(v) ||
      !VIEWS.includes(v["ansicht"]) ||
      Object.keys(v).some((k) => k !== "ansicht" && k !== "programm")
    )
      p.push({
        path: "vorlage",
        key: "problem-template",
      });
    else {
      const syntax = programProblems(v["programm"], "vorlage.programm");
      p.push(...syntax);
      if (syntax.length === 0 && world !== void 0)
        p.push(...fitProblems(v["programm"], world, "vorlage.programm", value["view"] === "text"));
    }
  }
  const checks = Array.isArray(value["checks"]) ? value["checks"] : [];
  if (checks.includes("wie-vorlage") && v === void 0)
    p.push({
      path: "checks",
      key: "problem-template-missing",
    });
  const field = value["vorhersage"];
  if (v !== void 0 && checks.includes("vorhersage") && !(isObject(field) && "ansicht" in field))
    p.push({
      path: "vorlage",
      key: "problem-template-predict",
    });
  return p;
}
/** The config of test case `i` (or of the world itself with -1): the test's fields laid over the world's. */
function configOf(c, i) {
  const base = isObject(c.world.config) ? c.world.config : {};
  const test = i < 0 ? void 0 : c.tests[i]?.config;
  return {
    ...base,
    ...(isObject(test) ? test : {}),
  };
}
/** The test cases: the world's own config first, then each test case. */
var testCount = (c) => 1 + c.tests.length;
var configAt = (c, n) => configOf(c, n - 2);
/** Problems of a challenge from outside; empty when it is valid. */
function challengeProblems(value) {
  if (!isObject(value))
    return [
      {
        path: "",
        key: "problem-not-object",
      },
    ];
  const p = [];
  for (const key of Object.keys(value))
    if (!KEYS.includes(key))
      p.push({
        path: key,
        key: "problem-unknown-field",
      });
  if (value["format"] !== 1)
    p.push({
      path: "format",
      key: "problem-format",
    });
  if (typeof value["id"] !== "string" || !ID.test(value["id"]) || value["id"].length > 64)
    p.push({
      path: "id",
      key: "problem-id",
    });
  p.push(...textProblems(value["title"], "title", 80), ...textProblems(value["task"], "task", 400));
  const w = value["world"];
  let world;
  if (!isObject(w) || typeof w["type"] !== "string" || !(w["type"] in WORLDS))
    p.push({
      path: "world.type",
      key: "problem-world-type",
    });
  else if (!isInt(w["version"], 1, 1e3) || worldOf(w["type"], w["version"]) === void 0)
    p.push({
      path: "world.version",
      key: "problem-world-version",
      params: { newest: newestVersion(w["type"]) },
    });
  else {
    world = worldOf(w["type"], w["version"]);
    p.push(...(world?.configProblems(w["config"], "world.config") ?? []));
  }
  const known =
    world === void 0
      ? []
      : [
          ...CONTROL_BLOCKS,
          ...(value["view"] === "text" ? TEXT_BLOCKS : []),
          ...Object.keys(world.commands),
          ...Object.keys(world.sensors),
        ];
  const toolbox = value["toolbox"];
  if (!Array.isArray(toolbox) || toolbox.length < 1 || toolbox.length > 30)
    p.push({
      path: "toolbox",
      key: "problem-toolbox",
    });
  else {
    toolbox.forEach((b, i) => {
      if (world !== void 0 && (typeof b !== "string" || !known.includes(b) || (b === "feld" && world.id !== "feld")))
        p.push({
          path: `toolbox[${i}]`,
          key: "problem-block",
          params: { name: String(b) },
        });
    });
    if (world?.id === "feld" && !toolbox.includes("feld"))
      p.push({
        path: "toolbox",
        key: "problem-feld-toolbox",
      });
  }
  if (value["start"] !== null && value["start"] !== void 0) {
    const syntax = programProblems(value["start"], "start");
    p.push(...syntax);
    if (syntax.length === 0 && world !== void 0) {
      const fit = fitProblems(value["start"], world, "start", value["view"] === "text");
      p.push(...fit);
      if (fit.length === 0 && value["view"] === "text") {
        const r = parse$1(print(value["start"], "de"), {
          commands: world.commands,
          sensors: world.sensors,
          ...(world.ranges === void 0 ? {} : { ranges: world.ranges }),
          toolbox: [...Object.keys(world.commands), ...Object.keys(world.sensors), ...CONTROL, ...TEXT_BLOCKS],
        });
        if ("error" in r)
          p.push({
            path: "start",
            key: "problem-text-start",
            params: { line: r.error.line },
          });
      }
    }
  }
  const limits = value["limits"];
  if (!isObject(limits))
    p.push({
      path: "limits",
      key: "problem-limits",
    });
  else {
    for (const key of Object.keys(limits))
      if (key !== "blocks" && key !== "steps")
        p.push({
          path: `limits.${key}`,
          key: "problem-unknown-field",
        });
    if (limits["blocks"] !== void 0 && !isInt(limits["blocks"], 1, 200))
      p.push({
        path: "limits.blocks",
        key: "problem-limits",
      });
    if (limits["steps"] !== void 0 && !isInt(limits["steps"], 1, 1e4))
      p.push({
        path: "limits.steps",
        key: "problem-limits",
      });
  }
  const tests = value["tests"];
  if (!Array.isArray(tests) || tests.length > 9)
    p.push({
      path: "tests",
      key: "problem-tests",
    });
  else if (world !== void 0 && isObject(w))
    tests.forEach((t, i) => {
      if (!isObject(t) || !isObject(t["config"]) || Object.keys(t).length !== 1) {
        p.push({
          path: `tests[${i}]`,
          key: "problem-tests",
        });
        return;
      }
      const merged = {
        ...(isObject(w["config"]) ? w["config"] : {}),
        ...t["config"],
      };
      p.push(...(world?.configProblems(merged, `tests[${i}].config`) ?? []));
    });
  const checks = value["checks"];
  if (!Array.isArray(checks) || checks.length < 1)
    p.push({
      path: "checks",
      key: "problem-checks",
    });
  else
    checks.forEach((c, i) => {
      const ok =
        typeof c === "string" &&
        (WORKSHOP_CHECKS.includes(c) ||
          (world !== void 0 && c in world.checks) ||
          (c.startsWith("benutzt-block:") && known.includes(c.slice(14))) ||
          /^hoechstens-geaendert:[1-9]\d?$/.test(c) ||
          /^wert:[a-z_]\w*=\d+$/.test(c) ||
          (/^zaehlt-felder:[a-z_]\w*$/.test(c) && world?.id === "labyrinth") ||
          (/^feld-(summe|maximum):[a-z_]\w*$/.test(c) && world?.id === "feld") ||
          (/^unterprogramm:[a-z_]\w*(:[0-3])?$/.test(c) && value["view"] === "text"));
      if (world !== void 0 && !ok)
        p.push({
          path: `checks[${i}]`,
          key: "problem-check",
          params: { name: String(c) },
        });
    });
  const hints = value["hints"];
  if (!Array.isArray(hints) || hints.length > 3)
    p.push({
      path: "hints",
      key: "problem-hints",
    });
  else hints.forEach((h, i) => p.push(...textProblems(h, `hints[${i}]`, 200)));
  const textWorld = isObject(w) && w["type"] === "html";
  const feldWorld = isObject(w) && w["type"] === "feld";
  const checksList = Array.isArray(value["checks"]) ? value["checks"] : [];
  const trace = isObject(value["vorhersage"]) && "tabelle" in value["vorhersage"];
  if (
    !(
      textWorld || feldWorld
        ? ["text"]
        : trace
          ? ["text"]
          : checksList.includes("vorhersage")
            ? ["bloecke"]
            : ["bloecke", "text"]
    ).includes(value["view"])
  )
    p.push({
      path: "view",
      key: "problem-view",
    });
  if (textWorld && value["start"] !== null)
    p.push({
      path: "start",
      key: "problem-html-start",
    });
  const back = value["back"];
  if (back !== void 0) {
    const url = isObject(back) ? back["url"] : void 0;
    const urls = typeof url === "string" ? [url] : isObject(url) ? Object.values(url) : [];
    const langs = isObject(url) ? Object.keys(url) : ["de"];
    if (
      !isObject(back) ||
      urls.length === 0 ||
      !urls.every((u) => typeof u === "string" && BACK_URL.test(u)) ||
      !langs.includes("de") ||
      !langs.every((l) => LANGUAGES.includes(l))
    )
      p.push({
        path: "back.url",
        key: "problem-back-url",
      });
    else p.push(...textProblems(back["label"], "back.label", 60));
  }
  p.push(...viewProblems(value, world));
  if (world?.id === "feld" && Array.isArray(checks) && checks.includes("feld-gleich") && p.length === 0) {
    const c = value;
    for (let n = 1; n <= testCount(c); n++)
      if (configAt(c, n).ziel === void 0)
        p.push({
          path: n === 1 ? "world.config" : `tests[${n - 2}].config`,
          key: "problem-feld-ziel",
        });
  }
  p.push(...predictionProblems(value, world, p.length === 0));
  p.push(...testingProblems(value, p.length === 0));
  return p;
}
/** Checks a finished run of test case `n` against the challenge's world checks. */
function judgeRun(c, world, n, run) {
  if (run.status !== "done")
    return {
      ok: false,
      why: run.why ?? {
        key: "fail-limit",
        params: { steps: run.steps },
      },
    };
  const config = configAt(c, n);
  for (const name of c.checks) {
    const check = world.checks[name];
    if (check === void 0) continue;
    const verdict = check(run.world, config);
    if (!verdict.ok)
      return {
        ok: false,
        why: verdict.why,
      };
  }
  for (const name of c.checks) {
    const fixed = /^wert:([a-z_]\w*)=(\d+)$/.exec(name);
    const fields = /^zaehlt-felder:([a-z_]\w*)$/.exec(name);
    const array = /^feld-(summe|maximum):([a-z_]\w*)$/.exec(name);
    const variable = fixed?.[1] ?? fields?.[1] ?? array?.[2];
    if (variable === void 0) continue;
    const werte = config.werte ?? [];
    const want =
      fixed !== null
        ? Number(fixed[2])
        : array !== null
          ? array[1] === "summe"
            ? werte.reduce((a, b) => a + b, 0)
            : Math.max(...werte)
          : (run.world.trail?.length ?? 1) - 1;
    const got = run.vars[variable];
    if (got === void 0)
      return {
        ok: false,
        why: {
          key: "fail-variable-missing",
          params: { name: variable },
        },
      };
    if (got !== want)
      return {
        ok: false,
        why: {
          key: fields !== null ? "fail-variable-fields" : "fail-variable-value",
          params: {
            name: variable,
            want,
            got: typeof got === "boolean" ? (got ? "True" : "False") : got,
          },
        },
      };
  }
  return { ok: true };
}
/** The checks of the program itself (before any run): at most so many blocks, uses a block. */
function programVerdict(c, program) {
  const blocks = blocksOf(program);
  if (blocks.length === 0) return { key: "fail-empty" };
  const slot = emptySlot(program);
  if (slot !== null)
    return {
      key: "fail-empty-slot",
      params: { block: slot },
    };
  const max = c.limits.blocks;
  if (max !== void 0 && blocks.length > max)
    return {
      key: c.view === "text" ? "fail-too-many-lines" : "fail-too-many-blocks",
      params: {
        used: blocks.length,
        max,
      },
    };
  for (const check of c.checks)
    if (check.startsWith("benutzt-block:") && !blocks.includes(check.slice(14)))
      return {
        key: "fail-missing-block",
        params: { block: check.slice(14) },
      };
  for (const check of c.checks) {
    const proc = procVerdict(check, program);
    if (proc !== null) return proc;
  }
  return null;
}
/**
 * "unterprogramm:name" (or "unterprogramm:name:n", with n parameters): the program has the subprogram and calls it.
 * Null when the check holds or is another one.
 */
function procVerdict(check, program) {
  const m = /^unterprogramm:([a-z_]\w*)(?::(\d))?$/.exec(check);
  if (m === null) return null;
  const name = m[1] ?? "";
  const proc = (program.procs ?? []).find((p) => p.name === name);
  if (proc === void 0)
    return {
      key: "fail-proc-missing",
      params: { fn: name },
    };
  if (m[2] !== void 0 && proc.params.length !== Number(m[2]))
    return {
      key: "fail-proc-params",
      params: {
        fn: name,
        count: Number(m[2]),
        got: proc.params.length,
      },
    };
  const calls = (body) =>
    body.some(
      (s) =>
        (s.s === "call" && s.name === name) ||
        ((s.s === "repeat" || s.s === "while") && calls(s.body)) ||
        (s.s === "if" && (calls(s.then) || calls(s.else ?? []))),
    );
  const acts = (body) =>
    body.some(
      (s) =>
        s.s === "cmd" ||
        s.s === "call" ||
        s.s === "setAt" ||
        ((s.s === "repeat" || s.s === "while") && acts(s.body)) ||
        (s.s === "if" && (acts(s.then) || acts(s.else ?? []))),
    );
  if (!acts(proc.body))
    return {
      key: "fail-proc-empty",
      params: { fn: name },
    };
  const read = /* @__PURE__ */ new Set();
  const note = (e) => {
    if (e.e === "var") read.add(e.name);
    if (e.e === "index") note(e.i);
    if ("a" in e) note(e.a);
    if ("b" in e) note(e.b);
  };
  const walk = (body) =>
    body.forEach((s) => {
      if (s.s === "cmd" || s.s === "call") s.args.forEach(note);
      if (s.s === "setAt") {
        note(s.i);
        note(s.value);
      }
      if (s.s === "set") note(s.value);
      if (s.s === "repeat") note(s.times);
      if (s.s === "while" || s.s === "if") note(s.cond);
      if (s.s === "repeat" || s.s === "while") walk(s.body);
      if (s.s === "if") {
        walk(s.then);
        walk(s.else ?? []);
      }
    });
  walk(proc.body);
  const unread = proc.params.find((x) => !read.has(x));
  if (unread !== void 0)
    return {
      key: "fail-proc-param-unused",
      params: {
        fn: name,
        kw: unread,
      },
    };
  if (!calls(program.main))
    return {
      key: "fail-proc-unused",
      params: {
        fn: name,
        call: `${name}(${proc.params.length > 0 ? "…" : ""})`,
      },
    };
  return null;
}
/** Runs the program on every test case; the first that fails, or null when all pass. */
function firstFailure(c, program) {
  const world = worldOf(c.world.type, c.world.version);
  if (world === void 0)
    return {
      test: 1,
      why: {
        key: "problem-world-version",
        params: { newest: 0 },
      },
    };
  const pre = programVerdict(c, program);
  if (pre !== null)
    return {
      test: 0,
      why: pre,
    };
  for (let n = 1; n <= testCount(c); n++) {
    const run = runToEnd(program, world, configAt(c, n), c.limits.steps ?? 1e3);
    const result = judgeRun(c, world, n, run);
    if (!result.ok)
      return {
        test: n,
        why: result.why ?? { key: "fail-limit" },
        run,
      };
  }
  const template = templateVerdict(c, program);
  return template === null
    ? null
    : {
        test: 0,
        why: template,
      };
}
/**
 * The check "wie-vorlage", after every test case passed (so that learners see what their program does first): the
 * first part where the program is built otherwise than the template, and whether only its place differs.
 */
function templateVerdict(c, program, ran = true) {
  const most = c.checks.find((k) => k.startsWith("hoechstens-geaendert:"));
  if (most !== void 0 && c.start !== null) {
    const max = Number(most.slice(21));
    const count = changedLines(c.start, program);
    if (count > max)
      return {
        key: "fail-changed-too-much",
        params: {
          count,
          max,
        },
      };
  }
  const template = c.checks.includes("wie-vorlage") ? c.vorlage : void 0;
  if (template === void 0) return null;
  const d = differenceOf(program, template.programm, countOf(template.ansicht));
  if (d === null) return null;
  const lead = ran ? "lead-ok" : "lead-fail";
  return {
    key: `fail-not-like-${d.nesting ? "nesting-" : ""}${template.ansicht}`,
    params: {
      at: d.at,
      lead,
    },
  };
}
// src/core/worlds/syntax.ts
/** Elements a page of grades 7-10 uses; others are reported as unknown (a typo like <h7> or <pp>). */
var KNOWN = new Set(
  "html head body title meta link style h1 h2 h3 h4 h5 h6 p br hr strong em b i u s small mark sub sup q blockquote code pre kbd ul ol li dl dt dd a img figure figcaption div span header footer main nav section article aside table caption thead tbody tfoot tr th td label input button textarea select option audio video source abbr time wbr col colgroup area map details summary del ins cite dfn var samp".split(
    " ",
  ),
);
/** Elements without end tag. */
var VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
/** Elements that may not stand inside a paragraph <p>. */
var BLOCKS = new Set(
  "p div ul ol li h1 h2 h3 h4 h5 h6 table blockquote pre header footer main nav section article aside figure hr dl".split(
    " ",
  ),
);
/** The first error among the attributes of a tag (the text between its name and ">"), or null. */
function attributeError(inner) {
  const re = /\s*([^\s"'=<>/]+)(\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?|\s*(["'])/gy;
  let m;
  let last = "";
  while (re.lastIndex < inner.length && (m = re.exec(inner)) !== null) {
    if (m[4] !== void 0)
      return {
        key: "fail-syntax-html-equals",
        name: last || "?",
      };
    last = (m[1] ?? "").toLowerCase();
    const value = m[3];
    if (value !== void 0 && !/^["']/.test(value))
      return {
        key: "fail-syntax-html-unquoted",
        name: last,
      };
    if (m[0] === "") break;
  }
  return null;
}
var lineAt = (text, index) => text.slice(0, index).split("\n").length;
/** The first syntax error of the HTML, or null. */
function htmlError(text) {
  const open = [];
  const err = (index, key, params = {}) => {
    const line = lineAt(text, index);
    return {
      part: "html",
      line,
      why: {
        key,
        params: {
          line,
          ...params,
        },
      },
    };
  };
  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf("<", i);
    if (lt < 0) break;
    if (text.startsWith("<!--", lt)) {
      const end = text.indexOf("-->", lt + 4);
      if (end < 0) return err(lt, "fail-syntax-html-comment");
      i = end + 3;
      continue;
    }
    if (/^<!doctype/i.test(text.slice(lt, lt + 9))) {
      const end = text.indexOf(">", lt);
      if (end < 0) return err(lt, "fail-syntax-html-no-gt", { tag: "!DOCTYPE" });
      i = end + 1;
      continue;
    }
    if (/^<\\[a-zA-Z]/.test(text.slice(lt, lt + 3))) return err(lt, "fail-syntax-html-backslash");
    const m = /^<(\/?)([a-zA-Z][a-zA-Z0-9]*)/.exec(text.slice(lt));
    if (m === null) {
      i = lt + 1;
      continue;
    }
    const closing = m[1] === "/";
    const tag = (m[2] ?? "").toLowerCase();
    let j = lt + m[0].length;
    let quote = null;
    let quoteAt = 0;
    for (; j < text.length; j++) {
      const ch = text[j];
      if (quote !== null) {
        if (ch === quote) quote = null;
        else if (ch === "\n" || ch === "<") return err(quoteAt, "fail-syntax-html-quote", { tag });
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        quoteAt = j;
      } else if (ch === ">") break;
      else if (ch === "<") return err(lt, "fail-syntax-html-no-gt", { tag });
    }
    if (quote !== null) return err(quoteAt, "fail-syntax-html-quote", { tag });
    if (j >= text.length) return err(lt, "fail-syntax-html-no-gt", { tag });
    if (!KNOWN.has(tag))
      return err(lt, "fail-syntax-html-unknown", {
        tag,
        shown: closing ? `</${tag}>` : `<${tag}>`,
      });
    if (
      closing &&
      text
        .slice(lt + m[0].length, j)
        .replace(/\/\s*$/, "")
        .trim() !== ""
    )
      return err(lt, "fail-syntax-html-end-attr", { tag });
    const attr = attributeError(text.slice(lt + m[0].length, j).replace(/\/\s*$/, ""));
    if (attr !== null)
      return err(lt, attr.key, {
        tag,
        name: attr.name,
      });
    const selfClosing = text[j - 1] === "/" && /[\s"'a-zA-Z0-9]/.test(text[j - 2] ?? "");
    if (selfClosing && !closing && !VOID.has(tag)) return err(lt, "fail-syntax-html-self-closing", { tag });
    if (closing) {
      if (VOID.has(tag)) return err(lt, "fail-syntax-html-void-close", { tag });
      const top = open.at(-1);
      if (top === void 0) return err(lt, "fail-syntax-html-stray", { tag });
      if (!open.some((o) => o.tag === tag))
        return err(lt, "fail-syntax-html-mismatch", {
          tag,
          open: top.tag,
          openLine: top.line,
        });
      if (top.tag !== tag)
        return err(lt, "fail-syntax-html-nesting", {
          tag,
          open: top.tag,
          openLine: top.line,
        });
      open.pop();
    } else {
      const top = open.at(-1);
      if (top?.tag === "p" && BLOCKS.has(tag))
        return err(lt, "fail-syntax-html-in-p", {
          tag,
          openLine: top.line,
        });
      if (tag === "li" && top?.tag !== "ul" && top?.tag !== "ol") return err(lt, "fail-syntax-html-li");
      if (tag === "a" && open.some((o) => o.tag === "a")) return err(lt, "fail-syntax-html-a-in-a");
      if (!VOID.has(tag) && !selfClosing)
        open.push({
          tag,
          line: lineAt(text, lt),
        });
    }
    if (!closing && tag === "style") {
      const end = text.toLowerCase().indexOf("</style", j);
      i = end < 0 ? text.length : end;
      continue;
    }
    i = j + 1;
  }
  const last = open.at(-1);
  if (last !== void 0) {
    const line = last.line;
    return {
      part: "html",
      line,
      why: {
        key: "fail-syntax-html-unclosed",
        params: {
          line,
          tag: last.tag,
        },
      },
    };
  }
  return null;
}
/** The first syntax error of the CSS, or null. */
function cssError(source) {
  const err = (index, key, params = {}) => {
    const line = lineAt(source, index);
    return {
      part: "css",
      line,
      why: {
        key,
        params: {
          line,
          ...params,
        },
      },
    };
  };
  let text = "";
  for (let i = 0; i < source.length;)
    if (source.startsWith("/*", i)) {
      const end = source.indexOf("*/", i + 2);
      if (end < 0) return err(i, "fail-syntax-css-comment");
      text += source.slice(i, end + 2).replace(/[^\n]/g, " ");
      i = end + 2;
    } else text += source[i++];
  const blocks = [];
  let declAt = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' || ch === "'") {
      const end = text.indexOf(ch, i + 1);
      if (end < 0 || text.slice(i, end).includes("\n")) return err(i, "fail-syntax-css-quote");
      i = end;
    } else if (ch === "(") {
      const end = text.indexOf(")", i + 1);
      if (end < 0) return err(i, "fail-syntax-css-bracket");
      i = end;
    } else if (ch === "{") {
      const top = blocks.at(-1);
      if (top?.kind === "rule") return err(top.at, "fail-syntax-css-unclosed");
      const selector = text.slice(declAt, i).trim();
      if (selector === "") return err(i, "fail-syntax-css-selector");
      const at = declAt + text.slice(declAt, i).search(/\S/);
      blocks.push({
        kind: /^@media/i.test(selector) ? "media" : "rule",
        at,
      });
      declAt = i + 1;
    } else if (ch === "}") {
      const top = blocks.pop();
      if (top === void 0) return err(i, "fail-syntax-css-stray");
      if (top.kind === "rule") {
        const e = declaration(text, declAt, i, err);
        if (e !== null) return e;
      } else if (text.slice(declAt, i).trim() !== "")
        return err(declAt + text.slice(declAt, i).search(/\S/), "fail-syntax-css-brace");
      declAt = i + 1;
    } else if (ch === ";") {
      if (blocks.at(-1)?.kind !== "rule") {
        if (text.slice(declAt, i).trim() === "") return err(i, "fail-syntax-css-stray-semicolon");
        return err(declAt + text.slice(declAt, i).search(/\S/), "fail-syntax-css-brace");
      }
      const e = declaration(text, declAt, i, err);
      if (e !== null) return e;
      declAt = i + 1;
    }
  }
  const open = blocks.at(-1);
  if (open !== void 0) return err(open.at, "fail-syntax-css-unclosed");
  if (text.slice(declAt).trim() !== "") return err(declAt + text.slice(declAt).search(/\S/), "fail-syntax-css-brace");
  return null;
}
/** One declaration "property: value" between `from` and `to`; empty is fine (";;" or "{ }"). */
function declaration(text, from, to, err) {
  const raw = text.slice(from, to);
  if (raw.trim() === "") return null;
  const at = from + raw.search(/\S/);
  const colon = raw.indexOf(":");
  if (colon < 0) return err(at, "fail-syntax-css-colon", { decl: raw.trim().slice(0, 40) });
  const property = raw.slice(0, colon).trim();
  if (!/^(--|-)?[a-zA-Z][a-zA-Z0-9-]*$/.test(property))
    return err(at, "fail-syntax-css-property", { property: property.slice(0, 40) });
  const value = raw.slice(colon + 1);
  const plain = value.replace(/"[^"]*"|'[^']*'|\([^)]*\)/g, (q) => " ".repeat(q.length));
  const next = /\s-?[a-zA-Z][a-zA-Z-]*\s*:/.exec(plain);
  if (next !== null)
    return err(from + colon + 1 + plain.slice(0, next.index).trimEnd().length, "fail-syntax-css-semicolon", {
      property,
    });
  if (value.trim() === "") return err(at, "fail-syntax-css-value", { property });
  const name = property.toLowerCase();
  if (!name.startsWith("-") && !PROPERTIES.has(name)) return err(at, "fail-syntax-css-unknown-property", { property });
  const v = value
    .trim()
    .replace(/\s*!important$/i, "")
    .toLowerCase();
  if (COLOUR_PROPERTIES.has(name)) {
    const word = v.split(/\s+/).find((w) => /^[a-zäöüß]+$/.test(w) && !COLOURS.has(w) && !KEYWORDS.has(w));
    if (word !== void 0)
      return err(at, "fail-syntax-css-colour", {
        property,
        value: word,
      });
  }
  if (LENGTH_PROPERTIES.has(name) && /(^|\s)[1-9][0-9]*(\.[0-9]+)?(\s|$)/.test(v))
    return err(at, "fail-syntax-css-unit", {
      property,
      value: v,
    });
  return null;
}
/** CSS properties a page of grades 7-10 uses; an unknown one is a typo ("colour", "align"). */
var PROPERTIES = new Set(
  "color background background-color background-image font font-size font-weight font-style font-family line-height letter-spacing text-align text-decoration text-decoration-line text-transform text-indent border border-top border-right border-bottom border-left border-color border-width border-style border-radius width height max-width min-width max-height min-height margin margin-top margin-right margin-bottom margin-left padding padding-top padding-right padding-bottom padding-left display list-style list-style-type float clear position top right bottom left z-index overflow opacity vertical-align white-space box-shadow text-shadow outline cursor gap flex flex-direction justify-content align-items flex-wrap grid-template-columns grid-template-areas grid-area box-sizing visibility content src transition transform".split(
    " ",
  ),
);
var COLOUR_PROPERTIES = /* @__PURE__ */ new Set(["color", "background-color", "border-color"]);
var LENGTH_PROPERTIES = /* @__PURE__ */ new Set([
  "font-size",
  "width",
  "height",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "border-width",
  "border-radius",
  "letter-spacing",
]);
var KEYWORDS = /* @__PURE__ */ new Set(["transparent", "currentcolor", "inherit", "initial", "unset"]);
/** The colour names of CSS. */
var COLOURS = new Set(
  "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen".split(
    " ",
  ),
);
/** What may stand in <head> (of the tags this workshop knows); everything else belongs into <body>. */
var HEAD = /* @__PURE__ */ new Set(["title", "meta", "style"]);
/**
 * In the document mode, after `htmlError` found none: the frame of a whole document. First <!DOCTYPE html>, then
 * <html> around everything, in it <head> and then <body> and nothing else, the title and the meta data in <head>, the
 * content in <body>. Browsers add what is missing on their own, so only the text shows it.
 */
function documentError(text) {
  const err = (index, key, params = {}) => {
    const line = lineAt(text, Math.max(0, index));
    return {
      part: "html",
      line,
      why: {
        key,
        params: {
          line,
          ...params,
        },
      },
    };
  };
  const blank = (c) => c.replace(/[^\n]/g, " ");
  const plain = text
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style)/gi, (_, a, b, c) => a + blank(b) + c)
    .replace(/(<title\b[^>]*>)([\s\S]*?)(<\/title)/gi, (_, a, b, c) => a + blank(b) + c);
  const first = plain.search(/\S/);
  if (first < 0 || !/^<!doctype\s+html\s*>/i.test(plain.slice(first))) return err(first, "fail-syntax-doc-doctype");
  const tags = [...plain.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)(?:[^>"']|"[^"]*"|'[^']*')*>/g)];
  const afterDoctype = plain.indexOf(">", first) + 1;
  const htmlTag = tags[0];
  if (htmlTag === void 0 || htmlTag[2]?.toLowerCase() !== "html" || htmlTag[1] === "/")
    return err(htmlTag?.index ?? afterDoctype, "fail-syntax-doc-html");
  if (/\S/.test(plain.slice(afterDoctype, htmlTag.index))) return err(afterDoctype, "fail-syntax-doc-html");
  const closeAt = tags.findLastIndex((t) => t[1] === "/" && t[2]?.toLowerCase() === "html");
  const close = tags[closeAt];
  if (close === void 0) return err(tags.at(-1)?.index ?? text.length, "fail-syntax-doc-html-end");
  if (/\S/.test(plain.slice((close.index ?? 0) + close[0].length)))
    return err(close.index ?? 0, "fail-syntax-doc-after");
  let depth = 0;
  let part = "";
  let headAt = htmlTag.index ?? 0;
  let seenBody = false;
  let titles = 0;
  let last = (htmlTag.index ?? 0) + htmlTag[0].length;
  const textBetween = (to) => {
    const i = plain.slice(last, to).search(/\S/);
    return i < 0 ? null : last + i;
  };
  for (const t of tags.slice(1, closeAt)) {
    const at = t.index ?? 0;
    const tag = (t[2] ?? "").toLowerCase();
    const closing = t[1] === "/";
    const loose = textBetween(at);
    if (loose !== null && depth === 0) return err(loose, "fail-syntax-doc-text");
    if (loose !== null && depth === 1 && part === "head") return err(loose, "fail-syntax-doc-text-head");
    last = at + t[0].length;
    if (tag === "html") return err(at, "fail-syntax-doc-html-twice");
    if (depth === 0 && !closing) {
      if (tag === "head" && part === "") [part, headAt] = ["head", at];
      else if (tag === "body" && !seenBody) {
        if (part === "") return err(at, "fail-syntax-doc-head");
        [part, seenBody] = ["body", true];
      } else if (tag === "head" || tag === "body") return err(at, "fail-syntax-doc-twice", { tag });
      else if (HEAD.has(tag) && part === "") return err(at, "fail-syntax-doc-head");
      else return err(at, "fail-syntax-doc-outside", { tag });
    } else if (depth === 1 && !closing) {
      if (part === "head" && !HEAD.has(tag)) return err(at, "fail-syntax-doc-in-head", { tag });
      if (part === "body" && (tag === "title" || tag === "meta")) return err(at, "fail-syntax-doc-in-body", { tag });
    }
    if (tag === "title" && !closing && ++titles > 1) return err(at, "fail-syntax-doc-title-twice");
    if (!VOID.has(tag) && !/\/\s*>$/.test(t[0])) depth += closing ? -1 : 1;
  }
  const loose = textBetween(close.index ?? 0);
  if (loose !== null && depth === 0) return err(loose, "fail-syntax-doc-text");
  if (part === "") return err(htmlTag.index ?? 0, "fail-syntax-doc-head");
  if (!seenBody) return err(close.index ?? 0, "fail-syntax-doc-body");
  if (titles === 0) return err(headAt, "fail-syntax-doc-title");
  return null;
}
/** The first syntax error of both parts, HTML first; in the document mode the frame of the document too. */
var syntaxError = (html, css, dokument = false) =>
  htmlError(html) ?? (dokument ? documentError(html) : null) ?? cssError(css);
var de_default = {
  app: "Programmierwerkstatt",
  "robot-name": "Kiko",
  "loading-editor": "Die Blöcke werden geladen …",
  "rotate-hint": "Dreh dein Gerät quer, dann hast du mehr Platz.",
  task: "Aufgabe",
  "blocks-count": "Blöcke: {used} von höchstens {max}",
  "blocks-count-free": "Blöcke: {used}",
  "tests-label": "Rätsel dieser Aufgabe",
  "test-n": "Rätsel {n}",
  "test-shown": "{count} Rätsel",
  run: "Start",
  continue: "Weiter",
  step: "Ein Schritt",
  stop: "Stopp",
  reset: "Zurücksetzen",
  tempo: "Tempo",
  "tempo-slow": "langsam",
  "tempo-fast": "schnell",
  "phase-edit": "Bau dein Programm. Dann drück „Start“.",
  "phase-running": "Kiko führt dein Programm aus.",
  "phase-paused": "Angehalten. Ausgeführte Blöcke: {commands}",
  "solved-attempts": "Du hast {attempts} Versuche gebraucht.",
  "solved-first": "Gleich im ersten Versuch!",
  "failed-test": "Rätsel {n}: {why}",
  "hint-show": "Hinweis zeigen ({n} von {count})",
  hints: "Hinweise",
  "back-result": "Für deine Lehrkraft (oder einen KI-Tutor, wenn ihr einen benutzt)",
  "result-solved": "Aufgabe „{title}“: gelöst im {attempts}. Versuch",
  "result-open": "Aufgabe „{title}“: noch nicht gelöst, Versuche: {attempts}",
  copy: "Kopieren",
  copied: "Kopiert.",
  "problems-title": "Diese Aufgabe kann die Werkstatt nicht öffnen.",
  "problems-more": "Frag die Person, die dir den Link gegeben hat. Oder wähl eine Aufgabe aus der Liste oben.",
  "problem-at": "{path}: {what}",
  "fail-wall": "Vor Kiko ist eine Wand. Er steht in Feld ({x}|{y}) und kann nicht vorwärts gehen.",
  "fail-not-at-goal": "Das Programm ist zu Ende, aber Kiko steht in Feld ({x}|{y}), nicht im Ziel.",
  "fail-limit":
    "Das Programm hört nicht auf: Nach {steps} Befehlen ist es noch nicht fertig. Läuft Kiko hin und her oder im Kreis?",
  "fail-empty": "Dein Programm hat noch keine Blöcke. Häng Blöcke unter „Programm“.",
  "fail-too-many-blocks": "Du hast {used} Blöcke benutzt. Erlaubt sind höchstens {max}.",
  "fail-missing-block": "Benutz den Block „{block}“.",
  "fail-unknown-block": "Den Block „{name}“ kennt diese Welt nicht.",
  "fail-unknown-variable":
    "Die Variable {name} hat noch keinen Wert. Ist der Name richtig geschrieben? Sonst gib ihr weiter oben einen Wert, zum Beispiel {name} = 0.",
  "fail-divide-by-zero": "Durch 0 kann man nicht teilen.",
  "describe-labyrinth": "Labyrinth. Kiko steht in Feld ({x}|{y}) und schaut nach {facing}.",
  "describe-labyrinth-goal": "Kiko ist im Ziel.",
  "word-north": "Norden (oben)",
  "word-east": "Osten (rechts)",
  "word-south": "Süden (unten)",
  "word-west": "Westen (links)",
  "problem-not-object": "Das ist keine Aufgabe im Format der Werkstatt.",
  "problem-unreadable": "Der Link ist beschädigt. Die Aufgabe lässt sich nicht lesen.",
  "problem-too-long": "Der Link ist zu lang (höchstens {max} Zeichen).",
  "problem-unknown-field": "Dieses Feld gibt es nicht.",
  "problem-format": "„format“ muss 1 sein.",
  "problem-id": "Die id besteht aus Kleinbuchstaben, Ziffern und Bindestrichen.",
  "problem-text": 'Hier gehört ein Text je Sprache hin: { "de": …, "en": … }.',
  "problem-text-german": "Der deutsche Text fehlt.",
  "problem-language": "Diese Sprache kennt die Werkstatt nicht (de, en).",
  "problem-text-length": "Der Text ist leer oder länger als {max} Zeichen.",
  "problem-world-type": "Diese Welt kennt die Werkstatt nicht.",
  "problem-world-version": "Diese Version der Welt gibt es nicht. Die neueste ist {newest}.",
  "problem-config": "Die Welt braucht ihre Einstellungen als Objekt.",
  "problem-facing": "Die Richtung ist north, east, south oder west.",
  "problem-map-size": "Die Karte hat gleich lange Zeilen und höchstens {max} × {max} Felder.",
  "problem-map-chars": "Die Karte enthält nur #, ., S und Z.",
  "problem-map-start": "Die Karte braucht genau einen Start S.",
  "problem-map-goal": "Die Karte braucht ein Ziel Z.",
  "problem-toolbox": "Die Werkzeugkiste ist eine Liste von 1 bis 30 Blöcken.",
  "problem-block": "Den Block „{name}“ gibt es in dieser Welt nicht.",
  "problem-program": "Das ist kein gültiges Programm.",
  "problem-limits": "Grenzen: blocks 1 bis 200, steps 1 bis 10 000.",
  "problem-tests": "Testfälle: höchstens 9, jeder nur mit „config“.",
  "problem-checks": "Es braucht mindestens eine Prüfung.",
  "problem-check": "Die Prüfung „{name}“ gibt es nicht.",
  "problem-hints": "Höchstens 3 Hinweise.",
  "problem-view": "Die Ansicht ist „bloecke“, in der Welt html „text“.",
  "problem-back-url": "Der Rückweg ist ein Pfad auf lernapps.net, z. B. /informatik/schleifen/.",
  world: "Welt",
  editor: "Programm",
  "block-programm": "Programm",
  "block-vorwaerts": "gehe vorwärts",
  "block-links": "drehe dich nach links",
  "block-rechts": "drehe dich nach rechts",
  "block-wiederhole": "wiederhole %1 mal",
  "block-solange": "solange %1 tue",
  "block-wenn": "wenn %1 dann",
  "block-wenn-sonst": "wenn %1 dann",
  "block-sonst": "sonst",
  "block-nicht": "nicht %1",
  "block-wand-voraus": "Wand voraus?",
  "block-wand-links": "Wand links?",
  "block-wand-rechts": "Wand rechts?",
  "block-am-ziel": "am Ziel?",
  "category-move": "Bewegen",
  "category-control": "Steuerung",
  "category-sense": "Fragen",
  "fail-empty-slot": "Im Block „{block}“ fehlt noch eine Frage. Setz eine Frage in die Lücke.",
  "solved-all": "Geschafft! Dein Programm löst alle {count} Rätsel.",
  "tests-explain":
    "Diese Aufgabe hat {count} Rätsel: Varianten des Labyrinths oder Bildes. Dein Programm muss alle lösen. „Start“ probiert es in allen nacheinander aus. Mit den Reitern über dem Bild schaust du dir jedes Rätsel an.",
  help: "So funktioniert die Werkstatt",
  "help-blocks":
    "Zieh Blöcke aus der Liste und häng sie unter den braunen Block „Programm“. Nur Blöcke, die dort hängen, laufen. Legst du einen Block unter das Programm, hängt er sich unten an. Lose Blöcke sind blass und haben ein Warnzeichen (ein Screenreader sagt „ausgeschaltet“).",
  "help-robot":
    "Kiko ist ein Roboter. Das Dreieck an seinem Kreis zeigt, wohin er schaut. „links“ und „rechts“ gelten aus seiner Sicht, also vom Dreieck aus.",
  "help-run":
    "„Start“ führt dein Programm aus. „Ein Schritt“ führt nur einen Block aus. In der Arbeitsfläche ist der Block markiert, der gerade dran war.",
  "help-keys":
    "Mit der Tastatur: Drück Tab, bis du in der Arbeitsfläche bist (ein Screenreader sagt „Stapel von Blöcken“). Drück T: Jetzt bist du in der Liste der Blöcke. Mit den Pfeiltasten gehst du durch die Liste (in einer Reihe mit Pfeil nach rechts). Enter nimmt einen Block. Mit den Pfeiltasten wählst du seinen Platz; ein Screenreader sagt dir, wohin er kommt. Enter legt ihn ab; ohne gewählten Platz kommt er ans Ende des Programms. Mit T kommst du zurück zur Liste. Eine Zahl in einem Block änderst du so: Pfeil nach rechts bis zur Zahl, Enter, Zahl tippen, Enter.",
  "new-blocks": "Blöcke in dieser Aufgabe",
  "explain-wiederhole":
    "„wiederhole … mal“: Die Blöcke darin laufen so oft, wie die Zahl sagt. Ein Block, der andere Blöcke wiederholt, heißt Schleife. Die Zahl änderst du mit einem Klick darauf oder mit der Tastatur.",
  "explain-solange":
    "„solange … tue“: Die Blöcke darin laufen immer wieder, solange die Antwort auf die Frage „ja“ ist.",
  "explain-wenn": "„wenn … dann“: Die Blöcke darin laufen nur, wenn die Antwort auf die Frage „ja“ ist.",
  "explain-wenn-sonst":
    "„wenn … dann … sonst“: Ist die Antwort „ja“, laufen die Blöcke bei „dann“. Ist sie „nein“, laufen die Blöcke bei „sonst“.",
  "explain-nicht": "„nicht“ dreht die Antwort einer Frage um: aus „ja“ wird „nein“.",
  "explain-wand-voraus": "„Wand voraus?“ fragt: Ist direkt vor Kiko eine Wand?",
  "explain-wand-links": "„Wand links?“ fragt: Ist links neben Kiko eine Wand?",
  "explain-wand-rechts": "„Wand rechts?“ fragt: Ist rechts neben Kiko eine Wand?",
  "explain-am-ziel": "„am Ziel?“ fragt: Steht Kiko auf dem Ziel?",
  "word-wiederhole": "wiederhole … mal",
  "word-solange": "solange … tue",
  "word-wenn": "wenn … dann",
  "word-wenn-sonst": "wenn … dann … sonst",
  "word-nicht": "nicht",
  "word-vorwaerts": "gehe vorwärts",
  "word-links": "drehe dich nach links",
  "word-rechts": "drehe dich nach rechts",
  next: "Weiter zur nächsten Aufgabe: {title}",
  "help-map-labyrinth":
    "Dunkle Felder sind Wände, helle Felder sind Weg, das grüne Feld mit der Fahne ist das Ziel. Die Punkte zeigen, wo Kiko schon war. Oben stehen die Spalten, links die Zeilen: Feld (4|2) heißt Spalte 4, Zeile 2.",
  "block-gehe": "gehe %1 Pixel",
  "block-drehe-links-um": "drehe dich um %1 Grad nach links",
  "block-drehe-rechts-um": "drehe dich um %1 Grad nach rechts",
  "block-stift-hoch": "Stift hoch",
  "block-stift-runter": "Stift runter",
  "block-farbe": "nimm die Farbe %1",
  "colour-1": "Blau",
  "colour-2": "Orange",
  "colour-3": "Grün",
  "colour-4": "Lila",
  "explain-gehe":
    "„gehe … Pixel“: Kiko geht so viele Pixel nach vorn und zeichnet dabei eine Linie. Die Zahl änderst du mit einem Klick darauf.",
  "explain-drehe-rechts-um":
    "„drehe dich um … Grad nach links/rechts“: Kiko dreht sich auf der Stelle. 90 Grad sind eine Vierteldrehung, 360 Grad einmal ganz herum.",
  "explain-farbe":
    "„nimm die Farbe …“: Ab jetzt zeichnet Kiko in dieser Farbe. Ob dein Bild zum grauen passt, hängt nicht von der Farbe ab.",
  "explain-stift-hoch": "„Stift hoch“: Kiko geht, ohne zu zeichnen. „Stift runter“: Er zeichnet wieder.",
  "describe-turtle":
    "Zeichenfläche. Kiko steht bei ({x}|{y}) und schaut in Richtung {winkel} Grad (0 Grad ist oben). Er hat {lines} Linien gezeichnet.",
  "describe-turtle-target": "Das graue Bild zeigt, was Kiko zeichnen soll.",
  "fail-picture-missing": "Dein Bild ist noch nicht gleich: Bei ({x}|{y}) fehlt ein Stück der grauen Linie.",
  "fail-picture-extra": "Bei ({x}|{y}) hast du eine Linie gezeichnet, die im grauen Bild nicht vorkommt.",
  "fail-too-many-lines": "Dein Programm hat {used} Zeilen. Erlaubt sind höchstens {max}.",
  "problem-turtle-start": "Der Start hat x und y von 0 bis {size} und einen Winkel von 0 bis 359.",
  "help-map-turtle":
    "Beim Zeichnen geht Kiko nicht über Felder: Er zeichnet auf einer Fläche von 200 × 200 Pixeln. Das graue Bild soll er nachzeichnen. Die Zahlen am Rand helfen dir, Stellen zu finden: (50|100) heißt 50 nach rechts, 100 nach unten. Zu Beginn schaut Kiko nach oben.",
  authoring: "Eigene Aufgabe bauen",
  "authoring-intro":
    "Für Lehrkräfte und Apps: Füg eine Aufgabe als JSON ein. Die Werkstatt prüft sie sofort. Dann probierst du sie aus und kopierst den Link.",
  "authoring-schema": "Das Format steht im Schema:",
  "authoring-language":
    'Die Werkstatt zeigt die Sprache der Seite: Ein deutscher Explainer verlinkt den deutschen Link (/coding/app/), ein englischer den englischen (/coding/en/app/). Texte der Aufgabe gibst du als { "de": …, "en": … } an; Deutsch ist Pflicht.',
  "authoring-script": "Zur Build-Zeit prüft eine App Aufgabe und Musterlösung mit dem Prüfskript:",
  "authoring-examples": "Beispiel laden:",
  "authoring-draft": "Aufgabe (JSON)",
  "authoring-problems": "{count} Probleme gefunden:",
  "authoring-valid": "Die Aufgabe ist gültig.",
  "authoring-try": "Ausprobieren",
  "authoring-back": "Zurück zum Bearbeiten",
  "authoring-length": "Länge nach c=: {length} von höchstens {max} Zeichen",
  "authoring-link-de": "Link für deutsche Seiten:",
  "authoring-link-en": "Link für englische Seiten:",
  "problem-json": "Das ist kein gültiges JSON. Fehlt ein Komma oder eine Klammer?",
  "solved-before": "schon gelöst",
  "authoring-visit":
    "Ein Link mit Aufgabe gilt für den ganzen Besuch. Wer in der Liste eine andere Aufgabe wählt, verlässt ihn; der Zurück-Knopf des Browsers führt wieder hin. Hängt an den Link also keine Route (#…).",
  "problem-number": "Hier ist eine Zahl von {min} bis {max} erlaubt.",
  "problem-target-lines": "Das Zielbild hat zu viele Linien (höchstens {max}) oder hört nicht auf.",
  "fail-endless": "Dein Programm läuft im Kreis, ohne dass Kiko etwas tut. Sieh dir die Schleifen an.",
  "solved-labyrinth": "Geschafft! Kiko ist im Ziel.",
  "solved-turtle": "Geschafft! Dein Bild stimmt.",
  "word-gehe": "gehe … Pixel",
  "word-drehe-links-um": "drehe dich um … Grad nach links",
  "word-drehe-rechts-um": "drehe dich um … Grad nach rechts",
  "word-farbe": "nimm die Farbe …",
  "word-stift-hoch": "Stift hoch",
  "word-stift-runter": "Stift runter",
  "word-wand-voraus": "Wand voraus?",
  "word-am-ziel": "am Ziel?",
  "word-wand-rechts": "Wand rechts?",
  "word-wand-links": "Wand links?",
  "describe-labyrinth-around": "Frei: {free}. Das Ziel ist in Feld ({gx}|{gy}).",
  "word-dir-ahead": "vorne",
  "word-dir-left": "links",
  "word-dir-right": "rechts",
  "word-dir-none": "nirgends",
  "copy-for": "{what} kopieren",
  "copy-missing": "Kopieren geht hier nicht. Markier den Text und kopier ihn selbst.",
  "problem-html-solution":
    "Eine Lösung der Welt html ist eine JSON-Datei { html, css, doms }: der Code und für jedes Rätsel das DOM der Vorschau, so wie der Browser es berechnet.",
  "problem-solution-block": "Die Musterlösung benutzt den Block „{name}“, der nicht in der Werkzeugkiste ist.",
  "solved-both": "Geschafft! Dein Programm löst beide Rätsel.",
  "all-done": "Das war die letzte Aufgabe dieses Wegs.",
  "scroll-hint": "Wisch die Reihe der Blöcke zur Seite, dann siehst du alle.",
  "test-ok": "gelöst",
  "test-fail": "nicht gelöst",
  "running-test": "Kiko löst Rätsel {n} von {count}.",
  "block-weg-frei": "Weg frei?",
  "explain-weg-frei": "„Weg frei?“ fragt: Kann Kiko vorwärts gehen, ohne an eine Wand zu stoßen?",
  "word-weg-frei": "Weg frei?",
  "authoring-beginners":
    'Für Einsteiger: „Weg frei?“ ist „Wand voraus?“ umgedreht und kommt ohne „nicht“ aus. Ein Befehl mit "locked": true im Startprogramm ist fest: Lernende füllen nur seine Lücken (Lückenaufgaben).',
  "fail-predict-no-way": "Setz zuerst den Weg von Kiko: Feld für Feld, so wie Kiko geht.",
  "fail-predict-no-picture": "Wähl zuerst das Bild, das Kiko malt.",
  "fail-predict-step":
    "Bis Schritt {ok} stimmt deine Vorhersage. In Schritt {step} geht Kiko auf Feld ({x}|{y}), du hast Feld ({px}|{py}) gesetzt.",
  "fail-predict-step-first":
    "Schon Schritt 1 ist anders: Kiko geht auf Feld ({x}|{y}), du hast Feld ({px}|{py}) gesetzt.",
  "fail-predict-more":
    "Bis Schritt {ok} stimmt deine Vorhersage. Dann geht Kiko weiter: In Schritt {step} geht er auf Feld ({x}|{y}).",
  "fail-predict-less":
    "Bis Schritt {ok} stimmt deine Vorhersage. Dann bleibt Kiko in Feld ({x}|{y}) stehen. Du hast danach noch Feld ({px}|{py}) gesetzt.",
  "fail-predict-line":
    "Bis Linie {ok} stimmt dein Bild. Linie {line} zeichnet Kiko von ({x1}|{y1}) nach ({x2}|{y2}), in deinem Bild geht sie nach ({px}|{py}).",
  "fail-predict-line-first":
    "Schon Linie 1 ist anders: Kiko zeichnet sie von ({x1}|{y1}) nach ({x2}|{y2}), in deinem Bild geht sie nach ({px}|{py}).",
  "fail-predict-line-more":
    "Bis Linie {ok} stimmt dein Bild. Dann zeichnet Kiko noch Linie {line}: von ({x1}|{y1}) nach ({x2}|{y2}).",
  "fail-predict-line-less":
    "Bis Linie {ok} stimmt dein Bild. Dann hört Kiko auf: Sein Bild hat {lines} Linien, deins hat mehr.",
  "problem-predict-field": "„vorhersage“ gibt es nur mit der Prüfung „vorhersage“, und nur in der Welt Turtle.",
  "problem-predict-checks": "Mit „vorhersage“ ist sie die einzige Prüfung.",
  "problem-predict-start":
    "Eine Vorhersage braucht ein Startprogramm mit Blöcken: Das ist das Programm, das Lernende lesen.",
  "problem-predict-pictures":
    'Turtle: „vorhersage“ ist { "bilder": [ … ] } mit 2 oder 3 Programmen für die falschen Bilder.',
  "problem-predict-run":
    "Rätsel {n}: Das Startprogramm läuft nicht bis zum Ende. Eine Vorhersage braucht einen Lauf ohne Fehler.",
  "problem-predict-same": "Rätsel {n}: Dieses falsche Bild ist dasselbe wie das richtige.",
  "field-name": "Feld ({x}|{y})",
  "predict-title": "Deine Vorhersage",
  "predict-from-start": "Kiko startet in {field}. Auf welches Feld geht er zuerst?",
  "predict-from": "Zuletzt gesetzt: {field}. Auf welches Feld geht Kiko danach?",
  "predict-next": "Nächstes Feld, auf der Karte gesehen",
  "predict-dir-up": "nach oben",
  "predict-dir-right": "nach rechts",
  "predict-dir-down": "nach unten",
  "predict-dir-left": "nach links",
  "predict-wall": "Da ist eine Wand.",
  "predict-empty": "Noch kein Feld gesetzt.",
  "predict-undo": "Letztes Feld weg",
  "predict-clear": "Alles löschen",
  "predict-set": "Schritt {n}: {field}",
  "predict-back": "Letztes Feld weg. Noch {n} Felder.",
  "predict-cleared": "Vorhersage gelöscht.",
  "program-text": "Das Programm als Text",
  "phase-predict": "Setz den Weg von Kiko, dann drück „Start“.",
  "phase-predict-picture": "Wähl ein Bild, dann drück „Start“.",
  "help-predict-read":
    "Das Programm ist fertig. Du kannst es lesen, aber nicht ändern. Es steht auch als Text da: „Das Programm als Text“.",
  "help-predict-way":
    "Setz die Felder, durch die Kiko geht, der Reihe nach: Klick auf ein Feld neben dem letzten, oder nimm die Pfeil-Knöpfe. Die Pfeile gelten für die Karte (oben ist oben), nicht für Kikos Blick.",
  "help-predict-run":
    "„Start“ lässt Kiko das Programm ausführen; der Block, der gerade dran ist, ist markiert. „Ein Befehl“ führt nur den nächsten Befehl aus: einmal gehen oder einmal drehen („wiederhole“ und „solange“ zählen nicht mit). Weicht Kiko von deiner Vorhersage ab, bleibt er dort stehen, und du liest, bei welchem Schritt. Der markierte Block zeigt, wo im Programm das war.",
  "tests-explain-predict":
    "Diese Aufgabe hat {count} Rätsel: verschiedene Karten, dasselbe Programm. Mit den Reitern über der Karte wechselst du; setz in jedem Rätsel den Weg.",
  "solved-predict": "Richtig vorhergesagt! Kiko geht genau die Felder, die du gesetzt hast.",
  "solved-predict-all": "Richtig vorhergesagt, in allen {count} Rätseln!",
  "picture-name": "Bild {letter}",
  "picture-line": "Linie {n}: von ({x1}|{y1}) nach ({x2}|{y2})",
  "picture-chosen": "{name} gewählt.",
  "picture-legend": "Welches Bild malt Kiko?",
  "picture-describe": "Beschreibung: {count} Linien",
  "help-predict-picture":
    "Unter der Fläche stehen mehrere Bilder. Nur eines malt Kiko mit diesem Programm. Wähl es aus. Jedes Bild hat eine Beschreibung, Linie für Linie.",
  "help-map-turtle-predict":
    "Beim Zeichnen geht Kiko nicht über Felder: Er zeichnet auf einer Fläche von 200 × 200 Pixeln. Die Zahlen am Rand helfen dir, Stellen zu finden: (50|100) heißt 50 nach rechts, 100 nach unten. Zu Beginn steht Kiko in der Mitte und schaut nach oben.",
  "step-command": "Ein Befehl",
  "phase-running-predict": "Kiko führt das Programm aus.",
  "phase-paused-predict": "Angehalten. Ausgeführte Befehle: {commands}. Der markierte Block war gerade dran.",
  "predict-not-next": "Dieses Feld geht nicht: Kiko geht immer nur auf ein Feld neben dem letzten.",
  "predict-not-wall": "Dieses Feld geht nicht: Da ist eine Wand.",
  "help-predict-marks": "Kikos Weg ist orange. Das Feld, an dem deine Vorhersage abweicht, ist rot umrandet.",
  "fail-predict-less-none": "Kiko bleibt auf seinem Startfeld ({x}|{y}). Du hast Feld ({px}|{py}) gesetzt.",
  "solved-predict-picture": "Richtig vorhergesagt! Kiko malt genau dieses Bild.",
  "loose-block": "Dieser Block hängt nicht am Programm und läuft nicht. Häng ihn unter den letzten Block.",
  "loose-blocks":
    "Lose Blöcke: {count}. Sie hängen nicht am Programm und laufen nicht. Du erkennst sie am Warnzeichen.",
  "solved-predict-both": "Richtig vorhergesagt, in beiden Rätseln!",
  "all-done-more": "Lust auf mehr? Bau eine eigene Aufgabe",
  "explain-predict-wiederhole":
    "„wiederhole … mal“: Die Blöcke darin laufen so oft, wie die Zahl sagt. Ein Block, der andere Blöcke wiederholt, heißt Schleife.",
  "explain-predict-gehe": "„gehe … Pixel“: Kiko geht so viele Pixel nach vorn und zeichnet dabei eine Linie.",
  "problem-html-start": "In der Welt html steht der Startcode in world.config (html, css); „start“ ist null.",
  "problem-html-code": "html und css sind Text, höchstens {max} Zeichen.",
  "problem-html-expect": "„erwartet“ ist eine Liste von 1 bis 20 Erwartungen.",
  "problem-html-selector": "Der Selektor kennt nur Element, #id, .klasse und Leerzeichen (darin).",
  "fail-html-none": "„{selektor}“ darf es nicht geben.",
  "fail-html-count": "Es braucht mindestens {want}× „{selektor}“. Gefunden: {found}.",
  "fail-html-text": "In „{selektor}“ soll stehen: {text}",
  "fail-html-attr": '„{selektor}“ braucht {name}="{value}".',
  "fail-html-style": "„{selektor}“: {prop} soll {value} sein. Jetzt: {found}.",
  "fail-html-unchecked": "Drück „Prüfen“.",
  "describe-html": "Vorschau mit {elements} Elementen.",
  "html-code": "HTML",
  "css-code": "CSS",
  "html-preview": "Vorschau",
  "html-check": "Prüfen",
  "solved-html": "Geschafft! Deine Seite passt.",
  "html-reset": "Code zurücksetzen",
  "fail-syntax-html-comment": "HTML, Zeile {line}: Der Kommentar <!-- wird nicht mit --> geschlossen.",
  "fail-syntax-html-no-gt": "HTML, Zeile {line}: Dem Tag <{tag} fehlt das >.",
  "fail-syntax-html-quote": "HTML, Zeile {line}: Im Tag <{tag}> fehlt ein schließendes Anführungszeichen.",
  "fail-syntax-html-unknown": "HTML, Zeile {line}: Das Tag {shown} kennt diese Werkstatt nicht. Ein Tippfehler?",
  "fail-syntax-html-end-attr":
    "HTML, Zeile {line}: Im End-Tag </{tag}> steht etwas hinter dem Namen. Ein End-Tag hat nur den Namen. Angaben wie href gehören in das Start-Tag <{tag} …>.",
  "fail-syntax-html-void-close": "HTML, Zeile {line}: <{tag}> hat kein End-Tag. Lass </{tag}> weg.",
  "fail-syntax-html-stray": "HTML, Zeile {line}: Zu </{tag}> gibt es kein offenes <{tag}>.",
  "fail-syntax-html-nesting":
    "HTML, Zeile {line}: </{tag}> kommt zu früh. Erst muss <{open}> aus Zeile {openLine} mit </{open}> geschlossen werden.",
  "fail-syntax-html-unclosed": "HTML, Zeile {line}: <{tag}> wird nicht geschlossen. Es fehlt </{tag}>.",
  "fail-syntax-css-comment": "CSS, Zeile {line}: Der Kommentar /* wird nicht mit */ geschlossen.",
  "fail-syntax-css-unclosed":
    "CSS, Zeile {line}: Die Regel, die hier beginnt, wird nicht mit } geschlossen. Setz } hinter ihre letzte Eigenschaft.",
  "fail-syntax-css-selector": "CSS, Zeile {line}: Vor { fehlt der Selektor, zum Beispiel h1.",
  "fail-syntax-css-stray": "CSS, Zeile {line}: Zu dieser } gibt es keine {.",
  "fail-syntax-css-brace":
    "CSS, Zeile {line}: Hier fehlen die geschweiften Klammern: Eigenschaften stehen in { … } hinter dem Selektor.",
  "fail-syntax-css-colon": "CSS, Zeile {line}: In „{decl}“ fehlt der Doppelpunkt zwischen Eigenschaft und Wert.",
  "fail-syntax-css-property": "CSS, Zeile {line}: „{property}“ ist kein Name einer Eigenschaft.",
  "fail-syntax-css-semicolon": "CSS, Zeile {line}: Hinter dem Wert von {property} fehlt ein Semikolon (;).",
  "fail-syntax-css-value": "CSS, Zeile {line}: {property} hat keinen Wert.",
  "problem-html-edit": "„bearbeiten“ ist beides, html oder css.",
  "failed-hidden": "Auf einer anderen Seite mit deinem CSS passt es nicht: {why}",
  "html-locked": "nur lesen",
  "help-html": "So funktioniert die Welt HTML und CSS",
  "help-html-write":
    "Schreib HTML (was auf der Seite steht) und CSS (wie es aussieht) in die Felder. Die Vorschau zeigt sofort deine Seite. Die Zahlen links sind die Zeilen.",
  "help-html-check":
    "„Prüfen“ schaut zuerst, ob dein Code richtig geschrieben ist. Dann schaut es auf die Seite: Was ist da, und wie sieht es aus? Es vergleicht nicht Buchstabe für Buchstabe.",
  "help-html-syntax":
    "Findet „Prüfen“ einen Schreibfehler (einen Syntaxfehler), nennt es die Zeile und den Grund. Manchmal liegt der Fehler eine Zeile davor. Browser zeigen eine Seite oft trotz Fehlern; hier schließt du jedes Element, das du öffnest, und setzt jeden Wert in Anführungszeichen. Nur leere Elemente wie <img> und <br> haben kein End-Tag.",
  "help-html-safe":
    "In der Vorschau läuft kein JavaScript, und sie lädt nichts aus dem Internet. Links öffnen sich hier nicht.",
  "help-html-keys":
    "Mit der Tastatur: Tab springt von einem Feld zum nächsten und zu „Prüfen“. Einrücken geht mit Leerzeichen.",
  "fail-html-attr-any": "„{selektor}“ braucht das Attribut {name} mit einem Wert.",
  "fail-syntax-html-mismatch":
    "HTML, Zeile {line}: </{tag}> passt nicht zu <{open}> aus Zeile {openLine}. Start-Tag und End-Tag brauchen denselben Namen.",
  "fail-wall-after-goal":
    "Kiko war schon im Ziel, aber das Programm lief weiter: Jetzt steht er in Feld ({x}|{y}) vor einer Wand. Das Ziel beendet das Programm nicht. Lass ihn so oft gehen, wie es bis zum Ziel braucht, oder nimm „solange nicht am Ziel?“.",
  "help-categories":
    "Hat eine Aufgabe viele Blöcke, stehen sie links in Gruppen („Bewegen“, „Steuerung“, „Fragen“). Klick auf eine Gruppe, dann siehst du ihre Blöcke.",
  "fail-syntax-html-backslash": "HTML, Zeile {line}: Ein End-Tag schreibt man mit /, nicht mit \\, zum Beispiel </p>.",
  "fail-syntax-html-unquoted":
    'HTML, Zeile {line}: Im Tag <{tag}> steht der Wert von {name} ohne Anführungszeichen. Schreib {name}="…".',
  "fail-syntax-html-self-closing": "HTML, Zeile {line}: <{tag}/> geht nicht: <{tag}> braucht ein End-Tag </{tag}>.",
  "fail-syntax-css-unknown-property":
    "CSS, Zeile {line}: Die Eigenschaft „{property}“ gibt es in CSS nicht. Ein Tippfehler?",
  "fail-syntax-css-colour":
    "CSS, Zeile {line}: „{value}“ ist keine Farbe, die CSS kennt. CSS kennt englische Namen wie red, green, blue.",
  "fail-syntax-css-unit": "CSS, Zeile {line}: Bei {property} fehlt hinter der Zahl die Einheit, zum Beispiel 18px.",
  "help-html-words":
    'Die Wörter: Ein Element besteht aus Start-Tag <p>, Inhalt und End-Tag </p>. Ein Attribut steht im Start-Tag und hat einen Wert in Anführungszeichen: <a href="…">. In CSS wählt der Selektor aus, was gestaltet wird (h1, p, .klasse für alle mit class="klasse"); in geschweiften Klammern stehen Eigenschaften mit ihren Werten: color: green;',
  "fail-html-hint": "{text}",
  "fail-syntax-html-equals": "HTML, Zeile {line}: Im Tag <{tag}> fehlt das = zwischen {name} und seinem Wert.",
  "fail-syntax-html-in-p":
    "HTML, Zeile {line}: <{tag}> darf nicht in einem Absatz <p> (Zeile {openLine}) stehen. Schließ den Absatz vorher mit </p>.",
  "fail-syntax-html-li":
    "HTML, Zeile {line}: Ein Listenpunkt <li> steht nur direkt in einer Liste <ul> oder <ol>. Steht davor ein <li> ohne </li>? Der Browser würde es oft zulassen, diese Werkstatt will jedes </li> sehen.",
  "fail-syntax-html-a-in-a":
    "HTML, Zeile {line}: Ein Link <a> darf nicht in einem anderen Link stehen. Schließ den ersten vorher mit </a>.",
  "fail-syntax-css-quote": "CSS, Zeile {line}: Hier fehlt ein schließendes Anführungszeichen.",
  "fail-syntax-css-bracket": "CSS, Zeile {line}: Zu dieser ( fehlt die ).",
  "fail-syntax-css-stray-semicolon": "CSS, Zeile {line}: Dieses ; steht außerhalb einer Regel. Lass es weg.",
  "problem-html-target": '„ziel“ ist { "html": …, "css": … } mit höchstens 4000 Zeichen je Teil.',
  "html-target": "So soll die Seite aussehen",
  "html-yours": "Deine Seite",
  "view-and": "und",
  "view-or": "oder",
  "view-while": "solange {cond}",
  "view-yes": "ja",
  "view-no": "nein",
  "view-start": "Start",
  "view-end": "Ende",
  "view-loop-end": "Ende der Wiederholung",
  "view-name-struktogramm": "Struktogramm",
  "view-name-pap": "Programmablaufplan",
  "view-name-pseudocode": "Pseudocode",
  "view-name-bloecke": "Blöcke",
  "kw-repeat": "WIEDERHOLE {n} MAL",
  "kw-end-repeat": "ENDE WIEDERHOLE",
  "kw-while": "SOLANGE {cond} TUE",
  "kw-end-while": "ENDE SOLANGE",
  "kw-if": "WENN {cond} DANN",
  "kw-else": "SONST",
  "kw-end-if": "ENDE WENN",
  "kw-command": "BEFEHL {name}({params})",
  "kw-end-command": "ENDE BEFEHL",
  "fail-not-like-struktogramm":
    "{lead} Dein Programm ist anders aufgebaut als das Struktogramm: Ab dem {at}. Strukturblock (von oben, links vor rechts) ist es anders. Hier soll es genau wie die Vorlage sein.",
  "fail-not-like-pap":
    "{lead} Dein Programm ist anders aufgebaut als der Programmablaufplan: Ab dem {at}. Kasten von oben ist es anders („Start“ ist der 1.). Hier soll es genau wie die Vorlage sein.",
  "fail-not-like-pseudocode":
    "{lead} Dein Programm ist anders aufgebaut als der Pseudocode: Ab Zeile {at} ist es anders. Hier soll es genau wie die Vorlage sein.",
  "fail-choice-struktogramm":
    "Dieses Struktogramm passt nicht {from}: Der {at}. Strukturblock (von oben, links vor rechts) ist anders. Vergleiche Kasten für Kasten.",
  "fail-choice-pap":
    "Dieser Programmablaufplan passt nicht {from}: Der {at}. Kasten von oben ist anders („Start“ ist der 1.). Folge den Pfeilen und vergleiche.",
  "fail-choice-pseudocode": "Dieser Pseudocode passt nicht {from}: Zeile {at} ist anders. Vergleiche Zeile für Zeile.",
  "fail-predict-no-view": "Wähl zuerst die Darstellung, die zu den Blöcken passt.",
  "problem-views": '„ansichten“ ist eine Liste aus "struktogramm", "pap" und "pseudocode".',
  "problem-template": '„vorlage“ ist { "ansicht": "struktogramm" | "pap" | "pseudocode", "programm": … }.',
  "problem-template-missing": "Die Prüfung „wie-vorlage“ braucht eine „vorlage“.",
  "problem-choice":
    '„vorhersage“ ist { "ansicht": "struktogramm" | "pap" | "pseudocode", "programme": [ … ] } mit 2 oder 3 falschen Programmen.',
  "problem-choice-tests": "Eine Auswahl der Darstellung hat genau einen Testfall.",
  "problem-choice-same": "Dieses falsche Programm sagt dasselbe wie das Startprogramm oder ein anderes falsches.",
  "choice-name-struktogramm": "Struktogramm {letter}",
  "choice-name-pap": "Programmablaufplan {letter}",
  "choice-name-pseudocode": "Pseudocode {letter}",
  "choice-legend-struktogramm": "Welches Struktogramm passt zu den Blöcken?",
  "choice-legend-pap": "Welcher Programmablaufplan passt zu den Blöcken?",
  "choice-legend-pseudocode": "Welcher Pseudocode passt zu den Blöcken?",
  "choice-blocks-text": "Die Blöcke als Text",
  "solved-choice-struktogramm": "Richtig! Dieses Struktogramm sagt genau dasselbe wie die Blöcke.",
  "solved-choice-pap": "Richtig! Dieser Programmablaufplan sagt genau dasselbe wie die Blöcke.",
  "solved-choice-pseudocode": "Richtig! Dieser Pseudocode sagt genau dasselbe wie die Blöcke.",
  "phase-choice": "Wähl die passende Darstellung. Dann drück „Start“.",
  "help-choice-read": "Die Blöcke sind fertig. Du kannst sie lesen, aber nicht ändern.",
  "help-choice-pick":
    "Wähl die Darstellung, die genau dasselbe sagt: dieselben Befehle, Zahlen und Bedingungen, in derselben Reihenfolge und ineinander wie die Blöcke.",
  "help-choice-run": "Drück „Start“: Kiko führt die Blöcke aus. Danach siehst du, ob deine Wahl passt.",
  "help-template-struktogramm": "Die Vorlage zeigt ein Struktogramm. Bau mit den Blöcken genau dieses Programm nach.",
  "help-template-pap": "Die Vorlage zeigt einen Programmablaufplan. Bau mit den Blöcken genau dieses Programm nach.",
  "help-template-pseudocode": "Die Vorlage zeigt Pseudocode. Bau mit den Blöcken genau dieses Programm nach.",
  "help-views":
    "Unter den Blöcken siehst du dein Programm noch einmal in anderer Form. Es zeichnet sich mit, während du baust.",
  "template-label": "Vorlage: {view}",
  "views-label": "Dein Programm als …",
  "word-from-bloecke": "zu den Blöcken",
  "word-from-struktogramm": "zum Struktogramm",
  "word-from-pap": "zum Programmablaufplan",
  "word-from-pseudocode": "zum Pseudocode",
  "problem-choice-template":
    "Mit „vorlage“ zeigt die Auswahl das Startprogramm in einer anderen Ansicht: „vorlage.programm“ ist das Startprogramm, „vorlage.ansicht“ ist nicht „vorhersage.ansicht“.",
  "problem-template-predict":
    "Eine Vorhersage hat eine „vorlage“ nur bei der Auswahl einer Darstellung („vorhersage.ansicht“).",
  "help-choice-template":
    "Vergleiche die Vorlage mit der Auswahl. Wähl die Darstellung, die genau dasselbe sagt: dieselben Befehle, Zahlen und Bedingungen, in derselben Reihenfolge und ineinander.",
  "choice-legend-template": "Welche Darstellung passt zur Vorlage?",
  "solved-choice-template":
    "Richtig! Beide Darstellungen sagen genau dasselbe. Kiko macht deshalb in beiden Fällen dasselbe.",
  "phase-choice-template": "Wähl die Darstellung, die zur Vorlage passt. Dann drück „Start“.",
  "view-level": "Ebene {n}:",
  "fail-not-like-nesting-struktogramm":
    "{lead} Im Struktogramm steht der {at}. Strukturblock (von oben, links vor rechts) an einer anderen Stelle: in einer Schleife oder Verzweigung statt danach, oder umgekehrt. Prüf, in welchem Block er bei dir steckt.",
  "fail-not-like-nesting-pap":
    "{lead} Im Programmablaufplan steht der {at}. Kasten von oben („Start“ ist der 1.) an einer anderen Stelle: in einer Schleife statt danach, oder umgekehrt. Prüf, in welchem Block er bei dir steckt.",
  "fail-not-like-nesting-pseudocode":
    "{lead} Zeile {at} ist im Pseudocode anders eingerückt: Sie gehört in eine Schleife oder Verzweigung statt danach, oder umgekehrt. Prüf, in welchem Block sie bei dir steckt.",
  "fail-choice-nesting-struktogramm":
    "Dieses Struktogramm passt nicht {from}: Der {at}. Strukturblock (von oben, links vor rechts) hat die richtigen Worte, steht aber an einer anderen Stelle: in einer Schleife statt danach, oder umgekehrt. Achte darauf, was rechts vom Balken eingerückt ist.",
  "fail-choice-nesting-pap":
    "Dieser Programmablaufplan passt nicht {from}: Der {at}. Kasten von oben („Start“ ist der 1.) hat die richtigen Worte, steht aber an einer anderen Stelle: in einer Schleife statt danach, oder umgekehrt. Folge den Pfeilen: Wohin geht es nach diesem Kasten?",
  "fail-choice-nesting-pseudocode":
    "Dieser Pseudocode passt nicht {from}: Zeile {at} hat die richtigen Worte, ist aber anders eingerückt: in einer Schleife oder Verzweigung statt danach, oder umgekehrt.",
  "help-choice-run-template":
    "Drück „Start“: Kiko führt das Programm der Vorlage aus. Danach siehst du, ob deine Wahl passt.",
  "fail-syntax-doc-doctype":
    "HTML, Zeile {line}: Ein ganzes Dokument beginnt mit <!DOCTYPE html>. Schreib es in die erste Zeile.",
  "fail-syntax-doc-html": "HTML, Zeile {line}: Nach <!DOCTYPE html> kommt <html …>. Es umschließt das ganze Dokument.",
  "fail-syntax-doc-html-end": "HTML, Zeile {line}: Das Dokument endet mit </html>.",
  "fail-syntax-doc-after":
    "HTML, Zeile {line}: Nach </html> steht noch etwas. Alles gehört zwischen <html> und </html>.",
  "fail-syntax-doc-html-twice": "HTML, Zeile {line}: <html> gibt es nur einmal, ganz außen.",
  "fail-syntax-doc-head":
    "HTML, Zeile {line}: Es fehlt <head>. Direkt nach <html …> kommt <head> mit dem Titel, dann <body>.",
  "fail-syntax-doc-body": "HTML, Zeile {line}: Es fehlt <body>. Nach </head> kommt <body> mit dem Inhalt der Seite.",
  "fail-syntax-doc-twice": "HTML, Zeile {line}: <{tag}> gibt es nur einmal.",
  "fail-syntax-doc-outside":
    "HTML, Zeile {line}: <{tag}> steht direkt in <html>. Dort stehen nur <head> und <body>; der Inhalt gehört in <body>.",
  "fail-syntax-doc-in-head":
    "HTML, Zeile {line}: <{tag}> steht in <head>. In <head> stehen nur Angaben über die Seite wie <title>; was man sieht, gehört in <body>.",
  "fail-syntax-doc-in-body":
    "HTML, Zeile {line}: <{tag}> steht in <body>. Es ist eine Angabe über die Seite und gehört in <head>.",
  "fail-syntax-doc-title": "HTML, Zeile {line}: In <head> fehlt <title> mit dem Titel der Seite.",
  "problem-html-document":
    '„dokument“ ist true oder false; ein ganzes Dokument geht nicht mit „bearbeiten“: "css" (verdeckte Seiten sind Teile von <body>).',
  "html-tab-title": "Titel im Reiter des Browsers:",
  "html-tab-title-none": "(keiner)",
  "fail-syntax-doc-text": "HTML, Zeile {line}: Hier steht Text direkt in <html>. Text gehört in <body>.",
  "fail-syntax-doc-text-head":
    "HTML, Zeile {line}: Hier steht Text direkt in <head>. In <head> steht der Titel nur in <title>; Text, den man sieht, gehört in <body>.",
  "fail-syntax-doc-title-twice": "HTML, Zeile {line}: Es gibt nur ein <title>. Lösch das zweite.",
  "fail-text-long": "Dein Code ist zu lang (höchstens {max} Zeichen).",
  "fail-text-tab": "Zeile {line}: Hier steht ein Tabulator. Rück mit Leerzeichen ein, 4 je Stufe.",
  "fail-text-indent":
    "Zeile {line}: Diese Zeile ist zu weit eingerückt. Eingerückt wird nur unter einer Zeile, die mit „:“ endet.",
  "fail-text-dedent":
    "Zeile {line}: Diese Zeile ist nicht so weit eingerückt wie eine Zeile darüber. Rück sie genau so weit ein wie die Zeilen, zu denen sie gehört.",
  "fail-text-no-body":
    "Zeile {line}: Nach dem „:“ fehlt der Inhalt. Die Zeilen darunter, die dazugehören, stehen weiter eingerückt als Zeile {line}, meist 4 Leerzeichen mehr.",
  "fail-text-colon": "Zeile {line}: Hinter {kw} … fehlt der Doppelpunkt „:“ am Ende der Zeile.",
  "fail-text-for": "Zeile {line}: Eine Wiederholung schreibst du so: for i in range(4):",
  "fail-text-times": "Zeile {line}: In range(…) steht eine Zahl von 1 bis {max}.",
  "fail-text-elif":
    "Zeile {line}: elif kennt diese Werkstatt nicht. Schreib else: und darunter, eingerückt, ein neues if.",
  "fail-text-else":
    "Zeile {line}: else: steht hier ohne if davor. else gehört direkt unter die Zeilen eines if, genau so weit eingerückt wie das if.",
  "fail-text-else-indent":
    "Zeile {line}: else: ist anders eingerückt als sein if. Rück es genau so weit ein wie das if.",
  "fail-text-not-here":
    "Zeile {line}: {fn} gibt es in dieser Aufgabe nicht. Nimm nur, was unter „Befehle in dieser Aufgabe“ steht.",
  "fail-text-if-else":
    "Zeile {line}: In dieser Aufgabe hat jedes if ein else: Schreib darunter else: und was sonst passieren soll.",
  "fail-text-statement":
    "Zeile {line}: Diese Zeile versteht die Werkstatt nicht. Eine Zeile ist ein Befehl wie vorwaerts() oder beginnt mit for, while oder if.",
  "fail-text-question":
    "Zeile {line}: {fn}() ist eine Frage, kein Befehl. Sie steht hinter if oder while, zum Beispiel: while not {fn}():",
  "fail-text-unknown":
    "Zeile {line}: {fn} kennt diese Werkstatt nicht. Ein Tippfehler? Die Befehle stehen unter „Befehle in dieser Aufgabe“.",
  "fail-text-parens": "Zeile {line}: Hinter {fn} fehlen die Klammern: {fn}()",
  "fail-text-no-args": "Zeile {line}: {fn}() bekommt keine Zahl. Lass die Klammern leer: {fn}()",
  "fail-text-args": "Zeile {line}: {fn}(…) braucht genau eine Zahl in den Klammern, zum Beispiel {fn}(90).",
  "fail-text-number": "Zeile {line}: In {fn}(…) steht eine ganze Zahl, ohne Einheit, ohne Komma und ohne 0 am Anfang.",
  "fail-text-range": "Zeile {line}: Die Zahl in {fn}(…) liegt zwischen {min} und {max}.",
  "fail-text-condition":
    "Zeile {line}: Diese Bedingung versteht die Werkstatt nicht. Eine Bedingung ist eine Frage wie wand_voraus(), auch mit not, and oder or.",
  "fail-text-not-question":
    "Zeile {line}: {fn}() ist ein Befehl, keine Frage. Hinter if oder while steht eine Frage wie wand_voraus().",
  "text-code": "Dein Programm (Python)",
  "text-code-read": "Das Programm (Python), nur zum Lesen",
  "text-ran": "Zuletzt lief Zeile {line}.",
  "text-words": "Befehle in dieser Aufgabe:",
  "text-subset":
    "Du schreibst einen kleinen Teil der Sprache Python: for i in range(4):, while …:, if …: und else:, not, and, or, und # für eine Bemerkung. Was zu einer Zeile mit „:“ gehört, steht darunter, 4 Leerzeichen weiter eingerückt. Schreib alles klein und ohne ä, ö, ü (vorwaerts()), nur ganze Zahlen, ein Befehl pro Zeile. print, elif und eigene Variablen gibt es hier nicht. Die Eingabetaste rückt von selbst ein, die Rücktaste rückt um eine Stufe aus. Englische Namen wie forward() versteht die Werkstatt auch.",
  "view-name-text": "Python",
  "help-template-text": "Die Vorlage ist ein Programm in Python. Bau mit den Blöcken genau dieses Programm nach.",
  "choice-name-text": "Programm {letter}",
  "choice-legend-text": "Welches Python-Programm passt zu den Blöcken?",
  "solved-choice-text": "Richtig! Dieses Programm sagt genau dasselbe wie die Blöcke.",
  "word-from-text": "zum Programm",
  "fail-choice-text": "Dieses Programm passt nicht {from}: Zeile {at} ist anders. Vergleiche Zeile für Zeile.",
  "fail-choice-nesting-text":
    "Dieses Programm passt nicht {from}: Zeile {at} hat die richtigen Worte, ist aber anders eingerückt: in einer Schleife oder Verzweigung statt danach, oder umgekehrt.",
  "fail-not-like-text":
    "{lead} Dein Programm ist anders aufgebaut als die Vorlage: Ab Zeile {at} ist es anders. Hier soll es genau wie die Vorlage sein.",
  "fail-not-like-nesting-text":
    "{lead} Zeile {at} ist in der Vorlage anders eingerückt: Sie gehört in eine Schleife oder Verzweigung statt danach, oder umgekehrt.",
  "help-text":
    "Schreib dein Programm als Text in das Feld. Unter dem Feld steht, welche Befehle es in dieser Aufgabe gibt und wie du sie schreibst. „Start“ zeigt einen Schreibfehler mit Zeile und Grund, sonst führt Kiko dein Programm aus; die Zeile, die zuletzt lief, ist links markiert.",
  "new-words": "Was die Befehle bedeuten",
  "text-count": "Zeilen: {used} von höchstens {max}",
  "text-count-free": "Zeilen: {used}",
  "explain-text-wiederhole":
    "„for i in range(3):“: Die eingerückten Zeilen darunter laufen 3-mal (range(3) heißt: 3-mal; i zählt dabei mit, du brauchst es nicht). Das heißt Schleife.",
  "explain-text-solange":
    "„while …:“: Die eingerückten Zeilen darunter laufen immer wieder, solange die Antwort auf die Frage „ja“ (True) ist.",
  "explain-text-wenn": "„if …:“: Ist die Antwort „ja“ (True), laufen die eingerückten Zeilen darunter, sonst nicht.",
  "explain-text-wenn-sonst":
    "„if …:“ und „else:“: Ist die Antwort „ja“ (True), laufen die Zeilen unter if, sonst die Zeilen unter else.",
  "explain-text-nicht": "„not“ dreht die Antwort einer Frage um: aus „ja“ wird „nein“.",
  "explain-text-wand-voraus": "„wand_voraus()“ fragt: Ist direkt vor Kiko eine Wand?",
  "explain-text-wand-links": "„wand_links()“ fragt: Ist links von Kiko eine Wand?",
  "explain-text-wand-rechts": "„wand_rechts()“ fragt: Ist rechts von Kiko eine Wand?",
  "explain-text-am-ziel": "„am_ziel()“ fragt: Steht Kiko auf dem Ziel?",
  "explain-text-weg-frei": "„weg_frei()“ fragt: Ist vor Kiko frei, also keine Wand?",
  "explain-text-gehe": "„gehe(…)“: Kiko geht so viele Pixel nach vorn und zeichnet dabei eine Linie.",
  "explain-text-drehe-rechts-um":
    "„drehe_rechts(…)“ und „drehe_links(…)“: Kiko dreht sich auf der Stelle um so viele Grad. 90 Grad ist eine Vierteldrehung.",
  "fail-text-space":
    "Zeile {line}: Hier steht ein besonderes Leerzeichen (vielleicht beim Kopieren mitgekommen). Lösch die Einrückung und tipp sie mit der Leertaste neu.",
  "fail-text-bracket": "Zeile {line}: Hier fehlt eine schließende Klammer „)“.",
  "fail-text-bracket-extra": "Zeile {line}: Hier steht eine Klammer „)“ zu viel.",
  "fail-text-semicolon":
    "Zeile {line}: Hier steht ein Semikolon „;“. Schreib jeden Befehl in eine eigene Zeile, ohne „;“.",
  "fail-text-same-line": "Zeile {line}: Nach dem „:“ geht es in einer neuen Zeile weiter, 4 Leerzeichen eingerückt.",
  "fail-text-capital": "Zeile {line}: Python unterscheidet groß und klein: Schreib {kw} klein.",
  "fail-text-counter": "Zeile {line}: {fn} geht nicht als Name für das Zählen. Nimm i: for i in range(…):",
  "fail-text-true":
    "Zeile {line}: True und False brauchst du hier nicht. Hinter while oder if steht eine Frage wie am_ziel().",
  "fail-text-spelling": "Zeile {line}: Schreib Kikos Befehle klein und ohne ä, ö, ü, ß: {fnRight} statt {fn}.",
  "phase-edit-text": "Schreib dein Programm. Dann drück „Start“.",
  "fail-changed-too-much":
    "Kiko tut das Richtige. Aber du hast {count} Zeilen geändert, nötig sind höchstens {max}. Ändere gezielt nur, was nicht stimmt, statt das Programm neu zu schreiben. Mit „Code zurücksetzen“ bekommst du den Startcode wieder.",
  "fail-text-german": "Zeile {line}: Die Wörter von Python sind englisch: {kw} statt {fn}.",
  "fail-text-underscore": "Zeile {line}: Zwischen den Wörtern steht ein Unterstrich „_“, kein Leerzeichen: {fn}",
  "fail-text-number-brackets": "Zeile {line}: Die Zahl steht in Klammern direkt hinter dem Namen: {fn}({n})",
  "word-lead-ok": "Kiko tut das Richtige.",
  "word-lead-fail": "So klappt es noch nicht.",
  "help-run-text":
    "„Start“ führt dein Programm aus. „Ein Schritt“ führt nur einen Befehl aus. Links im Textfeld ist die Zeile markiert, die gerade dran war; eine Zeile mit Schreibfehler ist rot.",
  "explain-text-vorwaerts": "„vorwaerts()“: Kiko geht ein Feld nach vorn.",
  "explain-text-links":
    "„links()“ und „rechts()“: Kiko dreht sich auf der Stelle nach links oder rechts, ohne zu gehen.",
  "fail-text-whole": "Zeile {line}: Eine Zahl ist hier eine ganze Zahl, ohne Komma und ohne 0 am Anfang.",
  "fail-text-equals":
    "Zeile {line}: Zum Vergleichen schreibst du zwei Gleichheitszeichen: ==. Ein einzelnes = gibt einer Variablen einen Wert, in einer eigenen Zeile.",
  "fail-text-number-expected":
    "Zeile {line}: Hier gehört eine Zahl hin: eine Zahl wie 5, eine Variable oder eine Rechnung wie seite + 10.",
  "fail-text-divide": "Zeile {line}: Teilen (/ und %) gibt es hier nicht. Rechne mit +, - und *.",
  "fail-text-variable-name":
    "Zeile {line}: {fn} geht nicht als Name einer Variablen. Nimm ein kleines Wort ohne ä, ö, ü, das kein Wort von Python und kein Befehl ist, zum Beispiel seite oder schritte.",
  "fail-variable-missing":
    "Am Ende gibt es die Variable {name} nicht. Gib ihr am Anfang einen Wert, zum Beispiel {name} = 0.",
  "fail-variable-value": "Am Ende ist {name} = {got}. Richtig wäre {want}.",
  "fail-variable-fields":
    "Kiko ist am Ende {want}-mal ein Feld weitergegangen, aber {name} ist {got}. Zählt dein Programm bei jedem Schritt mit, in der Schleife? Eine feste Zahl passt nur in einen der Gänge.",
  "variables-label": "Variablen",
  "variables-none": "Sobald Kiko läuft, siehst du hier jede Variable mit ihrem Wert.",
  "variables-number": "Zahl",
  "explain-text-setze":
    "„punkte = 0“: Die Variable punkte bekommt den Wert 0. Das = heißt hier nicht „ist gleich“ wie in Mathe, sondern „bekommt den Wert“: Erst wird rechts gerechnet, dann kommt das Ergebnis in die Kiste links. So heißt „punkte = punkte + 5“: punkte wird um 5 größer. Kurz: punkte += 5.",
  "explain-text-rechne": "„+ - *“: Rechnen mit Zahlen und Variablen, zum Beispiel seite * 2.",
  "text-subset-vars":
    "Du schreibst einen kleinen Teil der Sprache Python: for i in range(4):, while …:, if …: und else:, not, and, or, und # für eine Bemerkung. Was zu einer Zeile mit „:“ gehört, steht darunter, 4 Leerzeichen weiter eingerückt. Schreib alles klein und ohne ä, ö, ü (vorwaerts()), nur ganze Zahlen, ein Befehl pro Zeile. Eine Variable bekommt mit = einen Wert (seite = 20); seite += 10 heißt „um 10 größer“. Rechnen kannst du mit +, - und *. print und elif gibt es hier nicht. Die Eingabetaste rückt von selbst ein, die Rücktaste rückt um eine Stufe aus. Englische Namen wie forward() versteht die Werkstatt auch.",
  "fail-text-counter-use":
    "Zeile {line}: Den Zähler {fn} der Wiederholung kannst du hier nicht benutzen. Nimm eine eigene Variable, zum Beispiel zahl = 0 vor der Schleife und zahl = zahl + 1 darin.",
  "fail-text-variable-type":
    "Zeile {line}: {fn} hatte vorher eine andere Art von Wert. Eine Variable bleibt bei einer Art: entweder eine Zahl (zum Beispiel 3) oder ein Wahrheitswert (True oder False). Nimm für den anderen Wert einen neuen Namen.",
  "fail-text-chain":
    "Zeile {line}: Zwei Vergleiche hintereinander gehen hier nicht. Schreib sie mit and: 1 < x and x < 5",
  "fail-text-plus-equals":
    "Zeile {line}: {fn} =+ … gibt {fn} einen neuen Wert. Meinst du {fn} += …, also „um … größer“?",
  "fail-text-variable-lower": "Zeile {line}: Namen von Variablen schreibst du hier klein: {fnRight}",
  "fail-value-range": "Eine Rechnung ergibt jetzt {value}. In {block} geht nur eine Zahl von {min} bis {max}.",
  "fail-value-times": "Die Wiederholung soll {value}-mal laufen. Es gehen höchstens {max}.",
  "fail-value-big": "Die Variable {name} wird zu groß (mehr als {max}). Wächst sie in jeder Runde zu schnell?",
  "text-subset-compare": "Vergleichen kannst du mit ==, !=, <, >, <= und >=, zum Beispiel while schritte < zahl:",
  "text-subset-def":
    " Ein Unterprogramm legst du ganz links mit def name(): an, oben im Programm, und rufst es mit name() auf; seine Parameter sind seine Variablen. return gibt es hier nicht.",
  "variables-legend": "(# = Zahl)",
  "variables-truth": "Wahrheitswert",
  "variables-legend-truth": "(✓ ✗ = Wahrheitswert: True heißt ja, False heißt nein)",
  "fail-text-assign":
    "Zeile {line}: Hier wird gerechnet oder verglichen, aber das Ergebnis kommt in keine Kiste. Eine Variable bekommt einen Wert so: links nur ihr Name, dann ein =, rechts die Rechnung: name = …",
  "fail-unknown-variable-typo":
    "Die Variable {name} hat noch keinen Wert. Meinst du {known}? Prüf, wie der Name geschrieben ist.",
  "phase-paused-text": "Angehalten. Ausgeführte Befehle: {commands}",
  "fail-testing-none": "Wähl zuerst einen Testfall: das Rätsel, mit dem du das Programm testest.",
  "fail-testing-nothing":
    "In diesem Testfall macht das Programm alles richtig. So findest du den Fehler nicht. Wo müsste Kiko etwas tun, das im Programm fehlt? Wähl dieses Rätsel.",
  "solved-testing": "Fehler gefunden! In Rätsel {n} zeigt sich, was falsch ist: {why}",
  "problem-testing-field": "„testen“ gibt es nur mit der Prüfung „testfall-findet-fehler“.",
  "problem-testing-checks":
    "„testfall-findet-fehler“ steht ohne „vorhersage“, „wie-vorlage“, „hoechstens-bloecke“, „hoechstens-geaendert“ und „benutzt-block“ (das Programm ist gegeben).",
  "problem-testing-start": "Zum Testen braucht die Aufgabe ein Programm mit einem Fehler in „start“.",
  "problem-testing-choice":
    '„testen“ ist { "auswahl": n, "fehler": { "de": … } } mit n von 1 bis 9 und weniger als die Zahl der Rätsel; „fehler“ (frei) erklärt nach dem Finden die Ursache.',
  "problem-testing-mix":
    "Das Programm muss in mindestens einem Rätsel scheitern und in mindestens einem gelingen, sonst gibt es nichts gezielt zu wählen.",
  "testing-choose": "Mit diesem Rätsel testen",
  "testing-chosen": "Gewählt: {list} ({count} von höchstens {max})",
  "testing-chosen-none": "Noch kein Rätsel gewählt (höchstens {max}).",
  "phase-testing": "Wähl deinen Testfall (höchstens {max}). Dann drück „Start“.",
  "help-testing-read": "Das Programm ist fertig und hat einen Fehler. Du kannst es lesen, aber nicht ändern.",
  "help-testing-choose":
    "Schau dir die Rätsel an (Reiter über dem Bild). Überleg, in welchem das Programm etwas falsch macht, und wähl es als Testfall. Du darfst höchstens {max} wählen: Ein guter Test zeigt den Fehler gleich.",
  "help-testing-run":
    "„Start“ führt das Programm in deinen Testfällen aus. Ein guter Test ist einer, der einen Fehler zeigt.",
  "tests-explain-testing":
    "Diese Aufgabe hat {count} Rätsel. Das Programm löst manche davon, aber nicht alle. Mit den Reitern über dem Bild schaust du dir jedes an. Ein Rätsel, mit dem du testest, heißt Testfall.",
  "running-testing": "Kiko testet das Programm mit Rätsel {n}.",
  "test-found": "zeigt den Fehler",
  "test-works": "Programm klappt hier",
  "testing-which": "Mit welchem Rätsel testest du? Ein Rätsel, mit dem du testest, heißt Testfall.",
  "testing-late": "Gefunden beim {n}. Versuch: Warum konnten die Testfälle davor den Fehler nicht zeigen?",
  "problem-testing-view":
    "Zum Testen ist das Programm in Blöcken gegeben („view“: „bloecke“), in einer Welt mit Befehlen.",
  "problem-testing-too-many":
    "„testen.auswahl“ ist größer als die Zahl der Rätsel, in denen das Programm gelingt: Jede Wahl würde den Fehler finden.",
  "fail-trace-missing":
    "In Reihe {row} fehlt noch der Wert von {name}. Trag in jede Zelle einen Wert ein, dann drück „Start“.",
  "fail-trace-cell":
    "Bis Reihe {ok} stimmt deine Tabelle. In Reihe {row} hat {name} den Wert {want}, du hast {got} eingetragen. Geh mit „Ein Schritt“ durch das Programm und sieh dir die Kiste {name} an.",
  "fail-trace-cell-first":
    "In Reihe 1 hat {name} den Wert {want}, du hast {got} eingetragen. Geh mit „Ein Schritt“ durch das Programm und sieh dir die Kiste {name} an.",
  "fail-trace-cell-none":
    "In Reihe {row} hat {name} noch keinen Wert: Die Zeile, die {name} zum ersten Mal setzt, ist noch nicht gelaufen. Schreib dann einen Strich: -",
  "problem-trace": '„vorhersage“ ist { "tabelle": { "zeile": Zeilennummer, "variablen": [ 1 bis 3 Namen ] } }.',
  "problem-trace-line":
    "In dieser Zeile des Programms (als Text) muss eine Variable gesetzt werden, zum Beispiel seite = seite + 10.",
  "problem-trace-name": "Das Programm setzt die Variable {name} nirgends.",
  "problem-trace-rows": "Die Zeile muss 1- bis {max}-mal laufen, sonst wird die Tabelle zu lang.",
  "phase-trace": "Füll die Tabelle aus, dann drück „Start“.",
  "solved-trace": "Richtig vorhergesagt! Jede Zelle deiner Tabelle stimmt mit dem Lauf überein.",
  "help-trace-read": "Das Programm ist fertig. Du kannst es lesen, aber nicht ändern.",
  "help-trace-table":
    "Eine Ablaufverfolgung (auch Trace-Tabelle oder Schreibtischtest) hält fest, welchen Wert die Variablen haben, während das Programm läuft. Jedes Mal, wenn Zeile {line} gelaufen ist, gehört eine Reihe in die Tabelle. Füg mit „Reihe dazu“ so viele Reihen an, wie die Zeile läuft, und schreib in jede Zelle den Wert, den die Variable dann hat.",
  "help-trace-values":
    "Eine Zahl schreibst du als Zahl, zum Beispiel 20. Ein Wahrheitswert ist True (ja, stimmt) oder False (nein, stimmt nicht); Python schreibt beide mit großem Anfangsbuchstaben. Hat eine Variable noch keinen Wert, schreib einen Strich: -",
  "help-trace-run":
    "„Start“ lässt das Programm laufen und vergleicht jede Zelle mit dem Lauf. „Ein Schritt“ führt eine Zeile nach der anderen aus: In den Kisten unter „Variablen“ siehst du dann jeden Wert.",
  "trace-label": "Deine Ablaufverfolgung",
  "trace-caption": "Werte nach jedem Lauf von Zeile {line}",
  "trace-row": "Reihe",
  "trace-cell": "Reihe {row}, {name}",
  "trace-wrong": "stimmt nicht",
  "fail-trace-truth":
    "In Reihe {row} hat {name} den Wert {want}. {name} ist ein Wahrheitswert: Python schreibt True oder False, mit großem Anfangsbuchstaben. Du hast {got} eingetragen.",
  "problem-trace-tests": "Eine Ablaufverfolgung hat genau einen Testfall.",
  "problem-text-start":
    "Das Startprogramm lässt sich als Text nicht lesen (Zeile {line}). In Text-Aufgaben muss jede Variable bei einer Art bleiben, und eine Bedingung muss eine Frage oder ein Wahrheitswert sein.",
  "phase-paused-trace":
    "Angehalten. Die markierte Zeile ist gerade gelaufen. Die Kisten unter „Variablen“ zeigen die Werte jetzt.",
  "fail-text-true-assign":
    "Zeile {line}: True und False als Wort gibt es in der Werkstatt noch nicht. Ein Wahrheitswert kommt aus einer Frage, zum Beispiel frei = not wand_voraus().",
  "trace-add": "Reihe dazu",
  "trace-remove": "Letzte Reihe weg",
  "trace-rows": "Deine Tabelle hat {count} Reihen.",
  "fail-text-def-nested":
    "Zeile {line}: def steht hier eingerückt. Ein Unterprogramm schreibst du ganz links, nicht in eine Schleife oder ein anderes def.",
  "fail-text-def":
    "Zeile {line}: So schreibst du ein Unterprogramm: def name(): oder mit Parameter def name(seite): – Name, runde Klammern, Doppelpunkt.",
  "fail-text-def-name":
    "Zeile {line}: {fn} geht als Name nicht. Nimm einen Namen klein geschrieben, ohne ä, ö, ü, der noch kein Befehl, kein Wort von Python und kein anderes Unterprogramm ist, zum Beispiel quadrat.",
  "fail-text-param-name":
    "Zeile {line}: {fn} geht als Parameter nicht. Ein Parameter ist ein Name wie eine Variable: klein geschrieben, ohne ä, ö, ü und ß, keine Zahl, zum Beispiel seite; mehrere trennst du mit Komma.",
  "fail-text-return":
    "Zeile {line}: return gibt es in der Werkstatt noch nicht. Ein Unterprogramm endet, wenn seine eingerückten Zeilen fertig sind.",
  "fail-text-call-args":
    "Zeile {line}: {fn}(…) hat {count} Parameter. Schreib beim Aufruf genau so viele Werte in die Klammern, mit Komma getrennt.",
  "fail-text-def-later":
    "Zeile {line}: Das Unterprogramm {fn} steht erst weiter unten. Python kennt es erst, wenn es def {fn} gelesen hat: Schreib das def oben hin.",
  "fail-calls-deep":
    "Mehr als {max} Aufrufe von Unterprogrammen stecken ineinander (zuletzt {name}). Ruft sich ein Unterprogramm selbst auf, braucht es einen Fall, in dem es das nicht mehr tut.",
  "fail-proc-missing":
    "Dein Programm hat noch kein Unterprogramm {fn}. Schreib es oben mit def {fn}(…): und ruf es dann auf.",
  "fail-proc-params": "Das Unterprogramm {fn} soll {count} Parameter haben, deins hat {got}.",
  "fail-proc-unused":
    "Du hast das Unterprogramm {fn} geschrieben, aber nie aufgerufen. Schreib {call} ganz links unter das Unterprogramm. Steht der Aufruf eingerückt unter def, gehört er zum Unterprogramm selbst: Rück ihn ganz nach links.",
  "explain-text-unterprogramm":
    "„def name():“ legt ein Unterprogramm an: einen neuen Befehl aus mehreren Zeilen. Die eingerückten Zeilen darunter laufen erst, wenn du ihn aufrufst: name(). So schreibst du etwas, das oft vorkommt, nur einmal auf.",
  "explain-text-parameter":
    "„def name(wert):“ – wert ist ein Parameter: eine Variable des Unterprogramms. Beim Aufruf name(40) bekommt sie den Wert 40, bei name(20) den Wert 20. So macht derselbe Befehl je nach Wert etwas anderes. In der Aufgabe hat der Parameter einen eigenen Namen, zum Beispiel seite.",
  "fail-text-call-arg":
    "Zeile {line}: {fn}(…) hat einen Parameter. Schreib beim Aufruf genau einen Wert in die Klammern, zum Beispiel {fn}(3).",
  "fail-text-def-global":
    "Zeile {line}: {fn} gehört dem Hauptprogramm. Im Unterprogramm kannst du {fn} lesen, aber nicht ändern; Python würde hier mit einem Fehler anhalten. Gib dem Unterprogramm den Wert als Parameter, oder nimm im Unterprogramm eine eigene Variable mit neuem Namen.",
  "fail-text-not-param":
    "Zeile {line}: {fn} kennt das Unterprogramm {kw} nicht. Soll {fn} ein Parameter sein? Dann schreib es in die Klammer: def {kw}({fn}):",
  "fail-proc-empty":
    "Dein Unterprogramm {fn} tut noch nichts. Schreib eingerückt darunter die Befehle, die es ausführen soll.",
  "fail-proc-param-unused":
    "Das Unterprogramm {fn} hat den Parameter {kw}, benutzt ihn aber nicht. Schreib {kw} dorthin, wo bisher die feste Zahl steht, zum Beispiel gehe({kw}).",
  "describe-feld": "Schließfächer. Es gibt {count} Fächer, gezählt ab 0: {list}.",
  "describe-feld-ziel":
    "Schließfächer. Es gibt {count} Fächer, gezählt ab 0: {list}. Am Ende soll es so aussehen: {goal}.",
  "feld-now": "Die Fächer",
  "feld-goal": "So soll es am Ende aussehen",
  "fail-index-range": "Das Fach {index} gibt es nicht. Die Fächer sind von 0 bis {max} nummeriert.",
  "fail-feld-different": "Fach {index} soll am Ende {want} enthalten, enthält aber {got}.",
  "problem-feld-list": "Eine Reihe von 1 bis {max} ganzen Zahlen zwischen {min} und {top}.",
  "fail-text-feld-brackets":
    "Zeile {line}: Ein Fach schreibst du mit eckigen Klammern: feld[0] ist das erste Fach, feld[i] das Fach mit der Nummer i.",
  "fail-text-len": "Zeile {line}: So fragst du, wie viele Fächer es gibt: len(feld).",
  "help-map-feld":
    "Die Schließfächer stehen in einer Reihe. Jedes Fach hat eine Nummer, von 0 an, und enthält eine Zahl, seinen Wert. feld[0] ist das erste Fach, feld[1] das zweite. len(feld) sagt, wie viele Fächer es gibt. Ein Wert, den du in ein Fach schreibst, bleibt dort.",
  "explain-text-feld":
    "„feld[2]“ ist der Wert im Fach 2 (gezählt ab 0). „feld[2] = 7“ legt die 7 in das Fach. „len(feld)“ ist die Zahl der Fächer. Bei „for i in range(len(feld)):“ zählt i bei jeder Runde um 1 weiter, von 0 an, und du kannst es als Nummer benutzen: feld[i].",
  "tests-explain-feld":
    "Diese Aufgabe hat {count} Rätsel: Varianten der Fächer mit anderen Zahlen oder anderer Anzahl. Dein Programm muss alle lösen. „Start“ probiert es in allen nacheinander aus. Mit den Reitern über den Fächern schaust du dir jedes Rätsel an.",
  "fail-trace-count":
    "Die Anzahl deiner Reihen passt nicht dazu, wie oft Zeile {line} läuft. Jede Reihe ist ein Lauf dieser Zeile, zum Beispiel ein Durchlauf der Schleife. Zähl nach, wie oft das ist, und stell die Reihen mit „Reihe dazu“ und „Letzte Reihe weg“ ein.",
  "problem-feld-toolbox": "Die Welt feld braucht den Eintrag „feld“ in der Werkzeugkiste.",
  "problem-feld-ziel": "Für „feld-gleich“ braucht dieses Rätsel ein „ziel“ (die Fächer, die am Ende erwartet werden).",
  "fail-text-range-args":
    "Zeile {line}: range braucht hier genau eine Zahl, zum Beispiel range(5). Es zählt von selbst von 0 an.",
  "text-subset-feld":
    "Du schreibst einen kleinen Teil der Sprache Python: for i in range(…):, while …:, if …: und else:, not, and, or, und # für eine Bemerkung. Was zu einer Zeile mit „:“ gehört, steht darunter, 4 Leerzeichen weiter eingerückt. Schreib alles klein und ohne ä, ö, ü, nur ganze Zahlen, eine Anweisung pro Zeile. Eine Variable bekommt mit = einen Wert (summe = 0); summe += 5 heißt „um 5 größer“. Rechnen kannst du mit +, - und *, vergleichen mit ==, !=, <, >, <= und >=. print und elif gibt es hier nicht. Die Eingabetaste rückt von selbst ein, die Rücktaste rückt um eine Stufe aus.",
  "feld-locker": "Fach {n}:",
  "feld-written": "(zuletzt geschrieben)",
  "path-title": "Dein Lernweg",
  "path-intro":
    "Du fängst mit Blöcken an und kommst Schritt für Schritt zu Python. Du kannst jedes Kapitel frei wählen; die Reihenfolge ist eine Empfehlung.",
  "path-next-label": "Hier geht es weiter",
  "path-next-task": "{chapter} · Stufe {stage}: {title}",
  "path-next-where": "Kapitel {n} · Aufgabe {i} von {m}",
  "path-continue": "Weiterlernen",
  "path-all-done": "Du hast alle Aufgaben des Lernwegs gelöst. Du kannst jede noch einmal ansehen.",
  "path-strip": "Der Weg in {n} Kapiteln",
  "path-chapter": "Kapitel {n}: {title}",
  "path-solved": "{n} von {m} gelöst",
  "path-solved-all": "alle {m} gelöst",
  "path-advice": "Empfohlen vorher: Kapitel {n} „{title}“. Du darfst trotzdem hier anfangen.",
  "path-next-where-side": "Nebenpfad · Aufgabe {i} von {m}",
  "path-stages": "Stufe {a} bis {b}",
  "path-stage": "Stufe {n} · {name}",
  "path-state-solved": "gelöst",
  "path-state-next": "Hier weiter",
  "path-state-open": "offen",
  "path-progress-note": "Dein Stand bleibt nur in diesem Browser. Es werden keine Daten gesammelt.",
  "path-link": "Lernweg",
  "path-here": "Du bist hier",
  "path-chapter-short": "Kapitel {n} · {title}",
  "path-side-short": "Nebenpfad · {title}",
  "path-task-of": "Aufgabe {i} von {m}",
  "path-practises": "Das übst du",
  "path-after": "Danach",
  "path-strip-label": "{i} von {m} Aufgaben dieses Kapitels, {n} gelöst",
};
var en_default = {
  app: "Coding workshop",
  "robot-name": "Kiko",
  "loading-editor": "Loading the blocks …",
  "rotate-hint": "Turn your device sideways to get more space.",
  task: "Task",
  "blocks-count": "Blocks: {used} (at most {max})",
  "blocks-count-free": "Blocks: {used}",
  "tests-label": "Puzzles of this task",
  "test-n": "Puzzle {n}",
  "test-shown": "{count} puzzles",
  run: "Run",
  continue: "Continue",
  step: "One step",
  stop: "Stop",
  reset: "Reset",
  tempo: "Speed",
  "tempo-slow": "slow",
  "tempo-fast": "fast",
  "phase-edit": "Build your program. Then press “Run”.",
  "phase-running": "Kiko is running your program.",
  "phase-paused": "Paused. Blocks run so far: {commands}",
  "solved-attempts": "You needed {attempts} attempts.",
  "solved-first": "On your first attempt!",
  "failed-test": "Puzzle {n}: {why}",
  "hint-show": "Show a hint ({n} of {count})",
  hints: "Hints",
  "back-result": "For your teacher (or an AI tutor, if you use one)",
  "result-solved": "Task “{title}”: solved on attempt {attempts}",
  "result-open": "Task “{title}”: not solved yet, attempts: {attempts}",
  copy: "Copy",
  copied: "Copied.",
  "problems-title": "The workshop cannot open this task.",
  "problems-more": "Ask the person who gave you the link. Or choose a task from the list above.",
  "problem-at": "{path}: {what}",
  "fail-wall": "There is a wall in front of Kiko. It stands at square ({x}, {y}) and cannot move forward.",
  "fail-not-at-goal": "The program has ended, but Kiko is at square ({x}, {y}), not at the goal.",
  "fail-limit":
    "The program does not stop: after {steps} commands it is still not done. Is Kiko going back and forth or round in circles?",
  "fail-empty": "Your program has no blocks yet. Attach blocks below “Program”.",
  "fail-too-many-blocks": "You used {used} blocks. At most {max} are allowed.",
  "fail-missing-block": "Use the block “{block}”.",
  "fail-unknown-block": "This world does not know the block “{name}”.",
  "fail-unknown-variable":
    "The variable {name} has no value yet. Is the name written correctly? Otherwise give it a value further up, for example {name} = 0.",
  "fail-divide-by-zero": "You cannot divide by 0.",
  "describe-labyrinth": "Maze. Kiko is at square ({x}, {y}) and faces {facing}.",
  "describe-labyrinth-goal": "Kiko is at the goal.",
  "word-north": "north (up)",
  "word-east": "east (right)",
  "word-south": "south (down)",
  "word-west": "west (left)",
  "problem-not-object": "This is not a task in the workshop's format.",
  "problem-unreadable": "The link is damaged. The task cannot be read.",
  "problem-too-long": "The link is too long (at most {max} characters).",
  "problem-unknown-field": "This field does not exist.",
  "problem-format": "“format” must be 1.",
  "problem-id": "The id is made of lower-case letters, digits and hyphens.",
  "problem-text": 'A text per language belongs here: { "de": …, "en": … }.',
  "problem-text-german": "The German text is missing.",
  "problem-language": "The workshop does not know this language (de, en).",
  "problem-text-length": "The text is empty or longer than {max} characters.",
  "problem-world-type": "The workshop does not know this world.",
  "problem-world-version": "This version of the world does not exist. The newest is {newest}.",
  "problem-config": "The world needs its settings as an object.",
  "problem-facing": "The direction is north, east, south or west.",
  "problem-map-size": "The map has rows of the same length and at most {max} × {max} squares.",
  "problem-map-chars": "The map only contains #, ., S and Z.",
  "problem-map-start": "The map needs exactly one start S.",
  "problem-map-goal": "The map needs a goal Z.",
  "problem-toolbox": "The toolbox is a list of 1 to 30 blocks.",
  "problem-block": "There is no block “{name}” in this world.",
  "problem-program": "This is not a valid program.",
  "problem-limits": "Limits: blocks 1 to 200, steps 1 to 10,000.",
  "problem-tests": "Test cases: at most 9, each with “config” only.",
  "problem-checks": "At least one check is needed.",
  "problem-check": "There is no check “{name}”.",
  "problem-hints": "At most 3 hints.",
  "problem-view": "The view is “bloecke”, in the world html “text”.",
  "problem-back-url": "The way back is a path on lernapps.net, e.g. /informatik/schleifen/.",
  world: "World",
  editor: "Program",
  "block-programm": "Program",
  "block-vorwaerts": "move forward",
  "block-links": "turn left",
  "block-rechts": "turn right",
  "block-wiederhole": "repeat %1 times",
  "block-solange": "while %1 do",
  "block-wenn": "if %1 then",
  "block-wenn-sonst": "if %1 then",
  "block-sonst": "else",
  "block-nicht": "not %1",
  "block-wand-voraus": "wall ahead?",
  "block-wand-links": "wall on the left?",
  "block-wand-rechts": "wall on the right?",
  "block-am-ziel": "at the goal?",
  "category-move": "Move",
  "category-control": "Control",
  "category-sense": "Questions",
  "fail-empty-slot": "The block “{block}” still needs a question. Put a question into the gap.",
  "solved-all": "Done! Your program solves all {count} puzzles.",
  "tests-explain":
    "This task has {count} puzzles: variants of the maze or picture. Your program has to solve them all. “Run” tries it in each one in turn. Use the tabs above the picture to look at each puzzle.",
  help: "How the workshop works",
  "help-blocks":
    "Drag blocks from the list and hang them under the brown block “Program”. Only blocks that hang there will run. If you drop a block below the program, it hangs itself on at the end. Loose blocks are pale and have a warning sign (a screen reader says “disabled”).",
  "help-robot":
    "Kiko is a robot. The triangle on its circle shows where it is looking. “left” and “right” are from Kiko's point of view, so from the triangle.",
  "help-run":
    "“Run” runs your program. “One step” runs just one block. The block that just ran is marked in the work area.",
  "help-keys":
    "With the keyboard: press Tab until you are in the work area (a screen reader says “stack of blocks”). Press T: now you are in the list of blocks. Use the arrow keys to go through the list (in a row, the right arrow). Enter picks a block. Use the arrow keys to choose its place; a screen reader tells you where it goes. Enter puts it down; without a chosen place it goes to the end of the program. Press T to go back to the list. To change a number in a block: arrow right to the number, Enter, type the number, Enter.",
  "new-blocks": "Blocks in this task",
  "explain-wiederhole":
    "“repeat … times”: the blocks inside run as many times as the number says. A block that repeats other blocks is called a loop. Change the number by clicking it or with the keyboard.",
  "explain-solange":
    "“while … do”: the blocks inside run again and again as long as the answer to the question is “yes”.",
  "explain-wenn": "“if … then”: the blocks inside only run if the answer to the question is “yes”.",
  "explain-wenn-sonst":
    "“if … then … else”: if the answer is “yes”, the blocks at “then” run. If it is “no”, the blocks at “else” run.",
  "explain-nicht": "“not” turns the answer to a question around: “yes” becomes “no”.",
  "explain-wand-voraus": "“wall ahead?” asks: is there a wall right in front of Kiko?",
  "explain-wand-links": "“wall on the left?” asks: is there a wall on Kiko's left?",
  "explain-wand-rechts": "“wall on the right?” asks: is there a wall on Kiko's right?",
  "explain-am-ziel": "“at the goal?” asks: is Kiko standing on the goal?",
  "word-wiederhole": "repeat … times",
  "word-solange": "while … do",
  "word-wenn": "if … then",
  "word-wenn-sonst": "if … then … else",
  "word-nicht": "not",
  "word-vorwaerts": "move forward",
  "word-links": "turn left",
  "word-rechts": "turn right",
  next: "On to the next task: {title}",
  "help-map-labyrinth":
    "Dark squares are walls, light squares are the path, the green square with the flag is the goal. The dots show where Kiko has been. The numbers at the top are columns, the numbers on the left are rows: square (4, 2) means column 4, row 2.",
  "block-gehe": "move %1 pixels",
  "block-drehe-links-um": "turn left by %1 degrees",
  "block-drehe-rechts-um": "turn right by %1 degrees",
  "block-stift-hoch": "pen up",
  "block-stift-runter": "pen down",
  "block-farbe": "use the colour %1",
  "colour-1": "blue",
  "colour-2": "orange",
  "colour-3": "green",
  "colour-4": "purple",
  "explain-gehe":
    "“move … pixels”: Kiko moves forward that many pixels and draws a line. Click the number to change it.",
  "explain-drehe-rechts-um":
    "“turn left/right by … degrees”: Kiko turns on the spot. 90 degrees is a quarter turn, 360 degrees is once all the way round.",
  "explain-farbe":
    "“use the colour …”: from now on Kiko draws in this colour. Whether your picture matches the grey one does not depend on the colour.",
  "explain-stift-hoch": "“pen up”: Kiko moves without drawing. “pen down”: it draws again.",
  "describe-turtle":
    "Drawing area. Kiko is at ({x}, {y}) and faces {winkel} degrees (0 degrees is up). It has drawn {lines} lines.",
  "describe-turtle-target": "The grey picture shows what Kiko should draw.",
  "fail-picture-missing": "Your picture is not the same yet: at ({x}, {y}) a piece of the grey line is missing.",
  "fail-picture-extra": "At ({x}, {y}) you drew a line that is not in the grey picture.",
  "fail-too-many-lines": "Your program has {used} lines. At most {max} are allowed.",
  "problem-turtle-start": "The start has x and y from 0 to {size} and an angle from 0 to 359.",
  "help-map-turtle":
    "When drawing, Kiko does not walk over squares: it draws on an area of 200 × 200 pixels. It should copy the grey picture. The numbers on the edge help you find places: (50, 100) means 50 to the right, 100 down. At the start Kiko looks up.",
  authoring: "Build your own task",
  "authoring-intro":
    "For teachers and apps: paste a task as JSON. The workshop checks it at once. Then try it out and copy the link.",
  "authoring-schema": "The format is in the schema:",
  "authoring-language":
    'The workshop shows the language of the page: a German explainer links the German link (/coding/app/), an English one the English link (/coding/en/app/). Give the texts of the task as { "de": …, "en": … }; German is required.',
  "authoring-script": "At build time an app checks its task and model solution with the check script:",
  "authoring-examples": "Load an example:",
  "authoring-draft": "Task (JSON)",
  "authoring-problems": "{count} problems found:",
  "authoring-valid": "The task is valid.",
  "authoring-try": "Try it out",
  "authoring-back": "Back to editing",
  "authoring-length": "Length after c=: {length} of at most {max} characters",
  "authoring-link-de": "Link for German pages:",
  "authoring-link-en": "Link for English pages:",
  "problem-json": "This is not valid JSON. Is a comma or a bracket missing?",
  "solved-before": "solved before",
  "authoring-visit":
    "A link with a task holds for the whole visit. Choosing another task in the list leaves it; the browser’s back button returns to it. So do not add a route (#…) to the link.",
  "problem-number": "A number from {min} to {max} is allowed here.",
  "problem-target-lines": "The target picture has too many lines (at most {max}) or does not end.",
  "fail-endless": "Your program goes round in circles without Kiko doing anything. Look at your loops.",
  "solved-labyrinth": "Done! Kiko is at the goal.",
  "solved-turtle": "Done! Your picture is right.",
  "word-gehe": "move … pixels",
  "word-drehe-links-um": "turn left by … degrees",
  "word-drehe-rechts-um": "turn right by … degrees",
  "word-farbe": "use the colour …",
  "word-stift-hoch": "pen up",
  "word-stift-runter": "pen down",
  "word-wand-voraus": "wall ahead?",
  "word-am-ziel": "at the goal?",
  "word-wand-rechts": "wall on the right?",
  "word-wand-links": "wall on the left?",
  "describe-labyrinth-around": "Free: {free}. The goal is at square ({gx}, {gy}).",
  "word-dir-ahead": "ahead",
  "word-dir-left": "left",
  "word-dir-right": "right",
  "word-dir-none": "nowhere",
  "copy-for": "Copy {what}",
  "copy-missing": "Copying does not work here. Select the text and copy it yourself.",
  "problem-html-solution":
    "A solution of the world html is a JSON file { html, css, doms }: the code and, for each puzzle, the DOM of the preview as the browser computes it.",
  "problem-solution-block": "The model solution uses the block “{name}”, which is not in the toolbox.",
  "solved-both": "Done! Your program solves both puzzles.",
  "all-done": "That was the last task of this path.",
  "scroll-hint": "Swipe the row of blocks sideways to see them all.",
  "test-ok": "solved",
  "test-fail": "not solved",
  "running-test": "Kiko is solving puzzle {n} of {count}.",
  "block-weg-frei": "way ahead clear?",
  "explain-weg-frei": "“way ahead clear?” asks: can Kiko move forward without bumping into a wall?",
  "word-weg-frei": "way ahead clear?",
  "authoring-beginners":
    'For beginners: “way ahead clear?” is “wall ahead?” turned round and needs no “not”. A command with "locked": true in the start program is fixed: learners only fill its gaps (gap tasks).',
  "fail-predict-no-way": "First set Kiko's way: square by square, as Kiko goes.",
  "fail-predict-no-picture": "First choose the picture Kiko draws.",
  "fail-predict-step":
    "Your prediction is right up to step {ok}. In step {step} Kiko goes to square ({x}, {y}), you set square ({px}, {py}).",
  "fail-predict-step-first":
    "Step 1 is already different: Kiko goes to square ({x}, {y}), you set square ({px}, {py}).",
  "fail-predict-more":
    "Your prediction is right up to step {ok}. Then Kiko goes on: in step {step} it goes to square ({x}, {y}).",
  "fail-predict-less":
    "Your prediction is right up to step {ok}. Then Kiko stops at square ({x}, {y}). After that you set square ({px}, {py}).",
  "fail-predict-line":
    "Your picture is right up to line {ok}. Kiko draws line {line} from ({x1}, {y1}) to ({x2}, {y2}), in your picture it goes to ({px}, {py}).",
  "fail-predict-line-first":
    "Line 1 is already different: Kiko draws it from ({x1}, {y1}) to ({x2}, {y2}), in your picture it goes to ({px}, {py}).",
  "fail-predict-line-more":
    "Your picture is right up to line {ok}. Then Kiko draws line {line} as well: from ({x1}, {y1}) to ({x2}, {y2}).",
  "fail-predict-line-less":
    "Your picture is right up to line {ok}. Then Kiko stops: its picture has {lines} lines, yours has more.",
  "problem-predict-field": "“vorhersage” exists only with the check “vorhersage”, and only in the world turtle.",
  "problem-predict-checks": "With “vorhersage” it is the only check.",
  "problem-predict-start": "A prediction needs a start program with blocks: it is the program learners read.",
  "problem-predict-pictures":
    'Turtle: “vorhersage” is { "bilder": [ … ] } with 2 or 3 programs for the wrong pictures.',
  "problem-predict-run":
    "Puzzle {n}: the start program does not run to its end. A prediction needs a run without errors.",
  "problem-predict-same": "Puzzle {n}: this wrong picture is the same as the right one.",
  "field-name": "square ({x}, {y})",
  "predict-title": "Your prediction",
  "predict-from-start": "Kiko starts at {field}. Which square does it go to first?",
  "predict-from": "Last set: {field}. Which square does Kiko go to next?",
  "predict-next": "Next square, as seen on the map",
  "predict-dir-up": "up",
  "predict-dir-right": "right",
  "predict-dir-down": "down",
  "predict-dir-left": "left",
  "predict-wall": "There is a wall.",
  "predict-empty": "No square set yet.",
  "predict-undo": "Remove last square",
  "predict-clear": "Clear all",
  "predict-set": "Step {n}: {field}",
  "predict-back": "Last square removed. {n} squares left.",
  "predict-cleared": "Prediction cleared.",
  "program-text": "The program as text",
  "phase-predict": "Set Kiko's way, then press “Run”.",
  "phase-predict-picture": "Choose a picture, then press “Run”.",
  "help-predict-read":
    "The program is ready. You can read it but not change it. It is also written as text: “The program as text”.",
  "help-predict-way":
    "Set the squares Kiko goes through, one after the other: click a square next to the last one, or use the arrow buttons. The arrows are for the map (up is up), not for where Kiko looks.",
  "help-predict-run":
    "“Run” lets Kiko carry out the program; the block that is running is marked. “One command” carries out only the next command: one move or one turn (“repeat” and “while” do not count). If Kiko leaves your prediction, it stops there and you read at which step. The marked block shows where in the program that was.",
  "tests-explain-predict":
    "This task has {count} puzzles: different maps, the same program. Switch with the tabs above the map; set the way in each puzzle.",
  "solved-predict": "Well predicted! Kiko goes exactly through the squares you set.",
  "solved-predict-all": "Well predicted, in all {count} puzzles!",
  "picture-name": "Picture {letter}",
  "picture-line": "Line {n}: from ({x1}, {y1}) to ({x2}, {y2})",
  "picture-chosen": "{name} chosen.",
  "picture-legend": "Which picture does Kiko draw?",
  "picture-describe": "Description: {count} lines",
  "help-predict-picture":
    "Below the sheet there are several pictures. Kiko draws only one of them with this program. Choose it. Each picture has a description, line by line.",
  "help-map-turtle-predict":
    "When drawing, Kiko does not move over squares: it draws on a sheet of 200 × 200 pixels. The numbers at the edge help you find places: (50, 100) means 50 to the right, 100 down. At the start Kiko stands in the middle and looks up.",
  "step-command": "One command",
  "phase-running-predict": "Kiko carries out the program.",
  "phase-paused-predict": "Paused. Commands carried out: {commands}. The marked block was the last to run.",
  "predict-not-next": "This square does not work: Kiko only ever goes to a square next to the last one.",
  "predict-not-wall": "This square does not work: there is a wall.",
  "help-predict-marks": "Kiko's way is orange. The square where your prediction differs has a red frame.",
  "fail-predict-less-none": "Kiko stays on its start square ({x}, {y}). You set square ({px}, {py}).",
  "solved-predict-picture": "Well predicted! Kiko draws exactly this picture.",
  "loose-block": "This block does not hang on the program and does not run. Hang it under the last block.",
  "loose-blocks":
    "Loose blocks: {count}. They do not hang on the program and do not run. You can tell them by the warning sign.",
  "solved-predict-both": "Well predicted, in both puzzles!",
  "all-done-more": "Want more? Build your own task",
  "explain-predict-wiederhole":
    "“repeat … times”: the blocks inside run as often as the number says. A block that repeats other blocks is called a loop.",
  "explain-predict-gehe": "“move … pixels”: Kiko moves forward that many pixels and draws a line.",
  "problem-html-start": "In the world html the start code is in world.config (html, css); “start” is null.",
  "problem-html-code": "html and css are text, at most {max} characters.",
  "problem-html-expect": "“erwartet” is a list of 1 to 20 expectations.",
  "problem-html-selector": "The selector knows only element, #id, .class and spaces (inside).",
  "fail-html-none": "There must be no “{selektor}”.",
  "fail-html-count": "It needs at least {want}× “{selektor}”. Found: {found}.",
  "fail-html-text": "“{selektor}” should say: {text}",
  "fail-html-attr": '“{selektor}” needs {name}="{value}".',
  "fail-html-style": "“{selektor}”: {prop} should be {value}. Now: {found}.",
  "fail-html-unchecked": "Press “Check”.",
  "describe-html": "Preview with {elements} elements.",
  "html-code": "HTML",
  "css-code": "CSS",
  "html-preview": "Preview",
  "html-check": "Check",
  "solved-html": "Done! Your page fits.",
  "html-reset": "Reset code",
  "fail-syntax-html-comment": "HTML, line {line}: the comment <!-- is not closed with -->.",
  "fail-syntax-html-no-gt": "HTML, line {line}: the tag <{tag} is missing its >.",
  "fail-syntax-html-quote": "HTML, line {line}: in the tag <{tag}> a closing quotation mark is missing.",
  "fail-syntax-html-unknown": "HTML, line {line}: this workshop does not know the tag {shown}. A typo?",
  "fail-syntax-html-end-attr":
    "HTML, line {line}: In the closing tag </{tag}> there is something after the name. A closing tag has only the name. Details like href belong in the opening tag <{tag} …>.",
  "fail-syntax-html-void-close": "HTML, line {line}: <{tag}> has no closing tag. Leave out </{tag}>.",
  "fail-syntax-html-stray": "HTML, line {line}: there is no open <{tag}> for </{tag}>.",
  "fail-syntax-html-nesting":
    "HTML, line {line}: </{tag}> comes too early. First <{open}> from line {openLine} must be closed with </{open}>.",
  "fail-syntax-html-unclosed": "HTML, line {line}: <{tag}> is not closed. </{tag}> is missing.",
  "fail-syntax-css-comment": "CSS, line {line}: the comment /* is not closed with */.",
  "fail-syntax-css-unclosed":
    "CSS, line {line}: the rule that starts here is not closed with }. Put } after its last property.",
  "fail-syntax-css-selector": "CSS, line {line}: the selector is missing before {, for example h1.",
  "fail-syntax-css-stray": "CSS, line {line}: there is no { for this }.",
  "fail-syntax-css-brace":
    "CSS, line {line}: the curly brackets are missing: properties go in { … } after the selector.",
  "fail-syntax-css-colon": "CSS, line {line}: in “{decl}” the colon between property and value is missing.",
  "fail-syntax-css-property": "CSS, line {line}: “{property}” is not the name of a property.",
  "fail-syntax-css-semicolon": "CSS, line {line}: a semicolon (;) is missing after the value of {property}.",
  "fail-syntax-css-value": "CSS, line {line}: {property} has no value.",
  "problem-html-edit": "“bearbeiten” is beides, html or css.",
  "failed-hidden": "On another page with your CSS it does not fit: {why}",
  "html-locked": "read only",
  "help-html": "How the world HTML and CSS works",
  "help-html-write":
    "Write HTML (what is on the page) and CSS (what it looks like) in the fields. The preview shows your page at once. The numbers on the left are the lines.",
  "help-html-check":
    "“Check” first looks at whether your code is written correctly. Then it looks at the page: what is there, and what does it look like? It does not compare letter by letter.",
  "help-html-syntax":
    "If “Check” finds a writing mistake (a syntax error), it names the line and the reason. Sometimes the mistake is one line earlier. Browsers often show a page despite mistakes; here you close every element you open and put every value in quotation marks. Only void elements like <img> and <br> have no closing tag.",
  "help-html-safe":
    "No JavaScript runs in the preview, and it loads nothing from the internet. Links do not open here.",
  "help-html-keys": "With the keyboard: Tab jumps from one field to the next and to “Check”. Indent with spaces.",
  "fail-html-attr-any": "“{selektor}” needs the attribute {name} with a value.",
  "fail-syntax-html-mismatch":
    "HTML, line {line}: </{tag}> does not match <{open}> from line {openLine}. Opening tag and closing tag need the same name.",
  "fail-wall-after-goal":
    "Kiko was at the goal already, but the program went on: now it stands at square ({x}, {y}) in front of a wall. The goal does not end the program. Let it move as often as it takes to reach the goal, or use “while not at goal?”.",
  "help-categories":
    "If a task has many blocks, they are sorted into groups on the left (“Move”, “Control”, “Questions”). Click a group to see its blocks.",
  "fail-syntax-html-backslash": "HTML, line {line}: a closing tag is written with /, not with \\, for example </p>.",
  "fail-syntax-html-unquoted":
    'HTML, line {line}: in the tag <{tag}> the value of {name} has no quotation marks. Write {name}="…".',
  "fail-syntax-html-self-closing": "HTML, line {line}: <{tag}/> does not work: <{tag}> needs a closing tag </{tag}>.",
  "fail-syntax-css-unknown-property": "CSS, line {line}: there is no property “{property}” in CSS. A typo?",
  "fail-syntax-css-colour":
    "CSS, line {line}: “{value}” is not a colour CSS knows. CSS knows English names like red, green, blue.",
  "fail-syntax-css-unit": "CSS, line {line}: {property} needs a unit after the number, for example 18px.",
  "help-html-words":
    'The words: an element is an opening tag <p>, content and a closing tag </p> (also called start tag and end tag). An attribute goes in the opening tag and has a value in quotation marks: <a href="…">. In CSS the selector chooses what is styled (h1, p, .name for all with class="name"); in curly brackets come properties with their values: color: green;',
  "fail-html-hint": "{text}",
  "fail-syntax-html-equals": "HTML, line {line}: in the tag <{tag}> the = between {name} and its value is missing.",
  "fail-syntax-html-in-p":
    "HTML, line {line}: <{tag}> may not stand inside a paragraph <p> (line {openLine}). Close the paragraph first with </p>.",
  "fail-syntax-html-li":
    "HTML, line {line}: a list item <li> only stands directly inside a list <ul> or <ol>. Is there an earlier <li> without </li>? A browser would often allow that, this workshop wants every </li>.",
  "fail-syntax-html-a-in-a":
    "HTML, line {line}: a link <a> may not stand inside another link. Close the first one with </a> first.",
  "fail-syntax-css-quote": "CSS, line {line}: a closing quotation mark is missing here.",
  "fail-syntax-css-bracket": "CSS, line {line}: the ) for this ( is missing.",
  "fail-syntax-css-stray-semicolon": "CSS, line {line}: this ; stands outside a rule. Leave it out.",
  "problem-html-target": '“ziel” is { "html": …, "css": … } with at most 4000 characters each.',
  "html-target": "This is how the page should look",
  "html-yours": "Your page",
  "view-and": "and",
  "view-or": "or",
  "view-while": "while {cond}",
  "view-yes": "yes",
  "view-no": "no",
  "view-start": "Start",
  "view-end": "End",
  "view-loop-end": "End of repeat",
  "view-name-struktogramm": "Structogram",
  "view-name-pap": "Flowchart",
  "view-name-pseudocode": "Pseudocode",
  "view-name-bloecke": "Blocks",
  "kw-repeat": "REPEAT {n} TIMES",
  "kw-end-repeat": "END REPEAT",
  "kw-while": "WHILE {cond} DO",
  "kw-end-while": "END WHILE",
  "kw-if": "IF {cond} THEN",
  "kw-else": "ELSE",
  "kw-end-if": "END IF",
  "kw-command": "COMMAND {name}({params})",
  "kw-end-command": "END COMMAND",
  "fail-not-like-struktogramm":
    "{lead} Your program is built differently from the structogram: from block {at} (from the top, left before right) it is different. Here it should be exactly like the template.",
  "fail-not-like-pap":
    "{lead} Your program is built differently from the flowchart: from box {at} from the top it is different (“Start” is box 1). Here it should be exactly like the template.",
  "fail-not-like-pseudocode":
    "{lead} Your program is built differently from the pseudocode: from line {at} it is different. Here it should be exactly like the template.",
  "fail-choice-struktogramm":
    "This structogram does not match {from}: block {at} (from the top, left before right) is different. Compare box by box.",
  "fail-choice-pap":
    "This flowchart does not match {from}: box {at} from the top is different (“Start” is box 1). Follow the arrows and compare.",
  "fail-choice-pseudocode": "This pseudocode does not match {from}: line {at} is different. Compare line by line.",
  "fail-predict-no-view": "First choose the view that matches the blocks.",
  "problem-views": '“ansichten” is a list of "struktogramm", "pap" and "pseudocode".',
  "problem-template": '“vorlage” is { "ansicht": "struktogramm" | "pap" | "pseudocode", "programm": … }.',
  "problem-template-missing": "The check “wie-vorlage” needs a “vorlage”.",
  "problem-choice":
    '“vorhersage” is { "ansicht": "struktogramm" | "pap" | "pseudocode", "programme": [ … ] } with 2 or 3 wrong programs.',
  "problem-choice-tests": "A choice of the view has exactly one test case.",
  "problem-choice-same": "This wrong program says the same as the start program or another wrong one.",
  "choice-name-struktogramm": "Structogram {letter}",
  "choice-name-pap": "Flowchart {letter}",
  "choice-name-pseudocode": "Pseudocode {letter}",
  "choice-legend-struktogramm": "Which structogram matches the blocks?",
  "choice-legend-pap": "Which flowchart matches the blocks?",
  "choice-legend-pseudocode": "Which pseudocode matches the blocks?",
  "choice-blocks-text": "The blocks as text",
  "solved-choice-struktogramm": "Right! This structogram says exactly the same as the blocks.",
  "solved-choice-pap": "Right! This flowchart says exactly the same as the blocks.",
  "solved-choice-pseudocode": "Right! This pseudocode says exactly the same as the blocks.",
  "phase-choice": "Choose the matching view. Then press “Run”.",
  "help-choice-read": "The blocks are ready. You can read them, not change them.",
  "help-choice-pick":
    "Choose the view that says exactly the same: the same commands, numbers and conditions, in the same order and nested like the blocks.",
  "help-choice-run": "Press “Run”: Kiko runs the blocks. Then you see whether your choice matches.",
  "help-template-struktogramm": "The template shows a structogram. Build exactly this program with the blocks.",
  "help-template-pap": "The template shows a flowchart. Build exactly this program with the blocks.",
  "help-template-pseudocode": "The template shows pseudocode. Build exactly this program with the blocks.",
  "help-views": "Below the blocks you see your program again in another form. It draws itself while you build.",
  "template-label": "Template: {view}",
  "views-label": "Your program as …",
  "word-from-bloecke": "the blocks",
  "word-from-struktogramm": "the structogram",
  "word-from-pap": "the flowchart",
  "word-from-pseudocode": "the pseudocode",
  "problem-choice-template":
    "With “vorlage”, the choice shows the start program in another view: “vorlage.programm” is the start program, “vorlage.ansicht” is not “vorhersage.ansicht”.",
  "problem-template-predict": "A prediction has a “vorlage” only when it is a choice of a view (“vorhersage.ansicht”).",
  "help-choice-template":
    "Compare the template with the choice. Choose the view that says exactly the same: the same commands, numbers and conditions, in the same order and nested the same way.",
  "choice-legend-template": "Which view matches the template?",
  "solved-choice-template": "Right! Both views say exactly the same. So Kiko does the same in both cases.",
  "phase-choice-template": "Choose the view that matches the template. Then press “Run”.",
  "view-level": "Level {n}:",
  "fail-not-like-nesting-struktogramm":
    "{lead} In the structogram block {at} (from the top, left before right) stands somewhere else: inside a loop or selection instead of after it, or the other way round. Check which block it is in for you.",
  "fail-not-like-nesting-pap":
    "{lead} In the flowchart box {at} from the top (“Start” is box 1) stands somewhere else: inside a loop instead of after it, or the other way round. Check which block it is in for you.",
  "fail-not-like-nesting-pseudocode":
    "{lead} Line {at} is indented differently in the pseudocode: it belongs inside a loop or selection instead of after it, or the other way round. Check which block it is in for you.",
  "fail-choice-nesting-struktogramm":
    "This structogram does not match {from}: block {at} (from the top, left before right) has the right words but stands somewhere else: inside a loop instead of after it, or the other way round. Look at what is indented right of the bar.",
  "fail-choice-nesting-pap":
    "This flowchart does not match {from}: box {at} from the top (“Start” is box 1) has the right words but stands somewhere else: inside a loop instead of after it, or the other way round. Follow the arrows: where does the path go after this box?",
  "fail-choice-nesting-pseudocode":
    "This pseudocode does not match {from}: line {at} has the right words but is indented differently: inside a loop or selection instead of after it, or the other way round.",
  "help-choice-run-template":
    "Press “Run”: Kiko runs the program of the template. Then you see whether your choice matches.",
  "fail-syntax-doc-doctype":
    "HTML, line {line}: A whole document begins with <!DOCTYPE html>. Write it in the first line.",
  "fail-syntax-doc-html": "HTML, line {line}: After <!DOCTYPE html> comes <html …>. It wraps the whole document.",
  "fail-syntax-doc-html-end": "HTML, line {line}: The document ends with </html>.",
  "fail-syntax-doc-after":
    "HTML, line {line}: There is something after </html>. Everything belongs between <html> and </html>.",
  "fail-syntax-doc-html-twice": "HTML, line {line}: There is only one <html>, on the outside.",
  "fail-syntax-doc-head":
    "HTML, line {line}: <head> is missing. Right after <html …> comes <head> with the title, then <body>.",
  "fail-syntax-doc-body":
    "HTML, line {line}: <body> is missing. After </head> comes <body> with the content of the page.",
  "fail-syntax-doc-twice": "HTML, line {line}: There is only one <{tag}>.",
  "fail-syntax-doc-outside":
    "HTML, line {line}: <{tag}> stands right inside <html>. Only <head> and <body> go there; the content belongs in <body>.",
  "fail-syntax-doc-in-head":
    "HTML, line {line}: <{tag}> stands in <head>. Only information about the page like <title> goes in <head>; what you see belongs in <body>.",
  "fail-syntax-doc-in-body":
    "HTML, line {line}: <{tag}> stands in <body>. It is information about the page and belongs in <head>.",
  "fail-syntax-doc-title": "HTML, line {line}: <title> with the title of the page is missing in <head>.",
  "problem-html-document":
    '“dokument” is true or false; a whole document does not go with “bearbeiten”: "css" (hidden pages are parts of <body>).',
  "html-tab-title": "Title in the browser tab:",
  "html-tab-title-none": "(none)",
  "fail-syntax-doc-text": "HTML, line {line}: There is text right inside <html>. Text belongs in <body>.",
  "fail-syntax-doc-text-head":
    "HTML, line {line}: There is text right inside <head>. In <head> the title goes only in <title>; text you see belongs in <body>.",
  "fail-syntax-doc-title-twice": "HTML, line {line}: There is only one <title>. Delete the second one.",
  "fail-text-long": "Your code is too long (at most {max} characters).",
  "fail-text-tab": "Line {line}: There is a tab here. Indent with spaces, 4 per level.",
  "fail-text-indent": "Line {line}: This line is indented too far. You only indent below a line that ends with “:”.",
  "fail-text-dedent":
    "Line {line}: This line is not indented as far as a line above. Indent it exactly as far as the lines it belongs to.",
  "fail-text-no-body":
    "Line {line}: The content after the “:” is missing. The lines below that belong to it are indented further than line {line}, usually 4 spaces more.",
  "fail-text-colon": "Line {line}: The colon “:” at the end of the line after {kw} … is missing.",
  "fail-text-for": "Line {line}: You write a loop like this: for i in range(4):",
  "fail-text-times": "Line {line}: range(…) takes a number from 1 to {max}.",
  "fail-text-elif": "Line {line}: This workshop does not know elif. Write else: and below it, indented, a new if.",
  "fail-text-else":
    "Line {line}: else: stands here without an if before it. else belongs right below the lines of an if, indented exactly as far as the if.",
  "fail-text-else-indent":
    "Line {line}: else: is indented differently from its if. Indent it exactly as far as the if.",
  "fail-text-not-here":
    "Line {line}: {fn} is not part of this task. Use only what is listed under “Commands in this task”.",
  "fail-text-if-else":
    "Line {line}: In this task every if has an else: write else: below it and what should happen otherwise.",
  "fail-text-statement":
    "Line {line}: The workshop does not understand this line. A line is a command like forward() or begins with for, while or if.",
  "fail-text-question":
    "Line {line}: {fn}() is a question, not a command. It goes after if or while, for example: while not {fn}():",
  "fail-text-unknown":
    "Line {line}: The workshop does not know {fn}. A typo? The commands are listed under “Commands in this task”.",
  "fail-text-parens": "Line {line}: The brackets after {fn} are missing: {fn}()",
  "fail-text-no-args": "Line {line}: {fn}() takes no number. Leave the brackets empty: {fn}()",
  "fail-text-args": "Line {line}: {fn}(…) needs exactly one number in the brackets, for example {fn}(90).",
  "fail-text-number":
    "Line {line}: {fn}(…) takes a whole number, without a unit, without a decimal point and without a 0 at the start.",
  "fail-text-range": "Line {line}: The number in {fn}(…) is between {min} and {max}.",
  "fail-text-condition":
    "Line {line}: The workshop does not understand this condition. A condition is a question like wall_ahead(), also with not, and or or.",
  "fail-text-not-question":
    "Line {line}: {fn}() is a command, not a question. After if or while comes a question like wall_ahead().",
  "text-code": "Your program (Python)",
  "text-code-read": "The program (Python), only to read",
  "text-ran": "Line {line} ran last.",
  "text-words": "Commands in this task:",
  "text-subset":
    "You write a small part of the language Python: for i in range(4):, while …:, if …: and else:, not, and, or, and # for a note. What belongs to a line with “:” stands below it, indented 4 spaces further. Write everything in small letters, whole numbers only, one command per line. print, elif and your own variables are not part of it. The Enter key indents on its own, Backspace goes back one level. The workshop also understands German names like vorwaerts().",
  "view-name-text": "Python",
  "help-template-text": "The template is a program in Python. Build exactly this program with the blocks.",
  "choice-name-text": "Program {letter}",
  "choice-legend-text": "Which Python program matches the blocks?",
  "solved-choice-text": "Right! This program says exactly the same as the blocks.",
  "word-from-text": "the program",
  "fail-choice-text": "This program does not match {from}: line {at} is different. Compare line by line.",
  "fail-choice-nesting-text":
    "This program does not match {from}: line {at} has the right words but is indented differently: inside a loop or selection instead of after it, or the other way round.",
  "fail-not-like-text":
    "{lead} Your program is built differently from the template: from line {at} it is different. Here it should be exactly like the template.",
  "fail-not-like-nesting-text":
    "{lead} Line {at} is indented differently in the template: it belongs inside a loop or selection instead of after it, or the other way round.",
  "help-text":
    "Write your program as text in the field. Below the field you see which commands this task has and how to write them. “Run” shows a writing mistake with its line and reason; otherwise Kiko runs your program, and the line that ran last is marked on the left.",
  "new-words": "What the commands mean",
  "text-count": "Lines: {used} of at most {max}",
  "text-count-free": "Lines: {used}",
  "explain-text-wiederhole":
    "“for i in range(3):”: the indented lines below run 3 times (range(3) means: 3 times; i counts along, you do not need it). That is called a loop.",
  "explain-text-solange":
    "“while …:”: the indented lines below run again and again as long as the answer to the question is “yes” (True).",
  "explain-text-wenn": "“if …:”: if the answer is “yes” (True), the indented lines below run, otherwise not.",
  "explain-text-wenn-sonst":
    "“if …:” and “else:”: if the answer is “yes” (True), the lines below if run, otherwise the lines below else.",
  "explain-text-nicht": "“not” turns the answer of a question round: “yes” becomes “no”.",
  "explain-text-wand-voraus": "“wall_ahead()” asks: is there a wall right in front of Kiko?",
  "explain-text-wand-links": "“wall_left()” asks: is there a wall to the left of Kiko?",
  "explain-text-wand-rechts": "“wall_right()” asks: is there a wall to the right of Kiko?",
  "explain-text-am-ziel": "“at_goal()” asks: is Kiko standing on the goal?",
  "explain-text-weg-frei": "“path_clear()” asks: is the way in front of Kiko clear, with no wall?",
  "explain-text-gehe": "“move(…)”: Kiko moves forward that many pixels and draws a line.",
  "explain-text-drehe-rechts-um":
    "“turn_right(…)” and “turn_left(…)”: Kiko turns on the spot by that many degrees. 90 degrees is a quarter turn.",
  "fail-text-space":
    "Line {line}: There is a special space here (perhaps copied along). Delete the indentation and type it again with the space bar.",
  "fail-text-bracket": "Line {line}: A closing bracket “)” is missing here.",
  "fail-text-bracket-extra": "Line {line}: There is one bracket “)” too many here.",
  "fail-text-semicolon": "Line {line}: There is a semicolon “;” here. Write each command on its own line, without “;”.",
  "fail-text-same-line": "Line {line}: After the “:” the program goes on in a new line, indented by 4 spaces.",
  "fail-text-capital": "Line {line}: Python tells capital and small letters apart: write {kw} in small letters.",
  "fail-text-counter": "Line {line}: {fn} does not work as the name of the counter. Use i: for i in range(…):",
  "fail-text-true":
    "Line {line}: You do not need True and False here. After while or if comes a question like at_goal().",
  "fail-text-spelling": "Line {line}: Write Kiko's commands in small letters: {fnRight} instead of {fn}.",
  "phase-edit-text": "Write your program. Then press “Run”.",
  "fail-changed-too-much":
    "Kiko does the right thing. But you changed {count} lines, and at most {max} are needed. Change only what is wrong instead of writing the program anew. “Reset code” gives you the start code again.",
  "fail-text-german": "Line {line}: The words of Python are English: {kw}, not {fn}.",
  "fail-text-underscore": "Line {line}: Between the words there is an underscore “_”, not a space: {fn}",
  "fail-text-number-brackets": "Line {line}: The number goes in brackets right after the name: {fn}({n})",
  "word-lead-ok": "Kiko does the right thing.",
  "word-lead-fail": "It does not work like this yet.",
  "help-run-text":
    "“Run” runs your program. “One step” runs only one command. On the left of the text field the line that ran last is marked; a line with a writing mistake is red.",
  "explain-text-vorwaerts": "“forward()”: Kiko moves one square forward.",
  "explain-text-links": "“left()” and “right()”: Kiko turns on the spot to the left or right, without moving.",
  "fail-text-whole":
    "Line {line}: A number here is a whole number, without a decimal point and without a 0 at the start.",
  "fail-text-equals":
    "Line {line}: To compare, write two equals signs: ==. A single = gives a variable a value, on a line of its own.",
  "fail-text-number-expected":
    "Line {line}: A number belongs here: a number like 5, a variable or a calculation like seite + 10.",
  "fail-text-divide": "Line {line}: Dividing (/ and %) is not part of this. Calculate with +, - and *.",
  "fail-text-variable-name":
    "Line {line}: {fn} does not work as the name of a variable. Use a small word that is no word of Python and no command, for example seite or schritte.",
  "fail-variable-missing":
    "At the end there is no variable {name}. Give it a value at the start, for example {name} = 0.",
  "fail-variable-value": "At the end {name} = {got}. It should be {want}.",
  "fail-variable-fields":
    "At the end Kiko moved one square forward {want} times, but {name} is {got}. Does your program count along with every step, inside the loop? A fixed number fits only one of the corridors.",
  "variables-label": "Variables",
  "variables-none": "As soon as Kiko runs, you see each variable with its value here.",
  "variables-number": "number",
  "explain-text-setze":
    "“punkte = 0”: the variable punkte gets the value 0. Here = does not mean “is equal” as in maths but “gets the value”: first the right side is worked out, then the result goes into the box on the left. So “punkte = punkte + 5” means: punkte grows by 5. Short: punkte += 5.",
  "explain-text-rechne": "“+ - *”: calculating with numbers and variables, for example seite * 2.",
  "text-subset-vars":
    "You write a small part of the language Python: for i in range(4):, while …:, if …: and else:, not, and, or, and # for a note. What belongs to a line with “:” stands below it, indented 4 spaces further. Write everything in small letters, whole numbers only, one command per line. A variable gets a value with = (seite = 20); seite += 10 means “bigger by 10”. You can calculate with +, - and *. print and elif are not part of it. The Enter key indents on its own, Backspace goes back one level. The workshop also understands German names like vorwaerts().",
  "fail-text-counter-use":
    "Line {line}: You cannot use the counter {fn} of the loop here. Use a variable of your own, for example number = 0 before the loop and number = number + 1 inside it.",
  "fail-text-variable-type":
    "Line {line}: {fn} held a different kind of value before. A variable keeps one kind: either a number (for example 3) or a truth value (True or False). Use a new name for the other value.",
  "fail-text-chain": "Line {line}: Two comparisons in a row do not work here. Write them with and: 1 < x and x < 5",
  "fail-text-plus-equals":
    "Line {line}: {fn} =+ … gives {fn} a new value. Do you mean {fn} += …, that is “bigger by …”?",
  "fail-text-variable-lower": "Line {line}: Names of variables are written in small letters here: {fnRight}",
  "fail-value-range": "A calculation now gives {value}. {block} takes only a number from {min} to {max}.",
  "fail-value-times": "The loop is to run {value} times. At most {max} are possible.",
  "fail-value-big": "The variable {name} gets too big (more than {max}). Does it grow too fast in each round?",
  "text-subset-compare": "You can compare with ==, !=, <, >, <= and >=, for example while schritte < zahl:",
  "text-subset-def":
    " You create a subprogram at the very left with def name():, at the top of the program, and call it with name(); its parameters are its variables. return does not exist here.",
  "variables-legend": "(# = number)",
  "variables-truth": "truth value",
  "variables-legend-truth": "(✓ ✗ = truth value: True means yes, False means no)",
  "fail-text-assign":
    "Line {line}: Something is calculated or compared here, but the result goes into no box. A variable gets a value like this: on the left only its name, then =, on the right the calculation: name = …",
  "fail-unknown-variable-typo":
    "The variable {name} has no value yet. Do you mean {known}? Check how the name is written.",
  "phase-paused-text": "Paused. Commands run: {commands}",
  "fail-testing-none": "First choose a test case: the puzzle you test the program with.",
  "fail-testing-nothing":
    "In this test case the program does everything right. So you do not find the mistake. Where would Kiko have to do something that is missing in the program? Choose that puzzle.",
  "solved-testing": "Mistake found! Puzzle {n} shows what is wrong: {why}",
  "problem-testing-field": "“testen” only exists with the check “testfall-findet-fehler”.",
  "problem-testing-checks":
    "“testfall-findet-fehler” stands without “vorhersage”, “wie-vorlage”, “hoechstens-bloecke”, “hoechstens-geaendert” and “benutzt-block” (the program is given).",
  "problem-testing-start": "To be tested, the task needs a program with a mistake in “start”.",
  "problem-testing-choice":
    '“testen” is { "auswahl": n, "fehler": { "de": … } } with n from 1 to 9 and less than the number of puzzles; “fehler” (optional) explains the cause after it was found.',
  "problem-testing-mix":
    "The program must fail in at least one puzzle and succeed in at least one, else there is nothing to choose on purpose.",
  "testing-choose": "Test with this puzzle",
  "testing-chosen": "Chosen: {list} ({count} of at most {max})",
  "testing-chosen-none": "No puzzle chosen yet (at most {max}).",
  "phase-testing": "Choose your test case (at most {max}). Then press “Run”.",
  "help-testing-read": "The program is ready and has a mistake. You can read it but not change it.",
  "help-testing-choose":
    "Look at the puzzles (tabs above the picture). Think about where the program does something wrong, and choose it as your test case. You may choose at most {max}: a good test shows the mistake at once.",
  "help-testing-run": "“Run” runs the program in your test cases. A good test is one that shows a mistake.",
  "tests-explain-testing":
    "This task has {count} puzzles. The program solves some of them, but not all. With the tabs above the picture you look at each one. A puzzle you test with is called a test case.",
  "running-testing": "Kiko tests the program with puzzle {n}.",
  "test-found": "shows the mistake",
  "test-works": "program works here",
  "testing-which": "Which puzzle do you test with? A puzzle you test with is called a test case.",
  "testing-late": "Found on attempt {n}: why could the test cases before not show the mistake?",
  "problem-testing-view": "For testing, the program is given in blocks (“view”: “bloecke”), in a world with commands.",
  "problem-testing-too-many":
    "“testen.auswahl” is bigger than the number of puzzles in which the program succeeds: any choice would find the mistake.",
  "fail-trace-missing":
    "In row {row} the value of {name} is still missing. Write a value into each cell, then press “Run”.",
  "fail-trace-cell":
    "Your table is right up to row {ok}. In row {row} {name} has the value {want}, you wrote {got}. Go through the program with “One step” and watch the box {name}.",
  "fail-trace-cell-first":
    "In row 1 {name} has the value {want}, you wrote {got}. Go through the program with “One step” and watch the box {name}.",
  "fail-trace-cell-none":
    "In row {row} {name} has no value yet: the line that sets {name} first has not run yet. Write a dash then: -",
  "problem-trace": '“vorhersage” is { "tabelle": { "zeile": line number, "variablen": [ 1 to 3 names ] } }.',
  "problem-trace-line": "This line of the program (as text) must set a variable, for example seite = seite + 10.",
  "problem-trace-name": "The program never sets the variable {name}.",
  "problem-trace-rows": "The line must run 1 to {max} times, else the table gets too long.",
  "phase-trace": "Fill in the table, then press “Run”.",
  "solved-trace": "Predicted right! Every cell of your table matches the run.",
  "help-trace-read": "The program is ready. You can read it, but not change it.",
  "help-trace-table":
    "A trace table (also called a dry run) records which value the variables have while the program runs. Each time line {line} has run, a row belongs in the table. Add as many rows with “Add row” as the line runs, and write into each cell the value the variable has then.",
  "help-trace-values":
    "Write a number as a number, for example 20. A truth value is True (yes, it holds) or False (no, it does not); Python writes both with a capital letter. If a variable has no value yet, write a dash: -",
  "help-trace-run":
    "“Run” runs the program and compares each cell with the run. “One step” carries out one line after the other: in the boxes under “Variables” you then see each value.",
  "trace-label": "Your trace table",
  "trace-caption": "Values after each run of line {line}",
  "trace-row": "Row",
  "trace-cell": "Row {row}, {name}",
  "trace-wrong": "is not right",
  "fail-trace-truth":
    "In row {row} {name} has the value {want}. {name} is a truth value: Python writes True or False, with a capital letter. You wrote {got}.",
  "problem-trace-tests": "A trace table has exactly one test case.",
  "problem-text-start":
    "The start program cannot be read as text (line {line}). In text tasks each variable must keep one kind, and a condition must be a question or a truth value.",
  "phase-paused-trace": "Paused. The marked line has just run. The boxes under “Variables” show the values now.",
  "fail-text-true-assign":
    "Line {line}: True and False as words do not exist in the workshop yet. A truth value comes from a question, for example frei = not wall_ahead().",
  "trace-add": "Add row",
  "trace-remove": "Remove last row",
  "trace-rows": "Your table has {count} rows.",
  "fail-text-def-nested":
    "Line {line}: def is indented here. Write a subprogram at the very left, not inside a loop or another def.",
  "fail-text-def":
    "Line {line}: This is how you write a subprogram: def name(): or with a parameter def name(side): – name, round brackets, colon.",
  "fail-text-def-name":
    "Line {line}: {fn} does not work as a name. Use a name in small letters that is not yet a command, a word of Python or another subprogram, for example square.",
  "fail-text-param-name":
    "Line {line}: {fn} does not work as a parameter. A parameter is a name like a variable: small letters, no ä, ö, ü or ß, not a number, for example side; separate several with commas.",
  "fail-text-return":
    "Line {line}: return does not exist in the workshop yet. A subprogram ends when its indented lines are done.",
  "fail-text-call-args":
    "Line {line}: {fn}(…) has {count} parameters. When you call it, write exactly as many values in the brackets, separated by commas.",
  "fail-text-def-later":
    "Line {line}: The subprogram {fn} only comes further down. Python only knows it once it has read def {fn}: put the def at the top.",
  "fail-calls-deep":
    "More than {max} calls of subprograms are inside one another (last {name}). If a subprogram calls itself, it needs a case in which it no longer does.",
  "fail-proc-missing":
    "Your program has no subprogram {fn} yet. Write it at the top with def {fn}(…): and then call it.",
  "fail-proc-params": "The subprogram {fn} should have {count} parameter(s), yours has {got}.",
  "fail-proc-unused":
    "You wrote the subprogram {fn} but never called it. Write {call} at the very left below the subprogram. If the call is indented under def, it belongs to the subprogram itself: move it all the way to the left.",
  "explain-text-unterprogramm":
    "“def name():” creates a subprogram: a new command made of several lines. The indented lines below only run when you call it: name(). That way you write something that comes up often only once.",
  "explain-text-parameter":
    "“def name(wert):” – wert is a parameter: a variable of the subprogram. The call name(40) gives it the value 40, name(20) the value 20. So the same command does something different depending on the value. In the task the parameter has a name of its own, for example seite.",
  "fail-text-call-arg":
    "Line {line}: {fn}(…) has one parameter. When you call it, write exactly one value in the brackets, for example {fn}(3).",
  "fail-text-def-global":
    "Line {line}: {fn} belongs to the main program. In the subprogram you can read {fn}, but not change it; Python would stop with an error here. Give the value to the subprogram as a parameter, or use a variable of its own with a new name.",
  "fail-text-not-param":
    "Line {line}: The subprogram {kw} does not know {fn}. Should {fn} be a parameter? Then write it in the brackets: def {kw}({fn}):",
  "fail-proc-empty":
    "Your subprogram {fn} does nothing yet. Write the commands it should carry out below it, indented.",
  "fail-proc-param-unused":
    "The subprogram {fn} has the parameter {kw} but does not use it. Write {kw} where the fixed number is now, for example move({kw}).",
  "describe-feld": "Lockers. There are {count} lockers, counted from 0: {list}.",
  "describe-feld-ziel":
    "Lockers. There are {count} lockers, counted from 0: {list}. At the end it should look like this: {goal}.",
  "feld-now": "The lockers",
  "feld-goal": "How it should look at the end",
  "fail-index-range": "There is no locker {index}. The lockers are numbered from 0 to {max}.",
  "fail-feld-different": "Locker {index} should hold {want} at the end, but holds {got}.",
  "problem-feld-list": "A row of 1 to {max} whole numbers between {min} and {top}.",
  "fail-text-feld-brackets":
    "Line {line}: You write a locker with square brackets: feld[0] is the first locker, feld[i] the locker with the number i.",
  "fail-text-len": "Line {line}: This is how you ask how many lockers there are: len(feld).",
  "help-map-feld":
    "The lockers stand in a row. Each locker has a number, from 0, and holds a number, its value. feld[0] is the first locker, feld[1] the second. len(feld) says how many lockers there are. A value you write into a locker stays there.",
  "explain-text-feld":
    "“feld[2]” is the value in locker 2 (counted from 0). “feld[2] = 7” puts the 7 into the locker. “len(feld)” is the number of lockers. In “for i in range(len(feld)):” i counts on by 1 each round, from 0, and you can use it as a number: feld[i].",
  "tests-explain-feld":
    "This task has {count} puzzles: variants of the lockers with other numbers or another count. Your program has to solve them all. “Run” tries it in each one in turn. Use the tabs above the lockers to look at each puzzle.",
  "fail-trace-count":
    "The number of your rows does not match how often line {line} runs. Each row is one run of that line, for example one pass of the loop. Count how often that is, and set the rows with “Add row” and “Remove last row”.",
  "problem-feld-toolbox": "The world feld needs the entry “feld” in the toolbox.",
  "problem-feld-ziel": "For “feld-gleich” this puzzle needs a “ziel” (the lockers expected at the end).",
  "fail-text-range-args":
    "Line {line}: range needs exactly one number here, for example range(5). It counts from 0 on its own.",
  "text-subset-feld":
    "You write a small part of the language Python: for i in range(…):, while …:, if …: and else:, not, and, or, and # for a remark. What belongs to a line with “:” stands below it, indented 4 spaces more. Write everything in small letters without ä, ö, ü, whole numbers only, one statement per line. A variable gets a value with = (summe = 0); summe += 5 means “5 more”. You can calculate with +, - and *, and compare with ==, !=, <, >, <= and >=. print and elif do not exist here. The Enter key indents by itself, Backspace moves out one level.",
  "feld-locker": "Locker {n}:",
  "feld-written": "(written last)",
  "path-title": "Your learning path",
  "path-intro":
    "You start with blocks and move step by step to Python. You can choose any chapter freely; the order is a recommendation.",
  "path-next-label": "Carry on here",
  "path-next-task": "{chapter} · Stage {stage}: {title}",
  "path-next-where": "Chapter {n} · Task {i} of {m}",
  "path-continue": "Carry on learning",
  "path-all-done": "You have solved all tasks of the path. You can look at any of them again.",
  "path-strip": "The path in {n} chapters",
  "path-chapter": "Chapter {n}: {title}",
  "path-solved": "{n} of {m} solved",
  "path-solved-all": "all {m} solved",
  "path-advice": "Recommended before: chapter {n} “{title}”. You may start here anyway.",
  "path-next-where-side": "Side path · Task {i} of {m}",
  "path-stages": "Stage {a} to {b}",
  "path-stage": "Stage {n} · {name}",
  "path-state-solved": "solved",
  "path-state-next": "Carry on here",
  "path-state-open": "open",
  "path-progress-note": "Your progress stays in this browser only. No data is collected.",
  "path-link": "Learning path",
  "path-here": "You are here",
  "path-chapter-short": "Chapter {n} · {title}",
  "path-side-short": "Side path · {title}",
  "path-task-of": "Task {i} of {m}",
  "path-practises": "You practise",
  "path-after": "Next",
  "path-strip-label": "{i} of {m} tasks of this chapter, {n} solved",
};
// src/tools/challenge-check.ts
var BASE = "https://lernapps.net/coding/";
function main(argv) {
  const lang = argv.includes("--lang") && argv[argv.indexOf("--lang") + 1] === "en" ? "en" : "de";
  const files = argv.filter((a, i) => !a.startsWith("--") && argv[i - 1] !== "--lang");
  const t = translator(lang === "en" ? en_default : de_default, lang === "en" ? "en-GB" : "de-DE");
  const say = (m) => t(m.key, m.params ?? {});
  const [challengeFile, solutionFile] = files;
  if (challengeFile === void 0) {
    process.stderr.write(
      "node challenge-check.v1.mjs <challenge.json> [<solution.json> | <solution.py>] [--lang en]\n",
    );
    return 2;
  }
  const read = (file) => JSON.parse(readFileSync(file, "utf8"));
  let ok = true;
  const fail = (line) => {
    ok = false;
    process.stdout.write(`✗ ${line}\n`);
  };
  let challenge;
  try {
    challenge = read(challengeFile);
  } catch {
    fail(`${challengeFile}: ${t("problem-json")}`);
    return 1;
  }
  const problems = challengeProblems(challenge);
  for (const p of problems)
    fail(
      `${challengeFile}: ${
        p.path === ""
          ? say(p)
          : t("problem-at", {
              path: p.path,
              what: say(p),
            })
      }`,
    );
  if (problems.length > 0) return 1;
  const packed = deflateRawSync(Buffer.from(JSON.stringify(challenge)), { level: 9 }).toString("base64url");
  if (packed.length > 2e3) fail(t("problem-too-long", { max: MAX_LINK }));
  if (solutionFile !== void 0) {
    let solution;
    if (challenge.world.type === "html") {
      const bad = () => {
        fail(`${solutionFile}: ${t("problem-html-solution")}`);
        return 1;
      };
      let model;
      try {
        model = read(solutionFile);
      } catch {
        fail(`${solutionFile}: ${t("problem-json")}`);
        return 1;
      }
      const c = challenge;
      const m = model;
      if (typeof m?.html !== "string" || typeof m.css !== "string" || !Array.isArray(m.doms)) return bad();
      const doms = m.doms.map((d) => domOf(d));
      if (doms.length !== testCount(c) || doms.some((d) => d === null)) return bad();
      const cfg = c.world.config;
      if (c.checks.includes("syntax-ok")) {
        const error = syntaxError(m.html, m.css, cfg.dokument === true);
        if (error !== null) fail(`${solutionFile}: ${say(error.why)}`);
      }
      for (let n = 1; n <= testCount(c) && ok; n++) {
        const verdict = check(doms[n - 1], configAt(c, n).erwartet);
        if (!verdict.ok)
          fail(
            `${solutionFile}: ${
              testCount(c) > 1
                ? t("failed-test", {
                    n,
                    why: say(verdict.why),
                  })
                : say(verdict.why)
            }`,
          );
      }
      solution = null;
    } else if (/\.(py|txt)$/i.test(solutionFile)) {
      const c = challenge;
      const world = worldOf(c.world.type, c.world.version);
      if (world === void 0 || c.world.type === "html") {
        fail(`${solutionFile}: ${t("problem-view")}`);
        return 1;
      }
      const result = parse$1(readFileSync(solutionFile, "utf8"), {
        commands: world.commands,
        sensors: world.sensors,
        ...(world.ranges === void 0 ? {} : { ranges: world.ranges }),
        toolbox: c.toolbox,
      });
      if ("error" in result) {
        fail(`${solutionFile}: ${say(result.error.why)}`);
        return 1;
      }
      solution = result.program;
    } else
      try {
        solution = read(solutionFile);
      } catch {
        fail(`${solutionFile}: ${t("problem-json")}`);
        return 1;
      }
    if (solution !== null) {
      const wrong = programProblems(solution);
      for (const p of wrong)
        fail(
          `${solutionFile}: ${t("problem-at", {
            path: p.path,
            what: say(p),
          })}`,
        );
      const outside = wrong.length > 0 ? [] : blocksOf(solution).filter((b) => !inToolbox(challenge.toolbox, b));
      for (const b of new Set(outside)) fail(`${solutionFile}: ${t("problem-solution-block", { name: b })}`);
      if (wrong.length === 0) {
        const failure = firstFailure(challenge, solution);
        if (failure !== null)
          fail(
            `${solutionFile}: ${
              failure.test === 0
                ? say(failure.why)
                : t("failed-test", {
                    n: failure.test,
                    why: say(failure.why),
                  })
            }`,
          );
      }
    }
  }
  if (ok) {
    process.stdout.write(
      `✓ ${t("authoring-valid")} ${t("authoring-length", {
        length: packed.length,
        max: MAX_LINK,
      })}\n`,
    );
    process.stdout.write(`${t("authoring-link-de")} ${BASE}app/?c=${packed}\n`);
    process.stdout.write(`${t("authoring-link-en")} ${BASE}en/app/?c=${packed}\n`);
  }
  return ok ? 0 : 1;
}
process.exitCode = main(process.argv.slice(2));
/** Whether the toolbox has a block: a subprogram brings its call, a parameter is a variable to read. */
function inToolbox(toolbox, block) {
  return (
    toolbox.includes(block) ||
    (block === "aufruf" && toolbox.includes("unterprogramm")) ||
    (block === "variable" && (toolbox.includes("parameter") || toolbox.includes("feld")))
  );
}
export {};
