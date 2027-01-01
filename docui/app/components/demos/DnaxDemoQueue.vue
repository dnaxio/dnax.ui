<script setup lang="ts">
// Démos live de la page Queue (état par page).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { onBeforeUnmount, onMounted, ref } from "vue"
import type { TraceTodo } from "@dnax/ui"

const props = defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "queue" | "streaming"
}>()

// — File statique : deux à faire (dont une en cours), une terminée —
const todos = ref<TraceTodo[]>([
  {
    content: "Fix the focus ring on the select trigger",
    status: "in_progress",
    description: "It is clipped by overflow-hidden on the field.",
  },
  { content: "Update the registry snapshots", status: "pending" },
  { content: "Add tests for the combobox", status: "pending", description: "Typing, clearing and keyboard selection." },
  { content: "Add a changeset", status: "completed" },
])

// — Rejeu : la file avance tâche par tâche pendant que `streaming` est vrai —
const steps = [
  "Add a dark variant to the theme tokens",
  "Read the theme from a cookie",
  "Add a toggle to the settings page",
  "Check contrast on the charts",
]

const live = ref<TraceTodo[]>([])
const busy = ref(false)
let timers: ReturnType<typeof setTimeout>[] = []

const stop = () => {
  for (const id of timers) clearTimeout(id)
  timers = []
}

const replay = () => {
  stop()
  busy.value = true
  live.value = steps.map((content) => ({ content, status: "pending" as const }))
  steps.forEach((_, index) => {
    timers.push(
      setTimeout(() => {
        live.value = live.value.map((todo, i) => ({
          ...todo,
          status: i < index ? "completed" : i === index ? "in_progress" : "pending",
        }))
      }, index * 900),
    )
  })
  timers.push(
    setTimeout(() => {
      live.value = live.value.map((todo) => ({ ...todo, status: "completed" as const }))
      busy.value = false
    }, steps.length * 900),
  )
}

onBeforeUnmount(stop)
onMounted(() => {
  if (props.demo === "streaming") replay()
})
</script>

<template>
  <div v-if="demo === 'queue'" class="demo-queue">
    <q-trace-queue :todos="todos"></q-trace-queue>
  </div>

  <div v-else-if="demo === 'streaming'" class="demo-queue">
    <q-trace-queue v-if="live.length" :todos="live" :streaming="busy"></q-trace-queue>
    <p v-else class="demo-p">No todo list yet — press Replay.</p>
    <q-btn
      outline
      size="sm"
      color="primary"
      label="Replay"
      class="demo-queue__replay"
      :disable="busy"
      @click="replay"
    ></q-btn>
  </div>
</template>

<style scoped>
.demo-queue {
  max-width: 420px;
}
.demo-queue__replay {
  margin-top: 12px;
}
</style>
