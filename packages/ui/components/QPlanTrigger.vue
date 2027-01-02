<script setup lang="ts">
// QPlanTrigger — replie le corps du plan. Son chevron pointe vers l'état qu'il va
// atteindre (il pivote de 180° à l'ouverture). aria-expanded / aria-controls gérés.
import { computed, inject } from "vue"
import { Icon } from "@iconify/vue"
import { cn } from "../lib/utils"
import { icons } from "../lib/icons"
import { useConfigLang } from "../lib/useComponentProps"
import { planTexts } from "../lib/plan"
import { qPlanKey } from "./QPlan.vue"

interface Props {
  /** Icône Iconify du chevron (défaut : lucide:chevron-down) */
  expandIcon?: string
  /** Libellé accessible quand le corps se déplie (défaut i18n : « Expand plan ») */
  expandLabel?: string
  /** Libellé accessible quand le corps se replie */
  collapseLabel?: string
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  expandIcon: undefined,
  expandLabel: undefined,
  collapseLabel: undefined,
})

const plan = inject(qPlanKey, null)
const lang = useConfigLang()

const open = computed(() => plan?.open.value ?? false)

const label = computed(() => {
  const texts = planTexts(lang.value)
  if (open.value) return props.collapseLabel ?? texts.collapse
  return props.expandLabel ?? texts.expand
})

const classes = computed(() => cn("q-plan__trigger", props.class))

// Un éventuel @click du parent arrive par $attrs et Vue fusionne les deux écouteurs.
const onClick = () => {
  plan?.setOpen(!open.value)
}
</script>

<template>
  <button
    type="button"
    :class="classes"
    :aria-label="label"
    :aria-expanded="open ? 'true' : 'false'"
    @click="onClick"
    v-bind="$attrs"
  >
    <slot>
      <Icon :icon="expandIcon || icons.chevronDown" class="q-plan__chevron" aria-hidden="true" />
    </slot>
  </button>
</template>
