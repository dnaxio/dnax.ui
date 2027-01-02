<script setup lang="ts">
// QThinking — un orbite en pointillés qui dit ce que fait un agent (ThinkingOrb des
// AI components de panelui). Un spinner dit « occupé » ; celui-ci dit QUEL genre
// d'occupation : particules sur orbites pour le travail en cours, méridien de
// balayage pour une recherche, bandes qui se mélangent puis se résolvent…
//
// Stricto monochrome : `--foreground` par défaut, donc l'orbite s'inverse avec le
// thème. La géométrie est purement 3D (points sur une sphère, rotation, basculement,
// projection orthographique) et calculée dans `lib/thinking.ts` ; chaque image est
// rendue en `THINKING_BUCKETS` chemins (un par niveau d'encre, du plus pâle au plus
// fort — l'ordre des niveaux est l'ordre de profondeur).
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from "vue"
import { cn } from "../lib/utils"
import { useConfigLang } from "../lib/useComponentProps"
import {
  THINKING_BUCKETS,
  THINKING_STILL_FRAME,
  normalizeThinkingSize,
  normalizeThinkingSpeed,
  normalizeThinkingState,
  thinkingBucketOpacity,
  thinkingFrame,
  thinkingLabel,
  thinkingProfile,
  thinkingStillFrame,
} from "../lib/thinking"
import type { ThinkingState } from "../lib/thinking"

interface Props {
  /** Quel des six états montrer (défaut : working) */
  state?: ThinkingState
  /** Côté de l'orbite en pixels (défaut : 64). ≤ 32 px → le petit réglage (moins de points, plus gros, plus rapides) */
  size?: number
  /** Multiplicateur de la vitesse propre à l'état (défaut : 1) */
  speed?: number
  /** Fige sur l'image courante (une orbite figée n'est pas une orbite vide) */
  paused?: boolean
  /** Couleur d'encre — défaut : le premier plan du thème */
  color?: string
  /** Libellé accessible (remplace celui de l'état) */
  accessibilityLabel?: string
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  state: "working",
  size: 64,
  speed: 1,
  paused: false,
  color: undefined,
  accessibilityLabel: undefined,
})

const lang = useConfigLang()

const stateN = computed(() => normalizeThinkingState(props.state))
const sizeN = computed(() => normalizeThinkingSize(props.size))
const speedN = computed(() => normalizeThinkingSpeed(props.speed))
const profile = computed(() => thinkingProfile(stateN.value, sizeN.value))

const ink = computed(() => props.color || "var(--foreground, #1d1d1d)")
const label = computed(() => props.accessibilityLabel || thinkingLabel(stateN.value, lang.value))

// Chaque image = un tableau de chemins (un par niveau d'encre). L'image initiale est
// une image représentative : c'est aussi ce que rend le serveur (SSR) et ce que voit
// un lecteur qui préfère réduire les animations.
const paths = shallowRef<string[]>(thinkingStillFrame(stateN.value, sizeN.value))

const clock = ref(0)

// `prefers-reduced-motion` : on bascule sur une image fixe (jamais du vide).
const reduced = ref(false)
let media: MediaQueryList | null = null

let raf = 0
let last = 0
let mounted = false

const animating = computed(() => !props.paused && !reduced.value)

const draw = (t: number) => {
  paths.value = thinkingFrame(stateN.value, sizeN.value, t)
}

const stop = () => {
  if (raf) cancelAnimationFrame(raf)
  raf = 0
  last = 0
}

const tick = (now: number) => {
  if (!last) {
    // premier tour : on pose juste le repère de temps
    last = now
    raf = requestAnimationFrame(tick)
    return
  }
  // Le temps écoulé est cumulé (et non déduit du total) pour que `speed` puisse
  // changer en cours de route sans que l'orbite saute ; une image perdue est
  // plafonnée à 48 ms — rejouée à plein régime, elle ferait une embardée.
  const delta = Math.min(now - last, 48) / 1000
  last = now
  clock.value += delta * profile.value.speed * speedN.value
  draw(clock.value)
  raf = requestAnimationFrame(tick)
}

const sync = () => {
  if (!mounted) return
  stop()
  if (!animating.value) {
    draw(clock.value > 0 ? clock.value : THINKING_STILL_FRAME)
    return
  }
  raf = requestAnimationFrame(tick)
}

watch([animating, stateN, sizeN], sync)

const onReducedChange = () => {
  reduced.value = media?.matches ?? false
}

onMounted(() => {
  mounted = true
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    media = window.matchMedia("(prefers-reduced-motion: reduce)")
    reduced.value = media.matches
    media.addEventListener?.("change", onReducedChange)
  }
  sync()
})

onBeforeUnmount(() => {
  mounted = false
  stop()
  media?.removeEventListener?.("change", onReducedChange)
})

const classes = computed(() => cn("q-thinking", props.class))
</script>

<template>
  <span
    :class="classes"
    role="img"
    :aria-label="label"
    :style="{ width: `${sizeN}px`, height: `${sizeN}px` }"
    v-bind="$attrs"
  >
    <svg
      class="q-thinking__svg"
      :width="sizeN"
      :height="sizeN"
      :viewBox="`0 0 ${sizeN} ${sizeN}`"
      aria-hidden="true"
      focusable="false"
    >
      <!-- du plus pâle au plus fort, c'est-à-dire du plus loin au plus près :
           l'encre vient de la profondeur, l'ordre des niveaux EST l'ordre de profondeur -->
      <path
        v-for="(_, index) in THINKING_BUCKETS"
        :key="index"
        :d="paths[index] ?? ''"
        :fill="ink"
        :fill-opacity="thinkingBucketOpacity(index)"
      />
    </svg>
  </span>
</template>
