---
title: Choropleth
description: A choropleth map — regions coloured by a value — fed by GeoJSON or a TopoJSON topology, with zoom, markers, tooltip and a colour legend.
navigation:
  icon: lucide:globe
seo:
  title: Choropleth (QChoropleth)
  description: QChoropleth — a choropleth map in pure SVG, from GeoJSON or TopoJSON, with colour levels, zoom, markers, graticule and tooltip.
---

A choropleth map: **one `<path>` per region**, filled from a value scale. Feed it a GeoJSON
`FeatureCollection`, a **TopoJSON topology** (decoded in the library — no extra dependency), or
an array of features. The map is pure SVG, so it renders on the server too; hovering a region
shows a tooltip, clicking emits `select`, and `zoom` / `click-to-zoom` animate the camera.

> For an interactive map with tiles (OpenStreetMap, MapTiler), use [`QMap`](/docs/maps).

```vue
<script setup lang="ts">
import { ref } from "vue"

const world = ref(/* TopoJSON topology, or a GeoJSON FeatureCollection */)
const values = ref({ France: 42, Brazil: 18, Japan: 31 })
</script>

<template>
  <q-choropleth :data="world" object="countries" :values="values" color-theme="yellow" />
</template>
```

## TopoJSON or GeoJSON

Three input shapes are accepted:

- a **TopoJSON topology** (`{ type: "Topology", arcs, objects }`) — decoded in
  `lib/choropleth.ts`; `object` picks the object to read (default: the first one);
- a **GeoJSON `FeatureCollection`** — use it directly;
- an **array of features**.

Our own countries need no TopoJSON: any `Polygon` / `MultiPolygon` feature works.

::prose-show-case
<dnax-demo-choropleth demo="world"></dnax-demo-choropleth>

#code

```vue
<script setup lang="ts">
const { data: world } = await useFetch("/geo/world-110m.json")
const values = { France: 96, Germany: 88, Brazil: 84, India: 90 }
</script>

<template>
  <q-choropleth
    :data="world"
    object="countries"
    :values="values"
    color-theme="yellow"
    zoom
    click-to-zoom
    graticule
  />
</template>
```
::

A hand-written `FeatureCollection` — no topology, our own regions and our own thresholds:

::prose-show-case
<dnax-demo-choropleth demo="custom"></dnax-demo-choropleth>

#code

```vue
<script setup lang="ts">
const custom = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { name: "North" },
      geometry: {
        type: "Polygon",
        coordinates: [[[0, 12], [12, 12], [12, 20], [0, 20], [0, 12]]],
      },
    },
    // … one feature per region
  ],
}
const values = { North: 12, Centre: 64, South: 38, East: 27 }
</script>

<template>
  <q-choropleth
    :data="custom"
    :values="values"
    color-theme="violet"
    :thresholds="[10, 26, 37, 60]"
    :aspect-ratio="16 / 10"
  />
</template>
```
::

## Colour levels

`color-theme` uses the same built-in scales as [`QHeatmap`](/docs/components/heatmap): `green`,
`blue` (default), `orange`, `purple`, `red`, `yellow`, `violet` — four levels plus the *empty*
colour for regions without a value (`minimum-color`, or `level-colors` for all five at once).

By default the thresholds are computed from the data: the **lowest positive value** first,
then the **quartile bounds** (`quantile(1/4)`, `quantile(2/4)`, `quantile(3/4)`) — so no
region that has a value ever lands on the *empty* colour. `thresholds` fixes them explicitly
(the lowest value of each level, as with bklit):

```vue
<q-choropleth :data="map" :values="values" :thresholds="[10, 50, 100, 500]" />
```

A value ≤ 0 or absent gets the empty colour. `fill` paints every region with one colour
(ignoring the scale).

## Tooltip, markers & camera

- **Tooltip** — hovering a region shows its name and value; the `#tooltip` slot receives
  `{ region, feature, name, value, formatted }`.
- **Faded regions** — while one region is hovered the others fade to `faded-opacity` (0.4).
- **Markers** — `markers` drops shapes on `[lon, lat]` points: `circle` (default), `triangle`,
  `square`, `diamond`, `pin`, with `size`, `color`, `pulse` and `show-label`.
- **Zoom** — `zoom` enables the wheel and dragging; `zoom-min` / `zoom-max` bound it.
- **Click to zoom** — `click-to-zoom` flies the camera onto the clicked region; a second click
  (or Escape) comes back.

::prose-show-case
<dnax-demo-choropleth demo="markers"></dnax-demo-choropleth>

#code

