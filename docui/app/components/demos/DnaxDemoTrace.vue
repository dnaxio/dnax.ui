<script setup lang="ts">
// Démos live de la page Trace (état par page).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { ref } from "vue"

defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "basic" | "status" | "description" | "collapsible" | "link"
}>()

// — Repli contrôlé —
const openOutput = ref(true)
const openReasoning = ref(false)
const nodeOutput = "$ node --version\nv24.18.0"
</script>

<template>
  <!-- Lignes simples : une icône et un titre chacune -->
  <q-trace v-if="demo === 'basic'" class="demo-trace">
    <q-trace-line>
      <q-trace-icon>
        <q-icon name="lucide:search" />
      </q-trace-icon>
      <q-trace-title>Searched for minimumReleaseAge</q-trace-title>
    </q-trace-line>
    <q-trace-line>
      <q-trace-icon>
        <q-icon name="lucide:file-text" />
      </q-trace-icon>
      <q-trace-title>Read pnpm-workspace.yaml</q-trace-title>
    </q-trace-line>
    <q-trace-line>
      <q-trace-icon>
        <q-icon name="lucide:terminal" />
      </q-trace-icon>
      <q-trace-title>Ran pnpm install</q-trace-title>
    </q-trace-line>
  </q-trace>

  <!-- Statuts : terminé, erreur, en cours (scintille), à venir (estompé) -->
  <q-trace v-else-if="demo === 'status'" class="demo-trace">
    <q-trace-line>
      <q-trace-icon>
        <q-icon name="lucide:circle-check" />
      </q-trace-icon>
      <q-trace-title>Ran pnpm install</q-trace-title>
    </q-trace-line>
    <q-trace-line status="error">
      <q-trace-icon>
        <q-icon name="lucide:circle-alert" />
      </q-trace-icon>
      <q-trace-title>Failed to run pnpm lint</q-trace-title>
    </q-trace-line>
    <q-trace-line status="running">
      <q-trace-icon>
        <q-icon name="lucide:loader-circle" />
      </q-trace-icon>
      <q-trace-title>Running pnpm build</q-trace-title>
    </q-trace-line>
    <q-trace-line status="pending">
      <q-trace-icon>
        <q-icon name="lucide:circle" />
      </q-trace-icon>
      <q-trace-title>Run pnpm test</q-trace-title>
    </q-trace-line>
  </q-trace>

  <!-- Description : texte secondaire après le titre (delta, durée, comptage) -->
  <q-trace v-else-if="demo === 'description'" class="demo-trace">
    <q-trace-line>
      <q-trace-icon>
        <q-icon name="lucide:file-pen" />
      </q-trace-icon>
      <q-trace-title>Edited components/settings/notification-preferences-form.tsx</q-trace-title>
      <q-trace-description class="demo-trace-mono">+48 −12</q-trace-description>
    </q-trace-line>
    <q-trace-line>
      <q-trace-icon>
        <q-icon name="lucide:terminal" />
      </q-trace-icon>
      <q-trace-title>Ran pnpm test</q-trace-title>
      <q-trace-description>14s</q-trace-description>
    </q-trace-line>
    <q-trace-line>
      <q-trace-icon>
        <q-icon name="lucide:search" />
      </q-trace-icon>
      <q-trace-title>Searched for useChat</q-trace-title>
      <q-trace-description>8 results</q-trace-description>
    </q-trace-line>
  </q-trace>

  <!-- Repliable : le déclencheur porte la ligne, le détail s'ouvre au clic -->
  <q-trace v-else-if="demo === 'collapsible'" class="demo-trace">
    <q-trace-collapsible v-model="openOutput">
      <q-trace-collapsible-trigger>
        <q-trace-line>
          <q-trace-icon>
            <q-icon name="lucide:terminal" />
          </q-trace-icon>
          <q-trace-title>Ran node --version</q-trace-title>
        </q-trace-line>
      </q-trace-collapsible-trigger>
      <q-trace-collapsible-content>
        <pre class="demo-trace-pre">{{ nodeOutput }}</pre>
      </q-trace-collapsible-content>
    </q-trace-collapsible>

    <q-trace-collapsible v-model="openReasoning">
      <q-trace-collapsible-trigger>
        <q-trace-line>
          <q-trace-icon>
            <q-icon name="lucide:brain" />
          </q-trace-icon>
          <q-trace-title>Reasoning</q-trace-title>
        </q-trace-line>
      </q-trace-collapsible-trigger>
      <q-trace-collapsible-content>
        The lockfile disagrees with package.json — check what the last commit changed, then
        reproduce the install.
      </q-trace-collapsible-content>
    </q-trace-collapsible>

    <q-trace-collapsible default-open>
      <q-trace-collapsible-trigger>
        <q-trace-line>
          <q-trace-icon>
            <q-icon name="lucide:list-tree" />
          </q-trace-icon>
          <q-trace-title>Steps (uncontrolled, open by default)</q-trace-title>
        </q-trace-line>
      </q-trace-collapsible-trigger>
      <q-trace-collapsible-content>
        <q-trace>
          <q-trace-line>
            <q-trace-icon>
              <q-icon name="lucide:circle" />
            </q-trace-icon>
            <q-trace-title>Update pnpm-lock.yaml</q-trace-title>
          </q-trace-line>
        </q-trace>
      </q-trace-collapsible-content>
    </q-trace-collapsible>
  </q-trace>

  <!-- Lien : la ligne devient navigation (flèche « nouvel onglet » en icône de fin) -->
  <q-trace v-else-if="demo === 'link'" class="demo-trace">
    <a href="#link" @click.prevent>
      <q-trace-line>
        <q-trace-icon>
          <q-icon name="lucide:file-text" />
        </q-trace-icon>
        <q-trace-title>Read apps/v4/lib/docs.ts</q-trace-title>
        <q-trace-icon>
          <q-icon name="lucide:chevron-right" />
        </q-trace-icon>
      </q-trace-line>
    </a>
    <a href="https://pnpm.io/cli/install" target="_blank" rel="noreferrer">
      <q-trace-line>
        <q-trace-icon>
          <q-icon name="lucide:globe" />
        </q-trace-icon>
        <q-trace-title>
          pnpm install | pnpm.io
          <span class="demo-sr-only"> (opens in a new tab)</span>
        </q-trace-title>
        <q-trace-icon>
          <q-icon name="lucide:arrow-up-right" />
        </q-trace-icon>
      </q-trace-line>
    </a>
  </q-trace>
</template>

<style scoped>
.demo-trace {
  max-width: 420px;
}
.demo-trace-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.demo-trace-pre {
  margin: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  white-space: pre-wrap;
  color: inherit;
}
.demo-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
