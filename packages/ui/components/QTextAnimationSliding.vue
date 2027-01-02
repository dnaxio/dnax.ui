<script setup lang="ts">
// QTextAnimationSliding — un odomètre : chaque chiffre est une colonne de dix et
// chaque colonne roule vers celui qu'elle doit montrer. Ajoutez 137 à 1 024 : la
// colonne des centaines voyage, celle des milliers reste immobile — c'est ce qui
// fait lire un compteur plutôt qu'un nombre remplacé.
//
// Rien n'est mesuré : une colonne fait dix chiffres de haut et on la déplace d'un
// pourcentage de sa propre hauteur (`--q-ta-shift`), donc un chiffre se pose dans
// la fenêtre quelle que soit la taille de police. Un `0` invisible, resté dans le
// flux, donne à la fenêtre la hauteur et la largeur d'un chiffre dans la police
// courante.
//
// Le nombre est annoncé d'un bloc (`aria-label`), pas comme des colonnes de dix.
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { cn } from "../lib/utils"
import {
  TA_DEFAULTS,
  TA_DIGIT_ROWS,
  slidingParts,
  textAnimationStill,
} from "../lib/textAnimation"
import { usePrefersReducedMotion } from "../lib/reducedMotion"
import { qTextAnimationKey } from "./QTextAnimation.vue"

interface Props {
  /** Le nombre à montrer. Chaque chiffre roule indépendamment vers sa valeur */
  value?: number
  /** Chiffres après la virgule */
  decimals?: number
  /** Compléter la partie entière à ce nombre de chiffres (zéros de tête) */
  padStart?: number
  /** Un séparateur tous les trois chiffres — « » pour 1 024 (espace), « , » pour 1,024 */
  thousandSeparator?: string
  /** Le signe décimal */
  decimalSeparator?: string
  /** Classe(s) des chiffres */
  textClass?: string
  /** Millisecondes avant que la roulade démarre */
  delay?: number
  /** Durée de la roulade d'un chiffre, en ms (défaut 900 — ressort côté natif) */
  duration?: number
  /** Animer (false : les chiffres à leur place tout de suite) */
  enabled?: boolean
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  value: 0,
  decimals: TA_DEFAULTS.decimals,
  padStart: TA_DEFAULTS.padStart,
  thousandSeparator: undefined,
  decimalSeparator: TA_DEFAULTS.decimalSeparator,
  textClass: undefined,
  delay: undefined,
  duration: undefined,
  enabled: undefined,
})

const ctx = inject(qTextAnimationKey, null)
const reduced = usePrefersReducedMotion()

const still = computed(() => textAnimationStill(props.enabled ?? ctx?.value.enabled, reduced.value))
const wait = computed(() => props.delay ?? ctx?.value.delay ?? TA_DEFAULTS.delay)
const span = computed(() => props.duration ?? ctx?.value.duration ?? TA_DEFAULTS.slidingDuration)

const parts = computed(() =>
  slidingParts(props.value, {
    decimals: props.decimals,
    padStart: props.padStart,
    thousandSeparator: props.thousandSeparator,
    decimalSeparator: props.decimalSeparator,
  }),
)

/** Jetons rendus : le chiffre porte l'index de sa colonne (0, 1, 2… dans l'ordre des chiffres) */
const items = computed(() => {
  let digitIndex = 0
  return parts.value.tokens.map((token, position) => ({
    token,
    key: position,
    digitIndex: token.kind === "digit" ? digitIndex++ : -1,
  }))
})

/** Chiffre cible de chaque colonne */
const targets = computed(() =>
  parts.value.tokens.filter((token) => token.kind === "digit").map((token) => token.digit ?? 0),
)

/** Chiffre appliqué à chaque colonne (ce que la colonne affiche pendant la roulade).
 *  Au rendu serveur : les chiffres finaux (rien ne bouge sans JS). */
const applied = ref<number[]>([...targets.value])

let timer: ReturnType<typeof setTimeout> | undefined
let raf1 = 0
let raf2 = 0
/** Premier lancement : les colonnes partent de zéro (l'odomètre monte jusqu'à sa valeur) */
let first = true

const stop = () => {
  if (timer) clearTimeout(timer)
  if (raf1) cancelAnimationFrame(raf1)
  if (raf2) cancelAnimationFrame(raf2)
  timer = undefined
  raf1 = raf2 = 0
}

const play = () => {
  stop()
  const target = [...targets.value]
  if (still.value) {
    applied.value = target
    first = false
    return
  }
  if (first) {
    applied.value = target.map(() => 0)
    first = false
  } else if (applied.value.length !== target.length) {
    // Une colonne nouvelle (le nombre a gagné un chiffre) démarre à 0 et roule vers
    // sa valeur ; les colonnes existantes gardent leur chiffre courant.
    applied.value = target.map((_, i) => applied.value[i] ?? 0)
  }
  // Deux images avant de poser la cible : la première laisse le navigateur peindre
  // l'état de départ, la seconde déclenche la transition.
  raf1 = requestAnimationFrame(() => {
    raf1 = 0
    raf2 = requestAnimationFrame(() => {
      raf2 = 0
      timer = setTimeout(() => {
        timer = undefined
        applied.value = target
      }, Math.max(0, wait.value))
    })
  })
}

// La roulade ne démarre qu'au montage (côté client) : rien de programmé au SSR.
const ready = ref(false)
onMounted(() => {
  ready.value = true
})

watch(
  () => [targets.value.join(","), still.value, ready.value].join("|"),
  () => {
    if (ready.value) play()
  },
  { immediate: true },
)

onBeforeUnmount(stop)

const classes = computed(() => cn("q-ta__digits", props.class))
const stripStyle = (digitIndex: number) => ({
  "--q-ta-shift": `-${(applied.value[digitIndex] ?? 0) * (100 / TA_DIGIT_ROWS)}%`,
  "--q-ta-duration": `${span.value}ms`,
})
</script>

<template>
  <span :class="classes" role="img" :aria-label="parts.label" v-bind="$attrs">
    <span v-if="parts.negative" class="q-ta__char" :class="textClass" aria-hidden="true">−</span>
    <template v-for="item in items" :key="item.key">
      <span v-if="item.token.kind === 'digit'" class="q-ta__column" aria-hidden="true">
        <span class="q-ta__zero" :class="textClass">0</span>
        <span
          class="q-ta__strip"
          :class="[textClass, { 'q-ta__strip--still': still }]"
          :style="stripStyle(item.digitIndex)"
        >
          <span v-for="n in TA_DIGIT_ROWS" :key="n" class="q-ta__digit">{{ n - 1 }}</span>
        </span>
      </span>
      <span v-else class="q-ta__char" :class="textClass" aria-hidden="true">{{ item.token.char }}</span>
    </template>
  </span>
</template>
