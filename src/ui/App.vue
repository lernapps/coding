<script setup lang="ts">
// The root component: the challenge (title, task, limits), the world with its controls and the feedback per test case,
// the block editor (loaded on demand), hints and the way back. It shows the core's state and sends actions; it keeps
// no state of the task itself.
import { computed, defineAsyncComponent, h, nextTick, onMounted, ref, watch } from "vue";
import { announce, prefersReducedMotion } from "@lernapps/tooling/a11y";
import type { Input, Json } from "@lernapps/app-templates/interactive";
import { configAt, testCount, type Challenge } from "../core/challenge.ts";
import type { HtmlConfig } from "../core/worlds/html.ts";
import type { State } from "../core/index.ts";
import { currentBlock, visibleVars } from "../core/interpreter.ts";
import type { Program, Stmt } from "../core/ir.ts";
import type { Msg } from "../core/json.ts";
import { isTesting } from "../core/testing.ts";
import {
  emptyTrace,
  isPrediction,
  isTraceTable,
  isViewChoice,
  optionsOf,
  picturesOf,
  withField,
  traceKinds,
  type Trace,
} from "../core/prediction.ts";
import type { LabyrinthConfig } from "../core/worlds/labyrinth.ts";
import { worldOf } from "../core/worlds/index.ts";
import { BUILT_IN, ROUTES } from "../data/index.ts";
import { ORDER, placeOf } from "../data/lernweg.ts";
import { progress, type Progress } from "./progress.ts";
import { texts, type Key } from "./texts.ts";
import de from "../messages/de.json";
import { VIEWS } from "./worlds/index.ts";
import Authoring from "./Authoring.vue";
import PredictPicture from "./PredictPicture.vue";
import PredictWay from "./PredictWay.vue";
import ProgramText from "./ProgramText.vue";
import TextEditor from "./editor/TextEditor.vue";
import { print as printText } from "../core/text.ts";
import TraceTable from "./TraceTable.vue";
import ViewChoice from "./ViewChoice.vue";
import Laufleiste from "./Laufleiste.vue";
import Lernweg from "./Lernweg.vue";
import Variables from "./Variables.vue";
import ProgramView from "./views/ProgramView.vue";
import ViewTabs from "./views/ViewTabs.vue";
import HtmlWorkbench from "./worlds/html/Workbench.vue";

const props = defineProps<{ state: State; lang: string }>();
const emit = defineEmits<{ input: [input: Input] }>();
const { t, say, text } = texts(props.lang);
const act = (name: string, value?: Json): void =>
  emit("input", value === undefined ? { kind: "action", name } : { kind: "action", name, value });

const Editor = defineAsyncComponent({
  loader: () => import("./editor/Editor.vue"),
  loadingComponent: { render: () => h("p", { class: "loading" }, t("loading-editor")) },
  delay: 0,
});

const origin = ref("https://lernapps.net");
let memory: Progress | undefined;
/** The key of the task on this device, its program saved there and whether it was solved before. */
const taskKey = computed(() =>
  props.state.challenge === null ? null : `${props.state.source}:${props.state.challenge.id}`,
);
const saved = ref<{ key: string; program: Program | undefined; solved: boolean } | null>(null);
const remember = (): void => {
  const key = taskKey.value;
  if (memory === undefined || key === null) return;
  const program = memory.program(key);
  saved.value = { key, program, solved: memory.solved(key) };
  if (program !== undefined) act("programm", program as unknown as Json);
};
const still = ref(false);
let copyText: ((value: string) => Promise<void>) | undefined;
const copied = ref(false);

