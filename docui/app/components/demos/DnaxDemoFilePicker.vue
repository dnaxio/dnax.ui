<script setup lang="ts">
// Démos live de la page File Picker (QFilePicker) — v-model attaché pour que la
// sélection s'affiche réellement (sans v-model, le composant est « contrôlé vide »).
import { ref } from "vue"

defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "images" | "documents"
}>()

const images = ref<File[]>([])
const documents = ref<File[]>([])
</script>

<template>
  <div v-if="demo === 'images'" class="demo-col">
    <q-file-picker
      v-model="images"
      label="Attachments"
      multiple
      accept="image/*"
      hint="Images only"
    />
  </div>

  <div v-else class="demo-col">
    <q-file-picker v-model="documents" label="Documents" multiple hint="Any document" />
  </div>
</template>
