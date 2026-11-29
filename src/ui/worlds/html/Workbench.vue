<script setup lang="ts">
// World "html": text fields for HTML and CSS with line numbers, and a preview. The preview is an <iframe sandbox>
// without "allow-scripts" (nothing of the learner's code runs) and with "allow-same-origin" only so that this component
// can read its DOM; a Content-Security-Policy in its srcdoc forbids every request but inline styles and the app's own
// images, and the code is cleaned first (no script, meta, base, link, frames, objects; links open a new window, which
// the sandbox forbids). "Prüfen" reads the DOM of the preview, and of hidden test pages with the learner's CSS when the
// task has some, and sends them to the core, which checks the syntax of the code and then the pages.
import { computed, onMounted, ref, useTemplateRef, watch } from "vue";
import { STYLES, type Node } from "../../../core/worlds/html.ts";
import { texts } from "../../texts.ts";

type Code = { html: string; css: string };
const props = defineProps<{
  code: Code;
  start: Code;
  lang: string;
  /** What learners may change. */
  only: "beides" | "html" | "css";
  /** The HTML of the hidden test pages (the learner's CSS is tried on them too). */
  pages: readonly string[];
  /** The target picture: the page as it should look, shown beside the preview. */
  target?: Code | undefined;
  /** The document mode: the HTML is a whole document; the snapshot starts at <html>. */
  dokument?: boolean | undefined;
}>();
const emit = defineEmits<{ code: [code: Code]; check: [doms: Node[]] }>();
const { t } = texts(props.lang);
const frame = useTemplateRef<HTMLIFrameElement>("frame");
const targetFrame = useTemplateRef<HTMLIFrameElement>("targetFrame");
const hidden = useTemplateRef<HTMLIFrameElement[]>("hidden");
const html = ref(props.code.html);
const css = ref(props.code.css);
const busy = ref(false);

const POLICY = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:";
// <meta charset> and <meta name> say something about the page and stay; <meta http-equiv> could set a policy or reload
const DROP = "script, meta[http-equiv], base, link, iframe, frame, frameset, object, embed, form, noscript, template";
/** Marks what the workshop puts into a document itself (policy, base, default style): the snapshot leaves it out. */
const OWN = "data-werkstatt";

/** The learner's HTML (a piece of a body, or with `whole` a document) without what could run, load or navigate. */
function cleaned(source: string, whole: boolean): Document {
  const doc = new DOMParser().parseFromString(whole ? source : `<body>${source}</body>`, "text/html");
  for (const el of doc.querySelectorAll(DROP)) el.remove();
  for (const el of doc.querySelectorAll("*"))
    for (const attr of [...el.attributes])
      if (/^on/i.test(attr.name) || /^\s*javascript:/i.test(attr.value)) el.removeAttribute(attr.name);
  // A link must not open (also not with Ctrl-click into a new, unsandboxed tab): its address moves to data-href, which
  // the snapshot reads as href again.
  for (const el of doc.body.querySelectorAll("[href], [xlink\\:href]")) {
    el.setAttribute("data-href", el.getAttribute("href") ?? el.getAttribute("xlink:href") ?? "");
    el.removeAttribute("href");
    el.removeAttribute("xlink:href");
  }
  return doc;
}
// Serialized node by node; it goes only into the sandboxed srcdoc, never into this page.
// (the serializer names the namespace on each top element; HTML does not need it)
const serialized = (n: globalThis.Node): string =>
  new XMLSerializer().serializeToString(n).replace(/ xmlns="http:\/\/www\.w3\.org\/1999\/xhtml"/g, "");
function clean(source: string): string {
  return [...cleaned(source, false).body.childNodes].map(serialized).join("");
}
/** The app's own images: learners write src="kiko.svg". */
const IMAGES = new URL("../bilder/", import.meta.url).href;
const ownHead = (style: string): string =>
  `<meta ${OWN} http-equiv="Content-Security-Policy" content="${POLICY}"><base ${OWN} href="${IMAGES}">` +
  `<style ${OWN}>body{font-family:sans-serif;margin:8px}:where(a[data-href]){color:#0645ad;text-decoration:underline}</style>` +
  `<style ${OWN}>${style.replace(/<\/style/gi, "<\\/style")}</style>`;
