---
title: Section Rail
description: A floating section navigator for a long screen or a scrollable box — short bars pinned to one edge, one per section, that expand into a labelled list when clicked or hovered.
navigation:
  icon: lucide:panel-right
seo:
  title: Section Rail (QSectionRail)
  description: QSectionRail — a floating section navigator (bars collapsed, labelled list expanded) for the window, a div or a QScrollArea.
---

A floating navigator for a long screen: **short bars pinned to one edge, one per
section**, that expand into a labelled list when touched. Collapsed it is a position
indicator that reads at a glance without giving up any content width; expanded it is a
list you can jump from.

**`<q-section-rail>`** watches the scroll of a target zone — the window, a scrollable
`div`, a `<q-scroll-area>` — and reports the section being read through `v-model`
(`v-model:value`-style: the active section id). Clicking an entry scrolls to that
section; by default the component does the scrolling (set `manual` to handle
`@navigate` yourself).

## Basic

Scroll inside the box: the bar for the section being read widens and brightens, its
neighbours keep part of that, the rest stay at the resting length. Click or hover the
rail to open the list and jump anywhere.

::prose-show-case
<dnax-demo-section-rail demo="scroller"></dnax-demo-section-rail>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const active = ref("")

const sections = [
  { id: "intro", label: "Introduction" },
  { id: "tokens", label: "Design tokens" },
  { id: "dark", label: "Dark mode" },
  { id: "motion", label: "Motion" },
]
</script>

<template>
  <!-- the rail lives inside the scroll box: `target` defaults to the nearest
       scrollable ancestor (here, this div) -->
  <div class="scroll" style="height: 320px; overflow-y: auto">
    <q-section-rail v-model="active" :sections="sections" />

    <section id="intro">…</section>
    <section id="tokens">…</section>
    <section id="dark">…</section>
    <section id="motion">…</section>
  </div>
</template>
```
::

The rail is rendered in a portal (`body`) and positioned over the visible part of its
target — it can be placed anywhere in the tree: `target` takes `"auto"` (nearest
scrollable ancestor, otherwise the window — the default), `"window"`, a CSS selector, or
the element itself.

## Nested levels & placement

`level` does two jobs from one number: it **shortens the bar** and **indents the row**,
so the collapsed rail and the expanded list agree about the shape of the page.
`placement` picks the side (`right` default, `left`) and `align` the vertical anchor
(`center` default, `bottom`, `top`) — in a corner the list opens out of that corner.

::prose-show-case
<dnax-demo-section-rail demo="levels"></dnax-demo-section-rail>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const active = ref("")

const sections = [
  { id: "install", label: "Installation" },
  { id: "expo", label: "Expo", level: 1 },
  { id: "bare", label: "Bare Vue", level: 1 },
  { id: "config", label: "Configuration" },
  { id: "theme", label: "Theme", level: 1 },
  { id: "release", label: "Release notes" },
]
</script>

<template>
  <!-- inside a <q-scroll-area> as well: the rail follows the scrollable content -->
  <q-scroll-area style="height: 360px">
    <q-section-rail
      v-model="active"
      :sections="sections"
      placement="left"
      align="bottom"
    />
    <!-- …sections… -->
  </q-scroll-area>
</template>
```
::

## Options

| Prop | Type | Default | Role |
| --- | --- | --- | --- |
| `sections` | `{ id, label?, level? }[]` | `[]` | Sections followed, in document order (a plain id string is accepted) |
| `v-model` | `string` | — | Active section id (emitted while scrolling and on select) |
| `target` | `"auto" \| "window" \| string \| HTMLElement` | `"auto"` | Zone whose scroll is followed |
| `placement` | `"right" \| "left"` | `"right"` | Edge the rail is pinned to |
| `align` | `"center" \| "bottom" \| "top"` | `"center"` | Vertical anchor; the list follows it |
| `offset` | `number` | `12` | Distance to the edge (px) |
| `edges` | `{ top?, bottom? }` | `{}` | Floating chrome to clear — a transparent header, an absolute footer (px) |
| `readingLine` | `number` | `0.33` | Fraction of the visible height where a section counts as being read |
| `scrollOffset` | `number` | `12` | Margin left above the section when scrolled to (px) |
| `behavior` | `ScrollBehavior` | `"smooth"` | Scroll behaviour when jumping to a section |
| `hover` | `boolean` | `true` | Open the list on hover (mouse only, `hover: hover`) |
| `manual` | `boolean` | `false` | Do not scroll yourself — handle `@navigate` instead |
| `aria-label` | `string` | `"Sections"` | Accessible label of the navigation |

## Behavior notes

- **Active section.** The rail picks the last section whose top is above the reading
  line (`readingLine × viewport height`). At the bottom of the page the last section
  wins — its top never reaches the reading line because the content runs out first.
- **Scroll spy is muted while a jump is in flight** (so the active bar does not flicker
  through the sections it passes).
- **Re-measured** on scroll, resize, target change, and through a `ResizeObserver` on
  the target — content that grows (images, lazy blocks) stays in sync.
- **`edges`** is for chrome floating over the content: the rail stays below/above the
  band you reserve. An in-flow header needs no `edges` — give the rail a container that
  starts below it, or let it sit inside the scroll box.
- **Hidden** when the visible part of the target is shorter than ~88px or when fewer
  than two sections are listed.
- **Events.** `@update:modelValue` (v-model) and `@navigate (id)` — the latter fires
  when an entry is clicked, before the scroll starts.
- **Slots.** `#item="{ item, index, active }"` replaces the label markup in the list.
- **Accessibility.** The trigger is a real `<button>` (`aria-expanded`,
  `aria-controls`), entries carry `aria-current="true"` when active, `Escape` closes the
  list and returns focus to the trigger, a click outside closes it.

## API

<dnax-api name="QSectionRail"></dnax-api>
