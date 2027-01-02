<script setup lang="ts">
// Démos live de la page Plan (état par page).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { onBeforeUnmount, onMounted, ref } from "vue"
import type { PlanStepStatus } from "@dnax/ui"

const props = defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "rail" | "streaming" | "approval"
}>()

// — Repli contrôlé de la démo « rail » —
const open = ref(true)

// — Démo « streaming » : le plan s'écrit étape par étape, puis se termine —
const steps = [
  "Make the in-range test inclusive",
  "Round the band only where it stops",
  "Square the discs against the band",
  "Regenerate the docs page",
]

interface LivePlan {
  title: string
  summary: string
  steps: { title: string; status: PlanStepStatus }[]
}

const live = ref<LivePlan>({ title: "Planning…", summary: "", steps: [] })
const busy = ref(true)
let timers: ReturnType<typeof setTimeout>[] = []

const stop = () => {
  for (const id of timers) clearTimeout(id)
  timers = []
}

const replay = () => {
  stop()
  busy.value = true
  live.value = { title: "Planning…", summary: "", steps: [] }

  const push = (fn: () => void, delay: number) => timers.push(setTimeout(fn, delay))

  push(() => {
    live.value = { ...live.value, title: "Fix the calendar range" }
  }, 500)
  push(() => {
    live.value = { ...live.value, summary: "Four files, no API change." }
  }, 1400)
  steps.forEach((title, index) => {
    // l'étape arrive, puis passe « active », puis « done » quand la suivante démarre
    push(() => {
      live.value = {
        ...live.value,
        steps: [
          ...live.value.steps.map((s, i) => ({
            ...s,
            status: (i < index ? "done" : "active") as PlanStepStatus,
          })),
          { title, status: "active" as PlanStepStatus },
        ],
      }
    }, 2200 + index * 1100)
  })
  push(() => {
    live.value = {
      ...live.value,
      steps: live.value.steps.map((s) => ({ ...s, status: "done" as PlanStepStatus })),
    }
    busy.value = false
  }, 2200 + steps.length * 1100)
}

onBeforeUnmount(stop)
onMounted(() => {
  if (props.demo === "streaming") replay()
})

// — Démo « approval » : le bouton approuve (le plan passe alors tout en done) —
const approvedSteps = ref<PlanStepStatus[]>(["done", "done", "active", "pending"])
const approved = ref(false)
const approve = () => {
  approved.value = true
  approvedSteps.value = approvedSteps.value.map(() => "done")
}
const revise = () => {
  approved.value = false
  approvedSteps.value = ["done", "done", "active", "pending"]
}
</script>

<template>
  <div v-if="demo === 'rail'" class="demo-plan">
    <q-plan v-model="open">
      <q-plan-header>
        <q-plan-icon>
          <q-icon name="lucide:list-checks" />
        </q-plan-icon>
        <q-plan-title>Fix the calendar range</q-plan-title>
        <q-plan-description>Four files, no API change.</q-plan-description>
        <q-plan-action>
          <q-plan-progress></q-plan-progress>
          <q-plan-trigger></q-plan-trigger>
        </q-plan-action>
      </q-plan-header>
      <q-plan-content>
        <q-plan-steps>
          <q-plan-step status="done" meta="utils/date.ts">
            Make the in-range test inclusive
          </q-plan-step>
          <q-plan-step status="done" meta="calendar/index.tsx">
            Round the band only where it stops
          </q-plan-step>
          <q-plan-step status="active">Square the discs against the band</q-plan-step>
          <q-plan-step status="pending" meta="scripts/gen.mjs">Regenerate the docs page</q-plan-step>
        </q-plan-steps>
      </q-plan-content>
      <q-plan-footer>
        <q-btn outline label="Revise"></q-btn>
        <q-btn unelevated label="Approve"></q-btn>
      </q-plan-footer>
    </q-plan>
  </div>

  <div v-else-if="demo === 'streaming'" class="demo-plan">
    <q-plan :is-streaming="busy">
      <q-plan-header>
        <q-plan-icon>
          <q-icon name="lucide:list-checks" />
        </q-plan-icon>
        <q-plan-title>{{ live.title }}</q-plan-title>
        <q-plan-description>{{ live.summary }}</q-plan-description>
        <q-plan-action>
          <q-plan-progress></q-plan-progress>
        </q-plan-action>
      </q-plan-header>
      <q-plan-content>
        <q-plan-steps>
          <q-plan-step v-for="(step, index) in live.steps" :key="index" :status="step.status">
            {{ step.title }}
          </q-plan-step>
        </q-plan-steps>
      </q-plan-content>
    </q-plan>
    <q-btn outline size="sm" label="Replay" class="demo-plan__replay" :disable="busy" @click="replay"></q-btn>
  </div>

  <div v-else-if="demo === 'approval'" class="demo-plan">
    <q-plan>
      <q-plan-header>
        <q-plan-title>Migrate 4 components</q-plan-title>
        <q-plan-description>Reversible. Nothing is published.</q-plan-description>
        <q-plan-action>
          <q-plan-progress></q-plan-progress>
          <q-plan-trigger></q-plan-trigger>
        </q-plan-action>
      </q-plan-header>
      <q-plan-content>
        <q-plan-steps>
          <q-plan-step :status="approvedSteps[0]">Bake the tokens</q-plan-step>
          <q-plan-step :status="approvedSteps[1]">Rewrite the primitives</q-plan-step>
          <q-plan-step :status="approvedSteps[2]">Port the 4 components</q-plan-step>
          <q-plan-step :status="approvedSteps[3]">Regenerate the docs</q-plan-step>
        </q-plan-steps>
      </q-plan-content>
      <q-plan-footer layout="end">
        <q-btn outline label="Revise" @click="revise"></q-btn>
        <q-btn unelevated label="Approve" @click="approve"></q-btn>
      </q-plan-footer>
    </q-plan>
    <p class="demo-plan__note">{{ approved ? "Approved — the plan ran to the end." : "Waiting for approval…" }}</p>
  </div>
</template>

<style scoped>
.demo-plan {
  max-width: 440px;
}
.demo-plan__replay {
  margin-top: 12px;
}
.demo-plan__note {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--muted-foreground);
}
</style>
