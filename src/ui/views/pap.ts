// The layout of a flowchart (Programmablaufplan, DIN 66001) from the IR, top to bottom: start and end as rounded boxes
// (terminal), a statement as a box, a call as a box with double side lines (predefined process), a decision as a
// diamond with "ja"/"nein" on its exits, a counting loop between two loop-limit symbols ("wiederhole n mal" … "Ende"),
// a while loop as a decision whose "ja" goes into the body and back up, "nein" past it. Pure, like the structogram.
import type { Program, Stmt } from "../../core/ir.ts";
import type { Words } from "./words.ts";

const CHAR = 7.2;
const BOX_H = 34;
const GAP = 22;
const DIAMOND_H = 54;
const SIDE = 30;

export type Node =
  | {
      k: "terminal" | "process" | "call" | "limit-start" | "limit-end";
      cx: number;
      y: number;
      w: number;
      h: number;
      text: string;
      id?: string;
    }
  | { k: "decision"; cx: number; y: number; w: number; h: number; text: string; id?: string };
export interface Edge {
  points: [number, number][];
  label?: string;
  /** Whether the edge ends in an arrow head. */
  arrow: boolean;
}
export interface Flow {
  title?: string;
  width: number;
  height: number;
  nodes: Node[];
  edges: Edge[];
}

const boxWidth = (s: string): number => Math.max(90, s.length * CHAR + 24);

/** The width a sequence needs. */
function need(stmts: readonly Stmt[], w: Words): number {
  let max = 100;
  for (const s of stmts) {
    switch (s.s) {
      case "if": {
        const branches = need(s.then, w) + need(s.else ?? [], w) + GAP;
        max = Math.max(max, boxWidth(w.expr(s.cond)) + 40, branches);
        break;
      }
      case "while":
        max = Math.max(max, boxWidth(w.expr(s.cond)) + 40 + 2 * SIDE, need(s.body, w) + 2 * SIDE);
        break;
      case "repeat":
        max = Math.max(
          max,
          boxWidth(w.stmt(s)) + 2 * SIDE,
          boxWidth(w.t("view-loop-end")) + 2 * SIDE,
          need(s.body, w) + 2 * SIDE,
        );
        break;
      default:
        max = Math.max(max, boxWidth(w.stmt(s)));
    }
  }
  return max;
}

/** The edge that ends at (x, y) ends without an arrow head: the path goes on as a line (back up, or to a join). */
function open(f: Flow, x: number, y: number): void {
  const e = f.edges.findLast((d) => d.points.at(-1)?.[0] === x && d.points.at(-1)?.[1] === y);
  if (e !== undefined) e.arrow = false;
}

