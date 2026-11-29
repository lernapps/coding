<script setup lang="ts">
// One view of a program: structogram (DIN 66261), flowchart (DIN 66001) or pseudocode, drawn from the IR. The block
// that runs is marked. The diagrams are SVG; their text alternative is the pseudocode, which says the same in lines.
// "text" is the program in the workshop's Python, as learners write it.
import { computed } from "vue";
import type { Program } from "../../core/ir.ts";
import { pap } from "./pap.ts";
import { print } from "../../core/text.ts";
import { pseudocode, type Line } from "./pseudocode.ts";
import { struktogramm } from "./struktogramm.ts";
import { words } from "./words.ts";

export type ViewKind = "struktogramm" | "pap" | "pseudocode" | "text";
const props = defineProps<{ program: Program; kind: ViewKind; lang: string; highlight?: string | null | undefined }>();
const w = words(props.lang);
const lines = computed((): Line[] =>
  props.kind === "text"
    ? print(props.program, props.lang)
        .split("\n")
        .filter((l) => l.trim() !== "")
        .map((l) => ({ text: l.trim(), depth: Math.floor((/^ */.exec(l)?.[0].length ?? 0) / 4) }))
    : pseudocode(props.program, w),
);
const nsd = computed(() => (props.kind === "struktogramm" ? struktogramm(props.program, w) : []));
const flows = computed(() => (props.kind === "pap" ? pap(props.program, w) : []));
const label = computed(() => w.t(`view-name-${props.kind}`));
const now = (id: string | undefined): boolean => id !== undefined && id === props.highlight;
const pathOf = (points: [number, number][]): string =>
  points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x},${y}`).join(" ");
/** Where the "ja"/"nein" of an exit stands: beside a line going down, above the corner of one going sideways. */
const labelAt = (points: [number, number][]): { x: number; y: number; anchor: "start" | "end" } => {
  const [x0, y0] = points[0] ?? [0, 0];
  const [x1] = points[1] ?? [x0, y0];
  if (x1 === x0) return { x: x0 + 5, y: y0 + 14, anchor: "start" };
  return x1 < x0 ? { x: x1 - 4, y: y0 - 5, anchor: "end" } : { x: x1 + 4, y: y0 - 5, anchor: "start" };
};
const arrowAt = (points: [number, number][]): string => {
  const [x2, y2] = points[points.length - 1] ?? [0, 0];
  const [x1, y1] = points[points.length - 2] ?? [x2, y2 - 1];
  const a = Math.atan2(y2 - y1, x2 - x1);
  const p = (d: number): string => `${x2 - 8 * Math.cos(a + d)},${y2 - 8 * Math.sin(a + d)}`;
  return `M${x2},${y2} L${p(0.45)} L${p(-0.45)} Z`;
};
</script>

<template>
  <figure class="program-view" :aria-label="label">
    <ol v-if="kind === 'pseudocode' || kind === 'text'" class="pseudocode" :lang="kind === 'text' ? 'en' : undefined">
      <li
        v-for="(l, i) in lines"
        :key="i"
        :class="{ current: now(l.id) }"
        :style="{ paddingLeft: `${2 + l.depth * 1.5}rem` }"
      >
        <span v-if="l.depth > 0" class="sr-only">{{ w.t("view-level", { n: l.depth + 1 }) }} </span>{{ l.text }}
      </li>
    </ol>
    <template v-else>
      <template v-if="kind === 'struktogramm'">
        <div v-for="(d, i) in nsd" :key="i" class="diagram">
          <p v-if="d.title" class="title">{{ d.title }}</p>
          <svg :viewBox="`0 0 ${d.width} ${d.height}`" :style="{ width: `${d.width}px` }" aria-hidden="true">
            <template v-for="(s, k) in d.shapes" :key="k">
              <rect
                v-if="s.k === 'box'"
                :x="s.x"
                :y="s.y"
                :width="s.w"
                :height="s.h"
                class="box"
                :class="{ current: now(s.id) }"
              />
              <line v-else-if="s.k === 'line'" :x1="s.x1" :y1="s.y1" :x2="s.x2" :y2="s.y2" class="edge" />
              <text v-else :x="s.x" :y="s.y" :text-anchor="s.anchor" :class="{ small: s.small }">{{ s.text }}</text>
            </template>
          </svg>
        </div>
      </template>
      <template v-else>
        <div v-for="(f, i) in flows" :key="i" class="diagram">
          <p v-if="f.title" class="title">{{ f.title }}</p>
          <svg :viewBox="`0 0 ${f.width} ${f.height}`" :style="{ width: `${f.width}px` }" aria-hidden="true">
            <g v-for="(e, k) in f.edges" :key="`e${k}`">
              <path :d="pathOf(e.points)" class="edge" fill="none" />
              <path v-if="e.arrow" :d="arrowAt(e.points)" class="head" />
              <text
                v-if="e.label"
                :x="labelAt(e.points).x"
                :y="labelAt(e.points).y"
                :text-anchor="labelAt(e.points).anchor"
                class="small"
              >
                {{ e.label }}
              </text>
            </g>
            <g v-for="(n, k) in f.nodes" :key="`n${k}`" :class="{ current: now(n.id) }">
              <rect
                v-if="n.k === 'terminal'"
                :x="n.cx - n.w / 2"
                :y="n.y"
                :width="n.w"
                :height="n.h"
                :rx="n.h / 2"
                class="box"
              />
              <polygon
                v-else-if="n.k === 'decision'"
                :points="`${n.cx},${n.y} ${n.cx + n.w / 2},${n.y + n.h / 2} ${n.cx},${n.y + n.h} ${n.cx - n.w / 2},${n.y + n.h / 2}`"
                class="box"
              />
              <polygon
                v-else-if="n.k === 'limit-start'"
                :points="`${n.cx - n.w / 2 + 10},${n.y} ${n.cx + n.w / 2 - 10},${n.y} ${n.cx + n.w / 2},${n.y + 10} ${n.cx + n.w / 2},${n.y + n.h} ${n.cx - n.w / 2},${n.y + n.h} ${n.cx - n.w / 2},${n.y + 10}`"
                class="box"
              />
              <polygon
                v-else-if="n.k === 'limit-end'"
                :points="`${n.cx - n.w / 2},${n.y} ${n.cx + n.w / 2},${n.y} ${n.cx + n.w / 2},${n.y + n.h - 10} ${n.cx + n.w / 2 - 10},${n.y + n.h} ${n.cx - n.w / 2 + 10},${n.y + n.h} ${n.cx - n.w / 2},${n.y + n.h - 10}`"
                class="box"
              />
              <template v-else>
                <rect :x="n.cx - n.w / 2" :y="n.y" :width="n.w" :height="n.h" class="box" />
                <template v-if="n.k === 'call'">
                  <line :x1="n.cx - n.w / 2 + 6" :y1="n.y" :x2="n.cx - n.w / 2 + 6" :y2="n.y + n.h" class="edge" />
                  <line :x1="n.cx + n.w / 2 - 6" :y1="n.y" :x2="n.cx + n.w / 2 - 6" :y2="n.y + n.h" class="edge" />
                </template>
              </template>
              <text :x="n.cx" :y="n.y + n.h / 2 + 5" text-anchor="middle">{{ n.text }}</text>
            </g>
          </svg>
        </div>
      </template>
      <ol class="sr-only">
        <li v-for="(l, i) in lines" :key="i">
          {{ l.depth > 0 ? `${w.t("view-level", { n: l.depth + 1 })} ` : "" }}{{ l.text }}
        </li>
      </ol>
    </template>
  </figure>
</template>

<style scoped>
.program-view {
  margin: 0;
}
/* drawn at its own size (the same letters in every diagram); narrower only when the space is */
.diagram svg {
  display: block;
  max-width: 100%;
  height: auto;
}
.title {
  margin: 0.5rem 0 0.25rem;
  font-weight: 700;
}
.box {
  fill: transparent;
  stroke: #1f2a44;
  stroke-width: 1.5;
}
.current .box,
.box.current {
  fill: #fff1b8;
}
.edge {
  stroke: #1f2a44;
  stroke-width: 1.5;
}
.head {
  fill: #1f2a44;
}
text {
  font:
    13px ui-sans-serif,
    system-ui,
    sans-serif;
  fill: #111827;
}
text.small {
  font-size: 11px;
  fill: #374151;
}
/* numbered lines: the feedback names a line by its number */
.pseudocode {
  list-style: none;
  counter-reset: line;
  margin: 0;
  padding: 0.5rem;
  font-family: ui-monospace, monospace;
  background: #fff;
  border: 1px solid #b9b4a5;
  border-radius: 0.4rem;
}
.pseudocode li {
  counter-increment: line;
}
.pseudocode li::before {
  content: counter(line);
  position: absolute;
  left: 0;
  width: 1.4rem;
  color: #6b7280;
  text-align: right;
}
.pseudocode li {
  position: relative;
}
.pseudocode li.current {
  background: #fff1b8;
  outline: 2px solid #111827;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
