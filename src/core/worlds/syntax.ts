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
    "table caption thead tbody tfoot tr th td label input button textarea select option audio video source abbr time " +
    "wbr col colgroup area map details summary del ins cite dfn var samp"
  ).split(" "),
);
/** Elements without end tag. */
export const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));

/** Elements that may not stand inside a paragraph <p>. */
const BLOCKS = new Set(
  "p div ul ol li h1 h2 h3 h4 h5 h6 table blockquote pre header footer main nav section article aside figure hr dl".split(
    " ",
  ),
);

/** The first error among the attributes of a tag (the text between its name and ">"), or null. */
function attributeError(inner: string): { key: string; name: string } | null {
  const re = /\s*([^\s"'=<>/]+)(\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?|\s*(["'])/gy;
  let m: RegExpExecArray | null;
  let last = "";
  while (re.lastIndex < inner.length && (m = re.exec(inner)) !== null) {
    if (m[4] !== undefined) return { key: "fail-syntax-html-equals", name: last || "?" };
    last = (m[1] ?? "").toLowerCase();
    const value = m[3];
    if (value !== undefined && !/^["']/.test(value)) return { key: "fail-syntax-html-unquoted", name: last };
    if (m[0] === "") break;
  }
  return null;
}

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
    // "<\p>": an end tag written with a backslash
    if (/^<\\[a-zA-Z]/.test(text.slice(lt, lt + 3))) return err(lt, "fail-syntax-html-backslash");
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
    if (!KNOWN.has(tag)) return err(lt, "fail-syntax-html-unknown", { tag, shown: closing ? `</${tag}>` : `<${tag}>` });
    // an end tag has no attributes (</a href="…"> is a parse error of the WHATWG standard: end-tag-with-attributes)
    if (
      closing &&
      text
        .slice(lt + m[0].length, j)
        .replace(/\/\s*$/, "")
        .trim() !== ""
    )
      return err(lt, "fail-syntax-html-end-attr", { tag });
    // the attributes, one after the other: name, or name="value"; a value without quotation marks (href=x) is valid
    // HTML, but here every value is quoted; a quote right after the name lacks its "="
    const attr = attributeError(text.slice(lt + m[0].length, j).replace(/\/\s*$/, ""));
    if (attr !== null) return err(lt, attr.key, { tag, name: attr.name });
    // "<br/>" and "<img … />" end themselves; "/" right after a value is part of the value
    const selfClosing = text[j - 1] === "/" && /[\s"'a-zA-Z0-9]/.test(text[j - 2] ?? "");
    if (selfClosing && !closing && !VOID.has(tag)) return err(lt, "fail-syntax-html-self-closing", { tag });
    if (closing) {
      if (VOID.has(tag)) return err(lt, "fail-syntax-html-void-close", { tag });
      const top = open.at(-1);
      if (top === undefined) return err(lt, "fail-syntax-html-stray", { tag });
      // closes a tag that is not open, while another one is: most often a typo in one of the two names
      if (!open.some((o) => o.tag === tag))
        return err(lt, "fail-syntax-html-mismatch", { tag, open: top.tag, openLine: top.line });
      if (top.tag !== tag) return err(lt, "fail-syntax-html-nesting", { tag, open: top.tag, openLine: top.line });
      open.pop();
    } else {
      // what may not stand where it stands (the browser moves it and the page is not what the code says)
      const top = open.at(-1);
      if (top?.tag === "p" && BLOCKS.has(tag)) return err(lt, "fail-syntax-html-in-p", { tag, openLine: top.line });
      if (tag === "li" && top?.tag !== "ul" && top?.tag !== "ol") return err(lt, "fail-syntax-html-li");
      if (tag === "a" && open.some((o) => o.tag === "a")) return err(lt, "fail-syntax-html-a-in-a");
      if (!VOID.has(tag) && !selfClosing) open.push({ tag, line: lineAt(text, lt) });
    }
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
  // the blocks open now: a rule (with declarations) or @media (with rules); strings and brackets are skipped
  const blocks: { kind: "rule" | "media"; at: number }[] = [];
  let declAt = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' || ch === "'") {
      const end = text.indexOf(ch, i + 1);
      if (end < 0 || text.slice(i, end).includes("\n")) return err(i, "fail-syntax-css-quote");
      i = end;
    } else if (ch === "(") {
      const end = text.indexOf(")", i + 1);
      if (end < 0) return err(i, "fail-syntax-css-bracket");
      i = end;
    } else if (ch === "{") {
      const top = blocks.at(-1);
      if (top?.kind === "rule") return err(top.at, "fail-syntax-css-unclosed");
      const selector = text.slice(declAt, i).trim();
      if (selector === "") return err(i, "fail-syntax-css-selector");
      const at = declAt + text.slice(declAt, i).search(/\S/);
      blocks.push({ kind: /^@media/i.test(selector) ? "media" : "rule", at });
      declAt = i + 1;
    } else if (ch === "}") {
      const top = blocks.pop();
      if (top === undefined) return err(i, "fail-syntax-css-stray");
      if (top.kind === "rule") {
        const e = declaration(text, declAt, i, err);
        if (e !== null) return e;
      } else if (text.slice(declAt, i).trim() !== "")
        return err(declAt + text.slice(declAt, i).search(/\S/), "fail-syntax-css-brace");
      declAt = i + 1;
    } else if (ch === ";") {
      if (blocks.at(-1)?.kind !== "rule") {
        // "p { … };" or "h1;" outside a rule
        if (text.slice(declAt, i).trim() === "") return err(i, "fail-syntax-css-stray-semicolon");
        return err(declAt + text.slice(declAt, i).search(/\S/), "fail-syntax-css-brace");
      }
      const e = declaration(text, declAt, i, err);
      if (e !== null) return e;
      declAt = i + 1;
    }
  }
  const open = blocks.at(-1);
  if (open !== undefined) return err(open.at, "fail-syntax-css-unclosed");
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
  if (!/^(--|-)?[a-zA-Z][a-zA-Z0-9-]*$/.test(property))
    return err(at, "fail-syntax-css-property", { property: property.slice(0, 40) });
  const value = raw.slice(colon + 1);
  // a second "name:" in the value (strings and brackets aside): the ";" before it is missing
  const plain = value.replace(/"[^"]*"|'[^']*'|\([^)]*\)/g, (q) => " ".repeat(q.length));
  const next = /\s-?[a-zA-Z][a-zA-Z-]*\s*:/.exec(plain);
  // reported at the end of the value that lacks it (on its line, not on the line of the next property)
  if (next !== null)
    return err(from + colon + 1 + plain.slice(0, next.index).trimEnd().length, "fail-syntax-css-semicolon", {
      property,
    });
  if (value.trim() === "") return err(at, "fail-syntax-css-value", { property });
  const name = property.toLowerCase();
  if (!name.startsWith("-") && !PROPERTIES.has(name)) return err(at, "fail-syntax-css-unknown-property", { property });
  const v = value
    .trim()
    .replace(/\s*!important$/i, "")
    .toLowerCase();
  // a colour: a name CSS knows, #rgb/#rrggbb, rgb()/hsl(); a typo ("yelow") or a German word ("grün") is none
  if (COLOUR_PROPERTIES.has(name)) {
    const word = v.split(/\s+/).find((w) => /^[a-zäöüß]+$/.test(w) && !COLOURS.has(w) && !KEYWORDS.has(w));
    if (word !== undefined) return err(at, "fail-syntax-css-colour", { property, value: word });
  }
  // a length: a number needs its unit (18px), except 0
  if (LENGTH_PROPERTIES.has(name) && /(^|\s)[1-9][0-9]*(\.[0-9]+)?(\s|$)/.test(v))
    return err(at, "fail-syntax-css-unit", { property, value: v });
  return null;
}

/** CSS properties a page of grades 7-10 uses; an unknown one is a typo ("colour", "align"). */
const PROPERTIES = new Set(
  (
    "color background background-color background-image font font-size font-weight font-style font-family " +
    "line-height letter-spacing text-align text-decoration text-decoration-line text-transform text-indent " +
    "border border-top border-right border-bottom border-left border-color border-width border-style " +
    "border-radius width height max-width min-width max-height min-height margin margin-top margin-right " +
    "margin-bottom margin-left padding padding-top padding-right padding-bottom padding-left display " +
    "list-style list-style-type float clear position top right bottom left z-index overflow opacity " +
    "vertical-align white-space box-shadow text-shadow outline cursor gap flex flex-direction " +
    "justify-content align-items flex-wrap grid-template-columns grid-template-areas grid-area box-sizing visibility " +
    "content src transition transform"
  ).split(" "),
);
const COLOUR_PROPERTIES = new Set(["color", "background-color", "border-color"]);
const LENGTH_PROPERTIES = new Set([
  "font-size",
  "width",
  "height",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "border-width",
  "border-radius",
  "letter-spacing",
]);
const KEYWORDS = new Set(["transparent", "currentcolor", "inherit", "initial", "unset"]);
/** The colour names of CSS. */
const COLOURS = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood " +
    "cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod " +
    "darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon " +
    "darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray " +
    "dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green " +
    "greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon " +
    "lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon " +
    "lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta " +
    "maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen " +
    "mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive " +
    "olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru " +
    "pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen " +
    "seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato " +
    "turquoise violet wheat white whitesmoke yellow yellowgreen"
  ).split(" "),
);

