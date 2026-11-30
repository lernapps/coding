import { describe, expect, it } from "vite-plus/test";
import { BUILT_IN, PREDICTIONS, SOLUTIONS } from "../data/index.ts";
import { challengeProblems, firstFailure, programVerdict, testCount, type Challenge } from "./challenge.ts";
import { parse } from "./text.ts";
import { worldOf } from "./worlds/index.ts";
import { isPrediction, judgePrediction, runOf } from "./prediction.ts";
import { failsOn, isTesting } from "./testing.ts";
import { runToEnd } from "./interpreter.ts";
import { firstDifference } from "./ir.ts";
import { labyrinth } from "./worlds/labyrinth.ts";

describe("built-in challenges", () => {
  for (const [id, challenge] of Object.entries(BUILT_IN)) {
    it(`${id} is valid`, () => expect(challengeProblems(challenge)).toEqual([]));
    if (challenge.world.type === "html") continue;
    if (isTesting(challenge))
      it(`${id}: the given program fails in some test cases and not in others`, () => {
        const fails = Array.from({ length: testCount(challenge) }, (_, i) => failsOn(challenge, i + 1));
        expect(fails).toContain(true);
        expect(fails).toContain(false);
      });
    else if (isPrediction(challenge))
      it(`${id}: the model prediction passes every test case`, () => {
        const model = PREDICTIONS[id];
        expect(model).toHaveLength(testCount(challenge));
        for (let n = 1; n <= testCount(challenge); n++) {
          const run = runOf(challenge, n);
          expect(run).not.toBeNull();
          if (run !== null) expect(judgePrediction(challenge, n, run, model?.[n - 1] ?? null, 1)).toEqual({ ok: true });
        }
      });
    else
      it(`${id}: the model solution passes every test case`, () => {
        const solution = SOLUTIONS[id];
        expect(solution).toBeDefined();
        if (solution !== undefined) expect(firstFailure(challenge, solution)).toBeNull();
      });
  }
});

describe("a text task's start program", () => {
  it("must read back as text (a number variable as a condition)", () => {
    const base = BUILT_IN["variable-2"];
    const start = {
      main: [
        { s: "set", name: "frei", value: { e: "num", value: 3 } },
        { s: "while", cond: { e: "var", name: "frei" }, body: [{ s: "cmd", name: "vorwaerts", args: [] }] },
      ],
    };
    expect(challengeProblems({ ...base, start } as never)).toContainEqual({
      path: "start",
      key: "problem-text-start",
      params: { line: 2 },
    });
  });
});

describe("the world feld in a challenge", () => {
  const base = BUILT_IN["feld-1"] as Challenge;
  const keys = (c: unknown): string[] => challengeProblems(c as never).map((p) => p.key);
  it("needs the entry feld in the toolbox, and no other world may have it", () => {
    expect(keys({ ...base, toolbox: ["setze"] })).toContain("problem-feld-toolbox");
    expect(keys({ ...BUILT_IN["variable-1"], toolbox: ["gehe", "setze", "variable", "feld"] })).toContain(
      "problem-block",
    );
  });
  it("feld-gleich needs a ziel in every puzzle", () => {
    const cfg = { werte: [1, 2] };
    expect(keys({ ...base, world: { ...base.world, config: cfg }, tests: [] })).toContain("problem-feld-ziel");
    expect(keys({ ...base, tests: [{ config: { werte: [0, 0] } }, ...base.tests.slice(1)].slice(0, 1) })).not.toContain(
      "problem-feld-ziel",
    );
  });
  it("a subprogram that writes into the array counts as doing something and reading its parameter", () => {
    const w = worldOf("feld", 1);
    const r = parse("def f(n):\n    feld[n] = 1\nf(0)\n", {
      commands: {},
      sensors: {},
      toolbox: ["feld", "unterprogramm", "parameter", "setze"],
    });
    const c = { ...base, checks: ["unterprogramm:f:1"] } as Challenge;
    expect(w).toBeDefined();
    expect("program" in r && programVerdict(c, r.program)).toBeNull();
  });
});

describe("the check unterprogramm:", () => {
  const c = BUILT_IN["parameter-1"];
  const key = (src: string): string | undefined => {
    const w = worldOf("turtle", 1);
    const r = parse(src, {
      commands: w?.commands ?? {},
      sensors: {},
      ...(w?.ranges === undefined ? {} : { ranges: w.ranges }),
      toolbox: c?.toolbox ?? [],
    });
    return "program" in r && c !== undefined ? programVerdict(c, r.program)?.key : "parse";
  };
  it("asks for a subprogram that does something, reads its parameter and is called", () => {
    expect(key("def quadrat(seite):\n    pass\nquadrat(1)\n")).toBe("fail-proc-empty");
    expect(key("def quadrat(seite):\n    gehe(40)\nquadrat(20)\n")).toBe("fail-proc-param-unused");
    expect(key("def quadrat(seite):\n    gehe(seite)\n")).toBe("fail-proc-unused");
    expect(key("def quadrat():\n    gehe(40)\nquadrat()\n")).toBe("fail-proc-params");
    expect(key("gehe(40)\n")).toBe("fail-proc-missing");
  });
});

