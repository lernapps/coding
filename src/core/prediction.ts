// Predictions (check "vorhersage"): the program is given and fixed, the learner predicts what Kiko does, then the run
// shows it. Labyrinth: the fields Kiko goes through, in order (a step is a change of field; turns do not count).
// Turtle: one of several pictures; the right one is the run of the program, the wrong ones are programs of the author
// (`vorhersage.bilder`), shown in an order drawn from the seed. The verdict names the first step where prediction
// and run part. A view choice (`vorhersage.ansicht`, any world): the blocks are given, the learner chooses the
// structogram, flowchart or pseudocode that says the same; the wrong ones are programs of the author
// (`vorhersage.programme`). The verdict names the first line where the chosen view parts from the blocks. A trace
// table (`vorhersage.tabelle`, a text): the learner writes down the values of some variables after each run of one
// line; the verdict names the first cell that differs from the run.
import { configAt, testCount, VIEWS, type Challenge, type TestResult } from "./challenge.ts";
import { fitProblems } from "./fits.ts";
import { advance, begin, currentBlock, runToEnd, type Run, type Value } from "./interpreter.ts";
import { blocksOf, countOf, differenceOf, firstDifference, programProblems, type Program, type Stmt } from "./ir.ts";
import { isObject, type Json, type Msg, type Problem } from "./json.ts";
import { withLines } from "./text.ts";
import { worldOf } from "./worlds/index.ts";
import type { LabyrinthConfig, LabyrinthState } from "./worlds/labyrinth.ts";
import { MAX_TARGET_LINES, type Line, type TurtleState } from "./worlds/turtle.ts";
import type { World } from "./worlds/types.ts";

export const PREDICTION = "vorhersage";
/** A trace table as the learner filled it: one row per run of the line, one cell per variable ("" is empty). */
export interface Trace {
  zellen: string[][];
}
/**
 * Labyrinth: the fields predicted, as "x,y" from 0 (as the trail of the world); turtle: the picture chosen (0 …); a
 * trace table: its cells.
 */
export type Prediction = string[] | number | Trace | null;
/** The most rows of a trace table. */
export const MAX_TRACE_ROWS = 12;
export const isTraceTable = (c: Challenge | null): boolean => isPrediction(c) && c?.vorhersage?.tabelle !== undefined;
const isTrace = (p: Prediction): p is Trace => isObject(p) && Array.isArray((p as Trace).zellen);
/** The most fields of a predicted way. */
export const MAX_FIELDS = 100;
/** Points of a line closer than this are the same (as the check "bild-gleich"). */
const TOLERANCE = 2;

export const isPrediction = (c: Challenge | null): boolean => c !== null && c.checks.includes(PREDICTION);
/** A prediction that is a choice among views of the program (structogram, flowchart, pseudocode). */
export const isViewChoice = (c: Challenge | null): boolean => isPrediction(c) && c?.vorhersage?.ansicht !== undefined;

/** The programs whose views the learner chooses from, in the order shown: the given one and the wrong ones. */
export function optionsOf(c: Challenge, seed: number): Program[] {
  const all = [c.start ?? { main: [] }, ...(c.vorhersage?.programme ?? [])];
  // The id goes into the order too: else one learner would find the right view at the same place in every task.
  let salt = 1;
  for (const ch of c.id) salt = (Math.imul(salt, 31) + ch.charCodeAt(0)) | 0;
  return orderOf(all.length, seed, salt).map((i) => all[i] ?? { main: [] });
}

/** The verdict of a view choice: the option chosen says the same as the given program, or the first line where not. */
function judgeChoice(c: Challenge, chosen: number, seed: number): TestResult {
  const option = optionsOf(c, seed)[chosen];
  if (option === undefined || c.start === null) return { ok: false, why: { key: "fail-predict-no-view" } };
  const view = c.vorhersage?.ansicht ?? "pseudocode";
  const d = differenceOf(option, c.start, countOf(view));
  // compared with the template when there is one (the blocks are hidden then), else with the blocks
  const from = `from-${c.vorlage?.ansicht ?? "bloecke"}`;
  if (d === null) return { ok: true };
  const key = `fail-choice-${d.nesting ? "nesting-" : ""}${view}`;
  return { ok: false, why: { key, params: { at: d.at, from } } };
}

/** A value as Python prints it: 3, -2, True, False; "" when the variable has none yet. */
export const shown = (v: Value | undefined): string =>
  v === undefined ? "" : typeof v === "boolean" ? (v ? "True" : "False") : String(v);

