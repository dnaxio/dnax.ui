---
title: Select
description: A dropdown selector for single or multiple values — inline, modal,
  sheet and dialog modes, fuzzy search, chips and primitive options.
navigation:
  icon: lucide:chevrons-up-down
seo:
  title: Select (QSelect)
  description: QSelect — a dropdown selector for single or multiple values with the Quasar API.
---

A dropdown selector for single or multiple values. **`<q-select>`** renders an inline dropdown by default, with `modal`, `sheet` and `dialog` modes for mobile, plus client-side fuzzy search (`use-search`), selected chips (`use-chips`) and `emit-value` to bind the option value instead of the whole object.

## Basic usage

::prose-show-case
:dnax-demo-select{demo="basic"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const colors = [
  { value: "red", label: "Red" },
  { value: "green", label: "Green" },
  { value: "blue", label: "Blue" },
]

const color = ref(null)
</script>

<template>
  <q-select
    v-model="color"
    :options="colors"
    label="Color"
    placeholder="Pick a color"
    clearable
  />
</template>
```
::

### Custom option keys

By default the option `label` and `value` keys are used. With `option-label` / `option-value` you can map any object shape, and `emit-value` binds the raw value instead of the option object.

::prose-show-case
:dnax-demo-select{demo="customKeys"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const country = ref(null)

const countries = [
  { id: "fr", name: "France" },
  { id: "jp", name: "Japan" },
  { id: "us", name: "United States" },
]
</script>

<template>
  <q-select
    v-model="country"
    :options="countries"
    option-label="name"
    option-value="id"
    label="Country"
    emit-value
  />
</template>
```
::

## Outlined & clearable

::prose-show-case
:dnax-demo-select{demo="outlined"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const framework = ref(null)

const frameworks = [
  { id: "vue", name: "Vue" },
  { id: "react", name: "React" },
  { id: "svelte", name: "Svelte" },
]
</script>

<template>
  <q-select
    v-model="framework"
    :options="frameworks"
    option-label="name"
    option-value="id"
    label="Framework"
    placeholder="Select…"
    outlined
    clearable
    dense
  />
</template>
```
::

## Label inside (floating)

`label-placement="inside"` puts the label **inside** the field (Material-style floating label). It stays
centered while nothing is selected and the field is idle, then rises on focus / as soon as a
value is chosen — onto the border for `outlined`, at the top of the `filled` background. It
also acts as the placeholder until it floats. `stack-label` keeps it raised permanently — it
only applies with `label-placement="inside"`.

::prose-show-case
:dnax-demo-select{demo="labelInside"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const colors = [
  { value: "red", label: "Red" },
  { value: "green", label: "Green" },
  { value: "blue", label: "Blue" },
]
const countries = [
  { id: "fr", name: "France" },
  { id: "jp", name: "Japan" },
]

const color = ref(null)
const country = ref(null)
</script>

<template>
  <q-select v-model="color" :options="colors" label="Color" label-placement="inside" outlined />
  <q-select v-model="country" :options="countries" option-label="name" option-value="id"
    label="Country" label-placement="inside" filled />
</template>
```
::

## Multiple selection

With `multiple` the `v-model` becomes an array; `use-chips` displays each selection as a removable chip.

::prose-show-case
:dnax-demo-select{demo="multiple"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const colors = [
  { value: "red", label: "Red" },
  { value: "green", label: "Green" },
  { value: "blue", label: "Blue" },
]

const multi = ref([])
</script>

<template>
  <q-select
    v-model="multi"
    :options="colors"
    label="Favorite colors"
    multiple
    use-chips
    emit-value
    clearable
  />
</template>
```
::

Each selected value is a removable **chip**: the ✕ inside a chip removes only that
value, while the field's own ✕ (from `clearable`) clears the whole selection.

## Search (`use-search`)

`use-search` enables **fuzzy search** (fuse.js) on the options: a dedicated search
field appears at the top of the list (bottom in `sheet` mode) and filters as you
type. It accepts `true` for the defaults, or an object `{ keys, threshold }` to
target specific object keys and tune fuzziness (`threshold`: `0` exact → `1`
everything, default `0.4`).

Selecting an option (single selection) **clears the search** so the field shows the
chosen value. **Clicking outside** (backdrop / Esc / ×) **keeps** the typed text by
default — pass **`clear-search-on-close`** to discard it instead (opt-in: it only
discards when nothing is selected).

::prose-show-case
:dnax-demo-select{demo="search"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const city = ref(null)

const cities = [
  { value: "paris", label: "Paris" },
  { value: "lyon", label: "Lyon" },
  { value: "marseille", label: "Marseille" },
  { value: "toulouse", label: "Toulouse" },
  { value: "nice", label: "Nice" },
  { value: "nantes", label: "Nantes" },
  { value: "strasbourg", label: "Strasbourg" },
  { value: "bordeaux", label: "Bordeaux" },
]
</script>

<template>
  <q-select
    v-model="city"
    :options="cities"
    label="City"
    use-search
    emit-value
    outlined
    clearable
  />
</template>
```
::

## Primitive options

Passing plain strings or numbers as `options` works out of the box: each value is automatically normalized into `{ value, label }` (same value, stringified label), and the `v-model` keeps the original value.

::prose-show-case
:dnax-demo-select{demo="primitives"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const size = ref("")
const level = ref(0)
</script>

<template>
  <q-select
    v-model="size"
    :options="['S', 'M', 'L', 'XL']"
    label="Size"
  />

  <q-select
    v-model="level"
    :options="[1, 2, 3, 4, 5]"
    label="Level"
  />
  <!-- Les options string/number sont normalisées automatiquement en
       { value: x, label: x } — le v-model garde la valeur d'origine. -->
</template>
```
::

## Modes — inline, modal, sheet

`mode` picks the panel that hosts the options: **`inline`** (default dropdown),
**`modal`** (centered box) or **`sheet`** (bottom sheet, iOS safe-area built in) —
plus **`dialog`** for a full-screen panel. The panel shows a title (the field
`label`), its own search field when `use-search` is on, and closes on backdrop /
× / Esc / browser back.

Per-mode tuning goes in `inline-options` / `modal-options` / `sheet-options`
(`width`, `height`, `rounded`, `offset`, `position`, `search-placeholder`, `style`,
`class`) — they override the direct props, e.g. `sheet-options="{ width: '100%' }"`
for a full-width sheet.

### Radius

Every surface of the select follows the **radius scale** (`none | xs | sm | md | lg`),
resolved from `field-radius` first, then `componentProps.QSelect.radius`, then
`componentProps.default.radius` — so a single
`componentProps: { default: { radius: 'sm' } }` rounds the field, the inline list and
the modal / sheet panels alike. `rounded` (or the per-mode `rounded`) still wins when
you set it explicitly, and `rounded: false` keeps a sharp panel. Because the list and
the panels are appended to `<body>`, the resolved value is applied to them directly —
setting `--q-radius` globally is not enough, use `componentProps` (or their `style`).

::prose-show-case
<dnax-demo-select demo="panel"></dnax-demo-select>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const mode = ref("inline")
const country = ref(null)
</script>

<template>
  <q-select v-model="mode" :options="['inline', 'modal', 'sheet']" label="mode" outlined dense />

  <q-select
    v-model="country"
    :options="countries"
    option-label="name"
    option-value="id"
    label="Country"
    emit-value
    :mode="mode"
    use-search
    outlined
    clearable
    :sheet-options="{ width: '100%', searchPlaceholder: 'Search countries…' }"
    :modal-options="{ height: '360px' }"
  />
  <!-- mode : inline (dropdown) | modal (boîte centrée) | sheet (bottom sheet) | dialog (plein écran) -->
</template>
```
::

## Inline popup placement

In `inline` mode the popup is placed **automatically** (`position="auto"`, the
default) against the viewport. The position is recomputed when it opens, then on
every resize/scroll while it stays open:

| Situation | Behaviour |
| --- | --- |
| Enough room below (≥ `96px`) | Opens **below** the field, gap `offset` (default `8px`) measured from the **control** bottom. |
| Not enough room below, more room above | Flips **above** the field (the entry animation comes from the bottom, via `q-select__popup--up`). |
| The roomier side is still tight | The gap shrinks down to `0px` so the list keeps the space. |
| Any case | `max-height` is capped to the room actually available (never more than the historical `240px`), so the popup never overflows the window edge — the list scrolls inside. |

The anchor is the **field control**, not the field root: `.q-field__bottom` reserves a
~24px band for the hint/error line even when it is empty, which used to push the
popup far from the field. As soon as a `hint` or an `error` is shown, the popup is
placed below that text instead (the anchor becomes the field root).

### Offset

`offset` (in px, default `8`) sets the gap between the field and the popup, and
`inline-options.offset` overrides it:

::prose-show-case
<dnax-demo-select demo="offset"></dnax-demo-select>

#code

```vue
<q-select v-model="a" :options="colors" label="offset 0" emit-value />
<q-select v-model="b" :options="colors" label="offset 8 (default)" emit-value />
<q-select v-model="c" :options="colors" label="offset 16" :offset="16" emit-value />
```
::

The value is only a **starting** gap: on the chosen side it is clamped to
`clamp(0, offset, available - 96px)`, so it shrinks when the field sits close to a
window edge. `0` sticks the popup to the field.

If you need to escape the automatic placement entirely, `inline-options.style` is
applied **after** the computed style and wins — but the position is expressed in
`px` relative to the field, so prefer `offset` for the gap:

```html
<!-- hauteur libre (le style passe après le style calculé) -->
<q-select v-model="v" :options="opts" :inline-options="{ offset: 0, style: { maxHeight: '420px' } }" />
```

### Direction

`position` forces the side instead of following the available room. It reuses the
dropdown vocabulary (`DropdownPosition` from `QBtnActions`), minus the lateral
placements — a select popup always opens above or below its field:

| Value | Effect |
| --- | --- |
| `auto` _(default)_ | Below when there is room (≥ `96px`), flips above otherwise. |
| `bottom` / `top` | Always below / above — no flip. |
| `bottom-start` / `top-start` | Same, anchored on the field's **left** edge. |
| `bottom-end` / `top-end` | Same, anchored on the field's **right** edge. |

With no custom width the popup spans the field, so `-start` and `-end` look
identical to `bottom` / `top`; they become visible as soon as the popup has its own
width (`inline-options="{ width: '240px' }"`):

::prose-show-case
<dnax-demo-select demo="direction"></dnax-demo-select>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const position = ref("auto")
const country = ref(null)
</script>

<template>
  <q-select
    v-model="position"
    :options="['auto', 'bottom', 'top', 'bottom-start', 'bottom-end', 'top-start', 'top-end']"
    label="position"
    outlined
    dense
  />

  <q-select
    v-model="country"
    :options="countries"
    option-label="name"
    option-value="id"
    label="Country"
    emit-value
    :position="position"
    :inline-options="{ width: '240px' }"
    outlined
  />
</template>
```
::

Like `offset`, `position` can be overridden per mode:
`inline-options="{ position: 'top' }"`. A forced side never flips — the popup just
shrinks its `max-height` to the room available on that side.

### The popup lives in `<body>`

The inline popup is appended to `<body>` (like the modal and sheet panels) and
positioned in viewport coordinates, then repositioned on scroll and resize while it
stays open. It therefore **escapes the clipping ancestors**: a `<q-card>`, a scroll
area or any box in `overflow: hidden` can no longer hide it.

Two consequences worth knowing:

- a parent selector cannot style it anymore — use `inline-options.class` (the class
  lands on the popup itself), and `inline-options.width` for its width, since the
  inline coordinates take precedence over CSS;
- it sits above the modal overlays (z-index token `--q-z-popup`, `3500` by default),
  so a select inside a dialog or a bottom sheet still shows its list.

## API

:dnax-api{name="QSelect"}
