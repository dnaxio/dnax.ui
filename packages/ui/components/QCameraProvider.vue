<script setup lang="ts">
// QCameraProvider — rend la pile de caméras programmatiques ($q.camera.open).
// Intégré dans QConfigProvider (rendu automatiquement par le plus externe),
// mais utilisable aussi en autonome : <q-camera-provider><slot /></q-camera-provider>.
// Chaque entrée de la pile est rendue dans un <q-camera> ; quand la caméra se ferme
// (×, Échap, retour, ✓), l'entrée est retirée — `onDismiss` n'est appelé que si
// aucune capture n'a été validée.
import { watchEffect } from "vue"
import { cameraStack, closeCamera } from "../lib/q"
import type { CameraController } from "../lib/q"
import type { CameraResult } from "../lib/camera"
import QCamera from "./QCamera.vue"

const stack = cameraStack

const handleCapture = (ctrl: CameraController, result: CameraResult) => {
  ctrl._captured = true
  ctrl._opts.onCapture?.(result)
}

const handleClose = (ctrl: CameraController) => {
  if (!ctrl._captured) ctrl._opts.onDismiss?.()
  closeCamera(ctrl)
}

// `controller.close()` (retour de `$q.camera.open()`) ferme l'entrée correspondante
watchEffect(() => {
  for (const entry of stack.value) {
    entry._close = () => handleClose(entry)
  }
})
</script>

<template>
  <slot />
  <q-camera
    v-for="(entry, idx) in stack"
    :key="idx"
    :model-value="true"
    :mode="entry._opts.mode ?? 'photo'"
    :facing-mode="entry._opts.facingMode ?? 'environment'"
    :flash="entry._opts.flash ?? false"
    :audio="entry._opts.audio ?? true"
    :mirror="entry._opts.mirror ?? 'auto'"
    :grid="entry._opts.grid ?? false"
    :timer="entry._opts.timer ?? 0"
    :quality="entry._opts.quality"
    :max-duration="entry._opts.maxDuration"
    :zoom-levels="entry._opts.zoomLevels"
    :title="entry._opts.title"
    :settings="entry._opts.settings ?? true"
    @update:model-value="(v: boolean) => !v && handleClose(entry)"
    @capture="(result: CameraResult) => handleCapture(entry, result)"
    @error="(e: any) => entry._opts.onError?.(e)"
  />
</template>
