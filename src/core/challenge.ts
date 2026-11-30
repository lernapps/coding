// A challenge (format 1, public/schemas/challenge.v1.schema.json): a world, a task, the toolbox, limits, test cases and
// checks. This validator follows the schema and is the one the workshop runs (no schema library: those compile code
// with `new Function`); src/core/challenge.test.ts keeps both alike.
import { fitProblems } from "./fits.ts";
import {
  blocksOf,
  emptySlot,
  programProblems,
  changedLines,
  countOf,
  differenceOf,
  type Expr,
  type Program,
  type Stmt,
} from "./ir.ts";
import { runToEnd, type Run } from "./interpreter.ts";
import { isInt, isObject, type Json, type Msg, type Problem } from "./json.ts";
import { predictionProblems } from "./prediction.ts";
import { parse as parseText, print as printText } from "./text.ts";
import { testingProblems } from "./testing.ts";
import { newestVersion, worldOf, WORLDS } from "./worlds/index.ts";
import type { World } from "./worlds/types.ts";

export type Text = { de: string; en?: string };
/** The views of a program besides the blocks. */
export const VIEWS = ["struktogramm", "pap", "pseudocode", "text"] as const;
export type ViewName = (typeof VIEWS)[number];
export interface Challenge {
  format: 1;
  id: string;
  title: Text;
  task: Text;
  world: { type: string; version: number; config: Json };
  toolbox: string[];
  start: Program | null;
  limits: { blocks?: number; steps?: number };
  tests: { config: Json }[];
  checks: string[];
  hints: Text[];
  /** "bloecke" for the worlds of commands; "text" for the world html, which learners write as code. */
  view: "bloecke" | "text";
  back?: { url: string | Text; label: Text };
  /** With the check "vorhersage": the wrong pictures (turtle) or the wrong programs of a view choice (any world). */
  vorhersage?: {
    bilder?: Program[];
    ansicht?: ViewName;
    programme?: Program[];
    /** A trace table: after each run of line `zeile` (a line that sets a variable) the values of `variablen`. */
    tabelle?: { zeile: number; variablen: string[] };
  };
  /** A program shown fixed in a view (structogram, flowchart, pseudocode): learners translate it into another one. */
  vorlage?: { ansicht: ViewName; programm: Program };
  /** With the check "testfall-findet-fehler": how many puzzles learners may choose to test the given program with. */
  testen?: { auswahl: number; fehler?: Text };
  /** The views of the learner's program shown as tabs beside the blocks. */
  ansichten?: ViewName[];
}

