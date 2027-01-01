<script setup lang="ts">
// QTraceIcon — emplacement d'icône décoratif (QTrace shadcn-svelte) : masqué aux
// lecteurs d'écran. Avant le titre, il nomme l'action ; après, c'est l'indicateur
// (chevron, flèche « ouvre dans un onglet »…). Le slot reçoit un <q-icon> ou un <svg>.
import { computed } from "vue"
import { cn } from "../lib/utils"

interface Props {
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = defineProps<Props>()

const classes = computed(() => cn("q-trace__icon", props.class))
</script>

<template>
  <span class="q-trace__icon" :class="classes" aria-hidden="true" v-bind="$attrs">
    <slot />
  </span>
</template>
