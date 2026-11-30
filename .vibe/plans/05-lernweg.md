---
# Read by the hooks, the review, the evals. Schema: @lernapps/tooling/guidance/plan-front-matter.v1.schema.json
# Written by `lernapps plan` and the hooks. Never change a key or a value by hand.
# Archetype, as in the app's first plan. Allowed values: explainer, interactive, quiz.
archetype: interactive
# Current phase. Allowed values: explore, plan, code, commit.
phase: code
# prePushFailures: failed pre-push runs of this increment, written by the hook.
prePushFailures: 1
# failedChecks: failed rules and runs, written by lernapps check and the hooks.
failedChecks: { checks-pass: 4 }
---

# Increment: lernweg

<!--
For you, the assistant. One increment of a published app: new competencies, chapters, pages, rounds, questions, or a
correction. The process is in AGENTS.md; this plan holds the method.
- `npx --no -- lernapps plan next` prints the task to do now, `plan done` ticks it and prints the next one.
- You write only below Goal, Key decisions, Notes, Answers, Content method and Retrospective, in the creator's
  language. Delete the comment of a section once the section is filled.
- The first version's decisions stand: archetype, content method, content guide. Never change an earlier plan.
- Work on the branch `increment/<NN>-<short name>`. Until Commit everything is local: push nothing.
-->

*Started 2026-11-30. Explore, Plan, Code, Commit.*

## Goal

Lernende sehen in der Werkstatt einen **Lernweg**: Aufgaben sind in Kapiteln mit Stufen geordnet, jedes Kapitel sagt, was
man danach kann und was man vorher können muss, und jede Aufgabe zeigt, wo sie im Weg steht. Aus der flachen Liste von 48
Links wird ein erkennbares didaktisches Konzept.

## Key decisions

- Der Ersteller will erst das Konzept lesen und freigeben, dann bauen („Erst Konzept, dann bauen“).
- Gerüst jedes Kapitels nach dem Muster **Lesen, Vorhersagen, Ändern, Schreiben** (PRIMM: Predict, Run, Investigate,
  Modify, Make): zuerst ein fertiges Programm verstehen, dann ändern, dann selbst schreiben. (guess)
- Die Stufe einer Aufgabe folgt festen Kriterien (siehe Notes), nicht dem Bauchgefühl. (guess)
- Darstellung nach dem Mockup: Lernweg-Seite (Weiter-Karte, Streifen der 9 Kapitel, aktuelles Kapitel offen mit drei
  Stufenspalten, andere Kapitel eingeklappt, Nebenpfad Webseiten), Handy-Ansicht mit untereinander stehenden Stufen,
  Kopfzeile je Aufgabe. Kapitel haben keine eigenen Farben. Der Stand wird nie nur durch Farbe gezeigt (Zeichen und Wort).
- Farben und Schrift im Theme von lernapps.net (`--page-*` aus page.css des Templates, hell und dunkel, system-ui), keine
  eigene Palette; „gelöst“ in `--page-right`, „hier weiter“ und Knöpfe in `--page-accent`. (Wunsch des Erstellers)
- Die Plattform-Liste der Routen kennt keine Gruppen; sie wird als Wunsch gemeldet, die Gliederung lebt in der App. (guess)

## Notes

### Befund (Stand main, 2026-11-30)

- 48 Aufgaben in einer flachen Linkliste, in der Reihenfolge, in der sie gebaut wurden. Die Titel haben Kapitelnamen
  („Variablen 3: …“), aber keine Stufe, und die Kapitel stehen nicht in einer Lernreihenfolge (Webseiten, Testen und
  Text mischen sich nach den Blöcken).
- „Weiter zur nächsten Aufgabe“ folgt der Listenreihenfolge, nicht einem Lernweg.
- Innerhalb eines Kapitels fehlt das Lesen vor dem Schreiben: In „Variablen“ kommt die Ablaufverfolgung (Vorhersage) nach
  den Schreibaufgaben, bei den Feldern, Unterprogrammen und im Text gibt es keine Vorhersage-Aufgabe.
- Die Routenliste (Plattform) kennt keine Gruppen und keine Stufen; die Startseite hat nur Beschreibung und howto.
- Es gibt schon: Stand „gelöst“ je Aufgabe (nur im Browser), Kompetenzen (18) in app.yaml, „Weiter“-Link.

### Vorschlag: Lernweg in 9 Kapiteln und einem Nebenpfad