export const LANGUAGES = ["de", "en"] as const;
export const MAX_LINK = 2000;
export const DEFAULT_STEPS = 1000;
/** Blocks of the workshop, in every world. */
export const CONTROL_BLOCKS = ["wiederhole", "solange", "wenn", "wenn-sonst", "nicht"];
/** What only the text knows (no block of its own yet): variables, calculating, comparing. */
export const TEXT_BLOCKS = ["setze", "variable", "rechne", "vergleich", "unterprogramm", "parameter", "feld"];
/** The blocks of control, in every world. */
const CONTROL = ["wiederhole", "solange", "wenn", "wenn-sonst", "nicht"];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** A path on lernapps.net, with an optional query; no fragment (the workshop adds #werkstatt=…). */
export const BACK_URL = /^\/[a-z0-9/-]*\/(\?[a-z0-9=&-]*)?$/;
const KEYS = [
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
const WORKSHOP_CHECKS = ["hoechstens-bloecke", "vorhersage", "wie-vorlage", "testfall-findet-fehler"];

function textProblems(value: unknown, path: string, max: number): Problem[] {
  if (!isObject(value)) return [{ path, key: "problem-text" }];
  const problems: Problem[] = [];
  if (typeof value["de"] !== "string") problems.push({ path: `${path}.de`, key: "problem-text-german" });
  for (const [lang, text] of Object.entries(value)) {
    if (!(LANGUAGES as readonly string[]).includes(lang))
      problems.push({ path: `${path}.${lang}`, key: "problem-language" });
    else if (typeof text !== "string" || text.trim() === "" || text.length > max)
      problems.push({ path: `${path}.${lang}`, key: "problem-text-length", params: { max } });
  }
  return problems;
}

/** Problems of the views: `ansichten` (tabs) and `vorlage` (a program shown in a view; needed by "wie-vorlage"). */
function viewProblems(value: Record<string, unknown>, world: World | undefined): Problem[] {
  const p: Problem[] = [];
  const tabs = value["ansichten"];
  if (tabs !== undefined && (!Array.isArray(tabs) || tabs.some((t) => !(VIEWS as readonly unknown[]).includes(t))))
    p.push({ path: "ansichten", key: "problem-views" });
  const v = value["vorlage"];
  if (v !== undefined) {
    if (
      !isObject(v) ||
      !(VIEWS as readonly unknown[]).includes(v["ansicht"]) ||
      Object.keys(v).some((k) => k !== "ansicht" && k !== "programm")
    )
      p.push({ path: "vorlage", key: "problem-template" });
    else {
      const syntax = programProblems(v["programm"], "vorlage.programm");
      p.push(...syntax);
      if (syntax.length === 0 && world !== undefined)
        p.push(...fitProblems(v["programm"] as Program, world, "vorlage.programm", value["view"] === "text"));
    }
  }
  const checks = Array.isArray(value["checks"]) ? (value["checks"] as unknown[]) : [];
  if (checks.includes("wie-vorlage") && v === undefined) p.push({ path: "checks", key: "problem-template-missing" });
  const field = value["vorhersage"];
  if (v !== undefined && checks.includes("vorhersage") && !(isObject(field) && "ansicht" in field))
    p.push({ path: "vorlage", key: "problem-template-predict" });
  return p;
}

/** The config of test case `i` (or of the world itself with -1): the test's fields laid over the world's. */
export function configOf(c: Challenge, i: number): Json {
  const base = isObject(c.world.config) ? c.world.config : {};
  const test = i < 0 ? undefined : c.tests[i]?.config;
  return { ...base, ...(isObject(test) ? test : {}) } as Json;
}

/** The test cases: the world's own config first, then each test case. */
export const testCount = (c: Challenge): number => 1 + c.tests.length;
export const configAt = (c: Challenge, n: number): Json => configOf(c, n - 2);

/** Problems of a challenge from outside; empty when it is valid. */
export function challengeProblems(value: unknown): Problem[] {
  if (!isObject(value)) return [{ path: "", key: "problem-not-object" }];
  const p: Problem[] = [];
  for (const key of Object.keys(value)) if (!KEYS.includes(key)) p.push({ path: key, key: "problem-unknown-field" });
  if (value["format"] !== 1) p.push({ path: "format", key: "problem-format" });
  if (typeof value["id"] !== "string" || !ID.test(value["id"]) || value["id"].length > 64)
    p.push({ path: "id", key: "problem-id" });
  p.push(...textProblems(value["title"], "title", 80), ...textProblems(value["task"], "task", 400));
  const w = value["world"];
  let world: World | undefined;
  if (!isObject(w) || typeof w["type"] !== "string" || !(w["type"] in WORLDS)) {
    p.push({ path: "world.type", key: "problem-world-type" });
  } else if (!isInt(w["version"], 1, 1000) || worldOf(w["type"], w["version"]) === undefined) {
    p.push({ path: "world.version", key: "problem-world-version", params: { newest: newestVersion(w["type"]) } });
  } else {
    world = worldOf(w["type"], w["version"]);
    p.push(...(world?.configProblems(w["config"], "world.config") ?? []));
  }
  const known =
    world === undefined
      ? []
      : [
          ...CONTROL_BLOCKS,
          ...(value["view"] === "text" ? TEXT_BLOCKS : []),
          ...Object.keys(world.commands),
          ...Object.keys(world.sensors),
        ];
  const toolbox = value["toolbox"];
  if (!Array.isArray(toolbox) || toolbox.length < 1 || toolbox.length > 30)
    p.push({ path: "toolbox", key: "problem-toolbox" });
  else {
    toolbox.forEach((b: unknown, i: number) => {
      // the array (`feld`) belongs to the world feld, and that world needs it
      if (world !== undefined && (typeof b !== "string" || !known.includes(b) || (b === "feld" && world.id !== "feld")))
        p.push({ path: `toolbox[${i}]`, key: "problem-block", params: { name: String(b) } });
    });
    if (world?.id === "feld" && !toolbox.includes("feld")) p.push({ path: "toolbox", key: "problem-feld-toolbox" });
  }
  if (value["start"] !== null && value["start"] !== undefined) {
    const syntax = programProblems(value["start"], "start");
    p.push(...syntax);
    if (syntax.length === 0 && world !== undefined) {
      const fit = fitProblems(value["start"] as Program, world, "start", value["view"] === "text");
      p.push(...fit);
      // a text task shows its start program as text: it must read back (kinds of variables, conditions)
      if (fit.length === 0 && value["view"] === "text") {
        const r = parseText(printText(value["start"] as Program, "de"), {
          commands: world.commands,
          sensors: world.sensors,
          ...(world.ranges === undefined ? {} : { ranges: world.ranges }),
          toolbox: [...Object.keys(world.commands), ...Object.keys(world.sensors), ...CONTROL, ...TEXT_BLOCKS],
        });
        if ("error" in r) p.push({ path: "start", key: "problem-text-start", params: { line: r.error.line } });
      }
    }
  }
  const limits = value["limits"];
  if (!isObject(limits)) p.push({ path: "limits", key: "problem-limits" });
  else {
    for (const key of Object.keys(limits))
      if (key !== "blocks" && key !== "steps") p.push({ path: `limits.${key}`, key: "problem-unknown-field" });
    if (limits["blocks"] !== undefined && !isInt(limits["blocks"], 1, 200))
      p.push({ path: "limits.blocks", key: "problem-limits" });
    if (limits["steps"] !== undefined && !isInt(limits["steps"], 1, 10_000))
      p.push({ path: "limits.steps", key: "problem-limits" });
  }
  const tests = value["tests"];
  if (!Array.isArray(tests) || tests.length > 9) p.push({ path: "tests", key: "problem-tests" });
  else if (world !== undefined && isObject(w))
    tests.forEach((t: unknown, i: number) => {
      if (!isObject(t) || !isObject(t["config"]) || Object.keys(t).length !== 1) {
        p.push({ path: `tests[${i}]`, key: "problem-tests" });
        return;
      }
      const merged = { ...(isObject(w["config"]) ? w["config"] : {}), ...t["config"] };
      p.push(...(world?.configProblems(merged, `tests[${i}].config`) ?? []));
    });
  const checks = value["checks"];
  if (!Array.isArray(checks) || checks.length < 1) p.push({ path: "checks", key: "problem-checks" });
  else
    checks.forEach((c: unknown, i: number) => {
      const ok =
        typeof c === "string" &&
        (WORKSHOP_CHECKS.includes(c) ||
          (world !== undefined && c in world.checks) ||
          (c.startsWith("benutzt-block:") && known.includes(c.slice(14))) ||
          /^hoechstens-geaendert:[1-9]\d?$/.test(c) ||
          /^wert:[a-z_]\w*=\d+$/.test(c) ||
          (/^zaehlt-felder:[a-z_]\w*$/.test(c) && world?.id === "labyrinth") ||
          (/^feld-(summe|maximum):[a-z_]\w*$/.test(c) && world?.id === "feld") ||
          (/^unterprogramm:[a-z_]\w*(:[0-3])?$/.test(c) && value["view"] === "text"));
      if (world !== undefined && !ok)
        p.push({ path: `checks[${i}]`, key: "problem-check", params: { name: String(c) } });
    });
  const hints = value["hints"];
  if (!Array.isArray(hints) || hints.length > 3) p.push({ path: "hints", key: "problem-hints" });
  else hints.forEach((h: unknown, i: number) => p.push(...textProblems(h, `hints[${i}]`, 200)));
  const textWorld = isObject(w) && w["type"] === "html";
  // the array world has no blocks: it is written as text (with a start program)
  const feldWorld = isObject(w) && w["type"] === "feld";
  // html is written as text; the worlds with commands are built in blocks or written as text (not with a prediction,
  // whose program is given)
  const checksList = Array.isArray(value["checks"]) ? (value["checks"] as unknown[]) : [];
  // a trace table names lines: its program is shown as text
  const trace = isObject(value["vorhersage"]) && "tabelle" in value["vorhersage"];
  const views =
    textWorld || feldWorld
      ? ["text"]
      : trace
        ? ["text"]
        : checksList.includes("vorhersage")
          ? ["bloecke"]
          : ["bloecke", "text"];
  if (!views.includes(value["view"] as string)) p.push({ path: "view", key: "problem-view" });
  if (textWorld && value["start"] !== null) p.push({ path: "start", key: "problem-html-start" });
  const back = value["back"];
  if (back !== undefined) {
    const url = isObject(back) ? back["url"] : undefined;
    const urls = typeof url === "string" ? [url] : isObject(url) ? Object.values(url) : [];
    const langs = isObject(url) ? Object.keys(url) : ["de"];
    if (
      !isObject(back) ||
      urls.length === 0 ||
      !urls.every((u) => typeof u === "string" && BACK_URL.test(u)) ||
      !langs.includes("de") ||
      !langs.every((l) => (LANGUAGES as readonly string[]).includes(l))
    )
      p.push({ path: "back.url", key: "problem-back-url" });
    else p.push(...textProblems(back["label"], "back.label", 60));
  }
  p.push(...viewProblems(value, world));
  // "feld-gleich" compares with `ziel`: every puzzle needs one
  if (world?.id === "feld" && Array.isArray(checks) && checks.includes("feld-gleich") && p.length === 0) {
    const c = value as unknown as Challenge;
    for (let n = 1; n <= testCount(c); n++)
      if ((configAt(c, n) as { ziel?: unknown }).ziel === undefined)
        p.push({ path: n === 1 ? "world.config" : `tests[${n - 2}].config`, key: "problem-feld-ziel" });
  }
  p.push(...predictionProblems(value, world, p.length === 0));
  p.push(...testingProblems(value, p.length === 0));
  return p;
}

export interface TestResult {
  ok: boolean;
  /** Why not, for the learner. */
  why?: Msg;
}

/** Checks a finished run of test case `n` against the challenge's world checks. */
export function judgeRun(c: Challenge, world: World, n: number, run: Run): TestResult {
  if (run.status !== "done") return { ok: false, why: run.why ?? { key: "fail-limit", params: { steps: run.steps } } };
  const config = configAt(c, n);
  for (const name of c.checks) {
    const check = world.checks[name];
    if (check === undefined) continue;
    const verdict = check(run.world, config);
    if (!verdict.ok) return { ok: false, why: verdict.why };
  }
  // variables at the end of the run: "wert:name=zahl" a fixed value, "zaehlt-felder:name" the fields Kiko went,
  // "feld-summe:name" and "feld-maximum:name" the sum and the largest value of the array at the start
  for (const name of c.checks) {
    const fixed = /^wert:([a-z_]\w*)=(\d+)$/.exec(name);
    const fields = /^zaehlt-felder:([a-z_]\w*)$/.exec(name);
    const array = /^feld-(summe|maximum):([a-z_]\w*)$/.exec(name);
    const variable = fixed?.[1] ?? fields?.[1] ?? array?.[2];
    if (variable === undefined) continue;
    const werte = (config as { werte?: number[] }).werte ?? [];
    const want =
      fixed !== null
        ? Number(fixed[2])
        : array !== null
          ? array[1] === "summe"
            ? werte.reduce((a, b) => a + b, 0)
            : Math.max(...werte)
          : ((run.world as { trail?: unknown[] }).trail?.length ?? 1) - 1;
    const got = run.vars[variable];
    if (got === undefined) return { ok: false, why: { key: "fail-variable-missing", params: { name: variable } } };
    if (got !== want)
      return {
        ok: false,
        why: {
          key: fields !== null ? "fail-variable-fields" : "fail-variable-value",
          params: { name: variable, want, got: typeof got === "boolean" ? (got ? "True" : "False") : got },
        },
      };
  }
  return { ok: true };
}

/** The checks of the program itself (before any run): at most so many blocks, uses a block. */
export function programVerdict(c: Challenge, program: Program): Msg | null {
  const blocks = blocksOf(program);
  if (blocks.length === 0) return { key: "fail-empty" };
  const slot = emptySlot(program);
  if (slot !== null) return { key: "fail-empty-slot", params: { block: slot } };
  const max = c.limits.blocks;
  if (max !== undefined && blocks.length > max)
    return {
      key: c.view === "text" ? "fail-too-many-lines" : "fail-too-many-blocks",
      params: { used: blocks.length, max },
    };
  for (const check of c.checks)
    if (check.startsWith("benutzt-block:") && !blocks.includes(check.slice(14)))
      return { key: "fail-missing-block", params: { block: check.slice(14) } };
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
function procVerdict(check: string, program: Program): Msg | null {
  const m = /^unterprogramm:([a-z_]\w*)(?::(\d))?$/.exec(check);
  if (m === null) return null;
  const name = m[1] ?? "";
  const proc = (program.procs ?? []).find((p) => p.name === name);
  if (proc === undefined) return { key: "fail-proc-missing", params: { fn: name } };
  if (m[2] !== undefined && proc.params.length !== Number(m[2]))
    return { key: "fail-proc-params", params: { fn: name, count: Number(m[2]), got: proc.params.length } };
  const calls = (body: readonly Stmt[]): boolean =>
    body.some(
      (s) =>
        (s.s === "call" && s.name === name) ||
        ((s.s === "repeat" || s.s === "while") && calls(s.body)) ||
        (s.s === "if" && (calls(s.then) || calls(s.else ?? []))),
    );
  // it does something (a command, or a call of another subprogram), and reads each of its parameters
  const acts = (body: readonly Stmt[]): boolean =>
    body.some(
      (s) =>
        s.s === "cmd" ||
        s.s === "call" ||
        s.s === "setAt" ||
        ((s.s === "repeat" || s.s === "while") && acts(s.body)) ||
        (s.s === "if" && (acts(s.then) || acts(s.else ?? []))),
    );
  if (!acts(proc.body)) return { key: "fail-proc-empty", params: { fn: name } };
  const read = new Set<string>();
  const note = (e: Expr): void => {
    if (e.e === "var") read.add(e.name);
    if (e.e === "index") note(e.i);
    if ("a" in e) note(e.a);
    if ("b" in e) note(e.b);
  };
  const walk = (body: readonly Stmt[]): void =>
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
  if (unread !== undefined) return { key: "fail-proc-param-unused", params: { fn: name, kw: unread } };
  if (!calls(program.main))
    return { key: "fail-proc-unused", params: { fn: name, call: `${name}(${proc.params.length > 0 ? "…" : ""})` } };
  return null;
}

/** Runs the program on every test case; the first that fails, or null when all pass. */
export function firstFailure(c: Challenge, program: Program): { test: number; why: Msg; run?: Run } | null {
  const world = worldOf(c.world.type, c.world.version);
  if (world === undefined) return { test: 1, why: { key: "problem-world-version", params: { newest: 0 } } };
  const pre = programVerdict(c, program);
  if (pre !== null) return { test: 0, why: pre };
  for (let n = 1; n <= testCount(c); n++) {
    const run = runToEnd(program, world, configAt(c, n), c.limits.steps ?? DEFAULT_STEPS);
    const result = judgeRun(c, world, n, run);
    if (!result.ok) return { test: n, why: result.why ?? { key: "fail-limit" }, run };
  }
  const template = templateVerdict(c, program);
  return template === null ? null : { test: 0, why: template };
}

/**
 * The check "wie-vorlage", after every test case passed (so that learners see what their program does first): the
 * first part where the program is built otherwise than the template, and whether only its place differs.
 */
export function templateVerdict(c: Challenge, program: Program, ran = true): Msg | null {
  // "hoechstens-geaendert:n": a given program is to be changed in at most n lines, not written anew
  const most = c.checks.find((k) => k.startsWith("hoechstens-geaendert:"));
  if (most !== undefined && c.start !== null) {
    const max = Number(most.slice(21));
    const count = changedLines(c.start, program);
    if (count > max) return { key: "fail-changed-too-much", params: { count, max } };
  }
  const template = c.checks.includes("wie-vorlage") ? c.vorlage : undefined;
  if (template === undefined) return null;
  const d = differenceOf(program, template.programm, countOf(template.ansicht));
  if (d === null) return null;
  // "Kiko does the right thing" after a run that passed; "not yet" when it failed
  const lead = ran ? "lead-ok" : "lead-fail";
  return { key: `fail-not-like-${d.nesting ? "nesting-" : ""}${template.ansicht}`, params: { at: d.at, lead } };
}
