---
title: Plan
description: What an agent intends to do, before it does it — a card of steps with a rail that fills in behind the finished ones, a live progress count and a footer for the approval.
navigation:
  icon: lucide:list-checks
seo:
  title: Plan (QPlan)
  description: QPlan — the plan an agent proposes, as a card of steps with statuses, a progress count and approval actions.
---

What an agent intends to do, before it does it.

A **card** rather than a run of rows, because a plan is something the reader is being asked to
approve: it needs an edge around it, so where it starts and stops is not a matter of
interpretation, and a footer that can hold the button that approves it.

The body is a **rail of steps** rather than prose. The reader's question is always *which one is
running*, and a paragraph describing four steps cannot be glanced at to answer that. The rail
fills in behind the steps that are done, so progress is legible from its left edge alone.

The family has twelve components: **`<q-plan>`** (the card), **`<q-plan-header>`**,
**`<q-plan-icon>`**, **`<q-plan-title>`**, **`<q-plan-description>`**, **`<q-plan-action>`**,
**`<q-plan-progress>`**, **`<q-plan-trigger>`**, **`<q-plan-content>`**, **`<q-plan-steps>`**,
**`<q-plan-step>`** and **`<q-plan-footer>`**.

## Usage

::prose-show-case
<dnax-demo-plan demo="rail"></dnax-demo-plan>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const open = ref(true)

const plan = {
  title: "Fix the calendar range",
  summary: "Four files, no API change.",
  steps: [
    { title: "Make the in-range test inclusive", status: "done", file: "utils/date.ts" },
    { title: "Round the band only where it stops", status: "done", file: "calendar/index.tsx" },
    { title: "Square the discs against the band", status: "active" },
    { title: "Regenerate the docs page", status: "pending", file: "scripts/gen.mjs" },
  ],
}
</script>

<template>
  <q-plan v-model="open">
    <q-plan-header>
      <q-plan-icon>
        <q-icon name="lucide:list-checks" />
      </q-plan-icon>
      <q-plan-title>{{ plan.title }}</q-plan-title>
      <q-plan-description>{{ plan.summary }}</q-plan-description>
      <q-plan-action>
        <q-plan-progress></q-plan-progress>
        <q-plan-trigger></q-plan-trigger>
      </q-plan-action>
    </q-plan-header>
    <q-plan-content>
      <q-plan-steps>
        <q-plan-step
          v-for="step in plan.steps"
          :key="step.title"
          :status="step.status"
          :meta="step.file"
        >
          {{ step.title }}
        </q-plan-step>
      </q-plan-steps>
    </q-plan-content>
    <q-plan-footer>
      <q-btn outline label="Revise"></q-btn>
      <q-btn unelevated label="Approve"></q-btn>
    </q-plan-footer>
  </q-plan>
</template>
```
::

## Composition

```text
QPlan
  QPlanHeader
    QPlanIcon
    QPlanTitle
    QPlanDescription
    QPlanAction
      QPlanProgress
      QPlanTrigger
  QPlanContent
    QPlanSteps
      QPlanStep
  QPlanFooter
```

`q-plan-step` takes its position from `q-plan-steps` (via a context) rather than from a prop, so
steps produced by a `v-for` — through a component of your own — still know which one is last and
drop the connector. Pass `last` yourself only for a step rendered outside `q-plan-steps`.

## Examples

### A rail of steps

The four statuses are `pending`, `active`, `done` and `skipped`. Only one step is usually
`active`; the rail behind the finished ones is filled, which is what makes progress readable
without counting. `meta` takes the file the step touches and renders it as a small mono chip.

| Status    | Marker                        | Title           | Rail below        |
| --------- | ----------------------------- | --------------- | ----------------- |
| `pending` | hollow ring                   | muted           | empty             |
| `active`  | ring with a center dot        | foreground, medium | empty          |
| `done`    | filled circle with a check    | foreground      | filled            |
| `skipped` | dashed ring                   | muted, struck through | empty       |

### Streaming in

`is-streaming` is a plain boolean — nothing here depends on the AI SDK. With a streaming object
it is the loading flag of the stream. Fields arrive one at a time — a title before there is
anything else — which is exactly what the shimmer is for. Only the `active` step shimmers: a finished one is not still being written, and
shimmering the whole rail would say nothing at all.

::prose-show-case
<dnax-demo-plan demo="streaming"></dnax-demo-plan>

#code

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue"
import type { PlanStepStatus } from "@dnax/ui"

const steps = [
  "Make the in-range test inclusive",
  "Round the band only where it stops",
  "Square the discs against the band",
  "Regenerate the docs page",
]

const live = ref({ title: "Planning…", summary: "", steps: [] as { title: string; status: PlanStepStatus }[] })
const busy = ref(true)
let timers: ReturnType<typeof setTimeout>[] = []

const stop = () => {
  for (const id of timers) clearTimeout(id)
  timers = []
}

const replay = () => {
  stop()
  busy.value = true
  live.value = { title: "Planning…", summary: "", steps: [] }
  // … timers that add the title, then the summary, then one step per beat
}

onBeforeUnmount(stop)
onMounted(replay)
</script>

<template>
  <q-plan :is-streaming="busy">
    <q-plan-header>
      <q-plan-title>{{ live.title }}</q-plan-title>
      <q-plan-description>{{ live.summary }}</q-plan-description>
      <q-plan-action>
        <q-plan-progress></q-plan-progress>
      </q-plan-action>
    </q-plan-header>
    <q-plan-content>
      <q-plan-steps>
        <q-plan-step v-for="(step, index) in live.steps" :key="index" :status="step.status">
          {{ step.title }}
        </q-plan-step>
      </q-plan-steps>
    </q-plan-content>
  </q-plan>
  <q-btn outline size="sm" label="Replay" :disable="busy" @click="replay"></q-btn>
</template>
```
::

