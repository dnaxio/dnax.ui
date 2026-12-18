---
title: PKI
description: A metric card — one number, what it is doing, and the shape it made getting there, with a trend coloured by meaning and a sparkline.
navigation:
  icon: lucide:chart-line
seo:
  title: PKI (QPki)
  description: QPki — a metric card with a quiet title, a loud value, a trend (text or badge) coloured by meaning, a sparkline and a target bar; QPkiGroup lays several out with rules between them.
---

A metric card is not a chart with a caption: **the number is the message and the chart is
the footnote**. So the parts are sized around it — a title that stays quiet, a value that
does not, a trend that says which way and by how much, and a sparkline small enough to
admit nobody reads values off it.

**`<q-pki>`** takes the whole metric in props: `title`, `value`, `trend` (a signed
percentage), optional `icon`, `data` (sparkline series), `progress`, `footer`. The trend
takes a **number**, not a written string, so the component decides the direction and the
colour — a minus sign and a red can never fall out of step at the call site.

```vue
<q-pki
  title="Total Revenue"
  :value="317904"
  :trend="7.8"
  trend-caption="last 30d"
  :data="revenue"
  layout="inline"
/>
```

## Several metrics as one panel

`<q-pki-group orientation="vertical">` stacks cards and draws a rule **between** them
(never after the last one). Set `surface` off on each card — the panel is the surface.

::prose-show-case
<dnax-demo-pki demo="overview"></dnax-demo-pki>

#code

```vue
<script setup lang="ts">
const revenue = [240, 248, 241, 255, 262, 258, 270, 281, 276, 290, 298, 294, 305, 318]
const bounces = [48, 46, 47, 45, 44, 45, 43, 42, 43, 41, 40, 41, 39, 38]
const customers = [210, 224, 218, 240, 232, 251, 262, 255, 270, 284, 279, 292, 301, 318]
</script>

<template>
  <div class="panel">
    <div class="panel-head">
      <span>Overview</span>
      <span>Last 30 days</span>
    </div>

    <q-pki-group orientation="vertical">
      <q-pki
        :surface="false"
        title="Total Revenue"
        value="$317,904"
        :trend="7.8"
        trend-caption="last 30d"
        :data="revenue"
        layout="inline"
      />
      <q-pki
        :surface="false"
        title="Bounce Rate"
        value="37.6%"
        :trend="-8.4"
        trend-caption="vs last 7d"
        good-direction="down"
        :data="bounces"
        layout="inline"
      />
      <q-pki
        :surface="false"
        title="New Customers"
        value="2,867"
        :trend="4.2"
        trend-caption="this week"
        :data="customers"
        layout="inline"
      />
    </q-pki-group>
  </div>
</template>
```
::

## Inline sparkline

`layout="inline"` puts the sparkline in a **fixed 128px column** beside the number (the
title/value/trend block takes the rest), so charts line up down a column of cards whatever
the labels' length. Without it the sparkline sits under everything, full width — the
footnote under the message. `filled` washes the area under the line with the same colour.

::prose-show-case
<dnax-demo-pki demo="inline"></dnax-demo-pki>

#code

```vue
<template>
  <q-pki
    title="Total revenue"
    value="$317,904"
    :trend="7.8"
    :data="revenue"
    layout="inline"
  />
  <q-pki
    title="New customers"
    value="2,867"
    :trend="4.2"
    :data="customers"
    layout="inline"
    color="info"
  />
</template>
```
::

## Which way is the good news

Colour comes from what the movement **means**, not from its sign. A fall in churn, refunds
or latency is good news and is drawn as good news — say so once on the card with
`good-direction="down"` and the colour follows. `good-direction="none"` is for a number
that is neither, like a headcount.

`trend-variant="badge"` wraps the change in a pill with an arrow, for a card busy enough
that a bare line of colour gets lost in it. A movement within `threshold` (default 0) is
drawn as flat — no change.

::prose-show-case
<dnax-demo-pki demo="trends"></dnax-demo-pki>

#code

```vue
<template>
  <q-pki
    title="Revenue"
    icon="lucide:dollar-sign"
    icon-tone="good"
    value="317,904"
    :trend="7.8"
    trend-variant="badge"
  >
    <template #actions>
      <q-btn flat dense round icon="lucide:ellipsis-vertical" size="sm" aria-label="Options" />
    </template>
  </q-pki>

  <q-pki title="Churn" value="2.4%" :trend="-8.4" good-direction="down" />
  <q-pki title="Headcount" value="48" :trend="2.2" good-direction="none" />
  <q-pki title="Latency" value="412 ms" :trend="6.1" good-direction="down" trend-caption="vs last week" />
  <q-pki title="Active users" :value="12480" :trend="0.2" :threshold="0.5" trend-caption="vs last week" />
</template>
```
::

## Progress & footer

`progress` (with `progress-max`, `progress-label`, `show-progress-label`) adds a target bar
under the number; `footer` adds a quiet line under everything — when it was measured, how
long is left.

::prose-show-case
<dnax-demo-pki demo="progress"></dnax-demo-pki>

#code

