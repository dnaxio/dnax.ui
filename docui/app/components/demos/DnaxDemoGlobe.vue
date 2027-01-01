<script setup lang="ts">
// Démos live de la page Globe (QGlobe) : SVG pur, aucune dépendance.
// - `globe`    : le globe orthographique, rotation automatique, marqueurs
// - `morph`    : globe ↔ carte plate (transition), sélecteur et zoom en surimpression
// - `flat`     : la carte plate seule, projection naturalEarth
// - `markers`  : marqueurs avec valeur, libellés, graticule
import worldTopo from "~/assets/geo/world-110m.json"
import { ref } from "vue"

defineProps<{ demo: "globe" | "morph" | "flat" | "markers" }>()

const world = worldTopo as any

// Valeurs déterministes par pays (mêmes au SSR et au client)
function countryValue(name: string): number {
  let h = 2166136261
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 100) + 1
}

const values: Record<string, number> = {}
for (const geometry of (world as any).objects?.countries?.geometries ?? []) {
  const name = geometry?.properties?.name
  if (typeof name === "string") values[name] = countryValue(name)
}

const cities = [
  { coordinates: [2.35, 48.86] as [number, number], label: "Paris", value: 48 },
  { coordinates: [-0.13, 51.51] as [number, number], label: "London", value: 92 },
  { coordinates: [3.38, 6.52] as [number, number], label: "Lagos", value: 36 },
  { coordinates: [139.69, 35.69] as [number, number], label: "Tokyo", value: 74 },
  { coordinates: [-74.0, 40.71] as [number, number], label: "New York", value: 61 },
  { coordinates: [-46.63, -23.55] as [number, number], label: "São Paulo", value: 44 },
]

const labeled = cities.map((c) => ({ ...c, showLabel: true }))

const view = ref<"globe" | "flat">("globe")
</script>

<template>
  <div v-if="demo === 'globe'" class="demo-globe">
    <q-globe
      :data="world"
      object="countries"
      :values="values"
      color-theme="yellow"
      :rotate="[-10, -20]"
      :auto-rotate="8"
      zoom
      zoom-controls
      show-color-indicator
    />
    <p class="demo-globe__hint">
      Le globe tourne tout seul (<code>auto-rotate</code>), glisser pour tourner, molette
      avec Ctrl/⌘ pour zoomer.
    </p>
  </div>

  <div v-else-if="demo === 'morph'" class="demo-globe">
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
    <p class="demo-globe__hint">
      <code>view</code> + <code>@update:view</code> pilotent le globe et la carte plate ;
      <code>view-toggle</code> affiche le sélecteur par défaut.
    </p>
  </div>

  <div v-else-if="demo === 'flat'" class="demo-globe">
    <q-globe
      :data="world"
      object="countries"
      :values="values"
      color-theme="yellow"
      view="flat"
      flat-projection="naturalEarth"
      graticule
      zoom
    />
    <p class="demo-globe__hint">
      Vue plate, projection <code>naturalEarth</code>, graticule.
    </p>
  </div>

  <div v-else-if="demo === 'markers'" class="demo-globe">
    <q-globe
      :data="world"
      object="countries"
      :values="values"
      color-theme="violet"
      :markers="labeled"
      :rotate="[2, 20]"
      :auto-rotate="6"
      zoom
      graticule
    />
    <p class="demo-globe__hint">
      Marqueurs avec <code>value</code> et <code>show-label</code> — au survol, le nom et la
      valeur s'affichent ; les points de la face cachée disparaissent.
    </p>
  </div>
</template>

<style scoped>
.demo-globe {
  width: 100%;
  max-width: 760px;
}
.demo-globe__hint {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--muted-foreground, rgb(0 0 0 / 0.6));
}
.demo-globe__hint code {
  background: rgb(25 118 210 / 0.08);
  color: var(--primary, #1976d2);
  padding: 1px 5px;
  border-radius: 5px;
}
</style>
