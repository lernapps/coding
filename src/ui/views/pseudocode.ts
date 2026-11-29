// Pseudocode of a program: one line per statement, indented by two spaces per level, keywords in capitals in the
// page's language (WIEDERHOLE … MAL / ENDE WIEDERHOLE; en REPEAT … TIMES / END REPEAT). Pure, for the view and tests.
import type { Program, Stmt } from "../../core/ir.ts";
import type { Words } from "./words.ts";

export interface Line {
  text: string;
  depth: number;
  /** The id of the statement the line belongs to (to mark the one that runs). */
  id?: string;
}

export function pseudocode(program: Program, w: Words): Line[] {
  const out: Line[] = [];
  const push = (text: string, depth: number, id?: string): void => {
    out.push(id === undefined ? { text, depth } : { text, depth, id });
  };
  const body = (stmts: readonly Stmt[], depth: number): void => {
    for (const s of stmts) {
      switch (s.s) {
        case "repeat":
          push(w.t("kw-repeat", { n: w.expr(s.times) }), depth, s.id);
          body(s.body, depth + 1);
          push(w.t("kw-end-repeat"), depth);
          break;
        case "while":
          push(w.t("kw-while", { cond: w.expr(s.cond, false) }), depth, s.id);
          body(s.body, depth + 1);
          push(w.t("kw-end-while"), depth);
          break;
        case "if":
          push(w.t("kw-if", { cond: w.expr(s.cond, false) }), depth, s.id);
          body(s.then, depth + 1);
          if (s.else !== undefined) {
            push(w.t("kw-else"), depth);
            body(s.else, depth + 1);
          }
          push(w.t("kw-end-if"), depth);
          break;
        default:
          push(w.stmt(s), depth, s.id);
      }
    }
  };
  for (const p of program.procs ?? []) {
    push(w.t("kw-command", { name: p.name, params: p.params.join(", ") }), 0);
    body(p.body, 1);
    push(w.t("kw-end-command"), 0);
  }
  body(program.main, 0);
  return out;
}