/** Lays out a sequence centred at cx from y; returns the y where its last edge ends. */
function lay(stmts: readonly Stmt[], cx: number, y: number, f: Flow, w: Words): number {
  for (const s of stmts) {
    const id = s.id === undefined ? {} : { id: s.id };
    switch (s.s) {
      case "if": {
        const text = w.expr(s.cond);
        const dw = boxWidth(text) + 40;
        f.nodes.push({ k: "decision", cx, y, w: dw, h: DIAMOND_H, text, ...id });
        const lw = need(s.then, w);
        const rw = need(s.else ?? [], w);
        const total = lw + rw + GAP;
        const lx = cx - total / 2 + lw / 2;
        const rx = cx + total / 2 - rw / 2;
        const top = y + DIAMOND_H + GAP;
        const mid = y + DIAMOND_H / 2;
        f.edges.push({
          points: [
            [cx - dw / 2, mid],
            [lx, mid],
            [lx, top],
          ],
          label: w.t("view-yes"),
          arrow: s.then.length > 0,
        });
        f.edges.push({
          points: [
            [cx + dw / 2, mid],
            [rx, mid],
            [rx, top],
          ],
          label: w.t("view-no"),
          arrow: (s.else ?? []).length > 0,
        });
        const l = s.then.length === 0 ? top : lay(s.then, lx, top, f, w);
        const r = (s.else ?? []).length === 0 ? top : lay(s.else ?? [], rx, top, f, w);
        open(f, lx, l);
        open(f, rx, r);
        // both paths meet at a join point above the next symbol, and one arrow leads into it
        const end = Math.max(l, r) + GAP / 2;
        f.edges.push({
          points: [
            [lx, l],
            [lx, end],
            [cx, end],
          ],
          arrow: false,
        });
        f.edges.push({
          points: [
            [rx, r],
            [rx, end],
            [cx, end],
          ],
          arrow: false,
        });
        f.edges.push({
          points: [
            [cx, end],
            [cx, end + GAP / 2],
          ],
          arrow: true,
        });
        y = end + GAP / 2;
        break;
      }
      case "while": {
        const text = w.expr(s.cond);
        const dw = boxWidth(text) + 40;
        const entry = y;
        f.nodes.push({ k: "decision", cx, y, w: dw, h: DIAMOND_H, text, ...id });
        const top = y + DIAMOND_H + GAP;
        f.edges.push({
          points: [
            [cx, y + DIAMOND_H],
            [cx, top],
          ],
          label: w.t("view-yes"),
          arrow: s.body.length > 0,
        });
        const end = s.body.length === 0 ? top : lay(s.body, cx, top, f, w);
        open(f, cx, end);
        const half = Math.max(dw, need(s.body, w)) / 2;
        // back to the decision on the left, "nein" out on the right and down past the body
        f.edges.push({
          points: [
            [cx, end],
            [cx, end + GAP / 2],
            [cx - half - SIDE / 2, end + GAP / 2],
            [cx - half - SIDE / 2, entry - GAP / 2],
            [cx, entry - GAP / 2],
            [cx, entry],
          ],
          arrow: true,
        });
        // an arrow head halfway up the way back, so that it reads as a way and not as a frame
        const back = cx - half - SIDE / 2;
        const midway = (end + entry) / 2;
        f.edges.push({
          points: [
            [back, midway + 6],
            [back, midway - 6],
          ],
          arrow: true,
        });
        const out = end + GAP;
        f.edges.push({
          points: [
            [cx + dw / 2, entry + DIAMOND_H / 2],
            [cx + half + SIDE / 2, entry + DIAMOND_H / 2],
            [cx + half + SIDE / 2, out],
            [cx, out],
          ],
          label: w.t("view-no"),
          arrow: false,
        });
        // "nein" meets the path at a join point above the next symbol
        f.edges.push({
          points: [
            [cx, out],
            [cx, out + GAP / 2],
          ],
          arrow: true,
        });
        y = out + GAP / 2;
        break;
      }
      case "repeat": {
        const text = w.stmt(s);
        const close = w.t("view-loop-end");
        // both limit symbols as wide as the wider text, so that they read as a pair
        const lw = Math.max(boxWidth(text), boxWidth(close));
        f.nodes.push({ k: "limit-start", cx, y, w: lw, h: BOX_H, text, ...id });
        f.edges.push({
          points: [
            [cx, y + BOX_H],
            [cx, y + BOX_H + GAP],
          ],
          arrow: true,
        });
        const end = s.body.length === 0 ? y + BOX_H + GAP : lay(s.body, cx, y + BOX_H + GAP, f, w);
        f.nodes.push({ k: "limit-end", cx, y: end, w: lw, h: BOX_H, text: close });
        f.edges.push({
          points: [
            [cx, end + BOX_H],
            [cx, end + BOX_H + GAP],
          ],
          arrow: true,
        });
        y = end + BOX_H + GAP;
        break;
      }
      default: {
        const text = w.stmt(s);
        f.nodes.push({ k: s.s === "call" ? "call" : "process", cx, y, w: boxWidth(text), h: BOX_H, text, ...id });
        f.edges.push({
          points: [
            [cx, y + BOX_H],
            [cx, y + BOX_H + GAP],
          ],
          arrow: true,
        });
        y += BOX_H + GAP;
      }
    }
  }
  return y;
}

export function pap(program: Program, w: Words): Flow[] {
  const parts = [
    ...(program.procs ?? []).map((p) => ({ name: `${p.name}(${p.params.join(", ")})`, body: p.body, proc: true })),
    { name: w.t("view-start"), body: program.main, proc: false },
  ];
  return parts.map(({ name, body, proc }) => {
    const width = need(body, w) + 2 * SIDE + 20;
    const cx = width / 2;
    const f: Flow = { width, height: 0, nodes: [], edges: [], ...(proc ? { title: name } : {}) };
    f.nodes.push({ k: "terminal", cx, y: 10, w: boxWidth(name), h: BOX_H, text: name });
    f.edges.push({
      points: [
        [cx, 10 + BOX_H],
        [cx, 10 + BOX_H + GAP],
      ],
      arrow: true,
    });
    const end = lay(body, cx, 10 + BOX_H + GAP, f, w);
    f.nodes.push({ k: "terminal", cx, y: end, w: boxWidth(w.t("view-end")), h: BOX_H, text: w.t("view-end") });
    f.height = end + BOX_H + 10;
    return f;
  });
}
