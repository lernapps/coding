// The syntax check of the world html: each kind of error with its line, and correct code without error.
import { describe, expect, it } from "vite-plus/test";
import { cssError, htmlError, syntaxError } from "./syntax.ts";

const key = (e: ReturnType<typeof htmlError>): [string, number] | null => (e === null ? null : [e.why.key, e.line]);

describe("HTML syntax", () => {
  it("accepts correct code, void elements, comments, a doctype and < in text", () => {
    expect(
      htmlError(
        '<!DOCTYPE html>\n<h1>Hi</h1>\n<!-- x -->\n<p>a < b<br><img src="a.svg" alt="A"></p>\n<p class=\'x\'>y</p>',
      ),
    ).toBeNull();
  });
  it("names a tag that is not closed, with its line", () => {
    expect(key(htmlError("<h1>Hi</h1>\n<p>Text\n"))).toEqual(["fail-syntax-html-unclosed", 2]);
  });
  it("names wrong nesting and the open tag", () => {
    const e = htmlError("<p>\n<strong>fett</p></strong>");
    expect(e?.why).toEqual({
      key: "fail-syntax-html-nesting",
      params: { line: 2, tag: "p", open: "strong", openLine: 2 },
    });
  });
  it("names a closing tag without start, an unknown tag, a missing > and a missing quote", () => {
    expect(key(htmlError("<p>x</p></div>"))).toEqual(["fail-syntax-html-stray", 1]);
    expect(key(htmlError("<h1>Hi</h2>"))).toEqual(["fail-syntax-html-mismatch", 1]);
    expect(key(htmlError("<h7>x</h7>"))).toEqual(["fail-syntax-html-unknown", 1]);
    expect(key(htmlError("<p\n<b>x</b>"))).toEqual(["fail-syntax-html-no-gt", 1]);
    expect(key(htmlError('<a href="x.html>Link</a>\n<p>y</p>'))).toEqual(["fail-syntax-html-quote", 1]);
    expect(key(htmlError("<img src='a.svg'></img>"))).toEqual(["fail-syntax-html-void-close", 1]);
    // an attribute in the end tag
    expect(key(htmlError('<p><a href="x">Link</a href="x"></p>'))).toEqual(["fail-syntax-html-end-attr", 1]);
    expect(key(htmlError("<p>Text</p >"))).toBeNull();
    expect(key(htmlError("<p>Text</ p>"))).not.toEqual(["fail-syntax-html-end-attr", 1]);
    expect(key(htmlError("<!-- offen\n<p>x</p>"))).toEqual(["fail-syntax-html-comment", 1]);
  });
});

describe("HTML syntax, found by the reviews", () => {
  it("accepts several quoted attributes, boolean attributes and self-closing void elements", () => {
    expect(
      htmlError(
        '<img src="kiko.svg" alt="K">\n<a href="x" title="a > b">y</a>\n<input type="checkbox" checked>\n<br/><img src="a" />',
      ),
    ).toBeNull();
  });
  it("names an unquoted value, a missing =, a backslash, <p/> and misplaced elements", () => {
    expect(key(htmlError("<p><a href=https://lernapps.net/>x</a></p>"))).toEqual(["fail-syntax-html-unquoted", 1]);
    expect(key(htmlError('<a href"x">y</a>'))).toEqual(["fail-syntax-html-equals", 1]);
    expect(key(htmlError("<p>x<\\p>"))).toEqual(["fail-syntax-html-backslash", 1]);
    expect(key(htmlError("<p/>"))).toEqual(["fail-syntax-html-self-closing", 1]);
    expect(key(htmlError("<p>Kiko kann:\n<ul><li>x</li></ul></p>"))).toEqual(["fail-syntax-html-in-p", 2]);
    expect(key(htmlError("<li>x</li>"))).toEqual(["fail-syntax-html-li", 1]);
    expect(key(htmlError('<a href="a"><a href="b">x</a></a>'))).toEqual(["fail-syntax-html-a-in-a", 1]);
  });
});

describe("CSS syntax, found by the reviews", () => {
  it("accepts @media, strings with ; and {, data URLs and custom properties", () => {
    expect(cssError("@media (max-width: 600px) {\n  p { color: red; }\n}\n")).toBeNull();
    expect(
      cssError(
        'p::after { content: "a;b{"; }\n.x { background: url("data:image/svg+xml;utf8,<svg/>"); --farbe: red; }',
      ),
    ).toBeNull();
  });
  it("names a missing ; on one line, a ; outside a rule, a typo in a property, a colour and a unit", () => {
    expect(key(cssError("p { color: red font-size: 18px; }"))).toEqual(["fail-syntax-css-semicolon", 1]);
    expect(key(cssError("p { color: red; };"))).toEqual(["fail-syntax-css-stray-semicolon", 1]);
    expect(key(cssError("p { colour: red; }"))).toEqual(["fail-syntax-css-unknown-property", 1]);
    expect(key(cssError("p { color: grün; }"))).toEqual(["fail-syntax-css-colour", 1]);
    expect(key(cssError("p { font-size: 18; }"))).toEqual(["fail-syntax-css-unit", 1]);
  });
});

