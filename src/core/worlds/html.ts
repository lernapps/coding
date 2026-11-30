// World "html", version 1 (spike): learners write HTML and CSS as text; the UI renders them in a sandboxed preview
// (no scripts, no network) and sends the core a snapshot of its DOM: elements with attributes, their own text and some
// computed styles. The check "dom-passt" compares the snapshot with the challenge's expectations (`erwartet`): by
// structure and computed style, never by comparing the text of the code. The core stays without DOM: selectors and
// colours are matched here, on the snapshot.
import { isObject, type Problem } from "../json.ts";
import type { Verdict, World } from "./types.ts";

/** One element of the preview, as the UI read it. Styles are computed ("rgb(255, 0, 0)", "32px"). */
export interface Node {
  tag: string;
  attrs: Record<string, string>;
  /** The element's own text (its text nodes, trimmed, joined by a space). */
  text: string;
  style: Record<string, string>;
  children: Node[];
}
/** What a challenge expects: elements a selector finds, how many, and their text, attributes or styles. */
export interface Expectation {
  selektor: string;
  /** At least so many elements (default 1); 0 means: none. */
  anzahl?: number;
  text?: string;
  attribut?: Record<string, string>;
  stil?: Record<string, string>;
  /** What the learner reads when this expectation is not met, in plain words; else a generic message names the selector. */
  meldung?: { de: string; en?: string };
}
export interface HtmlConfig {
  /** The code the learner starts with. */
  html: string;
  css: string;
  erwartet: Expectation[];
  /** The page as it should look (a target picture beside the preview), e.g. in a repair task; its code is not shown. */
  ziel?: { html: string; css: string };
  /** What learners may change: both (default), only the HTML, or only the CSS (then hidden test pages can try it). */
  bearbeiten?: "beides" | "html" | "css";
  /**
   * The document mode: the HTML is a whole document (<!DOCTYPE html>, <html lang>, <head> with <title>, <body>); the
   * syntax check checks its frame, the DOM starts at <html>, so that "html", "head title" and "body h1" can be expected.
   */
  dokument?: boolean;
}
export interface HtmlState {
  /** The DOM of the last preview the learner checked; null before. */
  dom: Node | null;
}

/** The computed styles the UI reads: what tasks of grades 7-8 ask for. */
export const STYLES = [
  "color",
  "background-color",
  "font-size",
  "font-weight",
  "font-style",
  "text-align",
  "text-decoration-line",
  "display",
  "border-top-style",
  "border-top-width",
  "border-top-color",
  "width",
  "margin-top",
  "padding-top",
] as const;
export const MAX_CODE = 4000;

/** Colours by name (CSS basic and a few more learners use), as rgb. */
const NAMES: Record<string, string> = {
  black: "0,0,0",
  white: "255,255,255",
  red: "255,0,0",
  green: "0,128,0",
  lime: "0,255,0",
  blue: "0,0,255",
  yellow: "255,255,0",
  orange: "255,165,0",
  purple: "128,0,128",
  pink: "255,192,203",
  gray: "128,128,128",
  grey: "128,128,128",
  brown: "165,42,42",
  navy: "0,0,128",
  teal: "0,128,128",
  silver: "192,192,192",
  maroon: "128,0,0",
  darkred: "139,0,0",
  darkgreen: "0,100,0",
  lightblue: "173,216,230",
  lightyellow: "255,255,224",
  lightgreen: "144,238,144",
  olive: "128,128,0",
  aqua: "0,255,255",
  fuchsia: "255,0,255",
};

/** A colour as "r,g,b", from a name, #rgb, #rrggbb or rgb()/rgba(); else the value as it is. */
export function normal(value: string): string {
  const v = value.trim().toLowerCase();
  if (v in NAMES) return NAMES[v] ?? v;
  // font weights: bold is 600 and more, normal less (800 is bold too)
  if (v === "bold" || v === "bolder" || (/^[1-9]00$/.test(v) && Number(v) >= 600)) return "bold";
  if (v === "normal" || v === "lighter" || /^[1-9]00$/.test(v)) return "normal";
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(v)?.[1];
  if (hex !== undefined) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)).join(",");
  }
  if (v === "transparent" || /^rgba\([^)]*[\s,/]0(\.0*)?\)$/.test(v)) return "transparent";
  const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/.exec(v);
  if (rgb !== null) return `${rgb[1]},${rgb[2]},${rgb[3]}`;
  return v.replace(/\s+/g, " ");
}