/** What a learner wrote in a cell, as Python would print it (spaces, true/false, wahr/falsch, +3 forgiven; - is none). */
function written(s: string): string {
  const t = s.trim();
  const low = t.toLowerCase();
  if (low === "true" || low === "wahr") return "True";
  if (low === "false" || low === "falsch") return "False";
  // no value yet: a dash
  if (t === "-" || t === "–") return "";
  return /^[+-]?\d+$/.test(t) ? String(Number(t)) : t;
}

/** The program of a trace table with the lines as ids (as the text shows it). */
function linedStart(c: Challenge): Program | null {
  const world = worldOf(c.world.type, c.world.version);
  return world === undefined || c.start === null ? null : withLines(c.start, world);
}

/** The rows of the trace table of test case `n`, each with the step of the run after which it is complete. */
function traceRows(c: Challenge, n: number): { steps: number; row: string[] }[] {
  const table = c.vorhersage?.tabelle;
  const world = worldOf(c.world.type, c.world.version);
  const program = linedStart(c);
  if (table === undefined || world === undefined || program === null) return [];
  const config = configAt(c, n);
  const limit = c.limits.steps ?? 1000;
  const rows: { steps: number; row: string[] }[] = [];
  let run = begin(program, world, config);
  // a line that sets a variable is a step of its own: after it, the run stands on that line
  while (run.status === "running" && rows.length <= MAX_TRACE_ROWS) {
    run = advance(run, program, world, config, limit);
    if (currentBlock(run) === `L${table.zeile}`)
      rows.push({ steps: run.steps, row: table.variablen.map((v) => shown(run.vars[v])) });
  }
  return rows;
}

/** The rows of the trace table of test case `n`: after each run of the line, the values of its variables. */
export function traceOf(c: Challenge, n: number): string[][] {
  return traceRows(c, n).map((r) => r.row);
}

/**
 * What each column of the trace table holds, so that the page can offer the right input: "wahrheit" (True or False: a
 * choice), "zahl" (whole numbers from 0: a number keyboard) or "text" (negative numbers, or a row where the variable has
 * no value yet and a dash is written: the full keyboard).
 */
export function traceKinds(c: Challenge, n: number): ("wahrheit" | "zahl" | "text")[] {
  const rows = traceOf(c, n);
  return (c.vorhersage?.tabelle?.variablen ?? []).map((_, j) => {
    const column = rows.map((r) => r[j] ?? "");
    if (column.length > 0 && column.every((v) => v === "True" || v === "False")) return "wahrheit";
    return column.every((v) => /^\d+$/.test(v)) ? "zahl" : "text";
  });
}

/** A new trace table: one empty row (learners add a row for each run of the line). */
export function emptyTrace(c: Challenge): Trace {
  return { zellen: [(c.vorhersage?.tabelle?.variablen ?? []).map(() => "")] };
}

/**
 * The trace table after a change: a cell gets a text (`{ zeile, spalte, wert }`), a row is added at the end
 * ("dazu", up to 12) or the last one taken away ("weg", at least one stays); null when nothing changes.
 */
export function withCell(c: Challenge, now: Prediction, value: Json | undefined): Trace | null {
  const base = isTrace(now) ? now : emptyTrace(c);
  if (value === "dazu")
    return base.zellen.length >= MAX_TRACE_ROWS
      ? null
      : { zellen: [...base.zellen, (c.vorhersage?.tabelle?.variablen ?? []).map(() => "")] };
  if (value === "weg") return base.zellen.length <= 1 ? null : { zellen: base.zellen.slice(0, -1) };
  if (!isObject(value)) return null;
  const r = value["zeile"];
  const k = value["spalte"];
  const v = value["wert"];
  const row = typeof r === "number" ? base.zellen[r - 1] : undefined;
  if (row === undefined || typeof k !== "number" || !Number.isInteger(k) || k < 1 || k > row.length) return null;
  if (typeof v !== "string" || v.length > 12 || row[k - 1] === v) return null;
  return {
    zellen: base.zellen.map((cells, i) => (i === Number(r) - 1 ? cells.map((x, j) => (j === k - 1 ? v : x)) : cells)),
  };
}