onMounted(() => {
  if (location.hostname === "lernapps.net" || location.hostname.endsWith(".lernapps.net"))
    origin.value = location.origin;
  still.value = prefersReducedMotion();
  if (navigator.clipboard !== undefined) copyText = (value) => navigator.clipboard.writeText(value);
  memory = progress();
  refreshSolved();
  remember();
  // A challenge of the address is no route of the list, but the runtime marks the first route as current (no hash):
  // take the mark off, so that "Labyrinth 1" does not look open. Reported to the platform (lernapps/apps#509).
  const unmarkRoutes = (): void => {
    if (props.state.source !== "address") return;
    for (const link of document.querySelectorAll(".interactive-routes a[aria-current]"))
      link.removeAttribute("aria-current");
  };
  unmarkRoutes();
  // The runtime marks again when a route starts the core again (a new challenge object).
  watch(
    () => props.state.challenge,
    () => void nextTick(unmarkRoutes),
  );
  // The parameters of the address (?c=) hold for the whole visit (runtime contract). A learner who clicks a route of the
  // list leaves the challenge of the address: a new visit of that route, without `c`.
  document.addEventListener("click", (event) => {
    if (props.state.source !== "address" || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>(".interactive-routes a");
    if (link === null) return;
    event.preventDefault();
    location.assign(location.pathname + link.hash);
  });
});

const c = computed(() => props.state.challenge);
const world = computed(() => (c.value === null ? undefined : worldOf(c.value.world.type, c.value.world.version)));
const config = computed(() => (c.value === null ? null : configAt(c.value, props.state.test)));
const worldState = computed(() => {
  if (props.state.run !== null) return props.state.run.world;
  return world.value !== undefined && config.value !== null ? world.value.start(config.value) : null;
});
/** The program is given; the learner predicts the run (check "vorhersage"). */
const predicting = computed(() => isPrediction(c.value));
/** The way predicted on the puzzle shown (labyrinth). */
const predictedWay = computed(() => {
  const p = props.state.predictions[props.state.test - 1];
  return Array.isArray(p) ? p : [];
});
/** A click on the map that cannot be the next field: why, next to the way. */
const fieldNote = ref("");
function onField(key: string): void {
  const cfg = c.value;
  if (cfg === null || props.state.phase === "running" || props.state.phase === "paused") return;
  if (withField(cfg, props.state.test, predictedWay.value, key) === null) {
    const [x, y] = key.split(",").map(Number);
    const wall = (config.value as unknown as LabyrinthConfig).map[y ?? 0]?.[x ?? 0] === "#";
    fieldNote.value = t(wall ? "predict-not-wall" : "predict-not-next");
    announce(fieldNote.value);
    return;
  }
  onPredict("feld", key);
}
function onPredict(name: string, value?: string): void {
  fieldNote.value = "";
  act(name, value);
}
/** After a run that parted from the prediction: the predicted field where it parted (labyrinth). */
const wrongField = computed(() => {
  const why = props.state.verdict?.why;
  if (why === undefined || props.state.verdict?.test !== props.state.test || !why.key.startsWith("fail-predict-"))
    return null;
  const px = why.params?.["px"];
  const py = why.params?.["py"];
  return typeof px === "number" && typeof py === "number" ? `${px - 1},${py - 1}` : null;
});
/** World html: the start code, what learners may change, and the hidden test pages (HTML only). */
const htmlConfig = computed(() =>
  c.value?.world.type === "html" ? (c.value.world.config as unknown as HtmlConfig) : null,
);
const htmlStart = computed(() => ({ html: htmlConfig.value?.html ?? "", css: htmlConfig.value?.css ?? "" }));
const htmlOnly = computed(() => htmlConfig.value?.bearbeiten ?? "beides");
const htmlPages = computed(() =>
  c.value === null || htmlConfig.value === null
    ? []
    : c.value.tests.map((_, i) => (configAt(c.value as Challenge, i + 2) as unknown as HtmlConfig).html),
);
/** The pictures to choose from on the puzzle shown, and the one chosen (turtle). */
const pictures = computed(() =>
  predicting.value && !isTraceTable(c.value) && c.value !== null && c.value.world.type === "turtle"
    ? picturesOf(c.value, props.state.test, props.state.seed)
    : [],
);
/** A view choice: the views to choose from (structogram, flowchart, pseudocode of the given and the wrong programs). */
const choosing = computed(() => isViewChoice(c.value));
/** A trace table: the learner writes down the values of the variables after each run of a line. */
const tracing = computed(() => isTraceTable(c.value));
const traceCells = computed((): string[][] => {
  if (!tracing.value || c.value === null) return [];
  const p = props.state.predictions[props.state.test - 1];
  return p !== null && typeof p === "object" && !Array.isArray(p) ? (p as Trace).zellen : emptyTrace(c.value).zellen;
});
/** Whether the program puts a truth value into a variable (the boxes explain ✓ and ✗ before the first run). */
const holdsTruth = computed(() => {
  const question = new Set(["sense", "not", "and", "or", "cmp"]);
  const walk = (body: readonly Stmt[]): boolean =>
    body.some(
      (s) =>
        (s.s === "set" && question.has(s.value.e)) ||
        ((s.s === "repeat" || s.s === "while") && walk(s.body)) ||
        (s.s === "if" && (walk(s.then) || walk(s.else ?? []))),
    );
  return walk(props.state.program.main);
});
/** What each column of the trace table holds (a choice of True or False, whole numbers, anything). */
const traceKindsOf = computed(() => (tracing.value && c.value !== null ? traceKinds(c.value, props.state.test) : []));
/** The cell the verdict names, from 1. */
const traceWrong = computed(() => {
  const p = props.state.verdict?.why?.params;
  return tracing.value && p !== undefined && typeof p["row"] === "number" && typeof p["col"] === "number"
    ? { row: p["row"], col: p["col"] }
    : null;
});
/** Testing: the program is given, learners choose the puzzles that would show its mistake. */
const testing = computed(() => isTesting(c.value));
const options = computed(() => (choosing.value && c.value !== null ? optionsOf(c.value, props.state.seed) : []));
const chosenPicture = computed(() => {
  const p = props.state.predictions[props.state.test - 1];
  return typeof p === "number" ? p : null;
});
const view = computed(() => (c.value === null ? undefined : VIEWS[c.value.world.type]));
const tests = computed(() => (c.value === null ? 0 : testCount(c.value)));
const description = computed(() => {
  if (world.value === undefined || worldState.value === null || config.value === null) return "";
  const msg = world.value.describe(worldState.value, config.value);
  const goal =
    msg.params?.["goal"] === "yes"
      ? ` ${t("describe-labyrinth-goal")}`
      : msg.key === "describe-turtle" && !predicting.value
        ? ` ${t("describe-turtle-target")}`
        : "";
  return say(msg) + goal + around();
});
/** In the labyrinth: where the way is free around Kiko and where the goal is, for a learner who cannot see the map. */
function around(): string {
  const w = world.value;
  const cfg = config.value;
  if (w === undefined || cfg === null || worldState.value === null || c.value?.world.type !== "labyrinth") return "";
  const free = (["ahead", "left", "right"] as const)
    .filter(
      (d) =>
        w.sense(
          worldState.value as never,
          cfg,
          d === "ahead" ? "wand-voraus" : `wand-${d === "left" ? "links" : "rechts"}`,
          [],
        ) === false,
    )
    .map((d) => t(`word-dir-${d}`));
  const map = (cfg as { map: string[] }).map;
  const y = map.findIndex((row) => row.includes("Z"));
  const x = map[y]?.indexOf("Z") ?? -1;
  return ` ${t("describe-labyrinth-around", { free: free.length > 0 ? free.join(", ") : t("word-dir-none"), gx: x + 1, gy: y + 1 })}`;
}
const highlight = computed(() =>
  props.state.run !== null && props.state.phase !== "edit" ? currentBlock(props.state.run) : null,
);
const verdictText = computed(() => {
  const v = props.state.verdict;
  if (v === null) return "";
  if (v.ok && c.value?.world.type === "html") return t("solved-html");
  if (v.ok && testing.value) {
    const cause = c.value?.testen?.fehler === undefined ? "" : ` ${text(c.value.testen.fehler)}`;
    const late = props.state.attempts > 1 ? ` ${t("testing-late", { n: props.state.attempts })}` : "";
    return t("solved-testing", { n: v.test, why: v.why === undefined ? "" : say(v.why) }) + cause + late;
  }
  if (v.ok && choosing.value)
    return c.value?.vorlage !== undefined
      ? t("solved-choice-template")
      : t(`solved-choice-${c.value?.vorhersage?.ansicht ?? "pseudocode"}` as Key);
  if (v.ok && tracing.value) return t("solved-trace");
  if (v.ok && predicting.value)
    return tests.value > 1
      ? tests.value === 2
        ? t("solved-predict-both")
        : t("solved-predict-all", { count: tests.value })
      : t(c.value?.world.type === "turtle" ? "solved-predict-picture" : "solved-predict");
  if (v.ok)
    return tests.value === 2
      ? t("solved-both")
      : tests.value > 2
        ? t("solved-all", { count: tests.value })
        : t(`solved-${c.value?.world.type ?? "labyrinth"}` as Key);
  // an expectation with its own words, in the page's language
  const own = v.why?.key === "fail-html-hint" ? v.why.params : undefined;
  const why =
    own !== undefined
      ? text({ de: String(own["de"] ?? ""), en: String(own["en"] ?? own["de"] ?? "") })
      : say(v.why ?? ({ key: "fail-limit" } as Msg));
  if (c.value?.world.type === "html") return v.test > 1 ? t("failed-hidden", { why }) : why;
  return v.test === 0 || tests.value === 1 ? why : t("failed-test", { n: v.test, why });
});
/** Explanations of the blocks of this task that are more than a command. */
const explained = computed(() =>
  (c.value?.toolbox ?? [])
    .filter((b) => `explain-${b}` in de || (c.value?.view === "text" && `explain-text-${b}` in de))
    .map((b) => {
      // the same words in a text task, but without what only blocks have (a number field to click)
      const own =
        (predicting.value && c.value?.view !== "text") || testing.value
          ? `explain-predict-${b}`
          : c.value?.view === "text"
            ? `explain-text-${b}`
            : "";
      return t((own in de ? own : `explain-${b}`) as Key);
    }),
);
/** The last task of its path (the learning path, or the side path), solved. */
/** Where the task stands in the learning path, or null (a challenge of the address, the authoring page). */
const place = computed(() => (c.value === null ? null : placeOf(c.value.id)));
/** The task after this one in the path (solved or not), for the line "Danach". */
const after = computed(() => {
  const id = place.value?.next ?? null;
  const task = id === null ? undefined : BUILT_IN[id];
  return id === null || task === undefined ? null : { href: `#${id}`, title: text(task.title) };
});
/** The ids of the tasks solved on this device (the learning path shows them). */
const solvedIds = ref<string[]>([]);
function refreshSolved(): void {
  solvedIds.value = ORDER.filter((id) => memory?.solved(`route:${id}`) === true);
}
const lastOfCollection = computed(
  () => props.state.source === "route" && props.state.solved && c.value !== null && placeOf(c.value.id)?.next === null,
);
/** The first task of its world in the collection: the help is open there. */
const firstOfWorld = computed(
  () =>
    props.state.source === "route" &&
    c.value !== null &&
    ROUTES.find((id) => BUILT_IN[id]?.world.type === c.value?.world.type) === c.value.id,
);
/** The next task of the learning path, after a solved one. */
const next = computed(() => {
  if (props.state.source !== "route" || c.value === null || !props.state.solved) return null;
  const id = placeOf(c.value.id)?.next ?? null;
  const task = id === null ? undefined : BUILT_IN[id];
  return id === null || task === undefined ? null : { href: `#${id}`, title: text(task.title) };
});
const statusText = computed(() => {
  const s = props.state;
  if (s.verdict !== null) return "";
  if (s.phase === "running" && testing.value) return t("running-testing", { n: s.test });
  if (s.phase === "running")
    return tests.value > 1
      ? t("running-test", { n: s.test, count: tests.value })
      : t(predicting.value ? "phase-running-predict" : "phase-running");
  if (s.phase === "paused" && tracing.value) return t("phase-paused-trace");
  if (s.phase === "paused")
    return t(
      predicting.value ? "phase-paused-predict" : c.value?.view === "text" ? "phase-paused-text" : "phase-paused",
      { commands: s.run?.commands ?? 0 },
    );
  if (s.phase !== "edit") return "";
  if (testing.value) return t("phase-testing", { max: c.value?.testen?.auswahl ?? 1 });
  if (choosing.value) return t(c.value?.vorlage !== undefined ? "phase-choice-template" : "phase-choice");
  if (tracing.value) return t("phase-trace");
  if (predicting.value) return t(c.value?.world.type === "turtle" ? "phase-predict-picture" : "phase-predict");
  return t(c.value?.view === "text" ? "phase-edit-text" : "phase-edit");
});
// Every new verdict is announced, also the same text again (a second press of Start with the same mistake).
watch(
  () => props.state.verdict,
  (verdict) => {
    if (verdict !== null) announce(verdictText.value);
  },
);
// One step: where Kiko is now. A run that pauses: that it paused.
watch(
  () => [props.state.phase, props.state.run?.commands] as const,
  ([phase], [before]) => {
    if (phase === "paused") announce(`${statusText.value} ${description.value}`);
    else if (phase === "running" && before !== "running") announce(t("phase-running"));
  },
);

const backHref = computed(() => {
  const back = c.value?.back;
  if (back === undefined || c.value === null) return null;
  const url = typeof back.url === "string" ? back.url : text(back.url);
  return `${origin.value}${url}#werkstatt=${c.value.id}:${props.state.solved ? "geloest" : "offen"}`;
});
const result = computed(() =>
  c.value === null
    ? ""
    : t(props.state.solved ? "result-solved" : "result-open", {
        id: c.value.id,
        title: text(c.value.title),
        attempts: props.state.attempts,
      }),
);
const hintList = ref<HTMLOListElement | null>(null);
const tabButtons = ref<HTMLButtonElement[]>([]);
/** The tabs of the puzzles: arrow keys, Home and End move between them (WAI-ARIA tabs pattern). */
async function onTabKey(event: KeyboardEvent): Promise<void> {
  if (props.state.phase === "running") return;
  const n = props.state.test;
  const last = tests.value;
  const next =
    event.key === "ArrowRight"
      ? (n % last) + 1
      : event.key === "ArrowLeft"
        ? ((n + last - 2) % last) + 1
        : event.key === "Home"
          ? 1
          : event.key === "End"
            ? last
            : 0;
  if (next === 0) return;
  event.preventDefault();
  act("testfall", next);
  await nextTick();
  tabButtons.value[next - 1]?.focus();
}
/** Shows the next hint, announces it, and keeps the focus in the hints when its button goes. */
async function nextHint(): Promise<void> {
  const next = c.value?.hints[props.state.hints];
  act("hinweis");
  if (next !== undefined) announce(text(next));
  await nextTick();
  if (c.value !== null && props.state.hints >= c.value.hints.length) hintList.value?.focus();
}
const copyMissing = ref(false);
async function copy(): Promise<void> {
  if (copyText === undefined) {
    copyMissing.value = true;
    return;
  }
  await copyText(result.value);
  copied.value = true;
  announce(t("copied"));
}
const onProgram = (program: Program): void => {
  act("programm", program as unknown as Json);
  if (taskKey.value !== null) memory?.keep(taskKey.value, program);
};
watch(taskKey, remember);
watch(
  () => props.state.solved,
  (solved) => {
    if (solved && taskKey.value !== null) memory?.markSolved(taskKey.value);
    refreshSolved();
  },
);
/** The program the editor starts with: the one saved for this task, else the challenge's own. */
const editorStart = computed(() => {
  if (predicting.value || testing.value) return props.state.program;
  const own = saved.value;
  return own !== null && own.key === taskKey.value && own.program !== undefined
    ? own.program
    : (c.value?.start ?? null);
});
const solvedBefore = computed(() => saved.value !== null && saved.value.key === taskKey.value && saved.value.solved);
</script>

<template>
  <section class="werkstatt" :aria-label="t('app')">
    <p class="rotate-hint">{{ t("rotate-hint") }}</p>
    <Lernweg v-if="state.overview" :lang="lang" :solved="solvedIds" />
    <Authoring
      v-else-if="c === null && state.draft !== null"
      :state="state"
      :lang="lang"
      @input="emit('input', $event)"
    />
    <div v-else-if="c === null" class="problems" role="alert">
      <h2>{{ t("problems-title") }}</h2>
      <ul>
        <li v-for="(p, i) in state.problems" :key="i">
          {{ p.path === "" ? say(p) : t("problem-at", { path: p.path, what: say(p) }) }}
        </li>
      </ul>
      <p>{{ t("problems-more") }}</p>
    </div>
    <template v-else>
      <p v-if="state.draft !== null">
        <button type="button" @click="act('bearbeiten')">← {{ t("authoring-back") }}</button>
      </p>
      <header class="task">
        <a v-if="backHref !== null && c.back !== undefined" class="back-top" :href="backHref"
          >← {{ text(c.back.label) }}</a
        >
        <Laufleiste v-if="state.source === 'route'" :id="c.id" :lang="lang" :solved="solvedIds" />
        <h2>
          {{ text(c.title) }} <span v-if="solvedBefore" class="solved-before">✓ {{ t("solved-before") }}</span>
        </h2>
        <p>{{ text(c.task) }}</p>
        <p v-if="place !== null && state.source === 'route'" class="path-line">
          <span
            >{{ t("path-practises") }}: <strong>{{ place.task.practises[lang === "en" ? "en" : "de"] }}</strong></span
          >
          <span v-if="after !== null"
            >{{ t("path-after") }}: <a :href="after.href">{{ after.title }} →</a></span
          >
        </p>
        <p
          v-if="
            !predicting && !testing && c.world.type !== 'html' && (c.view !== 'text' || c.limits.blocks !== undefined)
          "
          class="meta"
        >
          <span>{{
            c.limits.blocks === undefined
              ? t(c.view === "text" ? "text-count-free" : "blocks-count-free", { used: state.blocks })
              : t(c.view === "text" ? "text-count" : "blocks-count", { used: state.blocks, max: c.limits.blocks })
          }}</span>
          <span v-if="tests > 1"> · {{ t("test-shown", { count: tests }) }}</span>
        </p>
        <p v-if="tests > 1 && c.world.type !== 'html'">
          {{
            t(
              testing
                ? "tests-explain-testing"
                : predicting
                  ? "tests-explain-predict"
                  : c.world.type === "feld"
                    ? "tests-explain-feld"
                    : "tests-explain",
              {
                count: tests,
              },
            )
          }}
        </p>
        <details v-if="c.world.type !== 'html'" class="help" :open="firstOfWorld || predicting || testing">
          <summary>{{ t("help") }}</summary>
          <ul v-if="testing">
            <li>{{ t("help-testing-read") }}</li>
            <li>{{ t("help-testing-choose", { max: c.testen?.auswahl ?? 1 }) }}</li>
            <li>{{ t("help-testing-run") }}</li>
          </ul>
          <ul v-else-if="choosing && c.vorlage !== undefined">
            <li>{{ t("help-choice-template") }}</li>
            <li>{{ t("help-choice-run-template") }}</li>
          </ul>
          <ul v-else-if="choosing">
            <li>{{ t("help-choice-read") }}</li>
            <li>{{ t("help-choice-pick") }}</li>
            <li>{{ t("help-choice-run") }}</li>
          </ul>
          <ul v-else-if="tracing">
            <li>{{ t("help-trace-read") }}</li>
            <li>{{ t("help-trace-table", { line: c.vorhersage?.tabelle?.zeile ?? 1 }) }}</li>
            <li>{{ t("help-trace-values") }}</li>
            <li>{{ t("help-trace-run") }}</li>
          </ul>
          <ul v-else-if="predicting">
            <li>{{ t("help-predict-read") }}</li>
            <li>{{ t("help-robot") }}</li>
            <li>{{ t(c.world.type === "turtle" ? "help-map-turtle-predict" : "help-map-labyrinth") }}</li>
            <li>{{ t(c.world.type === "labyrinth" ? "help-predict-way" : "help-predict-picture") }}</li>
            <li>{{ t("help-predict-run") }}</li>
            <li v-if="c.world.type === 'labyrinth'">{{ t("help-predict-marks") }}</li>
          </ul>
          <ul v-else>
            <li>{{ t(c.view === "text" ? "help-text" : "help-blocks") }}</li>
            <li v-if="c.world.type !== 'feld'">{{ t("help-robot") }}</li>
            <li>{{ t(`help-map-${c.world.type}` as Key) }}</li>
            <li v-if="c.vorlage !== undefined">{{ t(`help-template-${c.vorlage.ansicht}` as Key) }}</li>
            <li v-if="(c.ansichten ?? []).length > 0">{{ t("help-views") }}</li>
            <li>{{ t(c.view === "text" ? "help-run-text" : "help-run") }}</li>
            <li v-if="c.toolbox.length > 6 && c.view !== 'text'">{{ t("help-categories") }}</li>
            <li v-if="c.view !== 'text'">{{ t("help-keys") }}</li>
          </ul>
        </details>
        <details v-if="explained.length > 0" class="help" open>
          <summary>{{ t(c.view === "text" ? "new-words" : "new-blocks") }}</summary>
          <ul>
            <li v-for="(line, i) in explained" :key="i">{{ line }}</li>
          </ul>
        </details>
      </header>
      <div v-if="c.world.type === 'html' && state.code !== null" class="html-task">
        <details class="help" :open="firstOfWorld">
          <summary>{{ t("help-html") }}</summary>
          <ul>
            <li>{{ t("help-html-write") }}</li>
            <li>{{ t("help-html-check") }}</li>
            <li>{{ t("help-html-words") }}</li>
            <li>{{ t("help-html-syntax") }}</li>
            <li>{{ t("help-html-safe") }}</li>
            <li>{{ t("help-html-keys") }}</li>
          </ul>
        </details>
        <HtmlWorkbench
          :code="state.code"
          :start="htmlStart"
          :only="htmlOnly"
          :pages="htmlPages"
          :target="htmlConfig?.ziel"
          :dokument="htmlConfig?.dokument"
          :lang="lang"
          @code="(code) => act('code', code)"
          @check="(doms) => act('pruefen', doms as unknown as Json)"
        />
        <div v-if="state.verdict !== null" class="verdict" :class="state.verdict.ok ? 'ok' : 'fail'">
          <p>{{ verdictText }}</p>
          <p v-if="state.verdict.ok">
            {{ state.attempts <= 1 ? t("solved-first") : t("solved-attempts", { attempts: state.attempts }) }}
          </p>
          <p v-if="next !== null">
            <a :href="next.href">{{ t("next", { title: next.title }) }} →</a>
          </p>
          <p v-else-if="lastOfCollection">
            {{ t("all-done") }} <a href="#lernweg">{{ t("path-link") }} →</a> ·
            <a href="#autoren">{{ t("all-done-more") }} →</a>
          </p>
        </div>
        <div v-if="c.hints.length > 0" class="hints">
          <ol v-if="state.hints > 0" :aria-label="t('hints')">
            <li v-for="(hint, i) in c.hints.slice(0, state.hints)" :key="i">{{ text(hint) }}</li>
          </ol>
          <button v-if="state.hints < c.hints.length" type="button" @click="nextHint">
            {{ t("hint-show", { n: state.hints + 1, count: c.hints.length }) }}
          </button>
        </div>
      </div>
      <div
        v-else
        class="columns"
        :class="{
          wide: choosing && c.vorlage !== undefined,
          'blocks-first': (choosing && c.vorlage === undefined) || tracing,
        }"
      >
        <div class="stage">
          <div v-if="tests > 1" class="tabs" role="tablist" :aria-label="t('tests-label')" @keydown="onTabKey">
            <button
              v-for="n in tests"
              :id="`raetsel-tab-${n}`"
              :key="n"
              ref="tabButtons"
              type="button"
              role="tab"
              :aria-selected="state.test === n"
              aria-controls="raetsel-panel"
              :tabindex="state.test === n ? 0 : -1"
              :aria-disabled="state.phase === 'running'"
              :class="state.results[n - 1] ?? ''"
              @click="act('testfall', n)"
            >
              {{ t("test-n", { n }) }}
              <!-- testing: a puzzle where the program fails is the one that found the mistake -->
              <span v-if="testing && state.results[n - 1] === 'fail'" class="found"
                ><span aria-hidden="true">!</span><span class="sr-only">{{ t("test-found") }}</span></span
              >
              <span v-else-if="testing && state.results[n - 1] === 'ok'"
                ><span aria-hidden="true">–</span><span class="sr-only">{{ t("test-works") }}</span></span
              >
              <span v-else-if="state.results[n - 1] === 'ok'"
                ><span aria-hidden="true">✓</span><span class="sr-only">{{ t("test-ok") }}</span></span
              >
              <span v-else-if="state.results[n - 1] === 'fail'"
                ><span aria-hidden="true">✗</span><span class="sr-only">{{ t("test-fail") }}</span></span
              >
            </button>
          </div>
          <ProgramText
            v-if="predicting && !choosing && !tracing"
            :program="state.program"
            :highlight="highlight"
            :lang="lang"
          />
          <section v-if="c.vorlage !== undefined" class="template">
            <h3>{{ t("template-label", { view: t(`view-name-${c.vorlage.ansicht}` as Key) }) }}</h3>
            <ProgramView :program="c.vorlage.programm" :kind="c.vorlage.ansicht" :lang="lang" />
          </section>
          <div
            id="raetsel-panel"
            :role="tests > 1 ? 'tabpanel' : undefined"
            :aria-labelledby="tests > 1 ? `raetsel-tab-${state.test}` : undefined"
          >
            <component
              :is="view"
              v-if="view !== undefined && worldState !== null && config !== null"
              :config="config"
              :state="worldState"
              :crashed="state.run?.status === 'crashed'"
              :label="description"
              :lang="lang"
              :still="still"
              :predicted="
                predicting && !choosing && !tracing && c.world.type === 'labyrinth' ? predictedWay : undefined
              "
              :hide-target="predicting"
              :wrong="wrongField"
              @field="onField"
            />
          </div>
          <div v-if="testing" class="testing">
            <!-- one puzzle: a radio group of all puzzles; several: a checkbox for the puzzle shown -->
            <fieldset v-if="(c.testen?.auswahl ?? 1) === 1">
              <legend>{{ t("testing-which") }}</legend>
              <label v-for="n in tests" :key="n" class="option">
                <input
                  type="radio"
                  name="testfall"
                  :checked="state.chosen.includes(n)"
                  :disabled="state.phase === 'running' || state.phase === 'paused'"
                  @change="act('testen', n)"
                />
                {{ t("test-n", { n }) }}
              </label>
            </fieldset>
            <label v-else>
              <input
                type="checkbox"
                :checked="state.chosen.includes(state.test)"
                :disabled="state.phase === 'running' || state.phase === 'paused'"
                @change="act('testen', state.test)"
              />
              {{ t("testing-choose") }} ({{ t("test-n", { n: state.test }) }})
            </label>
            <p aria-live="polite">
              {{
                state.chosen.length === 0
                  ? t("testing-chosen-none", { max: c.testen?.auswahl ?? 1 })
                  : t("testing-chosen", {
                      list: [...state.chosen]
                        .sort((a, b) => a - b)
                        .map((n) => t("test-n", { n }))
                        .join(", "),
                      count: state.chosen.length,
                      max: c.testen?.auswahl ?? 1,
                    })
              }}
            </p>
          </div>
          <Variables
            v-if="c.toolbox.includes('setze') || c.toolbox.includes('parameter')"
            :vars="state.run === null ? null : visibleVars(state.run)"
            :truth="holdsTruth"
            :lang="lang"
          />
          <TraceTable
            v-if="tracing && c.vorhersage?.tabelle !== undefined"
            :line="c.vorhersage.tabelle.zeile"
            :names="c.vorhersage.tabelle.variablen"
            :cells="traceCells"
            :kinds="traceKindsOf"
            :lang="lang"
            :busy="state.phase === 'running' || state.phase === 'paused'"
            :wrong="traceWrong"
            @act="(name: string, value) => act(name, value)"
          />
          <PredictWay
            v-if="predicting && !choosing && !tracing && c.world.type === 'labyrinth' && config !== null"
            :config="config as unknown as LabyrinthConfig"
            :predicted="predictedWay"
            :lang="lang"
            :busy="state.phase === 'running' || state.phase === 'paused'"
            :note="fieldNote"
            @act="onPredict"
          />
          <ViewChoice
            v-if="choosing && c.vorhersage?.ansicht !== undefined"
            :options="options"
            :kind="c.vorhersage.ansicht"
            :legend="c.vorlage !== undefined ? t('choice-legend-template') : undefined"
            :chosen="chosenPicture"
            :lang="lang"
            :busy="state.phase === 'running' || state.phase === 'paused'"
            @act="(name: string, value: number) => act(name, value)"
          />
          <PredictPicture
            v-if="pictures.length > 0 && !choosing"
            :pictures="pictures"
            :chosen="chosenPicture"
            :lang="lang"
            :busy="state.phase === 'running' || state.phase === 'paused'"
            :test="state.test"
            @act="(name: string, value: number) => act(name, value)"
          />
          <div class="controls">
            <button type="button" class="primary" :aria-disabled="state.phase === 'running'" @click="act('start')">
              {{ state.phase === "paused" ? t("continue") : t("run") }}
            </button>
            <button type="button" @click="act('schritt')">
              {{ predicting && !tracing ? t("step-command") : t("step") }}
            </button>
            <button type="button" :aria-disabled="state.phase !== 'running'" @click="act('stopp')">
              {{ t("stop") }}
            </button>
            <button
              type="button"
              :aria-disabled="state.run === null && state.verdict === null"
              @click="act('zuruecksetzen')"
            >
              {{ t("reset") }}
            </button>
            <label class="tempo">
              {{ t("tempo") }}
              <span aria-hidden="true">{{ t("tempo-slow") }}</span>
              <input
                type="range"
                min="1"
                max="5"
                :value="state.tempo"
                :aria-valuetext="
                  state.tempo <= 2 ? t('tempo-slow') : state.tempo >= 4 ? t('tempo-fast') : String(state.tempo)
                "
                :aria-label="t('tempo')"
                @input="act('tempo', Number(($event.target as HTMLInputElement).value))"
              />
              <span aria-hidden="true">{{ t("tempo-fast") }}</span>
            </label>
          </div>
          <p class="status">{{ statusText }}</p>
          <div v-if="state.verdict !== null" class="verdict" :class="state.verdict.ok ? 'ok' : 'fail'">
            <p>{{ verdictText }}</p>
            <p v-if="state.verdict.ok">
              {{ state.attempts <= 1 ? t("solved-first") : t("solved-attempts", { attempts: state.attempts }) }}
            </p>
            <p v-if="next !== null">
              <a :href="next.href">{{ t("next", { title: next.title }) }} →</a>
            </p>
            <p v-else-if="lastOfCollection">
              {{ t("all-done") }} <a href="#lernweg">{{ t("path-link") }} →</a> ·
              <a href="#autoren">{{ t("all-done-more") }} →</a>
            </p>
          </div>
          <div v-if="c.hints.length > 0" class="hints">
            <ol v-if="state.hints > 0" ref="hintList" tabindex="-1" :aria-label="t('hints')">
              <li v-for="(hint, i) in c.hints.slice(0, state.hints)" :key="i">{{ text(hint) }}</li>
            </ol>
            <button v-if="state.hints < c.hints.length" type="button" @click="nextHint">
              {{ t("hint-show", { n: state.hints + 1, count: c.hints.length }) }}
            </button>
          </div>
        </div>
        <p v-if="!predicting && !testing && c.view !== 'text'" class="scroll-hint">{{ t("scroll-hint") }}</p>
        <!-- a choice between two views of the program: the blocks would give the answer away -->
        <div v-show="!(choosing && c.vorlage !== undefined)" class="workbench">
          <TextEditor
            v-if="c.view === 'text' && world !== undefined"
            :key="`${state.source}:${c.id}`"
            :text="state.text?.source ?? printText(state.program, lang)"
            :start="printText(c.start ?? { main: [] }, lang)"
            :lang="lang"
            :toolbox="c.toolbox"
            :commands="world.commands"
            :sensors="world.sensors"
            :highlight="highlight"
            :error="state.text?.error ?? null"
            :read-only="predicting"
            @text="(text: string) => act('text', text)"
          />
          <Editor
            v-else
            :key="`${state.source}:${c.id}:${saved?.key ?? ''}`"
            :lang="lang"
            :toolbox="c.toolbox"
            :start="editorStart"
            :restored="!predicting && !testing && editorStart !== c.start"
            :highlight="highlight"
            :read-only="predicting || testing"
            @program="onProgram"
          />
          <details v-if="choosing" class="help">
            <summary>{{ t("choice-blocks-text") }}</summary>
            <ProgramText :program="state.program" :highlight="highlight" :lang="lang" />
          </details>
          <ViewTabs
            v-if="(c.ansichten ?? []).length > 0 && !predicting"
            :key="c.id"
            :program="state.program"
            :views="c.ansichten ?? []"
            :lang="lang"
            :highlight="highlight"
          />
        </div>
      </div>
      <footer v-if="backHref !== null || state.verdict !== null" class="back">
        <a v-if="backHref !== null && c.back !== undefined" :href="backHref">← {{ text(c.back.label) }}</a>
        <p v-if="state.attempts > 0 && state.verdict !== null" class="result">
          <span>{{ t("back-result") }}: </span><output>{{ result }}</output>
          <button type="button" @click="copy">{{ copied ? t("copied") : t("copy") }}</button>
          <span v-if="copyMissing">{{ t("copy-missing") }}</span>
        </p>
      </footer>
    </template>
  </section>
