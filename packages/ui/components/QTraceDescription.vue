<script setup lang="ts">
// QTraceDescription — texte secondaire après le titre (QTrace shadcn-svelte) : un
// comptage, une durée, un delta. Il ne se tronque pas et garde ses chiffres alignés.
import { computed } from "vue"
import { cn } from "../lib/utils"

interface Props {
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = defineProps<Props>()

const classes = computed(() => cn("q-trace__description", props.class))
</script>

<template>
  <span class="q-trace__description" :class="classes" v-bind="$attrs">
    <slot />
  </span>
</template>