describe("CSS syntax", () => {
  it("accepts correct rules, comments and empty declarations", () => {
    expect(cssError("h1 {\n  color: red;\n}\n/* x */\np { font-size: 2em }\n.a, #b { }\n")).toBeNull();
  });
  it("names a missing semicolon at the line of the value", () => {
    expect(key(cssError("h1 {\n  color: red\n  font-size: 2em;\n}"))).toEqual(["fail-syntax-css-semicolon", 2]);
  });
  it("names a missing colon, a missing } and a } too many", () => {
    expect(key(cssError("h1 {\n  color red;\n}"))).toEqual(["fail-syntax-css-colon", 2]);
    expect(key(cssError("h1 {\n  color: red;\n\np { color: blue; }"))).toEqual(["fail-syntax-css-unclosed", 1]);
    expect(key(cssError("h1 { color: red; }\n}"))).toEqual(["fail-syntax-css-stray", 2]);
    expect(key(cssError("h1 color: red;"))).toEqual(["fail-syntax-css-brace", 1]);
    expect(key(cssError("h1 {\n  color: ;\n}"))).toEqual(["fail-syntax-css-value", 2]);
    expect(key(cssError("/* offen\nh1 { }"))).toEqual(["fail-syntax-css-comment", 1]);
  });
});

describe("document mode", () => {
  const doc = (head: string, body: string, before = "<!DOCTYPE html>\n"): string =>
    `${before}<html lang="de">\n<head>\n${head}\n</head>\n<body>\n${body}\n</body>\n</html>\n`;
  const key = (text: string): string | undefined => syntaxError(text, "", true)?.why.key;
  it("accepts a whole document, with comments, meta and style in the head", () =>
    expect(
      key(
        `<!-- Start -->\n${doc('<meta charset="utf-8">\n<title>T</title>\n<style>p > b { color: red; }</style>', "<h1>A</h1>")}`,
      ),
    ).toBeUndefined());
  it("names each part of the frame that is missing or out of place", () => {
    expect(key("<h1>A</h1>")).toBe("fail-syntax-doc-doctype");
    expect(key("<!DOCTYPE html>\n<h1>A</h1>")).toBe("fail-syntax-doc-html");
    expect(key('<!DOCTYPE html>\n<html lang="de">\n<body>\n<h1>A</h1>\n</body>\n</html>')).toBe("fail-syntax-doc-head");
    expect(key('<!DOCTYPE html>\n<html lang="de">\n<head><title>T</title></head>\n</html>')).toBe(
      "fail-syntax-doc-body",
    );
    expect(key(doc("<title>T</title>\n<h1>A</h1>", "<p>x</p>"))).toBe("fail-syntax-doc-in-head");
    expect(key(doc("<title>T</title>", "<title>U</title>"))).toBe("fail-syntax-doc-in-body");
    expect(key(doc("", "<p>x</p>"))).toBe("fail-syntax-doc-title");
    expect(key(doc("<title>T</title><title>U</title>", "<p>x</p>"))).toBe("fail-syntax-doc-title-twice");
    expect(key(doc("Schulfest\n<title>T</title>", "<p>x</p>"))).toBe("fail-syntax-doc-text-head");
    expect(key('<!DOCTYPE html>\n<html lang="de">\n<title>T</title>\n<body><p>x</p></body>\n</html>')).toBe(
      "fail-syntax-doc-head",
    );
    expect(key(doc("<title>T</title>", "<p>x</p>").replace("</head>", "</head>\nHallo"))).toBe("fail-syntax-doc-text");
    expect(key(`${doc("<title>T</title>", "<p>x</p>")}<p>y</p>`)).toBe("fail-syntax-doc-after");
    expect(key(doc("<title>T</title>", "<p>x</p>").replace("</head>", "</head>\n<p>z</p>"))).toBe(
      "fail-syntax-doc-outside",
    );
  });
  it("names the line of the second title and of a missing one", () => {
    expect(syntaxError(doc("<title>T</title>\n<title>U</title>", "<p>x</p>"), "", true)?.line).toBe(5);
    expect(syntaxError(doc("", "<p>x</p>"), "", true)?.line).toBe(3);
  });
  it("reads no tags in the title or the CSS, and allows > in quoted values", () =>
    expect(
      key(doc("<title>a > c</title>\n<style>p > b { color: red; }</style>", '<img src="a.svg" alt="3 > 2">')),
    ).toBeUndefined());
  it("does not ask for a frame outside the document mode", () => expect(syntaxError("<h1>A</h1>", "")).toBeNull());
});
