// World html (spike): selectors and colours on a snapshot of the preview, and the model solution of html-1 as the DOM a
// browser computes for it.
import { describe, expect, it } from "vite-plus/test";
import { BUILT_IN, HTML_SOLUTIONS } from "../../data/index.ts";
import { start, step } from "../index.ts";
import type { Json } from "../json.ts";
import { normal, parse, select, type Node } from "./html.ts";

const el = (
  tag: string,
  attrs: Record<string, string> = {},
  style: Record<string, string> = {},
  children: Node[] = [],
  text = "",
): Node => ({
  tag,
  attrs,
  text,
  style,
  children,
});
const BLUE = { color: "rgb(0, 0, 255)", "font-weight": "700" };
/** What the browser computes for the model solution of html-1. */
const solved = el("body", {}, {}, [
  el("h1", {}, BLUE, [], "Mein Lieblingstier"),
  el("p", {}, { color: "rgb(0, 0, 0)", "font-weight": "400" }, [], "Katzen schlafen viel."),
  el("p", { class: "wichtig" }, { color: "rgb(0, 0, 0)", "font-weight": "700" }, [], "Und sie schnurren."),
]);

describe("world html", () => {
  it("normalises colours and weights", () => {
    expect(normal("blue")).toBe(normal("rgb(0, 0, 255)"));
    expect(normal("#00f")).toBe(normal("#0000ff"));
    expect(normal("bold")).toBe(normal("700"));
    expect(normal("800")).toBe("bold");
    expect(normal("400")).toBe("normal");
    expect(normal("rgba(0, 0, 0, 0)")).toBe("transparent");
  });
  it("parses and matches simple selectors", () => {
    expect(parse("ul li.neu")).toHaveLength(2);
    expect(parse("a:hover")).toBeNull();
    expect(select(solved, "p")).toHaveLength(2);
    expect(select(solved, "p.wichtig")).toHaveLength(1);
    expect(select(solved, "body p")).toHaveLength(0); // the root is body itself
  });
  it("runs in the core: code, then a check of the preview", () => {
    let s = start(1, "html-1");
    expect(s.code?.html).toContain("Pfannkuchen");
    s = step(s, { kind: "action", name: "code", value: { html: "<h1>x</h1>", css: "h1 { }" } });
    // html-1 lets learners change only the HTML
    expect(s.code).toEqual({ html: "<h1>x</h1>", css: "" });
    expect(step(s, { kind: "action", name: "pruefen", value: { tag: 1 } })).toBe(s);
  });
  for (const id of Object.keys(BUILT_IN).filter((k) => BUILT_IN[k]?.world.type === "html"))
    it(`${id}: the model solution passes, the start code does not`, () => {
      const model = HTML_SOLUTIONS[id];
      expect(model).toBeDefined();
      if (model === undefined) return;
      const begin = start(1, id);
      const solved = step(step(begin, { kind: "action", name: "code", value: { html: model.html, css: model.css } }), {
        kind: "action",
        name: "pruefen",
        value: model.doms as unknown as Json,
      });
      expect(solved.verdict).toEqual({ ok: true, test: 1 });
      const empty = { tag: "body", attrs: {}, text: "", style: {}, children: [] };
      const first = step(begin, {
        kind: "action",
        name: "pruefen",
        value: model.doms.map(() => empty) as unknown as Json,
      });
      expect(first.verdict?.ok).toBe(false);
    });
});
