<script setup lang="ts">
// The learner's trace table: one row per run of the line, one column per variable, a text field in each cell (a number,
// or True or False). Learners add a row for each run (and take the last one away), so the table does not tell how often
// the loop runs. The cell the verdict names is marked, in colour, with ✗ and as invalid.
import { texts } from "./texts.ts";

const props = defineProps<{
  line: number;
  names: readonly string[];
  cells: readonly (readonly string[])[];
  lang: string;
  busy: boolean;
  /** What each column holds: a choice of True or False, whole numbers, or anything (negative numbers, a dash). */
  kinds: readonly ("wahrheit" | "zahl" | "text")[];
  /** The cell the verdict names (from 1), or null. */
  wrong: { row: number; col: number } | null;
}>();
const emit = defineEmits<{
  act: [name: string, value: { zeile: number; spalte: number; wert: string } | "dazu" | "weg"];
}>();
const { t } = texts(props.lang);
const isWrong = (r: number, c: number): boolean => props.wrong?.row === r && props.wrong.col === c;
function changed(r: number, c: number, event: Event): void {
  emit("act", "zelle", { zeile: r, spalte: c, wert: (event.target as HTMLInputElement | HTMLSelectElement).value });
}
/** A touch or click into a field marks its content, so that it is easy to write over (also on a phone). */
function markAll(event: Event): void {
  const field = event.target as HTMLInputElement;
  field.select();
  field.setSelectionRange(0, field.value.length);
}
</script>

<template>
  <section class="trace" aria-labelledby="trace-title">
    <h3 id="trace-title">{{ t("trace-label") }}</h3>
    <table>
      <caption>
        {{
          t("trace-caption", { line })
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col">{{ t("trace-row") }}</th>
          <th v-for="name in names" :key="name" scope="col">
            <code>{{ name }}</code>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, r) in cells" :key="r">
          <th scope="row">{{ r + 1 }}</th>
          <td v-for="(cell, c) in row" :key="c" :class="{ wrong: isWrong(r + 1, c + 1) }">
            <!-- True or False: a choice, no typing -->
            <select
              v-if="kinds[c] === 'wahrheit'"
              :value="cell"
              :aria-label="t('trace-cell', { row: r + 1, name: names[c] ?? '' })"
              :aria-invalid="isWrong(r + 1, c + 1) ? 'true' : undefined"
              :disabled="busy"
              @change="changed(r + 1, c + 1, $event)"
            >
              <option value="">–</option>
              <option value="True">True</option>
              <option value="False">False</option>
            </select>
            <!-- whole numbers: the number keyboard; else the full one (a minus, a dash) -->
            <input
              v-else
              type="text"
              :inputmode="kinds[c] === 'zahl' ? 'numeric' : 'text'"
              :pattern="kinds[c] === 'zahl' ? '[0-9]*' : undefined"
              enterkeyhint="next"
              :value="cell"
              maxlength="12"
              size="7"
              spellcheck="false"
              autocapitalize="off"
              autocomplete="off"
              :aria-label="t('trace-cell', { row: r + 1, name: names[c] ?? '' })"
              :aria-invalid="isWrong(r + 1, c + 1) ? 'true' : undefined"
              :readonly="busy"
              @focus="markAll"
              @input="changed(r + 1, c + 1, $event)"
            />
            <span v-if="isWrong(r + 1, c + 1)" class="mark"
              ><span aria-hidden="true">✗</span><span class="sr-only">{{ t("trace-wrong") }}</span></span
            >
          </td>
        </tr>
      </tbody>
    </table>
    <p class="rows">
      <button type="button" :aria-disabled="busy || cells.length >= 12" @click="emit('act', 'reihe', 'dazu')">
        + {{ t("trace-add") }}
      </button>
      <button type="button" :aria-disabled="busy || cells.length <= 1" @click="emit('act', 'reihe', 'weg')">
        − {{ t("trace-remove") }}
      </button>
      <span aria-live="polite">{{ t("trace-rows", { count: cells.length }) }}</span>
    </p>
  </section>
</template>

<style scoped>
.trace {
  margin: 0.5rem 0;
}
h3 {
  margin: 0 0 0.25rem;
  font-size: 1rem;
}
table {
  border-collapse: collapse;
}
caption {
  caption-side: top;
  text-align: left;
  white-space: nowrap;
  padding-bottom: 0.25rem;
  color: var(--page-muted, #374151);
}
th,
td {
  border: 1px solid #b9b4a5;
  padding: 0.2rem 0.4rem;
  text-align: center;
}
thead th {
  background: #f3efe4;
  color: #1f2a44;
}
input,
select {
  font: inherit;
  font-family: ui-monospace, monospace;
  min-height: 2.75rem;
  width: 7ch;
  text-align: center;
  border: 1px solid #1f2a44;
  border-radius: 0.3rem;
  background: #fff;
  color: #1f2a44;
}
td.wrong input {
  border: 2px solid #b3261e;
}
.mark {
  color: #b3261e;
  font-weight: 700;
}
.rows {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin: 0.5rem 0 0;
}
.rows button {
  min-height: 2.75rem;
  padding: 0.4rem 0.8rem;
  border: 1px solid #1f2a44;
  border-radius: 0.4rem;
  background: #fff;
  color: #1f2a44;
  font: inherit;
  cursor: pointer;
}
.rows button[aria-disabled="true"] {
  opacity: 0.55;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
</style>
