<script setup lang="ts">
// The learner's own program in other views, as tabs under the blocks: they draw themselves while the learner builds.
// Tabs follow the ARIA pattern (arrow keys move between them).
import { nextTick, ref } from "vue";
import type { Program } from "../../core/ir.ts";
import { texts } from "../texts.ts";
import ProgramView, { type ViewKind } from "./ProgramView.vue";

const props = defineProps<{
  program: Program;
  views: readonly ViewKind[];
  lang: string;
  highlight?: string | null | undefined;
}>();
const { t } = texts(props.lang);
const shown = ref<ViewKind>(props.views[0] ?? "pseudocode");
const buttons = ref<HTMLButtonElement[]>([]);
async function onKey(e: KeyboardEvent): Promise<void> {
  const i = props.views.indexOf(shown.value);
  const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if (step === 0) return;
  e.preventDefault();
  shown.value = props.views[(i + step + props.views.length) % props.views.length] ?? shown.value;
  await nextTick();
  buttons.value[props.views.indexOf(shown.value)]?.focus();
}
</script>

<template>
  <section class="view-tabs" :aria-label="t('views-label')">
    <h3>{{ t("views-label") }}</h3>
    <div role="tablist" :aria-label="t('views-label')" @keydown="onKey">
      <button
        v-for="v in views"
        :id="`ansicht-tab-${v}`"
        :key="v"
        ref="buttons"
        type="button"
        role="tab"
        :aria-selected="shown === v"
        aria-controls="ansicht-panel"
        :tabindex="shown === v ? 0 : -1"
        @click="shown = v"
      >
        {{ t(`view-name-${v}`) }}
      </button>
    </div>
    <div id="ansicht-panel" role="tabpanel" :aria-labelledby="`ansicht-tab-${shown}`" class="panel">
      <ProgramView :program="program" :kind="shown" :lang="lang" :highlight="highlight" />
    </div>
  </section>
</template>

<style scoped>
.view-tabs {
  margin-top: 0.75rem;
}
h3 {
  margin: 0 0 0.25rem;
  font-size: 1rem;
}
[role="tablist"] {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}
[role="tab"] {
  border: 2px solid #b9b4a5;
  border-bottom: none;
  border-radius: 0.4rem 0.4rem 0 0;
  background: #f3efe3;
  color: #1f2a44;
  padding: 0.35rem 0.75rem;
  font: inherit;
  cursor: pointer;
}
[role="tab"][aria-selected="true"] {
  background: #fff;
  color: #1f2a44;
  border-color: #1f5fbf;
  font-weight: 700;
}
.panel {
  border: 2px solid #1f5fbf;
  border-radius: 0 0.4rem 0.4rem 0.4rem;
  padding: 0.5rem;
  background: #fff;
  color: #1f2a44;
  overflow-x: auto;
}
</style>
