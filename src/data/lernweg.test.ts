import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { start } from "../core/index.ts";
import { BUILT_IN, ROUTES, routeTitle } from "./index.ts";
import { ALL_CHAPTERS, CHAPTERS, firstOpen, ORDER, OVERVIEW, placeOf, SIDE, whereNext } from "./lernweg.ts";

describe("the learning path", () => {
  it("has every task of the collection exactly once", () => {
    expect([...ORDER].sort()).toEqual(Object.keys(BUILT_IN).sort());
    expect(new Set(ORDER).size).toBe(ORDER.length);
  });
  it("puts the overview first among the routes, then the tasks in the order of the path", () => {
    expect(ROUTES).toEqual([OVERVIEW, ...ORDER]);
  });
  it("names the advised chapter before each chapter, and it comes earlier in the path", () => {
    CHAPTERS.forEach((c, i) => {
      if (c.after === null) return;
      const before = CHAPTERS.findIndex((x) => x.id === c.after);
      expect(before, `${c.id} after ${c.after}`).toBeGreaterThanOrEqual(0);
      expect(before).toBeLessThan(i);
    });
    expect(CHAPTERS.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
  it("gives every chapter tasks of at least one stage, and every task its words in both languages", () => {
    for (const c of ALL_CHAPTERS) {
      expect(c.tasks.length, c.id).toBeGreaterThan(0);
      for (const t of c.tasks) {
        expect(t.practises.de.length, t.id).toBeGreaterThan(5);
        expect(t.practises.en.length, t.id).toBeGreaterThan(5);
        expect(BUILT_IN[t.id]?.title.de, t.id).toBeTruthy();
      }
    }
  });
  it("orders a chapter stage by stage and says where a task stands", () => {
    expect(placeOf("variable-2")).toMatchObject({ index: 3, count: 5, next: "tabelle-2" });
    expect(placeOf("variable-3")).toMatchObject({ index: 5, count: 5, next: "testen-1" });
    expect(placeOf("nonsense")).toBeNull();
  });
  it("lets the path end at its last task, and the side path at its own", () => {
    expect(placeOf("feld-4")?.next).toBeNull();
    expect(placeOf("html-9")?.next).toBeNull();
    expect(placeOf("html-1")?.next).toBe("html-2");
  });
  it("tells where to go on: the first open task of the first chapter that is not done", () => {
    const done = new Set(["labyrinth-1", "turtle-1"]);
    expect(whereNext((id) => done.has(id))).toMatchObject({ id: "labyrinth-2" });
    expect(whereNext((id) => ORDER.includes(id) && !SIDE.tasks.some((t) => t.id === id))).toMatchObject({
      id: "html-1",
    });
    expect(whereNext(() => true)).toBeNull();
    expect(firstOpen(CHAPTERS[0] ?? SIDE, () => true)).toBeNull();
  });
  it("is what the core opens for the route lernweg and for a route it does not know", () => {
    expect(start(1, OVERVIEW)).toMatchObject({ overview: true, challenge: null });
    expect(start(1, "gibt-es-nicht")).toMatchObject({ overview: true, challenge: null });
    expect(start(1, "feld-1")).toMatchObject({ overview: false, challenge: { id: "feld-1" } });
  });
  it("has its routes in src/app.yaml in the same order and with the titles of the path", () => {
    const yaml = readFileSync("src/app.yaml", "utf8");
    const found = [
      ...yaml.matchAll(/  - id: ([a-z0-9-]+)\n    title:\s*\{\s*de: "([^"]+)",\s*en: "([^"]+)",?\s*\}/g),
    ].map((m) => ({
      id: m[1],
      de: m[2],
      en: m[3],
    }));
    const wanted = ROUTES.map((id) => ({ id, de: routeTitle(id, "de"), en: routeTitle(id, "en") }));
    expect(found.filter((r) => r.id !== "autoren")).toEqual(wanted);
  });
});
