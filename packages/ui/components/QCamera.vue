<script setup lang="ts">
// QCamera — appareil photo / caméra plein écran :
// <q-camera v-model="open" @capture="onCapture" @cancel="onCancel" />
// Aperçu live (getUserMedia), photo (canvas → JPEG) ou vidéo (MediaRecorder),
// flash (torche), bascule de caméra, zoom (matériel ou numérique), retardateur,
// grille des tiers, écran de résultat (reprendre / télécharger / partager / valider).
// Pilotable aussi par le plugin $q.camera.open() (via QCameraProvider).
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { Icon } from "@iconify/vue"
import { icons } from "../lib/icons"
import { useOverlayBack } from "../lib/overlayBack"
import {
  cameraConstraints,
  cameraErrorInfo,
  cameraFileName,
  formatDuration,
  nextZoom,
  normalizeZoomLevels,
  pickVideoMimeType,
  videoExtension,
  zoomCrop,
} from "../lib/camera"
import type { CameraErrorInfo, CameraFacing, CameraMode, CameraResult } from "../lib/camera"
import QSpinner from "./QSpinner.vue"

interface Props {
  /** Ouvert (v-model) */
  modelValue?: boolean
  /** Mode : photo ou vidéo (v-model:mode) */
  mode?: CameraMode
  /** Caméra : frontale (`user`) ou arrière (`environment`) — v-model:facing-mode */
  facingMode?: CameraFacing
  /** Torche allumée (vrai/faux) — v-model:flash */
  flash?: boolean
  /** Enregistrer le son quand on filme (défaut : true) */
  audio?: boolean
  /** Miroir : `"auto"` = retourné uniquement en caméra frontale (défaut) */
  mirror?: boolean | "auto"
  /** Grille des tiers */
  grid?: boolean
  /** Retardateur (secondes) : 0 | 3 | 10 */
  timer?: 0 | 3 | 10
  /** Qualité JPEG (0–1), défaut 0.92 */
  quality?: number
  /** Durée max d'une vidéo (secondes), 0 = illimitée */
  maxDuration?: number
  /** Niveaux de zoom proposés par le bouton zoom (défaut : [1, 2]) */
  zoomLevels?: number[]
  /** Titre surchargé (sinon PICTURE en photo, VIDEO en vidéo) */
  title?: string
  /** Montrer l'engrenage de réglages */
  settings?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  mode: "photo",
  facingMode: "environment",
  flash: false,
  audio: true,
  mirror: "auto",
  grid: false,
  timer: 0,
  quality: 0.92,
  maxDuration: 0,
  zoomLevels: () => [1, 2],
  title: "",
  settings: true,
})

const emit = defineEmits<{
  "update:modelValue": [value: boolean]
  "update:mode": [value: CameraMode]
  "update:facingMode": [value: CameraFacing]
  "update:flash": [value: boolean]
  /** Capture validée (✓) — photo ou vidéo */
  capture: [result: CameraResult]
  /** Fermé sans capture (×, Échap, retour navigateur) */
  cancel: []
  /** Erreur d'accès caméra */
  error: [error: CameraErrorInfo]
}>()

const isOpen = computed({
  get: () => props.modelValue,
  set: (v) => emit("update:modelValue", v),
})

// « Retour » navigateur → ferme la caméra au lieu de naviguer
useOverlayBack(isOpen, () => { isOpen.value = false }, "QCamera")

// — État monté par la session (réinitialisé à chaque ouverture) —
const videoEl = ref<HTMLVideoElement | null>(null)
const stream = ref<MediaStream | null>(null)
const status = ref<"idle" | "starting" | "live" | "error">("idle")
const errorInfo = ref<CameraErrorInfo | null>(null)
const modeState = ref<CameraMode>(props.mode)
const facingState = ref<CameraFacing>(props.facingMode)
const flashState = ref<boolean>(props.flash)
const gridState = ref<boolean>(props.grid)
const timerState = ref<number>(props.timer)
const mirrorState = ref<boolean | "auto">(props.mirror)
const settingsOpen = ref(false)
const countdown = ref(0)
const result = ref<CameraResult | null>(null)

const torchSupported = ref(false)
const nativeZoom = ref(false)
const zoomLevelsList = computed(() => normalizeZoomLevels(props.zoomLevels))
const zoomState = ref(1)
const zoomAvailable = computed(() => zoomLevelsList.value.length > 1)

const mirrored = computed(() => {
  if (mirrorState.value === "auto") return facingState.value === "user"
  return mirrorState.value
})

