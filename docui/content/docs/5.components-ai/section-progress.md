---
title: Section Progress
description: A floating pill with a scroll ring and the section being read. Pressed, it opens the list of sections and jumps to any of them.
navigation:
  icon: lucide:circle-gauge
seo:
  title: Section Progress (QSectionProgress)
  description: QSectionProgress — a floating pill with a scroll ring and the title of the section being read, with a sections list to jump from.
---

A pill that floats over a long screen carrying two readings: a **ring filled to how far down
the page the reader is**, and the **title of the section they are in**. Pressing it opens the
list of sections and jumps to any of them.

The two answer different questions. A percentage says how much is left; a section name says what
is being read. Either alone leaves the other open — 60% of an unfamiliar page means nothing in
particular, and a heading with no sense of depth is a position without a scale.

It draws nothing on the first screen. Past `reveal-at` it fades in and stays for the rest of the
scroll; it does not hide again on the way back up, because a label that comes and goes with the
scroll direction is one the reader has to catch rather than read.

For a position indicator that gives up no content width, see
[Section Rail](/docs/components-ai/section-rail) — a column of short bars against one edge.

## Usage

::prose-show-case
<dnax-demo-section-progress demo="basic"></dnax-demo-section-progress>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"
import { useScrollSections } from "@dnax/ui/runtime"

const box = ref<HTMLElement | null>(null)
const ids = ["intro", "install", "setup", "usage", "end"]

const { active, scroll, scrollTo } = useScrollSections({ ids, target: box })

const items = [
  { id: "intro", title: "Introduction" },
  { id: "install", title: "Installation" },
  { id: "setup", title: "Setup" },
  { id: "usage", title: "Usage" },
  { id: "end", title: "At the end" },
]
</script>

<template>
  <!-- La boîte qui défile (sur une page réelle : la fenêtre) -->
  <div ref="box" class="demo-sp__box">
    <section v-for="item in items" :id="item.id" :key="item.id">
      <h4>{{ item.title }}</h4>
      <p>…</p>
    </section>
  </div>

  <!-- La pastille, ancrée dans la boîte (omettre `container` = fixe sur la fenêtre) -->
  <q-section-progress v-model="active" :scroll="scroll" :container="box" @value-change="scrollTo">
    <q-section-progress-item v-for="item in items" :key="item.id" :value="item.id">
      {{ item.title }}
    </q-section-progress-item>
  </q-section-progress>
</template>
```
::

Scroll inside the box: the ring fills, and the pill names the section. Press it to open the list
and jump.

## Composition

```text
QSectionProgress
  QSectionProgressItem   (one per section, in the order they appear)
```

`QSectionProgressItem` is one section: it is a row in the card the pill opens into, and its
children are what the collapsed pill shows while that section is the one being read — the title
is written once and serves both.

## Driving it from a scroll position

The pill watches nothing itself — it takes a `model-value` and a `scroll`. `useScrollSections`
supplies both from one handler: it records where each section landed, picks the one being read,
publishes the scroll position the ring is filled from, and hands back a `scrollTo` that is the
shape `@value-change` wants.

One handler for both is the point. The ring and the label have to agree about where the page is,
and two listeners reading the same scroll at different moments do not.

```ts
const { active, scroll, progress, scrollTo } = useScrollSections({ ids: ["intro", "setup"] })
```

| Option | Type | Default | Role |
| --- | --- | --- | --- |
| `ids` | `string[] \| () => string[]` | — | Section ids, in the order they appear down the page |
| `target` | `"window"` · `HTMLElement` · selector · getter/ref | `"window"` | The element that scrolls |
| `offset` | `number` | `120` | How far down the viewport the reading line sits, in px |
| `endThreshold` | `number` | `24` | How close to the bottom counts as “at the bottom” |
| `scrollPadding` | `number` | `0` | Extra gap left above a section when scrolling to it |
| `behavior` | `ScrollBehavior` | `"smooth"` | The behaviour of a programmatic scroll |

The **active section** is the last one whose top has passed the reading line, so the heading you
just scrolled past still counts as the one you are in. That rule has a hole at the end — the
final section's top may never reach the line because the content runs out — so being at the
bottom of the scroll is treated as being in the last section outright.

Without `scroll` (and without `progress`), `q-section-progress` follows the page scroll itself.

## A colour per section

An `Item` may carry a `color`, and the active one's colour is taken by the ring, the label and a
wash across the pill, crossfading as the reader moves between sections. It makes the pill a
second signal that can be read without the words — useful on a screen whose sections already mean
something in colour, like a status or a severity.

| `color` | Token | Reads as |
| --- | --- | --- |
| `foreground` (default) | `--foreground` | the plain ink |
| `primary` | `--primary` | brand |
| `success` | `--positive` | healthy |
| `warning` | `--warning` | degraded |
| `danger` | `--negative` | failing |
| `info` | `--info` | neutral note |

Sections that declare no colour take the foreground, so colouring some and not others is a valid
arrangement rather than a half-finished one.

::prose-show-case
<dnax-demo-section-progress demo="colors"></dnax-demo-section-progress>

#code

```vue
<q-section-progress v-model="active" :scroll="scroll" :container="box" @value-change="scrollTo">
  <q-section-progress-item value="intro" color="info">Introduction</q-section-progress-item>
  <q-section-progress-item value="install" color="primary">Installation</q-section-progress-item>
  <q-section-progress-item value="setup" color="success">Setup</q-section-progress-item>
  <q-section-progress-item value="usage" color="warning">Usage</q-section-progress-item>
  <q-section-progress-item value="end" color="danger">At the end</q-section-progress-item>