/** One compound of a selector: tag, #id, .classes. */
interface Compound {
  /** :nth-child(n): the n-th child of its parent, from 1. */
  nth?: number;
  tag?: string;
  id?: string;
  classes: string[];
}
const COMPOUND = /^([a-z][a-z0-9]*|\*)?((?:[#.][a-z_-][a-z0-9_-]*)*)(?::nth-child\((\d+)\))?$/i;
/** A selector of compounds joined by spaces (descendant); null when it uses anything else. */
export function parse(selector: string): Compound[] | null {
  const parts = selector.trim().split(/\s+/);
  const out: Compound[] = [];
  for (const part of parts) {
    const m = COMPOUND.exec(part);
    if (m === null || part === "") return null;
    const rest = m[2] ?? "";
    const id = /#([a-z_-][a-z0-9_-]*)/i.exec(rest)?.[1];
    const classes = [...rest.matchAll(/\.([a-z_-][a-z0-9_-]*)/gi)].map((c) => c[1] ?? "");
    out.push({
      ...(m[1] && m[1] !== "*" ? { tag: m[1].toLowerCase() } : {}),
      ...(id ? { id } : {}),
      ...(m[3] ? { nth: Number(m[3]) } : {}),
      classes,
    });
  }
  return out;
}

const fits = (n: Node, c: Compound, index: number): boolean =>
  (c.nth === undefined || c.nth === index) &&
  (c.tag === undefined || n.tag === c.tag) &&
  (c.id === undefined || n.attrs["id"] === c.id) &&
  c.classes.every((k) => (n.attrs["class"] ?? "").split(/\s+/).includes(k));

/** The elements of the tree a selector finds, in document order. */
export function select(root: Node, selector: string): Node[] {
  const compounds = parse(selector);
  if (compounds === null || compounds.length === 0) return [];
  const found: Node[] = [];
  // path: the ancestors with their place among their siblings (from 1)
  const walk = (n: Node, index: number, path: [Node, number][]): void => {
    const last = compounds[compounds.length - 1];
    if (last !== undefined && fits(n, last, index)) {
      // the other compounds, from right to left, each on an ancestor
      let i = compounds.length - 2;
      for (let a = path.length - 1; a >= 0 && i >= 0; a--) {
        const c = compounds[i];
        const anc = path[a];
        if (c !== undefined && anc !== undefined && fits(anc[0], c, anc[1])) i--;
      }
      if (i < 0) found.push(n);
    }
    n.children.forEach((child, k) => walk(child, k + 1, [...path, [n, index]]));
  };
  root.children.forEach((child, k) => walk(child, k + 1, []));
  return found;
}

/** The first expectation the DOM does not meet, as a message for the learner. */
export function check(dom: Node, erwartet: readonly Expectation[]): Verdict {
  for (const e of erwartet) {
    const v = meets(dom, e);
    if (!v.ok)
      return e.meldung === undefined
        ? v
        : { ok: false, why: { key: "fail-html-hint", params: { de: e.meldung.de, en: e.meldung.en ?? e.meldung.de } } };
  }
  return { ok: true };
}

/** A link with or without "/" at the end of the address is the same link. */
const same = (name: string, have: string | undefined, want: string): boolean => {
  const h = (have ?? "").trim();
  if (name === "href") return h.replace(/\/$/, "") === want.replace(/\/$/, "");
  // "./kiko.svg" is "kiko.svg"
  if (name === "src") return h.replace(/^\.\//, "") === want.replace(/^\.\//, "");
  return have === want;
};
/** The text of an element with the text of its children (<h1><em>Kiko</em></h1> says "Kiko"). */
const deepText = (n: Node): string => [n.text, ...n.children.map(deepText)].filter((t) => t.trim() !== "").join(" ");

/** Whether the DOM meets one expectation; if not, why (naming the selector). */
function meets(dom: Node, e: Expectation): Verdict {
  {
    const nodes = select(dom, e.selektor);
    const want = e.anzahl ?? 1;
    if (want === 0) {
      return nodes.length > 0
        ? { ok: false, why: { key: "fail-html-none", params: { selektor: e.selektor } } }
        : { ok: true };
    }
    if (nodes.length < want)
      return {
        ok: false,
        why: { key: "fail-html-count", params: { selektor: e.selektor, want, found: nodes.length } },
      };
    for (const n of nodes) {
      // "*": some text, whatever it says
      const said = deepText(n).replace(/\s+/g, " ").trim();
      if (e.text !== undefined && (e.text === "*" ? said === "" : said !== e.text.trim()))
        return { ok: false, why: { key: "fail-html-text", params: { selektor: e.selektor, text: e.text } } };
      for (const [name, value] of Object.entries(e.attribut ?? {}))
        // "*": the attribute is there and not empty (an alt text, whatever it says)
        if (value === "*" ? (n.attrs[name] ?? "").trim() === "" : !same(name, n.attrs[name], value))
          return {
            ok: false,
            why: {
              key: value === "*" ? "fail-html-attr-any" : "fail-html-attr",
              params: { selektor: e.selektor, name, value },
            },
          };
      for (const [prop, value] of Object.entries(e.stil ?? {}))
        if (normal(n.style[prop] ?? "") !== normal(value))
          return {
            ok: false,
            why: { key: "fail-html-style", params: { selektor: e.selektor, prop, value, found: n.style[prop] ?? "" } },
          };
    }
  }
  return { ok: true };
}

/** The vocabulary of a challenge's toolbox: elements and properties it names (a reference, not blocks). */
export const ELEMENTS = ["h1", "h2", "h3", "p", "strong", "em", "ul", "ol", "li", "a", "img", "div", "span"];
export const PROPERTIES = STYLES.map((s) => s.replace(/-top/, "")).filter((v, i, a) => a.indexOf(v) === i);

export const html: World<HtmlConfig, HtmlState> = {
  id: "html",
  version: 1,
  configProblems(config: unknown, path: string): Problem[] {
    if (!isObject(config)) return [{ path, key: "problem-config" }];
    const p: Problem[] = [];
    for (const key of Object.keys(config))
      if (!["html", "css", "erwartet", "bearbeiten", "ziel", "dokument"].includes(key))
        p.push({ path: `${path}.${key}`, key: "problem-unknown-field" });
    for (const key of ["html", "css"])
      if (typeof config[key] !== "string" || (config[key] as string).length > MAX_CODE)
        p.push({ path: `${path}.${key}`, key: "problem-html-code", params: { max: MAX_CODE } });
    const ziel = config["ziel"];
    if (
      ziel !== undefined &&
      !(
        isObject(ziel) &&
        Object.keys(ziel).every((k) => k === "html" || k === "css") &&
        typeof ziel["html"] === "string" &&
        typeof ziel["css"] === "string" &&
        ziel["html"].length <= MAX_CODE &&
        ziel["css"].length <= MAX_CODE
      )
    )
      p.push({ path: `${path}.ziel`, key: "problem-html-target" });
    if (config["bearbeiten"] !== undefined && !["beides", "html", "css"].includes(config["bearbeiten"] as string))
      p.push({ path: `${path}.bearbeiten`, key: "problem-html-edit" });
    // hidden test pages are pieces of a body: they do not go with whole documents
    if (
      config["dokument"] !== undefined &&
      (typeof config["dokument"] !== "boolean" || (config["dokument"] && config["bearbeiten"] === "css"))
    )
      p.push({ path: `${path}.dokument`, key: "problem-html-document" });
    const erwartet = config["erwartet"];
    if (!Array.isArray(erwartet) || erwartet.length < 1 || erwartet.length > 20)
      p.push({ path: `${path}.erwartet`, key: "problem-html-expect" });
    else
      erwartet.forEach((e: unknown, i: number) => {
        if (!isObject(e) || typeof e["selektor"] !== "string" || parse(e["selektor"]) === null)
          p.push({ path: `${path}.erwartet[${i}].selektor`, key: "problem-html-selector" });
      });
    return p;
  },
  // Elements and properties are the toolbox's words; they take no arguments and are no commands of a run.
  commands: Object.fromEntries([...ELEMENTS, ...PROPERTIES].map((w) => [w, 0])),
  sensors: {},
  checks: {
    // Checked on the code by the core (worlds/syntax.ts) before the DOM; here only so that challenges may name it.
    "syntax-ok": (): Verdict => ({ ok: true }),
    "dom-passt": (s, c): Verdict =>
      s.dom === null ? { ok: false, why: { key: "fail-html-unchecked" } } : check(s.dom, c.erwartet),
  },
  start: () => ({ dom: null }),
  command: (s) => s,
  sense: () => false,
  describe: (s) => ({ key: "describe-html", params: { elements: s.dom === null ? 0 : count(s.dom) - 1 } }),
};

const count = (n: Node): number => 1 + n.children.reduce((sum, c) => sum + count(c), 0);

/** A snapshot of the preview from the UI: a tree of elements; null when it is not one. */
export function domOf(value: unknown, depth = 0): Node | null {
  if (depth > 200 || typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  const str = (x: unknown): x is string => typeof x === "string";
  const record = (x: unknown): Record<string, string> | null =>
    typeof x === "object" && x !== null && !Array.isArray(x) && Object.values(x).every(str)
      ? (x as Record<string, string>)
      : null;
  const attrs = record(v["attrs"]);
  const style = record(v["style"]);
  if (!str(v["tag"]) || !str(v["text"]) || attrs === null || style === null || !Array.isArray(v["children"]))
    return null;
  const children = v["children"].map((ch) => domOf(ch, depth + 1));
  if (children.some((ch) => ch === null)) return null;
  return { tag: v["tag"], text: v["text"], attrs, style, children: children as Node[] };
}
