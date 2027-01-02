---
title: Trace
description: The building block for reasoning, tool calls, sources and more — one row shape (icon, title, description, status) that expands, links out or opens a dialog.
navigation:
  icon: lucide:list-tree
seo:
  title: Trace (QTrace)
  description: QTrace — lines of agent work (icon, title, description) with running, error and pending states, and collapsible detail.
---

A trace is a list of lines. Each line has an icon, a title, and an optional description and
status. A line can expand to show more detail, link to a page, or open a dialog or sheet.

Every line has the same shape, so reasoning, tool calls, sources and todo lists built from
`q-trace` look and behave the same. The family has eight components: **`<q-trace>`** (the
list), **`<q-trace-line>`** (one row), **`<q-trace-icon>`**, **`<q-trace-title>`**,
**`<q-trace-description>`**, and the collapsible trio **`<q-trace-collapsible>`**,
**`<q-trace-collapsible-trigger>`**, **`<q-trace-collapsible-content>`**.

Use `q-trace` for the steps an agent takes — calling a tool, running a command, editing a
file. Use [`q-bubble`](/docs/components-ai/bubble) for its reply, and
[`q-trace-queue`](/docs/components-ai/queue) for the agent's todo list.

## Lines

`<q-trace-line>` is a `span`: an icon and a title. It is not a button and not a tab stop —
wrap it in a trigger or a link to make it do something.

::prose-show-case
<dnax-demo-trace demo="basic"></dnax-demo-trace>

#code

```vue
<q-trace class="demo-trace">
  <q-trace-line>
    <q-trace-icon>
      <q-icon name="lucide:search" />
    </q-trace-icon>
    <q-trace-title>Searched for minimumReleaseAge</q-trace-title>
  </q-trace-line>
  <q-trace-line>
    <q-trace-icon>
      <q-icon name="lucide:file-text" />
    </q-trace-icon>
    <q-trace-title>Read pnpm-workspace.yaml</q-trace-title>
  </q-trace-line>
  <q-trace-line>
    <q-trace-icon>
      <q-icon name="lucide:terminal" />
    </q-trace-icon>
    <q-trace-title>Ran pnpm install</q-trace-title>
  </q-trace-line>
</q-trace>
```
::

### Status

Set `status` on a line when a step is running, has failed or has not started yet.

::prose-show-case
<dnax-demo-trace demo="status"></dnax-demo-trace>

#code

```vue
<q-trace class="demo-trace">
  <q-trace-line>
    <q-trace-icon>
      <q-icon name="lucide:circle-check" />
    </q-trace-icon>
    <q-trace-title>Ran pnpm install</q-trace-title>
  </q-trace-line>
  <q-trace-line status="error">
    <q-trace-icon>
      <q-icon name="lucide:circle-alert" />
    </q-trace-icon>
    <q-trace-title>Failed to run pnpm lint</q-trace-title>
  </q-trace-line>
  <q-trace-line status="running">
    <q-trace-icon>
      <q-icon name="lucide:loader-circle" />
    </q-trace-icon>
    <q-trace-title>Running pnpm build</q-trace-title>
  </q-trace-line>
  <q-trace-line status="pending">
    <q-trace-icon>
      <q-icon name="lucide:circle" />
    </q-trace-icon>
    <q-trace-title>Run pnpm test</q-trace-title>
  </q-trace-line>
</q-trace>
```
::

| Status    | Use for                                                              |
| --------- | -------------------------------------------------------------------- |
| none      | Work that is done: “Ran pnpm install”.                              |
| `error`   | Work that failed — the title says so: “Failed to run pnpm lint”.    |
| `running` | Work in progress — present tense: “Running pnpm build”. The title shimmers. |
| `pending` | Work that has not started, such as a plan step: “Run pnpm test”.    |

The shimmer is a CSS text sweep and is turned off under `prefers-reduced-motion`.

### Description

Put secondary text such as a diff stat, a duration or a count in a `q-trace-description`
after the title. It does not truncate.

::prose-show-case
<dnax-demo-trace demo="description"></dnax-demo-trace>

#code

```vue
<q-trace class="demo-trace">
  <q-trace-line>
    <q-trace-icon>
      <q-icon name="lucide:file-pen" />
    </q-trace-icon>
    <q-trace-title>Edited components/settings/notification-preferences-form.tsx</q-trace-title>
    <q-trace-description class="demo-trace-mono">+48 −12</q-trace-description>
  </q-trace-line>
  <q-trace-line>
    <q-trace-icon>
      <q-icon name="lucide:terminal" />
    </q-trace-icon>
    <q-trace-title>Ran pnpm test</q-trace-title>
    <q-trace-description>14s</q-trace-description>
  </q-trace-line>
  <q-trace-line>
    <q-trace-icon>
      <q-icon name="lucide:search" />
    </q-trace-icon>
    <q-trace-title>Searched for useChat</q-trace-title>
    <q-trace-description>8 results</q-trace-description>
  </q-trace-line>
</q-trace>
```
::

## QTrace — the list

The root of a trace. It stacks its lines in a column and also styles any trigger or link
that wraps a `q-trace-line` — the wrapper takes the width of its content, gets a pointer
cursor and brightens the line on hover or keyboard focus.

::prose-show-case
<dnax-demo-trace demo="link"></dnax-demo-trace>

#code

