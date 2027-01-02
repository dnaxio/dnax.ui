<script setup lang="ts">
// QPlanProgress — où en est le plan, « 2 of 4 », dans l'en-tête. Rien tant qu'aucun
// rail n'a parlé : un plan sans étapes n'a pas de progression à annoncer, et
// « 0 of 0 » est pire que le silence. `value` et `total` surchargent le comptage
// rapporté par QPlanSteps.
import { computed, inject } from "vue"
import { cn } from "../lib/utils"
import { useConfigLang } from "../lib/useComponentProps"
import { planProgressLabel, planTexts } from "../lib/plan"
import { qPlanKey } from "./QPlan.vue"

interface Props {
  /** Étapes réglées (défaut : ce que QPlanSteps a compté) */
  value?: number
  /** Étapes au total (défaut : ce que QPlanSteps a compté) */
  total?: number
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = defineProps<Props>()

const plan = inject(qPlanKey, null)
const lang = useConfigLang()

const label = computed(() => {
  const done = props.value ?? plan?.counts.value?.done
  const total = props.total ?? plan?.counts.value?.total
  if (done === undefined || !total) return null
  return planProgressLabel(planTexts(lang.value), done, total)
})

const classes = computed(() => cn("q-plan__progress", props.class))
</script>

<template>
  <span v-if="label" :class="classes" v-bind="$attrs">{{ label }}</span>
</template>
