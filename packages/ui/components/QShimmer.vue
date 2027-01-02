<script setup lang="ts">
// QShimmer — un éclat qui balaie À TRAVERS le contenu (Shimmer des AI components de
// panelui), pour les états « réfléchit… », « charge… », « écrit… ».
//
// `as="text"` (défaut) : le texte porte un dégradé base → accent → base découpé aux
// glyphes (background-clip: text) et balayé par une animation de background-position
// — les lettres attrapent la lumière, ce n'est pas un voile posé par-dessus.
// `as="view"` : une bande passe au-dessus du sous-arbre avec un backdrop-filter :
// l'éclat ne touche que ce qui est opaque sous elle (aucune fuite dans les vides).
//
// <q-shimmer>Thinking…</q-shimmer>
// <q-shimmer :enabled="isStreaming" :duration="1400">Generating response…</q-shimmer>
import { computed } from "vue"
import { cn } from "../lib/utils"
import {
  normalizeShimmerDuration,
  normalizeShimmerSpread,
  shimmerBandGeometry,
  shimmerRun,
} from "../lib/shimmer"
import type { ShimmerAs, ShimmerMode } from "../lib/shimmer"

interface Props {
  /** text : le contenu est du texte, balayage découpé aux glyphes ; view : masque un sous-arbre */
  as?: ShimmerAs
  /** Durée d'un balayage en ms (défaut : 2000) */
  duration?: number
  /** Largeur de la bande, en multiples de la largeur du contenu (défaut : 2) */
  spread?: number
  /** Couleur du contenu au repos (défaut : var(--muted-foreground)) */
  baseColor?: string
  /** Couleur au centre du balayage (défaut : var(--foreground)) */
  shimmerColor?: string
  /** loop : repart depuis la gauche ; ping-pong : repart dans l'autre sens */
  mode?: ShimmerMode
  /** Un seul passage puis repos */
  once?: boolean
  /** Balaie de droite à gauche */
  reverse?: boolean
  /** false : rendu statique (couleur de base), sans animation */
  enabled?: boolean
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  as: "text",
  duration: undefined,
  spread: undefined,
  baseColor: undefined,
  shimmerColor: undefined,
  mode: "loop",
  once: false,
  reverse: false,
  enabled: true,
})

const duration = computed(() => normalizeShimmerDuration(props.duration))
const spread = computed(() => normalizeShimmerSpread(props.spread))
const run = computed(() =>
  shimmerRun({ enabled: props.enabled, once: props.once, mode: props.mode, reverse: props.reverse }),
)

const style = computed<Record<string, string>>(() => {
  const s: Record<string, string> = {
    "--q-shimmer-duration": `${duration.value}ms`,
    "--q-shimmer-spread": String(spread.value),
  }
  if (props.baseColor) s["--q-shimmer-base"] = props.baseColor
  if (props.shimmerColor) s["--q-shimmer-hi"] = props.shimmerColor
  if (props.as === "text") {
    const band = shimmerBandGeometry(spread.value)
    s["--q-shimmer-size"] = `${band.size}%`
    s["--q-shimmer-half"] = `${band.half}%`
  }
  return s
})

const classes = computed(() =>
  cn(
    "q-shimmer",
    `q-shimmer--${props.as}`,
    run.value.active && "q-shimmer--animate",
    props.once && "q-shimmer--once",
    props.reverse && "q-shimmer--reverse",
    props.mode === "ping-pong" && "q-shimmer--ping-pong",
    props.class,
  ),
)
</script>

<template>
  <component :is="as === 'view' ? 'div' : 'span'" :class="classes" :style="style" v-bind="$attrs">
    <slot />
  </component>
</template>
