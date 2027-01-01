---
title: Globe
description: An orthographic globe that unrolls into a flat map — regions coloured by value, markers, graticule and zoom, in pure SVG.
navigation:
  icon: lucide:earth
seo:
  title: Globe (QGlobe)
  description: QGlobe — an orthographic globe you can spin, with a flat map view (equirectangular, naturalEarth, equalEarth, mercator), colour levels, markers, graticule and zoom.
---

**`<q-globe>`** draws a **real orthographic globe** — a sphere you can spin by dragging —
which also renders as a **flat map** (four projections). Same data as
[`QChoropleth`](/docs/components/choropleth): a GeoJSON `FeatureCollection`, a **TopoJSON
topology** (`object`), or a feature array. Pure SVG, so it renders on the server.

```vue
<script setup lang="ts">
const world = ref(/* TopoJSON topology or GeoJSON FeatureCollection */)
const values = ref({ France: 42, Brazil: 18, Japan: 31 })
</script>

<template>
  <q-globe :data="world" object="countries" :values="values" color-theme="yellow" />
</template>
```

## The globe

Drag to spin it, `auto-rotate` to keep it turning while idle. Regions are clipped at the
horizon (a partial ring is closed along the limb, so no country is drawn past the disc), and
markers on the far side are hidden.

::prose-show-case
<dnax-demo-globe demo="globe"></dnax-demo-globe>

#code

```vue
<script setup lang="ts">
const world = ref(/* world TopoJSON */)
const values = { France: 96, Germany: 88, Brazil: 84 }
</script>

<template>
  <q-globe
    :data="world"
    object="countries"
    :values="values"
    color-theme="yellow"
    :rotate="[-10, -20]"
    :auto-rotate="8"
    zoom
    zoom-controls
  />
</template>
```
::

## Globe ↔ map

`view="flat"` renders the flat map instead of the sphere — the two views cross-fade
(`transition-duration`). Manage it with `view` + `@update:view`, or let `view-toggle` show
the built-in **Globe / Map** control.

::prose-show-case
<dnax-demo-globe demo="morph"></dnax-demo-globe>

#code

```vue
<script setup lang="ts">
const view = ref("globe")
</script>

<template>
  <q-globe
    :data="world"
    object="countries"
    :values="values"
    color-theme="violet"
    :view="view"
    @update:view="view = $event"
    view-toggle
    zoom
    zoom-controls
    click-to-zoom
    graticule
  />
</template>
```
::

## Flat projections

`flat-projection` picks the projection of the flat view: `equirectangular` (default),
`naturalEarth`, `equalEarth` or `mercator`.

::prose-show-case
<dnax-demo-globe demo="flat"></dnax-demo-globe>

#code

```vue
<template>
  <q-globe
    :data="world"
    object="countries"
    :values="values"
    color-theme="yellow"
    view="flat"
    flat-projection="naturalEarth"
    graticule
  />
</template>
```
::

## Markers

`markers` drops points on `[lon, lat]`: a `circle` with `size`, `color`, `pulse`,
`show-label` and an optional `value` shown in the tooltip. A marker on the far side of the
globe is hidden.

::prose-show-case
<dnax-demo-globe demo="markers"></dnax-demo-globe>

#code

