<script setup lang="ts">
// QPlanDescription — une ligne sous le titre du plan : le résumé. Scintille pendant
// que le plan s'écrit (isStreaming), seulement si le contenu est du texte.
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

const descriptionClass = () => {
  const classes = cn("q-plan__description", props.class)
  if (!plan?.isStreaming.value) return classes
  const nodes = (slots.default?.() ?? []).filter((n) => n.type !== Comment)
  const textOnly = nodes.length > 0 && nodes.every(isTextNode)
  return cn(classes, textOnly && "q-plan__shimmer")
}
</script>

<template>
  <div :class="descriptionClass()" v-bind="$attrs">
    <slot />
  </div>
</template>
