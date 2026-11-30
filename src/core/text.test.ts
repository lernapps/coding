import { describe, expect, it } from "vite-plus/test";
import { BUILT_IN, SOLUTIONS } from "../data/index.ts";
import de from "../messages/de.json";
import en from "../messages/en.json";
import { firstDifference, type Program } from "./ir.ts";
import { parse, print, type Vocabulary } from "./text.ts";
import { runToEnd } from "./interpreter.ts";
import { worldOf } from "./worlds/index.ts";

const ALL = [
  "vorwaerts",
  "links",
  "rechts",
  "wiederhole",
  "solange",
  "wenn",
  "wenn-sonst",
  "nicht",
  "wand-voraus",
  "wand-links",
  "wand-rechts",
  "am-ziel",
  "weg-frei",
  "gehe",
  "drehe-links-um",
  "drehe-rechts-um",
  "stift-hoch",
  "stift-runter",
  "farbe",
  "setze",
  "variable",
  "rechne",
  "vergleich",
  "unterprogramm",
  "parameter",
];
const vocabulary = (
  type: string,
  toolbox: readonly string[] = type === "feld" ? [...ALL, "feld"] : ALL,
): Vocabulary => {
  const w = worldOf(type, 1);
  if (w === undefined) throw new Error(type);
  return { commands: w.commands, sensors: w.sensors, ...(w.ranges ? { ranges: w.ranges } : {}), toolbox };
};
const lab = vocabulary("labyrinth");

describe("text: printed and parsed again", () => {
  // every program of the collection, in both languages: the text says the same as the blocks
  const programs: [string, string, Program][] = [];
  for (const [id, c] of Object.entries(BUILT_IN)) {
    if (c.world.type === "html") continue;
    for (const p of [c.start, SOLUTIONS[id], c.vorlage?.programm, ...(c.vorhersage?.programme ?? [])])
      if (p !== null && p !== undefined) programs.push([id, c.world.type, p]);
  }
  for (const lang of ["de", "en"])
    it(`${lang}: ${programs.length} programs`, () => {
      for (const [id, type, p] of programs) {
        const r = parse(print(p, lang), vocabulary(type));
        expect("program" in r, `${id}: ${JSON.stringify(r)}`).toBe(true);
        if ("program" in r) expect(firstDifference(r.program, p), id).toBeNull();
      }
    });
});

