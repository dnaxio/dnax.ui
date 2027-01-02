---
title: Thinking
description: A dotted orb that says which kind of busy an agent is — six states, each a distinct silhouette in motion.
navigation:
  icon: lucide:circle-dot
seo:
  title: Thinking (QThinking)
  description: QThinking — a dotted orb with six motion states (working, searching, solving, listening, composing, shaping) for agent UIs.
---

**Which kind of busy** an agent is, rather than only that it is busy.

Six states, each a distinct silhouette in motion: particles running tilted orbits for work in
flight, a scan meridian sweeping a globe for a search, bands that scramble and click back for a
solve. A glance is enough to tell them apart.

Where a spinner says “wait”, this says what is being waited on.

## Usage

The six states, side by side at the same size, so the silhouettes can be compared. They are not
interchangeable decoration — the shape in motion is the message.

::prose-show-case
<dnax-demo-thinking demo="states"></dnax-demo-thinking>

#code

```vue
<script setup lang="ts">
const states = ["working", "searching", "solving", "listening", "composing", "shaping"]
</script>

<template>
  <div class="demo-thinking demo-thinking--grid">
    <div v-for="state in states" :key="state" class="demo-thinking__cell">
      <q-thinking :state="state" :size="56"></q-thinking>
      <span class="demo-thinking__cap">{{ state }}</span>
    </div>
  </div>
</template>
```
::

| State | What it says | Silhouette in motion |
| --- | --- | --- |
| `working` (default) | running a task | particles on tilted orbits, each on a faint ghost track |
| `searching` | looking something up | a scan meridian sweeping a dotted globe (a ripple in dot size) |
| `solving` | working a problem out | bands twisting in quarter turns, then replaying back to solved |
| `listening` | taking input | a waveform rolling through the latitude rings |
| `composing` | writing a reply | an undulating sash of strands on a great circle, faint shell |
| `shaping` | forming a structure | a dotted outline morphing circle → triangle → square |

### Inline in a streaming reply

At or below 32 px the orb switches to a different tuning — far fewer, proportionally much larger
dots, moving faster. It is a separate design, not the large one scaled down, because a faithful
lattice at that size is grey mush. Pair it with [`q-shimmer`](/docs/components-ai/shimmer) and the
two say the same thing in two registers.

::prose-show-case
<dnax-demo-thinking demo="inline"></dnax-demo-thinking>

#code

```vue
<div class="demo-thinking demo-thinking--inline">
  <q-thinking state="searching" :size="20"></q-thinking>
  <q-shimmer>Searching the docs…</q-shimmer>
</div>
```
::

### Sizes: two designs, not a scale

At or below 32 px the orb uses far fewer, proportionally much larger dots moving faster, because
the motion has to read at a size where the individual dots barely do. Sizes in between are scaled
from the nearer tuning; the dot radii scale sub-linearly, which is what keeps a small orb from
becoming a smudge and a large one from becoming beads.

::prose-show-case
<dnax-demo-thinking demo="sizes"></dnax-demo-thinking>

#code

```vue
<div class="demo-thinking demo-thinking--sizes">
  <q-thinking v-for="size in [20, 28, 32, 48, 64, 96, 140]" :key="size" state="searching" :size="size"></q-thinking>
</div>
```
::

### Speed and pause

`speed` multiplies the state's own tuning and can change mid-animation without the orb jumping.
`paused` holds the current frame rather than clearing it — a still orb is not an empty one.

::prose-show-case
<dnax-demo-thinking demo="controls"></dnax-demo-thinking>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const speed = ref(1)
const paused = ref(false)
</script>

<template>
  <q-thinking state="working" :size="120" :speed="speed" :paused="paused"></q-thinking>
  <q-slider v-model="speed" :min="0.2" :max="3" :step="0.1" label></q-slider>
  <q-switch v-model="paused" label="Paused"></q-switch>
</template>
```
::

## Notes

- **The geometry is honestly three-dimensional**: points on a sphere, rotated and tilted, projected
  orthographically, with depth carried by dot size and ink weight. The dots are quantised into
  eight ink levels and each level is emitted as a *single* `<path>` of circle arcs — eight animated
  props a frame whatever the dot count, and depth ordering comes free (painting faint to strong
  paints far to near).
- **Strictly monochrome**, from the foreground token, so the orb inverts with the theme and needs
  no palette of its own. Pass `color` (any CSS colour) to override the ink.
- **`role="img"` with a per-state label** out of the box (in the provider's language — “Recherche”
  in French, “Searching” in English); `accessibility-label` overrides it with something more
  specific — “Analysing the repository…” beats “Searching”.
- **Under `prefers-reduced-motion`** the orb renders one representative frame and stops, which is
  why a paused orb still shows a shape. The first frame is the same still frame, so the server
  renders a full orb too.
- **Elapsed time is accumulated rather than derived from the total**, so `speed` can change
  mid-animation without the orb jumping; a dropped frame is clamped rather than honoured.

## API

<dnax-api name="QThinking"></dnax-api>