describe("labyrinth", () => {
  it("says that Kiko was at the goal already when it runs on into a wall (#495)", () => {
    const fw = { s: "cmd", name: "vorwaerts", args: [] } as const;
    const program = { main: [{ s: "repeat", times: { e: "num", value: 5 }, body: [fw] }] } as never;
    const run = runToEnd(
      program,
      labyrinth as never,
      { map: ["######", "#S.Z.#", "######"], facing: "east" } as never,
      100,
    );
    expect(run.why).toEqual({ key: "fail-wall-after-goal", params: { x: 5, y: 2 } });
  });
});

describe("challenge validation", () => {
  const good = BUILT_IN["labyrinth-1"];
  it("names the field of a problem", () => {
    expect(challengeProblems({ ...good, id: "Groß" })[0]?.path).toBe("id");
    expect(challengeProblems({ ...good, world: { type: "mond", version: 1, config: {} } })[0]?.key).toBe(
      "problem-world-type",
    );
    expect(challengeProblems({ ...good, world: { ...good?.world, version: 9 } })[0]?.key).toBe("problem-world-version");
    expect(
      challengeProblems({ ...good, back: { url: "informatik/ohne-schraegstrich", label: { de: "x" } } })[0]?.path,
    ).toBe("back.url");
    expect(challengeProblems({ ...good, title: { en: "Only English" } })[0]?.key).toBe("problem-text-german");
  });
  it("accepts a back path with a query", () => {
    expect(
      challengeProblems({ ...good, back: { url: "/informatik/schleifen/?a=3&b=12", label: { de: "Zurück" } } }),
    ).toEqual([]);
  });
});

describe("interpreter", () => {
  const config = { map: ["#####", "#S.Z#", "#####"], facing: "east" as const };
  it("stops an endless loop without commands at the step limit", () => {
    const run = runToEnd(
      { main: [{ s: "while", cond: { e: "num", value: 1 }, body: [] }] },
      labyrinth as never,
      config,
      50,
    );
    expect(run.status).toBe("limit");
  });
  it("names the field where the robot bumps into the wall", () => {
    const run = runToEnd(
      {
        main: [
          { s: "cmd", name: "links", args: [] },
          { s: "cmd", name: "vorwaerts", args: [] },
        ],
      },
      labyrinth as never,
      config,
      50,
    );
    expect(run.why).toEqual({ key: "fail-wall", params: { x: 2, y: 2 } });
  });
});

describe("turtle", () => {
  it("names where a picture differs", async () => {
    const { turtle } = await import("./worlds/turtle.ts");
    const num = (value: number) => ({ e: "num" as const, value });
    const config = { ziel: { main: [{ s: "cmd" as const, name: "gehe", args: [num(50)] }] } };
    const short = runToEnd({ main: [{ s: "cmd", name: "gehe", args: [num(40)] }] }, turtle as never, config, 50);
    expect(turtle.checks["bild-gleich"]?.(short.world as never, config)).toEqual({
      ok: false,
      why: { key: "fail-picture-missing", params: { x: 100, y: 50 } },
    });
  });
});

describe("hostile challenges", () => {
  const t = BUILT_IN["turtle-1"];
  const l = BUILT_IN["labyrinth-1"];
  const num = (value: number) => ({ e: "num", value });
  const turtleWith = (ziel: unknown) => ({ ...t, world: { type: "turtle", version: 1, config: { ziel } } });
  it("refuses a huge distance in the target picture", () => {
    expect(challengeProblems(turtleWith({ main: [{ s: "cmd", name: "gehe", args: [num(1e300)] }] }))[0]?.key).toBe(
      "problem-number",
    );
  });
  it("refuses a calculation in the target picture", () => {
    const big = { e: "arith", op: "*", a: num(1e200), b: num(1e200) };
    expect(challengeProblems(turtleWith({ main: [{ s: "cmd", name: "gehe", args: [big] }] }))).not.toEqual([]);
  });
  it("refuses a target picture with too many lines", () => {
    const many = {
      main: [
        {
          s: "repeat",
          times: num(99),
          body: [{ s: "repeat", times: num(3), body: [{ s: "cmd", name: "gehe", args: [num(5)] }] }],
        },
      ],
    };
    expect(challengeProblems(turtleWith(many))[0]?.key).toBe("problem-target-lines");
  });
  it("refuses a start program with a block of another world", () => {
    expect(challengeProblems({ ...l, start: { main: [{ s: "cmd", name: "gehe", args: [num(5)] }] } })[0]?.key).toBe(
      "problem-block",
    );
  });
  it("refuses a start program with a huge repeat", () => {
    const start = { main: [{ s: "repeat", times: num(1e9), body: [] }] };
    expect(challengeProblems({ ...l, start })[0]?.key).toBe("problem-number");
  });
});

