<script setup lang="ts">
// QTrace — racine d'une liste de lignes de trace (Trace shadcn-svelte) : chaque ligne
// porte une icône, un titre et une description optionnelle. Style aussi tout
// déclencheur / lien qui enveloppe une <q-trace-line> (chevron, hover, focus).
import { computed } from "vue"
import { cn } from "../lib/utils"

interface Props {
  /** Élément rendu (div par défaut) */
  as?: string
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  as: "div",
})

const classes = computed(() => cn("q-trace", props.class))
</script>

<template>
  <component :is="as" :class="classes" v-bind="$attrs">
    <slot />
  </component>
</template>
