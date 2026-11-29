// The layout of a structogram (Nassi-Shneiderman, DIN 66261) from the IR: statements as boxes, a loop as a box whose
// body stands to the right of a bar (head-controlled: the condition on top), a selection as a box with two triangles
// (condition in the middle, "ja" left, "nein" right) above two columns, a call as a box with double side lines.
// Pure: it returns shapes in a coordinate system the SVG scales; widths are estimated from the length of the texts.
import type { Program, Stmt } from "../../core/ir.ts";
import type { Words } from "./words.ts";

export const LINE = 30;
const INDENT = 22;
const CHAR = 7.2;
const PAD = 10;

export type Shape =
  | { k: "box"; x: number; y: number; w: number; h: number; id?: string }
  | { k: "line"; x1: number; y1: number; x2: number; y2: number }
  | { k: "text"; x: number; y: number; text: string; anchor: "start" | "middle" | "end"; small?: boolean };

export interface Diagram {
  title?: string;
  width: number;
  height: number;
  shapes: Shape[];
}

const textWidth = (s: string): number => s.length * CHAR + 2 * PAD;

function need(stmts: readonly Stmt[], w: Words): number {
  let max = 60;
  for (const s of stmts) {
    switch (s.s) {
      case "repeat":
      case "while":
        max = Math.max(max, textWidth(w.stmt(s)), INDENT + need(s.body, w));
        break;
      case "if":
        // the condition stands between the diagonals of the triangle: about 60 % of the width at its height
        max = Math.max(max, textWidth(w.expr(s.cond)) / 0.6, 2 * Math.max(need(s.then, w), need(s.else ?? [], w)));
        break;
      default:
        max = Math.max(max, textWidth(w.stmt(s)) + (s.s === "call" ? 12 : 0));
    }
  }
  return max;
}

function lay(stmts: readonly Stmt[], x: number, y: number, width: number, out: Shape[], w: Words): number {
  if (stmts.length === 0) {
    out.push(
      { k: "box", x, y, w: width, h: LINE },
      { k: "text", x: x + width / 2, y: y + 20, text: "∅", anchor: "middle" },
    );
    return y + LINE;
  }
  for (const s of stmts) {
    const id = s.id === undefined ? {} : { id: s.id };
    switch (s.s) {
      case "repeat":
      case "while": {
        const end = lay(s.body, x + INDENT, y + LINE, width - INDENT, out, w);
        out.unshift({ k: "box", x, y, w: width, h: end - y, ...id });
        out.push({ k: "text", x: x + PAD, y: y + 20, text: w.stmt(s), anchor: "start" });
        y = end;
        break;
      }
      case "if": {
        const head = 2 * LINE;
        const half = width / 2;
        const left = lay(s.then, x, y + head, half, out, w);
        const right = lay(s.else ?? [], x + half, y + head, width - half, out, w);
        const end = Math.max(left, right);
        // the shorter column is filled up to the same height
        if (left < end) out.push({ k: "box", x, y: left, w: half, h: end - left });
        if (right < end) out.push({ k: "box", x: x + half, y: right, w: width - half, h: end - right });
        out.push(
          { k: "box", x, y, w: width, h: head, ...id },
          { k: "line", x1: x, y1: y, x2: x + half, y2: y + head },
          { k: "line", x1: x + width, y1: y, x2: x + half, y2: y + head },
          { k: "text", x: x + half, y: y + 22, text: w.expr(s.cond), anchor: "middle" },
          { k: "text", x: x + 6, y: y + head - 8, text: w.t("view-yes"), anchor: "start", small: true },
          { k: "text", x: x + width - 6, y: y + head - 8, text: w.t("view-no"), anchor: "end", small: true },
        );
        y = end;
        break;
      }
      case "call":
        out.push(
          { k: "box", x, y, w: width, h: LINE, ...id },
          { k: "line", x1: x + 6, y1: y, x2: x + 6, y2: y + LINE },
          { k: "line", x1: x + width - 6, y1: y, x2: x + width - 6, y2: y + LINE },
          { k: "text", x: x + PAD + 6, y: y + 20, text: w.stmt(s), anchor: "start" },
        );
        y += LINE;
        break;
      default:
        out.push(
          { k: "box", x, y, w: width, h: LINE, ...id },
          { k: "text", x: x + PAD, y: y + 20, text: w.stmt(s), anchor: "start" },
        );
        y += LINE;
    }
  }
  return y;
}

/** One diagram per procedure (titled with its head) and one for the main program. */
export function struktogramm(program: Program, w: Words): Diagram[] {
  const parts: { title?: string; body: readonly Stmt[] }[] = [
    ...(program.procs ?? []).map((p) => ({
      title: w.t("kw-command", { name: p.name, params: p.params.join(", ") }),
      body: p.body,
    })),
    { body: program.main },
  ];
  return parts.map(({ title, body }) => {
    const width = Math.max(need(body, w), title === undefined ? 0 : textWidth(title));
    const shapes: Shape[] = [];
    const height = lay(body, 1, 1, width, shapes, w) + 1;
    return { ...(title === undefined ? {} : { title }), width: width + 2, height, shapes };
  });
}
