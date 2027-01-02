<script setup lang="ts">
// QTaskFile — un nom de fichier dans une ligne de QTaskItem, dessiné en chip bordé
// (et non simplement en monospace) : un chemin au milieu d'une phrase se lirait
// sinon comme la suite de la phrase, alors que c'est ce qu'on parcourt des yeux.
// `icon` (nom Iconify) ou le slot #icon ajoutent un glyphe du type de fichier
// avant le nom.
import { computed } from "vue"
import { Icon } from "@iconify/vue"
import { cn } from "../lib/utils"

interface Props {
  /** Glyphe du type de fichier (nom Iconify), dessiné avant le nom */
  icon?: string
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  icon: undefined,
})

const classes = computed(() => cn("q-task__file", props.class))
</script>

<template>
  <span :class="classes" v-bind="$attrs">
    <slot name="icon">
      <Icon v-if="icon" :icon="icon" class="q-task__file-icon" aria-hidden="true" />
    </slot>
    <span class="q-task__file-label"><slot /></span>
  </span>
</template>
