# Building Blocks

<!-- From @lernapps/app-templates 0.24.0 (the generic part and the interactive extension): lernapps update replaces this file except the app sections, between <!-- app: begin … --> and <!-- app: end … -->, which hold the app's own architecture. -->

The generic part has three roots that every app shares, whatever its archetype: the shared runtime of
`@lernapps/app-templates`, the tooling helpers of `@lernapps/tooling` and the skills the app commits. Each archetype's extension adds the rest of
level 1 (`quiz/docs/arc42/`, `explainer/docs/arc42/`, `interactive/docs/arc42/`): its runtime `bb-archetype-runtime`
with the parts `bb-build`, `bb-validation`, `bb-render`, `bb-shell`, `bb-e2e` and `bb-runtime-texts`, which every
extension defines under these ids, and the parts the creator writes, one of which provides `if-archetype-content`.
Parts that only some archetypes have (component rules, question types, tutor handoff, task numbers, exercise contract)
are in the extensions that use them. Not built and not in the frame now: a loading indicator (`dec-no-size-limit`) and
a settings dialog (`dec-no-settings`).

Paths are relative to the root of `lernapps/app-templates`. The parts in a template folder carry their path with the
folder as prefix (`interactive/src/core`); an app that gets this architecture as a copy has them without it
(`src/core`). An app's architecture is this part followed by its archetype's extension, chapter by chapter; so the
level-1 view of a whole app is in its extension.

## Level 1: the generic roots

```arc42
:::diagram
id: building-blocks-generic
view: building-block
notation: mermaid
:::
```

```mermaid
flowchart TB
    subgraph bb-runtime["Shared runtime (runtime/shared)"]
        bb-blocks["Content blocks (runtime/shared/blocks)"]
    bb-questions["Questions (runtime/shared/questions)"]
    bb-component-rules["Component rules (runtime/shared/vue-code.ts)"]
    end
    bb-tooling["Tooling helpers (@lernapps/tooling)"]
    bb-skills["Skills (.agents/skills)"]
```

## Shared runtime

Built. The code the archetypes' runtimes share: the page trees, German at the root and every other language below
`/<language>/`, with alternates, a language switch of plain links and the 404 page, which leads every address the
app does not have to its start page (`pages.ts`); learner texts by language (`languages.ts`); the examples check,
which runs an exercise's accepted and rejected examples through the check the page uses, for the quiz and the
explainer (`examples.ts`); the content as YAML, with its problems placed at file, line and path, the errors of a schema
as problems and the checks of the texts (`content.ts`); restricted Markdown and formulas (`text/`); the checks of the
code of Vue components (`vue-code.ts`); HTML escaping (`html.ts`); the frame of every page, with its colours in the light and the dark scheme, its header with the language switch and its footer (`page.css`, `pages.ts`); the content blocks (`blocks/`); the questions, their six types with checker, schema, validation, rendering, engine, end-to-end
helpers and texts, which the quiz and the explainer's exercises both use (`questions/`); Vue at build for the archetypes with components (`vue.ts`); and the app's name, the prefix
of what it stores (`appname.ts`). The app never edits it.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::building-block
id: bb-runtime
title: Shared runtime
technology: TypeScript
implements: concept-languages, concept-readable-without-js
:::
```

### Shared runtime modules

The archetype's runtime imports them at build and in its tests.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-shared-runtime
title: Page trees, languages, examples check, Vue at build
provider: bb-runtime
protocol: TypeScript imports (runtime/shared)
:::
```

### Content blocks

Built in the shared runtime, for every archetype that shows content with its questions or on its pages: prose, a
formula, a figure (drawn from data, or a bundled image of `src/images/`), a labelled figure, a table, a quotation and
program code, with the credit of an image or a quotation. Their types, their schema, their checks (what the schema
cannot say, every text complete in the declared languages), their rendering at build and their look; the quiz shows
them as the `material` of a question, the explainer as blocks of a page.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::building-block
id: bb-blocks
title: Content blocks
parent: bb-runtime
technology: TypeScript
:::
```

#### Content blocks interface

The validation and the rendering of an archetype with content blocks use their types, checks and renderer.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-blocks
title: The content blocks (checkMaterial, renderMaterial, materialIn)
provider: bb-blocks
protocol: TypeScript imports (runtime/shared/blocks), @lernapps/app-templates/blocks
:::
```

### Questions