const videoStyle = computed<Record<string, string> | undefined>(() => {
  const parts: string[] = []
  if (mirrored.value) parts.push("scaleX(-1)")
  // Zoom numérique : zoom matériel si la caméra le supporte (appliqué à la piste),
  // sinon on agrandit l'aperçu (et on recadre à la capture)
  if (!nativeZoom.value && zoomState.value > 1) parts.push(`scale(${zoomState.value})`)
  return parts.length ? { transform: parts.join(" ") } : undefined
})

const titleText = computed(() => {
  if (recording.value) return formatDuration(elapsed.value)
  return props.title || (modeState.value === "video" ? "VIDEO" : "PICTURE")
})

const shutterLabel = computed(() => {
  if (modeState.value === "video") return recording.value ? "Arrêter l'enregistrement" : "Démarrer l'enregistrement"
  return "Prendre une photo"
})

// — Flux vidéo —
let streamToken = 0
let closing = false

function stopStream() {
  const s = stream.value
  if (s) for (const track of s.getTracks()) track.stop()
  stream.value = null
  if (videoEl.value) videoEl.value.srcObject = null
  torchSupported.value = false
  nativeZoom.value = false
}

async function startStream() {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    errorInfo.value = cameraErrorInfo({ name: "NotSupportedError" })
    status.value = "error"
    emit("error", errorInfo.value)
    return
  }
  stopStream()
  const token = ++streamToken
  status.value = "starting"
  errorInfo.value = null
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      video: cameraConstraints({ facingMode: facingState.value }).video,
      audio: modeState.value === "video" && props.audio,
    })
    // Flux périmé (fermeture, bascule rapide) → on libère la caméra
    if (token !== streamToken || !isOpen.value) {
      for (const track of s.getTracks()) track.stop()
      return
    }
    stream.value = s
    await nextTick()
    if (videoEl.value) {
      videoEl.value.srcObject = s
      videoEl.value.play().catch(() => {
        /* autoplay refusé : l'aperçu reste figé, la capture fonctionne */
      })
    }
    readCapabilities()
    status.value = "live"
  } catch (err) {
    if (token !== streamToken) return
    const info = cameraErrorInfo(err)
    errorInfo.value = info
    status.value = "error"
    emit("error", info)
  }
}

function readCapabilities() {
  const track = stream.value?.getVideoTracks()[0]
  if (!track || typeof track.getCapabilities !== "function") return
  const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean; zoom?: { min?: number; max?: number } }
  torchSupported.value = !!caps.torch
  const z = caps.zoom
  nativeZoom.value = !!z && typeof z.max === "number" && typeof z.min === "number" && z.max > z.min
  if (torchSupported.value && flashState.value) applyTorch(true)
  if (nativeZoom.value && zoomState.value > 1) applyZoom(zoomState.value)
}

async function applyTorch(on: boolean) {
  const track = stream.value?.getVideoTracks()[0]
  if (!track) return
  try {
    await track.applyConstraints({ advanced: [{ torch: on }] } as unknown as MediaTrackConstraints)
  } catch {
    /* torche refusée : le bouton reste sans effet */
  }
}

async function applyZoom(level: number) {
  if (!nativeZoom.value) return
  const track = stream.value?.getVideoTracks()[0]
  if (!track) return
  try {
    await track.applyConstraints({ advanced: [{ zoom: level }] } as unknown as MediaTrackConstraints)
  } catch {
    /* zoom matériel refusé : l'aperçu garde le dernier niveau valide */
  }
}

function toggleFlash() {
  if (!torchSupported.value || status.value !== "live") return
  flashState.value = !flashState.value
  emit("update:flash", flashState.value)
  applyTorch(flashState.value)
}

function flipCamera() {
  if (recording.value) return
  facingState.value = facingState.value === "user" ? "environment" : "user"
  emit("update:facingMode", facingState.value)
  flashState.value = false
  zoomState.value = 1
  startStream()
}

function cycleZoom() {
  if (!zoomAvailable.value) return
  zoomState.value = nextZoom(zoomLevelsList.value, zoomState.value)
  applyZoom(zoomState.value)
}

function toggleMode() {
  if (recording.value) return
  const next: CameraMode = modeState.value === "photo" ? "video" : "photo"
  modeState.value = next
  emit("update:mode", next)
  // Le mode vidéo demande la piste audio → on rouvre le flux
  if (isOpen.value) startStream()
}

function toggleSettings() {
  settingsOpen.value = !settingsOpen.value
}

function toggleMirror() {
  mirrorState.value = !mirrored.value
}

// — Retardateur —
let countdownTimer: ReturnType<typeof setInterval> | null = null

function cancelCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer)
    countdownTimer = null
  }
  countdown.value = 0
}

function runCountdown(done: () => void) {
  cancelCountdown()
  countdown.value = timerState.value
  countdownTimer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) {
      cancelCountdown()
      done()
    }
  }, 1000)
}

// — Capture photo (canvas → JPEG) —
const clampQuality = (q: number) => (Number.isFinite(q) ? Math.min(1, Math.max(0.1, q)) : 0.92)

function releaseResult() {
  if (result.value) URL.revokeObjectURL(result.value.url)
  result.value = null
}

async function takePhoto() {
  const v = videoEl.value
  if (!v || !v.videoWidth || !v.videoHeight) return

  // Zoom matériel déjà appliqué à la piste ; sinon on recadre l'image
  const crop = nativeZoom.value ? zoomCrop(v.videoWidth, v.videoHeight, 1) : zoomCrop(v.videoWidth, v.videoHeight, zoomState.value)
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(crop.sw))
  canvas.height = Math.max(1, Math.round(crop.sh))
  const ctx = canvas.getContext("2d")
  if (!ctx) return

  ctx.save()
  if (mirrored.value) {
    ctx.translate(canvas.width, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(v, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, canvas.width, canvas.height)
  ctx.restore()

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", clampQuality(props.quality)))
  if (!blob) return
  const file = new File([blob], cameraFileName("photo", new Date(), "jpg"), { type: "image/jpeg" })
  releaseResult()
  result.value = {
    type: "photo",
    file,
    blob,
    url: URL.createObjectURL(blob),
    width: canvas.width,
    height: canvas.height,
    mirrored: mirrored.value,
    zoom: zoomState.value,
  }
}

// — Enregistrement vidéo (MediaRecorder) —
const recording = ref(false)
const elapsed = ref(0)
let recorder: MediaRecorder | null = null
let chunks: Blob[] = []
let recStart = 0
let recInterval: ReturnType<typeof setInterval> | null = null

function clearRecInterval() {
  if (recInterval) {
    clearInterval(recInterval)
    recInterval = null
  }
}

function startRecording() {
  const s = stream.value
  if (!s || typeof MediaRecorder === "undefined") return
  const mime = pickVideoMimeType((m) => MediaRecorder.isTypeSupported(m))
  try {
    recorder = mime ? new MediaRecorder(s, { mimeType: mime }) : new MediaRecorder(s)
  } catch {
    try {
      recorder = new MediaRecorder(s)
    } catch {
      return
    }
  }
  chunks = []
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size) chunks.push(e.data)
  }
  recorder.onstop = () => finishRecording()
  recorder.start()
  recording.value = true
  recStart = Date.now()
  elapsed.value = 0
  recInterval = setInterval(() => {
    elapsed.value = Date.now() - recStart
    if (props.maxDuration > 0 && elapsed.value >= props.maxDuration * 1000) stopRecording()
  }, 200)
}

function stopRecording() {
  if (recorder && recorder.state !== "inactive") {
    recorder.stop() // → onstop → finishRecording()
  }
}

function finishRecording() {
  const ms = Date.now() - recStart
  clearRecInterval()
  recording.value = false
  elapsed.value = 0
  const rec = recorder
  recorder = null
  if (closing || !isOpen.value) {
    chunks = []
    return
  }
  const mime = rec?.mimeType || "video/webm"
  const blob = new Blob(chunks, { type: mime })
  chunks = []
  if (!blob.size) return
  const ext = videoExtension(mime)
  const type = mime.split(";")[0] || "video/webm"
  const file = new File([blob], cameraFileName("video", new Date(), ext), { type })
  const v = videoEl.value
  releaseResult()
  result.value = {
    type: "video",
    file,
    blob,
    url: URL.createObjectURL(blob),
    width: v?.videoWidth,
    height: v?.videoHeight,
    duration: ms,
    mirrored: mirrored.value,
    zoom: zoomState.value,
  }
}

/** Coupe l'enregistrement sans produire de résultat (fermeture, démontage) */
function abortRecording() {
  clearRecInterval()
  if (recorder) {
    recorder.onstop = null
    recorder.ondataavailable = null
    if (recorder.state !== "inactive") {
      try {
        recorder.stop()
      } catch {
        /* déjà arrêté */
      }
    }
    recorder = null
  }
  chunks = []
  recording.value = false
  elapsed.value = 0
}

// — Obturateur —
function onShutter() {
  if (status.value !== "live" || countdown.value > 0 || !isOpen.value) return
  if (modeState.value === "video") {
    if (recording.value) stopRecording()
    else startRecording()
    return
  }
  if (timerState.value > 0) runCountdown(() => { void takePhoto() })
  else void takePhoto()
}