describe("text: variables, calculating, comparing", () => {
  const t = vocabulary("turtle", [...ALL, "setze", "variable", "rechne", "vergleich"]);
  it("prints a minus as Python does", () => {
    const r = parse("x = -3\nx = x * -1\nx = -(x + 1)\n", t);
    expect("program" in r && print(r.program, "de")).toBe("x = -3\nx = x * (-1)\nx = -(x + 1)\n");
  });
  it("reads and prints them as Python does", () => {
    const text =
      "seite = 10\nfor i in range(8):\n    gehe(seite * 2 + 1)\n    seite = seite + 10\nwhile seite > (5 - 1) * 3:\n    seite = seite - 1\n";
    const r = parse(text, t);
    expect("program" in r && print(r.program, "de")).toBe(text);
    expect(parse("x = 1\nx += 2", t)).toMatchObject({
      program: { main: [{ s: "set" }, { s: "set", value: { e: "arith", op: "+" } }] },
    });
  });
  it("names the mistakes", () => {
    const key = (s: string): string => {
      const r = parse(s, t);
      return "error" in r ? r.error.why.key : "none";
    };
    expect(key("x = 3\nwhile x = 3:\n    gehe(1)")).toBe("fail-text-equals");
    expect(key("x = ")).toBe("fail-text-number-expected");
    expect(key("x = 4\ngehe(x / 2)")).toBe("fail-text-divide");
    expect(key("Links = 3")).toBe("fail-text-variable-name");
    expect(key("gehe = 3")).toBe("fail-text-variable-name");
    expect(key("x = 1\nwhile x:\n    gehe(1)")).toBe("fail-text-condition");
    expect(key("x = 1 < 2")).toBe("none");
    expect(key("x = 1\nx = x < 2")).toBe("fail-text-variable-type");
    expect(key("frei = True")).toBe("fail-text-true-assign");
    expect(key("x = 1 < 2\nx += 1")).toBe("fail-text-variable-type");
    expect(key("x = 1 < 2\ngehe(x)")).toBe("fail-text-number-expected");
    expect(key("x = 4\ngehe(2*x)")).toBe("none");
    expect(key("x = 4\ngehe(10+x)")).toBe("none");
    expect(key("for i in range(3):\n    gehe(i * 10 + 10)")).toBe("fail-text-counter-use");
    expect(key("class = 3")).toBe("fail-text-variable-name");
    expect(key("länge = 3")).toBe("fail-text-variable-name");
    expect(key("Seite = 3")).toBe("fail-text-variable-lower");
    expect(key("x = 1\nx =+ 1")).toBe("fail-text-plus-equals");
    expect(key("x = 3.5")).toBe("fail-text-whole");
    expect(key("x = 2\nwhile 1 < x < 5:\n    gehe(1)")).toBe("fail-text-chain");
    expect(key("x = -3\nx *= 2\ngehe(-x)")).toBe("none");
    expect(key("seite = 1\nseite + 10")).toBe("fail-text-assign");
    expect(key("seite = 1\nseite == seite + 10")).toBe("fail-text-assign");
    expect(key("seite = 1\nseite + 10 = seite")).toBe("fail-text-assign");
  });
  it("keeps a truth value in a variable and asks it in a condition", () => {
    const text = "frei = not wand_voraus()\nwhile frei:\n    vorwaerts()\n    frei = not wand_voraus()\n";
    const r = parse(text, lab);
    expect("program" in r && print(r.program, "de")).toBe(text);
    expect(r).toMatchObject({
      program: {
        main: [
          { s: "set", value: { e: "not" } },
          { s: "while", cond: { e: "var" } },
        ],
      },
    });
  });
  it("no variable in a task without them", () =>
    expect(parse("x = 3", vocabulary("labyrinth", ["vorwaerts"]))).toMatchObject({
      error: { why: { key: "fail-text-not-here" } },
    }));
  it("only with the blocks of the task", () =>
    expect(parse("x = 1\nx = x + 1", vocabulary("turtle", ["gehe", "setze", "variable"]))).toMatchObject({
      error: { why: { key: "fail-text-not-here" } },
    }));
});

