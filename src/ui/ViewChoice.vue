<script setup lang="ts">
// A view choice: several structograms, flowcharts or pseudocodes as radio buttons; one says the same as the given
// blocks. Each diagram carries its pseudocode as text, so a learner who cannot see it can compare too.
import { computed } from "vue";
import { announce } from "@lernapps/tooling/a11y";
import type { Program } from "../core/ir.ts";
import { texts, type Key } from "./texts.ts";
import ProgramView, { type ViewKind } from "./views/ProgramView.vue";

const props = defineProps<{
  options: readonly Program[];
  kind: ViewKind;
  chosen: number | null;
  lang: string;
  busy: boolean;
  /** The question above the choice, when not "Which … matches the blocks?". */
  legend?: string | undefined;
}>();
const emit = defineEmits<{ act: [name: string, value: number] }>();
const { t } = texts(props.lang);
const LETTERS = "ABCD";
const items = computed(() =>
  props.options.map((program, i) => ({
    i,
    program,
    name: t(`choice-name-${props.kind}` as Key, { letter: LETTERS[i] ?? String(i + 1) }),
  })),
);
function choose(i: number): void {
  if (props.busy || i === props.chosen) return;
  emit("act", "ansicht", i);
  announce(t("picture-chosen", { name: items.value[i]?.name ?? "" }));
}
</script>

<template>
  <fieldset class="choice">
    <legend>{{ legend ?? t(`choice-legend-${kind}` as Key) }}</legend>
    <div class="grid">
      <!-- the whole card chooses (a pointer on the diagram), the radio button is what keyboards and readers use -->
      <div
        v-for="item in items"
        :key="item.i"
        class="option"
        :class="{ chosen: chosen === item.i }"
        @click="choose(item.i)"
      >
        <label class="head">
          <input
            type="radio"
            name="ansicht"
            :checked="chosen === item.i"
            :disabled="busy"
            :aria-describedby="`ansicht-text-${item.i}`"
            @change="choose(item.i)"
          />
          <span class="name">{{ item.name }}</span>
        </label>
        <!-- the radio button is described by its view (its pseudocode as text, with the levels of nesting) -->
        <div :id="`ansicht-text-${item.i}`">
          <ProgramView :program="item.program" :kind="kind" :lang="lang" />
        </div>
      </div>
    </div>
  </fieldset>
</template>

<style scoped>
.choice {
  border: none;
  padding: 0;
  margin: 0.5rem 0;
}
.choice legend {
  font-weight: 700;
  padding: 0;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 23rem), 1fr));
  gap: 0.5rem;
  margin-top: 0.25rem;
}
.option {
  display: block;
  border: 2px solid #b9b4a5;
  border-radius: 0.4rem;
  padding: 0.4rem;
  cursor: pointer;
  background: #fffdf6;
  color: #1f2a44;
}
.option.chosen {
  border-color: #1f5fbf;
  box-shadow: 0 0 0 2px #1f5fbf;
}
.head {
  display: block;
  margin-bottom: 0.3rem;
}
.option input {
  width: 1.2rem;
  height: 1.2rem;
  vertical-align: middle;
}
.name {
  font-weight: 700;
  margin-left: 0.3rem;
}
</style>
