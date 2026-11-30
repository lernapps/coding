// The learning path: the tasks of the workshop in chapters and stages, in the order a learner is advised to take them.
// A task belongs to exactly one place (a test checks it); a new task gets its place here. Chapters 1 to 9 are the path,
// the web pages are a side path. The stage says how hard a task is (STAGES). Texts in German and English.

/** A text in both languages of the app. */
export interface Words {
  de: string;
  en: string;
}
const w = (de: string, en: string): Words => ({ de, en });

/** The three stages of a chapter: what a task of the stage asks. */
export const STAGES: readonly { n: 1 | 2 | 3; name: Words; what: Words }[] = [
  {
    n: 1,
    name: w("Einstieg", "Start"),
    what: w(
      "Ein kleiner Schritt: lesen, auswählen oder eine Zeile ändern. Leicht.",
      "One small step: read, choose or change one line. Easy.",
    ),
  },
  {
    n: 2,
    name: w("Üben", "Practise"),
    what: w(
      "Selbst bauen oder schreiben, oft mit mehreren Rätseln, und genau ein neuer Gedanke. Mittel.",
      "Build or write it yourself, often with several puzzles, and exactly one new idea. Medium.",
    ),
  },
  {
    n: 3,
    name: w("Anwenden", "Apply"),
    what: w(
      "Zwei Gedanken zusammen oder eine Falle zum Finden. Schwer.",
      "Two ideas together, or a trap to find. Hard.",
    ),
  },
];

export interface PathTask {
  /** The route and challenge id. */
  id: string;
  stage: 1 | 2 | 3;
  /** What the task practises, for the line "Das übst du". */
  practises: Words;
}
export interface Chapter {
  /** The id of the chapter ("variablen"); the number is its place in the path (0 for the side path). */
  id: string;
  n: number;
  /** The chapter's name in a title ("Variablen"). */
  short: Words;
  title: Words;
  /** What learners can do after the chapter. */
  goal: Words;
  /** The chapter that is advised before this one (an advice, nothing is locked), or null. */
  after: string | null;
  tasks: PathTask[];
}

const task = (id: string, stage: 1 | 2 | 3, de: string, en: string): PathTask => ({
  id,
  stage,
  practises: w(de, en),
});

