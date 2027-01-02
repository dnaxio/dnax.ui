<script setup lang="ts">
// Démos live de la page Thinking (QThinking / ThinkingOrb) — état par page.
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { ref } from "vue"
import type { ThinkingState } from "@dnax/ui"

defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "states" | "inline" | "controls" | "sizes"
}>()

// — Les six états, côte à côte —
const states: { state: ThinkingState; label: string }[] = [
  { state: "working", label: "working" },
  { state: "searching", label: "searching" },
  { state: "solving", label: "solving" },
  { state: "listening", label: "listening" },
  { state: "composing", label: "composing" },
  { state: "shaping", label: "shaping" },
]

// — Vitesse et pause —
const speed = ref(1)
const paused = ref(false)

// — Tailles —
const sizes = [20, 28, 32, 48, 64, 96, 140]
</script>

<template>
  <!-- Les six états -->
  <div v-if="demo === 'states'" class="demo-thinking demo-thinking--grid">
    <div v-for="item in states" :key="item.state" class="demo-thinking__cell">
      <q-thinking :state="item.state" :size="56"></q-thinking>
      <span class="demo-thinking__cap">{{ item.label }}</span>
    </div>
  </div>

  <!-- En ligne dans une réponse qui s'écrit -->
  <div v-else-if="demo === 'inline'" class="demo-thinking demo-thinking--inline">
    <q-thinking state="searching" :size="20"></q-thinking>
    <q-shimmer>Searching the docs…</q-shimmer>
  </div>

  <!-- Vitesse et pause -->
  <div v-else-if="demo === 'controls'" class="demo-thinking demo-thinking--controls">
    <q-thinking state="working" :size="120" :speed="speed" :paused="paused"></q-thinking>
    <div class="demo-thinking__sliders">
      <q-slider v-model="speed" :min="0.2" :max="3" :step="0.1" label></q-slider>
      <q-switch v-model="paused" label="Paused"></q-switch>
    </div>
  </div>

  <!-- Tailles : deux réglages, pas une échelle -->
  <div v-else-if="demo === 'sizes'" class="demo-thinking demo-thinking--sizes">
    <div v-for="size in sizes" :key="size" class="demo-thinking__cell">
      <q-thinking state="searching" :size="size"></q-thinking>
      <span class="demo-thinking__cap">{{ size }} px</span>
    </div>
  </div>
</template>

<style scoped>
.demo-thinking {
  max-width: 520px;
}
.demo-thinking--grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
  gap: 18px;
}
.demo-thinking__cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.demo-thinking__cap {
  font-size: 12px;
  color: var(--muted-foreground);
}
.demo-thinking--inline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}
.demo-thinking--controls {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}
.demo-thinking__sliders {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  max-width: 300px;
}
.demo-thinking--sizes {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 22px;
}
</style>
