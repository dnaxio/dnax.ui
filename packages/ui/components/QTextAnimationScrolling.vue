<script setup lang="ts">
// QTextAnimationScrolling — une colonne de valeurs qui défile devant une fenêtre et
// s'arrête sur l'une d'elles.
//
// La différence avec Sliding, c'est ce qu'on dit au lecteur : un odomètre dit
// « ce nombre a changé » ; une colonne qui défile devant ses voisines dit « ce
// nombre a été choisi sur une échelle », et les valeurs de chaque côté sont cette
// échelle. Pour une cible, un seuil, une quantité choisie — pour un simple
// changement de valeur, prenez l'autre.
//
// La fenêtre montre `around` valeurs de chaque côté de la valeur choisie (soit
// `rows = 2 × around + 1` rangs) et la valeur se pose AU MILIEU : la colonne
// s'arrête `around` rangs avant son propre index. S'arrêter sur l'index la
// collerait au bord haut, tout le reste en dessous, ce qui se lit comme un
// dépassement.
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { cn } from "../lib/utils"
import {
  TA_DEFAULTS,
  formatCount,
  scrollingScale,
  textAnimationStill,
} from "../lib/textAnimation"
import { usePrefersReducedMotion } from "../lib/reducedMotion"
import { qTextAnimationKey } from "./QTextAnimation.vue"

interface Props {
  /** La valeur sur laquelle se poser */
  value?: number
  /** L'écart entre les valeurs autour d'elle */
  step?: number
  /** Combien de valeurs montrer au-dessus et en dessous de celle de la fenêtre */
  around?: number
  /** Combien de temps prend le trajet, en ms */
  duration?: number
  /** Millisecondes avant que ça démarre */
  delay?: number
  /** Format de chaque valeur, en options d'`Intl.NumberFormat` */
  formatOptions?: Intl.NumberFormatOptions
  /** Classe(s) des valeurs */
  textClass?: string
  /** Bande derrière la valeur de la fenêtre, pour la distinguer de l'échelle autour */
  highlight?: boolean
  /** Classe(s) de cette bande */
  highlightClass?: string
  /**
   * Dans quoi le haut et le bas de la fenêtre s'estompent : un jeton de thème
   * (`--background`, `--card`) ou n'importe quelle couleur. Il faut le dire : le
   * fondu est PEINT, il ne peut être de la bonne couleur que s'il a la couleur de
   * ce qui est derrière. `false` le coupe (surface qui n'est pas d'une seule couleur).
   */
  fadeColor?: string | false
  /** Animer (false : la valeur finale, à sa place, tout de suite) */
  enabled?: boolean
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  value: 0,
  step: TA_DEFAULTS.step,
  around: TA_DEFAULTS.around,
  duration: undefined,
  delay: undefined,
  formatOptions: undefined,
  textClass: undefined,
  highlight: false,
  highlightClass: undefined,
  fadeColor: "--background",
  enabled: undefined,
})

const ctx = inject(qTextAnimationKey, null)
const reduced = usePrefersReducedMotion()

const span = computed(() => props.duration ?? ctx?.value.duration ?? TA_DEFAULTS.scrollingDuration)
const wait = computed(() => props.delay ?? ctx?.value.delay ?? TA_DEFAULTS.delay)
const still = computed(() => textAnimationStill(props.enabled ?? ctx?.value.enabled, reduced.value))

const scale = computed(() => scrollingScale(props.value, props.step, props.around))

/** Rang visible en haut de la fenêtre (0 = la cible). Au rendu serveur : la cible,
 *  donc la valeur choisie au centre de la fenêtre — rien ne bouge sans JS. */
const offset = ref(scale.value.target)

let timer: ReturnType<typeof setTimeout> | undefined
let raf1 = 0
let raf2 = 0

const stop = () => {
  if (timer) clearTimeout(timer)
  if (raf1) cancelAnimationFrame(raf1)
  if (raf2) cancelAnimationFrame(raf2)
  timer = undefined
  raf1 = raf2 = 0
}

const play = () => {
  stop()
  if (still.value) {
    offset.value = scale.value.target
    return
  }
  offset.value = 0
  // Deux images avant de poser la cible : la première laisse le navigateur peindre
  // l'état 0, la seconde déclenche la transition — sans elles, il n'y a pas de
  // transition du tout (les deux styles tombent dans la même image).
  raf1 = requestAnimationFrame(() => {
    raf1 = 0
    raf2 = requestAnimationFrame(() => {
      raf2 = 0
      timer = setTimeout(() => {
        timer = undefined
        offset.value = scale.value.target
      }, Math.max(0, wait.value))
    })
  })
}

// Le défilement ne démarre qu'au montage (côté client) : rien de programmé au SSR.
const ready = ref(false)
onMounted(() => {
  ready.value = true
})

watch(
  () => [props.value, props.step, props.around, still.value, ready.value].join("|"),
  () => {
    if (ready.value) play()
  },
  { immediate: true },
)

onBeforeUnmount(stop)

const classes = computed(() => cn("q-ta__scrolling", props.class))
const format = (entry: number) => formatCount(entry, 0, props.formatOptions)

/** Décalage de la colonne, en % de sa propre hauteur (une valeur = 1/values.length) */
const stripStyle = computed(() => ({
  "--q-ta-shift": `-${(offset.value / Math.max(1, scale.value.values.length)) * 100}%`,
  "--q-ta-duration": `${span.value}ms`,
}))

const fade = computed(() => (props.fadeColor === false ? undefined : props.fadeColor))
const fadeStyle = computed(() => {
  if (props.fadeColor === false) return {}
  const color = String(props.fadeColor).startsWith("--") ? `var(${props.fadeColor})` : props.fadeColor
  return { "--q-ta-fade": color }
})

const bandStyle = computed(() => ({
  top: `${scale.value.bandTop}%`,
  height: `${scale.value.bandHeight}%`,
}))

const fadeHeight = computed(() => `${scale.value.bandTop}%`)

const finalLabel = computed(() => formatCount(props.value, 0, props.formatOptions))
</script>

<template>
  <span :class="classes" role="img" :aria-label="finalLabel" :style="fadeStyle" v-bind="$attrs">
    <!-- les `rows` valeurs invisibles, dans le flux : la fenêtre fait la hauteur
         du nombre de rangs demandés, à la hauteur que la police leur donne -->
    <span class="q-ta__rows" aria-hidden="true">
      <span v-for="n in scale.rows" :key="n" class="q-ta__value" :class="textClass">0</span>
    </span>

    <!-- derrière la colonne : la valeur se lit par-dessus, pas à travers -->
    <span
      v-if="highlight"
      class="q-ta__band"
      :class="highlightClass"
      :style="bandStyle"
      aria-hidden="true"
    ></span>

    <span
      class="q-ta__strip"
      :class="{ 'q-ta__strip--still': still }"
      :style="stripStyle"
      aria-hidden="true"
    >
      <span v-for="(entry, i) in scale.values" :key="i" class="q-ta__value" :class="textClass">
        {{ format(entry) }}
      </span>
    </span>

    <template v-if="fade">
      <span class="q-ta__fade q-ta__fade--top" :style="{ height: fadeHeight }" aria-hidden="true"></span>
      <span class="q-ta__fade q-ta__fade--bottom" :style="{ height: fadeHeight }" aria-hidden="true"></span>
    </template>
  </span>
</template>
