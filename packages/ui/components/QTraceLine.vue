<script setup lang="ts">
// QTraceLine — une ligne : une icône (ou deux) et un titre (QTrace shadcn-svelte).
// C'est un <span> : il ne porte pas de rôle bouton, il n'est donc pas un arrêt de
// tabulation. Enveloppez-le dans un déclencheur (QTraceCollapsibleTrigger) ou un lien
// pour le rendre actionnable.
import { computed } from "vue"
import { cn } from "../lib/utils"
import type { TraceLineStatus } from "../lib/trace"

interface Props {
  /** État du travail annoncé par la ligne : running (scintille), error, pending (estompé) */
  status?: TraceLineStatus
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  status: undefined,
})

const classes = computed(() => cn("q-trace__line", props.class))
</script>

<template>
  <span class="q-trace__line" :class="classes" :data-status="status" v-bind="$attrs">
    <slot />
  </span>
</template>
