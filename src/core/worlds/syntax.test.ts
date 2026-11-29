// The syntax check of the world html: each kind of error with its line, and correct code without error.
import { describe, expect, it } from "vite-plus/test";
import { cssError, htmlError } from "./syntax.ts";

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
    expect(key(htmlError("<!-- offen\n<p>x</p>"))).toEqual(["fail-syntax-html-comment", 1]);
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
