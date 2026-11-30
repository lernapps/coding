<script setup lang="ts">
// The overview of the learning path (route "lernweg"): where to go on, the nine chapters at a glance, and each chapter
// with its tasks in the three stages. What is solved comes from the device (the page gets the ids). Chapters are
// <details>, the one to continue in is open; nothing is locked, the order is only advised. Colours are the theme's
// (`--page-*`); the state of a task is told by a sign and a word, never by colour alone.
import { computed } from "vue";
import { BUILT_IN } from "../data/index.ts";
import { CHAPTERS, SIDE, STAGES, inOrder, whereNext, type Chapter, type Words } from "../data/lernweg.ts";
import { langOf, texts } from "./texts.ts";

const props = defineProps<{ lang: string; solved: readonly string[] }>();
const { t, text } = texts(props.lang);
const l = langOf(props.lang);
const words = (x: Words): string => x[l];
const done = (id: string): boolean => props.solved.includes(id);
const count = (c: Chapter): number => c.tasks.filter((x) => done(x.id)).length;
const where = computed(() => whereNext(done));
const nextId = computed(() => where.value?.id ?? null);
const titleOf = (id: string): string => text(BUILT_IN[id]?.title);
const tasksOf = (c: Chapter, stage: 1 | 2 | 3) => inOrder(c).filter((x) => x.stage === stage);
const stagesOf = (c: Chapter) => STAGES.filter((s) => tasksOf(c, s.n).length > 0);
const chapterOf = (id: string): Chapter | undefined =>
  [...CHAPTERS, SIDE].find((c) => c.tasks.some((x) => x.id === id));
const stateOf = (id: string): "solved" | "next" | "open" =>
  done(id) ? "solved" : id === nextId.value ? "next" : "open";
const advice = (c: Chapter): string | null => {
  const before = CHAPTERS.find((x) => x.id === c.after);
  return before === undefined ? null : t("path-advice", { n: before.n, title: words(before.title) });
};
const range = (c: Chapter): string => {
  const ns = stagesOf(c).map((s) => s.n);
  return t("path-stages", { a: Math.min(...ns), b: Math.max(...ns) });
};
const nextStage = computed(() => {
  const id = where.value?.id;
  return chapterOf(id ?? "")?.tasks.find((x) => x.id === id)?.stage ?? 0;
});
const nextIndex = computed(() =>
  where.value === null ? 0 : inOrder(where.value.chapter).findIndex((x) => x.id === where.value?.id) + 1,
);
</script>

<template>
  <section class="path" :aria-labelledby="'path-title'">
    <h2 id="path-title">{{ t("path-title") }}</h2>
    <p class="intro">{{ t("path-intro") }}</p>

    <section v-if="where !== null" class="go" :aria-label="t('path-next-label')">
      <div class="go-text">
        <span class="label">{{ t("path-next-label") }}</span>
        <span class="go-title">{{
          t("path-next-task", { chapter: words(where.chapter.title), stage: nextStage, title: titleOf(where.id) })
        }}</span>
        <span class="go-where">{{
          where.chapter.n === 0
            ? t("path-next-where-side", { i: nextIndex, m: where.chapter.tasks.length })
            : t("path-next-where", { n: where.chapter.n, i: nextIndex, m: where.chapter.tasks.length })
        }}</span>
      </div>
      <a class="primary" :href="`#${where.id}`">{{ t("path-continue") }} →</a>
    </section>
    <p v-else class="go done-all">{{ t("path-all-done") }}</p>

    <p class="strip-title">{{ t("path-strip", { n: CHAPTERS.length }) }}</p>
    <ol class="strip">
      <li v-for="c in CHAPTERS" :key="c.id">
        <span class="bar" aria-hidden="true"
          ><span class="fill" :style="{ width: `${(100 * count(c)) / c.tasks.length}%` }"
        /></span>
        <span class="n">{{ c.n }}</span>
        <span class="name">{{ words(c.title) }}</span>
      </li>
    </ol>

    <details
      v-for="c in [...CHAPTERS, SIDE]"
      :key="c.id"
      class="chapter"
      :class="{ side: c.n === 0, current: where?.chapter === c }"
      :open="where?.chapter === c"
    >
      <summary>
        <span v-if="c.n > 0" class="badge" :class="{ full: count(c) === c.tasks.length }" aria-hidden="true">{{
          c.n
        }}</span>
        <span class="head">
          <span class="title">{{
            c.n > 0 ? t("path-chapter", { n: c.n, title: words(c.title) }) : words(c.title)
          }}</span>
          <span class="goal">{{ words(c.goal) }}</span>
          <span class="range">{{ range(c) }}</span>
        </span>
        <span class="progress">
          <span class="count">{{
            count(c) === c.tasks.length
              ? t("path-solved-all", { m: c.tasks.length })
              : t("path-solved", { n: count(c), m: c.tasks.length })
          }}</span>
          <span class="bar" aria-hidden="true"
            ><span class="fill" :style="{ width: `${(100 * count(c)) / c.tasks.length}%` }"
          /></span>
        </span>
      </summary>
      <div class="body">
        <p v-if="advice(c) !== null" class="advice">{{ advice(c) }}</p>
        <div class="stages">
          <div v-for="s in stagesOf(c)" :key="s.n" class="stage">
            <h3>
              <span class="dots" aria-hidden="true">
                <span v-for="d in 3" :key="d" :class="{ on: d <= s.n }" />
              </span>
              {{ t("path-stage", { n: s.n, name: words(s.name) }) }}
            </h3>
            <p class="what">{{ words(s.what) }}</p>
            <ul>
              <li v-for="x in tasksOf(c, s.n)" :key="x.id">
                <a :href="`#${x.id}`" class="task" :class="stateOf(x.id)">
                  <span class="mark" aria-hidden="true">{{
                    stateOf(x.id) === "solved" ? "✓" : stateOf(x.id) === "next" ? "→" : ""
                  }}</span>
                  <span class="what-task">
                    <span class="task-title">{{ titleOf(x.id) }}</span>
                    <span class="task-state">{{ t(`path-state-${stateOf(x.id)}` as never) }}</span>
                  </span>
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </details>

    <p class="note">{{ t("path-progress-note") }}</p>
  </section>
