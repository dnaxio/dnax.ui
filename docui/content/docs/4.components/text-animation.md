---
title: Text Animation
description: Five ways a piece of text or a number arrives — typed, rotated, counted, rolled, or scrolled past on a scale.
navigation:
  icon: lucide:type
seo:
  title: Text Animation (QTextAnimation)
  description: QTextAnimation — typed, rotated, counted, rolled and scrolled text with one shared configuration.
---

**Five ways a piece of text or a number arrives**: typed, rotated, counted, rolled, or scrolled
past on a scale.

They are one family because they share every prop that says *how*. Put `duration`, `delay`, `loop`
or `enabled` on the root (`<q-text-animation>`) and they become the defaults for everything inside
it, so a headline with three of these in it is configured once rather than three times. Each part
also works on its own, with no root at all.

| Part | What it does |
| --- | --- |
| `<q-text-animation-typing>` | a string arriving one character at a time, optional caret, arrays cycle |
| `<q-text-animation-rotating>` | one phrase replaced by the next, up and out / in from below |
| `<q-text-animation-counting>` | a number counting up to itself, `Intl.NumberFormat` options |
| `<q-text-animation-sliding>` | an odometer — every digit is a column of ten and rolls to its value |
| `<q-text-animation-scrolling>` | a column of values scrolling past a window, landing on one |

There is also a directive for static content: [`v-text-animation`](/docs/directives/text-animation).

## Typing

`text` is a string or an array. An array is typed, held for `hold`, erased and replaced by the next —
the shape a rotating headline wants. `loop` sends it back to the first; `caret` draws a blinking
caret after the text, **nested inside the text** so it lands wherever the typing has got to, on
whichever line that is.

::prose-show-case
<dnax-demo-text-animation demo="typed"></dnax-demo-text-animation>

#code

```vue
<q-text-animation-typing
  text="Everything ships with its accessibility wiring already done."
  :duration="40"
  caret
  class="demo-ta--lg"
></q-text-animation-typing>
```
::

It reserves no space: a line that grows as it types pushes what is under it down on every keystroke.
Give the container a height, or type into a block that has one already.

### A cycle of phrases

::prose-show-case
<dnax-demo-text-animation demo="cycle"></dnax-demo-text-animation>

#code

```vue
<q-text-animation-typing
  :text="['fast by default', 'native where it counts', 'yours to change']"
  caret
  loop
></q-text-animation-typing>
```
::

## Rotating

One word rotating in a sentence. The box is as tall (and as wide) as the **longest** phrase rather
than as the current one — every phrase is laid out in the same grid cell and all but one is hidden,
so the line around it does not jump each time the words change.

::prose-show-case
<dnax-demo-text-animation demo="rotating"></dnax-demo-text-animation>

#code

```vue
<div class="demo-ta demo-ta--row">
  <span class="demo-ta--xl">Built for</span>
  <q-text-animation-rotating :text="['Expo', 'React Native', 'you']" :duration="1800" class="demo-ta--xl"></q-text-animation-rotating>
</div>
```
::

## Counting

`format-options` is passed straight to `Intl.NumberFormat`, so a currency, a percentage or grouped
thousands cost a prop rather than a helper. On an engine whose `Intl` cannot do it, the number falls
back to a plain fixed-point string instead of throwing.

::prose-show-case
<dnax-demo-text-animation demo="counting"></dnax-demo-text-animation>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const countA = ref(2048)
const countB = ref(0.994)
</script>

<template>
  <div class="demo-ta demo-ta--col">
    <q-text-animation-counting :value="countA" class="demo-ta--xl"></q-text-animation-counting>
    <q-text-animation-counting
      :value="countB"
      :decimals="1"
      :format-options="{ style: 'percent', maximumFractionDigits: 1 }"
    ></q-text-animation-counting>
  </div>
</template>
```
::

The value runs on `requestAnimationFrame` and only the **rounded** number is written to the DOM, so
a whole number costs a couple of dozen writes over the run rather than sixty a second.

## Sliding — an odometer

`sliding` animates whenever the value it is handed changes, so it is driven by state rather than by
a timer. Each digit is its own column of ten and rolls only if it has to — add 137 to 1,024 and the
hundreds column travels while the thousands sits still, which is the whole reason it reads as a
counter rather than as a number being replaced.

::prose-show-case
<dnax-demo-text-animation demo="odometer"></dnax-demo-text-animation>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const total = ref(1024)
</script>

<template>
  <div class="demo-ta demo-ta--col">
    <q-text-animation-sliding :value="total" thousand-separator="," class="demo-ta--xl"></q-text-animation-sliding>
    <q-btn outline size="sm" :label="`+137 (${total})`" @click="total += 137"></q-btn>
  </div>
</template>
```
::

