<script setup lang="ts">
// QTextAnimationCounting — un nombre qui compte jusqu'à lui-même.
//
// Le texte est réécrit depuis une boucle d'animation (rAF) et non par un rendu de
// composant par image : seul le nombre ARRONDI change, ce qui fait une poignée
// d'écritures sur tout le trajet. `formatOptions` passe tel quel à
// `Intl.NumberFormat` (devise, pourcentage, milliers groupés) ; sur un moteur dont
// l'`Intl` ne sait pas, le nombre retombe sur une chaîne point fixe au lieu de lever.
//
// Le lecteur d'écran reçoit la VALEUR FINALE (`aria-label`), pas le défilement.
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { cn } from "../lib/utils"
import {
  TA_DEFAULTS,
  clamp01,
  countValue,
  formatCount,
  textAnimationStill,
} from "../lib/textAnimation"
import { usePrefersReducedMotion } from "../lib/reducedMotion"
import { qTextAnimationKey } from "./QTextAnimation.vue"

interface Props {
  /** Où le nombre arrive */
  value?: number
  /** D'où il part (défaut : 0) */
  from?: number
  /** Combien de temps prend tout le trajet, en ms */
  duration?: number
  /** Millisecondes avant de commencer */
  delay?: number
  /** Chiffres après la virgule */
  decimals?: number
  /** Format du nombre, en options d'`Intl.NumberFormat` (devise, pourcentage…) */
  formatOptions?: Intl.NumberFormatOptions
  /** Animer (false : la valeur finale tout de suite) */
  enabled?: boolean
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  value: 0,
  from: 0,
  duration: undefined,
  delay: undefined,
  decimals: 0,
  formatOptions: undefined,
  enabled: undefined,
})

const ctx = inject(qTextAnimationKey, null)
const reduced = usePrefersReducedMotion()

const span = computed(() => props.duration ?? ctx?.value.duration ?? TA_DEFAULTS.countingDuration)
const wait = computed(() => props.delay ?? ctx?.value.delay ?? TA_DEFAULTS.delay)
const still = computed(() => textAnimationStill(props.enabled ?? ctx?.value.enabled, reduced.value))

const target = computed(() => (Number.isFinite(props.value) ? props.value : 0))
const start = computed(() => (Number.isFinite(props.from) ? props.from : 0))

/** Valeur affichée (arrondie aux décimales demandées) — au rendu serveur : la valeur finale */
const shown = ref(target.value)

/** Nombre tel qu'il doit être affiché (valeur arrondie → texte) */
const text = computed(() => formatCount(shown.value, props.decimals, props.formatOptions))
/** Valeur finale : ce que le lecteur d'écran annonce */
const finalLabel = computed(() => formatCount(target.value, props.decimals, props.formatOptions))

let raf = 0
let timer: ReturnType<typeof setTimeout> | undefined

const stop = () => {
  if (raf) cancelAnimationFrame(raf)
  raf = 0
  if (timer) clearTimeout(timer)
  timer = undefined
}

// Seul le nombre arrondi est écrit (une poignée de fois sur le trajet) : pendant
// le reste du temps, la ref ne bouge pas et le DOM non plus.
const factor = computed(() => 10 ** Math.max(0, Math.trunc(props.decimals)))

const round = (value: number) => Math.round(value * factor.value) / factor.value

const play = () => {
  stop()
  if (still.value) {
    shown.value = target.value
    return
  }
  shown.value = start.value
  const from = start.value
  const to = target.value
  const duration = Math.max(1, span.value)
  let startedAt = 0

  const tick = (now: number) => {
    if (!startedAt) startedAt = now
    const t = clamp01((now - startedAt) / duration)
    const next = round(countValue(from, to, t))
    if (next !== shown.value) shown.value = next
    if (t < 1) raf = requestAnimationFrame(tick)
    else shown.value = to
  }

  timer = setTimeout(() => {
    timer = undefined
    raf = requestAnimationFrame(tick)
  }, Math.max(0, wait.value))
}

// Le comptage ne démarre qu'au montage (côté client) : au rendu serveur, la valeur
// finale est déjà affichée et rien n'est programmé.
const ready = ref(false)
onMounted(() => {
  ready.value = true
})

watch(
  () =>
    [target.value, start.value, span.value, wait.value, props.decimals, still.value, ready.value].join("\u0001"),
  () => {
    if (ready.value) play()
  },
  { immediate: true },
)

onBeforeUnmount(stop)

const classes = computed(() => cn("q-ta__counting", props.class))
</script>

<template>
  <span :class="classes" :aria-label="finalLabel" v-bind="$attrs">{{ text }}</span>
</template>