/** A piece of a body in the workshop's frame; in the document mode the learner's document with the workshop's head. */
function page(body: string, style: string): string {
  if (!props.dokument) return `<!doctype html><html><head>${ownHead(style)}</head><body>${clean(body)}</body></html>`;
  const doc = cleaned(body, true);
  // <style> of the learner's document as raw text (the serializer would escape the ">" of "ul > li")
  const styles = [...doc.querySelectorAll("style")].map((el) => {
    el.remove();
    return `<style>${(el.textContent ?? "").replace(/<\/style/gi, "<\\/style")}</style>`;
  });
  const html = serialized(doc.documentElement);
  // the workshop's part first in <head> (the policy holds before anything else); a document without <!DOCTYPE html>
  // stays without it (the browser shows it in quirks mode, as it would)
  const withOwn = html.replace(/<head(\s[^>]*)?>/i, (h) => `${h}${ownHead(style)}${styles.join("")}`);
  return `${doc.doctype === null ? "" : "<!doctype html>"}${withOwn}`;
}

/** The preview's body (in the document mode: its document from <html>) as a tree: tag, attributes, own text, styles. */
function snapshot(el: Element, view: Window): Node {
  const style = view.getComputedStyle(el);
  const own = [...el.childNodes]
    .filter((n) => n.nodeType === 3)
    .map((n) => (n.textContent ?? "").trim())
    .filter((s) => s !== "")
    .join(" ");
  return {
    tag: el.tagName.toLowerCase(),
    attrs: Object.fromEntries([...el.attributes].map((a) => [a.name === "data-href" ? "href" : a.name, a.value])),
    text: own.slice(0, 200),
    style: Object.fromEntries(STYLES.map((p) => [p.replace("-top", ""), style.getPropertyValue(p)])),
    children: [...el.children]
      .filter((c) => !c.hasAttribute(OWN))
      .slice(0, 200)
      .map((c) => snapshot(c, view)),
  };
}

/** The document each frame shows now (after its load). */
const shown = new WeakMap<HTMLIFrameElement, string>();
/** Shows a document in a frame and reads its DOM once it is there (at once when it is there already). */
function render(f: HTMLIFrameElement, doc: string): Promise<Node | null> {
  return new Promise((resolve) => {
    const read = (): void => {
      const d = f.contentDocument;
      const v = f.contentWindow;
      if (!d?.body || !v) return resolve(null);
      // the document mode: a root above <html>, so that the selector "html" finds it
      resolve(
        props.dokument
          ? { tag: "#document", attrs: {}, text: "", style: {}, children: [snapshot(d.documentElement, v)] }
          : snapshot(d.body, v),
      );
    };
    if (shown.get(f) === doc && f.contentDocument?.readyState === "complete") {
      read();
      return;
    }
    f.addEventListener(
      "load",
      () => {
        shown.set(f, doc);
        read();
      },
      { once: true },
    );
    f.srcdoc = doc;
  });
}

let timer: ReturnType<typeof setTimeout> | undefined;
function preview(): void {
  if (frame.value !== null) void render(frame.value, page(html.value, css.value));
}
function changed(): void {
  emit("code", { html: html.value, css: css.value });
  clearTimeout(timer);
  timer = setTimeout(preview, 300);
}
onMounted(() => {
  preview();
  if (targetFrame.value !== null && props.target !== undefined)
    void render(targetFrame.value, page(props.target.html, props.target.css));
});
watch(
  () => props.code,
  (c) => {
    if (c.html === html.value && c.css === css.value) return;
    html.value = c.html;
    css.value = c.css;
    preview();
  },
);

async function check(): Promise<void> {
  const f = frame.value;
  if (f === null || busy.value) return;
  busy.value = true;
  clearTimeout(timer);
  const own = await render(f, page(html.value, css.value));
  const others = await Promise.all(
    props.pages.map((body, i) => {
      const h = hidden.value?.[i];
      return h === undefined ? Promise.resolve(null) : render(h, page(body, css.value));
    }),
  );
  busy.value = false;
  const doms = [own, ...others];
  if (doms.every((d): d is Node => d !== null)) emit("check", doms);
}
function reset(): void {
  html.value = props.start.html;
  css.value = props.start.css;
  changed();
}

