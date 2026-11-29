// Testing a program (check "testfall-findet-fehler"): the program is given and has a mistake that shows only in some
// of the puzzles. Learners may test it with a few puzzles they choose (`testen.auswahl`); a start runs the chosen ones
// in turn, and the task is solved when one of them shows the mistake (the program fails there). So the skill is to
// choose the test cases on purpose: which puzzle would make this program fail?
import { configAt, judgeRun, testCount, type Challenge } from "./challenge.ts";
import { runToEnd } from "./interpreter.ts";
import { isObject, type Problem } from "./json.ts";
import { worldOf } from "./worlds/index.ts";

export const TESTING = "testfall-findet-fehler";
export const isTesting = (c: Challenge | null): boolean => c !== null && c.checks.includes(TESTING);

/** Whether the given program fails on test case `n` (the mistake shows there). */
export function failsOn(c: Challenge, n: number): boolean {
  const world = worldOf(c.world.type, c.world.version);
  if (world === undefined || c.start === null) return false;
  const run = runToEnd(c.start, world, configAt(c, n), c.limits.steps ?? 1000);
  return !judgeRun(c, world, n, run).ok;
}

/** The chosen test cases after a click on puzzle `n`: chosen or not; when the choice is full, the oldest goes. */
export function toggled(c: Challenge, chosen: readonly number[], n: number): number[] {
  if (!Number.isInteger(n) || n < 1 || n > testCount(c)) return [...chosen];
  if (chosen.includes(n)) return chosen.filter((k) => k !== n);
  const most = c.testen?.auswahl ?? 1;
  return [...chosen, n].slice(-most);
}

/** Problems of a testing challenge: it stands alone, and some puzzles show the mistake while others do not. */
export function testingProblems(value: Record<string, unknown>, valid: boolean): Problem[] {
  const checks = Array.isArray(value["checks"]) ? (value["checks"] as unknown[]) : [];
  const field = value["testen"];
  if (!checks.includes(TESTING)) return field === undefined ? [] : [{ path: "testen", key: "problem-testing-field" }];
  const p: Problem[] = [];
  // the program is given: no checks of how it is built, no prediction, no template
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
    p.push({ path: "checks", key: "problem-testing-checks" });
  // a given program in blocks, in a world with commands
  const w = value["world"];
  if (value["view"] !== "bloecke" || (isObject(w) && w["type"] === "html"))
    p.push({ path: "view", key: "problem-testing-view" });
  if (value["start"] === null || value["start"] === undefined) p.push({ path: "start", key: "problem-testing-start" });
  const tests = Array.isArray(value["tests"]) ? value["tests"].length + 1 : 1;
  const auswahl = isObject(field) ? field["auswahl"] : undefined;
  if (
    !isObject(field) ||
    Object.keys(field).some((k) => k !== "auswahl" && k !== "fehler") ||
    (field["fehler"] !== undefined && !(isObject(field["fehler"]) && typeof field["fehler"]["de"] === "string")) ||
    typeof auswahl !== "number" ||
    !Number.isInteger(auswahl) ||
    auswahl < 1 ||
    auswahl > 9 ||
    auswahl >= tests
  )
    p.push({ path: "testen", key: "problem-testing-choice" });
  if (p.length > 0 || !valid) return p;
  const c = value as unknown as Challenge;
  const fails = Array.from({ length: testCount(c) }, (_, i) => failsOn(c, i + 1));
  if (!fails.some(Boolean) || fails.every(Boolean)) p.push({ path: "tests", key: "problem-testing-mix" });
  // else any choice would hold a puzzle that shows the mistake: nothing to choose on purpose
  else if ((c.testen?.auswahl ?? 1) > fails.filter((f) => !f).length)
    p.push({ path: "testen.auswahl", key: "problem-testing-too-many" });
  return p;
}
