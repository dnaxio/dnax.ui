<script setup lang="ts">
// Démos live de la page Choropleth (QChoropleth) : rendu SVG, aucune dépendance.
// - `world`   : une topologie TopoJSON (world-atlas 110m servie en statique) + valeurs
// - `custom`  : nos propres « pays » (GeoJSON écrit à la main, aucun TopoJSON)
// - `markers` : marqueurs + clic-zoom + graticule
import worldTopo from "~/assets/geo/world-110m.json"

defineProps<{ demo: "world" | "custom" | "markers" }>()

// — Topologie monde (world-atlas 110m, import statique : aucune requête au run) —
const world = worldTopo as any

// Valeurs déterministes par pays : un hachage du nom → 1..100 (mêmes valeurs au SSR
// et au client, donc pas de mismatch d'hydratation).
function countryValue(name: string): number {
  let h = 2166136261
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 100) + 1
}

const generatedValues: Record<string, number> = {}
for (const geometry of (world as any).objects?.countries?.geometries ?? []) {
  const name = geometry?.properties?.name
  if (typeof name === "string") generatedValues[name] = countryValue(name)
}

// Quelques valeurs écrites à la main (les autres suivent le hachage)
const values: Record<string, number> = {
  France: 96,
  Germany: 88,
  Spain: 74,
  Italy: 69,
  "United Kingdom": 81,
  Portugal: 52,
  Belgium: 44,
  Netherlands: 61,
  Switzerland: 39,
  Poland: 57,
  Sweden: 48,
  Norway: 41,
  Finland: 33,
  Denmark: 37,
  Ireland: 29,
  Austria: 35,
  Greece: 26,
  "Czechia": 31,
  "United States of America": 92,
  Canada: 78,
  Mexico: 55,
  Brazil: 84,
  Argentina: 47,
  Chile: 38,
  "South Africa": 62,
  Nigeria: 71,
  Kenya: 34,
  Egypt: 43,
  "Saudi Arabia": 36,
  "United Arab Emirates": 27,
  India: 90,
  China: 95,
  Japan: 82,
  "South Korea": 64,
  Indonesia: 58,
  Australia: 73,
  "New Zealand": 22,
  Russia: 66,
  Turkey: 49,
  Morocco: 30,
  Algeria: 24,
  "Côte d'Ivoire": 65,
  Ghana: 40,
  Senegal: 28,
  Tunisia: 19,
}

// — Nos propres pays : un GeoJSON écrit à la main (aucun TopoJSON, aucun fichier) —
const custom = {
  type: "FeatureCollection" as const,
  features: [
    {
      type: "Feature" as const,
      properties: { name: "North" },
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          [
            [0, 12],
            [12, 12],
            [12, 20],
            [0, 20],
            [0, 12],
          ],
        ],
      },
    },
    {
      type: "Feature" as const,
      properties: { name: "Centre" },
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          [
            [0, 4],
            [12, 4],
            [12, 12],
            [0, 12],
            [0, 4],
          ],
        ],
      },
    },
    {
      type: "Feature" as const,
      properties: { name: "South" },
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          [
            [0, -4],
            [12, -4],
            [12, 4],
            [0, 4],
            [0, -4],
          ],
        ],
      },
    },
    {
      type: "Feature" as const,
      properties: { name: "East" },
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          [
            [12, 4],
            [24, 4],
            [24, 14],
            [12, 14],
            [12, 4],
          ],
        ],
      },
    },
  ],
}

const worldValues: Record<string, number> = { ...generatedValues, ...values }

const customValues: Record<string, number> = {
  North: 12,
  Centre: 64,
  South: 38,
  East: 27,
}

const markers = [
  { coordinates: [2.35, 48.86] as [number, number], label: "Paris", shape: "pin" as const, size: 11, color: "var(--primary, #1976d2)", showLabel: true },
  { coordinates: [-0.55, 51.52] as [number, number], label: "London", shape: "circle" as const, size: 9, color: "var(--chart-2, #26a69a)", pulse: true },
  { coordinates: [3.38, 6.52] as [number, number], label: "Lagos", shape: "square" as const, size: 9, color: "var(--chart-5, #21ba45)" },
  { coordinates: [139.69, 35.69] as [number, number], label: "Tokyo", shape: "diamond" as const, size: 9, color: "var(--chart-3, #9c27b0)" },
]
</script>

<template>
  <div v-if="demo === 'world'" class="demo-choropleth">
    <q-choropleth
      :data="world"
      object="countries"
      :values="worldValues"
      color-theme="yellow"
      stroke="var(--border)"
      :faded-opacity="0.35"
      :margin="12"
      zoom
      click-to-zoom
      graticule
    />
    <p class="demo-choropleth__hint">
      TopoJSON (world-atlas 110m) décodé dans la lib, valeurs par pays, thème
      <code>yellow</code>, zoom / clic-zoom, graticule.
    </p>
  </div>

  <div v-else-if="demo === 'custom'" class="demo-choropleth">
    <q-choropleth
      :data="custom"
      :values="customValues"
      color-theme="violet"
      :thresholds="[10, 26, 37, 60]"
      :aspect-ratio="16 / 10"
      :margin="10"
    />
    <p class="demo-choropleth__hint">
      Nos propres pays : une <code>FeatureCollection</code> GeoJSON écrite à la main,
      seuils explicites, thème <code>violet</code>.
    </p>
  </div>

  <div v-else-if="demo === 'markers'" class="demo-choropleth">
    <q-choropleth
      :data="world"
      object="countries"
      :values="worldValues"
      color-theme="violet"
      :markers="markers"
      :faded-opacity="0.35"
      :margin="12"
      zoom
      click-to-zoom
      graticule
    />
    <p class="demo-choropleth__hint">
      Marqueurs <code>pin</code>, <code>circle</code> (pulsation), <code>square</code>,
      <code>diamond</code> — <code>show-label</code> pour un libellé au trait.
    </p>
  </div>
</template>

<style scoped>
.demo-choropleth {
  width: 100%;
  max-width: 760px;
}
.demo-choropleth__hint {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--muted-foreground, rgb(0 0 0 / 0.6));
}
.demo-choropleth__hint code {
  background: rgb(25 118 210 / 0.08);
  color: var(--primary, #1976d2);
  padding: 1px 5px;
  border-radius: 5px;
}
</style>
