import { describe, expect, it } from "vite-plus/test";
import { BUILT_IN } from "../data/index.ts";
import type { Challenge } from "./challenge.ts";
import { start, step, tick, type State } from "./index.ts";
import { toggled } from "./testing.ts";

const act = (s: State, name: string, value?: unknown): State => step(s, { kind: "action", name, value } as never);
const run = (s: State): State => {
  let x = s;
  for (let i = 0; i < 5000 && x.phase === "running"; i++) x = tick(x);
  return x;
};

describe("testing a program (testfall-findet-fehler)", () => {
  const c = BUILT_IN["testen-1"] as Challenge;
  it("keeps at most as many puzzles as the task allows, the newest", () => {
    expect(toggled(c, [], 2)).toEqual([2]);
    expect(toggled(c, [2], 3)).toEqual([3]);
    expect(toggled(c, [3], 3)).toEqual([]);
    expect(toggled(c, [], 9)).toEqual([]);
  });
  it("asks for a choice first, and counts no attempt", () => {
    const s = act(start(1, "testen-1"), "start");
    expect(s.verdict).toEqual({ ok: false, test: 0, why: { key: "fail-testing-none" } });
    expect(s.attempts).toBe(0);
  });
  it("finds nothing with a puzzle the program solves", () => {
    const s = run(act(act(start(1, "testen-1"), "testen", 1), "start"));
    expect(s.verdict).toMatchObject({ ok: false, test: 0, why: { key: "fail-testing-nothing" } });
    expect(s.solved).toBe(false);
  });
  it("is solved with the puzzle that shows the mistake", () => {
    const s = run(act(act(start(1, "testen-1"), "testen", 3), "start"));
    expect(s.verdict).toMatchObject({ ok: true, test: 3 });
    expect(s.solved).toBe(true);
  });
  it("keeps the program as it is given", () => {
    const s = act(start(1, "testen-1"), "programm", { main: [] });
    expect(s.program.main.length).toBeGreaterThan(0);
  });
});
