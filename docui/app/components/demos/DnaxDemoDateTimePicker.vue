<script setup lang="ts">
// Démos live de la page Date Time Picker (état par page).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { ref } from "vue"

defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "inline" | "popover" | "sheet" | "no-seconds" | "steps" | "modal"
}>()

const dtInline = ref<Date | null>(null)
const dtPopover = ref<Date | null>(null)
const dtSheet = ref<Date | null>(null)
const dtNoSeconds = ref<Date | null>(null)
const dtSteps = ref<Date | null>(null)
const dtModal = ref<Date | null>(null)

const fmt = (d: Date | null) =>
  d
    ? `${d.toLocaleDateString("en-GB")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`
    : "—"

const fmtShort = (d: Date | null) =>
  d
    ? `${d.toLocaleDateString("en-GB")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
    : "—"
</script>

<template>
  <div v-if="demo === 'inline'" class="demo-dtp">
    <q-date-time-picker v-model="dtInline" mode="inline" />
    <p class="demo-p demo-dtp__value">Selected: <code>{{ fmt(dtInline) }}</code></p>
  </div>

  <div v-else-if="demo === 'popover'" class="demo-dtp demo-dtp--field">
    <q-date-time-picker
      v-model="dtPopover"
      mode="popover"
      label="Appointment"
      placeholder="Pick a date and time"
      outlined
      clearable
      today-btn
      month-dropdown
    />
    <p class="demo-p demo-dtp__value">Selected: <code>{{ fmt(dtPopover) }}</code></p>
  </div>

  <div v-else-if="demo === 'sheet'" class="demo-dtp demo-dtp--field">
    <q-date-time-picker
      v-model="dtSheet"
      mode="sheet"
      label="Appointment"
      placeholder="Pick a date and time"
      outlined
      clearable
      now-btn
    />
    <p class="demo-p demo-dtp__value">Selected: <code>{{ fmt(dtSheet) }}</code></p>
  </div>

  <div v-else-if="demo === 'no-seconds'" class="demo-dtp demo-dtp--field">
    <q-date-time-picker
      v-model="dtNoSeconds"
      mode="popover"
      label="Departure"
      placeholder="Pick a date and time"
      outlined
      :with-seconds="false"
    />
    <p class="demo-p demo-dtp__value">Selected: <code>{{ fmtShort(dtNoSeconds) }}</code></p>
  </div>

  <div v-else-if="demo === 'steps'" class="demo-dtp demo-dtp--field">
    <q-date-time-picker
      v-model="dtSteps"
      mode="popover"
      label="Reminder"
      placeholder="Pick a date and time"
      outlined
      :hour-step="2"
      :minute-step="15"
      :with-seconds="false"
    />
    <p class="demo-p demo-dtp__value">Selected: <code>{{ fmtShort(dtSteps) }}</code></p>
  </div>

  <div v-else-if="demo === 'modal'" class="demo-dtp demo-dtp--field">
    <q-date-time-picker
      v-model="dtModal"
      mode="modal"
      title="Schedule a visit"
      label="Visit"
      placeholder="Pick a date and time"
      outlined
      today-btn
    />
    <p class="demo-p demo-dtp__value">Selected: <code>{{ fmt(dtModal) }}</code></p>
  </div>
</template>

<style scoped>
.demo-dtp {
  width: 100%;
  max-width: 360px;
}
.demo-dtp__value {
  margin: 10px 0 0;
  font-size: 13px;
  color: #8b93a1;
}
.demo-dtp__value code {
  background: rgb(25 118 210 / 0.08);
  color: var(--primary, #1976d2);
  padding: 1px 5px;
  border-radius: 5px;
}
</style>
