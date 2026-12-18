<script setup lang="ts">
// QTimeRow — rangée « Heures : Minutes (: Secondes) » du QDateTimePicker.
// Trois <select> natifs (accessibles, clavier + doigt) ; styles dans main.css
// (`q-datetime-picker__time` / `__select` / `__sep`). Non exporté.
import { pad2 } from "../../lib/dateTimePicker"
import type { TimeParts } from "../../lib/dateTimePicker"
import type { DateUiKey } from "../../lib/dateI18n"

interface Props {
  /** Valeurs courantes (h / m / s) */
  parts: TimeParts
  /** Heures proposées (0–23 au pas demandé) */
  hours: number[]
  /** Minutes proposées */
  minutes: number[]
  /** Secondes proposées (ignorées quand `showSeconds` est faux) */
  seconds: number[]
  /** Affiche la colonne des secondes (défaut : true) */
  showSeconds?: boolean
  /** Affiche le bouton « Maintenant » */
  nowBtn?: boolean
  /** Libellés traduits (heures / minutes / secondes / maintenant) */
  labels?: Partial<Record<DateUiKey, string>>
}

const props = withDefaults(defineProps<Props>(), {
  showSeconds: true,
  nowBtn: false,
  labels: () => ({}),
})

const emit = defineEmits<{
  change: [part: "h" | "m" | "s", value: number]
  now: []
}>()

const onChange = (part: "h" | "m" | "s", event: Event) => {
  const value = Number((event.target as HTMLSelectElement).value)
  if (Number.isFinite(value)) emit("change", part, value)
}
</script>

<template>
  <div class="q-datetime-picker__time" role="group">
    <select
      class="q-datetime-picker__select"
      :aria-label="labels.hours || 'Hours'"
      @change="onChange('h', $event)"
    >
      <option v-for="h in props.hours" :key="h" :value="h" :selected="h === props.parts.h">
        {{ pad2(h) }}
      </option>
    </select>
    <span class="q-datetime-picker__sep" aria-hidden="true">:</span>
    <select
      class="q-datetime-picker__select"
      :aria-label="labels.minutes || 'Minutes'"
      @change="onChange('m', $event)"
    >
      <option v-for="m in props.minutes" :key="m" :value="m" :selected="m === props.parts.m">
        {{ pad2(m) }}
      </option>
    </select>
    <template v-if="props.showSeconds">
      <span class="q-datetime-picker__sep" aria-hidden="true">:</span>
      <select
        class="q-datetime-picker__select"
        :aria-label="labels.seconds || 'Seconds'"
        @change="onChange('s', $event)"
      >
        <option v-for="s in props.seconds" :key="s" :value="s" :selected="s === props.parts.s">
          {{ pad2(s) }}
        </option>
      </select>
    </template>
    <button v-if="props.nowBtn" type="button" class="q-datetime-picker__now" @click="emit('now')">
      {{ labels.now || 'Now' }}
    </button>
  </div>
</template>
