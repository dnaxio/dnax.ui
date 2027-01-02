<script setup lang="ts">
// QTaskContent — ce que l'étape a fait : les lignes (QTaskItem) en retrait derrière
// un filet vertical, pour qu'elles se lisent comme appartenant à l'étape du dessus
// et non comme les étapes suivantes (ça compte dès qu'il y a deux tâches de suite).
//
// Repli : hauteur mesurée (0 ↔ hauteur du contenu), contenu toujours monté ;
// à la fin de l'ouverture on rend la main à `height: auto` pour que le contenu
// puisse grandir (lignes qui arrivent pendant que l'étape tourne).
import { computed, inject, ref, watch } from "vue"
import { cn } from "../lib/utils"
import { qTaskKey } from "./QTask.vue"

interface Props {
  /** Classe(s) additionnelle(s) — appliquée au contenu intérieur */
  class?: string
}

const props = defineProps<Props>()

const task = inject(qTaskKey, null)
const isOpen = computed(() => task?.open.value ?? true)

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
  if (animating.value) return { height: `${contentHeight.value}px` }
  return undefined
})

// flush: "pre" — le watch tourne avant le re-render : la hauteur mesurée et
// `animating` sont prêts pour le rendu qui suit, la transition part donc de 0.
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

const classes = computed(() => cn("q-task__content-inner", props.class))
</script>

<template>
  <div
    class="q-task__content"
    :class="{ 'q-task__content--open': isOpen }"
    :style="rootStyle"
    @transitionend="onTransitionEnd"
    v-bind="$attrs"
  >
    <div ref="innerEl" :class="classes">
      <slot />
    </div>
  </div>
</template>
