// The built-in collection (way B): one challenge per route of src/app.yaml, in its order, and the model solutions
// and model predictions (only for the playthroughs and tests, never sent to a learner).
import { ORDER, OVERVIEW, placeOf } from "./lernweg.ts";
import type { Challenge } from "../core/challenge.ts";
import type { Program } from "../core/ir.ts";
import type { Prediction } from "../core/prediction.ts";
import type { Node } from "../core/worlds/html.ts";
import l1 from "./challenges/labyrinth-1.json" with { type: "json" };
import l2 from "./challenges/labyrinth-2.json" with { type: "json" };
import l3 from "./challenges/labyrinth-3.json" with { type: "json" };
import l4 from "./challenges/labyrinth-4.json" with { type: "json" };
import l5 from "./challenges/labyrinth-5.json" with { type: "json" };
import t1 from "./challenges/turtle-1.json" with { type: "json" };
import t2 from "./challenges/turtle-2.json" with { type: "json" };
import t3 from "./challenges/turtle-3.json" with { type: "json" };
import h1 from "./challenges/html-1.json" with { type: "json" };
import h2 from "./challenges/html-2.json" with { type: "json" };
import h3 from "./challenges/html-3.json" with { type: "json" };
import h4 from "./challenges/html-4.json" with { type: "json" };
import h5 from "./challenges/html-5.json" with { type: "json" };
import h6 from "./challenges/html-6.json" with { type: "json" };
import h7 from "./challenges/html-7.json" with { type: "json" };
import h8 from "./challenges/html-8.json" with { type: "json" };
import h9 from "./challenges/html-9.json" with { type: "json" };
import v1 from "./challenges/vorhersage-1.json" with { type: "json" };
import v2 from "./challenges/vorhersage-2.json" with { type: "json" };
import v3 from "./challenges/vorhersage-3.json" with { type: "json" };
import nsd1 from "./challenges/struktogramm-1.json" with { type: "json" };
import nsd2 from "./challenges/struktogramm-2.json" with { type: "json" };
import pap1 from "./challenges/pap-1.json" with { type: "json" };
import pap2 from "./challenges/pap-2.json" with { type: "json" };
import pseudo1 from "./challenges/pseudocode-1.json" with { type: "json" };
import pseudo2 from "./challenges/pseudocode-2.json" with { type: "json" };
import translate1 from "./challenges/ueberfuehren-1.json" with { type: "json" };
import translate2 from "./challenges/ueberfuehren-2.json" with { type: "json" };
import nsd1_s from "./solutions/struktogramm-1.json" with { type: "json" };
import nsd2_s from "./solutions/struktogramm-2.json" with { type: "json" };
import pap1_s from "./solutions/pap-1.json" with { type: "json" };
import pap2_s from "./solutions/pap-2.json" with { type: "json" };
import pseudo1_s from "./solutions/pseudocode-1.json" with { type: "json" };
import pseudo2_s from "./solutions/pseudocode-2.json" with { type: "json" };
import translate1_s from "./solutions/ueberfuehren-1.json" with { type: "json" };
import translate2_s from "./solutions/ueberfuehren-2.json" with { type: "json" };
import txt1 from "./challenges/text-1.json" with { type: "json" };
import txt2 from "./challenges/text-2.json" with { type: "json" };
import chg1 from "./challenges/aendern-1.json" with { type: "json" };
import chg2 from "./challenges/aendern-2.json" with { type: "json" };
import translate3 from "./challenges/ueberfuehren-3.json" with { type: "json" };
import txt1S from "./solutions/text-1.json" with { type: "json" };
import txt2S from "./solutions/text-2.json" with { type: "json" };
import chg1S from "./solutions/aendern-1.json" with { type: "json" };
import chg2S from "./solutions/aendern-2.json" with { type: "json" };
import translate3S from "./solutions/ueberfuehren-3.json" with { type: "json" };
import var1 from "./challenges/variable-1.json" with { type: "json" };
import var2 from "./challenges/variable-2.json" with { type: "json" };
import var1S from "./solutions/variable-1.json" with { type: "json" };
import var2S from "./solutions/variable-2.json" with { type: "json" };
import var3 from "./challenges/variable-3.json" with { type: "json" };
import var3S from "./solutions/variable-3.json" with { type: "json" };
import tab1 from "./challenges/tabelle-1.json" with { type: "json" };
import tab2 from "./challenges/tabelle-2.json" with { type: "json" };
import tab1S from "./solutions/tabelle-1.json" with { type: "json" };
import tab2S from "./solutions/tabelle-2.json" with { type: "json" };
import sub1 from "./challenges/unterprogramm-1.json" with { type: "json" };
import par1 from "./challenges/parameter-1.json" with { type: "json" };
import par2 from "./challenges/parameter-2.json" with { type: "json" };
import sub1S from "./solutions/unterprogramm-1.json" with { type: "json" };
import par1S from "./solutions/parameter-1.json" with { type: "json" };
import par2S from "./solutions/parameter-2.json" with { type: "json" };
import feld1 from "./challenges/feld-1.json" with { type: "json" };
import feld1S from "./solutions/feld-1.json" with { type: "json" };
import feld2 from "./challenges/feld-2.json" with { type: "json" };
import feld2S from "./solutions/feld-2.json" with { type: "json" };
import feld3 from "./challenges/feld-3.json" with { type: "json" };
import feld3S from "./solutions/feld-3.json" with { type: "json" };
import feld4 from "./challenges/feld-4.json" with { type: "json" };
import feld4S from "./solutions/feld-4.json" with { type: "json" };
import test1 from "./challenges/testen-1.json" with { type: "json" };
import test2 from "./challenges/testen-2.json" with { type: "json" };
import s1 from "./solutions/labyrinth-1.json" with { type: "json" };
import s2 from "./solutions/labyrinth-2.json" with { type: "json" };
import s3 from "./solutions/labyrinth-3.json" with { type: "json" };
import s4 from "./solutions/labyrinth-4.json" with { type: "json" };
import s5 from "./solutions/labyrinth-5.json" with { type: "json" };
import u1 from "./solutions/turtle-1.json" with { type: "json" };
import u2 from "./solutions/turtle-2.json" with { type: "json" };
import u3 from "./solutions/turtle-3.json" with { type: "json" };
import w1 from "./solutions/html-1.json" with { type: "json" };
import w2 from "./solutions/html-2.json" with { type: "json" };
import w3 from "./solutions/html-3.json" with { type: "json" };
import w4 from "./solutions/html-4.json" with { type: "json" };
import w5 from "./solutions/html-5.json" with { type: "json" };
import w6 from "./solutions/html-6.json" with { type: "json" };
import w7 from "./solutions/html-7.json" with { type: "json" };
import w8 from "./solutions/html-8.json" with { type: "json" };
import w9 from "./solutions/html-9.json" with { type: "json" };
import p1 from "./solutions/vorhersage-1.json" with { type: "json" };
import p2 from "./solutions/vorhersage-2.json" with { type: "json" };
import p3 from "./solutions/vorhersage-3.json" with { type: "json" };

