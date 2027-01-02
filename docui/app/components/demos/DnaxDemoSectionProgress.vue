<script setup lang="ts">
// Démos live de la page Section Progress (état par page).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
// La pastille est ancrée dans la boîte de défilement (`container`) : sur une page
// réelle elle flotte sur la fenêtre (position fixe).
import { computed, ref } from "vue"
import { useScrollSections } from "@dnax/ui/runtime"
import type { SectionProgressColor } from "@dnax/ui"

const props = defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "basic" | "colors" | "top" | "progress"
}>()

const box = ref<HTMLElement | null>(null)
const stagesBox = ref<HTMLElement | null>(null)

/** Les cinq sections de la démo — ids uniques par démo (4 boîtes sur la même page) */
const sections = computed(() => {
  const p = `sp-${props.demo}`
  return [
    {
      id: `${p}-intro`,
      title: "Introduction",
      body: "The pill floats over a long screen and carries two readings: a ring filled to how far down the page the reader is, and the title of the section they are in.",
    },
    {
      id: `${p}-install`,
      title: "Installation",
      body: "Section Progress ships with the library — no separate install. Drop the component next to the scroll surface and give it the items in the order they appear.",
    },
    {
      id: `${p}-setup`,
      title: "Setup",
      body: "useScrollSections watches the scroll and supplies both readings from one handler: which section is being read, and the fraction the ring is filled from.",
    },
    {
      id: `${p}-usage`,
      title: "Usage",
      body: "Press the pill to open the list of sections and jump to any of them. The list is a scroll area capped at about six rows, so twenty sections still open a list.",
    },
    {
      id: `${p}-end`,
      title: "At the end",
      body: "Being at the bottom of the scroll counts as being in the last section outright — there is no more scrolling left with which to reach its heading.",
    },
  ]
})

const ids = () => sections.value.map((s) => s.id)

const { active, scroll, scrollTo } = useScrollSections({
  ids,
  target: box,
  offset: 48, // ligne de lecture : 48 px sous le haut de la boîte
})

/** Couleur par section — une partie déclare sa couleur, les autres prennent le premier plan */
const colors: Record<string, SectionProgressColor> = {
  intro: "info",
  install: "primary",
  setup: "success",
  usage: "warning",
  end: "danger",
}

const colorOf = (id: string): SectionProgressColor | undefined => {
  if (props.demo !== "colors") return undefined
  const key = id.split("-").pop() ?? ""
  return colors[key]
}

/** Anneau piloté à la main (téléversement, étapes…) — rien n'est dérivé du défilement */
const uploaded = ref(0.35)
const stages = [
  { value: "pick", label: "Choose files" },
  { value: "upload", label: "Upload" },
  { value: "verify", label: "Verify" },
  { value: "done", label: "Finished" },
]
const stage = ref("upload")
</script>

<template>
  <div class="demo-sp">
    <!-- Pour la démo « progress » : pas de boîte défilante, la scène est pilotée à la main -->
    <template v-if="demo === 'progress'">
      <div ref="stagesBox" class="demo-sp__stages">
        <q-section-progress
          :progress="uploaded"
          :model-value="stage"
          :reveal-at="0"
          :container="stagesBox"
          :offset="12"
          placement="bottom-center"
          label="Sections"
          @update:model-value="stage = $event"
        >
          <q-section-progress-item v-for="s in stages" :key="s.value" :value="s.value">
            {{ s.label }}
          </q-section-progress-item>
        </q-section-progress>
        <div class="demo-sp__stage-field">
          <span class="demo-sp__stage-name">{{ stages.find((s) => s.value === stage)?.label }}</span>
          <q-slider v-model="uploaded" :min="0.05" :max="1" :step="0.05" label></q-slider>
        </div>
      </div>
    </template>

    <template v-else>
      <div ref="box" class="demo-sp__box">
        <section v-for="s in sections" :id="s.id" :key="s.id" class="demo-sp__section">
          <h4 class="demo-sp__title">{{ s.title }}</h4>
          <p class="demo-sp__text">{{ s.body }}</p>
        </section>
      </div>

      <q-section-progress
        v-model="active"
        :scroll="scroll"
        :container="box"
        :placement="demo === 'top' ? 'top-center' : 'bottom-center'"
        :offset="12"
        :reveal-at="24"
        @value-change="scrollTo"
      >
        <q-section-progress-item
          v-for="s in sections"
          :key="s.id"
          :value="s.id"
          :color="colorOf(s.id)"
        >
          {{ s.title }}
        </q-section-progress-item>
      </q-section-progress>
    </template>
  </div>
</template>

<style scoped>
.demo-sp {
  max-width: 520px;
}

/* la boîte qui défile — positionnée, pour que la pastille s'y ancre en absolu */
.demo-sp__box {
  position: relative;
  height: 340px;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--card);
  scrollbar-width: thin;
}

.demo-sp__section {
  padding: 18px 16px;
  border-bottom: 1px solid var(--border);
}

.demo-sp__section:last-child {
  border-bottom: none;
}

.demo-sp__title {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--foreground);
}

.demo-sp__text {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--muted-foreground);
}

/* la démo « progress » : un cadre où la pastille s'ancre, et le curseur qui la pilote */
.demo-sp__stages {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 220px;
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--card);
}

.demo-sp__stage-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: auto;
  max-width: 280px;
}

.demo-sp__stage-name {
  font-size: 13px;
  color: var(--muted-foreground);
}
</style>