export const CHAPTERS: readonly Chapter[] = [
  {
    id: "bloecke",
    short: w("Blöcke", "Blocks"),
    n: 1,
    title: w("Blöcke: erste Schritte", "Blocks: first steps"),
    goal: w("Befehle ordnen und wiederholen.", "Put commands in order and repeat them."),
    after: null,
    tasks: [
      task("labyrinth-1", 1, "Befehle in die richtige Reihenfolge bringen", "Putting commands in the right order"),
      task("turtle-1", 1, "Eine Figur aus Befehlen zeichnen", "Drawing a shape from commands"),
      task(
        "labyrinth-2",
        2,
        "Gleiche Befehle mit „wiederhole“ kürzer schreiben",
        "Writing the same commands shorter with “repeat”",
      ),
      task("turtle-2", 2, "Ein Quadrat mit einer Wiederholung zeichnen", "Drawing a square with one repeat"),
      task("turtle-3", 2, "Wiederholungen ineinander: eine Blume zeichnen", "Repeats inside repeats: drawing a flower"),
    ],
  },
  {
    id: "bedingungen",
    short: w("Bedingungen", "Conditions"),
    n: 2,
    title: w("Bedingungen", "Conditions"),
    goal: w("Wiederholen, bis etwas eintritt, und verzweigen.", "Repeat until something happens, and choose."),
    after: "bloecke",
    tasks: [
      task(
        "labyrinth-3",
        2,
        "Wiederholen, bis etwas eintritt („solange“)",
        "Repeating until something happens (“while”)",
      ),
      task("labyrinth-4", 3, "Je nach Wand entscheiden („wenn … sonst“)", "Deciding by the wall (“if … else”)"),
      task("labyrinth-5", 3, "Wiederholung und Verzweigung zusammen", "Repeat and choice together"),
    ],
  },
  {
    id: "lesen",
    short: w("Lesen", "Reading"),
    n: 3,
    title: w("Programme lesen", "Reading programs"),
    goal: w("Den Ablauf eines Programms von Hand vorhersagen.", "Predict by hand what a program does."),
    after: "bedingungen",
    tasks: [
      task(
        "vorhersage-1",
        1,
        "Den Weg eines Programms von Hand vorhersagen",
        "Predicting the way of a program by hand",
      ),
      task(
        "vorhersage-2",
        2,
        "Eine Verzweigung in einer Schleife durchspielen",
        "Playing through a choice inside a loop",
      ),
      task(
        "vorhersage-3",
        1,
        "Aus dem Programm das gezeichnete Bild erkennen",
        "Recognising the picture a program draws",
      ),
    ],
  },
  {
    id: "darstellen",
    short: w("Darstellen", "Representations"),
    n: 4,
    title: w("Darstellen", "Representations"),
    goal: w(
      "Struktogramm, Programmablaufplan und Pseudocode lesen, bauen und übertragen.",
      "Read, build and translate structograms, flowcharts and pseudocode.",
    ),
    after: "lesen",
    tasks: [
      task(
        "struktogramm-1",
        1,
        "Zu Blöcken das passende Struktogramm wählen",
        "Choosing the structogram that matches blocks",
      ),
      task(
        "pap-1",
        1,
        "Zum Programm den passenden Programmablaufplan wählen",
        "Choosing the flowchart that matches a program",
      ),
      task(
        "pseudocode-1",
        1,
        "Zum Programm den passenden Pseudocode wählen",
        "Choosing the pseudocode that matches a program",
      ),
      task("struktogramm-2", 2, "Ein Programm nach einem Struktogramm bauen", "Building a program from a structogram"),
      task("pap-2", 2, "Ein Programm nach einem Programmablaufplan bauen", "Building a program from a flowchart"),
      task("pseudocode-2", 2, "Ein Programm nach Pseudocode bauen", "Building a program from pseudocode"),
      task(
        "ueberfuehren-1",
        3,
        "Ein Struktogramm in einen Programmablaufplan übertragen",
        "Translating a structogram into a flowchart",
      ),
      task(
        "ueberfuehren-2",
        3,
        "Pseudocode in ein Struktogramm übertragen",
        "Translating pseudocode into a structogram",
      ),
    ],
  },
  {
    id: "text",
    short: w("Text", "Text"),
    n: 5,
    title: w("Programmieren im Text", "Programming in text"),
    goal: w("Python lesen, ändern und schreiben.", "Read, change and write Python."),
    after: "darstellen",
    tasks: [
      task("text-1", 2, "Ein Programm als Python-Text schreiben", "Writing a program as Python text"),
      task(
        "aendern-1",
        1,
        "Fremden Code lesen und eine Richtung ändern",
        "Reading someone else's code and changing a direction",
      ),
      task(
        "aendern-2",
        2,
        "Wenige Zahlen im Code ändern, um ein anderes Bild zu bekommen",
        "Changing a few numbers to get another picture",
      ),
      task("text-2", 2, "Eine Figur mit einer Schleife als Text zeichnen", "Drawing a shape with a loop as text"),
      task(
        "ueberfuehren-3",
        3,
        "Ein Struktogramm in Python-Code übertragen",
        "Translating a structogram into Python code",
      ),
    ],
  },
  {
    id: "variablen",
    short: w("Variablen", "Variables"),
    n: 6,
    title: w("Variablen", "Variables"),
    goal: w(
      "Kisten mit Namen benutzen und verfolgen, welche Werte sie beim Ablauf haben.",
      "Use named boxes and follow which values they hold while a program runs.",
    ),
    after: "text",
    tasks: [
      task("variable-1", 1, "Eine Variable in einer Schleife wachsen lassen", "Letting a variable grow in a loop"),
      task(
        "tabelle-1",
        2,
        "Die Werte von zwei Variablen Zeile für Zeile vorhersagen",
        "Predicting the values of two variables line by line",
      ),
      task("variable-2", 2, "Mit einer Variablen mitzählen", "Counting along with a variable"),
      task(
        "tabelle-2",
        2,
        "Einen Wahrheitswert (True/False) in einer Variablen verfolgen",
        "Following a truth value (True/False) in a variable",
      ),
      task("variable-3", 3, "Eine Variable in einer Bedingung vergleichen", "Comparing a variable in a condition"),
    ],
  },
  {
    id: "testen",
    short: w("Testen", "Testing"),
    n: 7,
    title: w("Testen", "Testing"),
    goal: w("Testfälle gezielt wählen, die einen Fehler zeigen.", "Choose test cases on purpose that show a mistake."),
    after: "bedingungen",
    tasks: [
      task("testen-1", 2, "Den Testfall wählen, der einen Fehler zeigt", "Choosing the test case that shows a mistake"),
      task(
        "testen-2",
        3,
        "Fehler erkennen, die nur bei bestimmten Fällen auftreten",
        "Finding mistakes that only show in certain cases",
      ),
    ],
  },
  {
    id: "unterprogramme",
    short: w("Unterprogramme", "Subprograms"),
    n: 8,
    title: w("Unterprogramme", "Subprograms"),
    goal: w("Teile benennen und mit Parametern anpassen.", "Name parts and adapt them with parameters."),
    after: "variablen",
    tasks: [
      task(
        "unterprogramm-1",
        2,
        "Wiederkehrende Befehle als Unterprogramm schreiben",
        "Writing repeated commands as a subprogram",
      ),
      task("parameter-1", 3, "Einem Unterprogramm einen Wert mitgeben", "Passing a value to a subprogram"),
      task(
        "parameter-2",
        3,
        "Ein Unterprogramm mit Parameter für Gänge unterschiedlicher Länge nutzen",
        "Using a subprogram with a parameter for runs of different length",
      ),
    ],
  },
  {
    id: "felder",
    short: w("Felder", "Arrays"),
    n: 9,
    title: w("Felder", "Arrays"),
    goal: w("Werte in Fächern lesen und schreiben.", "Read and write values in lockers."),
    after: "variablen",
    tasks: [
      task("feld-1", 2, "Fächer mit einer Schleife füllen", "Filling lockers with a loop"),
      task("feld-2", 3, "Alle Fächer durchgehen und zusammenzählen", "Going through all lockers and adding up"),
      task("feld-3", 3, "Den größten Wert in den Fächern finden", "Finding the largest value in the lockers"),
      task("feld-4", 3, "Zwei Fächer mit einer Hilfsvariablen tauschen", "Swapping two lockers with a helper variable"),
    ],
  },
];

