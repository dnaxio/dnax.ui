<script setup lang="ts">
// QTaskItem — une ligne de ce que l'étape a fait. Le texte et les QTaskFile de la
// ligne s'enchaînent en flex avec retour à la ligne (un chemin au milieu d'une
// phrase reste un chip sur la même ligne).
import { computed } from "vue"
import { cn } from "../lib/utils"

interface Props {
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = defineProps<Props>()

const classes = computed(() => cn("q-task__item", props.class))
</script>

<template>
  <div :class="classes" v-bind="$attrs">
    <slot />
  </div>
</template>
