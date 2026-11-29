---
# Read by the hooks, the review, the evals. Schema: @lernapps/tooling/guidance/plan-front-matter.v1.schema.json
# Written by `lernapps plan` and the hooks. Never change a key or a value by hand.
# Archetype, as in the app's first plan. Allowed values: explainer, interactive, quiz.
archetype: interactive
# Current phase. Allowed values: explore, plan, code, commit.
phase: commit
# prePushFailures: failed pre-push runs of this increment, written by the hook.
prePushFailures: 0
# failedChecks: failed rules and runs, written by lernapps check and the hooks.
failedChecks: { checks-pass: 2 }
---

# Increment: spike-html

<!--
For you, the assistant. One increment of a published app: new competencies, chapters, pages, rounds, questions, or a
correction. The process is in AGENTS.md; this plan holds the method.
- `npx --no -- lernapps plan next` prints the task to do now, `plan done` ticks it and prints the next one.
- You write only below Goal, Key decisions, Notes, Answers, Content method and Retrospective, in the creator's
  language. Delete the comment of a section once the section is filled.
- The first version's decisions stand: archetype, content method, content guide. Never change an earlier plan.
- Work on the branch `increment/<NN>-<short name>`. Until Commit everything is local: push nothing.
-->

*Started 2026-11-27. Explore, Plan, Code, Commit.*

## Goal

Lernende schreiben in der Welt HTML/CSS einfache Webseiten, finden und beheben Syntaxfehler mit Hilfe einer Meldung
mit Zeile und Grund, ergänzen Attribute (Link, Bild) und legen das Aussehen mit CSS fest; die Prüfung schaut auf die
Seite, nicht auf den Wortlaut des Codes.

## Key decisions

- Der Spike wird ausgebaut (Orchestrator); Branch `increment/html` mit den Spike-Commits und Plan 02; PR #6 geschlossen.
- Syntaxprüfung im Kern (reiner Text, kein DOM), Prüfung `syntax-ok`; Browser verzeihen Fehler, deshalb eigener Prüfer.
- Verdeckte Fälle für CSS-Aufgaben: Das CSS der Lernenden wird auch auf andere HTML-Seiten (Testfälle) angewandt; so
  prüft die Aufgabe „Inhalt und Darstellung trennen“ (guess).
- Kein CodeMirror, nur Zeilennummern (Orchestrator).

## Notes