| # | Kapitel | Was man danach kann | Voraussetzung | Aufgaben (Stufe) |
|---|---|---|---|---|
| 1 | Blöcke: erste Schritte | Befehle ordnen, wiederholen | – | Stufe 1: labyrinth-1, turtle-1 · Stufe 2: labyrinth-2, turtle-2, turtle-3 |
| 2 | Bedingungen | wiederholen bis, verzweigen | 1 | Stufe 2: labyrinth-3 · Stufe 3: labyrinth-4, labyrinth-5 |
| 3 | Programme lesen | Ablauf von Hand vorhersagen | 1–2 | Stufe 1: vorhersage-1, vorhersage-3 · Stufe 2: vorhersage-2 |
| 4 | Darstellen | Struktogramm, PAP, Pseudocode lesen, bauen, übertragen | 2, 3 | Stufe 1: struktogramm-1, pap-1, pseudocode-1 · Stufe 2: struktogramm-2, pap-2, pseudocode-2 · Stufe 3: ueberfuehren-1, ueberfuehren-2 |
| 5 | Programmieren im Text | Python lesen, ändern, schreiben | 4 | Stufe 1: aendern-1 · Stufe 2: text-1, aendern-2, text-2 · Stufe 3: ueberfuehren-3 |
| 6 | Variablen | Kisten benutzen, Werte verfolgen | 5 | Stufe 1: variable-1 · Stufe 2: tabelle-1, variable-2, tabelle-2 · Stufe 3: variable-3 |
| 7 | Testen | Testfälle gezielt wählen | 2 | Stufe 2: testen-1 · Stufe 3: testen-2 |
| 8 | Unterprogramme | Teile benennen, mit Parametern anpassen | 6 | Stufe 2: unterprogramm-1 · Stufe 3: parameter-1, parameter-2 |
| 9 | Felder | Werte in Fächern lesen und schreiben | 6 | Stufe 2: feld-1 · Stufe 3: feld-2, feld-3, feld-4 |
| – | Webseiten (Nebenpfad) | HTML und CSS schreiben | – | Stufe 1: html-1, html-2, html-3 · Stufe 2: html-4, html-5, html-6 · Stufe 3: html-7, html-8, html-9 |
| – | Eigene Aufgabe bauen | (Werkzeug für Lehrkräfte) | – | nicht im Lernweg |

Die Stufen im Webseiten-Pfad folgen der heutigen Reihenfolge; ob sie so schwer sind, ist zu prüfen (guess).

### Kriterien für die Stufe einer Aufgabe

- **Stufe 1 Einstieg:** ein Konzept, ein Rätsel, die Aufgabe ist fast fertig (Lesen, Vorhersagen oder eine Zeile ändern).
- **Stufe 2 Üben:** ein Konzept, aber selbst schreiben oder mehrere Rätsel mit Varianten.
- **Stufe 3 Anwenden:** zwei Konzepte zusammen, Übertragen in eine andere Darstellung oder Welt, oder eine Falle, die man
  durch Nachdenken findet (Reihenfolge der Zeilen, Randfälle, Minuszahlen).

### Lücken im Angebot (nicht in diesem Inkrement gefüllt)

- Keine Vorhersage-Aufgabe zu Text, Unterprogrammen und Feldern.
- Testen hat nur zwei Aufgaben und keine Stufe 1.
- Bedingungen (2) hat nur Blöcke; es gibt kein Lesen/Vorhersagen mit `if`.
- Webseiten haben kein Lesen vor dem Schreiben.

### Was die App dafür bekäme (erst nach Freigabe)

1. Eine **Lernweg-Seite** als erste Route: die Tabelle oben als Karten, je Aufgabe der Stand (gelöst oder offen, nur im
   Browser), die Voraussetzungen als Satz („Vorher: Bedingungen“), das Kapitelziel. Es werden keine Daten gesammelt.
2. Eine **Kopfzeile je Aufgabe**: „Kapitel 6 Variablen · Stufe 2 · Aufgabe 3 von 5“, mit Link zurück zum Lernweg.
3. „Weiter zur nächsten Aufgabe“ folgt dem Lernweg; die Reihenfolge der Liste wird entsprechend sortiert.
4. **Einheitliche Titel** („Variablen · Stufe 2: Schritte zählen“), je Kapitel eine kurze Einleitung (zwei Sätze, was man
   lernt, wozu).
