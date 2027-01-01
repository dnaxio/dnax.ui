<script setup lang="ts">
// QTraceCollapsibleTrigger — le bouton qui ouvre et ferme la ligne (QTrace shadcn-svelte).
// Y mettre une <q-trace-line>. Il ajoute un chevron après la ligne qui pivote à
// l'ouverture ; `aria-expanded` / `aria-controls` sont gérés.
import { computed, inject } from "vue"
import { Icon } from "@iconify/vue"
import { cn } from "../lib/utils"
import { icons } from "../lib/icons"
import { qTraceCollapsibleKey } from "./QTraceCollapsible.vue"

interface Props {
  /** Icône Iconify du chevron (défaut : lucide:chevron-right) */
  expandIcon?: string
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  expandIcon: undefined,
})

const ctx = inject(qTraceCollapsibleKey, null)

const isOpen = computed(() => ctx?.open.value ?? false)

const onClick = () => ctx?.toggle()

const classes = computed(() =>
  cn("q-trace__trigger", isOpen.value && "q-trace__trigger--open", props.class),
)
</script>

<template>
  <button
    type="button"
    :id="ctx?.triggerId"
    :class="classes"
    :aria-expanded="isOpen ? 'true' : 'false'"
    :aria-controls="ctx?.contentId"
    @click="onClick"
    v-bind="$attrs"
  >
    <slot />
    <Icon :icon="expandIcon || icons.chevronRight" class="q-trace__chevron" aria-hidden="true" />
  </button>
</template>