```vue
<template>
  <q-pki
    title="Monthly goal"
    value="$317,904"
    :trend="7.8"
    trend-caption="vs last month"
    :progress="73"
    progress-label="of $435,000"
    show-progress-label
    color="positive"
    footer="Updated 5 minutes ago"
  />
  <q-pki
    title="Seats used"
    value="18 / 25"
    :progress="18"
    :progress-max="25"
    progress-label="Team plan"
    show-progress-label
    color="info"
    footer="Renews on 1 January"
  />
</template>
```
::

## Side by side

`<q-pki-group>` defaults to `orientation="horizontal"`: cards in a row, divided by a rule
rather than spaced apart — again between the children only.

::prose-show-case
<dnax-demo-pki demo="group"></dnax-demo-pki>

#code

```vue
<template>
  <q-pki-group surface>
    <q-pki :surface="false" title="Revenue" value="$317k" :trend="7.8" :data="revenue" />
    <q-pki :surface="false" title="Orders" value="2,867" :trend="4.2" :data="customers" color="info" />
    <q-pki :surface="false" title="Subscribers" value="18,240" :trend="6.4" :data="subscribers" color="positive" />
  </q-pki-group>
</template>
```
::

## Options — QPki

| Prop | Type | Default | Role |
| --- | --- | --- | --- |
| `title` | `string` | — | What the number measures — quiet |
| `value` | `string \| number` | — | The number: a formatted string, or a number formatted with the app language |
| `trend` | `number` | — | Signed % change — its sign decides the direction |
| `trend-caption` | `string` | — | What it is compared against — "last 30d" (muted) |
| `trend-variant` | `text \| badge` | `text` | A line of colour, or a pill with an arrow |
| `trend-format` | `(v: number) => string` | — | Writes the change yourself |
| `good-direction` | `up \| down \| none` | `up` | Which direction is good news — drives the colour |
| `threshold` | `number` | `0` | A change this small or smaller reads as flat |
| `icon` | `string` | — | Iconify name in a tinted tile at the start of the header |
| `icon-tone` | `neutral \| good \| bad \| flat` | `neutral` | Tile tint |
| `color` | `primary \| info \| positive \| warning \| negative` (or hex) | `primary` | Colour of the sparkline and the progress bar |
| `data` | `number[]` | — | Sparkline series, oldest first |
| `filled` | `boolean` | `false` | Wash under the line |
| `chart-height` | `number` | `56` | Sparkline height (px) |
| `layout` | `below \| inline` | `below` | Sparkline under everything, or in a fixed column beside the number |
| `progress` | `number` | — | Progress towards a target |
| `progress-max` | `number` | `100` | Target |
| `progress-label` | `string` | — | Label over the bar |
| `show-progress-label` | `boolean` | `false` | Percent at the end of the label row |
| `surface` | `boolean` | `true` | Draw the card on its own surface (turn off inside a group/panel) |
| `footer` | `string` | — | Quiet line under everything |
| `aria-label` | `string` | built | Accessible label (default: title, value, spoken trend) |

## Slots — QPki

| Slot | Props | Role |
| --- | --- | --- |
| `icon` | — | Replaces the icon glyph |
| `title` | — | Replaces the title text |
| `value` | — | Replaces the value markup |
| `trend` | — | Replaces the whole trend |
| `actions` | — | Trailing end of the header (menu, filter, link) — adds the header row |
| `chart` | `{ spark }` | Replaces the sparkline (`spark` = `{ path, areaPath, points }`) |
| `footer` | — | Replaces the footer text |

## QPkiGroup

| Prop | Type | Default | Role |
| --- | --- | --- | --- |
| `orientation` | `horizontal \| vertical` | `horizontal` | Row or column |
| `surface` | `boolean` | `false` | Draw the group as a card of its own |

## Behavior notes

- **Trend tone.** `good` / `bad` comes from `good-direction` applied to the sign; `flat`
  when `|trend| ≤ threshold`; `neutral` when `good-direction="none"`. Text and badge
  share the tone: `--positive` (`good`), `--negative` (`bad`), `--muted-foreground`
  (flat / neutral).
- **Screen reader.** The trend is announced as one string — *"Up 7.8 percent, last 30d"*
  / *"En hausse de 7,8 %, last 30d"* (`role="img"` + `aria-label`) rather than as arrow,
  number and caption as three stops.
- **Value formatting.** A **number** is formatted with the app language (`317904` →
  `317,904` / `317 904`); a **string** is printed as is (currency, units, the caller's
  choice). The same language drives the trend text (`+7.8%` / `+7,8 %`, `−` is a true
  minus sign U+2212).
- **Sparkline.** Drawn on a 100 × 40 grid, stretched to its box with
  `vector-effect: non-scaling-stroke`, a smooth cubic that never overshoots a value. One
  point → centred dot path; equal values → a level line; non-finite values are ignored.
- **Structure.** With an `icon` or the `actions` slot the title moves up into a header
  row (icon, title, actions); otherwise the title is stacked above the value in the stat
  block — the shape of the reference previews.
- **Group rules.** `> * + *` carries the rule and the padding, `> *:not(:last-child)` the
  other side's padding: a rule only ever sits between two cards.

## API

<dnax-api name="QPki"></dnax-api>

<dnax-api name="QPkiGroup"></dnax-api>