```vue
<script setup lang="ts">
const cities = [
  { coordinates: [2.35, 48.86], label: "Paris", value: 48, showLabel: true },
  { coordinates: [-0.13, 51.51], label: "London", value: 92, showLabel: true },
  { coordinates: [139.69, 35.69], label: "Tokyo", value: 74, showLabel: true },
]
</script>

<template>
  <q-globe
    :data="world"
    object="countries"
    :values="values"
    :markers="cities"
    :rotate="[2, 20]"
    :auto-rotate="6"
    zoom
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
| `name-key` / `value-key` | `string` | `name` / `value` | Feature properties for the key and the value |
| `color-theme` | `green \| blue \| orange \| purple \| red \| yellow \| violet` | `blue` | Built-in 4-level palette (same as `QHeatmap` / `QChoropleth`) |
| `level-colors` | `string[]` | — | 5 levels at once: `[empty, level 1 … level 4]` |
| `minimum-color` | `string` | CSS default | Colour of regions without a value |
| `thresholds` | `number[]` | quartiles | Lowest value of each level |
| `fill` | `string` | — | One colour for every region |
| `stroke` / `stroke-width` | `string` / `number` | token / `0.5` | Region outline |
| `faded-opacity` | `number` | `0.4` | Opacity of other regions while one is hovered |
| `view` | `globe \| flat` | `globe` | Which view is shown (use with `@update:view`) |
| `flat-projection` | `equirectangular \| naturalEarth \| equalEarth \| mercator` | `equirectangular` | Projection of the flat view |
| `rotate` | `[lon, lat]` | `[-10, -25]` | Centre of the view |
| `draggable` | `boolean` | `true` | Drag to spin the globe |
| `auto-rotate` | `number` | `0` | Idle spin, in degrees per second |
| `globe-size` | `number` | `0.9` | Globe radius as a fraction of the short side |
| `globe-offset` | `[dx, dy]` | `[0, 0]` | Resting offset, as a fraction of the frame |
| `aspect-ratio` | `string \| number` | `"16 / 9"` | Frame ratio |
| `zoom` | `boolean` | `false` | Ctrl/⌘ + wheel or pinch zoom |
| `zoom-min` / `zoom-max` | `number` | `1` / `8` | Zoom bounds |
| `click-to-zoom` | `boolean` | `false` | Click a region to fly onto it (Escape comes back) |
| `graticule` | `boolean \| { step, stroke, strokeWidth }` | `false` | Meridians / parallels |
| `markers` | `GlobeMarker[]` | `[]` | `{ coordinates, label, value, size, color, pulse, showLabel }` |
| `view-toggle` | `boolean` | `false` | Built-in Globe / Map switch overlay |
| `zoom-controls` | `boolean` | `false` | Built-in + / − / reset buttons |
| `transition-duration` | `number` | `600` | Cross-fade between globe and map (ms) |
| `tooltip` | `boolean` | `true` | Tooltip on hover |
| `show-color-indicator` | `boolean` | `true` | Legend “Less → More” |
| `loading` | `boolean` | `false` | Loading state |
| `aria-label` | `string` | summary | Accessible label |

## Events

- `@update:view (view)` — the view changed (toggle button, Escape).
- `@select (payload)` — a region was clicked: `{ feature, key, name, value, level }`.

## Slots

| Slot | Props | Role |
| --- | --- | --- |
| `tooltip` | `{ region, name, value, formatted }` | Custom tooltip content |
| `footer` | — | Left part of the footer |
| `indicator` | — | Replaces the whole legend |
| `indicator-leading-text` / `indicator-trailing-text` | — | “Less” / “More” labels |

## How the globe is built

- **Orthographic projection** — a point is placed on the unit sphere relative to the view
  centre (`globeVector`), then projected onto the disc: visible when `z ≥ 0`.
- **Horizon clipping** — each ring is resampled (max 4° of arc) and cut where `z` changes sign
  (bisection on the great-circle arc); the visible piece is closed along the limb
  (an SVG `A` arc at the globe radius).
- **Flat projections** — `equirectangular`, `naturalEarth`, `equalEarth` and `mercator`
  (latitude clamped to ±85.05° for Mercator). The world outline fills the frame minus margin.
- **Colour levels** — identical to `QChoropleth`: same palettes, same thresholds, same
  `level = number of thresholds ≤ value`.
- **Zoom** — `zoomAroundCenter` scales about the frame centre; the wheel is cooperative
  (Ctrl/⌘, or already zoomed) so the page still scrolls.
- **Reduced motion** — auto-rotation, cross-fade and marker pulse are disabled.

## API

<dnax-api name="QGlobe"></dnax-api>
