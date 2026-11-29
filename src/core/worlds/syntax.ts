// The syntax check of the world html: browsers forgive errors (an unclosed tag, a missing ";"), so the workshop checks
// the code itself, on the text, and names the line and the reason. HTML: tags not closed or closed in the wrong order,
// a closing tag without its start tag, an unknown tag, a tag without ">", a quote not closed, a comment not closed.
// CSS: a rule without "}" or a "}" too many, a declaration without ":", a missing ";", a comment not closed. It is
// deliberately stricter than HTML itself: learners close every element they open (also <p> and <li>).
import type { Msg } from "../json.ts";

/** Elements a page of grades 7-10 uses; others are reported as unknown (a typo like <h7> or <pp>). */
export const KNOWN = new Set(
  (
    "html head body title meta link style h1 h2 h3 h4 h5 h6 p br hr strong em b i u s small mark sub sup q blockquote " +
    "code pre kbd ul ol li dl dt dd a img figure figcaption div span header footer main nav section article aside " +
    "table caption thead tbody tfoot tr th td label input button textarea select option audio video source abbr time"
  ).split(" "),
);
/** Elements without end tag. */
export const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));

export interface SyntaxError {
  part: "html" | "css";
  line: number;
  why: Msg;
}

const lineAt = (text: string, index: number): number => text.slice(0, index).split("\n").length;

/** The first syntax error of the HTML, or null. */
export function htmlError(text: string): SyntaxError | null {
  const open: { tag: string; line: number }[] = [];
  const err = (index: number, key: string, params: Record<string, string | number> = {}): SyntaxError => {
    const line = lineAt(text, index);
    return { part: "html", line, why: { key, params: { line, ...params } } };
  };
  let i = 0;
  while (i < text.length) {
    const lt = text.indexOf("<", i);
    if (lt < 0) break;
    if (text.startsWith("<!--", lt)) {
      const end = text.indexOf("-->", lt + 4);
      if (end < 0) return err(lt, "fail-syntax-html-comment");
      i = end + 3;
      continue;
    }
    if (/^<!doctype/i.test(text.slice(lt, lt + 9))) {
      const end = text.indexOf(">", lt);
      if (end < 0) return err(lt, "fail-syntax-html-no-gt", { tag: "!DOCTYPE" });
      i = end + 1;
      continue;
    }
    const m = /^<(\/?)([a-zA-Z][a-zA-Z0-9]*)/.exec(text.slice(lt));
    if (m === null) {
      // "<" in the text (a < b) is no tag
      i = lt + 1;
      continue;
    }
    const closing = m[1] === "/";
    const tag = (m[2] ?? "").toLowerCase();
    // the end of the tag: the first ">" outside quotes; a quote not closed before the line ends is an error
    let j = lt + m[0].length;
    let quote: string | null = null;
    let quoteAt = 0;
    for (; j < text.length; j++) {
      const ch = text[j];
      if (quote !== null) {
        if (ch === quote) quote = null;
        else if (ch === "\n" || ch === "<") return err(quoteAt, "fail-syntax-html-quote", { tag });
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        quoteAt = j;
      } else if (ch === ">") break;
      else if (ch === "<") return err(lt, "fail-syntax-html-no-gt", { tag });
    }
    if (quote !== null) return err(quoteAt, "fail-syntax-html-quote", { tag });
    if (j >= text.length) return err(lt, "fail-syntax-html-no-gt", { tag });
    if (!KNOWN.has(tag)) return err(lt, "fail-syntax-html-unknown", { tag });
    const selfClosing = text[j - 1] === "/";
    if (closing) {
      if (VOID.has(tag)) return err(lt, "fail-syntax-html-void-close", { tag });
      const top = open.at(-1);
      if (top === undefined) return err(lt, "fail-syntax-html-stray", { tag });
      // closes a tag that is not open, while another one is: most often a typo in one of the two names
      if (!open.some((o) => o.tag === tag))
        return err(lt, "fail-syntax-html-mismatch", { tag, open: top.tag, openLine: top.line });
      if (top.tag !== tag) return err(lt, "fail-syntax-html-nesting", { tag, open: top.tag, openLine: top.line });
      open.pop();
    } else if (!VOID.has(tag) && !selfClosing) open.push({ tag, line: lineAt(text, lt) });
    // the content of <style> is CSS, not HTML
    if (!closing && tag === "style") {
      const end = text.toLowerCase().indexOf("</style", j);
      i = end < 0 ? text.length : end;
      continue;
    }
    i = j + 1;
  }
  const last = open.at(-1);
  if (last !== undefined) {
    const line = last.line;
    return { part: "html", line, why: { key: "fail-syntax-html-unclosed", params: { line, tag: last.tag } } };
  }
  return null;
}

