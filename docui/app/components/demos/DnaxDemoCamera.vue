<script setup lang="ts">
// Démos live de la page Camera (composant + plugin $q.camera).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { ref } from "vue"
import { usePlugin } from "@dnax/ui/runtime"

defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "basic" | "plugin" | "video"
}>()

const $q = usePlugin()

const open = ref(false)
const openVideo = ref(false)
const last = ref("")

const describe = (r: { type: string; file: File; width?: number; height?: number; duration?: number }) => {
  const dims = r.width && r.height ? ` — ${r.width}×${r.height}` : ""
  const dur = r.duration ? ` — ${Math.round(r.duration / 100) / 10}s` : ""
  last.value = `${r.type} · ${r.file.name}${dims}${dur}`
}

const openPlugin = () => {
  $q.camera.open({
    mode: "photo",
    facingMode: "environment",
    onCapture: (r) => describe(r),
    onDismiss: () => {
      last.value = "dismissed"
    },
    onError: (e) => {
      last.value = `error: ${e.message}`
    },
  })
}
</script>

<template>
  <div v-if="demo === 'basic'" class="demo-camera">
    <q-btn no-caps color="primary" icon="lucide:camera" label="Open camera" @click="open = true" />
    <p v-if="last" class="demo-camera-result">Capture: <code>{{ last }}</code></p>
    <q-camera v-model="open" @capture="describe" @cancel="last = 'cancel'" />
  </div>

  <div v-else-if="demo === 'plugin'" class="demo-camera">
    <q-btn no-caps color="primary" icon="lucide:camera" label="Open with $q.camera" @click="openPlugin" />
    <p v-if="last" class="demo-camera-result">Result: <code>{{ last }}</code></p>
  </div>

  <div v-else-if="demo === 'video'" class="demo-camera">
    <q-btn no-caps outline icon="lucide:video" label="Record a video" @click="openVideo = true" />
    <p v-if="last" class="demo-camera-result">Capture: <code>{{ last }}</code></p>
    <q-camera v-model="openVideo" mode="video" @capture="describe" @cancel="last = 'cancel'" />
  </div>
</template>

<style scoped>
.demo-camera {
  width: 100%;
  max-width: 560px;
}
.demo-camera-result {
  margin: 10px 0 0;
  font-size: 13px;
  color: #8b93a1;
  overflow-wrap: anywhere;
}
.demo-camera-result code {
  background: rgb(25 118 210 / 0.08);
  color: var(--primary, #1976d2);
  padding: 1px 5px;
  border-radius: 5px;
  font-size: 0.92em;
}
</style>
