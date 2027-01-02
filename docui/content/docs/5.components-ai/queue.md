---
title: Queue
description: The agent's todo list, split into what is left and what is done — built on Trace, with a running step and collapsible descriptions.
navigation:
  icon: lucide:list-todo
seo:
  title: Queue (QTraceQueue)
  description: QTraceQueue — the agent's todo list as two Trace sections, to do and completed.
---

Queue is the agent's todo list. Todos sit in two sections, **To do** and **Completed**, and
the icon on each todo shows its status. The agent updates the list as it works, so a todo
moves from one section to the other when it is done.

`<q-trace-queue>` is built with [`<q-trace>`](/docs/components-ai/trace) — a collapsible
section per group, and one line per todo. You bring the data; the component derives the
sections, the icons and the running state.

## Queue

Pass the todos and whether the agent is still working. A todo with a `description`
becomes a collapsible row; a todo without one stays a single line.

::prose-show-case
<dnax-demo-queue demo="queue"></dnax-demo-queue>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"
import type { TraceTodo } from "@dnax/ui"

const todos = ref<TraceTodo[]>([
  {
    content: "Fix the focus ring on the select trigger",
    status: "in_progress",
    description: "It is clipped by overflow-hidden on the field.",
  },
  { content: "Update the registry snapshots", status: "pending" },
  { content: "Add tests for the combobox", status: "pending", description: "Typing, clearing and keyboard selection." },
  { content: "Add a changeset", status: "completed" },
])
</script>

<template>
  <q-trace-queue :todos="todos" />
</template>
```
::

## Streaming

`streaming` is the flag that says the agent is still working: only then does the todo in
progress get `status="running"` and a shimmering title. When the agent stops, the title
turns back to a normal line — pass `false` (or drop the prop) rather than leaving it
running forever.

::prose-show-case
<dnax-demo-queue demo="streaming"></dnax-demo-queue>

#code

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue"
import type { TraceTodo } from "@dnax/ui"

const steps = [
  "Add a dark variant to the theme tokens",
  "Read the theme from a cookie",
  "Add a toggle to the settings page",
  "Check contrast on the charts",
]

const live = ref<TraceTodo[]>([])
const busy = ref(false)
let timers: ReturnType<typeof setTimeout>[] = []

const stop = () => {
  for (const id of timers) clearTimeout(id)
  timers = []
}

const replay = () => {
  stop()
  busy.value = true
  live.value = steps.map((content) => ({ content, status: "pending" as const }))
  steps.forEach((_, index) => {
    timers.push(
      setTimeout(() => {
        live.value = live.value.map((todo, i) => ({
          ...todo,
          status: i < index ? "completed" : i === index ? "in_progress" : "pending",
        }))
      }, index * 900),
    )
  })
  timers.push(
    setTimeout(() => {
      live.value = live.value.map((todo) => ({ ...todo, status: "completed" as const }))
      busy.value = false
    }, steps.length * 900),
  )
}

onBeforeUnmount(stop)
onMounted(replay)
</script>

<template>
  <q-trace-queue v-if="live.length" :todos="live" :streaming="busy" />
  <q-btn label="Replay" :disable="busy" @click="replay" />
</template>
```
::

## Statuses and icons

| Todo status   | Section   | Icon                | Line status                      |
| ------------- | --------- | ------------------- | -------------------------------- |
| `pending`     | To do     | `lucide:circle`     | none                             |
| `in_progress` | To do     | `lucide:circle-dot` | `running` while streaming        |
| `completed`   | Completed | `lucide:circle-check` | none                           |

The section headers use `lucide:list-todo` (to do) and `lucide:list-checks` (completed).
An empty section is not rendered at all.

## Labels

The two headers default to the language of the config provider — `« {n} à faire »` /
`« {n} terminé »` in French, `{n} to do` / `{n} completed` in English. `{n}` is replaced
by the number of todos in the section, and the French past participle agrees with a plural
count. Override them one by one with `texts`:

```vue
<q-trace-queue
  :todos="todos"
  :texts="{ pending: '{n} restantes', completed: '{n} faites' }"
/>
```

## Composing your own

`q-trace-queue` is only a composition. For a custom list — a plan, a list of sources, a
set of test results — build the same shape with the Trace parts directly:

```vue
<q-trace>
  <q-trace-collapsible default-open>
    <q-trace-collapsible-trigger>
      <q-trace-line>
        <q-trace-icon>
          <q-icon name="lucide:list-todo" />
        </q-trace-icon>
        <q-trace-title>2 to do</q-trace-title>
      </q-trace-line>
    </q-trace-collapsible-trigger>
    <q-trace-collapsible-content>
      <q-trace>
        <q-trace-line>
          <q-trace-icon>
            <q-icon name="lucide:circle" />
          </q-trace-icon>
          <q-trace-title>Update the registry snapshots</q-trace-title>
        </q-trace-line>
        <q-trace-line>
          <q-trace-icon>
            <q-icon name="lucide:circle" />
          </q-trace-icon>
          <q-trace-title>Add tests for the combobox</q-trace-title>
        </q-trace-line>
      </q-trace>
    </q-trace-collapsible-content>
  </q-trace-collapsible>
  <q-trace-collapsible default-open>
    <q-trace-collapsible-trigger>
      <q-trace-line>
        <q-trace-icon>
          <q-icon name="lucide:list-checks" />
        </q-trace-icon>
        <q-trace-title>1 completed</q-trace-title>
      </q-trace-line>
    </q-trace-collapsible-trigger>
    <q-trace-collapsible-content>
      <q-trace>
        <q-trace-line>
          <q-trace-icon>
            <q-icon name="lucide:circle-check" />
          </q-trace-icon>
          <q-trace-title>Add a changeset</q-trace-title>
        </q-trace-line>
      </q-trace>
    </q-trace-collapsible-content>
  </q-trace-collapsible>
</q-trace>
```

## API

<dnax-api name="QTraceQueue"></dnax-api>
