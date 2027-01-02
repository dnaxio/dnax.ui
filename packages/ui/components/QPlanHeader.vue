<script setup lang="ts">
// QPlanHeader — le titre, la description et ce qui agit sur eux. L'en-tête trie ses
// enfants en trois rôles (comme le fait le Plan de panelui) : les <q-plan-icon> vont
// au bord d'attaque, les <q-plan-action> au bord de fuite, le reste (titre,
// description) forment la colonne centrale. Ainsi l'icône et l'action ne descendent
// pas avec un titre qui passe sur deux lignes.
//
// Les slots nommés #icon et #action sont aussi acceptés (prioritaires).
import { Comment, Text, useSlots, type VNode } from "vue"
import { cn } from "../lib/utils"
import QPlanIcon from "./QPlanIcon.vue"
import QPlanAction from "./QPlanAction.vue"
import RenderNodes from "./internal/RenderNodes.vue"

interface Props {
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = defineProps<Props>()

const slots = useSlots()

/** Range les vnodes du slot par défaut selon leur rôle. Appelé par le template (les
 *  slots ne sont pas réactifs : un computed ne se recalculerait pas). */
const groups = () => {
  const nodes = (slots.default?.() ?? []).filter(
    (node): node is VNode =>
      node.type !== Comment && !(node.type === Text && String(node.children ?? "").trim() === ""),
  )
  const icons = nodes.filter((node) => node.type === QPlanIcon)
  const actions = nodes.filter((node) => node.type === QPlanAction)
  const headings = nodes.filter((node) => node.type !== QPlanIcon && node.type !== QPlanAction)
  return { icons, headings, actions }
}
</script>

<template>
  <div :class="cn('q-plan__header', props.class)" v-bind="$attrs">
    <slot name="icon" />
    <RenderNodes v-for="(node, i) in groups().icons" :key="`icon-${i}`" :nodes="node" />

    <div class="q-plan__heading">
      <RenderNodes v-for="(node, i) in groups().headings" :key="`heading-${i}`" :nodes="node" />
    </div>

    <slot name="action" />
    <RenderNodes v-for="(node, i) in groups().actions" :key="`action-${i}`" :nodes="node" />
  </div>
</template>
