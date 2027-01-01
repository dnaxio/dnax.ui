<script setup lang="ts">
// QTraceQueue — la file de tâches d'un agent (pattern « Queue » des AI Elements),
// composée de Trace : deux sections repliables, « à faire » (tout ce qui n'est pas
// terminé, en cours compris) et « terminées ». Chaque tâche porte l'icône de son
// statut ; celle qui est en cours ne « court » (titre scintillant) que pendant que
// l'agent travaille (`streaming`). Une tâche avec une `description` se déplie.
//
// <q-trace-queue :todos="todos" :streaming="busy" />
import { computed } from "vue"
import { cn } from "../lib/utils"
import { useConfigLang } from "../lib/useComponentProps"
import {
  TRACE_SECTION_ICONS,
  normalizeTodos,
  splitTodos,
  traceCountLabel,
  traceQueueTexts,
  traceTodoIcon,
  traceTodoLineStatus,
} from "../lib/trace"
import type { TraceQueueTexts, TraceTodo, TraceTodoEntry, TraceTodoStatus } from "../lib/trace"
import QTrace from "./QTrace.vue"
import QTraceCollapsible from "./QTraceCollapsible.vue"
import QTraceCollapsibleTrigger from "./QTraceCollapsibleTrigger.vue"
import QTraceCollapsibleContent from "./QTraceCollapsibleContent.vue"
import QTraceLine from "./QTraceLine.vue"
import QTraceIcon from "./QTraceIcon.vue"
import QTraceTitle from "./QTraceTitle.vue"

interface Props {
  /** Les tâches de l'agent (contenu / statut / description optionnelle) */
  todos?: readonly (TraceTodo | string)[]
  /** L'agent travaille : la tâche en cours passe en `running` (titre scintillant) */
  streaming?: boolean
  /** Textes des en-têtes (« {n} » = nombre de tâches) — défaut selon la langue du provider */
  texts?: Partial<TraceQueueTexts>
  /** Sections ouvertes au départ (défaut : true) */
  defaultOpen?: boolean
  /** Classe(s) additionnelle(s) */
  class?: string
}

const props = withDefaults(defineProps<Props>(), {
  todos: () => [],
  streaming: false,
  defaultOpen: true,
})

const lang = useConfigLang()

const entries = computed<TraceTodoEntry[]>(() => normalizeTodos(props.todos))

const sections = computed(() => {
  const { pending, completed } = splitTodos(entries.value)
  const texts = { ...traceQueueTexts(lang.value), ...props.texts }
  return [
    {
      kind: "pending" as const,
      todos: pending,
      icon: TRACE_SECTION_ICONS.pending,
      label: traceCountLabel(texts.pending, pending.length, "pending"),
    },
    {
      kind: "completed" as const,
      todos: completed,
      icon: TRACE_SECTION_ICONS.completed,
      label: traceCountLabel(texts.completed, completed.length, "completed"),
    },
  ].filter((section) => section.todos.length > 0)
})

const iconOf = (status: TraceTodoStatus) => traceTodoIcon(status)
const statusOf = (todo: TraceTodoEntry) => traceTodoLineStatus(todo.status, props.streaming)
const classes = computed(() => cn("q-trace-queue", props.class))
</script>

<template>
  <QTrace :class="classes" v-bind="$attrs">
    <QTraceCollapsible
      v-for="section in sections"
      :key="section.kind"
      :default-open="defaultOpen"
    >
      <QTraceCollapsibleTrigger>
        <QTraceLine>
          <QTraceIcon>
            <q-icon :name="section.icon" />
          </QTraceIcon>
          <QTraceTitle>{{ section.label }}</QTraceTitle>
        </QTraceLine>
      </QTraceCollapsibleTrigger>
      <QTraceCollapsibleContent>
        <QTrace class="q-trace--nested">
          <template v-for="(todo, index) in section.todos" :key="`${section.kind}-${index}`">
            <!-- tâche avec détail : elle se déplie -->
            <QTraceCollapsible v-if="todo.description">
              <QTraceCollapsibleTrigger>
                <QTraceLine :status="statusOf(todo)">
                  <QTraceIcon>
                    <q-icon :name="iconOf(todo.status)" />
                  </QTraceIcon>
                  <QTraceTitle>{{ todo.content }}</QTraceTitle>
                </QTraceLine>
              </QTraceCollapsibleTrigger>
              <QTraceCollapsibleContent>{{ todo.description }}</QTraceCollapsibleContent>
            </QTraceCollapsible>
            <!-- tâche simple : une ligne -->
            <QTraceLine v-else :status="statusOf(todo)">
              <QTraceIcon>
                <q-icon :name="iconOf(todo.status)" />
              </QTraceIcon>
              <QTraceTitle>{{ todo.content }}</QTraceTitle>
            </QTraceLine>
          </template>
        </QTrace>
      </QTraceCollapsibleContent>
    </QTraceCollapsible>
    <slot />
  </QTrace>
</template>