// — Écran de résultat —
function retake() {
  releaseResult()
}

function confirmResult() {
  const r = result.value
  if (!r) return
  captured = true
  emit("capture", r)
  isOpen.value = false
}

function downloadResult() {
  const r = result.value
  if (!r) return
  const a = document.createElement("a")
  a.href = r.url
  a.download = r.file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
}

async function shareResult() {
  const r = result.value
  if (!r) return
  const nav = typeof navigator !== "undefined" ? (navigator as Navigator & { canShare?: (d: unknown) => boolean }) : null
  if (nav && typeof nav.share === "function") {
    const data = { files: [r.file], title: r.file.name }
    if (typeof nav.canShare !== "function" || nav.canShare({ files: [r.file] })) {
      try {
        await nav.share(data)
        return
      } catch (e) {
        if ((e as { name?: string })?.name === "AbortError") return // partage annulé par l'utilisateur
      }
    }
  }
  downloadResult() // repli : pas de Web Share avec fichiers → téléchargement
}

// — Session —
let captured = false

function teardown() {
  cancelCountdown()
  closing = true
  abortRecording()
  stopStream()
  releaseResult()
  settingsOpen.value = false
  status.value = "idle"
  closing = false
}

function begin() {
  captured = false
  settingsOpen.value = false
  releaseResult()
  modeState.value = props.mode
  facingState.value = props.facingMode
  flashState.value = props.flash
  gridState.value = props.grid
  timerState.value = props.timer
  mirrorState.value = props.mirror
  zoomState.value = zoomLevelsList.value[0] ?? 1
  status.value = "starting"
  errorInfo.value = null
  void startStream()
}

watch(isOpen, (v) => {
  if (v) begin()
  else {
    const cancelled = !captured
    teardown()
    if (cancelled) emit("cancel")
    captured = false
  }
})

watch(
  () => props.modelValue,
  (v) => {
    if (typeof document !== "undefined") document.body.style.overflow = v ? "hidden" : ""
  },
  { immediate: true },
)

// — Clavier : Échap ferme, Espace déclenche l'obturateur —
function onKeydown(e: KeyboardEvent) {
  if (!isOpen.value) return
  if (e.key === "Escape") {
    e.preventDefault()
    isOpen.value = false
    return
  }
  if (e.key === " " || e.key === "Enter") {
    const target = e.target as HTMLElement | null
    if (target && typeof target.closest === "function" && target.closest("button")) return
    e.preventDefault()
    onShutter()
  }
}

onMounted(() => {
  if (typeof document !== "undefined") document.addEventListener("keydown", onKeydown)
  if (props.modelValue) begin()
})

onBeforeUnmount(() => {
  if (typeof document !== "undefined") {
    document.removeEventListener("keydown", onKeydown)
    document.body.style.overflow = ""
  }
  teardown()
})
</script>

