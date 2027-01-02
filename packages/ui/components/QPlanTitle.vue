<script setup lang="ts">
// QPlanTitle — le nom du plan. Scintille pendant que le plan s'écrit (isStreaming),
// seulement si le contenu est du texte : un élément peut déjà être animé, et deux
// animations sur un même titre font du bruit plutôt qu'une emphase.
import { Comment, Text, inject, useSlots, type VNode } from "vue"
import { cn } from "../lib/utils"
import { qPlanKey } from "./QPlan.vue"

interface Props {
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = defineProps<Props>()

const slots = useSlots()
const plan = inject(qPlanKey, null)

const isTextNode = (node: VNode): boolean =>
  node.type === Text || node.type === Comment || typeof node.children === "string"

/** Classe de shimmer : seulement si le plan s'écrit ET que le titre est du texte simple. */
const titleClass = () => {
  const classes = cn("q-plan__title", props.class)
  if (!plan?.isStreaming.value) return classes
  const nodes = (slots.default?.() ?? []).filter((n) => n.type !== Comment)
  const textOnly = nodes.length > 0 && nodes.every(isTextNode)
  return cn(classes, textOnly && "q-plan__shimmer")
}
</script>

<template>
  <div :class="titleClass()" v-bind="$attrs">
    <slot />
  </div>
</template>
