// The words of the views (program as text, pseudocode, structogram, flowchart): every statement and expression of the
// IR in the words of its block, so that all views and the blocks say the same. Conditions lose the "?" of their block
// in the diagrams and the pseudocode ("solange Wand voraus" in a box reads better than "solange Wand voraus?").
import type { Expr, Stmt } from "../../core/ir.ts";
import { texts, type Key } from "../texts.ts";

export interface Words {
  /** A command, a loop header, a condition … as text. */
  stmt: (s: Stmt) => string;
  expr: (e: Expr | undefined, question?: boolean) => string;
  /** A message of the views (keywords, "ja"/"nein"). */
  t: (key: Key, params?: Record<string, string | number>) => string;
}

export function words(lang: string): Words {
  const { t } = texts(lang);
  const has = (key: string): boolean => t(key as Key) !== key;
  const block = (id: string, value = ""): string =>
    has(`block-${id}`) ? t(`block-${id}` as Key).replace("%1", value) : value === "" ? id : `${id} ${value}`;
  const expr = (e: Expr | undefined, question = true): string => {
    if (e === undefined) return "?";
    switch (e.e) {
      case "num":
        return String(e.value);
      case "var":
        return e.name;
      case "sense": {
        const text = block(e.name);
        return question ? text : text.replace(/\?$/, "");
      }
      case "index":
        return `feld[${expr(e.i)}]`;
      case "len":
        return "len(feld)";
      case "not":
        return block("nicht", expr(e.a, question));
      case "and":
      case "or":
        return `${expr(e.a, question)} ${t(`view-${e.e}` as Key)} ${expr(e.b, question)}`;
      case "cmp":
        return `${expr(e.a)} ${e.op === "!=" ? "≠" : e.op === "<=" ? "≤" : e.op === ">=" ? "≥" : e.op} ${expr(e.b)}`;
      case "arith":
        return `${expr(e.a)} ${e.op === "*" ? "·" : e.op === "/" ? ":" : e.op} ${expr(e.b)}`;
      default:
        return "?";
    }
  };
  const stmt = (s: Stmt): string => {
    switch (s.s) {
      case "cmd":
        return block(s.name, expr(s.args[0]));
      case "repeat":
        return block("wiederhole", expr(s.times));
      case "while":
        return t("view-while", { cond: expr(s.cond, false) });
      case "if":
        return expr(s.cond);
      case "set":
        return `${s.name} ← ${expr(s.value)}`;
      case "call":
        return `${s.name}(${s.args.map((a) => expr(a)).join(", ")})`;
      case "setAt":
        return `feld[${expr(s.i)}] ← ${expr(s.value)}`;
      default:
        return "?";
    }
  };
  return { stmt, expr, t };
}
