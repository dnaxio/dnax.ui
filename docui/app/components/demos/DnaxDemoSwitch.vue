<script setup lang="ts">
// Démos live de la page Switch (état par page).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { ref } from "vue"

defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "simple" | "colors" | "sizes" | "layout" | "icons" | "states"
}>()

const notifications = ref(true)
const wifi = ref(true)
const bluetooth = ref(false)
const gps = ref(true)
const sm = ref(true)
const md = ref(true)
const lg = ref(false)
const compact = ref(true)
const darkMode = ref(false)
const autosave = ref(true)
const airplan = ref(false)
const locked = ref(false)
const lockedOn = ref(true)
const readOnly = ref(true)
</script>

<template>
  <div v-if="demo === 'simple'" class="demo-group">
    <q-switch v-model="notifications" label="Notifications" />
    <span class="demo-p">Value: <code>{{ notifications }}</code></span>
  </div>

  <div v-else-if="demo === 'colors'" class="demo-group">
    <q-switch v-model="wifi" label="Wi-Fi" color="primary" />
    <q-switch v-model="bluetooth" label="Bluetooth" color="positive" />
    <q-switch v-model="gps" label="GPS" color="info" />
    <q-switch v-model="darkMode" label="Dark mode" color="warning" keep-color />
    <q-switch v-model="bluetooth" label="Keep color (off)" color="negative" keep-color />
  </div>

  <div v-else-if="demo === 'sizes'" class="demo-group">
    <q-switch v-model="sm" label="sm" size="sm" />
    <q-switch v-model="md" label="md (default)" />
    <q-switch v-model="lg" label="lg" size="lg" />
    <q-switch v-model="compact" label="dense" dense />
  </div>

  <div v-else-if="demo === 'layout'" class="demo-group">
    <q-switch v-model="autosave" label="Left label" left-label />
    <q-switch v-model="autosave" dense label="Dense" />
    <q-switch v-model="autosave">
      <span>Label via slot</span>
    </q-switch>
    <q-switch v-model="autosave" aria-label="Switch without label" />
  </div>

  <div v-else-if="demo === 'icons'" class="demo-group">
    <q-switch
      v-model="airplan"
      label="Airplane mode"
      checked-icon="lucide:plane"
      unchecked-icon="lucide:plane"
      color="info"
    />
    <q-switch
      v-model="notifications"
      label="Notifications"
      checked-icon="lucide:check"
      unchecked-icon="lucide:x"
      color="positive"
    />
  </div>

  <div v-else-if="demo === 'states'" class="demo-group">
    <q-switch v-model="locked" label="Disabled" disable />
    <q-switch v-model="readOnly" label="Readonly (on)" readonly color="secondary" />
    <q-switch v-model="lockedOn" label="Disabled, on" disable />
  </div>
</template>

<style scoped>
.demo-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px 24px;
}
</style>
