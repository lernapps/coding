---
name: app-content
description: Use for any content work in this app - researching, writing, extending, correcting or reviewing its competencies, chapters, pages, rounds, questions, exercises, figures, terms or sources. This app's own content decisions; they take precedence over the generic lernapps content skills. Load it before you change any content.
---

# Content guide of this app

Programmierwerkstatt (lernapps/coding): Lernende programmieren mit Blöcken; Challenges kommen eingebaut (Routen) oder
als Link von anderen Apps (`?c=`). Auftrag: lernapps/apps#869, Epic lernapps/apps#509.

## Curriculum

- Lernlandkarte Informatik (https://lernapps.net/apps/map/informatik.json), Strang `algorithmen`, Band 7-8; Ansichten
  für 9-10 folgen mit #495. Kein Lehrplan eines Landes; die Karte gibt die Reihenfolge.

## Competencies

- **Lernweg** (`src/data/lernweg.ts`, Route `lernweg` als erste Route): Die Aufgaben stehen in 9 Kapiteln und einem
  Nebenpfad (Webseiten), je Kapitel in bis zu drei Stufen: 1 Einstieg (ein kleiner Schritt: lesen, auswählen oder eine Zeile ändern),
  2 Üben (selbst bauen oder schreiben, ein neuer Gedanke), 3 Anwenden (zwei Konzepte zusammen, Übertragen, eine Falle).
  Kapitel: 1 Blöcke, 2 Bedingungen, 3 Programme lesen, 4 Darstellen, 5 Programmieren im Text, 6 Variablen, 7 Testen,
  8 Unterprogramme, 9 Felder; jedes nennt die Voraussetzung als Empfehlung (nichts ist gesperrt). Je Kapitel gilt die
  Folge Lesen, Vorhersagen, Ändern, Schreiben. Jede Aufgabe steht genau einmal darin, mit ihrer Stufe und dem Satz „Das
  übst du“ (de, en); ein Test prüft das und die Reihenfolge der Routen in `src/app.yaml`. Eine neue Aufgabe bekommt dort
  ihren Platz, dann wird ihr Titel in `app.yaml` nach `routeTitle` eingetragen („6 Variablen · Stufe 2: Schritte
  zählen“; der Test sagt, wenn er abweicht). Der Stand „gelöst“ kommt aus dem Browser des Kindes, nichts wird gesendet.
  Die Seite nutzt nur die Farben des Themes (`--page-*`), nie Farbe allein für den Stand (Zeichen und Wort).
- Die Routenliste im Rahmen der Plattform kennt keine Gruppen und steht über jeder Seite (auf dem Handy schiebt sie den
  Lernweg weit nach unten); Gruppen oder Ausblenden sind ein Wunsch an die Plattform.
- Lücken im Angebot (offen): keine Vorhersage-Aufgabe zu Text, Unterprogrammen und Feldern; Testen ohne Stufe 1;
  Bedingungen nur mit Blöcken; Webseiten ohne Lesen vor dem Schreiben.
- Kapitel Labyrinth (Routen `labyrinth-1` … `labyrinth-5`, Daten `src/data/challenges/labyrinth-*.json`):
  - `sequenz` – Ich kann Anweisungen in der richtigen Reihenfolge zu einer Sequenz anordnen. → `labyrinth-1`
  - `wiederholung-feste-anzahl` – Ich kann mit einer Wiederholung mit fester Anzahl Anweisungen mehrmals ausführen lassen. → `labyrinth-2`
  - `wiederholung-mit-bedingung` – Ich kann mit einer Wiederholung mit Bedingung … → `labyrinth-3` (Gänge mit 3, 5, 8
    Feldern, Pflichtblock `solange`)
  - `verzweigung` – Ich kann mit einer Verzweigung … → `labyrinth-4` (mit und ohne Wand, Pflichtblock `wenn`)
  - beides → `labyrinth-5` (3 Gänge, Startvorgabe „solange nicht am Ziel?“, Pflichtblock `wenn-sonst`)
- Kapitel Turtle (Routen `turtle-1` … `turtle-3`, Daten `src/data/challenges/turtle-*.json`): `sequenz` → `turtle-1`
  (Quadrat, höchstens 8 Blöcke), `wiederholung-feste-anzahl` → `turtle-2` (Quadrat, höchstens 3 Blöcke), `turtle-3`
  (Spirograph, verschachtelte Schleifen, höchstens 7 Blöcke).
- `visuelle-programmierung` – in jeder Challenge.
- Kapitel Vorhersage (Routen `vorhersage-1` …, Daten `src/data/challenges/vorhersage-*.json`): `algorithmus-ausfuehren` –
  „Ich kann einen Algorithmus Schritt für Schritt von Hand ausführen und so sein Ergebnis ermitteln.“ (Karte: Band
  9-10, setzt `wiederholung-mit-bedingung` voraus; die Aufgaben nutzen nur Blöcke der Kapitel davor).
  - `vorhersage-1` – Labyrinth, Zählschleifen und zwei Rechtsdrehungen; der Gang geht weiter als die Zählschleife (Fehler
    „bis zur Wand“), Kiko schaut nach unten, wenn er rechts abbiegt (Fehler „rechts auf der Karte“).
  - `vorhersage-2` – Labyrinth, „solange nicht am Ziel?“ mit „wenn Wand rechts? dann vorwärts sonst rechts, vorwärts“,
    zwei Rätsel: ein Gang um zwei Ecken, und ein Gang mit Abzweig nach rechts (Fehler „geradeaus weiter“).
  - `vorhersage-3` – Turtle, „wiederhole 3 mal: gehe 60, drehe rechts 120“ (Dreieck); falsche Bilder: links statt
    rechts, 90 statt 120 Grad, 60 statt 120 Grad (Außen- mit Innenwinkel verwechselt). Start bei (80|120), damit jedes Bild auf der Fläche bleibt. Im Vorhersage-Turtle zeigt die Fläche kein graues Zielbild (es wäre
    die Antwort); `world.config.ziel` ist dort das Startprogramm.

- Kapitel Darstellen (Routen `struktogramm-1/2`, `pap-1/2`, `pseudocode-1/2`, `ueberfuehren-1/2`, Daten
  `src/data/challenges/<id>.json`; Strang `algorithmen`, Band 9-10, für #495 Kap. 3; Blöcke nur aus den Kapiteln davor):
  - `struktogramm` → `struktogramm-1` (Auswahl: Blöcke gegeben, welches Struktogramm passt; falsch: rechts statt links,
    Zahlen vertauscht, Drehung in der Schleife), `struktogramm-2` (Vorlage Struktogramm „solange nicht am Ziel / wenn
    Wand voraus: links, sonst vorwärts“ nachbauen; Reiter Struktogramm).
  - `programmablaufplan` → `pap-1` (Turtle-Dreieck; falsch: links statt rechts, „gehe“ vor der Schleife, 4 statt 3 mal),
    `pap-2` (Vorlage PAP mit zwei Schleifen und einer Drehung dazwischen nachbauen; Reiter PAP).
  - `pseudocode` → `pseudocode-1` (Auswahl; falsch: DANN/SONST vertauscht, links statt rechts, ohne SOLANGE),
    `pseudocode-2` (Vorlage Pseudocode Rechteck 120 × 60 nachbauen; Reiter Pseudocode).
  - `darstellungen-ueberfuehren` → `ueberfuehren-1` (Vorlage Struktogramm, Auswahl PAP; falsch: Drehung in der Schleife
    mit der Frage, 3 statt 2 mal, Bedingung ohne „nicht“), `ueberfuehren-2` (Vorlage Pseudocode, Auswahl Struktogramm,
    Turtle-Stern 5 × (100, 144°); falsch: 72° (Fünfeck), Drehung nach der Schleife, Reihenfolge vertauscht). Ohne
    Blöcke: verglichen werden nur die zwei Darstellungen.

- Kapitel Text (Routen `text-1/2`, `aendern-1/2`, `ueberfuehren-3`, `view: "text"`; Strang `algorithmen`, Band 9-10,
  für #495 Kap. 4):
  - `textbasierte-programmierung` → `text-1` (Labyrinth-Treppe, `for i in range(3):`, höchstens 5 Befehle),
    `text-2` (Turtle-Sechseck 6 × (50, 60°), höchstens 3 Befehle).
  - `quelltext-aendern` → `aendern-1` (Startcode dreht rechts, der Gang biegt links: ein Wort ändern), `aendern-2`
    (Startcode Quadrat → Fünfeck 5 × (60, 72°): drei Zahlen ändern, Grad aus 360 : 5); beide mit
    `hoechstens-geaendert:n` (geänderte Zeilen gegenüber dem Start, nach dem Lauf geprüft).
  - `darstellungen-ueberfuehren` → `ueberfuehren-3` (Vorlage Struktogramm → Python-Text, `wie-vorlage`), „vom
    Struktogramm in Programmcode“ wie in der Karte.
  - Die Sprache: ein kleiner Teil von Python (`src/core/text.ts`): `for i in range(n):`, `while …:`, `if …:`/`else:`,
    `not`, `and`, `or`, `pass`, `#`; Kikos Befehle als Funktionen in der Sprache der Seite (`vorwaerts()`/`forward()`,
    `wand_voraus()`/`wall_ahead()`, `gehe(50)`/`move(50)`, `drehe_rechts(90)`/`turn_right(90)` …; beide Sprachen
    werden gelesen). Nur Befehle und Formen der Toolbox; gibt es nur `wenn-sonst`, hat jedes `if` ein `else`.
    Jeder Fehler mit Zeile und Grund (`fail-text-*`, Parameter `fn`/`kw` werden nicht in Blockwörter übersetzt), auch beim Tippen unter dem Feld und rot in der Zeilenleiste; typische Fehler haben eigene Meldungen (Doppelpunkt, Einrückung, besonderes Leerzeichen, Klammern, Großbuchstaben, ä/ö/ü, deutsche Wörter wie „nicht“, Leerzeichen statt „_“, „;“, True/False). Die Seite sagt unter dem Feld, welche Teilmenge es ist. Die Aufgabe verrät die Lösung nicht (Winkel aus 360 : Seiten, Stufe aus der Karte).

- Kapitel Variablen (Routen `variable-1/2/3`, `tabelle-1/2`, Text-Aufgaben; Strang `algorithmen`, Band 9-10, für #495 Kap. 5):
  - `variable` → `variable-1` (Turtle-Spirale: seite = 20, in der Schleife seite = seite + 10 ergänzen; eine Zeile,
    `hoechstens-geaendert:1`), `variable-2` (Labyrinth: schritte zählt die Felder bis zur Wand, zwei Gänge
    verschieden lang, Prüfung `zaehlt-felder:schritte`), `variable-3` (Labyrinth: eine eigene Variable anlegen und
    `while schritte < zahl:` vergleichen; Ziel mitten im Gang, `benutzt-block:vergleich`, `wert:zahl=4`).
  - Ablaufverfolgung (Trace-Tabelle) → `tabelle-1` (Turtle: seite und laenge nach Zeile 7; die Falle: Zeile 6 rechnet
    mit dem alten seite), `tabelle-2` (Labyrinth: schritte und der Wahrheitswert frei = not wand_voraus() nach Zeile 6;
    die Falle: frei in der letzten Reihe). Die Aufgabe nennt die Zeile und die Variablen; die Hilfe erklärt das Wort
    „Ablaufverfolgung“ auf der Seite.
  - Zur Laufzeit: Zahlen aus Rechnungen im Bereich des Befehls (`fail-value-range`), Wiederholung höchstens 100,
    Variablen höchstens ± 1 000 000; der Zähler von `for` ist keine Variable (`fail-text-counter-use`).
  - Erklärung: „=“ heißt „bekommt den Wert“, nicht „ist gleich“ (Beispiel `punkte`, nicht die Lösung).
  - Die Sprache kann dafür: `name = …`, `+=`/`-=`, `+ - *`, Vergleiche `== != < > <= >=`, Variablen als Zahl in
    Befehlen und in `range(…)`. Toolbox-Einträge nur für Text: `setze`, `variable`, `rechne`, `vergleich`.
    Wahrheitswerte: `frei = not wand_voraus()` oder `x = a < b` gibt eine Variable mit True/False, die in `while`/`if`
    als Bedingung stehen darf; eine Variable bleibt bei ihrer Art (`fail-text-variable-type`). `True`/`False` als
    Wort im Code gibt es noch nicht (`fail-text-true`, nach `=`: `fail-text-true-assign`). Ein Startprogramm einer
    Text-Aufgabe muss sich als Text lesen lassen (`problem-text-start`).
  - Anzeige: jede Variable als Kiste mit `#` in Blau (#2f5fb3, Datentyp-Farbe „Zahl“ der anderen Apps), ein
    Wahrheitswert mit ✓/✗ in Grün (#23704a) und True/False, Name und Wert, unter der Welt (`src/ui/Variables.vue`).

- Kapitel Unterprogramme (Routen `unterprogramm-1`, `parameter-1/2`, Text-Aufgaben; Strang `algorithmen`, Band 9-10,
  für #495 Kap. 5):
  - `unterprogramme` → `unterprogramm-1` (Turtle: das ausgeschriebene Quadrat als `def quadrat():` und 3 Aufrufe in
    einer Schleife, drei Quadrate nebeneinander; Prüfungen `bild-gleich`, `unterprogramm:quadrat:0`).
  - `parameter` → `parameter-1` (Turtle: `def quadrat():` mit fester 40 bekommt den Parameter seite, Aufrufe 20/40/60,
    ineinander liegende Quadrate; `unterprogramm:quadrat:1`), `parameter-2` (Labyrinth: `def gang(laenge):` geht erst
    nur einen Schritt; Schleife über laenge und Aufrufe gang(4), gang(2), gang(3) mit Drehungen; `ziel-erreicht`,
    `unterprogramm:gang:1`; die Aufgabe sagt, dass das Feld, auf dem Kiko steht, nicht mitzählt).
  - Die Sprache: `def name(p, q):` ganz links, vor dem ersten Aufruf (sonst `fail-text-def-later`), kein `return`,
    kein def im def; Aufruf `name(…)` mit so vielen Werten wie Parametern (`fail-text-call-arg(s)`); in einem def darf
    ein def weiter unten aufgerufen werden (wie in Python). Variablen und Zähler in einem def sind lokal wie in Python,
    ein def sieht nur seine eigenen und die des Programms; eine Variable des Programms im def zu ändern, meldet
    `fail-text-def-global`, ein unbekannter Name im def `fail-text-not-param`; mehr als 50 Aufrufe
    ineinander stoppen den Lauf (`fail-calls-deep`). Toolbox nur für Text: `unterprogramm` (def ohne Parameter, der
    Aufruf), `parameter` (mit Parametern; ein Parameter ist im def eine Variable, auch ohne `variable`).
  - Die Kisten zeigen beim Lauf auch die Parameter des laufenden Unterprogramms (Toolbox mit `parameter`).
  - Rückmeldungen der Prüfung (vor dem Lauf): `fail-proc-missing`, `fail-proc-params`, `fail-proc-empty` (tut
    nichts), `fail-proc-param-unused` (ein Parameter wird nicht gelesen), `fail-proc-unused` (nie aufgerufen, mit dem
    Hinweis auf einen eingerückten Aufruf).
  - Die Erklärung und das Kästchen der Befehle nennen den Parameter `wert`, die Aufgaben ihren eigenen Namen.

- Kapitel Felder (Routen `feld-1` bis `feld-4`, Welt `feld`, nur Text; Strang `daten`, Band 9-10, für #496 Kap. 2):
  - `feld-array` → `feld-1` (Fächer füllen: Schleife über `len(feld)`, `feld[i] = i * 2`; zwei Rätsel mit 5 und 8 Fächern,
    Prüfung `feld-gleich`), `feld-2` (Summe: `feld-summe:summe`, drei Rätsel), `feld-3` (Das Größte: `if feld[i] > groesste:`,
    `feld-maximum:groesste`, das Größte steht jedes Mal woanders), `feld-4` (Tauschen: erstes und letztes Fach mit der
    Hilfsvariable `merk`, `feld-gleich`, letztes Fach `feld[len(feld) - 1]`).
  - Die Welt: 1 bis 12 Fächer mit ganzen Zahlen −999 bis 999, gezählt ab 0 wie in Python; `config.werte` ist der Anfang,
    `config.ziel` (optional) das, was `feld-gleich` am Ende erwartet und die Seite grau gestrichelt unter den Fächern zeigt.
    Es gibt keine Blöcke und keine Befehle der Welt, nur `feld[i]` lesen, `feld[i] = …` schreiben, `len(feld)`; die
    Toolbox nennt `feld` (und die Text-Einträge `setze`, `variable`, `rechne`, `vergleich`, `wiederhole`, `wenn`).
  - Der Zähler von `for i in range(…)` ist hier eine Zahl, die man lesen darf (0, 1, 2 …) und die in den Kisten
    steht; in den anderen Welten bleibt er unlesbar (`fail-text-counter-use`). Ein Fach, das es nicht gibt, stoppt den
    Lauf mit `fail-index-range` (nennt die Nummern der Fächer).
  - Die Aufgaben haben mehrere Rätsel mit verschiedener Länge (auch 1 und 12 Fächer), verschiedenem Größten und Minuszahlen,
    damit weder eine feste Zahl von Fächern noch ein festes Fach reicht; dazu `benutzt-block:wiederhole`. Das erste
    falsche Fach und der Sollwert stehen in der Rückmeldung. Die Aufgabentexte nennen die Schritte, aber nicht die
    Zeile der Lösung (die steht in den Hinweisen). `feld` gehört nur in die Toolbox der Welt `feld`, und `feld-gleich`
    braucht in jedem Rätsel ein `ziel` (die Prüfung der Aufgabe meldet beides).

- Kapitel Testen (Routen `testen-1/2`, Blöcke; Strang `algorithmen`, Band 9-10, für #495 Kap. 5):
  - `programm-testen` → `testen-1` (Programm dreht an Wänden nur rechts; 4 Rätsel, eines verlangt links), `testen-2`
    (Programm mit festen Zahlen 4 / 2; 4 Rätsel, in einem ist der zweite Gang 3 lang). Je höchstens 1 Rätsel wählen.
  - Muster: Prüfung `testfall-findet-fehler` mit `testen.auswahl` (weniger als alle) und den Prüfungen der Welt;
    das Startprogramm ist fest und scheitert in mindestens einem, gelingt in mindestens einem Rätsel. „Start“ läuft nur
    in den gewählten Rätseln; gelöst, sobald eines den Fehler zeigt („Fehler gefunden! In Rätsel n …“). Aktion
    `testen` wählt ein Rätsel (bei `auswahl` 1 eine Radio-Gruppe aller Rätsel, sonst ein Kästchen für das gezeigte).
    `testen.fehler` nennt nach dem Finden die Ursache; ab dem 2. Versuch fragt die Rückmeldung, warum die Testfälle
    davor nichts zeigen konnten. Reiter: „!“ = zeigt den Fehler, „–“ = Programm klappt hier (nicht ✓/✗). Begriff:
    „Testfall“ = ein Rätsel, mit dem man testet. Die Antworten der beiden Aufgaben liegen auf verschiedenen Rätseln.
    Validierung: Programm in Blöcken, keine Prüfungen des Aufbaus, `auswahl` höchstens so groß wie die Zahl der
    Rätsel, die das Programm löst.

- Kapitel Webseiten (Welt html, Routen `html-1` … `html-8`, Daten `src/data/challenges/html-*.json`; Strang
  `sprachen-automaten`, Band 9-10, für den Explainer `informatik-html-css` aus #504):
  - `syntaxfehler-finden` → `html-1` (HTML: falsches End-Tag, falsch verschachtelt, nicht geschlossen), `html-2` (CSS:
    fehlendes `;`, fehlender `:`, fehlende `}`); Startcode mit Fehlern, „Prüfen“ nennt einen nach dem anderen.
  - `html-grundgeruest` → `html-3` (Steckbrief: h1, p, ul mit 3 li), `html-4` (h2, ol mit 3 li, strong im li).
  - `html-grundgeruest` auch → `html-9` (Dokument-Modus `dokument: true`: aus dem Inhalt ein ganzes Dokument machen;
    die Prüfung des Gerüsts nennt Doctype, `<html>`, `<head>`, `<body>`, genau ein `<title>`, was wohin gehört;
    `dom-passt` mit `html` lang, `head title`, `body h1`, `body img`).
  - `html-attribute-und-links` → `html-5` (Link mit href), `html-6` (Bild `kiko.svg` mit src und alt).
  - `css` → `html-7` (Farbe, Ausrichtung, Größe, Klasse), `html-8` (Klasse statt Element: verdeckte Seiten).
  - `syntax-und-semantik` erklärt der Explainer; hier nur indirekt (Syntaxfehler gegen „Seite zeigt Falsches“).

## Content structure

- Routen (`src/app.yaml`): 27 eingebaute Aufgaben (acht zum Bauen, drei Vorhersagen, acht Darstellen, acht Webseiten) und `autoren` (Autorenseite: JSON prüfen, ausprobieren, Link
  kopieren). Mit `?c=` in der Adresse zeigt die Werkstatt die Challenge aus dem Link (Weg A); sie gilt für den ganzen
  Besuch, ein Klick auf eine Route der Liste startet einen neuen Besuch ohne `c`.
- „Start“ spielt alle Rätsel nacheinander (animiert) und hält beim ersten, das scheitert; ein Start ist ein Versuch.
- Jede Aufgabenseite: Titel, Aufgabe, Blockzahl, Rätsel als Reiter (erklärt, wenn mehr als eins), „So funktioniert die
  Werkstatt“ (offen bei der ersten Route), „Blöcke in dieser Aufgabe“ (Schlüssel `explain-<block>` in den
  Message-Dateien), Welt, Steuerung, Rückmeldung, Hinweise, Editor, Rückweg und Ergebniszeile.
- Auf dem Gerät (`src/ui/progress.ts`): gelöste Aufgaben und das letzte Programm je Aufgabe (höchstens 50).
- Eine Challenge (Schema `public/schemas/challenge.v1.schema.json`): `id`, `title`, `task`, `world {type, version,
  config}`, `toolbox`, `start`, `limits {blocks, steps}`, `tests[]`, `checks[]`, `hints[]`, `view`, `back`.
- Jede eingebaute Challenge hat eine Musterlösung `src/data/solutions/<id>.json` (IR) und mindestens zwei Playthroughs
  `src/playthroughs/<id>-*.yaml`: gelöst, und ein typischer Fehler mit Rückmeldung.
- Sensor `weg-frei` („Weg frei?“) für Einsteiger statt „nicht Wand voraus?“ (Labyrinth 3).
- Lückenaufgaben: Befehle im Startprogramm mit `"locked": true` sind fest (nicht verschiebbar, nicht löschbar, ihre
  Fragen auch); Lernende füllen nur die Lücken (Labyrinth 5).
- Das Ziel beendet das Programm nicht: Blöcke nach dem Ziel laufen weiter (eine zu große Zahl in „wiederhole“ stößt an
  die Wand). Pflichtblöcke mit `benutzt-block:<block>`, damit das Konzept der Aufgabe nicht umgangen wird.
- Das Schrittlimit (`limits.steps`) zählt Befehle der Welt; Rückmeldung „Nach … Befehlen“.
- Eine Challenge mit bedingter Schleife („solange“) hat mindestens drei Testfälle, damit fest codierte Schritte nicht
  bestehen. Zählschleifen erzwingt `limits.blocks` (ein Testfall genügt).
- Welt Turtle: `world.config.ziel` ist das Zielbild als Programm; Prüfung `bild-gleich` (Abstand höchstens 2, Farbe
  zählt nicht); die Rückmeldung nennt die Stelle (x|y), an der das Bild abweicht. Fläche 200 × 200 Pixel, Start ohne
  Angabe in der Mitte, Blick nach oben. Zielbild nur mit Zahlen im Bereich der Blöcke, höchstens 200 Linien.

- **Vorhersage** (Prüfung `vorhersage`, allein in `checks`): Das Startprogramm ist fest und nur zu lesen (Editor
  `readOnly`, darunter „Das Programm als Text“). Labyrinth: Lernende setzen den Weg Feld für Feld (nur Nachbarfelder
  des letzten, keine Wand; ein Schritt ist ein Feldwechsel, Drehen zählt nicht), per Klick auf die Karte oder mit den
  Knöpfen „nach oben/rechts/unten/links“ (Richtung auf der Karte, nicht Kikos Blick). Turtle: ein Bild unter 3–4;
  die falschen schreibt der Autor in `vorhersage.bilder` (2–3 Programme mit typischen Fehlern), die Reihenfolge kommt
  aus dem Seed. „Start“ ohne Vorhersage zählt keinen Versuch. Die Rückmeldung nennt den ersten Schritt (Labyrinth)
  bzw. die erste Linie (Turtle), an dem Vorhersage und Lauf auseinandergehen (`fail-predict-*`). Das Programm muss in
  jedem Rätsel ohne Fehler bis zum Ende laufen (der Validator prüft es). Modellvorhersage statt Musterlösung:
  `src/data/solutions/<id>.json` ist eine Liste je Rätsel (Labyrinth: Felder als "x,y" ab 0; Turtle: Nummer des Bildes
  bei Seed 1), eingetragen in `PREDICTIONS` von `src/data/index.ts`.
- Vorhersage-Seite (nach dem Lernenden-Check): Hilfe offen, „Blöcke in dieser Aufgabe“ mit `explain-predict-<block>`, wo
  `explain-<block>` vom Ändern der Zahlen spricht. „Das Programm als Text“ steht über der Karte (bei 360 px direkt über ihr); während eines Laufs
  ist der Block, der dran war, im Editor und in der Textfassung markiert (der Kern nummeriert das Programm, `b1` …).
  Der Knopf heißt „Ein Befehl“ statt „Ein Schritt“, weil „Schritt“ hier ein Feldwechsel ist. Während eines Laufs (auch
  angehalten) lässt sich die Vorhersage nicht ändern. Ein Klick auf ein Feld, das nicht geht, sagt warum. Der Lauf hält am
  ersten abweichenden Schritt (bzw. an der ersten abweichenden Linie): Der Rest der richtigen Antwort bleibt verborgen,
  der markierte Block zeigt, wo im Programm es war. Kikos Weg als orange Linie, das abweichende Feld rot umrandet.

- **Webseite** (Welt html, `view: "text"`, `start: null`): `world.config` = `html`, `css` (Startcode), `erwartet[]`
  (`selektor` aus Element, #id, .klasse, `:nth-child(n)` und Leerzeichen; `anzahl` mindestens, 0 = keins; `text` mit dem Text
  der Kinder, `*` = irgendein Text; `attribut`, Wert `*` = vorhanden und nicht leer, href ohne/mit `/`, src mit/ohne `./`;
  `meldung` {de, en}: was Lernende lesen, in einfachen Worten (jede eingebaute Erwartung hat eine; ohne sie nennt die
  Meldung den Selektor, den Lernende in HTML-Aufgaben noch nicht kennen); `stil` mit berechneten Werten, Farben als Name/#rgb/rgb()), `bearbeiten` (`beides`, `html`,
  `css`). Prüfungen `syntax-ok` (Kern, `src/core/worlds/syntax.ts`: strenger als Browser, jedes Element wird
  geschlossen; Meldung „HTML, Zeile n: …“) und `dom-passt`. Bei `bearbeiten: "css"` sind `tests[].config.html` verdeckte
  Seiten mit eigenem `erwartet`; das CSS der Lernenden muss dort auch passen. Musterlösung `src/data/solutions/html-N.json`
  = Code und die DOMs, die ein Browser dafür berechnet (Skript: Code in die Felder, „Prüfen“, DOM der Vorschau-iframes
  lesen); `HTML_SOLUTIONS` in `src/data/index.ts`. Playthroughs geben Code und DOM als Aktionen `code` und `pruefen`.
- Syntaxprüfung (nach den Prüfungen): Werte immer in Anführungszeichen, jedes Element geschlossen, leere Elemente ohne
  End-Tag, kein `<p/>`; nichts Blockartiges in `<p>`, `<li>` nur in Listen, kein Link im Link; CSS mit `@media`,
  Zeichenketten, `url()`, eigenen Eigenschaften (`--x`); unbekannte Eigenschaften, Farbnamen und Zahlen ohne Einheit
  sind Fehler (Tippfehler). Links in der Vorschau öffnen nie (`href` wird zu `data-href`; der Schnappschuss liest es als
  `href`).
- Reparier-Aufgaben (Wunsch der Person): ein Zielbild (`ziel`, die richtige Seite neben der Vorschau, ohne Code), die Zahl
  der Fehler im Auftrag, und jeder Fehler macht die Seite sichtbar anders. Fehler, die der Browser still repariert
  (`</h2>` nach `<h1>`, `</p></strong>`, ein offenes `<p>` am Ende, ein fehlendes `}` am Ende), taugen nicht; jeden
  Fehler einzeln im Browser gegen das Zielbild prüfen (Skript: richtigen Code mit genau diesem Fehler rendern,
  berechnete Stile vergleichen).
- Aufgaben mit verdeckten Seiten prüfen auch, was *nicht* gestaltet werden darf (html-8: gleiches Element mit und ohne
  Klasse), sonst besteht CSS mit Element-Selektoren.
- Eingebaute Bilder für die Welt html liegen in `public/bilder/` (die Vorschau hat `<base href=…/bilder/>`): `kiko.svg`,
  und die Piktogramme ohne Text `waffel.svg`, `saft.svg`, `kuchen.svg`, `los.svg` (Kasse des Schulfests, #494), `buch.svg`
  (Bibliothek, #498); selbst gezeichnet, 64 × 64, CC BY 4.0. Neue Bilder ebenso: ohne Text, Kommentar mit Lizenz.

## Terminology

- Lernende mit „du“ / „you“, einfache Sprache (ISO 24495), Plain English.
- Für Lernende „Aufgabe“ (en „task“), nicht „Challenge“; die Testfälle einer Aufgabe heißen „Rätsel“ (en „puzzle“), als Reiter über dem Bild; „Block“; Kiko, ein Roboter.
- Blocktexte Turtle: `gehe … Pixel`, `drehe dich um … Grad nach links/rechts`, `Stift hoch`, `Stift runter`,
  `nimm die Farbe …`; en: `move … pixels`, `turn left/right by … degrees`, `pen up`, `pen down`, `use the colour …`.
- Koordinaten: de „Feld (4|2)“ bzw. „(50|100)“, en „square (4, 2)“ bzw. „(50, 100)“.
- Blocktexte: `gehe vorwärts`, `drehe dich nach links`, `drehe dich nach rechts`, `wiederhole … mal`, `solange … tue`, `wenn … dann … sonst`, `Wand voraus?`; en: `move forward`, `turn left`, `turn right`, `repeat … times`, `while … do`, `if … then … else`, `wall ahead?`.
- Felder heißen nach Spalte und Zeile: „Feld (3|2)“, Zählung ab 1 von links oben.
- Text: „Dein Programm (Python)“, „Befehle in dieser Aufgabe“, „Zeilen: n von höchstens m“ (statt „Blöcke“; `hoechstens-bloecke` zählt Anweisungen, in den Text-Aufgaben eine je Zeile), Erklärungen
  `explain-text-<block>` in der Schreibweise des Codes. „Programm“ in der Auswahl (`choice-name-text`).
- Darstellungen: „Struktogramm“, „Programmablaufplan“ (en „flowchart“), „Pseudocode“; „Vorlage“ (en „template“);
  „Strukturblock“ im Struktogramm, „Kasten“ im PAP („Start“ ist der 1., die untere Schleifenbegrenzung zählt mit), „Zeile“ im Pseudocode; „Schleifenbegrenzung“ (en „loop limit“). Pseudocode-Schlüsselwörter groß:
  WIEDERHOLE n MAL / ENDE WIEDERHOLE, SOLANGE … TUE / ENDE SOLANGE, WENN … DANN / SONST / ENDE WENN, BEFEHL / ENDE BEFEHL;
  en REPEAT n TIMES, WHILE … DO, IF … THEN / ELSE, END …; Befehle in den Worten der Blöcke, Bedingungen ohne „?“.
- Vorhersage: „Deine Vorhersage“ (en „Your prediction“), „Schritt“ = ein neues Feld (en „step“), „Linie“ (en „line“).
- Feld (en „array“), Fach (en „locker“), Nummer des Fachs (en „index“), gezählt ab 0; in den Texten `feld[i]`, `len(feld)`.
- Unterprogramm (en „subprogram“), Parameter (en „parameter“), Aufruf (en „call“); in den Texten `def name():`.
- Ablaufverfolgung (en „trace table“), „Reihe“ (en „row“) = ein Lauf der Zeile, „Kiste“ (en „box“) = Variable in der
  Anzeige, „Wahrheitswert“ (en „truth value“) True/False.
- Himmelsrichtungen nur in Rückmeldungen zur Drehung, sonst „vorne / links / rechts aus Sicht des Roboters“.

## Exercise patterns

- **Challenge-Muster**: Welt + Aufgabe + Toolbox + Grenzen + Testfälle + Prüfungen. Die Kompetenz steckt in Toolbox,
  `limits.blocks` und Testfällen. Beispiel `src/data/challenges/labyrinth-2.json`: höchstens 3 Blöcke, zwei Gänge
  verschiedener Länge.
- Rückmeldung bei Fehlschlag nennt Testfall, Feld und was passiert ist („Testfall 2: Der Roboter stößt in Feld (4|2) an
  die Wand.“). Texte in `src/messages/<lang>.json`, Schlüssel `fail-*`.
- Hinweise (`hints`) gehen vom Allgemeinen zum Konkreten, höchstens drei.
- **Vorhersage-Muster**: Programm fest, Lernende sagen den Lauf voraus (siehe Content structure). Die Kompetenz steckt im
  Programm: Zählschleife, die vor der Wand endet; Drehung, nachdem Kiko sich schon gedreht hat; „solange“ und „wenn“,
  deren Ausgang von der Karte abhängt. Beispiel `src/data/challenges/vorhersage-1.json`, Playthroughs
  `vorhersage-1-geloest.yaml` und `vorhersage-1-falsch-abgebogen.yaml`.

- **Darstellung-wählen-Muster** (`vorhersage: { ansicht, programme }`, jede Welt, genau ein Testfall): Blöcke gegeben
  (oder mit `vorlage` eine andere Darstellung, dann ohne Blöcke), Lernende wählen unter 4 Darstellungen; die falschen
  sind typische Fehler (Drehrichtung, Zahl, was in der Schleife steht, DANN/SONST, fehlendes „nicht“). Reihenfolge aus
  Seed und Aufgaben-id. Die Rückmeldung nennt den ersten anderen Strukturblock/Kasten/die erste andere Zeile
  (`fail-choice-<ansicht>`); stimmen die Worte und nur die Stelle (in der Schleife oder danach) nicht, sagt sie das (`fail-choice-nesting-<ansicht>`, ebenso `fail-not-like-nesting-<ansicht>`). Jeder Aufgabentext erklärt die Sinnbilder, die die Seite zeigt (Seiten werden einzeln geöffnet). Das graue Zielbild der Turtle ist bei der Auswahl verdeckt (es verriete die Drehrichtung). Beispiel `struktogramm-1.json`, Playthroughs `struktogramm-1-*.yaml`.
- **Nach-Vorlage-bauen-Muster** (`vorlage`, Prüfung `wie-vorlage` plus die Prüfung der Welt, `ansichten` mit derselben
  Ansicht): Lernende bauen das Programm der Vorlage in Blöcken; nach dem Lauf (erst sehen, was das Programm tut) prüft die Werkstatt den Aufbau
  (`fail-not-like-<ansicht>`, mit dem Satz, dass Kiko trotzdem das Richtige tun kann: gleichwertige Programme gelten hier nicht). Hinweise fragen, statt die Vorlage vorzulesen. Modelllösung = `vorlage.programm`. Beispiel `struktogramm-2.json`.

- **Ablaufverfolgung-Muster** (`vorhersage: { tabelle: { zeile, variablen } }`, `view: "text"`, Prüfung nur
  `vorhersage`, ein Testfall): Programm fest (Text nur zum Lesen), nach jedem Lauf der Zeile (sie setzt eine Variable)
  tragen Lernende 1–3 Werte ein; die Zeile läuft 1- bis 12-mal. Die Tabelle beginnt mit einer Reihe, Lernende fügen
  Reihen an („Reihe dazu“, Aktion `reihe` mit `dazu`/`weg`): So verrät sie nicht, wie oft die Schleife läuft.
  Angenommen werden Leerzeichen, `+3`, true/wahr, false/falsch; „-“ heißt „noch kein Wert“. Kiko hält in der ersten
  Reihe mit falscher Zelle an (oder dort, wo die Zeile öfter läuft, als die Tabelle Reihen hat); `fail-trace-cell(-first)`
  nennt Reihe, Variable, Wert des Laufs und Eingabe, `fail-trace-truth` sagt bei ja/1, dass Python True/False schreibt,
  `fail-trace-count` sagt schon vor dem Lauf (kein Versuch) allgemein, dass die Anzahl der Reihen nicht zu den Läufen der Zeile passt, ohne die Zahl zu nennen. Der Wert des Laufs steht in der
  Rückmeldung, weil die Kisten ihn beim Anhalten ohnehin zeigen (entschieden nach Prüfer-Hinweis). Falsche Vorhersagen
  im Test: jede Zelle ±1, Wert der Reihe davor/danach, anderer Wahrheitswert, leer, eine Reihe zu wenig oder zu viel.
  Auf schmalen Bildschirmen steht das Programm über Welt und Tabelle; die gelaufene Zeile ist ganz hinterlegt. Modellvorhersage
  `src/data/solutions/tabelle-<n>.json` (`[{ "zellen": [[…]] }]`). Beispiel `tabelle-2.json`, Playthroughs
  `tabelle-2-*.yaml` (Aktion `zelle` mit `{ zeile, spalte, wert }`).
- **Variablen-Muster** (Text, Toolbox mit `setze`): Startcode mit der Variablen, Lernende ergänzen die Zeile, die
  sie verändert; geprüft mit dem Bild (Turtle) oder `wert:name=zahl` / `zaehlt-felder:name` (Labyrinth, zwei
  Rätsel verschieden lang, damit eine feste Zahl nicht reicht). Rückmeldung `fail-variable-*` nennt Soll und Ist.
- **Text-Muster** (`view: "text"`, Welt Labyrinth oder Turtle, nicht mit `vorhersage`): Lernende schreiben das Programm
  als Text; `start` ist der Startcode (die Seite zeigt ihn als Text in ihrer Sprache), `null` heißt leeres Feld.
  `hoechstens-bloecke` zählt Befehle. Ein Schreibfehler zählt als Versuch und nennt Zeile und Grund; sonst läuft Kiko,
  die zuletzt gelaufene Zeile ist markiert. Modelllösung als Programm in `src/data/solutions/` (das Prüfskript liest
  auch `.py`). Beispiel `text-1.json`, Playthroughs `text-1-*.yaml` (Aktion `text`).
- Ansicht „text“ (Python) gibt es auch als Reiter (`ansichten`), Vorlage und Auswahl; gezählt wird nach Zeilen des Texts.

## Figures

- Labyrinth: Felder 40 × 40, Spalten- und Zeilennummern am Rand, Wand dunkel, Weg hell, Ziel grün mit Fahne, Spur als
  Punkte. Turtle: Fläche 200 × 200 mit Skala alle 50, Zielbild grau und breit, gezeichnete Linien in vier Farben.
- Kiko steht aufrecht; das gelbe Dreieck am Kreis zeigt die Blickrichtung (Name und Aussehen festgelegt, #495 übernimmt
  sie; nicht ändern). Datei `public/kiko.svg`, Komponente `src/ui/worlds/Robot.vue`.
- Welten als SVG aus dem Zustand (`src/ui/worlds/<id>/View.vue`); Farben aus CSS-Variablen der App, Kontrast ≥ 3:1
  für Wände und Figur. Jede Welt liefert `describe` als Text für Screenreader.
- Der Roboter (`src/ui/Robot.vue`) ist selbst gezeichnet (SVG), wiederkehrendes Bild des Epics.
- Ansichten (`src/ui/views/`): Struktogramm nach DIN 66261 (Schleife als Balken links, Verzweigung mit Dreieck „ja“
  links, „nein“ rechts, Aufruf mit Doppelstrichen, leerer Zweig ∅), PAP nach DIN 66001 (Start/Ende abgerundet, Raute,
  Zählschleife zwischen Begrenzungssymbolen, „solange“ als Raute mit Rückpfeil links und „nein“ rechts vorbei),
  Pseudocode als Liste. In Originalgröße gezeichnet (gleiche Schrift in allen), Textalternative ist der Pseudocode.
- Blockly-Medien aus `public/blockly-media/` (Apache 2.0, NOTICE).

- Zum Ausdrucken (`public/karten/<lang>/`): Befehlskarten (2 Seiten) und Spielfeld, A4, schwarz-weiß lesbar, erzeugt
  von `scripts/build-cards.ts` aus den Blocktexten der Message-Dateien und den Blockfarben (`npm run build:cards`;
  ein Test meldet veraltete Karten).

## Sources

- DIN 66261 (Struktogramm), DIN 66001 (Programmablaufplan): nur die Sinnbilder.
- Lernlandkarte Informatik (geöffnet 2026-11-26, wieder 2026-11-29). Blockly 13.4.0 (Apache 2.0). Blockly Games (Apache 2.0) nur als
  Vorbild für Labyrinth und Turtle, keine Dateien übernommen.

## Adding a chapter or round

- Neue Challenge: `src/data/challenges/<id>.json` nach Schema, `src/data/solutions/<id>.json` (bei einer Vorhersage die
  Modellvorhersage, in `PREDICTIONS`), beide in `src/data/index.ts` eintragen, Route in `src/app.yaml` (de und en), zwei Playthroughs (gelöst, typischer Fehler),
  `lernapps check`, Commit. Neue Blöcke brauchen `block-<id>` und `explain-<id>` in beiden Message-Dateien.
- Neue Welt: Kern `src/core/worlds/<id>.ts` (Schnittstelle `World` in `src/core/worlds/types.ts`), Ansicht und Blöcke
  in `src/ui/worlds/<id>/` (Zahlenfelder der Befehle in `ARGS` von `src/ui/editor/blocks.ts`), `$defs` und
  `world.oneOf` im Schema, Eintrag in beiden Registries, drei Challenges, arc42-Prosa, ein PR. Danach
  `npm run build:check-script` (ein Test meldet ein veraltetes Prüfskript) und eine neue Version der Welt nur als neues
  Modul: alte Versionen bleiben, damit alte Links laufen.

## Rules learned from mistakes

- Ein Auftrag, der etwas Neues verlangt (Tabelle ausfüllen, Testfälle wählen, Unterprogramm schreiben), nennt in
  nummerierten Schritten, was zu tun ist und wann man „Start“ drückt, und erklärt Fachwörter dort, wo sie vorkommen
  (Ersteller-Hinweis zu „Zwei Kisten im Blick“: „Vorhersage für die Variablen“ war aus dem Text nicht klar). Der
  Aufgabentext hat höchstens 400 Zeichen; die Schritte stehen dann im Text, die Erklärung im Hilfe-Kasten.
- Eingabefelder haben den passenden Typ (mobil): Ganze Zahlen öffnen die Zahlentastatur (`inputmode="numeric"`), ein
  Wahrheitswert ist eine Auswahl (True/False) statt Tippen, Spalten mit negativen Zahlen oder Strich bekommen die
  normale Tastatur (`traceKinds`); ein Klick oder Tipp in ein Feld markiert den Inhalt, damit er leicht überschrieben
  wird. Neue Eingabefelder folgen dem (Ersteller-Hinweis).
- Ein Ergebnis, dessen Anzahl Lernende selbst bestimmen (Reihen einer Ablaufverfolgung), meldet bei falscher Anzahl
  eine allgemeine Meldung vor dem Lauf, ohne die Zahl zu nennen (`fail-trace-count`).
- Englisch in der Welt html: „opening tag“ und „closing tag“ (einmal „also called start tag and end tag“), „void
  element“ für Elemente ohne End-Tag (KS3-üblich). Bilder sind in der Vorschau standardmäßig 64 px breit
  (`:where(img)`, jede Regel der Lernenden gewinnt), damit das 128-px-Piktogramm den Text darunter nicht aus der
  Vorschau schiebt.
- Das Prüfskript prüft in der Welt html eine Lösung `{ html, css, doms }` (Code und das DOM der Vorschau je Rätsel, so
  wie der Browser es berechnet, `src/data/solutions/html-n.json`); ein End-Tag mit Angaben (`</a href="…">`) meldet die
  Syntaxprüfung (`fail-syntax-html-end-attr`).
- Der Kern ändert sich → `npm run build:check-script`, sonst schlägt der Test des Prüfskripts fehl (auch bei geänderten
  Message-Dateien).
- Lernende bauen von oben nach unten und legen Blöcke unter das Programm (#495): Der Editor hängt einen Block, der
  unter dem Programm (oder per Tastatur ohne Platz) abgelegt wird, ans Ende; lose Blöcke tragen ein Warnzeichen und
  stehen gezählt unter der Arbeitsfläche. Die Arbeitsfläche fasst mindestens 10 Blöcke.
- Die Zeile für die Lehrkraft nennt den Titel, nicht die interne id.
- Das Ziel beendet das Programm nicht (#495). Stößt Kiko nach dem Ziel an eine Wand, sagt `fail-wall-after-goal` das.
- Texte in `src/app.yaml` enthalten keinen Code in Backticks (die Prüfung der App lehnt ihn ab).
- Ein Abschnitt der Startseite verlinkt keine Route (`app/#…`): Der Test der Runtime erwartet genau einen Link je Route.

- Testfälle zählen ab 1; Testfall 1 ist `world.config` selbst, Testfall n ≥ 2 ist `tests[n-2]` (`configAt`). Ein Versatz um eins ließ Testfall 1 die Karte von Testfall 2 zeigen.
- Zahlen in Ansagen formatiert der Translator nach Sprache („1.000“); Playthroughs erwarten die formatierte Zahl.
