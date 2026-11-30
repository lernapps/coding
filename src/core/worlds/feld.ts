// World "feld", version 1: a row of numbered lockers (an array), each with a whole number. A program reads feld[i],
// asks len(feld) and writes feld[i] = value; the lockers are counted from 0, as in Python. The world has no commands of
// its own: reading and writing are the IR's `index`, `len` and `setAt`, which call `lesen`, `laenge` and `schreibe`.
import { isInt, isObject, type Problem } from "../json.ts";
import type { Failure, Verdict, World } from "./types.ts";

/** The most lockers, and the range of a value. */
export const MAX_LOCKERS = 12;
export const VALUE_RANGE = [-999, 999] as const;

export interface FeldConfig {
  werte: number[];
  /** The array a task wants at the end (for the check "feld-gleich"). */
  ziel?: number[];
}
export interface FeldState {
  werte: number[];
  /** The locker written last (for the view), or -1. */
  geschrieben: number;
}

const list = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length >= 1 && v.length <= MAX_LOCKERS && v.every((x) => isInt(x, ...VALUE_RANGE));

export const feld: World<FeldConfig, FeldState> = {
  id: "feld",
  version: 1,
  configProblems(config: unknown, path: string): Problem[] {
    if (!isObject(config)) return [{ path, key: "problem-config" }];
    const problems: Problem[] = [];
    for (const key of Object.keys(config))
      if (key !== "werte" && key !== "ziel") problems.push({ path: `${path}.${key}`, key: "problem-unknown-field" });
    for (const key of ["werte", "ziel"])
      if ((key === "werte" || config[key] !== undefined) && !list(config[key]))
        problems.push({
          path: `${path}.${key}`,
          key: "problem-feld-list",
          params: { max: MAX_LOCKERS, min: VALUE_RANGE[0], top: VALUE_RANGE[1] },
        });
    return problems;
  },
  commands: {},
  sensors: {},
  /** Index and value of `schreibe` (the index is checked by the world, with a message of its own). */
  ranges: { schreibe: [[0, MAX_LOCKERS - 1], VALUE_RANGE] },
  checks: {
    "feld-gleich": (s, c): Verdict => {
      const want = c.ziel ?? [];
      const i = want.findIndex((v, k) => s.werte[k] !== v);
      return i < 0 && s.werte.length === want.length
        ? { ok: true }
        : {
            ok: false,
            why: {
              key: "fail-feld-different",
              params: { index: Math.max(i, 0), want: want[Math.max(i, 0)] ?? 0, got: s.werte[Math.max(i, 0)] ?? 0 },
            },
          };
    },
  },
  start: (c) => ({ werte: [...c.werte], geschrieben: -1 }),
  command(s, _c, name, args): FeldState | Failure {
    const [i, value] = args;
    if (name !== "schreibe" || i === undefined || value === undefined)
      return { fail: { key: "fail-unknown-block", params: { name } } };
    if (!Number.isInteger(i) || i < 0 || i >= s.werte.length)
      return { fail: { key: "fail-index-range", params: { index: String(i), max: s.werte.length - 1 } } };
    return { werte: s.werte.map((v, k) => (k === i ? value : v)), geschrieben: i };
  },
  /** `lesen(i)`: the value, or NaN when there is no locker i; `laenge()`: how many lockers. */
  sense(s, _c, name, args) {
    if (name === "laenge") return s.werte.length;
    const i = args[0] ?? -1;
    return Number.isInteger(i) && i >= 0 && i < s.werte.length ? (s.werte[i] ?? Number.NaN) : Number.NaN;
  },
  describe: (s, c) => {
    const say = (w: readonly number[]): string => w.map((v, i) => `${i}: ${v}`).join(", ");
    return c.ziel === undefined
      ? { key: "describe-feld", params: { count: s.werte.length, list: say(s.werte) } }
      : { key: "describe-feld-ziel", params: { count: s.werte.length, list: say(s.werte), goal: say(c.ziel) } };
  },
};
