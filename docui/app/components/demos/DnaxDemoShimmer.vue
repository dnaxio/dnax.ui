<script setup lang="ts">
// Démos live de la page Shimmer (état par page).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { ref } from "vue"

defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "thinking" | "view" | "tuning" | "colors" | "off"
}>()

// — Démo « off » : le balayage s'arrête quand le flux est fini, sans changer de composant —
const isStreaming = ref(true)
const status = ref("Generating response…")

const toggleStreaming = () => {
  isStreaming.value = !isStreaming.value
  status.value = isStreaming.value ? "Generating response…" : "Done — 4 files changed."
}
</script>

<template>
  <!-- A thinking indicator -->
  <div v-if="demo === 'thinking'" class="demo-shimmer">
    <q-shimmer>Thinking…</q-shimmer>
    <q-shimmer :duration="1400" class="demo-shimmer--lg">Generating response…</q-shimmer>
  </div>

  <!-- Masking a subtree -->
  <q-shimmer v-else-if="demo === 'view'" as="view" class="demo-shimmer demo-shimmer--view">
    <q-skeleton type="rect" animation="none" width="75%" height="16px"></q-skeleton>
    <q-skeleton type="rect" animation="none" width="100%" height="16px"></q-skeleton>
    <q-skeleton type="rect" animation="none" width="50%" height="16px"></q-skeleton>
  </q-shimmer>

  <!-- Tuning the sweep -->
  <div v-else-if="demo === 'tuning'" class="demo-shimmer">
    <q-shimmer mode="ping-pong" :duration="1600">Ping-pong</q-shimmer>
    <q-shimmer reverse>Reversed</q-shimmer>
    <q-shimmer :spread="4" :duration="2600">Slow and broad</q-shimmer>
    <q-shimmer once>Sweeps once</q-shimmer>
  </div>

  <!-- Custom colours -->
  <div v-else-if="demo === 'colors'" class="demo-shimmer demo-shimmer--dark">
    <q-shimmer base-color="#a1a1aa" shimmer-color="#ffffff">Neutral on dark</q-shimmer>
  </div>

  <!-- Turning it off -->
  <div v-else-if="demo === 'off'" class="demo-shimmer">
    <q-shimmer :enabled="isStreaming">{{ status }}</q-shimmer>
    <q-btn
      outline
      size="sm"
      :label="isStreaming ? 'Finish the stream' : 'Stream again'"
      class="demo-shimmer__btn"
      @click="toggleStreaming"
    ></q-btn>
  </div>
</template>

<style scoped>
.demo-shimmer {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
  max-width: 440px;
  font-size: 16px;
}
.demo-shimmer--lg {
  font-size: 18px;
  font-weight: 500;
}
.demo-shimmer--view {
  width: 100%;
  gap: 10px;
}
/* q-skeleton ne suit pas le thème tout seul (sa variante `dark` est explicite) :
   dans la démo on aligne sa couleur sur `--foreground`, lisible en clair comme en sombre. */
.demo-shimmer--view :deep(.q-skeleton) {
  background-color: color-mix(in srgb, var(--foreground) 14%, transparent);
}
.demo-shimmer--dark {
  padding: 16px;
  border-radius: 12px;
  background: #18181b;
  font-size: 16px;
}
.demo-shimmer__btn {
  margin-top: 4px;
}
</style>