Built in the shared runtime, for every archetype that has questions: the six question types and what counts as a right
answer, at build, in the browser and in the tests alike, with their schema, validation, rendering, engine, end-to-end
helpers and texts. The quiz asks them; the explainer's quiz-type exercises and the answers of its generated exercises
use the same. Neither archetype imports the other.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::building-block
id: bb-questions
title: Questions
parent: bb-runtime
technology: TypeScript
:::
```

#### Questions interface

The validation, the rendering, the client module and the tests of an archetype with questions use their types,
rendering, engine and checker.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-questions
title: The question types, rendering, engine and checker
provider: bb-questions
protocol: TypeScript imports (runtime/shared/questions), @lernapps/app-templates/questions
:::
```

### Component rules

Built in the shared runtime, for every archetype that has Vue components: code checks on the SFC compiler's output of a
component and the modules of the app it imports (no network, no `eval`, `innerHTML` or `v-html`, imports only from Vue,
the runtime, the storage, i18n and a11y helpers and the app's own modules, never from a URL, browser globals only once
mounted). Which modules are the app's own is the archetype's scope: the explainer's components import their own folder,
the interactive archetype's any file of `src/` and the libraries of its `package.json`.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::building-block
id: bb-component-rules
title: Component rules
parent: bb-runtime
technology: TypeScript, Vue SFC compiler
implements: concept-component-rules
:::
```

#### Component rules interface

The validation of an archetype with components runs the checks on its components.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-component-rules
title: The code checks of a component (codeProblems, with the archetype's scope)
provider: bb-component-rules
protocol: TypeScript imports (runtime/shared/vue-code.ts)
:::
```

## Tooling helpers

Built. The parts of `@lernapps/tooling` every app uses, so that rules, helpers and guidance reach the app through
updates without edits: the preset (`archetypes/shared/preset.ts`: lint with the lernapps rules, type check, format,
unit tests, the pre-commit staged files, a build with relative URLs); the lint rules (`lint/rules`: learner texts
German, no request before a click, storage through the wrapper, the Vue component rules); `lernapps check` (`check/`:
accessible, usable at 360 px, no request before a click, no tracking, links and entry links resolve, and the
end-to-end tests before a push); the Playwright configuration (`archetypes/shared/playwright.ts`: Chromium at desktop
width and 360 px on a free port); the small storage (`archetypes/shared/storage.ts`); the announcer and focus helpers
(`archetypes/shared/a11y.ts`); and i18n (`archetypes/shared/i18n.ts`). The skills are a block of their own
(`bb-skills`), which the tooling's `skills/` folder is the source of. A large storage (IndexedDB) is left out (`dec-small-storage`).

```arc42
:::ignore H014 @lernapps/tooling is installed in node_modules (node_modules/@lernapps/tooling), which git does not track, and the validator resolves paths only among tracked files (E011)
:::
:::building-block
id: bb-tooling
title: Tooling helpers
technology: TypeScript, vite-plus, Playwright (@lernapps/tooling, an optional peer of this package)
implements: concept-accessibility, concept-component-rules, concept-device-storage, concept-languages, concept-readable-without-js
:::
```

### Preset interface

The app's vite.config.ts calls `lernapps({ plugins: [<archetype>()] })`; the archetype's runtime uses the preset for
its own Vite servers.

```arc42
:::ignore H014 the interface is in @lernapps/tooling, installed in the untracked node_modules (archetypes/shared/preset.ts)
:::
:::interface
id: if-preset
title: lernapps() preset
provider: bb-tooling
protocol: TypeScript import, @lernapps/tooling/preset
:::
```

### Check command

The creator's assistant, the pre-push hook and CI run `lernapps check`; its report names each rule that failed.
`arc42 validate` in the check is decided, not built.

```arc42
:::ignore H014 the interface is in @lernapps/tooling, installed in the untracked node_modules (check/)
:::
:::interface
id: if-lernapps-check
title: lernapps check command
provider: bb-tooling
protocol: CLI, validation report
:::
```

### Device storage interface

Load, save and remove JSON values through `createStorage`, under the app's prefix in `localStorage`; every access is
wrapped, so the app keeps working when storage is blocked or full. The decided quota of 100 kB per app is not built.

```arc42
:::ignore H014 the interface is in @lernapps/tooling, installed in the untracked node_modules (archetypes/shared/storage.ts)
:::
:::interface
id: if-device-storage
title: createStorage(app)
provider: bb-tooling
protocol: TypeScript import, @lernapps/tooling/storage
:::
```

### Accessibility helpers interface

Announcements through the polite live region, focus moves and the reduced-motion query; the end-to-end tests read the
same live region.

```arc42
:::ignore H014 the interface is in @lernapps/tooling, installed in the untracked node_modules (archetypes/shared/a11y.ts)
:::
:::interface
id: if-a11y
title: announce, moveFocus, prefersReducedMotion
provider: bb-tooling
protocol: TypeScript import, @lernapps/tooling/a11y
:::
```

