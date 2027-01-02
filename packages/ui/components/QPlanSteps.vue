<script lang="ts">
// QPlanSteps — le rail. Un plan est une liste ordonnée de choses qui vont arriver ;
// le lecteur demande toujours « laquelle tourne ? ». Le rail compte ses étapes
// (done + skipped = réglées) et rapporte au QPlan, ce qui laisse QPlanProgress
// s'afficher dans l'en-tête sans que l'appelant dise deux fois combien il y en a.
//
// Chaque QPlanStep s'enregistre auprès de QPlanSteps (registre réactif), reçoit
// `last` d'après sa position — une étape produite par un v-for dans un composant
// intermédiaire le sait donc aussi (un prop passé par un wrapper n'y arriverait pas).
import type { InjectionKey, Ref } from "vue"
import type { PlanStepStatus } from "../lib/plan"

export interface PlanStepsContext {
  /** Enregistre une étape et son statut réactif (appelé au montage) */
  register: (id: string, status: Readonly<Ref<PlanStepStatus>>) => void
  /** Retire une étape (démontage) */
  unregister: (id: string) => void
  /** Cette étape est-elle la dernière du rail ? */
  isLast: (id: string) => boolean
  /** Nombre d'étapes enregistrées */
  total: Readonly<Ref<number>>
}

export const qPlanStepsKey: InjectionKey<PlanStepsContext> = Symbol("q-plan-steps")
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, provide, shallowRef, watch, type Ref } from "vue"
import { cn } from "../lib/utils"
import { countPlanSteps } from "../lib/plan"
import { qPlanKey } from "./QPlan.vue"

interface Props {
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = defineProps<Props>()

const plan = inject(qPlanKey, null)

const items = shallowRef<{ id: string; status: Ref<PlanStepStatus> }[]>([])

const register = (id: string, status: Readonly<Ref<PlanStepStatus>>) => {
  items.value = [...items.value, { id, status }]
}

const unregister = (id: string) => {
  items.value = items.value.filter((item) => item.id !== id)
}

const isLast = (id: string) => items.value.length > 0 && items.value[items.value.length - 1]!.id === id

const total = computed(() => items.value.length)

// done + skipped = réglées (voir lib/plan.ts)
const counts = computed(() => countPlanSteps(items.value.map((item) => ({ status: item.status.value }))))

watch(
  counts,
  (next) => plan?.reportCounts(next),
  { immediate: true },
)

onBeforeUnmount(() => plan?.reportCounts({ done: 0, total: 0 }))

provide(qPlanStepsKey, { register, unregister, isLast, total })

const classes = computed(() => cn("q-plan__steps", props.class))
</script>

<template>
  <div :class="classes" role="list" v-bind="$attrs">
    <slot />
  </div>
</template>