describe("text: subprograms with parameters", () => {
  const t = vocabulary("turtle", [...ALL, "unterprogramm", "parameter"]);
  const key = (src: string, v = t): string => {
    const r = parse(src, v);
    return "error" in r ? r.error.why.key : "none";
  };
  it("names the counters so that they are no parameter", () => {
    const text = "def b(i):\n    for j in range(i):\n        gehe(10)\n\nb(3)\n";
    const r = parse(text, t);
    expect("program" in r && print(r.program, "de")).toBe(text);
  });
  it("reads and prints def and the call, the def first", () => {
    const text =
      "def quadrat(seite):\n    for i in range(4):\n        gehe(seite)\n        drehe_rechts(90)\n\nquadrat(40)\nquadrat(20)\n";
    const r = parse(text, t);
    expect("program" in r && print(r.program, "de")).toBe(text);
    expect(r).toMatchObject({
      program: {
        procs: [{ name: "quadrat", params: ["seite"] }],
        main: [{ s: "call", name: "quadrat" }, { s: "call" }],
      },
    });
  });
  it("names the mistakes", () => {
    expect(key("quadrat()\ndef quadrat():\n    gehe(10)")).toBe("fail-text-def-later");
    expect(key("for i in range(2):\n    def q():\n        gehe(10)")).toBe("fail-text-def-nested");
    expect(key("def gehe():\n    gehe(10)")).toBe("fail-text-def-name");
    expect(key("def q(Seite):\n    gehe(10)")).toBe("fail-text-param-name");
    expect(key("def q(a, a):\n    gehe(a)")).toBe("fail-text-param-name");
    expect(key("def q(a):\n    gehe(a)\nq()")).toBe("fail-text-call-arg");
    expect(key("def q(a, b):\n    gehe(a)\n    gehe(b)\nq(1)")).toBe("fail-text-call-args");
    // a def may call a def further down (Python looks it up when it runs); the main program may not
    expect(key("def a():\n    b()\ndef b():\n    gehe(10)\na()")).toBe("none");
    expect(key("def a():\n    b(1)\ndef b():\n    gehe(10)\na()")).toBe("fail-text-no-args");
    // variables and counters of a def are its own; a variable of the main program is read, not changed
    expect(key("frei = 1 < 2\ndef q(frei):\n    gehe(frei)\nq(3)")).toBe("none");
    expect(key("def a():\n    for i in range(2):\n        gehe(5)\ndef b(i):\n    gehe(i)\nb(3)")).toBe("none");
    expect(key("s = 0\ndef q():\n    s = s + 1\n    gehe(10)\nq()")).toBe("fail-text-def-global");
    expect(key("s = 0\ndef q():\n    s += 1\n    gehe(10)\nq()")).toBe("fail-text-def-global");
    expect(key("def q():\n    s = 1\n    s = s + 1\n    gehe(s)\nq()")).toBe("none");
    expect(key("def q():\n    gehe(seite)\nq()", vocabulary("turtle", ["gehe", "unterprogramm", "parameter"]))).toBe(
      "fail-text-not-param",
    );
    expect(key("def q(a):\n    gehe(a)\nq((2 + 3) * 4)")).toBe("none");
    expect(key("def q():\n    gehe(10)\nq(3)")).toBe("fail-text-no-args");
    expect(key("def q():\n    return")).toBe("fail-text-return");
    expect(key("def q:\n    gehe(10)")).toBe("fail-text-def");
    expect(key("def q(a):\n    gehe(a)\nq(5)", vocabulary("turtle", ["gehe", "unterprogramm"]))).toBe(
      "fail-text-not-here",
    );
    expect(key("def q():\n    gehe(10)", vocabulary("turtle", ["gehe"]))).toBe("fail-text-not-here");
    // a parameter is a variable in its def, also without the block "variable"
    expect(key("def q(a):\n    gehe(a)\nq(5)", vocabulary("turtle", ["gehe", "unterprogramm", "parameter"]))).toBe(
      "none",
    );
    expect(
      key("def q(a):\n    gehe(a)\ngehe(a)", vocabulary("turtle", ["gehe", "unterprogramm", "parameter"])),
    ).not.toBe("none");
  });
});

