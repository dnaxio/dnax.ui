<script setup lang="ts">
// QSectionProgressItem — une section : un rang dans la carte que la pastille ouvre,
// et son libellé est ce que la pastille repliée affiche tant que c'est elle qu'on
// lit. Le titre s'écrit donc une fois et sert aux deux.
//
// `color` : la couleur que cette section apporte à la pastille (anneau, libellé,
// voile) — laissée vide, la section prend la couleur du premier plan.
import { computed, inject } from "vue"
import { cn } from "../lib/utils"
import { normalizeSectionProgressColor, sectionProgressTint } from "../lib/sectionProgress"
import type { SectionProgressColor } from "../lib/sectionProgress"
import { qSectionProgressKey } from "./QSectionProgress.vue"

interface Props {
  /** La section vers laquelle ce rang saute (celle de l'id actif de la racine) */
  value: string
  /** La couleur que cette section apporte à la pastille */
  color?: SectionProgressColor
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  color: undefined,
})

const ctx = inject(qSectionProgressKey, null)

const selected = computed(() => ctx?.activeValue.value === props.value)
const tint = computed(() => sectionProgressTint(normalizeSectionProgressColor(props.color)))

const classes = computed(() =>
  cn("q-section-progress__item", selected.value && "q-section-progress__item--active", props.class),
)

const onClick = () => ctx?.choose(props.value)
</script>

<template>
  <button
    type="button"
    role="menuitem"
    :class="classes"
    :aria-current="selected ? 'true' : undefined"
    :style="{ '--q-sp-item-tint': tint }"
    @click="onClick"
    v-bind="$attrs"
  >
    <span class="q-section-progress__item-dot" aria-hidden="true"></span>
    <span class="q-section-progress__item-label"><slot /></span>
  </button>
</template>