</template>

<style scoped>
.werkstatt h2 {
  margin: 0 0 0.25rem;
}
.solved-before {
  font-size: 0.9rem;
  font-weight: 500;
  color: #2f7d32;
}
.task p {
  margin: 0.25rem 0;
}
.path-line {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1.5rem;
  margin: 0.25rem 0 0.5rem;
  font-size: 0.95rem;
  color: var(--page-muted);
}
.path-line strong {
  color: var(--page-text);
  font-weight: 600;
}
.meta {
  color: var(--page-muted, #555);
}
.testing {
  margin: 0.5rem 0;
  padding: 0.5rem 0.75rem;
  border: 2px solid #1f5fbf;
  border-radius: 0.4rem;
  background: #f3f7ff;
  color: #1f2a44;
}
.testing label {
  font-weight: 700;
  cursor: pointer;
}
.testing fieldset {
  border: none;
  margin: 0;
  padding: 0;
}
.testing legend {
  font-weight: 700;
  padding: 0;
}
.testing .option {
  display: inline-block;
  margin: 0.25rem 1rem 0 0;
  font-weight: 400;
}
.found {
  color: #b3261e;
  font-weight: 700;
}
.testing input {
  width: 1.2rem;
  height: 1.2rem;
  vertical-align: middle;
}
.testing p {
  margin: 0.25rem 0 0;
}
.template {
  margin-bottom: 0.75rem;
  padding: 0.5rem;
  border: 2px solid #b9b4a5;
  border-radius: 0.4rem;
  background: #fff;
  color: #1f2a44;
  overflow-x: auto;
}
.template h3 {
  margin: 0 0 0.25rem;
  font-size: 1rem;
}
.columns {
  display: grid;
  gap: 1rem;
  margin-top: 0.75rem;
}
@media (min-width: 52rem), (orientation: landscape) and (min-width: 36rem) {
  .columns {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
    align-items: start;
  }
}
/* a choice between two views has no blocks to show: the stage takes the whole width */
.columns.wide {
  grid-template-columns: minmax(0, 1fr);
}
.columns.wide #raetsel-panel {
  max-width: 30rem;
}
/* a choice beside blocks, on a narrow screen: the blocks first, so that they stand above the views to compare */
@media (max-width: 51.99rem) {
  .columns.blocks-first .workbench {
    order: -1;
  }
}
.scroll-hint {
  display: none;
  margin: 0;
  font-size: 0.9rem;
  color: var(--page-muted, #555);
}
@media (max-width: 36rem) {
  .scroll-hint {
    display: block;
  }
}
.rotate-hint {
  display: none;
  padding: 0.5rem 0.75rem;
  border-radius: 0.4rem;
  background: #fff4c2;
  color: #3b2f00;
}
@media (orientation: portrait) and (max-width: 36rem) {
  .rotate-hint {
    display: block;
  }
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  border-bottom: 2px solid #1f2a44;
  margin-bottom: 0.5rem;
}
/* Not chosen: grey and set back, like a card behind. */
.tabs button {
  border-radius: 0.4rem 0.4rem 0 0;
  border: 1px solid #9aa0ab;
  border-bottom: none;
  background: #e9ebef;
  color: #374151;
  margin-top: 0.3rem;
}
/* Chosen: white like the page, bold, a coloured bar on top, open towards the picture below. */
.tabs button[aria-selected="true"] {
  background: #fff;
  color: #1f2a44;
  font-weight: 700;
  border: 2px solid #1f2a44;
  border-top: 5px solid #2f7d32;
  border-bottom: 2px solid #fff;
  margin-top: 0;
  margin-bottom: -2px;
}
.tabs button.ok span {
  color: #2f7d32;
}
.tabs button.fail span {
  color: #c0182c;
}
.controls,
.hints {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
  align-items: center;
}
button {
  min-height: 2.75rem;
  padding: 0.4rem 0.9rem;
  font: inherit;
  border-radius: 0.4rem;
  border: 1px solid #1f2a44;
  background: #fff;
  color: #1f2a44;
  cursor: pointer;
}
button.primary {
  background: #2f7d32;
  border-color: #2f7d32;
  color: #fff;
}
button[aria-pressed="true"] {
  background: #1f2a44;
  color: #fff;
}
button[aria-disabled="true"] {
  opacity: 0.55;
  cursor: default;
}
.tempo {
  display: inline-flex;
  gap: 0.4rem;
  align-items: center;
}
.status {
  min-height: 1.5em;
}
.verdict {
  padding: 0.5rem 0.75rem;
  border-radius: 0.4rem;
  border-left: 0.35rem solid;
}
.verdict p {
  margin: 0.25rem 0;
}
.verdict.ok {
  background: #e3f4e1;
  border-color: #2f7d32;
  color: #173d19;
}
.verdict.fail {
  background: #fde7e3;
  border-color: #c0182c;
  color: #4d0a12;
}
.hints ol {
  flex-basis: 100%;
  margin: 0;
}
.workbench {
  border: 1px solid #c9c9c9;
  border-radius: 0.4rem;
  overflow: hidden;
  background: #fff;
  color: #1f2a44;
  /* a light panel also when the device is dark: its fields stay light, its text dark */
  color-scheme: light;
}
.back {
  margin-top: 1rem;
}
.back-top {
  display: inline-block;
  margin-bottom: 0.5rem;
}
.help {
  margin: 0.5rem 0;
}
.help summary {
  cursor: pointer;
  font-weight: 600;
}
.help ul {
  margin: 0.25rem 0 0;
  padding-left: 1.25rem;
}
.result {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}
</style>
