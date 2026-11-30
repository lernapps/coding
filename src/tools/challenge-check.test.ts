// The published check script: it is the build of src/tools/challenge-check.ts as it is now, and it accepts every
// built-in challenge with its model solution and rejects a wrong solution.
/// <reference types="node" />
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { sourceHash } from "../../scripts/check-script-source.ts";
import { BUILT_IN, HTML_SOLUTIONS, SOLUTIONS } from "../data/index.ts";

const SCRIPT = "public/tools/challenge-check.v1.mjs";
const dir = mkdtempSync(join(tmpdir(), "challenge-check-"));
const run = (...args: string[]) => spawnSync("node", [SCRIPT, ...args], { encoding: "utf8" });

describe("check script", () => {
  it("is the build of its sources as they are (else: npm run build:check-script)", () => {
    expect(readFileSync(SCRIPT, "utf8").split("\n")[0]).toBe(`// source: ${sourceHash()}`);
  });
  for (const [id, challenge] of Object.entries(BUILT_IN))
    it(`accepts ${id} with its model solution`, () => {
      writeFileSync(join(dir, `${id}.json`), JSON.stringify(challenge));
      // A prediction has no model program: its program is given.
      const solution = SOLUTIONS[id] ?? HTML_SOLUTIONS[id];
      if (solution !== undefined) writeFileSync(join(dir, `${id}-loesung.json`), JSON.stringify(solution));
      const result = run(join(dir, `${id}.json`), ...(solution === undefined ? [] : [join(dir, `${id}-loesung.json`)]));
      expect(result.status, result.stdout).toBe(0);
      expect(result.stdout).toContain("https://lernapps.net/coding/app/?c=");
    });
  it("reads a solution as Python text, and names the line of a mistake in it", () => {
    writeFileSync(join(dir, "text-1.json"), JSON.stringify(BUILT_IN["text-1"]));
    writeFileSync(
      join(dir, "treppe.py"),
      "for i in range(3):\n    forward()\n    left()\n    forward()\n    right()\n",
    );
    expect(run(join(dir, "text-1.json"), join(dir, "treppe.py")).status).toBe(0);
    writeFileSync(join(dir, "kaputt.py"), "for i in range(3)\n    vorwaerts()\n");
    const result = run(join(dir, "text-1.json"), join(dir, "kaputt.py"));
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("Zeile 1");
  });
  it("checks a solution of the world html (code and DOM) and names what the page lacks", () => {
    writeFileSync(join(dir, "html-3.json"), JSON.stringify(BUILT_IN["html-3"]));
    const model = HTML_SOLUTIONS["html-3"];
    const empty = { tag: "body", attrs: {}, text: "", style: {}, children: [] };
    writeFileSync(join(dir, "html-leer.json"), JSON.stringify({ ...model, doms: model?.doms.map(() => empty) }));
    const result = run(join(dir, "html-3.json"), join(dir, "html-leer.json"));
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("html-leer.json");
    writeFileSync(join(dir, "html-form.json"), JSON.stringify({ html: "x" }));
    expect(run(join(dir, "html-3.json"), join(dir, "html-form.json")).stdout).toContain("{ html, css, doms }");
  });
  it("rejects a wrong solution and names the test case", () => {
    writeFileSync(join(dir, "leer.json"), JSON.stringify({ main: [{ s: "cmd", name: "links", args: [] }] }));
    const result = run(join(dir, "labyrinth-1.json"), join(dir, "leer.json"));
    expect(result.status).toBe(1);
    expect(result.stdout).toContain("Feld (2|2)");
  });
});
