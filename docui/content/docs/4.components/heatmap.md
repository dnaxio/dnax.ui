---
title: Heatmap
description: A contribution calendar — one square per day, weeks as columns — with month and weekday labels, colour levels, a legend, a hover tooltip and a loading state.
navigation:
  icon: lucide:grid-3x3
seo:
  title: Heatmap (QHeatmap)
  description: QHeatmap — a calendar heatmap (contribution graph) with built-in colour themes, colour levels, tooltip and quick selection.
---

A contribution calendar, like GitHub's activity graph: **one square per day**, weeks laid
out as columns (7 rows — one per weekday), month labels above and weekday labels on the
left. Colour encodes the value in 4 levels above the empty colour; hovering a day shows a
tooltip and clicking emits `select`.

> For a matrix of two categories (x × y) instead of a calendar, use `QChart` with a
> `heatmap` mark.

```vue
<script setup lang="ts">
import { ref } from "vue"

const data = ref([
  { timestamp: new Date(2026, 0, 1).getTime(), value: 3 },
  { timestamp: new Date(2026, 0, 2).getTime(), value: 12 },
  // … one entry per day; a missing day counts as 0
])
</script>

<template>
  <q-heatmap :data="data" color-theme="green" @select="(day) => console.log(day)" />
</template>
```

## Built-in colour themes

`color-theme` applies one of the built-in palettes: `green` (default), `blue`, `orange`,
`purple`, `red`. Each theme has 4 levels, from the lightest to the darkest.

::prose-show-case
<dnax-demo-heatmap demo="themes"></dnax-demo-heatmap>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const data = ref([
  { timestamp: new Date(2026, 0, 1).getTime(), value: 3 },
  { timestamp: new Date(2026, 0, 2).getTime(), value: 12 },
])
</script>

<template>
  <q-heatmap :data="data" color-theme="green" />
  <q-heatmap :data="data" color-theme="blue" />
  <q-heatmap :data="data" color-theme="orange" />
  <q-heatmap :data="data" color-theme="purple" />
  <q-heatmap :data="data" color-theme="red" />
</template>
```
::

## Tooltip & selection

Hover a day to read its date and value (a custom `#tooltip` slot replaces the text);
click a day to emit `select` with `{ timestamp, value }`. The legend (`Less → More`) is
shown below the grid by default.

::prose-show-case
<dnax-demo-heatmap demo="basic"></dnax-demo-heatmap>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const data = ref([/* { timestamp, value } per day */])
const last = ref("")

const onSelect = (item) => {
  last.value = new Date(item.timestamp).toLocaleDateString() + " — " + item.value
}
</script>

<template>
  <q-heatmap :data="data" @select="onSelect" />
  <p>Selected: {{ last || "—" }}</p>
</template>
```
::

## Loading

`loading` replaces the calendar by a 53-week place-holder grid with a soft pulse — use it
while the data is being fetched.

::prose-show-case
<dnax-demo-heatmap demo="loading"></dnax-demo-heatmap>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const loading = ref(true)
</script>

<template>
  <q-heatmap :data="data" :loading="loading" />
</template>
```
::

## Custom palette & options

`active-colors` replaces the 4 levels (it takes priority over `color-theme`),
`minimum-color` colours the days at 0 / without value, `first-day-of-week` changes the
week start (`1` Monday by default), `size` (`small | medium | large`), `x-gap` / `y-gap`
tune the cell spacing, and `fill-calendar-leading` turns the days before the first data
point into 0 instead of blank cells.

::prose-show-case
<dnax-demo-heatmap demo="custom"></dnax-demo-heatmap>

#code

```vue
<template>
  <q-heatmap
    :data="data"
    :active-colors="['#e9d5ff', '#c084fc', '#9333ea', '#7c3aed']"
    minimum-color="rgb(124 58 237 / 0.08)"
    :first-day-of-week="0"
    size="large"
    :x-gap="2"
    :y-gap="2"
    fill-calendar-leading
  />
</template>
```
::

## Options

| Prop | Type | Default | Role |
| --- | --- | --- | --- |
| `data` | `{ timestamp, value? }[]` | `[]` | One entry per day; `value: null` = no data; a missing day inside the range counts as `0` |
| `color-theme` | `green \| blue \| orange \| purple \| red` | `green` | Built-in 4-level palette |
| `active-colors` | `string[]` | — | Explicit level colours (overrides `color-theme`) |
| `minimum-color` | `string` | CSS default | Colour of days at 0 / without value |
| `first-day-of-week` | `number` (0–6) | `1` | Week start: 0 = Sunday … 6 = Saturday |
| `fill-calendar-leading` | `boolean` | `false` | Fill the days before the first data point (first week) with 0 |
| `size` | `small \| medium \| large` | `medium` | Cell size and default gaps (10/11/12px) |
| `x-gap` / `y-gap` | `number \| string` | per size | Gap between columns / rows (px or CSS length) |
| `show-month-labels` | `boolean` | `true` | Month labels above the grid |
| `show-week-labels` | `boolean` | `true` | Weekday labels on the left (every other row) |
| `show-color-indicator` | `boolean` | `true` | Legend “Less → More” below the grid |
| `loading` | `boolean` | `false` | Placeholder grid with a pulse |
| `tooltip` | `boolean` | `true` | Tooltip on hover |
| `aria-label` | `string` | summary | Accessible label (default: total + date range) |

## How the calendar is built

- **Days without a value.** Inside `[first day, last day]` a missing day becomes `0`
  (empty colour). The days of the first and last week that fall outside that range are
  left **blank** — unless `fill-calendar-leading` turns the leading ones into 0.
- **Levels.** `level = ceil(value / max × 4)`, clamped to the 4 active colours; `value`
  ≤ 0, `null` or `max = 0` → `minimum-color`.
- **Month labels.** A column belongs to the month of its first non-empty day; a month
  spanning fewer than 3 columns is not labelled (so labels never collide).
- **Weekday labels.** Rows 1, 3 and 5 (Tuesday, Thursday, Saturday with a Monday start),
  matching the design of GitHub / Naive UI.
- **Reactive.** Everything is computed from `data` and the props: updating `data` rebuilds
  the grid; the tooltip hides when the page scrolls.

## Slots

| Slot | Props | Role |
| --- | --- | --- |
| `tooltip` | `{ cell, text }` | Tooltip content (default: date — value) |
| `footer` | — | Left part of the footer |
| `indicator` | — | Replaces the whole legend |
| `indicator-leading-text` / `indicator-trailing-text` | — | “Less” / “More” labels |

## Events

- `@select (item)` — a day was clicked (`{ timestamp, value }`).

## API

<dnax-api name="QHeatmap"></dnax-api>