/** The side path: web pages with HTML and CSS, independent of the rest. */
export const SIDE: Chapter = {
  id: "webseiten",
  short: w("Webseiten", "Web pages"),
  n: 0,
  title: w("Nebenpfad: Webseiten mit HTML und CSS", "Side path: web pages with HTML and CSS"),
  goal: w(
    "Unabhängig vom Rest: eine Seite schreiben und sie sofort sehen.",
    "Independent of the rest: write a page and see it at once.",
  ),
  after: null,
  tasks: [
    task("html-1", 1, "Fehler im HTML finden und beheben", "Finding and fixing mistakes in HTML"),
    task("html-2", 1, "Fehler bei CSS-Farben finden und beheben", "Finding and fixing mistakes in CSS colours"),
    task("html-3", 1, "Überschrift, Absatz und Liste schreiben", "Writing a heading, a paragraph and a list"),
    task("html-4", 2, "Elemente richtig ineinander setzen", "Nesting elements correctly"),
    task("html-5", 2, "Einen Link mit href einbauen", "Adding a link with href"),
    task("html-6", 2, "Ein Bild mit src und alt einbauen", "Adding a picture with src and alt"),
    task("html-7", 3, "Eine Seite mit CSS gestalten", "Styling a page with CSS"),
    task("html-8", 3, "Einen Stil für viele Seiten schreiben", "Writing one style for many pages"),
    task("html-9", 3, "Das Grundgerüst einer HTML-Seite schreiben", "Writing the basic structure of an HTML page"),
  ],
};

/** The route of the overview page; it comes first. */
export const OVERVIEW = "lernweg";

/** All chapters including the side path, the path first. */
export const ALL_CHAPTERS: readonly Chapter[] = [...CHAPTERS, SIDE];

/** The tasks of a chapter in the order to take them: stage by stage, inside a stage as listed. */
export const inOrder = (chapter: Chapter): PathTask[] =>
  [1, 2, 3].flatMap((stage) => chapter.tasks.filter((t) => t.stage === stage));

/** The ids of the tasks of the path (chapters 1 to 9) and of the side path, each in the order to take them. */
const PATH_ORDER: readonly string[] = CHAPTERS.flatMap((c) => inOrder(c).map((t) => t.id));
const SIDE_ORDER: readonly string[] = inOrder(SIDE).map((t) => t.id);
/** All task ids: the path, then the side path (the order of the routes). */
export const ORDER: readonly string[] = [...PATH_ORDER, ...SIDE_ORDER];

export interface Place {
  chapter: Chapter;
  task: PathTask;
  /** Position in the chapter (from 1) and its count. */
  index: number;
  count: number;
  /** The task after this one in the path, or null at the end. */
  next: string | null;
}

/** Where a task stands in the path, or null for a task that is not on it (an address challenge, the authoring page). */
export function placeOf(id: string): Place | null {
  for (const chapter of ALL_CHAPTERS) {
    const ordered = inOrder(chapter);
    const at = ordered.findIndex((t) => t.id === id);
    const found = ordered[at];
    // "Weiter" stays on its path: the path ends with the last chapter, the side path with its last page
    const line = chapter === SIDE ? SIDE_ORDER : PATH_ORDER;
    if (found !== undefined)
      return { chapter, task: found, index: at + 1, count: ordered.length, next: line[line.indexOf(id) + 1] ?? null };
  }
  return null;
}

/** The first task of the chapter that is not solved yet, or null when all are. */
export function firstOpen(chapter: Chapter, solved: (id: string) => boolean): string | null {
  return inOrder(chapter).find((t) => !solved(t.id))?.id ?? null;
}

/** Where learners go on: the first open task of the first chapter that is not done, in the order of the path. */
export function whereNext(solved: (id: string) => boolean): { chapter: Chapter; id: string } | null {
  for (const chapter of CHAPTERS) {
    const id = firstOpen(chapter, solved);
    if (id !== null) return { chapter, id };
  }
  const id = firstOpen(SIDE, solved);
  return id === null ? null : { chapter: SIDE, id };
}
