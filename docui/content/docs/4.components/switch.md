---
title: Switch
description: A binary on/off switch with the Quasar-style API — colors, sizes,
  dense, labels and per-state icons.
navigation:
  icon: lucide:toggle-right
seo:
  title: Switch (QSwitch)
  description: QSwitch — an accessible on/off switch with colors, sizes, dense, labels and icons.
---

A binary on/off switch. **`<q-switch>`** exposes the same API as `<q-checkbox>`
(`true-value` / `false-value`, `color`, `dense`, `left-label`, `disable`, `readonly`)
and is announced as a `switch` to assistive technologies — the native `<button>` handles
Space and Enter, so no extra key handling is needed.

## Basic usage

::prose-show-case
<dnax-demo-switch demo="simple"></dnax-demo-switch>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const notifications = ref(true)
</script>

<template>
  <q-switch v-model="notifications" label="Notifications" />
</template>
```
::

## Colors

`color` accepts any token (`primary`, `positive`, `info`, `warning`, `negative`, …) or a
hex value; it paints the track when the switch is **on** (and tints the thumb icon). Add
`keep-color` to keep a tinted track when it is off.

::prose-show-case
<dnax-demo-switch demo="colors"></dnax-demo-switch>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const wifi = ref(true)
const bluetooth = ref(false)
const gps = ref(true)
const darkMode = ref(false)
</script>

<template>
  <q-switch v-model="wifi" label="Wi-Fi" color="primary" />
  <q-switch v-model="bluetooth" label="Bluetooth" color="positive" />
  <q-switch v-model="gps" label="GPS" color="info" />
  <q-switch v-model="darkMode" label="Dark mode" color="warning" keep-color />
</template>
```
::

## Sizes & dense

`size` is `sm`, `md` (default) or `lg` — the track, the thumb and its travel are derived
from one scale, so the proportions never drift. `dense` is the compact variant (84 % of
the current size) and wins over `size` when both are set.

::prose-show-case
<dnax-demo-switch demo="sizes"></dnax-demo-switch>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const sm = ref(true)
const md = ref(true)
const lg = ref(false)
const compact = ref(true)
</script>

<template>
  <q-switch v-model="sm" label="sm" size="sm" />
  <q-switch v-model="md" label="md (default)" />
  <q-switch v-model="lg" label="lg" size="lg" />
  <q-switch v-model="compact" label="dense" dense />
</template>
```
::

## Layout & label

`left-label` moves the label to the left of the control, the default slot replaces the
`label` prop, and a switch with no label takes an `aria-label` (it is then a bare control).

::prose-show-case
<dnax-demo-switch demo="layout"></dnax-demo-switch>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const autosave = ref(true)
</script>

<template>
  <q-switch v-model="autosave" label="Left label" left-label />
  <q-switch v-model="autosave" dense label="Dense" />
  <q-switch v-model="autosave"><span>Label via slot</span></q-switch>
  <q-switch v-model="autosave" aria-label="Switch without label" />
</template>
```
::

## Icons

`checked-icon` / `unchecked-icon` are Iconify names drawn inside the thumb for each state
(any Iconify set: `lucide:check`, `mdi:check`…). Nothing is drawn when neither is set.

::prose-show-case
<dnax-demo-switch demo="icons"></dnax-demo-switch>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const airplane = ref(false)
const notifications = ref(true)
</script>

<template>
  <q-switch
    v-model="airplane"
    label="Airplane mode"
    checked-icon="lucide:plane"
    unchecked-icon="lucide:plane"
    color="info"
  />
  <q-switch
    v-model="notifications"
    label="Notifications"
    checked-icon="lucide:check"
    unchecked-icon="lucide:x"
    color="positive"
  />
</template>
```
::

## Disabled & readonly

`disable` dims the control and blocks toggling; `readonly` keeps the normal look but ignores
clicks — the same distinction as on `<q-checkbox>`.

::prose-show-case
<dnax-demo-switch demo="states"></dnax-demo-switch>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const locked = ref(false)
const lockedOn = ref(true)
const readOnly = ref(true)
</script>

<template>
  <q-switch v-model="locked" label="Disabled" disable />
  <q-switch v-model="readOnly" label="Readonly (on)" readonly color="secondary" />
  <q-switch v-model="lockedOn" label="Disabled, on" disable />
</template>
```
::

## Custom values

Like `<q-checkbox>`, a switch can model a non-boolean value through `true-value` /
`false-value`:

```vue
<q-switch v-model="visibility" :true-value="'public'" :false-value="'private'" label="Public" />
```

```ts
const visibility = ref<"public" | "private">("private")
```

## Theming

The switch reads only CSS variables, so it follows `q-config-provider` (dark mode included):

| Variable | Default | Role |
| --- | --- | --- |
| `--q-switch-color` | `var(--primary)` | Track when **on**, thumb icon (set inline from `color`) |
| `--q-switch-fg` | `var(--primary-foreground)` | Thumb background when **on** — the token foreground, so it stays readable on a light accent in dark mode (set inline from `color`) |
| `--q-switch-off-bg` | `rgb(0 0 0 / 0.25)` (light) · `rgb(255 255 255 / 0.28)` (dark) | Track when **off** |
| `--q-switch-w` · `--q-switch-h` | `38px` · `22px` | Track size (set inline from `size` / `dense`) |
| `--q-switch-thumb` · `--q-switch-travel` | `18px` · `16px` | Thumb diameter and its slide distance |

```vue
<q-switch v-model="on" style="--q-switch-color: #7c3aed" label="Custom accent" />
```

## API

:dnax-api{name="QSwitch"}
