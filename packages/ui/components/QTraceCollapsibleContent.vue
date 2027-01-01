<script setup lang="ts">
// QTraceCollapsibleContent — le détail d'une ligne de trace qui se déplie (QTrace
// shadcn-svelte) : un filet vertical à gauche (aligné sous l'icône de la ligne), le
// texte secondaire, et une animation de hauteur mesurée (pattern QCollapse).
import { computed, inject, nextTick, onMounted, ref, watch } from "vue"
import { cn } from "../lib/utils"
import { qTraceCollapsibleKey } from "./QTraceCollapsible.vue"

interface Props {
  /** Classe(s) additionnelle(s) — appliquée au contenu intérieur */
  class?: string
}

const props = defineProps<Props>()

const ctx = inject(qTraceCollapsibleKey, null)
const isOpen = computed(() => ctx?.open.value ?? false)

const rootEl = ref<HTMLElement | null>(null)
const innerEl = ref<HTMLElement | null>(null)
const contentHeight = ref(0)
const measured = ref(false)

const measure = () => {
  const inner = innerEl.value
  if (inner) {
    contentHeight.value = inner.scrollHeight
    measured.value = true
  }
}

const rootStyle = computed<Record<string, string> | undefined>(() => {
  if (!isOpen.value) return { height: "0px" }
  return measured.value ? { height: `${contentHeight.value}px` } : undefined
})

watch(isOpen, async (open) => {
  if (open) {
    await nextTick()
    measure()
  }
})

const onTransitionEnd = () => {
  if (isOpen.value && rootEl.value) rootEl.value.style.height = "auto"
}

onMounted(measure)

const classes = computed(() => cn("q-trace__content-inner", props.class))
</script>

<template>
  <div
    ref="rootEl"
    :id="ctx?.contentId"
    class="q-trace__content"
    :class="{ 'q-trace__content--open': isOpen }"
    :style="rootStyle"
    role="region"
    @transitionend="onTransitionEnd"
    v-bind="$attrs"
  >
    <div ref="innerEl" :class="classes">
      <slot />
    </div>
  </div>
</template>
