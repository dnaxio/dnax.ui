---
title: Task
description: One step an agent took, and what it did while it was there — status-driven glyph, shimmering title while it runs, and the detail indented behind a rule.
navigation:
  icon: lucide:square-check-big
seo:
  title: Task (QTask)
  description: QTask — one step an agent took, with pending / running / complete / error status, a collapsible detail and file chips.
---

One step an agent took, and what it did while it was there.

The **header is the step**; the **body is the detail** nobody reads unless something went wrong. Open by
default, and it stays open: unlike a reasoning trace, the steps *are* the record of what happened and
are worth scrolling back through.

`status` moves the leading glyph through `pending`, `running`, `complete` and `error`, and shimmers the
title while it runs.

The family has five components: **`<q-task>`** (the step), **`<q-task-trigger>`** (the header button),
**`<q-task-content>`** (the collapsible detail), **`<q-task-item>`** (one line of it) and
**`<q-task-file>`** (a filename chip inside a line).

## Usage

::prose-show-case
<dnax-demo-task demo="detail"></dnax-demo-task>

#code

```vue
<q-task status="complete" class="demo-task">
  <q-task-trigger title="Read 4 files"></q-task-trigger>
  <q-task-content>
    <q-task-item>
      Opened <q-task-file>calendar/index.tsx</q-task-file>
    </q-task-item>
    <q-task-item>
      Opened <q-task-file>date-picker/index.tsx</q-task-file>
    </q-task-item>
  </q-task-content>
</q-task>
```
::

## Composition

```text
QTask
  QTaskTrigger
    (glyph · title · chevron)
  QTaskContent
    QTaskItem
      QTaskFile
```

| Part | Role |
| --- | --- |
| `QTaskTrigger` | The step. Shimmers its title while the status is `running`, and folds the body away. |
| `QTaskContent` | What the step did, indented behind a rule so the lines read as belonging to the step above them. |
| `QTaskItem` | One line of that. |
| `QTaskFile` | A filename inside a line, drawn as a bordered chip — a path in the middle of a sentence is otherwise indistinguishable from the sentence. |

## Examples

### Every status

`status` is the whole state: it picks the glyph, tints the title on an error, and puts a shimmer on the
title while the step is running. `pending` is a step that has not started, `running` shimmers, `complete`
ticks, and `error` tints the title. A run of tasks in those four states is what an agent transcript looks
like partway through.

::prose-show-case
<dnax-demo-task demo="statuses"></dnax-demo-task>

#code

```vue
<div class="demo-task demo-task--stack">
  <q-task status="pending">
    <q-task-trigger title="Wait for the lockfile"></q-task-trigger>
  </q-task>
  <q-task status="running">
    <q-task-trigger title="Regenerating the docs"></q-task-trigger>
  </q-task>
  <q-task status="complete">
    <q-task-trigger title="Read the component"></q-task-trigger>
  </q-task>
  <q-task status="error">
    <q-task-trigger title="Failed to run pnpm lint"></q-task-trigger>
  </q-task>
</div>
```
::

| Status | Glyph | Title |
| --- | --- | --- |
| `pending` | hollow circle | muted, dimmed |
| `running` | magnifier | shimmer sweep |
| `complete` (default) | checked circle, positive tint | muted |
| `error` | alert triangle, negative tint | negative tint |

### A glyph for the file's kind

`icon` on a `q-task-file` sits before the name, which is what makes a long list of paths scannable by
kind rather than by reading each one.

::prose-show-case
<dnax-demo-task demo="file-icon"></dnax-demo-task>

#code

```vue
<q-task status="complete" class="demo-task">
  <q-task-trigger title="Edited 2 files"></q-task-trigger>
  <q-task-content>
    <q-task-item>
      Wrote
      <q-task-file icon="lucide:file-code">theme.css</q-task-file>
    </q-task-item>
    <q-task-item>
      Wrote
      <q-task-file icon="lucide:file-text">README.md</q-task-file>
    </q-task-item>
  </q-task-content>
</q-task>
```
::

### While it runs

Only the `running` title comes through `q-shimmer`: the status is the single source of the state, so the
shimmer stops the moment the step completes, without swapping components.

::prose-show-case
<dnax-demo-task demo="live"></dnax-demo-task>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"
import type { TaskStatus } from "@dnax/ui"

const liveStatus = ref<TaskStatus>("pending")
</script>

<template>
  <q-task :status="liveStatus">
    <q-task-trigger
      :title="liveStatus === 'pending' ? 'Search the codebase' : liveStatus === 'running' ? 'Searching the codebase' : 'Searched the codebase'"
    ></q-task-trigger>
    <q-task-content>
      <q-task-item>
        Read <q-task-file>calendar/index.tsx</q-task-file>
      </q-task-item>
    </q-task-content>
  </q-task>
</template>
```
::

### From an AI SDK tool part

A task maps directly onto a tool-call part: `part.type` is `tool-<name>` and `part.state` runs
`input-streaming` → `input-available` → `output-available` or `output-error`. The library exposes the
mapping (`taskStatusFromPartState`, `taskToolName`) so you do not have to write the table again:

```vue
<script setup lang="ts">
import { taskStatusFromPartState, taskToolName } from "@dnax/ui"
</script>

<template>
  <q-task
    v-for="(part, i) in parts.filter((p) => p.type.startsWith('tool-'))"
    :key="i"
    :status="taskStatusFromPartState(part.state)"
  >
    <q-task-trigger :title="taskToolName(part.type)"></q-task-trigger>
    <q-task-content>
      <q-task-item>{{ JSON.stringify(part.input) }}</q-task-item>
    </q-task-content>
  </q-task>
</template>
```

## Notes

- **It stays open.** A reasoning trace folds itself away because it stops being interesting once the
  answer starts; a task does not, because the steps are the record. Pass `default-open="false"` for a
  step whose detail is noise — a pending one, usually.
- **The body is indented behind a rule, not merely padded.** The rule is what says the lines belong to
  the step above them rather than being the next few steps, which matters the moment there is more than
  one task in a row.
- **`QTaskFile` is bordered on purpose.** A path in the middle of a sentence set only in monospace still
  reads as part of the sentence, and the paths are the part of a task line anyone actually scans for.
- **Nothing here depends on the AI SDK.** `status` is a string union that happens to line up with a tool
  part's state.
- **Icons are Iconify names** (`icon="lucide:file-code"`): `icon` on `q-task-trigger` overrides the glyph
  derived from the status when the default does not fit.

## API

<dnax-api name="QTask"></dnax-api>

### QTaskTrigger — the step

A real `<button>` with `aria-expanded`; the chevron turns 180° when the body is open. `title` is the
label, `icon` (Iconify name) replaces the status glyph, and the default slot replaces the whole row when
you need something custom.

<dnax-api name="QTaskTrigger"></dnax-api>

### QTaskContent — the detail

Collapses without unmounting (measured height, 0 → content height) and hands back to `height: auto` at
the end of the transition, so lines arriving while the step runs keep fitting.

<dnax-api name="QTaskContent"></dnax-api>

### QTaskItem — one line

One line of what the step did; wraps with its `q-task-file` chips inline.

<dnax-api name="QTaskItem"></dnax-api>

### QTaskFile — a filename chip

A bordered monospace chip inside a line; `icon` (Iconify name) sits before the name.

<dnax-api name="QTaskFile"></dnax-api>