describe("template (wie-vorlage)", () => {
  const c = BUILT_IN["struktogramm-2"];
  const solution = SOLUTIONS["struktogramm-2"];
  it("accepts the program of the template and refuses one that reaches the goal another way", () => {
    expect(c).toBeDefined();
    if (c === undefined || solution === undefined) return;
    expect(firstFailure(c, solution)).toBeNull();
    // the question turned round ("wenn nicht Wand voraus dann vorwärts sonst links"): Kiko reaches the goal, but the
    // second block from the top differs
    const other = JSON.parse(
      JSON.stringify(solution).replace(
        '{"e":"sense","name":"wand-voraus","args":[]},"then":[{"s":"cmd","name":"links","args":[]}],"else":[{"s":"cmd","name":"vorwaerts","args":[]}]',
        '{"e":"not","a":{"e":"sense","name":"wand-voraus","args":[]}},"then":[{"s":"cmd","name":"vorwaerts","args":[]}],"else":[{"s":"cmd","name":"links","args":[]}]',
      ),
    );
    expect(firstFailure(c, other)).toEqual({
      test: 0,
      why: { key: "fail-not-like-struktogramm", params: { at: 2, lead: "lead-ok" } },
    });
  });
  it("counts the lines of the pseudocode with their ends", () => {
    const fw = { s: "cmd", name: "vorwaerts", args: [] };
    const a = { main: [{ s: "repeat", times: { e: "num", value: 2 }, body: [fw] }, fw] } as never;
    const b = { main: [{ s: "repeat", times: { e: "num", value: 2 }, body: [fw] }] } as never;
    expect(firstDifference(a, b)).toBe(4);
    expect(firstDifference(a, b, "blocks")).toBe(3);
    expect(firstDifference(a, a)).toBeNull();
  });
  it("needs a template for the check", () => {
    if (c === undefined) return;
    const { vorlage: _, ...without } = c;
    expect(challengeProblems(without).map((p) => p.key)).toContain("problem-template-missing");
  });
});

describe("every program one step from a template's program fails (wie-vorlage)", () => {
  // Wrong programs derived from the right one: each number ±1, left and right swapped, a condition negated or its
  // "not" dropped, the last block of a body moved out, a block removed. Each must fail.
  const variants = (program: unknown): unknown[] => {
    const text = JSON.stringify(program);
    const out = new Set<string>();
    for (const m of text.matchAll(/"value":(\d+)/g)) {
      const at = m.index ?? 0;
      for (const d of [-1, 1])
        out.add(text.slice(0, at) + `"value":${Number(m[1]) + d}` + text.slice(at + m[0].length));
    }
    const swaps: [string, string][] = [
      ['"links"', '"rechts"'],
      ['"rechts"', '"links"'],
      ["drehe-rechts-um", "drehe-links-um"],
      ['{"e":"not","a":{"e":"sense","name":"am-ziel","args":[]}}', '{"e":"sense","name":"am-ziel","args":[]}'],
      ['{"e":"not","a":{"e":"sense","name":"wand-voraus","args":[]}}', '{"e":"sense","name":"wand-voraus","args":[]}'],
      [
        '{"e":"sense","name":"wand-voraus","args":[]},"then"',
        '{"e":"not","a":{"e":"sense","name":"wand-voraus","args":[]}},"then"',
      ],
    ];
    for (const [a, b] of swaps) if (text.includes(a)) out.add(text.replace(a, b));
    const walk = (body: unknown[], root: unknown): void => {
      body.forEach((_, i) => {
        const one = JSON.stringify(body[i]);
        const all = JSON.stringify(root);
        // the block out of its list (the only one: the list empty)
        out.add(
          all.includes(`${one},`)
            ? all.replace(`${one},`, "")
            : all.includes(`,${one}`)
              ? all.replace(`,${one}`, "")
              : all.replace(`[${one}]`, "[]"),
        );
      });
      for (const s of body as { body?: unknown[]; then?: unknown[]; else?: unknown[] }[])
        for (const inner of [s.body, s.then, s.else]) if (inner !== undefined) walk(inner, root);
    };
    walk((program as { main: unknown[] }).main, program);
    out.delete(text);
    return [...out].map((t) => JSON.parse(t));
  };
  for (const [id, c] of Object.entries(BUILT_IN).filter(([, c]) => c.checks.includes("wie-vorlage")))
    it(id, () => {
      const solution = SOLUTIONS[id];
      expect(solution).toBeDefined();
      const wrong = variants(solution);
      expect(wrong.length).toBeGreaterThan(3);
      for (const w of wrong) expect(firstFailure(c, w as never), JSON.stringify(w)).not.toBeNull();
    });
});
