---
title: Index Bar
description: An indexed list with a letter sidebar — tap or slide along the sidebar to jump to a section, with sticky anchors and an active index that follows the scroll.
navigation:
  icon: lucide:a-large-small
seo:
  title: Index Bar (QIndexBar)
  description: QIndexBar — an indexed list with a letter sidebar, sticky anchors, active index on scroll and scrollTo(), for the window, a div or a QScrollArea.
---

An indexed list: **sections grouped under `<q-index-anchor>` headings** with a letter
**sidebar** pinned to the edge of the scroll area. Tap a letter — or slide your finger
along the sidebar — to jump to that section; the letter of the section being read stays
highlighted. Anchors stick to the top of the container while their section scrolls.

```vue
<q-index-bar :index-list="['A', 'B', 'C']" @change="onChange" @select="onSelect">
  <q-index-anchor index="A" />
  <div class="row">Alice</div>
  <div class="row">Amadou</div>

  <q-index-anchor index="B" />
  <div class="row">Bruno</div>

  <q-index-anchor index="C" />
  <div class="row">Clara</div>
</q-index-bar>
```

## Basic

Scroll the contact list: the active letter in the sidebar follows the section being
read (`@change`); clicking or sliding along the sidebar jumps to a section (`@select`).
`index-list` only lists the letters that actually exist in the list — the default is
the full A–Z alphabet.

::prose-show-case
<dnax-demo-index-bar demo="contacts"></dnax-demo-index-bar>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const groups = [
  { letter: "A", names: ["Amadou Bamba", "Awa Diallo", "Aïcha Koné"] },
  { letter: "B", names: ["Boubacar Traoré", "Bintou Cissé"] },
  { letter: "C", names: ["Cheikh Fall", "Clara Dubois"] },
]

const active = ref("")
const selected = ref("")
</script>

<template>
  <div class="scroll" style="height: 300px; overflow-y: auto">
    <q-index-bar
      :index-list="groups.map((g) => g.letter)"
      @change="active = String($event)"
      @select="selected = String($event)"
    >
      <template v-for="group in groups" :key="group.letter">
        <q-index-anchor :index="group.letter" />
        <div v-for="name in group.names" :key="name" class="row">{{ name }}</div>
      </template>
    </q-index-bar>
  </div>
</template>
```
::

## Custom index list & `scrollTo`

`index-list` accepts any values (numbers too) — they must match the `index` of the
anchors. `sticky-offset-top` keeps the sticky anchor below a floating header (here a
44px sticky bar inside the scroll box) and `highlight-color` tints the active letter;
`ref.scrollTo(index)` jumps programmatically.

::prose-show-case
<dnax-demo-index-bar demo="custom"></dnax-demo-index-bar>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const bar = ref()

const steps = [
  { index: 1, title: "Prepare" },
  { index: 2, title: "Configure" },
  { index: 3, title: "Build" },
  { index: 4, title: "Test" },
]

const jump = (index: number) => bar.value?.scrollTo(index)
</script>

<template>
  <q-btn dense outline label="Jump to 3" @click="jump(3)" />

  <div class="scroll" style="height: 300px; overflow-y: auto">
    <q-index-bar
      ref="bar"
      :index-list="steps.map((s) => s.index)"
      :sticky-offset-top="44"
      highlight-color="primary"
    >
      <div class="header" style="position: sticky; top: 0; height: 44px">Steps</div>
      <template v-for="step in steps" :key="step.index">
        <q-index-anchor :index="step.index">Step {{ step.index }} — {{ step.title }}</q-index-anchor>
        <div v-for="i in 4" :key="i" class="row">Line {{ i }}</div>
      </template>
    </q-index-bar>
  </div>
</template>
```
::

## Options

| Prop | Type | Default | Role |
| --- | --- | --- | --- |
| `index-list` | `(string \| number)[]` | A–Z | Letters / values shown in the sidebar, in order |
| `sticky` | `boolean` | `true` | Anchors stick to the top of the scroll area |
| `sticky-offset-top` | `number` | `0` | Offset (px) of the stuck anchor — clears a floating header |
| `highlight-color` | `string` | `--primary` | Colour of the active letter (token or hex) |
| `target` | `"auto" \| "window" \| string \| HTMLElement` | `"auto"` | Scroll area followed: nearest scrollable ancestor, else the window |
| `placement` | `"right" \| "left"` | `"right"` | Side of the sidebar — the sidebar is pinned to the edge of the scroll area |
| `z-index` | `number \| string` | `2` | z-index of the sidebar |
| `teleport` | `string \| HTMLElement` | — | Mount the sidebar elsewhere (e.g. `"body"`) |
| `behavior` | `ScrollBehavior` | `"smooth"` | Scroll behaviour when jumping to an index |
| `sidebar-label` | `string` | `"Index"` | Accessible label of the sidebar navigation |

## Events & methods

- `@select (index)` — an index was picked from the sidebar (tap, slide or `scrollTo`).
- `@change (index)` — the active index changed while scrolling.
- `scrollTo(index)` — exposed method: scrolls to the anchor matching `index`.

```vue
<script setup lang="ts">
import { ref } from "vue"

const bar = ref()
const goTo = () => bar.value.scrollTo("M")
</script>

<template>
  <q-btn label="Go to M" @click="goTo" />
  <q-index-bar ref="bar" :index-list="['A', 'B', 'M']">
    <q-index-anchor index="A" />
    …
    <q-index-anchor index="M" />
    …
  </q-index-bar>
</template>
```

## Behavior notes

- **Active index.** The active letter is the last anchor whose top is above the sticky
  line (`sticky-offset-top`). At the bottom of the scroll area the last anchor wins —
  its top never reaches the line when the content stops before. While a programmatic
  scroll is in flight the spy is muted so the active letter does not flicker through the
  sections it passes.
- **Sidebar position.** The sidebar is `position: fixed`, vertically centred on the
  **visible part** of the scroll area and pinned to its edge (`placement`) — so it
  follows a `div` or a `<q-scroll-area>` on a long page as well as the window. It hides
  when the visible area is shorter than ~72px, and never grows taller than that visible
  area: when the letters do not fit, the sidebar scrolls (hidden scrollbar).
- **Sliding the finger.** An appui on the sidebar selects immediately and captures the
  pointer: sliding up or down picks the entry under the finger (clamped to the first /
  last index when the finger leaves the sidebar) — `touch-action: none` prevents the
  page from scrolling during the gesture.
- **Sticky anchors.** `.q-index-anchor--sticky` is `position: sticky; top:
  var(--q-index-anchor-offset)` — its opaque background covers the content passing
  under it. Override with `--q-index-anchor-sticky-bg` (e.g. when the list sits on a
  card). The active anchor takes the highlight colour.
- **Re-measured** on scroll, resize, target change, anchor registration and through a
  `ResizeObserver` on the scroll area.
- **Accessibility.** The sidebar is a `<nav aria-label>` of `<button>` entries, the
  active one carries `aria-current="true"`; `Enter` / `Space` on a focused letter jumps
  to it.

## API

<dnax-api name="QIndexBar"></dnax-api>

## QIndexAnchor — one section heading

The heading of an indexed group. `index` must be one of the values of the bar's
`index-list`; the default slot overrides the displayed label (the index is shown by
default). It registers itself with the parent `<q-index-bar>` — no wiring needed.

```vue
<q-index-anchor index="A" />
<q-index-anchor index="B">B — Villes</q-index-anchor>
```

### API

<dnax-api name="QIndexAnchor"></dnax-api>
