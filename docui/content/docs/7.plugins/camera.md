---
title: Camera
description: Open the fullscreen camera imperatively from code with $q.camera and its
  onCapture / onDismiss / onError callbacks.
navigation:
  icon: lucide:camera
seo:
  title: Camera ($q.camera)
  description: $q.camera — open the fullscreen camera from code, with onCapture, onDismiss and onError callbacks.
---

`$q.camera` opens the fullscreen camera from anywhere — rendered by the automatically
mounted `QCameraProvider`.

## Setup

Get `$q` with the `usePlugin()` composable, or install the `QPlugin` for a global
`this.$q` access.

```ts
import { usePlugin } from "@dnax/ui"

const $q = usePlugin()

// Legacy: app.use(QPlugin) → this.$q anywhere
import { QPlugin } from "@dnax/ui"
```

The providers are rendered automatically by the outermost `<q-config-provider>`:

```html
<q-config-provider>
  <!-- rend automatiquement QDialogProvider, QNotifyProvider, QLoadingProvider,
       QBottomSheetProvider, QImagePreviewProvider et QCameraProvider -->
  <NuxtPage />
</q-config-provider>
```

## Usage

Same options as `<q-camera>` — `mode`, `facingMode`, `flash`, `mirror`, `grid`, `timer`,
`quality`, `maxDuration`, `zoomLevels`, `title`, `settings` — plus the callbacks
`onCapture`, `onDismiss` and `onError`. The returned controller exposes `close()`.

```ts
const $q = usePlugin()

const camera = $q.camera.open({
  mode: "photo",              // "photo" (défaut) | "video"
  facingMode: "environment",  // "user" | "environment"
  flash: false,
  grid: true,
  timer: 0,                   // 0 | 3 | 10 (secondes)
  quality: 0.92,              // JPEG
  maxDuration: 60,            // vidéo : arrêt auto (secondes), 0 = illimité
  onCapture: (result) => {
    // result.file : File (JPEG ou vidéo) — result.url : aperçu (révoqué à la fermeture)
    console.log(result.type, result.file.name)
  },
  onDismiss: () => console.log("camera closed without capture"),
  onError: (e) => console.warn(e.code, e.message),
})

// fermer programmatiquement (ex. après un timeout)
camera.close()
```

`onCapture` fires when the user **confirms** the capture (✓); `onDismiss` only fires when
the camera is closed **without** capture (×, `Escape`, browser back, `close()`).

## Live demo

::prose-show-case
<dnax-demo-camera demo="plugin"></dnax-demo-camera>

#code

```vue
<script setup lang="ts">
import { usePlugin } from "@dnax/ui/runtime"

const $q = usePlugin()

const fire = () => {
  $q.camera.open({
    mode: "photo",
    onCapture: (result) => console.log(result.file.name),
    onDismiss: () => console.log("dismissed"),
    onError: (e) => console.warn(e.message),
  })
}
</script>

<template>
  <q-btn no-caps color="primary" label="Open with $q.camera" @click="fire" />
</template>
```
::
