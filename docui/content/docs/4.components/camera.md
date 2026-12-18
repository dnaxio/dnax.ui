---
title: Camera
description: A fullscreen camera — live preview, photo capture and video recording, with flash, flip camera, zoom, timer, thirds grid and a result screen.
navigation:
  icon: lucide:camera
seo:
  title: Camera (QCamera)
  description: QCamera — fullscreen photo/video camera with flash, flip, zoom, timer, grid and a capture result screen; also usable via the $q.camera plugin.
---

A fullscreen camera. **`<q-camera>`** opens a live preview (`getUserMedia`) and captures a
**photo** (canvas → JPEG) or a **video** (MediaRecorder) — then shows a result screen to
retake, download, share or confirm the capture.

The overlay covers the whole screen (safe-area aware): close button + title on top, a
vertical column of round controls on the right (flash, flip camera, zoom, photo/video
mode), the shutter at the bottom.

```vue
<script setup lang="ts">
import { ref } from "vue"

const open = ref(false)

const onCapture = (result) => {
  // result.file → File (JPEG photo or WebM/MP4 video), result.url → object URL preview
  console.log(result.type, result.file.name, result.file.size)
}
</script>

<template>
  <q-btn color="primary" label="Open camera" @click="open = true" />
  <q-camera v-model="open" @capture="onCapture" @cancel="console.log('cancelled')" />
</template>
```

## Basic

::prose-show-case
<dnax-demo-camera demo="basic"></dnax-demo-camera>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const open = ref(false)
const last = ref("")

const onCapture = (result) => {
  last.value = `${result.type} · ${result.file.name} — ${result.width}×${result.height}`
}
</script>

<template>
  <q-btn color="primary" label="Open camera" @click="open = true" />
  <q-camera v-model="open" @capture="onCapture" @cancel="last = 'cancel'" />
</template>
```
::

The `capture` event fires when the user **confirms** the result (✓). The sheet also fires
`cancel` when it is closed without capture (×, `Escape`, browser back).

## Video

Switch to video mode with the camera button on the right column (or open directly in video
mode with `mode="video"`). While recording the shutter turns into a red square and the
title shows the elapsed time; `max-duration` auto-stops the recording.

::prose-show-case
<dnax-demo-camera demo="video"></dnax-demo-camera>

#code

```vue
<script setup lang="ts">
import { ref } from "vue"

const open = ref(false)

const onCapture = (result) => {
  // result.type === "video" — result.duration in ms
  console.log(result.file, result.duration)
}
</script>

<template>
  <q-btn outline label="Record a video" @click="open = true" />
  <q-camera v-model="open" mode="video" :max-duration="60" @capture="onCapture" />
</template>
```
::

## Settings

The gear button (top-right) opens a small panel toggling **Grille** (thirds grid),
**Miroir** (mirror the preview — auto-mirrored on a front camera) and **Retardateur**
(timer 0 / 3 / 10 s). Each setting also has a prop to set its initial value: `grid`,
`mirror`, `timer`.

## Controls

| Control | Action |
| --- | --- |
| × (top-left) | Close the camera — emits `cancel` |
| Gear (top-right) | Settings panel (grid, mirror, timer) |
| Flash | Toggle the torch — disabled when the camera has no torch capability |
| Flip | Switch front / rear camera (`update:facing-mode`) |
| Zoom | Cycle through `zoom-levels` (default `[1, 2]`); hardware zoom when available, centred crop otherwise |
| Camera / Video | Switch mode (`update:mode`) |
| Shutter | Take a photo / start-stop the recording |
| Result: × | Retake (back to the live preview) |
| Result: download | Save the file to the device |
| Result: share | Web Share API (`navigator.share` with files), falls back to download |
| Result: ✓ | Confirm — emits `capture` and closes |

## Capture result

`@capture` receives a `CameraResult`:

```ts
interface CameraResult {
  type: "photo" | "video"
  file: File        // JPEG photo, or the recorded video (WebM/MP4)
  blob: Blob        // same content as file
  url: string       // object URL for an instant preview (revoked when the camera closes)
  width?: number    // image / video dimensions
  height?: number
  duration?: number // video only, in ms
  mirrored?: boolean
  zoom?: number
}
```

Use `result.file` to upload (`FormData`) or store it; `result.url` is only valid while the
camera is open.

## Events & states

- `@capture (result)` — confirmed capture.
- `@cancel` — closed without capture.
- `@error ({ code, message })` — camera could not start (permission denied, no camera,
  camera in use…); the sheet shows the message with a **Réessayer** button.
- `update:mode`, `update:facing-mode`, `update:flash` — two-way props (`v-model:mode`,
  `v-model:facing-mode`, `v-model:flash`).

## Camera access notes

`getUserMedia` requires a **secure context** (HTTPS or `localhost`) and the user's
permission. In video mode the microphone is requested too (`audio` defaults to `true`).
If a browser cannot record any of the known MIME types, the browser default is used.

## $q.camera — programmatic camera

The camera can also be opened from code with the `$q.camera` plugin — see
[Camera ($q.camera)](/docs/plugins/camera) for the options and callbacks. It is rendered
by **`<q-camera-provider>`**, included automatically by the outermost
`<q-config-provider>` (so in a Vue/Nuxt app there is nothing to mount). Standalone — without
`QConfigProvider` — wrap the app content in `<q-camera-provider>`: it keeps the stack of
cameras opened with `$q.camera.open()` and renders one `<q-camera>` per entry.

```vue
<q-camera-provider>
  <NuxtPage />
</q-camera-provider>
```

### API — QCameraProvider

<dnax-api name="QCameraProvider"></dnax-api>

## API — QCamera

<dnax-api name="QCamera"></dnax-api>
