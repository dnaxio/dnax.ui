<script setup lang="ts">
// QPkiGroup — plusieurs QPki en un panneau, séparés par un filet (pas d'espacement) :
// <q-pki-group orientation="vertical"> <q-pki … /> <q-pki … /> </q-pki-group>
// Le filet ne s'insère qu'entre les enfants (jamais de trait après le dernier).
import { computed } from "vue"

interface Props {
  /** `horizontal` (défaut) : côte à côte, traits verticaux ; `vertical` : empilés, traits horizontaux */
  orientation?: "horizontal" | "vertical"
  /** Dessine le groupe comme une carte à part entière (sinon il vit sur la surface de son parent) */
  surface?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  orientation: "horizontal",
  surface: false,
})

const classes = computed(() => [
  "q-pki-group",
  `q-pki-group--${props.orientation}`,
  props.surface && "q-pki-group--surface",
])
</script>

<template>
  <div :class="classes">
    <slot />
  </div>
</template>