const lines = (text: string): number => Math.max(1, text.split("\n").length);
const rows = computed(() => Math.min(16, Math.max(7, lines(html.value) + 1, lines(css.value) + 1)));
/** The line numbers scroll with the text. */
function sync(event: Event): void {
  const area = event.target as HTMLTextAreaElement;
  const gutter = area.previousElementSibling;
  if (gutter instanceof HTMLElement) gutter.scrollTop = area.scrollTop;
}
const numbers = (text: string): string =>
  Array.from({ length: Math.max(lines(text), rows.value) }, (_, i) => i + 1).join("\n");
</script>

<template>
  <div class="html-world">
    <div class="code">
      <div v-if="!(only === 'css' && html.trim() === '')" class="field">
        <label for="code-html">
          {{ t("html-code") }} <span v-if="only === 'css'" class="locked">({{ t("html-locked") }})</span>
        </label>
        <div class="box">
          <pre class="gutter" aria-hidden="true">{{ numbers(html) }}</pre>
          <textarea
            id="code-html"
            v-model="html"
            :rows="rows"
            :readonly="only === 'css'"
            wrap="off"
            spellcheck="false"
            autocapitalize="off"
            autocomplete="off"
            @input="changed"
            @scroll="sync"
          />
        </div>
      </div>
      <div v-if="!(only === 'html' && css.trim() === '')" class="field">
        <label for="code-css">
          {{ t("css-code") }} <span v-if="only === 'html'" class="locked">({{ t("html-locked") }})</span>
        </label>
        <div class="box">
          <pre class="gutter" aria-hidden="true">{{ numbers(css) }}</pre>
          <textarea
            id="code-css"
            v-model="css"
            :rows="rows"
            :readonly="only === 'html'"
            wrap="off"
            spellcheck="false"
            autocapitalize="off"
            autocomplete="off"
            @input="changed"
            @scroll="sync"
          />
        </div>
      </div>
    </div>
    <p class="actions">
      <button type="button" class="primary" :aria-disabled="busy" @click="check">{{ t("html-check") }}</button>
      <button type="button" @click="reset">{{ t("html-reset") }}</button>
    </p>
    <div class="previews" :class="{ two: target !== undefined }">
      <section class="preview" :aria-label="t('html-preview')">
        <h3>{{ target === undefined ? t("html-preview") : t("html-yours") }}</h3>
        <iframe ref="frame" :title="t('html-preview')" sandbox="allow-same-origin" referrerpolicy="no-referrer" />
      </section>
      <section v-if="target !== undefined" class="preview target" :aria-label="t('html-target')">
        <h3>{{ t("html-target") }}</h3>
        <iframe ref="targetFrame" :title="t('html-target')" sandbox="allow-same-origin" referrerpolicy="no-referrer" />
      </section>
    </div>
    <div class="hidden-pages" aria-hidden="true">
      <iframe
        v-for="(_, i) in pages"
        :key="i"
        ref="hidden"
        tabindex="-1"
        sandbox="allow-same-origin"
        referrerpolicy="no-referrer"
      />
    </div>
  </div>
</template>

<style scoped>
.code {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: 0.75rem;
}
.field label {
  display: block;
  font-weight: 700;
  margin-bottom: 0.25rem;
}
.locked {
  font-weight: 400;
}
.box {
  display: flex;
  border: 1px solid #1f2a44;
  border-radius: 0.4rem;
  overflow: hidden;
  background: #fff;
}
.gutter {
  margin: 0;
  padding: 0.5rem 0.4rem;
  min-width: 2ch;
  text-align: right;
  color: #5b6170;
  background: #f1f0ec;
  font:
    0.95rem/1.4 ui-monospace,
    monospace;
  overflow: hidden;
  user-select: none;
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
}
textarea:focus-visible {
  outline: 3px solid #1f5fbf;
  outline-offset: -3px;
}
textarea[readonly] {
  background: #f7f7f5;
  color: #374151;
}
.actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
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
.previews.two {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: 0.75rem;
}
.target iframe {
  border-style: dashed;
  border-color: #2f7d32;
}
.preview h3 {
  margin: 0.5rem 0 0.25rem;
  font-size: 1rem;
}
.preview iframe {
  width: 100%;
  height: 16rem;
  border: 2px solid #b9b4a5;
  border-radius: 0.4rem;
  background: #fff;
}
.hidden-pages {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.hidden-pages iframe {
  width: 800px;
  height: 600px;
}
</style>