describe("text: the array and the counter", () => {
  const t = vocabulary("feld", ["feld", "setze", "variable", "rechne", "vergleich", "wiederhole", "wenn"]);
  const key = (src: string, v = t): string => {
    const r = parse(src, v);
    return "error" in r ? r.error.why.key : "none";
  };
  it("reads and prints feld[i], len(feld), feld[i] = … and the counter, and runs them", () => {
    const text =
      "summe = 0\nfor i in range(len(feld)):\n    feld[i] = feld[i] + 1\n    summe = summe + feld[len(feld) - 1 - i]\n";
    const r = parse(text, t);
    expect("program" in r && print(r.program, "de")).toBe(text);
    const w = worldOf("feld", 1);
    if (!("program" in r) || w === undefined) throw new Error("parse");
    const run = runToEnd(r.program, w, { werte: [1, 2, 3] } as never, 100);
    expect(run.status).toBe("done");
    expect(run.vars).toEqual({ i: 2, summe: 8 });
    expect((run.world as { werte: number[] }).werte).toEqual([2, 3, 4]);
  });
  it("feld[i] += x writes the sum", () => {
    const r = parse("feld[0] += 5\n", t);
    expect(r).toMatchObject({ program: { main: [{ s: "setAt", value: { e: "arith", op: "+", a: { e: "index" } } }] } });
  });
  it("names the mistakes", () => {
    expect(key("x = feld\n")).toBe("fail-text-feld-brackets");
    expect(key("x = feld[0\n")).toBe("fail-text-feld-brackets");
    expect(key("x = len(feld\n")).toBe("fail-text-bracket");
    expect(key("x = len(5)\n")).toBe("fail-text-len");
    expect(key("feld(0) = 1\n")).toBe("fail-text-feld-brackets");
    expect(key("for i in range(1, len(feld)):\n    x = i\n")).toBe("fail-text-range-args");
    expect(key("feld[0] = 1 < 2\n")).toBe("fail-text-number-expected");
    expect(key("x = feld[0]\n", vocabulary("labyrinth", ["setze", "variable"]))).toBe("fail-text-not-here");
    // the counter is a number here, and no variable to assign
    expect(key("for i in range(3):\n    i = 2\n")).toBe("fail-text-variable-name");
    expect(key("for i in range(3):\n    x = i\n")).toBe("none");
  });
  it("the runtime stops at a locker that is not there", () => {
    const r = parse("x = feld[5]\n", t);
    const w = worldOf("feld", 1);
    if (!("program" in r) || w === undefined) throw new Error("parse");
    expect(runToEnd(r.program, w, { werte: [1, 2, 3] } as never, 100)).toMatchObject({
      status: "error",
      why: { key: "fail-index-range", params: { index: "5", max: 2 } },
    });
    const put = parse("feld[3] = 1\n", t);
    if (!("program" in put)) throw new Error("parse");
    expect(runToEnd(put.program, w, { werte: [1, 2, 3] } as never, 100)).toMatchObject({
      status: "crashed",
      why: { key: "fail-index-range", params: { index: "3", max: 2 } },
    });
  });
});

describe("subprograms run as in Python", () => {
  const t = vocabulary("turtle", ALL);
  const w = worldOf("turtle", 1);
  const runText = (src: string) => {
    const r = parse(src, t);
    if (!("program" in r) || w === undefined) throw new Error(JSON.stringify(r));
    return runToEnd(r.program, w, { ziel: { main: [] } } as never, 1000);
  };
  it("a variable set in a def is its own, the parameters too", () => {
    const run = runText("seite = 5\ndef q(a):\n    seite = a * 2\n    gehe(seite)\nq(10)\ngehe(seite)\n");
    expect(run.status).toBe("done");
    expect(run.vars).toEqual({ seite: 5 });
  });
  it("a def does not see the variables of the def that called it", () => {
    const run = runText("def a(x):\n    gehe(x)\ndef b(y):\n    a(y)\n    gehe(x)\nb(10)\n");
    expect(run).toMatchObject({ status: "error", why: { key: "fail-unknown-variable" } });
  });
  it("stops a def that calls itself without end", () =>
    expect(runText("def q(a):\n    gehe(1)\n    q(a)\nq(1)\n")).toMatchObject({
      status: "error",
      why: { key: "fail-calls-deep" },
    }));
});

