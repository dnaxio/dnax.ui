<script lang="ts">
// QTask — une étape qu'un agent a faite, et ce qu'il y a fait (Task des AI
// components de panelui). L'en-tête est l'étape ; le corps est le détail que
// personne ne lit sauf quand quelque chose a mal tourné.
//
// Ouvert par défaut, et il reste ouvert : contrairement à une trace de
// raisonnement, les étapes SONT le compte rendu de ce qui s'est passé et valent
// qu'on remonte le fil.
//
// Contexte fourni à la famille : status (glyphe + teinte + shimmer), open/setOpen
// (repli du corps).
import type { ComputedRef, InjectionKey } from "vue"
import type { TaskStatus } from "../lib/task"

export interface TaskContext {
  /** Où en est l'étape : pilote le glyphe d'attête et le shimmer du titre */
  status: ComputedRef<TaskStatus>
  /** Corps déplié */
  open: ComputedRef<boolean>
  /** Déplier / replier le corps */
  setOpen: (value: boolean) => void
}

export const qTaskKey: InjectionKey<TaskContext> = Symbol("q-task")
</script>

<script setup lang="ts">
import { computed, provide, ref } from "vue"
import { cn } from "../lib/utils"
import { normalizeTaskStatus } from "../lib/task"
import type { TaskStatus as TaskStatusValue } from "../lib/task"

interface Props {
  /** Où en est l'étape (défaut : complete) — glyphe + shimmer du titre si running */
  status?: TaskStatusValue
  /** Corps déplié (v-model) ; absent → état interne initialisé par default-open */
  modelValue?: boolean
  /** Corps déplié au départ, mode non contrôlé (défaut : true — les étapes sont le compte rendu) */
  defaultOpen?: boolean
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  status: "complete",
  // ⚠️ `undefined` obligatoire : sans default, Vue casterait une prop booléenne
  // absente en `false` → `modelValue ?? internalOpen` toujours false (piège QCollapse).
  modelValue: undefined,
  defaultOpen: true,
})

const emit = defineEmits<{ "update:modelValue": [value: boolean] }>()

const internalOpen = ref(props.defaultOpen)
const open = computed(() => props.modelValue ?? internalOpen.value)

const setOpen = (value: boolean) => {
  if (value === open.value) return
  internalOpen.value = value
  emit("update:modelValue", value)
}

provide(qTaskKey, {
  status: computed(() => normalizeTaskStatus(props.status)),
  open,
  setOpen,
})

const classes = computed(() => cn("q-task", props.class))
const safeStatus = computed(() => normalizeTaskStatus(props.status))
</script>

<template>
  <div :class="classes" :data-status="safeStatus" v-bind="$attrs">
    <slot />
  </div>
</template>
