<script setup lang="ts">
// The variables of the run as labelled boxes: name, value and type, in the data-type colours of the other apps: a
// number "#" in blue, a truth value ✓ or ✗ in green (True or False, as Python writes it). Shown while Kiko runs and
// after; before the first run it says that the boxes appear then.
import { computed } from "vue";
import { texts } from "./texts.ts";

const props = defineProps<{
  vars: Readonly<Record<string, number | boolean>> | null;
  lang: string;
  /** The program has a truth value: explain ✓ and ✗ from the start. */
  truth?: boolean;
}>();
const { t } = texts(props.lang);
const list = computed(() => Object.entries(props.vars ?? {}));
const truth = computed(() => props.truth === true || list.value.some(([, v]) => typeof v === "boolean"));
const shown = (v: number | boolean): string => (typeof v === "boolean" ? (v ? "True" : "False") : String(v));
const kind = (v: number | boolean): string => t(typeof v === "boolean" ? "variables-truth" : "variables-number");
</script>

<template>
  <section class="variables" :aria-label="t('variables-label')">
    <h3>
      {{ t("variables-label") }} <span class="legend">{{ t("variables-legend") }}</span>
      <span v-if="truth" class="legend">{{ " " + t("variables-legend-truth") }}</span>
    </h3>
    <p v-if="list.length === 0" class="none">{{ t("variables-none") }}</p>
    <ul v-else>
      <li v-for="[name, value] in list" :key="name" class="box" :class="{ truth: typeof value === 'boolean' }">
        <span class="type" :title="kind(value)" aria-hidden="true">{{
          typeof value === "boolean" ? (value ? "✓" : "✗") : "#"
        }}</span>
        <span class="name">{{ name }}</span>
        <output class="value" :aria-label="`${name}: ${shown(value)} (${kind(value)})`">{{ shown(value) }}</output>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.variables {
  margin: 0.5rem 0;
}
h3 {
  margin: 0 0 0.25rem;
  font-size: 1rem;
}
.legend {
  font-weight: 400;
  font-size: 0.9rem;
  color: var(--page-muted, #374151);
}
.none {
  margin: 0;
  color: var(--page-muted, #4b5563);
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.box {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.6rem;
  border: 2px solid #2f5fb3;
  border-radius: 0.4rem;
  background: #fff;
  color: #1f2a44;
  font-family: ui-monospace, monospace;
}
.type {
  display: inline-grid;
  place-items: center;
  width: 1.4rem;
  height: 1.4rem;
  border-radius: 0.3rem;
  background: #2f5fb3;
  color: #fff;
  font-weight: 700;
}
.box.truth {
  border-color: #23704a;
}
.truth .type {
  background: #23704a;
}
.name {
  color: #1f2a44;
}
.value {
  min-width: 2ch;
  padding: 0 0.3rem;
  border-left: 1px solid #b9b4a5;
  font-weight: 700;
}
</style>