</template>

<style scoped>
.path {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  color: var(--page-text);
}
h2 {
  margin: 0;
  font-size: 1.6rem;
}
.intro {
  margin: 0;
  max-width: 62ch;
  color: var(--page-muted);
}
.go {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1.5rem;
  padding: 1rem 1.25rem;
  border: 2px solid var(--page-text);
  border-radius: 0.9rem;
  background: var(--page-surface);
}
.done-all {
  margin: 0;
}
.go-text {
  flex: 1 1 18rem;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}
.label {
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--page-muted);
}
.go-title {
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
}
.go-where {
  color: var(--page-muted);
  font-size: 0.95rem;
}
.primary {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0 1.25rem;
  border-radius: 0.6rem;
  background: var(--page-accent);
  color: var(--page-on-accent);
  font-weight: 600;
  text-decoration: none;
}
.strip-title {
  margin: 0.5rem 0 0;
  font-size: 1.1rem;
  font-weight: 700;
}
.strip {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(5.5rem, 1fr));
  gap: 0.5rem;
}
.strip li {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.strip .n {
  font-weight: 700;
  font-size: 0.85rem;
}
.strip .name {
  font-size: 0.8rem;
  line-height: 1.25;
  color: var(--page-muted);
}
.bar {
  display: block;
  height: 0.5rem;
  border-radius: 0.25rem;
  background: var(--page-border-soft);
  overflow: hidden;
}
.fill {
  display: block;
  height: 100%;
  background: var(--page-right);
}
.chapter {
  border: 1px solid var(--page-border);
  border-radius: 0.9rem;
  background: var(--page-surface);
  overflow: hidden;
}
.chapter.current {
  border: 2px solid var(--page-text);
}
.chapter.side {
  border-style: dashed;
}
summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1rem;
  min-height: 2.75rem;
  padding: 0.75rem 1rem;
  cursor: pointer;
}
summary {
  list-style: none;
}
summary::-webkit-details-marker {
  display: none;
}
summary::after {
  content: "";
  flex: none;
  width: 0.6rem;
  height: 0.6rem;
  margin-left: auto;
  border-right: 2px solid var(--page-text);
  border-bottom: 2px solid var(--page-text);
  transform: rotate(45deg);
}
details[open] > summary::after {
  transform: rotate(-135deg);
}
.range {
  font-size: 0.8rem;
  color: var(--page-muted);
}
.badge {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 50%;
  border: 2px solid var(--page-text);
  font-weight: 700;
  background: var(--page-background);
}
.badge.full {
  background: var(--page-right);
  border-color: var(--page-right);
  color: var(--page-right-background);
}
.current .badge {
  background: var(--page-accent);
  border-color: var(--page-accent);
  color: var(--page-on-accent);
}
.head {
  flex: 1 1 14rem;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}
.title {
  font-weight: 700;
  font-size: 1.1rem;
}
.goal {
  font-size: 0.9rem;
  color: var(--page-muted);
}
.progress {
  flex: 0 1 12rem;
  min-width: 9rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}
.count {
  font-size: 0.9rem;
  font-weight: 600;
}
.body {
  padding: 0.25rem 1rem 1rem;
  border-top: 1px solid var(--page-border-soft);
}
.advice {
  margin: 0.75rem 0 0;
  display: inline-block;
  padding: 0.15rem 0.7rem;
  border: 1px solid var(--page-border);
  border-radius: 999px;
  font-size: 0.85rem;
  color: var(--page-muted);
}
.stages {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 1rem 1.25rem;
  margin-top: 0.75rem;
}
h3 {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-size: 1rem;
}
.dots {
  display: inline-flex;
  gap: 3px;
}
.dots span {
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 50%;
  border: 2px solid var(--page-text);
  box-sizing: border-box;
}
.dots .on {
  background: var(--page-text);
}
.what {
  margin: 0.25rem 0 0.5rem;
  font-size: 0.85rem;
  line-height: 1.4;
  color: var(--page-muted);
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.task {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  min-height: 2.75rem;
  padding: 0.6rem 0.75rem;
  box-sizing: border-box;
  border: 1px solid var(--page-border-soft);
  border-radius: 0.6rem;
  background: var(--page-background);
  color: var(--page-text);
  text-decoration: none;
}
.task:hover {
  border-color: var(--page-border);
}
.task.solved {
  background: var(--page-right-background);
  border-color: var(--page-right);
}
.task.next {
  border: 2px solid var(--page-accent);
}
.mark {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  border: 2px solid var(--page-border);
  box-sizing: border-box;
  font-size: 0.8rem;
  font-weight: 700;
}
.solved .mark {
  background: var(--page-right);
  border-color: var(--page-right);
  color: var(--page-right-background);
}
.next .mark {
  background: var(--page-accent);
  border-color: var(--page-accent);
  color: var(--page-on-accent);
}
.what-task {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}
.task-title {
  font-weight: 600;
  line-height: 1.3;
}
.task-state {
  font-size: 0.8rem;
  color: var(--page-muted);
}
.note {
  margin: 0.5rem 0 0;
  font-size: 0.9rem;
  color: var(--page-muted);
}
</style>