/** What may stand in <head> (of the tags this workshop knows); everything else belongs into <body>. */
const HEAD = new Set(["title", "meta", "style"]);

/**
 * In the document mode, after `htmlError` found none: the frame of a whole document. First <!DOCTYPE html>, then
 * <html> around everything, in it <head> and then <body> and nothing else, the title and the meta data in <head>, the
 * content in <body>. Browsers add what is missing on their own, so only the text shows it.
 */
export function documentError(text: string): SyntaxError | null {
  const err = (index: number, key: string, params: Record<string, string | number> = {}): SyntaxError => {
    const line = lineAt(text, Math.max(0, index));
    return { part: "html", line, why: { key, params: { line, ...params } } };
  };
  // the text without comments and without the content of <style> and <title> (each replaced by spaces, so that the
  // lines stay); the content of <title> is kept as one letter, so that an empty title still counts as text there
  const blank = (c: string): string => c.replace(/[^\n]/g, " ");
  const plain = text
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style)/gi, (_, a: string, b: string, c: string) => a + blank(b) + c)
    .replace(/(<title\b[^>]*>)([\s\S]*?)(<\/title)/gi, (_, a: string, b: string, c: string) => a + blank(b) + c);
  const first = plain.search(/\S/);
  if (first < 0 || !/^<!doctype\s+html\s*>/i.test(plain.slice(first))) return err(first, "fail-syntax-doc-doctype");
  // a tag: its name, then attributes whose quoted values may hold ">"
  const tags = [...plain.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)(?:[^>"']|"[^"]*"|'[^']*')*>/g)];
  const afterDoctype = plain.indexOf(">", first) + 1;
  const htmlTag = tags[0];
  if (htmlTag === undefined || htmlTag[2]?.toLowerCase() !== "html" || htmlTag[1] === "/")
    return err(htmlTag?.index ?? afterDoctype, "fail-syntax-doc-html");
  // nothing but white space between doctype and <html>, and after </html>
  if (/\S/.test(plain.slice(afterDoctype, htmlTag.index))) return err(afterDoctype, "fail-syntax-doc-html");
  const closeAt = tags.findLastIndex((t) => t[1] === "/" && t[2]?.toLowerCase() === "html");
  const close = tags[closeAt];
  if (close === undefined) return err(tags.at(-1)?.index ?? text.length, "fail-syntax-doc-html-end");
  if (/\S/.test(plain.slice((close.index ?? 0) + close[0].length)))
    return err(close.index ?? 0, "fail-syntax-doc-after");
  // the children of <html>: <head>, then <body>; text or other tags there are out of place
  let depth = 0;
  let part: "" | "head" | "body" = "";
  let headAt = htmlTag.index ?? 0;
  let seenBody = false;
  let titles = 0;
  let last = (htmlTag.index ?? 0) + htmlTag[0].length;
  const textBetween = (to: number): number | null => {
    const i = plain.slice(last, to).search(/\S/);
    return i < 0 ? null : last + i;
  };
  for (const t of tags.slice(1, closeAt)) {
    const at = t.index ?? 0;
    const tag = (t[2] ?? "").toLowerCase();
    const closing = t[1] === "/";
    const loose = textBetween(at);
    if (loose !== null && depth === 0) return err(loose, "fail-syntax-doc-text");
    // text right in <head> (the browser ends the head there)
    if (loose !== null && depth === 1 && part === "head") return err(loose, "fail-syntax-doc-text-head");
    last = at + t[0].length;
    if (tag === "html") return err(at, "fail-syntax-doc-html-twice");
    if (depth === 0 && !closing) {
      if (tag === "head" && part === "") [part, headAt] = ["head", at];
      else if (tag === "body" && !seenBody) {
        if (part === "") return err(at, "fail-syntax-doc-head");
        [part, seenBody] = ["body", true];
      } else if (tag === "head" || tag === "body") return err(at, "fail-syntax-doc-twice", { tag });
      // a title or meta data before any <head>: the head is missing (it does not belong into <body>)
      else if (HEAD.has(tag) && part === "") return err(at, "fail-syntax-doc-head");
      else return err(at, "fail-syntax-doc-outside", { tag });
    } else if (depth === 1 && !closing) {
      if (part === "head" && !HEAD.has(tag)) return err(at, "fail-syntax-doc-in-head", { tag });
      if (part === "body" && (tag === "title" || tag === "meta")) return err(at, "fail-syntax-doc-in-body", { tag });
    }
    if (tag === "title" && !closing && ++titles > 1) return err(at, "fail-syntax-doc-title-twice");
    if (!VOID.has(tag) && !/\/\s*>$/.test(t[0])) depth += closing ? -1 : 1;
  }
  const loose = textBetween(close.index ?? 0);
  if (loose !== null && depth === 0) return err(loose, "fail-syntax-doc-text");
  if (part === "") return err(htmlTag.index ?? 0, "fail-syntax-doc-head");
  if (!seenBody) return err(close.index ?? 0, "fail-syntax-doc-body");
  if (titles === 0) return err(headAt, "fail-syntax-doc-title");
  return null;
}

/** The first syntax error of both parts, HTML first; in the document mode the frame of the document too. */
export const syntaxError = (html: string, css: string, dokument = false): SyntaxError | null =>
  htmlError(html) ?? (dokument ? documentError(html) : null) ?? cssError(css);
