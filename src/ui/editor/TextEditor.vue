<script setup lang="ts">
// A program as text, in the workshop's part of Python: a text field with line numbers, the line that ran last marked
// in the gutter, and the words this task allows. Enter keeps the indentation of the line (4 spaces more after a line
// that ends with ":"); Tab keeps moving the focus, so that nobody is caught in the field.
import { computed, ref, watch } from "vue";
import type { Msg } from "../../core/json.ts";
import { nameOf } from "../../core/text.ts";
import { texts } from "../texts.ts";

const props = defineProps<{
  text: string;
  /** The start code of the task, for "Code zurücksetzen". */
  start: string;
  lang: string;
  toolbox: readonly string[];
  /** The commands and questions of the world, with their number of arguments. */
  commands: Readonly<Record<string, number>>;
  sensors: Readonly<Record<string, number>>;
  /** The line that ran last ("L3" is line 3), or null. */
  highlight?: string | null | undefined;
  /** The first writing mistake of the text, shown at once (and marked in the gutter). */
  error?: { line: number; why: Msg } | null | undefined;
  /** The program is only to read (a trace table): no changes, no reset, no list of words. */
  readOnly?: boolean;
}>();
const emit = defineEmits<{ text: [text: string] }>();
const { t, say } = texts(props.lang);
const source = ref(props.text);
watch(
  () => props.text,
  (v) => {
    if (v !== source.value) source.value = v;
  },
);
const lines = (s: string): number => s.split("\n").length;
const rows = computed(() => Math.min(18, Math.max(8, lines(source.value) + 1)));
const numbers = computed(() => Array.from({ length: Math.max(lines(source.value), rows.value) }, (_, i) => i + 1));
const current = computed(() => (props.highlight?.startsWith("L") ? Number(props.highlight.slice(1)) : 0));
const gutter = ref<HTMLElement | null>(null);
function sync(event: Event): void {
  if (gutter.value !== null) gutter.value.scrollTop = (event.target as HTMLTextAreaElement).scrollTop;
}
function changed(): void {
  emit("text", source.value);
}
function reset(): void {
  source.value = props.start;
  changed();
}
function onKey(e: KeyboardEvent): void {
  if (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) return;
  const area = e.target as HTMLTextAreaElement;
  // Backspace in the indentation: back one level (to the last multiple of 4)
  if (e.key === "Backspace" && area.selectionStart === area.selectionEnd) {
    const head = area.value.slice(area.value.lastIndexOf("\n", area.selectionStart - 1) + 1, area.selectionStart);
    if (head.length > 0 && /^ +$/.test(head)) {
      e.preventDefault();
      const back = head.length % 4 === 0 ? 4 : head.length % 4;
      area.setRangeText("", area.selectionStart - back, area.selectionStart, "end");
      source.value = area.value;
      changed();
    }
    return;
  }
  if (e.key !== "Enter") return;
  const before = area.value.slice(0, area.selectionStart);
  const line = before.slice(before.lastIndexOf("\n") + 1);
  const indent = (/^ */.exec(line)?.[0] ?? "") + (/:\s*$/.test(line) ? "    " : "");
  if (indent === "") return;
  e.preventDefault();
  area.setRangeText(`\n${indent}`, area.selectionStart, area.selectionEnd, "end");
  source.value = area.value;
  changed();
}
const control: Record<string, string> = {
  wiederhole: "for i in range(…):",
  solange: "while …:",
  wenn: "if …:",
  "wenn-sonst": "if …: / else:",
  nicht: "not",
  feld: "feld[i]  len(feld)",
  setze: "name = …",
  rechne: "+  -  *",
  vergleich: "==  !=  <  >  <=  >=",
  unterprogramm: "def name():",
  parameter: "def name(wert):",
};
/** The words of this task: the commands with their brackets, the questions, the Python words of its blocks. */
const words = computed(() =>
  props.toolbox
    .filter((b) => b !== "variable")
    .map((b) =>
      control[b] !== undefined
        ? control[b]
        : props.commands[b] !== undefined
          ? `${nameOf(b, props.lang)}(${props.commands[b] === 0 ? "" : "…"})`
          : `${nameOf(b, props.lang)}()`,
    ),
);
</script>

