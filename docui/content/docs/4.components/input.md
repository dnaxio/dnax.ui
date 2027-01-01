---
title: Input
description: A single-line text field with a label above, validation states, icons
  and affixes.
navigation:
  icon: lucide:text-cursor-input
seo:
  title: Input (QInput)
  description: QInput — a single-line text field with the Quasar API.
---

A single-line text field with a label shown above, validation states, icons and
affixes. **`<q-input>`** implements the Quasar field vocabulary — `outlined`,
`filled`, `borderless`, `clearable`, `counter`, `dense` — plus rounded corners
(`radius`) and a multi-line mode (`autogrow`, `rows`, `resize`). The label is always
rendered above the field.

## Basic usage

::prose-show-case
:dnax-demo-input{demo="basic"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const text = ref("")
</script>

<template>
  <q-input v-model="text" label="Email" placeholder="you@example.com" />
</template>
```
::

### Field types

::prose-show-case
:dnax-demo-input{demo="types"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const email = ref("")
const password = ref("")
const age = ref(null)
</script>

<template>
  <q-input v-model="email" type="email" label="Email" placeholder="you@example.com" />
  <q-input v-model="password" type="password" label="Password" />
  <q-input v-model="age" type="number" label="Age" />
</template>
```
::

### Autogrow textarea

`autogrow` grows the field with its content; `max-rows` caps it (the field then
scrolls instead of stretching the layout). The height is measured on mount — a
pre-filled multi-line value is never clipped — on every value change and when the
field width changes.

::prose-show-case
:dnax-demo-input{demo="autogrow"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const bio = ref("")
const capped = ref("")
</script>

<template>
  <q-input v-model="bio" label="Bio" autogrow placeholder="Write a few lines…" />
  <q-input v-model="capped" label="Capped at 4 lines" autogrow :max-rows="4" />
</template>
```
::

`rows` sets the visible number of lines and `resize` (`none` | `vertical` | `both`)
restores the native resize handle — both are ignored by `autogrow`, which drives the
height itself. `mask` does not apply to a textarea.

> For a real multi-line field (fixed `rows`, manual resize, top-anchored text,
> dedicated API), use [`<q-input-textarea>`](/docs/components/input-textarea).

## Variants & density

The default field renders a bordered control with a white background. `outlined`
makes the background transparent, `filled` switches to a gray underline style and
`borderless` removes the border entirely.

::prose-show-case
:dnax-demo-input{demo="variants"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const outlinedVal = ref("")
const filledVal = ref("")
const borderlessVal = ref("")
</script>

<template>
  <q-input v-model="outlinedVal" label="Outlined" outlined />
  <q-input v-model="filledVal" label="Filled" filled />
  <q-input v-model="borderlessVal" label="Borderless" borderless />
</template>
```
::

### Dense & radius

::prose-show-case
:dnax-demo-input{demo="dense"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const denseVal = ref("")
</script>

<template>
  <q-input v-model="denseVal" label="Dense pill" dense radius placeholder="Rounded" />
</template>
```
::

### Label inside (floating)

`label-placement="inside"` moves the label **into** the control — a Material-style floating label:
centered while the field is empty and idle, then raised on focus or as soon as a value
exists — onto the border (`outlined`, with a notch), at the top of the filled background,
or above the text when `borderless`. The label doubles as the placeholder until it floats.
With a leading icon (`icon-left`) or `#prepend` content, the label **aligns with the input
start** (measured), so it never overlaps the icon.

`stack-label` (Quasar vocabulary) keeps the label raised permanently — it only applies with
`label-placement="inside"` (on its own it changes nothing). Handy when a row of fields must keep
the same height.

A `label-placement="inside"` field is **the same height** as every other field (`--q-control-h`,
36 px; `--q-control-h-dense`, 30 px): the floating label sits on the border (`outlined`) or in
the top of the fill (`filled`, where it steals 12 px from the content) — it never adds height.

Every field (`q-input`, `q-input-textarea`, `q-select`, `q-autocomplete`, `q-date-picker`,
`q-country-picker`, `q-input-tag`, `q-input-currency`, `q-input-password`, `q-input-chat`,
`q-input-otp`) shares **one** height: `--q-control-h` (36 px) and `--q-control-h-dense`
(30 px) — the same as `<q-btn>` `md` / `dense`. A filter bar mixing fields and buttons is
level, and each field's `dense` variant lands on 30 px too. Override the two tokens to
rescale the whole family at once:

```css
:root {
  --q-control-h: 40px;
  --q-control-h-dense: 32px;
}
```

::prose-show-case
:dnax-demo-input{demo="labelInside"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const name = ref("Hello World")
const fullName = ref("Ada Lovelace")
const email = ref("")
const search = ref("")
</script>

<template>
  <q-input v-model="name" label="Required *" label-placement="inside" outlined />
  <q-input v-model="fullName" label="Full name" label-placement="inside" filled />
  <q-input v-model="email" label="Email" label-placement="inside" dense type="email" />
  <q-input v-model="search" label="Rechercher" label-placement="inside" icon-left="lucide:search" />
</template>
```
::

## Clearable & counter

::prose-show-case
:dnax-demo-input{demo="clear"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const clearMe = ref("Hello Dnax")
const message = ref("")
</script>

<template>
  <q-input v-model="clearMe" label="Clearable" clearable />
  <q-input v-model="message" label="Message" counter :maxlength="20" />
</template>
```
::

### Icons & affixes

Leading/trailing icons through the `#prepend` / `#append` slots (which take
precedence), or quicker with the `icon-left` / `icon-right` props; static text via
`prefix` / `suffix`.

::prose-show-case
:dnax-demo-input{demo="affixes"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const username = ref("")
</script>

<template>
  <q-input v-model="username" label="Username" prefix="@">
    <template #prepend><q-icon name="lucide:user" /></template>
    <template #append><q-icon name="lucide:badge-check" /></template>
  </q-input>
</template>
```
::

::prose-show-case
:dnax-demo-input{demo="iconProps"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const email = ref("")
</script>

<template>
  <q-input v-model="email" label="Email" icon-left="lucide:mail" icon-right="lucide:check" />
</template>
```
::

## Mask

`mask` formats the input while typing — `#` digit, `A` letter, `N` alphanumeric,
`X` any; other characters are inserted automatically. `fill-mask` shows empty slots
as `_`; `unmasked-value` emits the value without the mask characters.

::prose-show-case
:dnax-demo-input{demo="mask"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const phone = ref("")
const code = ref("")
const birthDate = ref("")
</script>

<template>
  <q-input v-model="phone" label="Phone" mask="##-##-##-##" placeholder="12-34-56-78" outlined />
  <q-input v-model="code" label="Code" mask="XX-XX-XX" fill-mask placeholder="AB-CD-EF" outlined />
  <q-input v-model="date" label="Date" mask="##/##/####" placeholder="15/08/1990" outlined />
  <!-- # digit · A letter · N alphanumeric · X any -->
</template>
```
::

## Hint & error

::prose-show-case
:dnax-demo-input{demo="hint"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const hintEmail = ref("")
const errorEmail = ref("")
</script>

<template>
  <q-input v-model="hintEmail" label="Email" type="email" hint="We never share your email." />
  <q-input v-model="errorEmail" label="Email" type="email" error error-message="Please enter a valid email address." />
</template>
```
::

## Background & CSS variables

The control background is driven by two **CSS variables**. They inherit, so set them
on any ancestor — a wrapper, `<q-config-provider :style>` or `theme.vars` (which also
reaches teleported overlays).

| Variable | Applies to | Default |
| --- | --- | --- |
| `--q-field-bg` | default, `outlined`, `borderless` | `#fff` in light mode, `var(--muted)` in dark |
| `--q-field-bg-filled` | `filled` | `rgb(0 0 0 / 0.05)` |

The variable is shared by **every** field — `q-input`, `q-select`, `q-autocomplete`,
`q-date-picker`, `q-country-picker`, `q-input-tag`, `q-input-otp`… — so one value
re-skins them all.

::prose-show-case
:dnax-demo-input{demo="background"}

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const bg = ref("#eef7ee")
</script>

<template>
  <div :style="{ '--q-field-bg': bg, '--q-field-bg-filled': bg }">
    <q-input label="Email" placeholder="you@example.com" />
    <q-input label="Filled" filled placeholder="--q-field-bg-filled" />
  </div>
</template>
```
::

Set globally from the theme instead of a wrapper — see
[Config Provider](/docs/layouts/config-provider):

```js
:theme="{ vars: { '--q-field-bg': '#eef7ee' } }"
```

> ⚠️ `theme.componentProps` cannot do this: `componentProps.QInput` only reads
> `radius`, and a `style` put on the field root would not reach the inner control.

## API

:dnax-api{name="QInput"}
