<script setup lang="ts">
// QPlanIcon — pastille sur le bord d'attaque de l'en-tête : de quel genre de plan
// il s'agit. L'en-tête la sort de la colonne du titre (elle ne descend pas avec lui).
import { computed } from "vue"
import { cn } from "../lib/utils"

interface Props {
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = defineProps<Props>()

const classes = computed(() => cn("q-plan__icon", props.class))
</script>

<template>
  <span :class="classes" aria-hidden="true" v-bind="$attrs">
    <slot />
  </span>
</template>