### A price that rolls when the plan changes

The currency mark and the unit sit beside it as ordinary text, because neither of them is rolling.

::prose-show-case
<dnax-demo-text-animation demo="price"></dnax-demo-text-animation>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const price = ref(24.99)
</script>

<template>
  <div class="demo-ta demo-ta--row">
    <span class="demo-ta--xl">$</span>
    <q-text-animation-sliding :value="price" :decimals="2" class="demo-ta--xl"></q-text-animation-sliding>
    <span class="demo-ta__unit">/month</span>
  </div>
</template>
```
::

`pad-start` pads the whole part with leading zeroes, `thousand-separator` groups every three digits,
`decimal-separator` changes the decimal mark. Every digit column is drawn in `tabular-nums`, so a
rolling number never changes width and never shoves what is beside it.

## Scrolling — a value picked from a scale

`scrolling` is for a number chosen from a range rather than one that simply changed: the values
either side of the window are the range. `highlight` puts a band behind the one it lands on.

The edges fade into whatever is behind them, and that has to be said out loud: the fade is painted,
not masked, so it is only the right colour if it is given the right colour. `fade-color` defaults to
`--background`; inside a card pass `--card`, and on a surface that is not one flat colour pass
`false` and turn it off.

::prose-show-case
<dnax-demo-text-animation demo="scrolling"></dnax-demo-text-animation>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const target = ref(120)
</script>

<template>
  <div class="demo-ta demo-ta--col">
    <q-text-animation-scrolling
      :value="target"
      :step="15"
      highlight
      class="demo-ta--xl demo-ta--window"
    ></q-text-animation-scrolling>
    <q-btn outline size="sm" :label="`Cible : ${target}`" @click="target = target === 120 ? 45 : 120"></q-btn>
  </div>
</template>
```
::

## Sharing one configuration

Two counters under one root, so the timing is written once. A part that wants something else says so
itself and wins (`:duration` on the part overrides the root).

::prose-show-case
<dnax-demo-text-animation demo="shared"></dnax-demo-text-animation>

#code

```vue
<q-text-animation :duration="900" :delay="200" class="demo-ta--gap">
  <q-text-animation-counting :value="48" class="demo-ta--xl"></q-text-animation-counting>
  <span class="demo-ta--xl">of</span>
  <q-text-animation-counting :value="60" class="demo-ta--xl"></q-text-animation-counting>
</q-text-animation>
```
::

## Notes

- **What a screen reader gets**: the final value, not the animation. A counter is labelled with the
  number it is heading for, a sliding column with the whole number rather than four columns of ten
  digits each, and a rotating phrase list announces only the phrase on screen. The caret is hidden
  outright.
- **Reduced motion**: every part draws its finished state immediately and nothing loops.
  `enabled="false"` does the same on demand — useful for a screenshot, or for a list where the same
  effect on forty rows would be a fairground rather than an accent.
- **The digits never move sideways**: every numeric part uses `tabular-nums`.

## API

<dnax-api name="QTextAnimation"></dnax-api>

### QTextAnimationTyping — a string arriving

`text` (string or array), `duration` (ms per keystroke), `delay`, `hold` (ms a finished string
stays before being erased — 1400), `loop`, `caret`, `caret-class`, `enabled`. Emits `done` once the
last string has finished being typed.

<dnax-api name="QTextAnimationTyping"></dnax-api>

### QTextAnimationRotating — phrases cycling

`text` (string or array), `duration` (how long each phrase holds — 2200 ms), `delay`, `enabled`.

<dnax-api name="QTextAnimationRotating"></dnax-api>

### QTextAnimationCounting — a number counting up

`value`, `from` (0), `duration` (1200), `delay`, `decimals` (0), `format-options`, `enabled`.

<dnax-api name="QTextAnimationCounting"></dnax-api>

### QTextAnimationSliding — the odometer

`value`, `decimals`, `pad-start`, `thousand-separator`, `decimal-separator`, `text-class`, `delay`,
`duration` (900), `enabled`.

<dnax-api name="QTextAnimationSliding"></dnax-api>

### QTextAnimationScrolling — the scale

`value`, `step` (1), `around` (2), `duration` (1400), `delay`, `format-options`, `text-class`,
`highlight`, `highlight-class`, `fade-color` (`--background`), `enabled`.

<dnax-api name="QTextAnimationScrolling"></dnax-api>