### Translator interface

Code that shows learner texts gets them through `translator(messages)`, never as strings in code.

```arc42
:::ignore H014 the interface is in @lernapps/tooling, installed in the untracked node_modules (archetypes/shared/i18n.ts)
:::
:::interface
id: if-translator
title: translator(messages)
provider: bb-tooling
protocol: TypeScript import, @lernapps/tooling/i18n
:::
```

## Skills

Built in the tooling, one folder per skill. An app commits its skills under `.agents/skills/`: `lernapps-app` for
every app; the archetype's skill (`lernapps-quiz`, `lernapps-explainer` or `lernapps-interactive`); the content
skills (`lernapps-content-research`, `lernapps-exercise-patterns`, `lernapps-content-growth`); `lernapps-listing`;
and the app's own content guide `app-content`. `lernapps update` installs and replaces the `lernapps-*` skills from
the tooling's `skills/` folder and leaves the app's own alone. They hold the guidance no check can make
(`dec-skill-interface`).

```arc42
:::ignore H014 the skills are committed in each app under .agents/skills; this repository has none
:::
:::building-block
id: bb-skills
title: Skills
technology: Markdown skills (SKILL.md), from the skills/ folder of @lernapps/tooling
implements: concept-low-stimulation
:::
```

### Skills interface

The creator's assistant loads `lernapps-app` when it starts work on an app, and its archetype's skill and the content
skills before it writes what the archetype lets it write.

```arc42
:::ignore H014 the skills are committed in each app under .agents/skills; this repository has none
:::
:::interface
id: if-skills
title: Skill texts (lernapps-app, the archetype's skill, the content skills, app-content)
provider: bb-skills
protocol: Markdown (SKILL.md) loaded by the assistant
:::
```