/** The first empty cell, as a verdict; null when every cell has a value. */
function missingCell(c: Challenge, p: Prediction): Msg | null {
  const names = c.vorhersage?.tabelle?.variablen ?? [];
  const cells = isTrace(p) ? p.zellen : emptyTrace(c).zellen;
  for (const [i, row] of cells.entries())
    for (const [j, cell] of row.entries())
      if (cell.trim() === "") return { key: "fail-trace-missing", params: { row: i + 1, name: names[j] ?? "?" } };
  return null;
}

/**
 * Compares the trace table with the run, row by row: the first cell that differs (the number of rows was checked
 * before the run). While the run goes on (`steps` given), only the rows it has completed.
 */
function compareTrace(c: Challenge, n: number, p: Prediction, steps = Infinity): TestResult {
  const names = c.vorhersage?.tabelle?.variablen ?? [];
  const missing = missingCell(c, p);
  if (missing !== null) return { ok: false, why: missing };
  const cells = isTrace(p) ? p.zellen : [];
  const rows = traceRows(c, n)
    .filter((r) => r.steps <= steps)
    .map((r) => r.row);
  for (const [i, row] of rows.slice(0, cells.length).entries())
    for (const [j, want] of row.entries()) {
      const got = cells[i]?.[j] ?? "";
      const mine = written(got);
      if (mine === want) continue;
      const params = { row: i + 1, name: names[j] ?? "?", want, got: got.trim(), col: j + 1, ok: i };
      // a truth value written another way (ja, 1, wahr): how Python writes it
      const truth = (want === "True" || want === "False") && mine !== "True" && mine !== "False";
      const key =
        want === ""
          ? "fail-trace-cell-none"
          : truth
            ? "fail-trace-truth"
            : i === 0
              ? "fail-trace-cell-first"
              : "fail-trace-cell";
      return { ok: false, why: { key, params } };
    }
  return { ok: true };
}

/** The fields of the run after the start, as "x,y" from 0. */
const way = (run: Run): string[] => ((run.world as unknown as LabyrinthState).trail ?? []).slice(1);
/** The lines of a picture, without lines of length 0. */
const linesOf = (run: Run): Line[] =>
  ((run.world as unknown as TurtleState).lines ?? []).filter((l) => l[0] !== l[2] || l[1] !== l[3]);
const field = (key: string): { x: number; y: number } => {
  const [x, y] = key.split(",").map(Number);
  return { x: (x ?? 0) + 1, y: (y ?? 0) + 1 };
};
const point = (v: number): number => Math.round(v);

/** The program with an id on every statement ("b1", "b2", … in reading order), so the block that ran can be shown. */
export function numbered(program: Program): Program {
  let n = 0;
  const walk = (body: readonly Stmt[]): Stmt[] =>
    body.map((s) => {
      const id = `b${++n}`;
      switch (s.s) {
        case "repeat":
        case "while":
          return { ...s, id, body: walk(s.body) };
        case "if":
          return { ...s, id, then: walk(s.then), ...(s.else === undefined ? {} : { else: walk(s.else) }) };
        default:
          return { ...s, id };
      }
    });
  return { ...program, main: walk(program.main) };
}

/** The run of the challenge's program on test case `n`. */
export function runOf(c: Challenge, n: number, program: Program | null = c.start): Run | null {
  const world = worldOf(c.world.type, c.world.version);
  if (world === undefined || program === null) return null;
  return runToEnd(program, world, configAt(c, n), c.limits.steps ?? 1000);
}

/** A permutation of 0 … count-1 drawn from the seed and the test case (mulberry32). */
export function orderOf(count: number, seed: number, n: number): number[] {
  let a = (Math.imul(seed | 0, 31) + n * 7919) | 0;
  const random = (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j] ?? 0, order[i] ?? 0];
  }
  return order;
}

/** The pictures to choose from on test case `n`, in the order shown: the run of the program and the wrong ones. */
export function picturesOf(c: Challenge, n: number, seed: number): Line[][] {
  const programs = [c.start, ...(c.vorhersage?.bilder ?? [])];
  const all = programs.map((p) => {
    const run = runOf(c, n, p);
    return run === null ? [] : linesOf(run);
  });
  return orderOf(all.length, seed, n).map((i) => all[i] ?? []);
}

