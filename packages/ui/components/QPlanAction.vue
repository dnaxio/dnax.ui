<script setup lang="ts">
// QPlanAction — collé au bord de fuite de l'en-tête : la bascule du corps
// (QPlanTrigger), la progression (QPlanProgress), un badge… L'en-tête le sort de la
// colonne du titre pour qu'il reste en place quand le titre se replie.
import { computed } from "vue"
import { cn } from "../lib/utils"

interface Props {
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = defineProps<Props>()

const classes = computed(() => cn("q-plan__action", props.class))
</script>

<template>
  <div :class="classes" v-bind="$attrs">
    <slot />
  </div>
</template>
