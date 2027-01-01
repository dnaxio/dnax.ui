<script lang="ts">
// QTraceCollapsible — une ligne de trace qui se déplie (QTrace shadcn-svelte) :
// l'en-tête (QTraceCollapsibleTrigger) porte la ligne, le contenu montre le détail
// (sortie d'outil, texte de raisonnement, description d'une tâche…).
// Contexte fourni aux deux enfants : état ouvert + ids ARIA.
import type { InjectionKey, Ref } from "vue"

export interface TraceCollapsibleContext {
  /** État ouvert courant */
  open: Ref<boolean>
  /** Bascule ouverture / fermeture */
  toggle: () => void
  /** Pose l'état ouvert (déclenche l'émission quand il change) */
  setOpen: (value: boolean) => void
  /** id du déclencheur (aria-controls du contenu) */
  triggerId: string
  /** id du contenu (aria-controls du déclencheur) */
  contentId: string
}

export const qTraceCollapsibleKey: InjectionKey<TraceCollapsibleContext> = Symbol("q-trace-collapsible")
</script>

<script setup lang="ts">
import { computed, provide, ref, useId, watch } from "vue"
import { cn } from "../lib/utils"

interface Props {
  /** Ouvert (v-model) ; si absent, état interne initialisé par defaultOpen */
  modelValue?: boolean
  /** Ouvert par défaut (mode non contrôlé) */
  defaultOpen?: boolean
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  // ⚠️ `undefined` obligatoire : Vue casterait une prop booléenne absente en `false` et
  // le mode non contrôlé (`default-open`) ne s'ouvrirait jamais (même piège que QCollapse).
  modelValue: undefined,
  defaultOpen: false,
})

const emit = defineEmits<{ "update:modelValue": [value: boolean] }>()

// `useId()` (Vue 3.5) : id stable au SSR **et** à l'hydratation. Un compteur de module
// donnerait le même id à toutes les instances sur le client (ids ARIA dupliqués), et un
// compteur de setup différerait entre serveur et client.
const uid = useId()
const internalOpen = ref(props.defaultOpen)

const open = computed(() => props.modelValue ?? internalOpen.value)

const setOpen = (value: boolean) => {
  if (value === open.value) return
  internalOpen.value = value
  emit("update:modelValue", value)
}

const toggle = () => setOpen(!open.value)

// Le parent peut aussi porter l'état : on garde l'interne en phase.
watch(
  () => props.modelValue,
  (value) => {
    if (value !== undefined) internalOpen.value = value
  },
)

provide(qTraceCollapsibleKey, {
  open,
  toggle,
  setOpen,
  triggerId: `${uid}-trigger`,
  contentId: `${uid}-content`,
})

const classes = computed(() => cn("q-trace__collapsible", props.class))
</script>

<template>
  <div :class="classes" v-bind="$attrs">
    <slot />
  </div>
</template>