/** The test case whose prediction is missing, as a verdict; null when every test case has one. */
export function missingPrediction(c: Challenge, predictions: readonly Prediction[]): { test: number; why: Msg } | null {
  for (let n = 1; n <= testCount(c); n++) {
    const p = predictions[n - 1] ?? null;
    if (isTraceTable(c)) {
      // before any run, and no attempt: the number of rows is the number of runs of the line (not told, only that it differs)
      const rows = isTrace(p) ? p.zellen.length : 1;
      if (rows !== traceRows(c, n).length)
        return { test: n, why: { key: "fail-trace-count", params: { line: c.vorhersage?.tabelle?.zeile ?? 0 } } };
      const why = missingCell(c, p);
      if (why !== null) return { test: n, why };
      continue;
    }
    if (p === null || (Array.isArray(p) && p.length === 0))
      return {
        test: n,
        why: {
          key: isViewChoice(c)
            ? "fail-predict-no-view"
            : c.world.type === "turtle"
              ? "fail-predict-no-picture"
              : "fail-predict-no-way",
        },
      };
  }
  return null;
}

/** Compares the way Kiko went with the predicted fields. */
function compareWay(run: Run, predicted: readonly string[]): TestResult {
  const went = way(run);
  const i = went.findIndex((f, k) => predicted[k] !== f);
  const at = i < 0 ? (predicted.length > went.length ? went.length : -1) : i;
  if (at < 0) return { ok: true };
  const ok = { ok: at };
  const kiko = went[at];
  const yours = predicted[at];
  if (kiko !== undefined && yours !== undefined) {
    const k = field(kiko);
    const y = field(yours);
    return {
      ok: false,
      why: {
        key: at === 0 ? "fail-predict-step-first" : "fail-predict-step",
        params: { ...ok, step: at + 1, x: k.x, y: k.y, px: y.x, py: y.y },
      },
    };
  }
  if (kiko !== undefined)
    return { ok: false, why: { key: "fail-predict-more", params: { ...ok, step: at + 1, ...field(kiko) } } };
  const end = field(went.at(-1) ?? (run.world as unknown as LabyrinthState).trail[0] ?? "0,0");
  const next = field(yours ?? "0,0");
  // A run without any step: Kiko stays where it started.
  const key = went.length === 0 ? "fail-predict-less-none" : "fail-predict-less";
  return { ok: false, why: { key, params: { ...ok, ...end, px: next.x, py: next.y } } };
}

const near = (a: Line, b: Line): boolean =>
  Math.hypot(a[0] - b[0], a[1] - b[1]) <= TOLERANCE && Math.hypot(a[2] - b[2], a[3] - b[3]) <= TOLERANCE;

/** Compares the lines Kiko drew with the lines of the picture chosen. */
function comparePicture(run: Run, chosen: readonly Line[]): TestResult {
  const drawn = linesOf(run);
  const i = drawn.findIndex((l, k) => chosen[k] === undefined || !near(l, chosen[k]));
  const at = i < 0 ? (chosen.length > drawn.length ? drawn.length : -1) : i;
  if (at < 0) return { ok: true };
  const kiko = drawn[at];
  const yours = chosen[at];
  const ends = (l: Line): Record<string, number> => ({
    x1: point(l[0]),
    y1: point(l[1]),
    x2: point(l[2]),
    y2: point(l[3]),
  });
  if (kiko !== undefined && yours !== undefined)
    return {
      ok: false,
      why: {
        key: at === 0 ? "fail-predict-line-first" : "fail-predict-line",
        params: { ok: at, line: at + 1, ...ends(kiko), px: point(yours[2]), py: point(yours[3]) },
      },
    };
  if (kiko !== undefined)
    return { ok: false, why: { key: "fail-predict-line-more", params: { ok: at, line: at + 1, ...ends(kiko) } } };
  return { ok: false, why: { key: "fail-predict-line-less", params: { ok: at, lines: drawn.length } } };
}

/**
 * While the run goes on: the first step (or line) where it already left the prediction, judged at once, so that Kiko
 * stops there and the rest of the right answer stays hidden; null while both agree so far.
 */
export function partedEarly(
  c: Challenge,
  n: number,
  run: Run,
  prediction: Prediction,
  seed: number,
): TestResult | null {
  if (isViewChoice(c)) return null;
  // a trace table: Kiko stops at the first row that is wrong, so its boxes show the values of that row
  if (isTraceTable(c)) {
    const r = compareTrace(c, n, prediction, run.steps);
    return r.ok ? null : r;
  }
  if (Array.isArray(prediction)) {
    const went = way(run);
    return went.some((f, k) => prediction[k] !== f) ? compareWay(run, prediction) : null;
  }
  if (typeof prediction === "number") {
    const chosen = picturesOf(c, n, seed)[prediction] ?? [];
    const drawn = linesOf(run);
    return drawn.some((l, k) => chosen[k] === undefined || !near(l, chosen[k])) ? comparePicture(run, chosen) : null;
  }
  return null;
}

