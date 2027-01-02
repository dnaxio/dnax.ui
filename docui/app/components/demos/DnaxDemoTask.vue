<script setup lang="ts">
// Démos live de la page Task (état par page).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { onBeforeUnmount, ref, watch } from "vue"
import type { TaskStatus } from "@dnax/ui"

const props = defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "detail" | "statuses" | "file-icon" | "live"
}>()

// — Démo « live » : une étape passe par pending → running → complete —
const liveStatus = ref<TaskStatus>("pending")
let timer: ReturnType<typeof setTimeout> | undefined

const stop = () => {
  if (timer) clearTimeout(timer)
  timer = undefined
}

const replay = () => {
  stop()
  liveStatus.value = "pending"
  timer = setTimeout(() => {
    liveStatus.value = "running"
    timer = setTimeout(() => {
      liveStatus.value = "complete"
      timer = undefined
    }, 1800)
  }, 600)
}

watch(
  () => props.demo,
  (demo) => {
    stop()
    if (demo === "live") replay()
  },
  { immediate: true },
)

onBeforeUnmount(stop)
</script>

<template>
  <!-- A step and its detail -->
  <q-task v-if="demo === 'detail'" status="complete" class="demo-task">
    <q-task-trigger title="Read 4 files"></q-task-trigger>
    <q-task-content>
      <q-task-item>
        Opened <q-task-file>calendar/index.tsx</q-task-file>
      </q-task-item>
      <q-task-item>
        Opened <q-task-file>date-picker/index.tsx</q-task-file>
      </q-task-item>
    </q-task-content>
  </q-task>

  <!-- Every status: pending, running, complete, error -->
  <div v-else-if="demo === 'statuses'" class="demo-task demo-task--stack">
    <q-task status="pending">
      <q-task-trigger title="Wait for the lockfile"></q-task-trigger>
    </q-task>
    <q-task status="running">
      <q-task-trigger title="Regenerating the docs"></q-task-trigger>
    </q-task>
    <q-task status="complete">
      <q-task-trigger title="Read the component"></q-task-trigger>
    </q-task>
    <q-task status="error">
      <q-task-trigger title="Failed to run pnpm lint"></q-task-trigger>
    </q-task>
  </div>

  <!-- A glyph for the file's kind -->
  <q-task v-else-if="demo === 'file-icon'" status="complete" class="demo-task">
    <q-task-trigger title="Edited 2 files"></q-task-trigger>
    <q-task-content>
      <q-task-item>
        Wrote
        <q-task-file icon="lucide:file-code">theme.css</q-task-file>
      </q-task-item>
      <q-task-item>
        Wrote
        <q-task-file icon="lucide:file-text">README.md</q-task-file>
      </q-task-item>
    </q-task-content>
  </q-task>

  <!-- Live: the title shimmers while the step is running -->
  <div v-else-if="demo === 'live'" class="demo-task demo-task--stack">
    <q-task :status="liveStatus">
      <q-task-trigger :title="liveStatus === 'pending' ? 'Search the codebase' : liveStatus === 'running' ? 'Searching the codebase' : 'Searched the codebase'"></q-task-trigger>
      <q-task-content>
        <q-task-item>
          Read <q-task-file>calendar/index.tsx</q-task-file>
        </q-task-item>
      </q-task-content>
    </q-task>
    <q-btn outline size="sm" label="Replay" class="demo-task__replay" @click="replay"></q-btn>
  </div>
</template>

<style scoped>
.demo-task {
  max-width: 440px;
}
.demo-task--stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.demo-task__replay {
  align-self: flex-start;
}
</style>