The interactive archetype's extension of the generic architecture (`docs/arc42/` at the root of
`lernapps/app-templates`): an app whose doing is the content, with a static start page, one app page on which the
shell runs the app's deterministic core and shows its state with the app's Vue components, and hash routes for modes
and levels. The runtime `runtime/interactive/` ships the build step, the pages, the shell and the end-to-end tests; the
creator writes the description, the core, the UI, the data, the messages and the playthroughs, and `src/main.ts`, which
calls `startInteractive`. It reuses the explainer's component rules; the tutor handoff, task numbers, exercise contract
and the examples check are not built for it (its playthroughs take the examples' role). Only the start page reads
without JavaScript. An interactive app adds its own blocks below `bb-interactive-core`, `bb-interactive-ui` and
`bb-interactive-data`: an app gets this architecture as a copy, and writes its own part between the markers
`<!-- app: begin … -->` and `<!-- app: end … -->` in it (here inside the sections of the core, the UI and the data and
at the end of each chapter), which the tooling keeps when it replaces the rest. The creator's assistant follows the
skill `lernapps-interactive` (`if-skills`).

## Level 1 (interactive app)

```arc42
:::diagram
id: building-blocks-interactive-level-1
view: building-block
notation: mermaid
:::
```

```mermaid
flowchart TB
    subgraph bb-runtime["Shared runtime"]
        bb-component-rules["Component rules"]
    end
    bb-tooling["Tooling helpers"]
    bb-archetype-runtime["Interactive runtime"]
    bb-interactive-description["Description"]
    bb-interactive-core["Core"]
    bb-interactive-ui["UI"]
    bb-interactive-data["Data"]
    bb-interactive-messages["Messages"]
    bb-interactive-playthroughs["Playthroughs"]
    bb-archetype-runtime -->|"if-shared-runtime"| bb-runtime
    bb-archetype-runtime -->|"if-component-rules"| bb-component-rules
    bb-archetype-runtime -->|"if-preset"| bb-tooling
    bb-interactive-core -->|"if-interactive-data"| bb-interactive-data
    bb-interactive-ui -->|"if-messages"| bb-interactive-messages
    bb-interactive-ui -->|"if-a11y"| bb-tooling
    bb-interactive-ui -->|"if-translator"| bb-tooling
```

## Level 2: the interactive runtime

```arc42
:::diagram
id: building-blocks-interactive-runtime
view: building-block
notation: mermaid
:::
```

```mermaid
flowchart TB
    subgraph bb-archetype-runtime["Interactive runtime"]
        bb-build["Build step"]
        bb-validation["Description validation"]
        bb-render["Page rendering"]
        bb-shell["Shell"]
        bb-e2e["End-to-end tests"]
        bb-runtime-texts["Runtime texts"]
    end
    bb-interactive-description["Description"]
    bb-interactive-core["Core"]
    bb-interactive-ui["UI"]
    bb-interactive-playthroughs["Playthroughs"]
    bb-tooling["Tooling helpers"]
    bb-build -->|"if-archetype-content"| bb-interactive-description
    bb-build -->|"if-playthrough-format"| bb-interactive-playthroughs
    bb-build -->|"if-core-contract"| bb-interactive-core
    bb-validation -->|"if-archetype-content"| bb-interactive-description
    bb-validation -->|"if-playthrough-format"| bb-interactive-playthroughs
    bb-validation -->|"if-runtime-texts"| bb-runtime-texts
    bb-render -->|"if-archetype-content"| bb-interactive-description
    bb-render -->|"if-runtime-texts"| bb-runtime-texts
    bb-shell -->|"if-core-contract"| bb-interactive-core
    bb-shell -->|"if-root-component"| bb-interactive-ui
    bb-e2e -->|"if-archetype-content"| bb-interactive-description
    bb-e2e -->|"if-playthrough-format"| bb-interactive-playthroughs
    bb-e2e -->|"if-state-property"| bb-shell
    bb-e2e -->|"if-test-clock"| bb-shell
    bb-e2e -->|"if-runtime-texts"| bb-runtime-texts
    bb-e2e -->|"if-a11y"| bb-tooling
```

## Interactive runtime

Built. The runtime of every interactive app, which the app does not change: it builds the pages, runs the build
checks, starts the app's core and UI in the browser and brings the end-to-end tests.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::building-block
id: bb-archetype-runtime
title: Interactive runtime
technology: TypeScript, Vite plugin, Vue
requires: if-shared-runtime, if-preset, if-component-rules
implements: concept-archetype-extension
:::
```

### Build step

Built. The plugin `interactive()` reads `src/app.yaml` and the playthroughs, runs the component rules on the UI, loads
the core in a Vite server of its own and checks its exports and that every route starts, plays every playthrough
against the core twice, each step's inputs through `step` and then its ticks through `tick(state, 20)`, and fails when
the two plays differ or a state differs from the expected one, and only then writes the start page, the app page and
the 404 page. No time passes but the ticks a step names. An app's code has no size limit (`dec-no-size-limit`).

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::building-block
id: bb-build
title: Build step
parent: bb-archetype-runtime
technology: Vite plugin
requires: if-archetype-content, if-playthrough-format, if-core-contract, if-component-rules
implements: concept-playthroughs, concept-determinism
:::
```

#### Build plugin interface

The app's vite.config.ts adds `interactive()` to the tooling preset; that is the only way the app enters the build.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-build-plugin
title: interactive() Vite plugin
provider: bb-build
protocol: TypeScript import, @lernapps/app-templates/interactive/plugin
:::
```

### Description validation

Built. Validates `src/app.yaml` and every playthrough against their JSON schemas, then German first, complete
languages, unique ids, at least one playthrough, each step expecting something, and known routes; one line per
problem with file and line.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::building-block
id: bb-validation
title: Description validation
parent: bb-archetype-runtime
technology: Ajv, JSON Schema, YAML
requires: if-archetype-content, if-playthrough-format, if-runtime-texts
:::
```

### Page rendering

Built. Renders, in each language, the start page (what the app does, the link into the app, the routes, how to play,
competencies, background sections, a `<noscript>` note and no script) and the app page (title, `<noscript>` note with
a link back, the routes as anchor links, and the element the shell mounts into, carrying the route ids).

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::building-block
id: bb-render
title: Page rendering
parent: bb-archetype-runtime
technology: TypeScript, HTML
requires: if-archetype-content, if-runtime-texts
implements: concept-readable-without-js, concept-hash-routes, concept-accessibility
:::
```

#### Pages interface

Learners, teachers and parents read the start page at `lernapps.net/<repo>/` and play at
`app/?seed=<n>#<route>`; the catalog entry's topics link to the routes. Another app can link with more parameters of
the address, `app/?c=…#<route>`, which the shell hands to the core as data (`dec-address-params`).

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-pages
title: Start page and app page app/?seed=<n>#<route>
provider: bb-render
protocol: HTML pages over HTTPS (query and hash)
:::
```

### Shell

Built. `startInteractive(core, root)` mounts the root component on the app page and holds the core's state; it takes
the seed from `?seed=<n>` (else a random one), the route from the hash (else the first route) and the other
parameters of the address once (`dec-address-params`), starts the core again on a new route with the same seed and
parameters, gives the links of the language switch the search and the hash of the address (so that the other
language opens the same round, `dec-address-params`), calls `tick(state, 20)` every 20 ms when the core has `tick`, and routes typed inputs to `step`
(`dec-typed-input`): every key typed on the page as a key input, except on links, buttons and form fields or with
Ctrl, Alt or Meta, and every input the root component emits as `input` (an action, or a key it stands for). When the
end-to-end tests' clock is on the page (`if-test-clock`), it starts no interval and steps the ticks the tests ask for.

The app page has a heading line: the h1, the app's title, and a slot beside it, hidden and empty. An app that wants a
small control there (help, sound off) passes a component as `startInteractive(core, App, { title })`; the shell
mounts it into the slot with the props `state` and `lang` and the same `input` event as the root component, and shows
the slot. The header of both pages holds the language switch and nothing else, and an app with one language has none:
the title is the h1, and the way back to the catalog is the platform's. The frame of the header, the page and the
footer is as wide as the custom property `--page-max-width` (default `44rem`), which an app sets in its own
`:root` rule.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::building-block
id: bb-shell
title: Shell
parent: bb-archetype-runtime
technology: TypeScript, Vue, DOM events
requires: if-core-contract, if-root-component
implements: concept-core-and-shell, concept-hash-routes, concept-determinism
:::
```

#### Start interface

The app's `src/main.ts` imports the runtime's style, the core and the root component and calls `startInteractive`.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-start
title: startInteractive(core, root, options?)
provider: bb-shell
protocol: TypeScript import, @lernapps/app-templates/interactive
:::
```

#### Test clock

Before the client module runs, the end-to-end tests put an object on the page as the global `lernappsClock`; the
shell then starts no interval and gives that object `tick(count)`, which calls the shell's own tick `count` times. No
time passes in the browser but the ticks a playthrough step names, as in the build. Only the tests set it.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-test-clock
title: lernappsClock, the end-to-end tests' clock
provider: bb-shell
protocol: global object with tick(count)
:::
```

#### State property

The shell mirrors the state on the app's element as `lernappsState`, which the end-to-end tests read.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-state-property
title: lernappsState on the app element
provider: bb-shell
protocol: DOM property
:::
```

### End-to-end tests

Built. `interactiveTests()` checks the start page and the app page without JavaScript in every language and plays
every playthrough's steps in the browser on the test clock (`if-test-clock`): a key input pressed on the keyboard, an
action emitted as `input` by the root component, as the component itself does, then the step's ticks; after each step
it compares the state and the polite announcement, at desktop width and 360 px.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::building-block
id: bb-e2e
title: End-to-end tests
parent: bb-archetype-runtime
technology: Playwright
requires: if-archetype-content, if-playthrough-format, if-state-property, if-test-clock, if-runtime-texts, if-a11y
implements: concept-playthroughs
:::
```

#### Tests interface

The app's `e2e/interactive.e2e.ts` only calls `interactiveTests()`.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-e2e-tests
title: interactiveTests()
provider: bb-e2e
protocol: TypeScript import, @lernapps/app-templates/interactive/e2e
:::
```

### Runtime texts

Built. The runtime's own learner texts in German and English; an app may declare only these languages.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::building-block
id: bb-runtime-texts
title: Runtime texts
parent: bb-archetype-runtime
technology: JSON per language
implements: concept-languages
:::
```

#### Runtime texts interface

The pages, the validation and the tests take the runtime's texts by key and language.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-runtime-texts
title: Runtime texts by language
provider: bb-runtime-texts
protocol: TypeScript import, JSON
:::
```

## Description

Built in the template: `src/app.yaml` says what the start page shows, the languages and the routes.

```arc42
:::building-block
id: bb-interactive-description
title: Description
technology: YAML
path: src/app.yaml
:::
```

### App description interface

The interactive archetype's content: the build, the validation, the pages and the tests read the app's description
only through this schema.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-archetype-content
title: app.yaml (interactive.v1 schema)
provider: bb-interactive-description
protocol: YAML, JSON Schema
:::
```

## Core

Built in the template. The app's logic, pure TypeScript without DOM, deterministic by its seed, its state plain JSON,
so that it can be played and tested in Node and in the browser alike; it reads the app's data.

```arc42
:::building-block
id: bb-interactive-core
title: Core
technology: TypeScript
requires: if-interactive-data
implements: concept-core-and-shell, concept-determinism
path: src/core
:::
```

### Core contract

The core exports `start(seed, route, params)`, `step(state, input)` and, when the app moves on its own,
`tick(state, dt)`. `params` are the search parameters of the address but `seed`, as text, passed through unchanged;
the core checks them itself, and a core that needs none keeps `start(seed, route)` (`dec-address-params`).
The input is typed and extensible (`dec-typed-input`): `{ kind: "key", key }` with the key as `KeyboardEvent.key`, or
`{ kind: "action", name, value? }` for what the learner does with the pointer or by touch; a core handles the kinds it
knows and returns the state unchanged for any other, so new kinds can come.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-core-contract
title: Core contract start, step, tick
provider: bb-interactive-core
protocol: TypeScript module exports
:::
```

<!-- app: begin core -->
### Program IR

The program as a small syntax tree, the same for every world (sequence, loops, selection, sensors; later variables and procedures). The editor makes it, the interpreter runs it, later views are made from it.

The parts of the workshop's core (`src/core/index.ts` holds the state and turns actions into it):

```arc42
:::diagram
id: building-blocks-workshop-core
view: building-block
notation: mermaid
:::
```

```mermaid
flowchart LR
    subgraph bb-interactive-core["Core"]
        bb-program["Program IR"]
        bb-interpreter["Interpreter"]
        bb-challenge["Challenge"]
        bb-worlds["Worlds"]
        bb-prediction["Prediction"]
        bb-check-script["Check script"]
    end
    bb-interpreter -->|"if-program"| bb-program
    bb-interpreter -->|"if-world"| bb-worlds
    bb-challenge -->|"if-interpreter"| bb-interpreter
    bb-challenge -->|"if-world"| bb-worlds
    bb-challenge -->|"if-prediction"| bb-prediction
    bb-prediction -->|"if-interpreter"| bb-interpreter
    bb-check-script -->|"if-challenge"| bb-challenge
```

```arc42
:::building-block
id: bb-program
title: Program IR
parent: bb-interactive-core
technology: TypeScript
path: src/core/ir.ts
:::
```

#### Program IR interface

The types of the IR, the check of a program from outside, and the blocks a program uses.

```arc42
:::interface
id: if-program
title: Program IR v1 (Program, Stmt, Expr, programProblems, blocksOf)
provider: bb-program
protocol: TypeScript types, JSON
path: src/core/ir.ts
:::
```

### Interpreter

Runs the IR step by step as plain JSON state: up to the next command of the world per step. The limit of a challenge counts commands, what the learner sees; a hard limit of all steps stops a loop without any command. Nothing is evaluated as JavaScript.

```arc42
:::building-block
id: bb-interpreter
title: Interpreter
parent: bb-interactive-core
technology: TypeScript, plain JSON state
path: src/core/interpreter.ts
requires: if-program, if-world
implements: concept-workshop-ir
:::
```

#### Interpreter interface

Begins a run, advances it by one command, runs it to its end without pictures, and names the block that ran last.

```arc42
:::interface
id: if-interpreter
title: begin, advance, runToEnd, currentBlock
provider: bb-interpreter
protocol: TypeScript functions
path: src/core/interpreter.ts
:::
```

### Challenge

A challenge of format 1: its validator (the rules of the published schema; programs from outside must fit the world, with numbers in the editor's ranges, `fits.ts`), its test cases, the checks of the program (block limit, blocks used) and of each run, a prediction through `bb-prediction`. `start(seed, route, params)` reads a challenge from the address parameter `c` with its own raw-DEFLATE reader (`inflate.ts`, `dec-own-inflate`), because the runtime starts the core synchronously; that challenge holds for the whole visit (`concept-workshop-address-visit`).

```arc42
:::building-block
id: bb-challenge
title: Challenge
parent: bb-interactive-core
technology: TypeScript (validator, raw-DEFLATE reader)
path: src/core/challenge.ts
requires: if-interpreter, if-world, if-prediction
implements: concept-workshop-challenges, concept-workshop-address-visit
:::
```

#### Challenge interface

Checks a challenge, gives the config of a test case, and runs a program on every test case to name the first that fails.

```arc42
:::interface
id: if-challenge
title: challengeProblems, configAt, firstFailure, judgeRun
provider: bb-challenge
protocol: TypeScript functions
path: src/core/challenge.ts
:::
```

### Prediction

The check `vorhersage`: the program of the challenge is fixed, the learner predicts the run (labyrinth: the fields in
order; turtle: one of several pictures, the wrong ones programs of the author, shuffled by the seed), and the run
stops at the first step or line where it parts from the prediction, which the verdict names (the rest of the way stays
hidden). Its validator refuses a prediction it could not judge: a
run that does not end, a wrong picture that is the right one.

```arc42
:::building-block
id: bb-prediction
title: Prediction
parent: bb-interactive-core
technology: TypeScript
path: src/core/prediction.ts
requires: if-interpreter
implements: concept-workshop-challenges
:::
```

#### Prediction interface

Adds a field to a way, gives the pictures in the order shown, names a missing prediction, judges a run against a
prediction, and checks the part of a challenge that belongs to it.

```arc42
:::interface
id: if-prediction
title: withField, picturesOf, missingPrediction, judgePrediction, predictionProblems
provider: bb-prediction
protocol: TypeScript functions
path: src/core/prediction.ts
:::
```

### Worlds

The kinds of task, each a pure module by type and version (labyrinth 1, turtle 1, html 1: learners write HTML and CSS, the core checks their syntax on the text (`syntax.ts`, line and reason), then the UI sends a snapshot of the preview's DOM (and of hidden test pages) and the world checks it by selectors and computed styles; the turtle compares pictures on a grid with a tolerance of 2 units, its target pictures at most 200 lines). Old versions stay so that old links keep working; the views are in the UI (`dec-world-view-apart`).

```arc42
:::building-block
id: bb-worlds
title: Worlds
parent: bb-interactive-core
technology: TypeScript, pure modules
path: src/core/worlds
implements: concept-workshop-challenges
:::
```

#### Worlds interface

What every world offers: its config check, commands, sensors, checks and a text of its state for screen readers.

```arc42
:::interface
id: if-world
title: World (start, command, sense, checks, describe), registry by type and version
provider: bb-worlds
protocol: TypeScript interface
path: src/core/worlds/types.ts
:::
```
### Check script

The check script for the apps that send challenges (`src/tools/challenge-check.ts`): built by
`npm run build:check-script` into one file without dependencies, `public/tools/challenge-check.v1.mjs`, published with
the app. It checks a challenge as the workshop does, the length of its link and a model solution on every test case,
and prints the links; a test checks that the published file is the build of the current sources.

```arc42
:::building-block
id: bb-check-script
title: Check script
parent: bb-interactive-core
technology: TypeScript, Node 22, built with Vite
path: src/tools
requires: if-challenge
implements: concept-workshop-challenges
:::
```

#### Check script interface

An app runs it in its build: `node challenge-check.v1.mjs <challenge.json> [<solution.json>] [--lang en]`; exit code
0 when all holds, 1 when not.

```arc42
:::interface
id: if-check-script
title: challenge-check.v1.mjs (command line)
provider: bb-check-script
protocol: CLI, exit code
path: src/tools/challenge-check.ts
:::
```
<!-- app: end core -->

## UI

Built in the template. Vue components that show the state and translate the device's input (keys, pointer, touch, …)
into inputs; free in how they render (DOM, SVG, canvas). They may remember something through the small storage; the
template does not.

```arc42
:::building-block
id: bb-interactive-ui
title: UI
technology: Vue single-file components
requires: if-a11y, if-translator, if-messages
implements: concept-component-rules, concept-accessibility
path: src/ui
:::
```

### Root component

The root component takes the props `state` and `lang` and emits `input` with an input (an action, or a key).

```arc42
:::ignore H014 the contract has no file of its own: its props are set in runtime/interactive/interactive.ts (if-start's file), the component is the app's
:::
:::interface
id: if-root-component
title: Root component (state, lang, input)
provider: bb-interactive-ui
protocol: Vue props and events
:::
```

<!-- app: begin ui -->
### Block editor

Blockly, loaded on demand (`dec-editor-on-demand`): the blocks with German and English texts, the toolbox of a challenge (a row above the work area on narrow screens, categories when there are many blocks) and the generator blocks → IR. Only the input; it highlights the block that ran last. A block dropped below the program, or put down by keyboard without a chosen place, goes to the end of the program; a block left loose gets a warning and is counted below the work area (#495).

The parts of the workshop's UI; the root component (`App.vue`, with `texts.ts` and `address.ts`) shows the challenge, the controls and the feedback, and on the route `autoren` the authoring page (`Authoring.vue`: a draft checked as typed, tried out, and its link packed). With a prediction it adds `PredictWay.vue` (the predicted way as a list, buttons for the next field up, right, down or left: the keyboard way), `PredictPicture.vue` (the pictures as radio buttons, each described line by line) and `ProgramText.vue` (the program as text, in the words of the blocks):

```arc42
:::diagram
id: building-blocks-workshop-ui
view: building-block
notation: mermaid
:::
```

```mermaid
flowchart LR
    subgraph bb-interactive-ui["UI"]
        bb-editor["Block editor"]
        bb-world-views["World views"]
    end
```

```arc42
:::building-block
id: bb-editor
title: Block editor
parent: bb-interactive-ui
technology: Vue, Blockly 13.4 (keyboard navigation built in; read-only for a prediction)
path: src/ui/editor
requires: if-program
implements: concept-workshop-ir
:::
```

#### Block editor interface

The root component mounts it per challenge and sends each program it emits to the core; a program with a block it attached after a drop comes as any other. With a prediction it is only to read, without a toolbox.

```arc42
:::interface
id: if-editor
title: Editor component (lang, toolbox, start, highlight, readOnly; emits program; attaches dropped blocks)
provider: bb-editor
protocol: Vue props and events
path: src/ui/editor/Editor.vue
:::
```

### World views

One SVG view per world (the labyrinth with column and row numbers) and Kiko, the robot. The world html has a workbench instead (`html/Workbench.vue`): text fields for HTML and CSS and a preview in an iframe with `sandbox="allow-same-origin"` (no scripts) and a Content-Security-Policy in its srcdoc (no requests); it reads the preview's DOM for the check.

```arc42
:::building-block
id: bb-world-views
title: World views
parent: bb-interactive-ui
technology: Vue, SVG; for html a sandboxed iframe
path: src/ui/worlds
:::
```

#### World views interface

The root component picks the view by the world's type; the label is the world's text for screen readers. The labyrinth shows a predicted way and takes a click on a field; the turtle hides its target picture with a prediction.

```arc42
:::interface
id: if-world-view
title: World view component (config, state, crashed, label, still, predicted, hideTarget; emits field)
provider: bb-world-views
protocol: Vue props
path: src/ui/worlds/index.ts
:::
```
<!-- app: end ui -->

## Data

Built in the template. The app's content as data in its own format (lessons, texts with their faulty versions).

```arc42
:::building-block
id: bb-interactive-data
title: Data
technology: JSON
path: src/data
:::
```

### App data

The core imports the data files as JSON modules, so they are bundled and checked with the core.

```arc42
:::interface
id: if-interactive-data
title: Data files (JSON imports)
provider: bb-interactive-data
protocol: JSON module import
path: src/data
:::
```

<!-- app: begin data -->
### Built-in challenges

One JSON file per route, valid against the challenge schema.

The built-in collection (way B) and its model solutions; `blockly-de.json` holds Blockly's texts in German where its pack keeps English:

```arc42
:::diagram
id: building-blocks-workshop-data
view: building-block
notation: mermaid
:::
```

```mermaid
flowchart LR
    subgraph bb-interactive-data["Data"]
        bb-collection["Built-in challenges"]
        bb-solutions["Model solutions"]
    end
```

```arc42
:::building-block
id: bb-collection
title: Built-in challenges
parent: bb-interactive-data
technology: JSON
path: src/data/challenges
:::
```

#### Built-in challenges interface

The core starts the challenge of the route from it.

```arc42
:::interface
id: if-collection
title: BUILT_IN and ROUTES (src/data/index.ts)
provider: bb-collection
protocol: JSON module import
path: src/data/challenges
:::
```

### Model solutions

The IR of a solution per built-in challenge, for the playthroughs and the unit tests; never sent to a learner. A prediction challenge has a model prediction per test case instead (`PREDICTIONS`).

```arc42
:::building-block
id: bb-solutions
title: Model solutions
parent: bb-interactive-data
technology: JSON
path: src/data/solutions
:::
```

#### Model solutions interface

The unit tests run each on every test case of its challenge, or judge each model prediction against the run.

```arc42
:::interface
id: if-solutions
title: SOLUTIONS and PREDICTIONS (src/data/index.ts)
provider: bb-solutions
protocol: JSON module import
path: src/data/solutions
:::
```
<!-- app: end data -->

## Messages

Built in the template. The app's learner texts by language, read through the translator.

```arc42
:::building-block
id: bb-interactive-messages
title: Messages
technology: JSON
implements: concept-languages
path: src/messages
:::
```

### Message files

The UI imports one message file per language and hands it to the translator.

```arc42
:::interface
id: if-messages
title: Message files by language
provider: bb-interactive-messages
protocol: JSON module import
path: src/messages
:::
```

## Playthroughs

Built in the template. Playthroughs as data: a seed, a route, the parameters of the address if any, and steps of inputs (`keys` as the short form of key
inputs, or `inputs`) and ticks that pass after them, with the state or announcement expected after each step. The
template's playthrough lets a letter go late and starts a round with the action `again`.

```arc42
:::building-block
id: bb-interactive-playthroughs
title: Playthroughs
technology: YAML
implements: concept-playthroughs
path: src/playthroughs
:::
```

### Playthrough format

The build and the end-to-end tests read playthroughs in this format.

```arc42
:::ignore H014 installed package @lernapps/app-templates (arc42 cannot resolve untracked paths, docToolchain/arc42-language#128)
:::
:::interface
id: if-playthrough-format
title: Playthrough (playthrough.v1 schema)
provider: bb-interactive-playthroughs
protocol: YAML, JSON Schema
:::
```

<!-- app: begin -->
<!-- app: end -->
