<script setup lang="ts">
// The view of the world "feld": a row of lockers with their number (from 0) and their value; the locker written last is
// marked, and a row below shows the array a task wants at the end. A text says the same for screen readers.
import type { FeldConfig, FeldState } from "../../../core/worlds/feld.ts";
import { texts } from "../../texts.ts";

const props = defineProps<{
  config: FeldConfig;
  state: FeldState;
  crashed: boolean;
  label: string;
  still: boolean;
  lang: string;
  hideTarget?: boolean;
}>();
const { t } = texts(props.lang);
</script>

<template>
  <figure class="feld" role="group" :aria-label="label">
    <figcaption>{{ t("feld-now") }}</figcaption>
    <ol class="row" :class="{ crashed }">
      <li v-for="(v, i) in state.werte" :key="i" :class="{ written: state.geschrieben === i }">
        <span class="n" aria-hidden="true">{{ i }}</span>
        <span class="sr-only">{{ t("feld-locker", { n: i }) }}</span>
        <span class="v">{{ v }}</span>
        <span v-if="state.geschrieben === i" class="sr-only">{{ t("feld-written") }}</span>
      </li>
    </ol>
    <template v-if="config.ziel !== undefined && hideTarget !== true">
      <figcaption>{{ t("feld-goal") }}</figcaption>
      <ol class="row goal">
        <li v-for="(v, i) in config.ziel" :key="i">
          <span class="n" aria-hidden="true">{{ i }}</span>
          <span class="sr-only">{{ t("feld-locker", { n: i }) }}</span>
          <span class="v">{{ v }}</span>
        </li>
      </ol>
    </template>
  </figure>
</template>

<style scoped>
.feld {
  margin: 0;
  padding: 0.5rem;
  border: 1px solid #b9b4a5;
  border-radius: 0.4rem;
  background: #fffdf6;
  color: #1f2a44;
  color-scheme: light;
}
figcaption {
  margin: 0.25rem 0;
  font-weight: 700;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  list-style: none;
  margin: 0 0 0.5rem;
  padding: 0;
}
li {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 2.75rem;
  border: 2px solid #1f2a44;
  border-radius: 0.3rem;
  background: #fff;
  color: #1f2a44;
  font-family: ui-monospace, monospace;
}
.n {
  width: 100%;
  text-align: center;
  background: #e9ebef;
  color: #374151;
  font-size: 0.85rem;
}
.v {
  padding: 0.25rem 0.4rem;
  font-weight: 700;
  font-size: 1.1rem;
}
li.written {
  border-color: #8a6d00;
  background: #fff4c2;
  color: #1f2a44;
  outline: 2px solid #8a6d00;
}
.goal li {
  border-style: dashed;
  border-color: #6b7280;
}
.goal .v {
  color: #374151;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
li {
  position: relative;
}
.crashed li {
  border-color: #b3261e;
}
</style>
