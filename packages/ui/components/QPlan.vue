<script lang="ts">
// QPlan — ce que l'agent compte faire, avant de le faire (Plan des AI components
// de panelui). Une carte (et non une suite de lignes) : un plan est quelque chose
// que le lecteur est invité à approuver — il lui faut un cadre et un pied qui peut
// porter le bouton d'approbation. Le corps est un rail d'étapes.
//
// Contexte fourni à toute la famille : isStreaming (shimmer), open/setOpen
// (repliage du corps) et counts (comptage des étapes rapporté par QPlanSteps).
import type { ComputedRef, InjectionKey, Ref } from "vue"
import type { PlanStepCounts } from "../lib/plan"

export interface PlanContext {
  /** Le plan est encore en train d'être écrit — le titre, la description et l'étape active scintillent */
  isStreaming: ComputedRef<boolean>
  /** Corps déplié */
  open: ComputedRef<boolean>
  /** Déplier / replier le corps */
  setOpen: (value: boolean) => void
  /** Comptage rapporté par QPlanSteps (null tant qu'aucun rail n'a parlé) */
  counts: Ref<PlanStepCounts | null>
  /** Rapport de comptage (appelé par QPlanSteps) */
  reportCounts: (counts: PlanStepCounts) => void
}

export const qPlanKey: InjectionKey<PlanContext> = Symbol("q-plan")
</script>

<script setup lang="ts">
import { computed, provide, ref } from "vue"
import { cn } from "../lib/utils"
import type { PlanStepCounts as Counts } from "../lib/plan"

interface Props {
  /** Le plan est encore en train d'être écrit : titre, description et étape active scintillent */
  isStreaming?: boolean
  /** Corps déplié (v-model) ; absent → état interne initialisé par default-open */
  modelValue?: boolean
  /** Corps déplié au départ (mode non contrôlé — défaut : true) */
  defaultOpen?: boolean
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  isStreaming: false,
  // ⚠️ `undefined` obligatoire : sans default, Vue casterait une prop booléenne
  // absente en `false` → `modelValue ?? internalOpen` toujours false (piège QCollapse).
  modelValue: undefined,
  defaultOpen: true,
})

const emit = defineEmits<{ "update:modelValue": [value: boolean] }>()

const internalOpen = ref(props.defaultOpen)
const open = computed(() => props.modelValue ?? internalOpen.value)

const setOpen = (value: boolean) => {
  if (value === open.value) return
  internalOpen.value = value
  emit("update:modelValue", value)
}

const counts = ref<Counts | null>(null)
const reportCounts = (next: Counts) => {
  const current = counts.value
  if (current && current.done === next.done && current.total === next.total) return
  counts.value = { ...next }
}

provide(qPlanKey, {
  isStreaming: computed(() => props.isStreaming),
  open,
  setOpen,
  counts,
  reportCounts,
})

const classes = computed(() => cn("q-plan", props.class))
</script>

<template>
  <div :class="classes" v-bind="$attrs">
    <slot />
  </div>
</template>