<template>
  <div class="text-editor">
    <!-- only to read: the lines as a list, the line that ran last marked across its whole width -->
    <template v-if="readOnly">
      <h3 class="read-title">{{ t("text-code-read") }}</h3>
      <ol class="read">
        <li
          v-for="(l, i) in source.replace(/\n+$/, '').split('\n')"
          :key="i"
          :class="{ current: i + 1 === current }"
          :aria-current="i + 1 === current ? 'step' : undefined"
        >
          <span class="n" aria-hidden="true">{{ i + 1 }}</span
          ><code>{{ l === "" ? " " : l }}</code>
        </li>
      </ol>
    </template>
    <label v-if="!readOnly" for="code-text">{{ t("text-code") }}</label>
    <div v-if="!readOnly" class="box">
      <div ref="gutter" class="gutter" aria-hidden="true">
        <span v-for="n in numbers" :key="n" :class="{ current: n === current, wrong: n === error?.line }">{{ n }}</span>
      </div>
      <textarea
        id="code-text"
        v-model="source"
        :rows="rows"
        wrap="off"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        :aria-describedby="readOnly ? undefined : 'code-text-words'"
        :readonly="readOnly"
        @input="changed"
        @scroll="sync"
        @keydown="onKey"
      />
    </div>
    <p v-if="!readOnly" class="actions">
      <button type="button" @click="reset">{{ t("html-reset") }}</button>
    </p>
    <p v-if="current > 0" class="ran" :class="{ big: readOnly }">{{ t("text-ran", { line: current }) }}</p>
    <!-- the mistake while writing: shown, not announced (it would interrupt every key) -->
    <p v-if="error" class="mistake">{{ say(error.why) }}</p>
    <div v-if="!readOnly" id="code-text-words" class="words">
      <p>
        <strong>{{ t("text-words") }}</strong>
        <code v-for="(w, i) in words" :key="i">{{ w }}</code>
      </p>
      <p class="subset">
        {{
          t(
            toolbox.includes("feld")
              ? "text-subset-feld"
              : toolbox.includes("setze")
                ? "text-subset-vars"
                : "text-subset",
          )
        }}
        <template v-if="toolbox.includes('vergleich') && !toolbox.includes('feld')">{{
          t("text-subset-compare")
        }}</template>
        <template v-if="toolbox.includes('unterprogramm')">{{ t("text-subset-def") }}</template>
      </p>
    </div>
  </div>
</template>

<style scoped>
.text-editor label {
  display: block;
  font-weight: 700;
  margin-bottom: 0.25rem;
}
.box {
  display: flex;
  border: 1px solid #1f2a44;
  border-radius: 0.4rem;
  overflow: hidden;
  background: #fff;
  color: #1f2a44;
}
.gutter {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0.5rem 0.4rem;
  min-width: 2.5ch;
  text-align: right;
  color: #5b6170;
  background: #f1f0ec;
  font:
    0.95rem/1.4 ui-monospace,
    monospace;
  overflow: hidden;
  user-select: none;
}
.gutter .current {
  background: #fff1b8;
  color: #111827;
  font-weight: 700;
  outline: 2px solid #111827;
}
textarea {
  flex: 1;
  min-width: 0;
  font:
    0.95rem/1.4 ui-monospace,
    monospace;
  padding: 0.5rem;
  border: none;
  resize: vertical;
  tab-size: 4;
}
textarea:focus-visible {
  outline: 3px solid #1f5fbf;
  outline-offset: -3px;
}
.gutter .wrong {
  background: #fde2e1;
  color: #8a1c13;
  font-weight: 700;
}
.mistake {
  margin: 0.25rem 0 0;
  padding: 0.3rem 0.5rem;
  border-left: 4px solid #b3261e;
  background: #fdf1f0;
  color: #1f2a44;
  font-size: 0.95rem;
}
.actions {
  margin: 0.4rem 0 0;
}
.actions button {
  min-height: 2.75rem;
  padding: 0.4rem 0.9rem;
  font: inherit;
  border-radius: 0.4rem;
  border: 1px solid #1f2a44;
  background: #fff;
  color: #1f2a44;
  cursor: pointer;
}
.ran {
  margin: 0.25rem 0 0;
  font-size: 0.9rem;
}
.words {
  margin-top: 0.5rem;
  font-size: 0.95rem;
}
.words p {
  margin: 0.25rem 0;
}
.words code {
  display: inline-block;
  margin: 0.15rem 0.3rem 0.15rem 0;
  padding: 0.05rem 0.35rem;
  border: 1px solid #b9b4a5;
  border-radius: 0.3rem;
  background: #fffdf6;
  color: #1f2a44;
  font-family: ui-monospace, monospace;
}
.subset {
  color: #374151;
}
.read-title {
  margin: 0 0 0.25rem;
  font-size: 1rem;
}
.read {
  list-style: none;
  margin: 0;
  padding: 0.4rem 0;
  border: 1px solid #1f2a44;
  border-radius: 0.4rem;
  background: #fff;
  color: #1f2a44;
  font-family: ui-monospace, monospace;
  overflow-x: auto;
}
.read li {
  display: flex;
  gap: 0.75rem;
  padding: 0.1rem 0.5rem;
  white-space: pre;
}
.read .n {
  min-width: 2ch;
  text-align: right;
  color: #5b6170;
}
.read li.current {
  background: #fff4c2;
  color: #1f2a44;
  outline: 2px solid #8a6d00;
  outline-offset: -2px;
  font-weight: 700;
}
.ran.big {
  font-size: 1rem;
}
</style>
