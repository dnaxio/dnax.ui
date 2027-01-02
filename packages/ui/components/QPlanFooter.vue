<script setup lang="ts">
// QPlanFooter — où vont les boutons qui répondent au plan. Par défaut chaque action
// prend une part égale de la largeur (`stretch`) : sur téléphone la décision est le
// point de la carte et les deux boutons doivent se toucher sans viser. `layout="end"`
// les tasse contre le bord de fuite pour un plan dans un endroit plus dense.
import { computed } from "vue"
import { cn } from "../lib/utils"

interface Props {
  /** Partage de la rangée : stretch (défaut, parts égales) | end (tassé au bord) */
  layout?: "stretch" | "end"
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  layout: "stretch",
})

const classes = computed(() =>
  cn("q-plan__footer", props.layout === "end" && "q-plan__footer--end", props.class),
)
</script>

<template>
  <div :class="classes" v-bind="$attrs">
    <slot />
  </div>
</template>