/** In the order of the routes: sequence, count loop, conditional loop, selection, both, then predictions, then the views (structogram, flowchart, pseudocode), then text (Python), then variables, then testing. */
const list = [
  l1,
  t1,
  l2,
  t2,
  t3,
  l3,
  l4,
  l5,
  v1,
  v2,
  v3,
  nsd1,
  nsd2,
  pap1,
  pap2,
  pseudo1,
  pseudo2,
  translate1,
  translate2,
  txt1,
  txt2,
  chg1,
  chg2,
  translate3,
  var1,
  var2,
  var3,
  tab1,
  tab2,
  sub1,
  par1,
  par2,
  feld1,
  feld2,
  feld3,
  feld4,
  test1,
  test2,
  h1,
  h2,
  h3,
  h4,
  h5,
  h6,
  h7,
  h8,
  h9,
] as unknown as Challenge[];

/**
 * The title of a route in the list of routes, with its place in the path: "6 Variablen · Stufe 2: Schritte zählen"
 * (the chapter's number, name and stage, then the task's own title); the overview is "Lernweg".
 */
export function routeTitle(id: string, lang: "de" | "en"): string | null {
  if (id === OVERVIEW) return lang === "en" ? "Learning path" : "Lernweg";
  const place = placeOf(id);
  const title = BUILT_IN[id]?.title[lang] ?? BUILT_IN[id]?.title.de;
  if (place === null || title === undefined) return null;
  const stage = lang === "en" ? "Stage" : "Stufe";
  const number = place.chapter.n > 0 ? `${place.chapter.n} ` : "";
  return `${number}${place.chapter.short[lang]} · ${stage} ${place.task.stage}: ${title}`;
}

/** The routes: the overview first, then the tasks in the order of the learning path (`lernweg.ts`). */
export const ROUTES: readonly string[] = [OVERVIEW, ...ORDER];
export const BUILT_IN: Readonly<Record<string, Challenge>> = Object.fromEntries(list.map((c) => [c.id, c]));
export const SOLUTIONS: Readonly<Record<string, Program>> = {
  "labyrinth-1": s1 as Program,
  "labyrinth-2": s2 as Program,
  "labyrinth-3": s3 as Program,
  "labyrinth-4": s4 as Program,
  "labyrinth-5": s5 as Program,
  "turtle-1": u1 as Program,
  "turtle-2": u2 as Program,
  "turtle-3": u3 as Program,
  "variable-1": var1S as Program,
  "variable-2": var2S as Program,
  "variable-3": var3S as Program,
  "unterprogramm-1": sub1S as Program,
  "parameter-1": par1S as Program,
  "parameter-2": par2S as Program,
  "feld-1": feld1S as Program,
  "feld-2": feld2S as Program,
  "feld-3": feld3S as Program,
  "feld-4": feld4S as Program,
  "text-1": txt1S as Program,
  "text-2": txt2S as Program,
  "aendern-1": chg1S as Program,
  "aendern-2": chg2S as Program,
  "ueberfuehren-3": translate3S as Program,
  "struktogramm-2": nsd2_s as Program,
  "pap-2": pap2_s as Program,
  "pseudocode-2": pseudo2_s as Program,
};
/** The model prediction per test case of each prediction challenge (its program is given; a solution is a prediction). */
export const PREDICTIONS: Readonly<Record<string, Prediction[]>> = {
  "vorhersage-1": p1,
  "vorhersage-2": p2,
  "vorhersage-3": p3,
  "struktogramm-1": nsd1_s,
  "pap-1": pap1_s,
  "pseudocode-1": pseudo1_s,
  "ueberfuehren-1": translate1_s,
  "ueberfuehren-2": translate2_s,
  "tabelle-1": tab1S as Prediction[],
  "tabelle-2": tab2S as Prediction[],
};
/** World html: the model code of each challenge and the DOM a browser computes for it (one per test page). */
export const HTML_SOLUTIONS: Readonly<Record<string, { html: string; css: string; doms: Node[] }>> = Object.fromEntries(
  [w1, w2, w3, w4, w5, w6, w7, w8, w9].map((w, i) => [
    `html-${i + 1}`,
    w as { html: string; css: string; doms: Node[] },
  ]),
);