5. Die Stufe und das Kapitel jeder Aufgabe stehen als Daten in einer Datei (`src/data/lernweg.ts`), damit der
   Inhaltsleitfaden sie führt und neue Aufgaben einen Platz bekommen.
6. **Plattform-Wunsch** an den Orchestrator: die Routenliste soll Gruppen zeigen können.

### Offene Fragen an den Ersteller

- Stimmt die Reihenfolge der Kapitel (Bedingungen vor Lesen, Testen früh, Felder zuletzt)?
- Soll der Lernweg strikt sperren (erst Kapitel 1, dann 2) oder nur empfehlen? (guess: nur empfehlen, nichts sperren)
- Sollen Webseiten ein eigener Pfad bleiben oder in den Lernweg? (guess: Nebenpfad)
- Welche Schulstufe liest der Lernweg an (Klassen 7–10 gemeinsam)? (guess: alle Klassen, Stufen statt Klassen)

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
- [x] (skipped: keine neuen Kompetenzen und keine neue fachliche Recherche: Kapitel und Stufen ordnen die 48 vorhandenen Aufgaben (Quellen: Leitfaden und Pläne 04-9-10)) Load skill `lernapps-content-research`. Research what the content guide does not cover. Write under "Notes":
      the new competencies by chapter with their ids, the sources you opened.
- [x] Write under "Notes" the didactic approach per competency and the scope (in, out, data range).
- [x] The increment needs a kind of content the guide does not cover (a new page structure, screen, component or kind
      of exercise): load skills `lernapps-interactive-design` and `lernapps-exercise-patterns`. Else skip this task.
- [x] **Checkpoint:** research. Show in plain words: the new competencies by chapter, the didactic approach, the
      scope, every "(guess)", the sources and what is unchecked. Stop and wait. Changes: change them, then ask again.
      Creator: Inhalte, Kapitel und Stufen passen. … passt so, bis auf die Farben. Die bitte im lernapps.net theme. – Soll ich bauen? – ja

### Answers

- „Wenn wir Coding so aufbauen wollen, müssen wir aber noch gehörig am Gerüst tunen: Derzeit sieht das wie eine lose Zettelsammlung aus, ein didaktisches Konzept oder auch eine Gruppierung / Schweregrad der Aufgaben ist überhaupt nicht zu erkennen.“
- „Erst Konzept, dann bauen“ (Wahl zu: Lernweg-Seite mit Stufen, nur Titel und Kopfzeile, oder erst Konzept).