```vue
<script setup lang="ts">
const markers = [
  { coordinates: [2.35, 48.86], label: "Paris", shape: "pin", size: 11, showLabel: true },
  { coordinates: [-0.55, 51.52], label: "London", shape: "circle", pulse: true },
  { coordinates: [3.38, 6.52], label: "Lagos", shape: "square" },
  { coordinates: [139.69, 35.69], label: "Tokyo", shape: "diamond" },
]
</script>

<template>
  <q-choropleth
    :data="world"
    object="countries"
    :values="values"
    :markers="markers"
    zoom
    click-to-zoom
    graticule
  />
</template>
```
::

## Options

| Prop | Type | Default | Role |
| --- | --- | --- | --- |
| `data` | `FeatureCollection \| Topology \| Feature[]` | — | GeoJSON, TopoJSON topology, or a list of features |
| `object` | `string` | first object | TopoJSON object to read |
| `values` | `Record<string, number>` | — | Value per region, keyed by `name-key` |
| `name-key` | `string` | `name` | Feature property holding the key / name |
| `value-key` | `string` | `value` | Feature property holding the value when `values` is absent |
| `color-theme` | `green \| blue \| orange \| purple \| red \| yellow \| violet` | `blue` | Built-in 4-level palette |
| `level-colors` | `string[]` | — | The 5 levels at once: `[empty, level 1 … level 4]` |
| `minimum-color` | `string` | CSS default | Colour of regions without a value |
| `thresholds` | `number[]` | quartiles | Lowest value of each level |
| `fill` | `string` | — | One colour for every region (ignores the scale) |
| `stroke` / `stroke-width` | `string` / `number` | token / `0.5` | Region outline |
| `faded-opacity` | `number` | `0.4` | Opacity of the other regions while one is hovered |
| `aspect-ratio` | `string \| number` | `"16 / 9"` | Frame ratio (`"16 / 9"`, `"2:1"`, a number) |
| `margin` | `number \| { top, right, bottom, left }` | `0` | Inner margin around the map |
| `center` | `[lon, lat]` | auto | Projection centre |
| `scale` | `number` | auto | Projection scale (px per Mercator unit) |
| `graticule` | `boolean \| { step, stroke, strokeWidth }` | `false` | Meridians / parallels (`step` defaults to `[10, 10]`) |
| `zoom` | `boolean` | `false` | Wheel zoom and drag pan |
| `zoom-min` / `zoom-max` | `number` | `1` / `8` | Zoom bounds |
| `click-to-zoom` | `boolean` | `false` | Click a region to fly onto it (Escape comes back) |
| `markers` | `ChoroplethMarker[]` | `[]` | Points: `{ coordinates, label, shape, size, color, pulse, showLabel }` — `size` in viewBox units (constant on zoom) |
| `tooltip` | `boolean` | `true` | Tooltip on hover |
| `show-color-indicator` | `boolean` | `true` | Legend “Less → More” under the map |
| `loading` | `boolean` | `false` | Pulsing placeholder while the data loads |
| `animate` | `boolean` | `true` | Regions fade in on first render |
| `aria-label` | `string` | summary | Accessible label (default: total + highest region) |

## Events

- `@select (payload)` — a region was clicked: `{ feature, key, name, value, level }`.

## Slots

| Slot | Props | Role |
| --- | --- | --- |
| `tooltip` | `{ region, feature, name, value, formatted }` | Custom tooltip content (default: name + value) |
| `footer` | — | Left part of the footer |
| `indicator` | — | Replaces the whole legend |
| `indicator-leading-text` / `indicator-trailing-text` | — | “Less” / “More” labels |

## How the map is built

- **TopoJSON** — arcs are decoded once (delta-decoding + `transform` when the topology is
  quantised), negative arc indices mean *reversed*, and the first point of a following arc is
  dropped so rings close exactly.
- **Projection** — Mercator, fitted to the frame minus `margin`; the latitude is clamped at
  ±85.05° (Mercator's limit) so no point goes to infinity.
- **Paths** — one sub-path per ring, `fill-rule: evenodd` so holes (lakes, enclaves) stay empty.
- **Levels** — `level = number of thresholds ≤ value`; value ≤ 0 or missing → level 0 (empty).
- **Antimeridian** — a ring crossing ±180° (Russia, Fiji, Antarctica) is unwrapped and
  clipped to the map's longitude span, so no region is drawn with a streak across the map.
- **Reactive** — data, values, thresholds and colours are computed from props; changing the
  data resets the camera and the selection.

## API

<dnax-api name="QChoropleth"></dnax-api>