</q-section-progress>
```
::

## Where it sits, and when it arrives

`placement` puts the pill in any corner or centred on either edge (of the window, or of `container` when one is given); `offset` is its distance from
the safe area. `reveal-at` is how far the reader must scroll before it appears, in points — `0`
shows it from the first frame, for a screen where it is part of the furniture rather than
something that arrives. On the top placements the list opens downward out of the pill.

::prose-show-case
<dnax-demo-section-progress demo="top"></dnax-demo-section-progress>

#code

```vue
<q-section-progress
  v-model="active"
  :scroll="scroll"
  :container="box"
  placement="top-center"
  :offset="12"
  :reveal-at="24"
  @value-change="scrollTo"
>
  <!-- …items… -->
</q-section-progress>
```
::

## Driving the ring by hand

`progress` fills the ring from a value of your own between 0 and 1, and nothing is derived. For a
screen whose progress is not its scroll position — steps completed, files uploaded — while the
label still names the part being read.

::prose-show-case
<dnax-demo-section-progress demo="progress"></dnax-demo-section-progress>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const uploaded = ref(0.35)
const stage = ref("upload")
const stagesBox = ref<HTMLElement | null>(null)
const stages = [
  { value: "pick", label: "Choose files" },
  { value: "upload", label: "Upload" },
  { value: "verify", label: "Verify" },
  { value: "done", label: "Finished" },
]
</script>

<template>
  <div ref="stagesBox" style="position: relative; height: 220px">
    <q-section-progress
      :progress="uploaded"
      :model-value="stage"
      :reveal-at="0"
      :container="stagesBox"
      @update:model-value="stage = $event"
    >
      <q-section-progress-item v-for="s in stages" :key="s.value" :value="s.value">
        {{ s.label }}
      </q-section-progress-item>
    </q-section-progress>
  </div>
  <q-slider v-model="uploaded" :min="0.05" :max="1" :step="0.05" label></q-slider>
</template>
```
::

## Haptics

`haptics` fires a small vibration (`navigator.vibrate`, where the browser supports it) whenever
the section changes, whether it was scrolled to or chosen from the panel — so the depth of a long
screen can be felt without watching the pill. Nothing between a tap in the panel and its arrival
counts as a change: a jump passes every section on the way, and ticking for each of them would
turn one deliberate choice into three or four.

## Notes

- **Open, the list and the pill are one bordered card** rather than a panel above a button: the
  pill's row is the end of the card, and the card carries the only border, background and shadow
  in the control.
- **The list opens to about six rows** and scrolls past that, so a screen with twenty sections
  gets a list rather than a column the height of the screen.
- **The ring is filled from the scroll position and eased towards** (a 160 ms transition on
  `stroke-dasharray`), so it trails the scroll by a fraction of a second and settles when the
  scroll does — a glide rather than a series of steps.
- **One instance per scroll surface.** A second pill over the same screen would report the same
  number twice and cover the first.
- **Web additions**: `container` pins the pill onto an element's rectangle instead of the window —
  a dashboard panel, a card (the pill is laid over the container's box, on any of its edges, and
  follows its scroll and resize); and without `scroll`/`progress` the pill tracks the page scroll.
  The panel closes on outside click, on Escape, and on the back button (overlay stack).
- **Accessibility**: the pill is a button named with the control's label, the section being read
  and the percentage (`Sections. Installation. 45 % lu.` in French); the list is a menu whose
  current row is `aria-current`; the pill exposes `aria-expanded`.

## API

<dnax-api name="QSectionProgress"></dnax-api>

### QSectionProgressItem — one section

`value` (the section id it jumps to, matching the root's `v-model`), `color` (the colour this
section brings to the pill). Its default slot is the section's title — shown in the list row and
in the collapsed pill.

<dnax-api name="QSectionProgressItem"></dnax-api>