/** Judges a finished run of test case `n` against the learner's prediction. */
export function judgePrediction(c: Challenge, n: number, run: Run, prediction: Prediction, seed: number): TestResult {
  if (run.status !== "done") return { ok: false, why: run.why ?? { key: "fail-limit", params: { steps: run.steps } } };
  if (isTraceTable(c)) return compareTrace(c, n, prediction);
  if (isViewChoice(c))
    return typeof prediction === "number"
      ? judgeChoice(c, prediction, seed)
      : { ok: false, why: { key: "fail-predict-no-view" } };
  if (Array.isArray(prediction)) return compareWay(run, prediction);
  if (typeof prediction === "number") return comparePicture(run, picturesOf(c, n, seed)[prediction] ?? []);
  return { ok: false, why: { key: c.world.type === "turtle" ? "fail-predict-no-picture" : "fail-predict-no-way" } };
}

/** The way with one more field, when it is a free field next to the last one (or next to the start); else null. */
export function withField(c: Challenge, n: number, predicted: readonly string[], key: string): string[] | null {
  const world = worldOf(c.world.type, c.world.version);
  if (world === undefined || c.world.type !== "labyrinth" || predicted.length >= MAX_FIELDS) return null;
  const config = configAt(c, n) as unknown as LabyrinthConfig;
  const m = /^(\d+),(\d+)$/.exec(key);
  if (m === null) return null;
  const x = Number(m[1]);
  const y = Number(m[2]);
  const row = config.map[y];
  if (row === undefined || x >= row.length || row[x] === "#") return null;
  const last = predicted.at(-1) ?? (world.start(config as unknown as Json) as unknown as LabyrinthState).trail[0];
  const [lx, ly] = (last ?? "").split(",").map(Number);
  if (Math.abs(x - (lx ?? -9)) + Math.abs(y - (ly ?? -9)) !== 1) return null;
  return [...predicted, `${x},${y}`];
}

/** Problems of a challenge with the check "vorhersage" (after the general checks found none in its parts). */
export function predictionProblems(
  value: Record<string, unknown>,
  world: World | undefined,
  valid: boolean,
): Problem[] {
  const checks = Array.isArray(value["checks"]) ? (value["checks"] as unknown[]) : [];
  const field = value["vorhersage"];
  if (!checks.includes(PREDICTION))
    return field === undefined ? [] : [{ path: "vorhersage", key: "problem-predict-field" }];
  const p: Problem[] = [];
  if (checks.length !== 1) p.push({ path: "checks", key: "problem-predict-checks" });
  const start = value["start"];
  if (
    start === null ||
    start === undefined ||
    programProblems(start).length > 0 ||
    blocksOf(start as Program).length === 0
  )
    return [...p, { path: "start", key: "problem-predict-start" }];
  if (world === undefined) return p;
  if (isObject(field) && "ansicht" in field)
    return [...p, ...choiceProblems(value, field, world, valid && p.length === 0)];
  if (isObject(field) && "tabelle" in field)
    return [...p, ...traceProblems(value, field, world, valid && p.length === 0)];
  if (world.id === "turtle") {
    const bilder = isObject(field) ? field["bilder"] : undefined;
    if (
      !isObject(field) ||
      Object.keys(field).some((k) => k !== "bilder") ||
      !Array.isArray(bilder) ||
      bilder.length < 2 ||
      bilder.length > 3
    )
      return [...p, { path: "vorhersage", key: "problem-predict-pictures" }];
    bilder.forEach((b: unknown, i: number) => {
      const syntax = programProblems(b, `vorhersage.bilder[${i}]`);
      p.push(...(syntax.length > 0 ? syntax : fitProblems(b as Program, world, `vorhersage.bilder[${i}]`)));
    });
  } else if (field !== undefined) p.push({ path: "vorhersage", key: "problem-predict-field" });
  if (p.length > 0 || !valid) return p;
  // Every test case: the program runs to its end (a learner cannot predict a crash), and no wrong picture is the right
  // one (nor too big).
  const c = value as unknown as Challenge;
  for (let n = 1; n <= testCount(c); n++) {
    const run = runOf(c, n);
    if (run === null || run.status !== "done") {
      p.push({ path: "start", key: "problem-predict-run", params: { n } });
      continue;
    }
    if (world.id !== "turtle") continue;
    (c.vorhersage?.bilder ?? []).forEach((b, i) => {
      const wrong = runOf(c, n, b);
      if (wrong === null || wrong.status !== "done" || linesOf(wrong).length > MAX_TARGET_LINES)
        p.push({ path: `vorhersage.bilder[${i}]`, key: "problem-target-lines", params: { max: MAX_TARGET_LINES } });
      else if (comparePicture(run, linesOf(wrong)).ok)
        p.push({ path: `vorhersage.bilder[${i}]`, key: "problem-predict-same", params: { n } });
    });
  }
  return p;
}

