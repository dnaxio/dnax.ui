<script setup lang="ts">
// Démos live de la page Heatmap (QHeatmap).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { ref } from "vue"

defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "themes" | "basic" | "loading" | "custom"
}>()

// Générateur pseudo-aléatoire à graine → mêmes données au serveur et au client (SSR).
function makeRandom(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

interface Point {
  timestamp: number
  value: number
}

function makeYear(seed: number): Point[] {
  const rand = makeRandom(seed)
  const out: Point[] = []
  const end = new Date()
  end.setHours(0, 0, 0, 0)
  const cursor = new Date(end.getFullYear() - 1, end.getMonth(), end.getDate())
  while (cursor.getTime() <= end.getTime()) {
    const day = cursor.getDay()
    const weekend = day === 0 || day === 6
    const r = rand()
    let value = 0
    if (!(weekend && r < 0.65) && !(!weekend && r < 0.18)) {
      value = Math.floor(rand() ** 2 * 40) + 1
    }
    out.push({ timestamp: cursor.getTime(), value })
    cursor.setDate(cursor.getDate() + 1)
  }
  return out
}

const yearData = makeYear(7)
const customData = makeYear(21)

const themes = ["green", "blue", "orange", "purple", "red"] as const

const lastSelected = ref("")
const onSelect = (item: { timestamp: number; value?: number | null }) => {
  const d = new Date(item.timestamp)
  const date = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`
  lastSelected.value = `${date} — ${item.value ?? 0}`
}

const loading = ref(false)
const simulateLoading = () => {
  loading.value = true
  setTimeout(() => {
    loading.value = false
  }, 1600)
}

// Palette personnalisée (4 paliers) + jour de départ dimanche + grandes cases
const purple = ["#e9d5ff", "#c084fc", "#9333ea", "#7c3aed"]
</script>

<template>
  <div v-if="demo === 'themes'" class="demo-heatmap demo-heatmap--themes">
    <div v-for="t in themes" :key="t" class="demo-heatmap__block">
      <p class="demo-heatmap__title">{{ t.charAt(0).toUpperCase() + t.slice(1) }}</p>
      <q-heatmap :data="yearData" :color-theme="t" />
    </div>
  </div>

  <div v-else-if="demo === 'basic'" class="demo-heatmap">
    <q-heatmap :data="yearData" @select="onSelect" />
    <p class="demo-heatmap__hint">
      Hover a day for the tooltip · click a day to select it —
      <code>{{ lastSelected || "—" }}</code>
    </p>
  </div>

  <div v-else-if="demo === 'loading'" class="demo-heatmap">
    <div class="demo-heatmap__row">
      <q-btn no-caps outline label="Simulate loading" @click="simulateLoading" />
      <span class="demo-heatmap__hint">{{ loading ? "loading…" : "ready" }}</span>
    </div>
    <q-heatmap :data="yearData" :loading="loading" />
  </div>

  <div v-else-if="demo === 'custom'" class="demo-heatmap">
    <q-heatmap
      :data="customData"
      :active-colors="purple"
      minimum-color="rgb(124 58 237 / 0.08)"
      :first-day-of-week="0"
      size="large"
      :x-gap="2"
      :y-gap="2"
      fill-calendar-leading
    />
    <p class="demo-heatmap__hint">
      Custom palette, <code>first-day-of-week="0"</code>, <code>size="large"</code>,
      <code>x-gap="2"</code>, <code>fill-calendar-leading</code>.
    </p>
  </div>
</template>

<style scoped>
.demo-heatmap {
  width: 100%;
  max-width: 640px;
}
.demo-heatmap__block {
  margin-bottom: 18px;
}
.demo-heatmap__block:last-child {
  margin-bottom: 0;
}
.demo-heatmap__title {
  margin: 0 0 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--foreground, #1d1d1d);
}
.demo-heatmap__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.demo-heatmap__hint {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--muted-foreground, rgb(0 0 0 / 0.6));
}
.demo-heatmap__hint code {
  background: rgb(25 118 210 / 0.08);
  color: var(--primary, #1976d2);
  padding: 1px 5px;
  border-radius: 5px;
}
</style>