**Spike „Welt HTML/CSS“** (Auftrag des Orchestrators nach der Entscheidung zu #504; Branch `increment/spike-html`).

Gebaut (Prototyp, Route `html-1` „Webseite 1: Deine erste Webseite (Test)“):

- Welt `html` Version 1 im Schema challenge.v1: `world.config` = `{ html, css, erwartet[] }`, `view: "text"`, `start:
  null`, Prüfung `dom-passt`; `toolbox` nennt Elemente und Eigenschaften nur zum Nachschlagen. Schema und Validator
  prüfen es; alte Challenges bleiben gültig (`view` bei anderen Welten weiter `bloecke`).
- Editor: zwei Textfelder (HTML, CSS), kein Blockly, keine Bibliothek. Tab verlässt das Feld (kein Einrücken per Tab).
- Vorschau: `<iframe sandbox="allow-same-origin" srcdoc>` ohne `allow-scripts`; CSP im srcdoc `default-src 'none';
  style-src 'unsafe-inline'; img-src 'self' data:`. Der Code wird vorher bereinigt (script, meta, base, link, iframe,
  object, embed, form …; on*-Attribute; javascript:-Links; Links öffnen in neuem Fenster, das die Sandbox verbietet).
  `allow-same-origin` ist nötig, damit die App das DOM lesen kann; ohne `allow-scripts` läuft trotzdem nichts.
- Prüfung: Die Oberfläche liest das DOM der Vorschau (Element, Attribute, eigener Text, 14 berechnete Stile) und
  schickt es als Aktion `pruefen` an den Kern; der Kern prüft `erwartet` mit eigenen Selektoren (Element, #id, .klasse,
  Nachfahre) und normalisierten Farben (Name, #rgb, rgb()), bold/normal. Der Kern bleibt ohne DOM, Playthroughs
  können ein DOM vorgeben.

Geprüft:

- Unit-Tests (Selektoren, Farben, Kern mit Code und Prüfung), Schema-Test; `lernapps check` (siehe Commit).
- Sicherheit (Playwright): `<script>`, `onerror`, `meta refresh`, `<iframe src>`, `<link>`, `@import`, Hintergrundbild
  und `<img>` von außen, Link mit `target="_self"`: kein Skript lief, keine Navigation; jede Anfrage nach außen
  scheiterte an der CSP („failed … csp“), keine erreichte das Netz.
- Budget: kein neues Paket. Hauptbundle 195,0 kB statt 181,0 kB (+14 kB unkomprimiert für Welt, Workbench, Texte,
  Schema-Teil). Die html-Aufgabe lädt nur dieses Bundle; der Blockly-Chunk (808 kB) wird dort nicht geladen.
- Tastatur: Tab-Reihenfolge HTML → CSS → Prüfen → Code zurücksetzen → Vorschau; 360, 740×360, 1280 px ohne seitliches
  Scrollen; de und en.

Ungeprüft:

- Echter Screenreader; Lernende; Geräte mit Bildschirmtastatur (Autokorrektur ist aus: spellcheck, autocapitalize).
- Browser außer Chromium (Firefox/Safari: CSP im srcdoc und `allow-same-origin` ohne Skripte sollten gleich wirken,
  nicht getestet).
- Ob die Regel `vue-component-no-html-injection` die Vorschau grundsätzlich erlaubt: Ich serialisiere mit
  XMLSerializer statt innerHTML; die Vorschau ist aber ihrem Wesen nach HTML aus Text (in einem sandboxed srcdoc).
  Plattformfrage.

Entscheidung (Vorschlag): ausbauen. HTML/CSS passt als Welt in challenge.v1 (eigene Ansicht `text`), sicher ohne
Skripte und ohne Netz, und die Prüfung über das DOM ist robust gegen Schreibweisen. Offen für den Ausbau: eine eigene Hilfe zur Welt
(die Kiko-Hilfe ist dort ausgeblendet), Syntaxfarben/Zeilennummern
(Bibliothek wie CodeMirror wäre +~150 kB; erst nach Lernenden-Check entscheiden), Selektoren mit `>`/`:nth-child`,
mehr Aufgaben, Playthroughs mit DOM, Autorenseite.

## Explore

<!--
- All content questions belong here; Plan maps the answers onto the app. Ask; write no code.
- Skip what earlier answers or the app already tell. At most 2 questions per message, one topic each.
-->

### Tasks

- [x] Read the README of the archetype's template (its path is in skill `lernapps-app`): what the app can do now.
      Tell the creator what is new, if it matters for this increment.
- [x] Load the content guide `.agents/skills/app-content/SKILL.md` and read the earlier plans in `.vibe/plans/`: what
      the app teaches, how its content is made, what is open.
- [x] Interview, one topic per question, the creator's words under "Answers": which competencies, chapters or rounds,
      for which school years; hurdles and examples; the amount; any change of look and feel or of terms. No answer:
      ask once more, then write your assumption with "(guess)".
- [x] Load skill `lernapps-content-research`. Research what the content guide does not cover. Write under "Notes":
      the new competencies by chapter with their ids, the sources you opened.
- [x] Write under "Notes" the didactic approach per competency and the scope (in, out, data range).
- [x] The increment needs a kind of content the guide does not cover (a new page structure, screen, component or kind
      of exercise): load skills `lernapps-interactive-design` and `lernapps-exercise-patterns`. Else skip this task.
- [x] **Checkpoint:** research. Show in plain words: the new competencies by chapter, the didactic approach, the
      scope, every "(guess)", the sources and what is unchecked. Stop and wait. Changes: change them, then ask again.
      Creator: Orchestrator: Ja, ausbauen (Umfang und Muss-Liste unter Answers).

### Answers

- Orchestrator: „Ja, ausbauen“ auf `increment/html`. Umfang: Welt für #504 (Explainer `informatik-html-css`, Strang
  `sprachen-automaten`, 9-10). Kompetenzen `syntaxfehler-finden`, `html-grundgeruest`, `html-attribute-und-links`,
  `css`; `syntax-und-semantik` erklärt der Explainer, Übungen dazu (gültiger Code, falsche Seite) erlaubt.
- Muss: Syntaxprüfung (Tags nicht geschlossen/falsch verschachtelt, fehlende Anführungszeichen, unbekannte Tags; CSS
  fehlendes `;`, `}`, `:`) mit Zeile und Grund de/en, Prüfung im Schema; 6–8 Aufgaben (2 Reparieren, 2 Grundgerüst,
  2 Attribute/Links/Bild, 2 CSS) mit verdeckten Fällen, wo sinnvoll, Playthroughs mit DOM; Zeilennummern ja,
  Syntaxfarben nein; `>`/`:nth-child` nur bei Bedarf; Autorenseite und eigene Hilfe; Prüfer (Lernende 9. Klasse,
  fachlich), dann „Veröffentlichen“.

## Plan

<!--
- Map the new content onto the app with the guide's patterns. The creator confirms the plan in one read.
- After the yes you work on your own.
-->

### Tasks

- [x] Load skill `lernapps-content-growth`. Add the tasks of Code as slices, one per competency, in the guide's
      order, one call each: `npx --no -- lernapps plan add --at slices "<task>"`. Say in each which sub-agent may
      write it in parallel, if any.
- [x] Write "Content method": the guide's patterns, figures and components per slice. Anything new: map it as skill
      `lernapps-interactive-design` says, and say why the guide's patterns do not fit.
- [x] Draw a sketch of each new component or interactive exercise, in `.vibe/sketches/`.
- [x] Show the creator, short: goal, new competencies by chapter, slices; in plain words what learners see and do and
      what is new. At most 2 questions.
- [x] **Checkpoint:** confirm the plan and the content method. Stop and wait for an explicit yes. Changes: change
      them, then ask again.
      Creator: Orchestrator: Ja, ausbauen (Umfang, Muss-Liste und Prüfer vorgegeben).

### Content method

- Neues Muster **Webseite** (Welt html): Aufgabe + Startcode (HTML, CSS) + `erwartet[]` (Selektor, Anzahl, Text,
  Attribut, Stil) + Prüfungen `syntax-ok` und `dom-passt`; verdeckte Fälle als `tests[].config.html` (nur bei
  CSS-Aufgaben: das CSS der Lernenden auf einer anderen Seite). Die Blöcke-Muster passen nicht: Lernende schreiben Text.
- Syntaxprüfung im Kern auf dem Text, Rückmeldung `fail-syntax-*` mit Zeile; die DOM-Prüfung danach.
- Oberfläche: Workbench mit Zeilennummern, Vorschau, Hilfe der Welt; Autorenseite nimmt html-Challenges wie andere.
- Playthroughs geben Code und DOM als Aktionen vor.

## Code

<!--
- Build locally on the branch, on your own. After each task: `plan done`, then one commit with the work and this
  plan. The hooks check each commit; a failing check is fixed from its message, as skill `lernapps-cli` says.
- What you cannot decide: choose, write it under "Key decisions" with "(guess)", go on.
- The creator asks for a change: say your reading in one sentence first.
-->

### Tasks

- [x] `git switch -c increment/<NN>-<short name>` from `main`. Commit this plan on it.
- [x] Load skill `lernapps-cli`. Update the app as its section "Update" says. Commit the update alone and fix its
      findings before any content. The update replaces the `lernapps-*` skills: read again those you use.
- [x] Load skill `lernapps-interactive` and the content guide.
- [x] Syntaxprüfung HTML/CSS im Kern (Zeile und Grund, de/en), Prüfung syntax-ok im Schema, Zeilennummern, eigene Hilfe der Welt (allein)
- [x] syntaxfehler-finden: html-reparieren-1 (HTML-Tags) und html-reparieren-2 (CSS) mit Playthroughs (allein)
- [x] html-grundgeruest: html-geruest-1 und html-geruest-2 mit Playthroughs (allein)
- [x] html-attribute-und-links: html-link-1 und html-bild-1 (eingebautes Bild) mit Playthroughs (allein)
- [x] css: html-css-1 und html-css-2 (verdeckte Fälle: CSS auf andere Seiten) mit Playthroughs (allein)
- [x] Autorenseite für die Welt html (Beispiel, Schema-Doku in app.yaml) (allein)
<!-- tasks: slices (6 added): one per competency, as written in Plan -->
- [x] **Checkpoint:** the pattern page, after the first slice. A slice in a pattern the app already has: show it to
      the creator and go on. A new pattern: load skill `lernapps-learner-check`, do its learner check, fix what it
      finds, then ask the creator whether the others may follow it, and wait.
      Creator: Lernenden-Check (9. Klasse) und fachliche Prüfung über alle acht Aufgaben, Funde behoben; Person: Reparier-Aufgaben mit Zielbild, sichtbaren Fehlern und Fehlerzahl.
- [x] Update the content guide so that it describes the app as it is now (`app-content-matches`).
- [x] Run `npx --no -- lernapps check` until it passes.
- [x] Look at every changed screen, at 360 px and on a desktop, as "Look at the app" of skill `lernapps-cli` says.

## Commit

<!--
- Publish with the creator's yes. A push to `main` publishes.
- Open the pull requests (to `main`, to the catalog) without asking: they publish nothing.
-->

### Tasks

- [x] Load skill `lernapps-github`. Push the branch, open the preview pull request and see its checks to green, as it
      says.
- [x] **Checkpoint:** publish. Show what the increment adds and the preview link. Ask whether it may go online. Stop
      and wait for the yes.
      Creator: Orchestrator legte den Stand c2612fd zur Freigabe vor; die Person gab frei, PR #8 squash-gemergt (348e2cf).
- [x] Load skill `lernapps-commit`. Publish as skill `lernapps-github` says: the pull request squash-merged into
      `main`, the run of `Pages` watched to its end.
- [x] Open the address the job `deploy` printed and confirm the new content. Never use a derived address.
- [x] (skipped: Eintrag pflegt der Orchestrator (Variante 1: Strang algorithmen bleibt, HTML 1 als Thema)) The app is listed and its entry changes (school years, summary): load skill `lernapps-listing` and write the
      changed entry. Else skip this task.
- [x] Fill the retrospective.
- [x] (skipped: Kein direkter Push auf main; Plan kommt mit dem nächsten PR) Commit this plan on `main` and push it. A push of only `.vibe/` publishes nothing.
- [x] (skipped: Eintrag pflegt der Orchestrator) The entry changed: open the pull request to the catalog as skill `lernapps-listing` says, without asking first,
      and see it to "bestanden". Else skip this task: `npx --no -- lernapps plan skip "entry unchanged"`.
- [x] **Checkpoint:** list. Tell the creator the result: the pull request and its result, or, when the entry did not
      change, that the catalog takes over the app by itself. Tick it with their reply.
      Creator: Orchestrator: Variante 1, Eintrag coding bleibt bei informatik/algorithmen; HTML 1 als Thema im Katalog.
- [x] (skipped: Kein direkter Push auf main; Plan auf Branch increment/plan-03) If the plan changed since its last push, commit it on `main` and push again.

## Retrospective

<!-- At the end of Commit. Facts, short, no names. Read by review and evals. -->

### Phases reached

commit; Spike (Checkpoint an den Orchestrator), Ausbau bestätigt, Prüfer (Lernende 9. Klasse, fachlich), Wunsch der
Person (Zielbild), Veröffentlichen; PR #8 squash-gemergt (348e2cf), Pages-Lauf grün, live unter
https://lernapps.net/coding/app/#html-1 bestätigt.

### Creator turns after the plan

Eine Nachricht der Person: Reparier-Aufgaben mit klarem Zielbild, sichtbaren Fehlern und klarer Fehlerzahl. Dazu
Nachrichten des Orchestrators: Ausbau freigegeben, drei kleine Funde aus #495, Frage zu Strang und Kompetenzen im
Katalog, Stopp bis zur Freigabe (vom Wunsch der Person überholt), Freigabe.

### Where I had to guess

- Verdeckte Fälle als andere HTML-Seiten für das CSS der Lernenden (guess, im Plan; trägt html-8).
- Strenger als der Browser: jedes Element geschlossen, Werte in Anführungszeichen; Tippfehler in Eigenschaften, Farben
  und fehlende Einheiten als Fehler mit Zeile (guess nach dem Lernenden-Check; der fachliche Prüfer nennt es eher
  Semantik als Syntax, die Meldungen sagen „gibt es nicht“ statt „Syntaxfehler“).
- #495 „Ziel erreicht im langen Gang“: Programm läuft nach dem Ziel weiter, nur eine klarere Meldung (fachliche
  Entscheidung, dem Orchestrator begründet).
- Lücke: Meine erste Fassung der Reparier-Aufgabe hatte Fehler, die der Browser still repariert; erst der Wunsch der
  Person führte zum Test „jeder Fehler einzeln gegen das Zielbild“. Jetzt im Leitfaden.
- Lücke: Das Skript, das die Musterlösungs-DOMs erzeugt, musste mehrmals an die Workbench angepasst werden (data-href,
  Zielbild-iframe). Ein Test, der DOM und Code im Browser abgleicht, wäre robuster.
- Offen (Orchestrator nimmt es als Inkrement): Grundgerüst, „warum Inhalt und Darstellung trennen“, Fehlermeldungen
  auf späterer Zeile.
