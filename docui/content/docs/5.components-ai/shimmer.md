---
title: Shimmer
description: A highlight that sweeps through text and content — for loading, thinking and streaming states.
navigation:
  icon: lucide:sparkles
seo:
  title: Shimmer (QShimmer)
  description: QShimmer — an animated highlight sweeping through text and content, for thinking and streaming states.
---

A highlight that sweeps **through** content rather than over it. The content is used as a mask
and a gradient band is swept behind it, so the highlight is clipped to the shapes — the letters
catch the light rather than sitting under a passing overlay.

**`<q-shimmer>`** wraps a line of text (`as="text"`, the default) or an arbitrary subtree
(`as="view"`). For a placeholder where there is no content yet, use
[`<q-skeleton>`](/docs/components/skeleton) instead.

## Usage

::prose-show-case
<dnax-demo-shimmer demo="thinking"></dnax-demo-shimmer>

#code

```vue
<q-shimmer>Thinking…</q-shimmer>
<q-shimmer :duration="1400" class="demo-shimmer--lg">Generating response…</q-shimmer>
```
::

The default. The sweep is clipped to the glyphs, so the letters catch the light instead of
sitting under a passing band.

## Masking a subtree

`as="view"` masks the sweep to whatever you pass instead of to a string.

::prose-show-case
<dnax-demo-shimmer demo="view"></dnax-demo-shimmer>

#code

```vue
<q-shimmer as="view" class="demo-shimmer demo-shimmer--view">
  <q-skeleton type="rect" animation="none" width="75%" height="16px"></q-skeleton>
  <q-skeleton type="rect" animation="none" width="100%" height="16px"></q-skeleton>
  <q-skeleton type="rect" animation="none" width="50%" height="16px"></q-skeleton>
</q-shimmer>
```
::

On the web the band is an overlay whose `backdrop-filter` lifts whatever is opaque beneath it —
the children keep their own colours and the empty gaps stay untouched. Give the skeletons
`animation="none"` so their own wave does not compete with the sweep.

## Tuning the sweep

::prose-show-case
<dnax-demo-shimmer demo="tuning"></dnax-demo-shimmer>

#code

```vue
<!-- Reverses on each pass instead of restarting from the left. -->
<q-shimmer mode="ping-pong" :duration="1600">Ping-pong</q-shimmer>
<!-- Right to left. -->
<q-shimmer reverse>Reversed</q-shimmer>
<!-- A wider, slower band. -->
<q-shimmer :spread="4" :duration="2600">Slow and broad</q-shimmer>
<!-- One pass, then stop. -->
<q-shimmer once>Sweeps once</q-shimmer>
```
::

| Option    | What it does                                                          |
| --------- | ---------------------------------------------------------------------- |
| `duration` | Milliseconds for one sweep — default `2000`                          |
| `spread`   | Width of the band, as a multiple of the content width — default `2`  |
| `mode`     | `loop` restarts from the leading edge; `ping-pong` reverses each pass |
| `once`     | Sweep once instead of repeating                                        |
| `reverse`  | Sweep from the other side                                              |

## Custom colours

Both default to theme tokens (`--muted-foreground` at rest, `--foreground` at the centre of the
sweep), so you only need these on a surface the tokens do not suit.

::prose-show-case
<dnax-demo-shimmer demo="colors"></dnax-demo-shimmer>

#code

```vue
<div class="demo-shimmer--dark">
  <q-shimmer base-color="#a1a1aa" shimmer-color="#ffffff">Neutral on dark</q-shimmer>
</div>
```
::

The same two colours can be set from CSS with `--q-shimmer-base` and `--q-shimmer-hi`.

## Turning it off

Renders the content statically in the base colour — useful for stopping the sweep the moment a
stream finishes, without swapping components.

::prose-show-case
<dnax-demo-shimmer demo="off"></dnax-demo-shimmer>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const isStreaming = ref(true)
const status = ref("Generating response…")
</script>

<template>
  <q-shimmer :enabled="isStreaming">{{ status }}</q-shimmer>
  <q-btn
    outline
    size="sm"
    :label="isStreaming ? 'Finish the stream' : 'Stream again'"
    @click="isStreaming = !isStreaming"
  ></q-btn>
</template>
```
::

## Notes

- **The sweep never shows a piece of band at rest.** The background image is `(2 + spread)` times
  the content width, so at the start and at the end of a pass the band is entirely out of frame:
  the content shows the base colour, and `once` lands on a clean stop.
- **It stops when the OS reduce-motion setting is on, and when `enabled` is `false`** — in both
  cases the content renders statically in the base colour.
- **`as="text"` clips to the glyphs** with `background-clip: text`; the highlight therefore
  follows the letters, not a box around the line.
- **Nothing depends on the AI SDK**: `enabled` is a plain boolean — usually the loading flag of
  your stream.
- `class` styles the root (there is no separate text class: in `text` mode the root *is* the
  text).

## API

<dnax-api name="QShimmer"></dnax-api>
