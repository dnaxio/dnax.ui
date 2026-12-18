---
title: Date Picker
description: A date selector with inline, popover, sheet, modal and fullscreen
  dialog modes, plus min/max and disabled-date restrictions.
navigation:
  icon: lucide:calendar
seo:
  title: Date Picker (QDatePicker)
  description: QDatePicker — a Date v-model selector with inline, popover, sheet, modal and dialog modes.
---

A date selector with five display modes. **`<q-date-picker>`** binds a `Date` (or
`null`) via `v-model` — `mode="inline"` renders the calendar in place, while
`popover` / `sheet` / `modal` / `dialog` show a field trigger that opens a panel:
anchored to the field, a bottom sheet, a centered dialog or a fullscreen panel.

> Need a date **and** a time? See [Date Time Picker](/docs/components/date-time-picker).

## Inline

The calendar is rendered directly in the page — no field, no overlay. Useful for
filters, widgets and small forms.

::prose-show-case
<dnax-demo-date-picker demo="inline"></dnax-demo-date-picker>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const fmt = (d) => (d ? d.toLocaleDateString("en-GB") : "—")

const dateInline = ref(null)
</script>

<template>
  <q-date-picker v-model="dateInline" mode="inline" />
</template>
```
::

## Popover

A field trigger that opens a floating panel anchored under the field. Unlike the
three overlay modes there is no backdrop and no scroll lock — the page around stays
visible and interactive — and the panel follows the field: it flips above it when
there is no room below, and stays inside the window.

`today-btn` adds a **today** shortcut under the grid (disabled when today falls
outside the allowed window) and `month-dropdown` turns the header label into a
picker — a year stepper plus the twelve months — to jump to any month. Both work in
every mode that renders the calendar.

::prose-show-case
<dnax-demo-date-picker demo="popover"></dnax-demo-date-picker>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const fmt = (d) => (d ? d.toLocaleDateString("en-GB") : "—")

const datePopover = ref(null)
</script>

<template>
  <q-date-picker
    v-model="datePopover"
    mode="popover"
    label="Invoice date"
    placeholder="Pick a date"
    outlined
    clearable
    today-btn
    month-dropdown
  />
</template>
```
::

On a narrow screen the anchor leaves little room — prefer `sheet` or `dialog` there.

## Sheet

A field trigger (label, placeholder, clear button — same variants as `q-input`)
opens a bottom sheet anchored to the bottom edge, with the safe-area handled.

::prose-show-case
<dnax-demo-date-picker demo="sheet"></dnax-demo-date-picker>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const fmt = (d) => (d ? d.toLocaleDateString("en-GB") : "—")

const dateSheet = ref(null)
</script>

<template>
  <q-date-picker
    v-model="dateSheet"
    mode="sheet"
    label="Due date"
    placeholder="Pick a date"
    outlined
    clearable
  />
</template>
```
::

## Modal

A centered dialog panel with an optional `title` — the `width` prop controls the
panel size.

::prose-show-case
<dnax-demo-date-picker demo="modal"></dnax-demo-date-picker>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const fmt = (d) => (d ? d.toLocaleDateString("en-GB") : "—")

const dateModal = ref(null)
</script>

<template>
  <q-date-picker
    v-model="dateModal"
    mode="modal"
    label="Appointment"
    title="Select a date"
    outlined
  />
</template>
```
::

## Dialog

A fullscreen panel — ideal for mobile-first flows where the calendar needs the
whole screen (safe-area top & bottom handled).

::prose-show-case
<dnax-demo-date-picker demo="dialog"></dnax-demo-date-picker>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const fmt = (d) => (d ? d.toLocaleDateString("en-GB") : "—")

const dateDialog = ref(null)
</script>

<template>
  <q-date-picker
    v-model="dateDialog"
    mode="dialog"
    label="Departure"
    title="When do you leave?"
    outlined
  />
</template>
```
::

## Restrictions

`min-date` / `max-date` bound the selectable window and `disabled-dates` disables
arbitrary days (here: weekends).

::prose-show-case
<dnax-demo-date-picker demo="restrictions"></dnax-demo-date-picker>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const fmt = (d) => (d ? d.toLocaleDateString("en-GB") : "—")

const dateRange = ref(null)
</script>

<template>
  <q-date-picker
    v-model="dateRange"
    mode="inline"
    :min-date="new Date(2026, 7, 1)"
    :max-date="new Date(2026, 7, 28)"
    :disabled-dates="(d) => d.getDay() === 0 || d.getDay() === 6"
  />
  <!-- window limited to August 2026, weekends disabled -->
</template>
```
::

## Custom format

The `format` prop customizes how the selected date is displayed in the field
(default: `dd MMM yyyy`).

::prose-show-case
<dnax-demo-date-picker demo="custom-format"></dnax-demo-date-picker>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const fmt = (d) => (d ? d.toLocaleDateString("en-GB") : "—")

const dateFormat = ref(new Date(1990, 4, 12))
</script>

<template>
  <q-date-picker
    v-model="dateFormat"
    mode="sheet"
    label="Birthday"
    :format="(d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })"
    outlined
  />
</template>
```
::

## Localization

The calendar follows the `lang` of the nearest `q-config-provider` (`en` by default,
`fr`): month names, weekday initials, the today shortcut and the built-in labels
(navigation, *Select a date*, *Clear*, *Close*) are translated, and the field format
uses the matching locale (`en-US` / `fr-FR`). Nothing is read from the browser locale,
so the server and the client render the same markup.

```html
<q-config-provider lang="fr">
  <q-date-picker v-model="date" mode="sheet" today-btn />
</q-config-provider>
```

## Label inside (floating)

With `label-placement="inside"`, the trigger label lives **inside** the control: centered while
no date is picked and the field is idle, raised on open / as soon as a date exists — on the
border for `outlined`, at the top of the `filled` background. `stack-label` keeps it raised
permanently (only with `label-placement="inside"`). Panel modes only — the `inline` calendar has
no field.

::prose-show-case
<dnax-demo-date-picker demo="labelInside"></dnax-demo-date-picker>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const due = ref<Date | null>(null)
const start = ref<Date | null>(new Date())
</script>

<template>
  <q-date-picker v-model="due" mode="popover" label="Due date" label-placement="inside" outlined />
  <q-date-picker v-model="start" mode="popover" label="Start date" label-placement="inside" filled />
</template>
```
::

## API

<dnax-api name="QDatePicker"></dnax-api>