describe("text: each mistake has its message with the line", () => {
  const cases: [string, string, number][] = [
    ["vorwaerts", "fail-text-parens", 1],
    ["for i in range(3)\n    vorwaerts()", "fail-text-colon", 1],
    ["for i in range(3):\nvorwaerts()", "fail-text-no-body", 1],
    ["for i in range(3):\n    vorwaerts()\n  links()", "fail-text-dedent", 3],
    ["vorwaerts()\n    links()", "fail-text-indent", 2],
    ["\tvorwaerts()", "fail-text-tab", 1],
    ["for x in 3:\n    links()", "fail-text-for", 1],
    ["for i in range(0):\n    links()", "fail-text-times", 1],
    ["wand_voraus()", "fail-text-question", 1],
    ["while vorwaerts():\n    links()", "fail-text-not-question", 1],
    ["while am_ziel:\n    links()", "fail-text-parens", 1],
    ["while am_ziel() und wand_voraus():\n    links()", "fail-text-condition", 1],
    ["else:\n    links()", "fail-text-else", 1],
    ["if am_ziel():\n    links()\nelif wand_voraus():\n    rechts()", "fail-text-elif", 3],
    ["springe()", "fail-text-unknown", 1],
    ["links(2)", "fail-text-no-args", 1],
    ["vorwaerts() links()", "fail-text-statement", 1],
    ["for i in range(3):\n    vorwaerts()\n\u00a0   links()", "fail-text-space", 3],
    ["for i in range(03):\n    links()", "fail-text-whole", 1],
    ["for i in range(3): vorwaerts()", "fail-text-same-line", 1],
    ["    vorwaerts()\nlinks()", "fail-text-indent", 1],
    ["For i in range(3):\n    links()", "fail-text-capital", 1],
    ["Vorwaerts()", "fail-text-spelling", 1],
    ["vorwärts()", "fail-text-spelling", 1],
    ["vorwaerts(", "fail-text-bracket", 1],
    ["vorwaerts())", "fail-text-bracket-extra", 1],
    ["vorwaerts(); links()", "fail-text-semicolon", 1],
    ["while True:\n    links()", "fail-text-true", 1],
    ["True", "fail-text-true", 1],
    ["for for in range(3):\n    links()", "fail-text-counter", 1],
    ["for links in range(3):\n    vorwaerts()", "fail-text-counter", 1],
    ["while nicht am_ziel():\n    links()", "fail-text-german", 1],
    ["wiederhole 3 mal:", "fail-text-german", 1],
    ["while not wand voraus():\n    links()", "fail-text-underscore", 1],
  ];
  for (const [text, key, line] of cases)
    it(key, () => {
      const r = parse(text, lab);
      expect("error" in r ? r.error.why.key : "none", text).toBe(key);
      if ("error" in r) expect(r.error.line).toBe(line);
    });
  it("turtle: numbers in their range", () => {
    const t = vocabulary("turtle");
    expect("error" in parse("gehe()", t) && parse("gehe()", t)).toMatchObject({
      error: { why: { key: "fail-text-args" } },
    });
    expect(parse("gehe(500)", t)).toMatchObject({ error: { why: { key: "fail-text-range" } } });
    expect(parse("gehe(5.5)", t)).toMatchObject({ error: { why: { key: "fail-text-number" } } });
    expect(parse("gehe(050)", t)).toMatchObject({ error: { why: { key: "fail-text-number" } } });
    expect(parse("gehe(-50)", t)).toMatchObject({ error: { why: { key: "fail-text-range" } } });
    expect(parse("gehe 50", t)).toMatchObject({ error: { why: { key: "fail-text-number-brackets" } } });
    expect(parse("drehe rechts(60)", t)).toMatchObject({ error: { why: { key: "fail-text-underscore" } } });
    expect(parse("move(50)\nturn_left(90)", t)).toMatchObject({
      program: { main: [{ name: "gehe" }, { name: "drehe-links-um" }] },
    });
  });
  it("only the blocks of the task", () => {
    const few = vocabulary("labyrinth", ["vorwaerts", "links", "wenn-sonst", "wand-voraus"]);
    expect(parse("rechts()", few)).toMatchObject({ error: { why: { key: "fail-text-not-here" } } });
    expect(parse("for i in range(2):\n    links()", few)).toMatchObject({
      error: { why: { key: "fail-text-not-here" } },
    });
    expect(parse("if wand_voraus():\n    links()", few)).toMatchObject({
      error: { why: { key: "fail-text-if-else" } },
    });
  });
  it("names no condition when the task has no if at all", () => {
    const none = vocabulary("labyrinth", ["vorwaerts", "links"]);
    expect(parse("if wand_voraus():\n    links()", none)).toMatchObject({
      error: { why: { key: "fail-text-not-here" } },
    });
  });
  it("gives each statement its line as id, for the mark of the line that ran", () =>
    expect(parse("# Start\n\nfor i in range(2):\n    vorwaerts()  # Schritt", lab)).toMatchObject({
      program: { main: [{ id: "L3", body: [{ id: "L4" }] }] },
    }));
  it("has every message in German and English", () => {
    const keys = cases.map(([, k]) => k);
    for (const k of keys) {
      expect(de, k).toHaveProperty(k);
      expect(en, k).toHaveProperty(k);
    }
  });
});
