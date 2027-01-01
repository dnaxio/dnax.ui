<script setup lang="ts">
// QTraceTitle — le texte de la ligne (QTrace shadcn-svelte) : une phrase sur une ligne,
// tronquée à la fin. Pendant que la ligne « court », le titre scintille (CSS).
import { computed } from "vue"
import { cn } from "../lib/utils"

interface Props {
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = defineProps<Props>()

const classes = computed(() => cn("q-trace__title", props.class))
</script>

<template>
  <span class="q-trace__title" :class="classes" v-bind="$attrs">
    <slot />
  </span>
</template>