/** Problems of a view choice: 2 or 3 wrong programs, each fits the world and differs from the given one; one test case. */
function choiceProblems(
  value: Record<string, unknown>,
  field: Record<string, unknown>,
  world: World,
  valid: boolean,
): Problem[] {
  const p: Problem[] = [];
  const programme = field["programme"];
  if (
    !(VIEWS as readonly unknown[]).includes(field["ansicht"]) ||
    Object.keys(field).some((k) => k !== "ansicht" && k !== "programme") ||
    !Array.isArray(programme) ||
    programme.length < 2 ||
    programme.length > 3
  )
    return [{ path: "vorhersage", key: "problem-choice" }];
  programme.forEach((b: unknown, i: number) => {
    const syntax = programProblems(b, `vorhersage.programme[${i}]`);
    p.push(...(syntax.length > 0 ? syntax : fitProblems(b as Program, world, `vorhersage.programme[${i}]`)));
  });
  if (p.length > 0 || !valid) return p;
  const c = value as unknown as Challenge;
  if (testCount(c) !== 1) p.push({ path: "tests", key: "problem-choice-tests" });
  const all = [c.start as Program, ...(programme as Program[])];
  all.forEach((a, i) => {
    if (i > 0 && all.slice(0, i).some((b) => firstDifference(a, b) === null))
      p.push({ path: `vorhersage.programme[${i - 1}]`, key: "problem-choice-same" });
  });
  const run = runOf(c, 1);
  if (run === null || run.status !== "done") p.push({ path: "start", key: "problem-predict-run", params: { n: 1 } });
  // With a template, the learner compares two views of the start program: the template shows it in another view.
  if (
    c.vorlage !== undefined &&
    (c.vorlage.ansicht === c.vorhersage?.ansicht || firstDifference(c.vorlage.programm, c.start as Program) !== null)
  )
    p.push({ path: "vorlage", key: "problem-choice-template" });
  return p;
}

/**
 * Problems of a trace table: a line that sets a variable, 1 to 3 variables the program sets, one test case, and a run
 * to the end in which the line runs 1 to 12 times.
 */
function traceProblems(
  value: Record<string, unknown>,
  field: Record<string, unknown>,
  world: World,
  valid: boolean,
): Problem[] {
  const table = field["tabelle"];
  const names = isObject(table) ? table["variablen"] : undefined;
  const line = isObject(table) ? table["zeile"] : undefined;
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
    return [{ path: "vorhersage.tabelle", key: "problem-trace" }];
  if (!valid) return [];
  const c = value as unknown as Challenge;
  const p: Problem[] = [];
  if (testCount(c) !== 1) p.push({ path: "tests", key: "problem-trace-tests" });
  const program = withLines(c.start as Program, world);
  const set = new Set<string>();
  let target: Stmt | undefined;
  const walk = (body: readonly Stmt[]): void =>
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
  if (target?.s !== "set") p.push({ path: "vorhersage.tabelle.zeile", key: "problem-trace-line" });
  (names as string[]).forEach((n, i) => {
    if (!set.has(n))
      p.push({ path: `vorhersage.tabelle.variablen[${i}]`, key: "problem-trace-name", params: { name: n } });
  });
  if (p.length > 0) return p;
  const run = runOf(c, 1);
  if (run === null || run.status !== "done") return [{ path: "start", key: "problem-predict-run", params: { n: 1 } }];
  const rows = traceOf(c, 1).length;
  if (rows < 1 || rows > MAX_TRACE_ROWS)
    p.push({ path: "vorhersage.tabelle.zeile", key: "problem-trace-rows", params: { max: MAX_TRACE_ROWS } });
  return p;
}
