<script setup lang="ts">
// QTextAnimationRotating — une phrase remplacée par la suivante : celle qui part
// s'en va vers le haut, celle qui arrive vient du bas.
//
// La boîte est dimensionnée par la PLUS LONGUE phrase, pas par celle qui est
// affichée : une boîte qui change de taille à chaque mot fait sauter la ligne
// autour, ce qui distingue plus que l'effet n'intéresse. En CSS, une grille à
// une seule cellule où toutes les phrases sont superposées (grid-area: 1 / 1)
// prend naturellement la taille de la plus grande — aucun gabarit à mesurer.
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { cn } from "../lib/utils"
import { TA_DEFAULTS, textAnimationPhrases, textAnimationStill } from "../lib/textAnimation"
import { usePrefersReducedMotion } from "../lib/reducedMotion"
import { qTextAnimationKey } from "./QTextAnimation.vue"

interface Props {
  /** Les phrases à faire tourner. Une seule chaîne ne tourne jamais (c'est un état valide) */
  text?: string | string[]
  /** Combien de temps chaque phrase reste, en ms */
  duration?: number
  /** Millisecondes avant le premier changement */
  delay?: number
  /** Animer (false : phrase finale / première tout de suite) */
  enabled?: boolean
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  text: undefined,
  duration: undefined,
  delay: undefined,
  enabled: undefined,
})

const ctx = inject(qTextAnimationKey, null)
const reduced = usePrefersReducedMotion()

const phrases = computed(() => textAnimationPhrases(props.text))
const period = computed(() => props.duration ?? ctx?.value.duration ?? TA_DEFAULTS.rotatingDuration)
const wait = computed(() => props.delay ?? ctx?.value.delay ?? TA_DEFAULTS.delay)
const still = computed(() => textAnimationStill(props.enabled ?? ctx?.value.enabled, reduced.value))

/** Phrase affichée */
const index = ref(0)
/** Phrase en train de sortir (classe d'animation de sortie, le temps qu'elle joue) */
const leaving = ref(-1)

let startTimer: ReturnType<typeof setTimeout> | undefined
let interval: ReturnType<typeof setInterval> | undefined
let leaveTimer: ReturnType<typeof setTimeout> | undefined

const clear = () => {
  if (startTimer) clearTimeout(startTimer)
  if (interval) clearInterval(interval)
  if (leaveTimer) clearTimeout(leaveTimer)
  startTimer = interval = leaveTimer = undefined
}

const advance = () => {
  if (phrases.value.length < 2) return
  leaving.value = index.value
  index.value = (index.value + 1) % phrases.value.length
  if (leaveTimer) clearTimeout(leaveTimer)
  leaveTimer = setTimeout(() => {
    leaving.value = -1
  }, 320)
}

const start = () => {
  clear()
  if (phrases.value.length < 2 || still.value) {
    index.value = 0
    leaving.value = -1
    return
  }
  index.value = 0
  leaving.value = -1
  startTimer = setTimeout(() => {
    advance()
    interval = setInterval(advance, Math.max(1, period.value))
  }, Math.max(0, wait.value) + Math.max(1, period.value))
}

// La rotation ne démarre qu'au montage (côté client) : rien de programmé au SSR.
const ready = ref(false)
onMounted(() => {
  ready.value = true
})

watch(
  () => [phrases.value.join("\u0000"), period.value, wait.value, still.value, ready.value].join("\u0001"),
  () => {
    if (ready.value) start()
  },
  { immediate: true },
)

onBeforeUnmount(clear)

const classes = computed(() => cn("q-ta__rotating", props.class))
</script>

<template>
  <span :class="classes" v-bind="$attrs">
    <span
      v-for="(phrase, at) in phrases"
      :key="at"
      class="q-ta__phrase"
      :class="{
        'q-ta__phrase--active': at === index,
        'q-ta__phrase--leaving': at === leaving,
        'q-ta__phrase--still': still,
      }"
      :aria-hidden="at === index ? undefined : 'true'"
    >{{ phrase }}</span>
  </span>
</template>
