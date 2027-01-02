<script lang="ts">
// QTextAnimation — racine de la famille « les cinq façons dont un texte ou un
// nombre arrive » (TextAnimation des composants panelui).
//
// Les cinq parties partagent tout ce qui dit COMMENT : `duration`, `delay`,
// `loop`, `enabled`. Posés sur cette racine, ils deviennent les défauts de tout
// ce qu'elle contient — une ligne avec trois parties se règle une fois, pas
// trois. Chaque partie fonctionne aussi seule, sans racine.
//
// Contexte fourni aux parties : une configuration réactive (les props de la racine).
import type { ComputedRef, InjectionKey } from "vue"

export interface TextAnimationContext {
  duration?: number
  delay?: number
  loop?: boolean
  enabled?: boolean
}

export const qTextAnimationKey: InjectionKey<ComputedRef<TextAnimationContext>> = Symbol("q-text-animation")
</script>

<script setup lang="ts">
import { computed, provide } from "vue"
import { cn } from "../lib/utils"

interface Props {
  /**
   * Combien de temps prend une passe, en ms. Ce que ça mesure dépend de la partie :
   * une frappe pour Typing, le tour d'une phrase pour Rotating, tout le trajet pour
   * les trois qui comptent.
   */
  duration?: number
  /** Attente avant de commencer, en ms */
  delay?: number
  /** Recommencer depuis le début quand la passe est finie */
  loop?: boolean
  /**
   * Animer du tout. `false` dessine le texte fini ou le nombre final tout de suite,
   * ce que fait aussi un réglage « réduire les animations ».
   */
  enabled?: boolean
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  duration: undefined,
  delay: undefined,
  // ⚠️ `undefined` obligatoire : sans défaut explicite, Vue casterait un booléen
  // absent en `false` — la racine dirait « désactivé » ou « pas de boucle ».
  loop: undefined,
  enabled: undefined,
})

provide(
  qTextAnimationKey,
  computed<TextAnimationContext>(() => ({
    duration: props.duration,
    delay: props.delay,
    loop: props.loop,
    enabled: props.enabled,
  })),
)

const classes = computed(() => cn("q-ta", props.class))
</script>

<template>
  <span :class="classes" v-bind="$attrs">
    <slot />
  </span>
</template>
