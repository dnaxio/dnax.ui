<script setup lang="ts">
// QPlanContent — les étapes. Il se replie sans être démonté : un plan qui s'écrit
// encore continue de grandir pendant qu'il est replié.
//
// Animation : fermé = height 0 ; à l'ouverture on mesure la hauteur, on pose
// `${px}` pour la transition (elle part bien de 0), puis on rend la main à
// `height: auto` à la fin — le contenu grandit ensuite librement (cas du plan
// qui s'écrit : les étapes arrivent une à une).
import { computed, inject, ref, watch } from "vue"
import { cn } from "../lib/utils"
import { qPlanKey } from "./QPlan.vue"

interface Props {
  /** Classe(s) additionnelle(s) — appliquée au contenu intérieur */
  class?: string
}

const props = defineProps<Props>()

const plan = inject(qPlanKey, null)
const isOpen = computed(() => plan?.open.value ?? true)

const innerEl = ref<HTMLElement | null>(null)
const contentHeight = ref(0)

/** vrai pendant la transition d'ouverture : hauteur `${px}` posée en style */
const animating = ref(false)

const measure = () => {
  const inner = innerEl.value
  if (inner) contentHeight.value = inner.scrollHeight
}

const rootStyle = computed<Record<string, string> | undefined>(() => {
  if (!isOpen.value) return { height: "0px" }
  // ouverture animée : hauteur mesurée le temps de la transition
  if (animating.value) return { height: `${contentHeight.value}px` }
  // ouvert au repos : hauteur naturelle (suit les changements du contenu)
  return undefined
})

// flush: "pre" — le watch s'exécute avant le re-render ; la hauteur mesurée et
// `animating` sont donc prêts pour le rendu qui suit, et la transition part de 0.
watch(
  isOpen,
  (open) => {
    if (!open) {
      animating.value = false
      return
    }
    // le contenu reste monté quand il est replié : scrollHeight est lisible à height 0
    measure()
    animating.value = true
  },
  { flush: "pre" },
)

const onTransitionEnd = () => {
  if (isOpen.value) animating.value = false
}

const classes = computed(() => cn("q-plan__content-inner", props.class))
</script>

<template>
  <div
    class="q-plan__content"
    :class="{ 'q-plan__content--open': isOpen }"
    :style="rootStyle"
    @transitionend="onTransitionEnd"
    v-bind="$attrs"
  >
    <div ref="innerEl" :class="classes">
      <slot />
    </div>
  </div>
</template>