Only string children shimmer. `q-plan-title`, `q-plan-description` and the active `q-plan-step`
wrap text in a shimmer while `is-streaming`, and leave an element alone — an element may
already be animating, and two animations over one heading is a mess rather than an emphasis.

### Approving it

The footer is the reason this is a card. A plan the reader has to agree to needs somewhere
unambiguous for the agreement to live, separated from the steps by a rule. The actions split
the row evenly, because on a phone the answer to *shall I do this* is the most important
control on the screen and should be hit without aiming — pass `layout="end"` to pack them
against the trailing edge instead.

::prose-show-case
<dnax-demo-plan demo="approval"></dnax-demo-plan>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"
import type { PlanStepStatus } from "@dnax/ui"

const approvedSteps = ref<PlanStepStatus[]>(["done", "done", "active", "pending"])

const approve = () => {
  approvedSteps.value = approvedSteps.value.map(() => "done")
}
</script>

<template>
  <q-plan>
    <q-plan-header>
      <q-plan-title>Migrate 4 components</q-plan-title>
      <q-plan-description>Reversible. Nothing is published.</q-plan-description>
      <q-plan-action>
        <q-plan-progress></q-plan-progress>
        <q-plan-trigger></q-plan-trigger>
      </q-plan-action>
    </q-plan-header>
    <q-plan-content>
      <q-plan-steps>
        <q-plan-step :status="approvedSteps[0]">Bake the tokens</q-plan-step>
        <q-plan-step :status="approvedSteps[1]">Rewrite the primitives</q-plan-step>
        <q-plan-step :status="approvedSteps[2]">Port the 4 components</q-plan-step>
        <q-plan-step :status="approvedSteps[3]">Regenerate the docs</q-plan-step>
      </q-plan-steps>
    </q-plan-content>
    <q-plan-footer layout="end">
      <q-btn outline label="Revise"></q-btn>
      <q-btn unelevated label="Approve" @click="approve"></q-btn>
    </q-plan-footer>
  </q-plan>
</template>
```
::

## Notes

- **The rail counts itself.** `q-plan-steps` reports how many of its steps are settled, which is
  what lets `q-plan-progress` sit up in the header — above the rail — without the total being
  stated twice. `done` and `skipped` both count as settled. Pass `value` and `total` to
  `q-plan-progress` to override the count entirely.
- **The header lifts the icon and the action out of the heading column**, to the leading and
  trailing edges respectively, so neither rides down with a title that wraps to a second line.
- **The body collapses rather than unmounting** — a streaming plan is still growing while it is
  folded. Closed rows start closed unless `default-open` is set or `v-model` binds the state.
- **The footer stretches its actions** by default: each takes an equal share of the row.
  `layout="end"` gives the packed arrangement for a plan sitting inside something denser.
- **The progress count reads `2 of 4`** (or `2 sur 4` with a French config provider). It renders
  nothing while there is no rail to count — `0 of 0` would be worse than silence. The count is
  reported by `q-plan-steps` at render time, so it appears once the component is live: pass
  `value` and `total` to `q-plan-progress` when the number has to be in server-rendered HTML.

## API

<dnax-api name="QPlan"></dnax-api>

## QPlanHeader — icon, heading, action

Sorts its children into three roles: a `q-plan-icon` goes to the leading edge, a `q-plan-action`
to the trailing edge, anything else (title, description) forms the centre column. The named
slots `icon` and `action` are also accepted.

<dnax-api name="QPlanHeader"></dnax-api>

### QPlanIcon — leading badge

A badge on the header's leading edge — what kind of plan this is.

<dnax-api name="QPlanIcon"></dnax-api>

### QPlanTitle — the plan's name

Shimmers while the plan is still being written, if its content is plain text.

<dnax-api name="QPlanTitle"></dnax-api>

### QPlanDescription — the summary

A line under the title: what the plan is about. Shimmers while the plan is still being written.

<dnax-api name="QPlanDescription"></dnax-api>

### QPlanAction — trailing controls

Pinned to the header's trailing edge — the progress count, the fold trigger, a badge.

<dnax-api name="QPlanAction"></dnax-api>

### QPlanProgress — how far down the rail

Renders `2 of 4` from what `q-plan-steps` counted. Nothing when there are no steps.

<dnax-api name="QPlanProgress"></dnax-api>

### QPlanTrigger — fold the body

A button with `aria-expanded`, whose chevron turns 180° when the body is open.

<dnax-api name="QPlanTrigger"></dnax-api>

### QPlanContent — the body

The steps. Collapses without unmounting — measured height, 0 → content height.

<dnax-api name="QPlanContent"></dnax-api>

### QPlanSteps — the rail

Registers its steps (so `last` is set for you), counts the settled ones and reports the count to
the plan for `q-plan-progress`.

<dnax-api name="QPlanSteps"></dnax-api>

### QPlanStep — one step

`status` decides the marker, the title and the rail below it. `description` is a line under the
title, `meta` a small mono chip.

<dnax-api name="QPlanStep"></dnax-api>

### QPlanFooter — the approval actions

`layout="stretch"` (default) splits the row between the actions; `layout="end"` packs them
against the trailing edge.

<dnax-api name="QPlanFooter"></dnax-api>
