<script setup lang="ts">
// The strip above a task of the learning path: the way back to the path, chapter and stage (with dots), and which task of
// the chapter this is, one segment per task. The segments tell solved (filled), this one (framed) and open by their
// look and by the words of the label; the theme's colours (`--page-*`).
import { computed } from "vue";
import { STAGES, inOrder, placeOf, type Words } from "../data/lernweg.ts";
import { langOf, texts } from "./texts.ts";

const props = defineProps<{ id: string; lang: string; solved: readonly string[] }>();
const { t } = texts(props.lang);
const l = langOf(props.lang);
const words = (x: Words): string => x[l];
const place = computed(() => placeOf(props.id));
const tasks = computed(() => (place.value === null ? [] : inOrder(place.value.chapter)));
const solvedCount = computed(() => tasks.value.filter((x) => props.solved.includes(x.id)).length);
const stage = computed(() => STAGES.find((s) => s.n === place.value?.task.stage));
</script>

<template>
  <div v-if="place !== null" class="strip">
    <nav :aria-label="t('path-here')">
      <a class="back" href="#lernweg">← {{ t("path-link") }}</a>
      <span aria-hidden="true" class="sep">/</span>
      <span>{{
        place.chapter.n > 0
          ? t("path-chapter-short", { n: place.chapter.n, title: words(place.chapter.title) })
          : t("path-side-short", { title: words(place.chapter.title) })
      }}</span>
      <span aria-hidden="true" class="sep">/</span>
      <span class="stage">
        <span class="dots" aria-hidden="true">
          <span v-for="d in 3" :key="d" :class="{ on: d <= place.task.stage }" />
        </span>
        {{ t("path-stage", { n: place.task.stage, name: stage === undefined ? "" : words(stage.name) }) }}
      </span>
    </nav>
    <div class="progress">
      <span class="of">{{ t("path-task-of", { i: place.index, m: place.count }) }}</span>
      <span
        class="segments"
        role="img"
        :aria-label="t('path-strip-label', { i: place.index, m: place.count, n: solvedCount })"
      >
        <span
          v-for="(x, i) in tasks"
          :key="x.id"
          class="seg"
          :class="{ solved: solved.includes(x.id), here: i + 1 === place.index }"
        />
      </span>
    </div>
  </div>
</template>

<style scoped>
.strip {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin: 0 0 0.5rem;
  color: var(--page-text);
}
nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.75rem;
  font-size: 0.95rem;
}
.back {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  font-weight: 600;
}
.sep {
  color: var(--page-border);
}
.stage {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 600;
}
.dots {
  display: inline-flex;
  gap: 3px;
}
.dots span {
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 50%;
  border: 2px solid var(--page-text);
  box-sizing: border-box;
}
.dots .on {
  background: var(--page-text);
}
.progress {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.75rem;
}
.of {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--page-muted);
}
.segments {
  display: inline-flex;
  gap: 4px;
}
.seg {
  width: 2rem;
  height: 0.65rem;
  border-radius: 0.35rem;
  border: 2px solid var(--page-border);
  box-sizing: border-box;
  background: var(--page-background);
}
.seg.solved {
  background: var(--page-right);
  border-color: var(--page-right);
}
.seg.here {
  height: 1rem;
  margin-top: -0.175rem;
  border-color: var(--page-accent);
  background: var(--page-surface);
}
.seg.here.solved {
  background: var(--page-right);
}
</style>