/** The first syntax error of the CSS, or null. */
export function cssError(source: string): SyntaxError | null {
  const err = (index: number, key: string, params: Record<string, string | number> = {}): SyntaxError => {
    const line = lineAt(source, index);
    return { part: "css", line, why: { key, params: { line, ...params } } };
  };
  // comments become spaces of the same length, so that lines stay where they are
  let text = "";
  for (let i = 0; i < source.length;) {
    if (source.startsWith("/*", i)) {
      const end = source.indexOf("*/", i + 2);
      if (end < 0) return err(i, "fail-syntax-css-comment");
      text += source.slice(i, end + 2).replace(/[^\n]/g, " ");
      i = end + 2;
    } else text += source[i++];
  }
  let depth = 0;
  let ruleAt = 0;
  let declAt = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "{") {
      const selector = text.slice(declAt, i).trim();
      if (depth > 0 && !/^@media/i.test(text.slice(ruleAt).trim())) return err(ruleAt, "fail-syntax-css-unclosed");
      if (selector === "") return err(i, "fail-syntax-css-selector");
      depth++;
      ruleAt = i;
      declAt = i + 1;
    } else if (ch === "}") {
      if (depth === 0) return err(i, "fail-syntax-css-stray");
      const e = declaration(text, declAt, i, err);
      if (e !== null) return e;
      depth--;
      declAt = i + 1;
    } else if (ch === ";" && depth > 0) {
      const e = declaration(text, declAt, i, err);
      if (e !== null) return e;
      declAt = i + 1;
    }
  }
  if (depth > 0) return err(ruleAt, "fail-syntax-css-unclosed");
  if (text.slice(declAt).trim() !== "") return err(declAt + text.slice(declAt).search(/\S/), "fail-syntax-css-brace");
  return null;
}

/** One declaration "property: value" between `from` and `to`; empty is fine (";;" or "{ }"). */
function declaration(
  text: string,
  from: number,
  to: number,
  err: (index: number, key: string, params?: Record<string, string | number>) => SyntaxError,
): SyntaxError | null {
  const raw = text.slice(from, to);
  if (raw.trim() === "") return null;
  const at = from + raw.search(/\S/);
  const colon = raw.indexOf(":");
  if (colon < 0) return err(at, "fail-syntax-css-colon", { decl: raw.trim().slice(0, 40) });
  const property = raw.slice(0, colon).trim();
  if (!/^-?[a-zA-Z][a-zA-Z-]*$/.test(property))
    return err(at, "fail-syntax-css-property", { property: property.slice(0, 40) });
  const value = raw.slice(colon + 1);
  // a second "name:" in the value: the ";" before it is missing
  const next = /\n\s*-?[a-zA-Z][a-zA-Z-]*\s*:/.exec(value);
  if (next !== null) return err(from + colon + 1 + next.index, "fail-syntax-css-semicolon", { property });
  if (value.trim() === "") return err(at, "fail-syntax-css-value", { property });
  return null;
}

/** The first syntax error of both parts, HTML first. */
export const syntaxError = (html: string, css: string): SyntaxError | null => htmlError(html) ?? cssError(css);