- „Inhalte, Kapitel und Stufen passen. Wie können wir das ansprechend präsentieren? Mach mal ein Mockup“
- „passt so, bis auf die Farben. Die bitte im lernapps.net theme“ (Mockup: https://claude.ai/artifact/1UMK99dGNFYENGoN1sQRRc)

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
      Creator: ja (auf: Soll ich bauen? – mit den sechs Schritten: Daten, Lernweg-Seite, Kopfzeile, Weiter, Titel, Prüfer/PR)

### Content method

Kein neuer Inhalt, sondern eine Ordnung über den vorhandenen 48 Aufgaben. Es gibt kein Muster des Leitfadens dafür; eine
neue Seite (Übersicht) und eine neue Kopfzeile sind Bausteine der App, keine Aufgaben. Warum die Muster nicht passen:
Sie beschreiben Aufgaben (Lesen, Vorhersagen, Ändern, Schreiben), nicht die Navigation zwischen ihnen.

- **Daten:** `src/data/lernweg.ts` hält Kapitel (Nummer, Titel, Ziel, Voraussetzung als Satz) mit Stufen (1 Einstieg, 2 Üben,
  3 Anwenden) und den Aufgaben je Stufe, dazu den Nebenpfad. Jede Route steht genau einmal darin; ein Test prüft das.
  `ROUTES` und „Weiter zur nächsten Aufgabe“ folgen dieser Reihenfolge. Neue Aufgaben bekommen dort ihren Platz; der
  Inhaltsleitfaden nennt das.
- **Kern:** Die Route `lernweg` ist die erste Route; ihr Zustand hat keine Aufgabe (nur die Ansicht). Der Stand je Aufgabe
  kommt aus dem vorhandenen Browser-Speicher der gelösten Aufgaben, nichts wird gesendet.
- **Oberfläche:** `Lernweg.vue` (Weiter-Karte, Streifen der 9 Kapitel, aktuelles Kapitel offen mit drei Stufenspalten,
  andere Kapitel eingeklappt, Nebenpfad), `Laufleiste.vue` (Kopfzeile je Aufgabe: Pfad, Stufe mit Punkten, Aufgabe n von m,
  „Das übst du“, „Danach“). Theme: `--page-*` der Plattform, hell und dunkel; Stand mit Zeichen und Wort; 44 px;
  360 px. Einklappen mit `<details>`, Tastatur ohne Skript.
- **Texte:** Titel „Kapitel · Stufe n: Name“; Kapitelziele und „Das übst du“ je Aufgabe als Daten, de und en.
- **Plattform-Wunsch (nicht gebaut):** Die Routenliste im Rahmen kennt keine Gruppen und steht über jeder Seite; ein
  Ausblenden oder Gruppieren meldet der Orchestrator an die Plattform.
- **Skizze:** das Mockup https://claude.ai/artifact/1UMK99dGNFYENGoN1sQRRc (Lernweg-Seite Desktop und Handy, Kopfzeile).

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
- [x] Slice A Lernweg-Daten und Kern: src/data/lernweg.ts (Kapitel, Stufen, Aufgaben, Nebenpfad), Route lernweg als erste Route, Reihenfolge von ROUTES und „Weiter“ nach dem Lernweg, Stand je Aufgabe aus dem Browser; Tests der Daten (jede Route genau einmal) (kein Sub-Agent)
- [x] Slice B Lernweg-Seite und Kopfzeile je Aufgabe nach dem Mockup: Weiter-Karte, Streifen der 9 Kapitel, Kapitel mit Stufenspalten, Handy, Theme --page-*, hell und dunkel, 360 px (kein Sub-Agent)
- [ ] Slice C Titel vereinheitlichen (Kapitel · Stufe), Beschreibung und howto in app.yaml, Playthroughs, Inhaltsleitfaden, arc42; Prüfer (Lernende, fachlich), PR (kein Sub-Agent)
<!-- tasks: slices (3 added): one per competency, as written in Plan -->
- [ ] **Checkpoint:** the pattern page, after the first slice. A slice in a pattern the app already has: show it to
      the creator and go on. A new pattern: load skill `lernapps-learner-check`, do its learner check, fix what it
      finds, then ask the creator whether the others may follow it, and wait.
- [ ] Update the content guide so that it describes the app as it is now (`app-content-matches`).
- [ ] Run `npx --no -- lernapps check` until it passes.
- [ ] Look at every changed screen, at 360 px and on a desktop, as "Look at the app" of skill `lernapps-cli` says.

## Commit

<!--
- Publish with the creator's yes. A push to `main` publishes.
- Open the pull requests (to `main`, to the catalog) without asking: they publish nothing.
-->

### Tasks

- [ ] Load skill `lernapps-github`. Push the branch, open the preview pull request and see its checks to green, as it
      says.
- [ ] **Checkpoint:** publish. Show what the increment adds and the preview link. Ask whether it may go online. Stop
      and wait for the yes.
- [ ] Load skill `lernapps-commit`. Publish as skill `lernapps-github` says: the pull request squash-merged into
      `main`, the run of `Pages` watched to its end.
- [ ] Open the address the job `deploy` printed and confirm the new content. Never use a derived address.
- [ ] The app is listed and its entry changes (school years, summary): load skill `lernapps-listing` and write the
      changed entry. Else skip this task.
- [ ] Fill the retrospective.
- [ ] Commit this plan on `main` and push it. A push of only `.vibe/` publishes nothing.
- [ ] The entry changed: open the pull request to the catalog as skill `lernapps-listing` says, without asking first,
      and see it to "bestanden". Else skip this task: `npx --no -- lernapps plan skip "entry unchanged"`.
- [ ] **Checkpoint:** list. Tell the creator the result: the pull request and its result, or, when the entry did not
      change, that the catalog takes over the app by itself. Tick it with their reply.
- [ ] If the plan changed since its last push, commit it on `main` and push again.

## Retrospective

<!-- At the end of Commit. Facts, short, no names. Read by review and evals. -->

### Phases reached

<!-- Last phase completed, checkpoints passed. E.g. "commit; confirmed, published". -->

### Creator turns after the plan

<!-- Number of creator messages after the confirmation, topic of each. Target: at most 3. -->

### Where I had to guess

<!-- Each gap in plan, skills, content guide, messages or answers, and your choice. "None" if none. -->