<template>
  <Teleport to="body">
    <Transition name="q-camera-fade">
      <div
        v-if="isOpen"
        class="q-camera"
        :class="[`q-camera--${modeState}`, { 'q-camera--captured': !!result, 'q-camera--recording': recording }]"
        role="dialog"
        aria-modal="true"
      >
        <!-- Aperçu live -->
        <div v-show="!result" class="q-camera__stage">
          <video
            ref="videoEl"
            class="q-camera__video"
            :style="videoStyle"
            autoplay
            playsinline
            muted
          />

          <div v-if="gridState && status === 'live'" class="q-camera__grid" aria-hidden="true">
            <span /><span /><span /><span />
          </div>

          <!-- Barre haute : fermer / titre / réglages -->
          <div class="q-camera__top">
            <button type="button" class="q-camera__round" aria-label="Fermer" @click="isOpen = false">
              <Icon :icon="icons.x" />
            </button>
            <span class="q-camera__title" :class="{ 'q-camera__title--recording': recording }">{{ titleText }}</span>
            <button
              v-if="settings"
              type="button"
              class="q-camera__round"
              :class="{ 'q-camera__round--active': settingsOpen }"
              aria-label="Réglages"
              :aria-expanded="settingsOpen"
              @click="toggleSettings"
            >
              <Icon :icon="icons.settings" />
            </button>
            <span v-else class="q-camera__top-spacer" />
          </div>

          <!-- Panneau de réglages -->
          <div v-if="settingsOpen" class="q-camera__settings" role="group" aria-label="Réglages caméra">
            <div class="q-camera__setting">
              <span>Grille</span>
              <button
                type="button"
                role="switch"
                class="q-camera__switch"
                :class="{ 'q-camera__switch--on': gridState }"
                :aria-checked="gridState"
                aria-label="Grille des tiers"
                @click="gridState = !gridState"
              >
                <span class="q-camera__switch-dot" />
              </button>
            </div>
            <div class="q-camera__setting">
              <span>Miroir</span>
              <button
                type="button"
                role="switch"
                class="q-camera__switch"
                :class="{ 'q-camera__switch--on': mirrored }"
                :aria-checked="mirrored"
                aria-label="Miroir"
                @click="toggleMirror"
              >
                <span class="q-camera__switch-dot" />
              </button>
            </div>
            <div class="q-camera__setting">
              <span>Retardateur</span>
              <span class="q-camera__chips">
                <button
                  v-for="t in [0, 3, 10]"
                  :key="t"
                  type="button"
                  class="q-camera__chip"
                  :class="{ 'q-camera__chip--on': timerState === t }"
                  @click="timerState = t"
                >
                  {{ t === 0 ? "Off" : `${t}s` }}
                </button>
              </span>
            </div>
          </div>

          <!-- Colonne de droite : flash / bascule / zoom / mode -->
          <div v-if="status === 'live'" class="q-camera__side">
            <button
              type="button"
              class="q-camera__round"
              :class="{ 'q-camera__round--off': !flashState }"
              :disabled="!torchSupported"
              :aria-pressed="flashState"
              :aria-label="flashState ? 'Désactiver le flash' : 'Activer le flash'"
              @click="toggleFlash"
            >
              <Icon :icon="flashState ? icons.zap : icons.zapOff" />
            </button>
            <button
              type="button"
              class="q-camera__round"
              aria-label="Changer de caméra"
              :disabled="recording"
              @click="flipCamera"
            >
              <Icon :icon="icons.switchCamera" />
            </button>
            <button
              type="button"
              class="q-camera__round q-camera__zoom"
              aria-label="Zoom"
              :disabled="!zoomAvailable || recording"
              @click="cycleZoom"
            >
              {{ zoomState }}×
            </button>
            <button
              type="button"
              class="q-camera__round"
              :aria-label="modeState === 'photo' ? 'Passer en vidéo' : 'Passer en photo'"
              :disabled="recording"
              @click="toggleMode"
            >
              <Icon :icon="modeState === 'photo' ? icons.video : icons.camera" />
            </button>
          </div>

          <!-- Démarrage / erreur -->
          <div v-if="status === 'starting'" class="q-camera__state">
            <QSpinner type="tail" :size="36" color="#ffffff" />
          </div>

          <div v-else-if="status === 'error'" class="q-camera__state q-camera__state--error">
            <Icon :icon="icons.cameraOff" class="q-camera__error-icon" />
            <p class="q-camera__error-text">{{ errorInfo?.message }}</p>
            <button type="button" class="q-camera__retry" @click="startStream()">Réessayer</button>
          </div>

          <!-- Compte à rebours du retardateur -->
          <div v-if="countdown > 0" class="q-camera__countdown" aria-live="assertive">{{ countdown }}</div>

          <!-- Obturateur -->
          <div v-if="status !== 'error'" class="q-camera__bottom">
            <button
              type="button"
              class="q-camera__shutter"
              :class="{
                'q-camera__shutter--video': modeState === 'video',
                'q-camera__shutter--recording': recording,
              }"
              :disabled="status !== 'live' || countdown > 0"
              :aria-label="shutterLabel"
              @click="onShutter"
            >
              <span class="q-camera__shutter-inner" />
            </button>
          </div>
        </div>

        <!-- Écran de résultat -->
        <div v-if="result" class="q-camera__result">
          <img
            v-if="result.type === 'photo'"
            :src="result.url"
            class="q-camera__result-media"
            alt="Photo capturée"
          />
          <video
            v-else
            :src="result.url"
            class="q-camera__result-media"
            controls
            autoplay
            loop
            playsinline
          />

          <div class="q-camera__result-bar">
            <button type="button" class="q-camera__round" aria-label="Reprendre" @click="retake">
              <Icon :icon="icons.x" />
            </button>
            <div class="q-camera__result-actions">
              <button type="button" class="q-camera__round" aria-label="Télécharger" @click="downloadResult">
                <Icon :icon="icons.download" />
              </button>
              <button type="button" class="q-camera__round" aria-label="Partager" @click="shareResult">
                <Icon :icon="icons.share" />
              </button>
              <button
                type="button"
                class="q-camera__round q-camera__round--confirm"
                aria-label="Utiliser"
                @click="confirmResult"
              >
                <Icon :icon="icons.check" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