```vue
<q-trace class="demo-trace">
  <a href="#link" @click.prevent>
    <q-trace-line>
      <q-trace-icon>
        <q-icon name="lucide:file-text" />
      </q-trace-icon>
      <q-trace-title>Read apps/v4/lib/docs.ts</q-trace-title>
      <q-trace-icon>
        <q-icon name="lucide:chevron-right" />
      </q-trace-icon>
    </q-trace-line>
  </a>
  <a href="https://pnpm.io/cli/install" target="_blank" rel="noreferrer">
    <q-trace-line>
      <q-trace-icon>
        <q-icon name="lucide:globe" />
      </q-trace-icon>
      <q-trace-title>
        pnpm install | pnpm.io
        <span class="demo-sr-only"> (opens in a new tab)</span>
      </q-trace-title>
      <q-trace-icon>
        <q-icon name="lucide:arrow-up-right" />
      </q-trace-icon>
    </q-trace-line>
  </a>
</q-trace>
```
::

A second `q-trace-icon` after the title is the indicator: the chevron of a link, the
arrow-up-right of a new tab. For a new tab, keep the `sr-only` “(opens in a new tab)”.

### API

<dnax-api name="QTrace"></dnax-api>

## QTraceLine — one row

An icon (`q-trace-icon`), a title (`q-trace-title`), an optional `q-trace-description` and
an optional trailing `q-trace-icon`. `status` drives the visual state (`running`, `error`,
`pending`).

### API

<dnax-api name="QTraceLine"></dnax-api>

## QTraceIcon — decorative slot

Hidden from assistive tech (`aria-hidden`). Before the title it names the action; after
it, it is the indicator. The slot holds a `<q-icon>` or a raw `<svg>` — the slot
normalises it to 16 px.

### API

<dnax-api name="QTraceIcon"></dnax-api>

## QTraceTitle — one line of text

One sentence on one line. It truncates with an ellipsis and shimmers while its line is
`running`.

### API

<dnax-api name="QTraceTitle"></dnax-api>

## QTraceDescription — secondary text

Secondary text after the title, such as a count or a duration. It does not truncate and
keeps tabular figures.

### API

<dnax-api name="QTraceDescription"></dnax-api>

## QTraceCollapsible — a row that expands

Wrap the line in the trigger and put the detail in the content. Rows start closed unless
`default-open` is set or the state is bound with `v-model`.

::prose-show-case
<dnax-demo-trace demo="collapsible"></dnax-demo-trace>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const openOutput = ref(true)
const openReasoning = ref(false)
const nodeOutput = "$ node --version\nv24.18.0"
</script>

<template>
  <q-trace class="demo-trace">
    <q-trace-collapsible v-model="openOutput">
      <q-trace-collapsible-trigger>
        <q-trace-line>
          <q-trace-icon>
            <q-icon name="lucide:terminal" />
          </q-trace-icon>
          <q-trace-title>Ran node --version</q-trace-title>
        </q-trace-line>
      </q-trace-collapsible-trigger>
      <q-trace-collapsible-content>
        <pre class="demo-trace-pre">{{ nodeOutput }}</pre>
      </q-trace-collapsible-content>
    </q-trace-collapsible>

    <q-trace-collapsible v-model="openReasoning">
      <q-trace-collapsible-trigger>
        <q-trace-line>
          <q-trace-icon>
            <q-icon name="lucide:brain" />
          </q-trace-icon>
          <q-trace-title>Reasoning</q-trace-title>
        </q-trace-line>
      </q-trace-collapsible-trigger>
      <q-trace-collapsible-content>
        The lockfile disagrees with package.json — check what the last commit changed, then
        reproduce the install.
      </q-trace-collapsible-content>
    </q-trace-collapsible>

    <q-trace-collapsible default-open>
      <q-trace-collapsible-trigger>
        <q-trace-line>
          <q-trace-icon>
            <q-icon name="lucide:list-tree" />
          </q-trace-icon>
          <q-trace-title>Steps (uncontrolled, open by default)</q-trace-title>
        </q-trace-line>
      </q-trace-collapsible-trigger>
      <q-trace-collapsible-content>
        <q-trace>
          <q-trace-line>
            <q-trace-icon>
              <q-icon name="lucide:circle" />
            </q-trace-icon>
            <q-trace-title>Update pnpm-lock.yaml</q-trace-title>
          </q-trace-line>
        </q-trace>
      </q-trace-collapsible-content>
    </q-trace-collapsible>
  </q-trace>
</template>
```
::

To open a row while it streams and let the reader's click win, bind the state and seed it
with the running flag:

```vue
<script setup lang="ts">
import { ref } from "vue"

const open = ref<boolean>()
</script>

<template>
  <q-trace-collapsible :model-value="open ?? running" @update:model-value="open = $event">
    <q-trace-collapsible-trigger>
      <q-trace-line :status="running ? 'running' : undefined">
        <q-trace-icon>
          <q-icon name="lucide:brain" />
        </q-trace-icon>
        <q-trace-title>Thinking</q-trace-title>
      </q-trace-line>
    </q-trace-collapsible-trigger>
    <q-trace-collapsible-content>{{ text }}</q-trace-collapsible-content>
  </q-trace-collapsible>
</template>
```

### API

<dnax-api name="QTraceCollapsible"></dnax-api>

## QTraceCollapsibleTrigger — the button

A real `<button>`: it owns `aria-expanded` and `aria-controls`, and adds a chevron after
the line that rotates 90° when the row is open (`expand-icon` overrides the chevron).

### API

<dnax-api name="QTraceCollapsibleTrigger"></dnax-api>

## QTraceCollapsibleContent — the detail

The detail of a row that expands: a vertical rule on the left, aligned under the line's
icon, and a measured height animation (0 → content height) — no `v-if`, the content stays
mounted.

### API

<dnax-api name="QTraceCollapsibleContent"></dnax-api>
