<script setup lang="ts">
// QTaskTrigger — l'étape : bouton qui porte la ligne (glyphe, titre, chevron) et
// replie le corps. Le titre scintille pendant que l'étape tourne (`running`) ;
// le chevron pointe vers l'état qu'il va atteindre (180° à l'ouverture).
// La prop `icon` (nom Iconify) ou le slot #icon remplacent le glyphe dérivé du statut.
// Le slot par défaut remplace toute la ligne.
import { computed, inject } from "vue"
import { Icon } from "@iconify/vue"
import { cn } from "../lib/utils"
import { icons } from "../lib/icons"
import { taskStatusIcon } from "../lib/task"
import { qTaskKey } from "./QTask.vue"
import QShimmer from "./QShimmer.vue"

interface Props {
  /** Ce qu'est l'étape. Scintille tant que le statut est `running` */
  title?: string
  /** Glyphe d'attête (nom Iconify) — dérivé du statut quand il est absent */
  icon?: string
  /** Icône Iconify du chevron (défaut : lucide:chevron-down) */
  expandIcon?: string
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  title: "",
  icon: undefined,
  expandIcon: undefined,
})

const task = inject(qTaskKey, null)

const open = computed(() => task?.open.value ?? true)
const status = computed(() => task?.status.value ?? "complete")

/** Glyphe de l'étape : `icon` s'il est donné, sinon celui du statut */
const glyph = computed(() => props.icon ?? taskStatusIcon(status.value))

/** Le titre ne scintille que pendant l'exécution (et seulement s'il y a un titre) */
const shimmering = computed(() => status.value === "running" && Boolean(props.title))

const classes = computed(() =>
  cn("q-task__trigger", open.value && "q-task__trigger--open", props.class),
)

// Un éventuel @click du parent arrive par $attrs et Vue fusionne les deux écouteurs.
const onClick = () => {
  task?.setOpen(!open.value)
}
</script>

<template>
  <button
    type="button"
    :class="classes"
    :aria-expanded="open ? 'true' : 'false'"
    @click="onClick"
    v-bind="$attrs"
  >
    <slot>
      <slot name="icon">
        <Icon :icon="glyph" class="q-task__glyph" aria-hidden="true" />
      </slot>

      <QShimmer v-if="shimmering" class="q-task__title q-task__title--running">{{ title }}</QShimmer>
      <span v-else class="q-task__title">{{ title }}</span>

      <Icon
        :icon="expandIcon || icons.chevronDown"
        class="q-task__chevron"
        aria-hidden="true"
      />
    </slot>
  </button>
</template>
