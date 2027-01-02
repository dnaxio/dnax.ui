<script setup lang="ts">
// QPlanStep — une étape du rail. `status` (pending | active | done | skipped) décide
// du marqueur, du titre et de la couleur du connecteur en dessous : le rail se
// remplit derrière les étapes réglées, la progression se lit donc à la seule forme
// de la colonne de gauche. `meta` (un fichier, un compte, une durée) est un petit
// chip monospace.
import { Comment, Text, computed, inject, onBeforeUnmount, useId, useSlots, type VNode } from "vue"
import { Icon } from "@iconify/vue"
import { cn } from "../lib/utils"
import { icons } from "../lib/icons"
import { normalizePlanStatus, type PlanStepStatus } from "../lib/plan"
import { qPlanKey } from "./QPlan.vue"
import { qPlanStepsKey } from "./QPlanSteps.vue"

interface Props {
  /** Où en est cette étape (défaut : pending) */
  status?: PlanStepStatus
  /** Une ligne sous le titre — ce que l'étape touche, ou ce qu'elle a trouvé */
  description?: string
  /** Un chemin de fichier, un compteur, une durée — petit chip monospace */
  meta?: string
  /** Supprime le connecteur en dessous de cette étape (QPlanSteps le pose pour vous) */
  last?: boolean
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  status: "pending",
  description: "",
  meta: "",
  last: undefined,
})

const plan = inject(qPlanKey, null)
const steps = inject(qPlanStepsKey, null)
const slots = useSlots()

const uid = useId()
const status = computed<PlanStepStatus>(() => normalizePlanStatus(props.status))

// Enregistrement dans le setup (pas dans onMounted) : QPlanProgress est dans l'en-tête,
// rendu avant les étapes — sans enregistrement immédiat, le compteur attendrait la fin
// du montage complet pour apparaître. Le registre vit dans l'instance de QPlanSteps.
steps?.register(uid, status)
onBeforeUnmount(() => steps?.unregister(uid))

const isLast = computed(() => props.last ?? steps?.isLast(uid) ?? false)

const isTextNode = (node: VNode): boolean =>
  node.type === Text || node.type === Comment || typeof node.children === "string"

/** Seule l'étape EN COURS s'écrit encore : elle seule scintille (et seulement si le contenu est du texte). */
const titleClass = () => {
  const classes = cn("q-plan__step-title")
  if (!plan?.isStreaming.value || status.value !== "active") return classes
  const nodes = (slots.default?.() ?? []).filter((n) => n.type !== Comment)
  const textOnly = nodes.length > 0 && nodes.every(isTextNode)
  return cn(classes, textOnly && "q-plan__shimmer")
}
</script>

<template>
  <div class="q-plan__step" :class="props.class" :data-status="status" role="listitem" v-bind="$attrs">
    <div class="q-plan__rail" aria-hidden="true">
      <span class="q-plan__marker">
        <Icon v-if="status === 'done'" :icon="icons.check" class="q-plan__check" />
        <span v-else-if="status === 'active'" class="q-plan__dot" />
      </span>
      <span v-if="!isLast" class="q-plan__connector" />
    </div>

    <div class="q-plan__body" :class="{ 'q-plan__body--last': isLast }">
      <div :class="titleClass()">
        <slot />
      </div>
      <p v-if="description" class="q-plan__step-description">{{ description }}</p>
      <span v-if="meta" class="q-plan__meta">{{ meta }}</span>
    </div>
  </div>
</template>
