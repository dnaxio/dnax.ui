---
title: Date Time Picker
description: A date AND time selector — the same five display modes as the Date Picker plus hours, minutes and seconds (seconds can be turned off).
navigation:
  icon: lucide:calendar-clock
seo:
  title: Date Time Picker (QDateTimePicker)
  description: QDateTimePicker — a Date v-model selector with inline, popover, sheet, modal and dialog modes, plus hour / minute / second selects (with-seconds).
---

A date **and time** selector, built on the same parts as
[Date Picker](/docs/components/date-picker): **`<q-date-time-picker>`** binds a `Date`
(with its time) via `v-model` and offers the same five display modes — `inline`
renders the calendar in place, while `popover` / `sheet` / `modal` / `dialog` show a
field trigger that opens a panel with the calendar, a **Hours : Minutes : Seconds**
row and an **OK** button.

```vue
<script setup lang="ts">
import { ref } from "vue"

const appointment = ref<Date | null>(null)
</script>

<template>
  <q-date-time-picker
    v-model="appointment"
    mode="popover"
    label="Appointment"
    outlined
  />
</template>
```

## Inline

The calendar and the time row are rendered directly in the page — no field, no
overlay.

::prose-show-case
<dnax-demo-date-time-picker demo="inline"></dnax-demo-date-time-picker>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const value = ref<Date | null>(null)
const fmt = (d) => (d ? d.toLocaleString("en-GB") : "—")
</script>

<template>
  <q-date-time-picker v-model="value" mode="inline" />
  <p>Selected: {{ fmt(value) }}</p>
</template>
```
::

## Popover

A field trigger that opens a floating panel anchored under the field (same placement
rules as QDatePicker: it flips above when there is no room below and stays inside the
window). `today-btn` adds the **today** shortcut under the calendar and
`month-dropdown` turns the header label into a month picker.

::prose-show-case
<dnax-demo-date-time-picker demo="popover"></dnax-demo-date-time-picker>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const appointment = ref<Date | null>(null)
</script>

<template>
  <q-date-time-picker
    v-model="appointment"
    mode="popover"
    label="Appointment"
    placeholder="Pick a date and time"
    outlined
    clearable
    today-btn
    month-dropdown
  />
</template>
```
::

## Sheet

A bottom sheet anchored to the bottom edge (safe-area handled), for mobile. The
**Now** button (`now-btn`) sets the date and the time to the current moment in one
click.

::prose-show-case
<dnax-demo-date-time-picker demo="sheet"></dnax-demo-date-time-picker>

#code

```vue
<template>
  <q-date-time-picker
    v-model="appointment"
    mode="sheet"
    label="Appointment"
    placeholder="Pick a date and time"
    outlined
    clearable
    now-btn
  />
</template>
```
::

## Seconds disabled

The seconds select is shown by default. Pass `:with-seconds="false"` to hide it —
the model is still a `Date`, but its seconds are kept at 0 — and the field displays
`HH:MM` only.

::prose-show-case
<dnax-demo-date-time-picker demo="no-seconds"></dnax-demo-date-time-picker>

#code

```vue
<template>
  <q-date-time-picker
    v-model="departure"
    mode="popover"
    label="Departure"
    outlined
    :with-seconds="false"
  />
</template>
```
::

## Steps

`hour-step` and `minute-step` thin the selects down to a step (`minute-step` drives the
seconds too, as in QTime). If the current value is not on the step it is still
offered in the list, so the select can always show it.

::prose-show-case
<dnax-demo-date-time-picker demo="steps"></dnax-demo-date-time-picker>

#code

```vue
<template>
  <q-date-time-picker
    v-model="reminder"
    mode="popover"
    label="Reminder"
    outlined
    :hour-step="2"
    :minute-step="15"
    :with-seconds="false"
  />
</template>
```
::

## Modal

A centred dialog panel with an optional `title` — `width` controls the panel size.

::prose-show-case
<dnax-demo-date-time-picker demo="modal"></dnax-demo-date-time-picker>

#code

```vue
<template>
  <q-date-time-picker
    v-model="visit"
    mode="modal"
    title="Schedule a visit"
    label="Visit"
    outlined
    today-btn
  />
</template>
```
::

## How it behaves

- **Picking a day keeps the time.** Selecting a date emits a `Date` at the current
  time (the model's time, or midnight when the field is empty).
- **Changing a time keeps the day.** Changing hours, minutes or seconds emits a `Date`
  at the same day — or today when no date has been chosen yet — with the new time.
- **Panel modes stay open** when a day or a time is picked (the value is emitted
  live): the **OK** button, **Escape**, the backdrop or a click outside closes the
  panel. In `inline` mode there is nothing to close.
- **`today-btn`** sets today's date and keeps the current time. **`now-btn`** sets
  today's date and the current time.
- **Restrictions.** `min-date`, `max-date` and `disabled-dates` work like on
  QDatePicker and are compared **by day** (not by time of day).
- **Localization.** The same `lang` from `q-config-provider` (`en` / `fr`) drives the
  month / weekday names, the labels (*Select a date and time*, *Hours*, *Minutes*,
  *Seconds*, *Done*, *Now*) and the default field format
  (`Dec 18, 2026 at 14:30` / `18 déc. 2026 à 14:30`). The time is always 24-hour.
- **Custom format.** `format` receives the `Date` and returns the display string of
  the field — e.g. `:format="d => d.toLocaleString('fr-FR')"`.

## Options

| Prop | Type | Default | Role |
| --- | --- | --- | --- |
| `v-model` | `Date \| null` | `null` | Date and time (the time part is kept) |
| `mode` | `inline \| popover \| sheet \| modal \| dialog` | `inline` | Display mode |
| `with-seconds` | `boolean` | `true` | Show the seconds select — `false` hides it and keeps seconds at 0 |
| `hour-step` | `number` | `1` | Step of the hours list |
| `minute-step` | `number` | `1` | Step of the minutes and seconds lists |
| `now-btn` | `boolean` | `false` | Show the *Now* button (date + time = now) |
| `today-btn` | `boolean` | `false` | *Today* shortcut under the calendar |
| `month-dropdown` | `boolean` | `false` | Clickable month header (month + year picker) |
| `min-date` / `max-date` | `Date \| string` | — | Selectable window, compared by day |
| `disabled-dates` | `(d: Date) => boolean` | — | Disable arbitrary days |
| `first-day-of-week` | `number` | `1` | Week start (0 = Sunday) |
| `label` / `placeholder` / `hint` | `string` | — | Field texts (same as `q-input`) |
| `label-placement` | `outside \| inside` | `outside` | Floating label inside the field |
| `stack-label` | `boolean` | `false` | Keep the inside label raised |
| `outlined` / `filled` / `borderless` / `dense` | `boolean` | `false` | Field variants |
| `clearable` | `boolean` | `false` | Clear button (emits `null`) |
| `disable` / `readonly` | `boolean` | `false` | Inactive field |
| `error` / `error-message` | `boolean` / `string` | `false` / — | Error state |
| `format` | `(d: Date) => string` | locale date + time | Display formatter |
| `width` | `string` | — | Panel width (popover / sheet / modal) |
| `title` | `string` | — | Panel title (sheet / modal / dialog) |

## API

<dnax-api name="QDateTimePicker"></dnax-api>
