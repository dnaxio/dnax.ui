<script setup lang="ts">
// Démos live de la page Plugin Notify ($q.notify : toasts programmatiques).
// Un seul composant par page, la prop `demo` sélectionne la démo à rendre.
import { ref } from "vue"
import { usePlugin } from "@dnax/ui/runtime"

defineProps<{
  /** Identifiant de la démo à afficher */
  demo: "live" | "features" | "themes"
}>()

const $q = usePlugin()

type NotifyType = "success" | "error" | "warning" | "info" | "positive" | "negative"

const fire = (type: NotifyType, message: string) => {
  $q.notify.show({ type, message, caption: "via $q.notify.show", position: "top-right", timeout: 2500 })
}

// — Progress : barre déterminée pilotée par `update` —
const progress = ref(0)

const fireProgress = () => {
  progress.value = 0
  const ctrl = $q.notify.show({
    type: "info",
    message: "Téléversement…",
    caption: "archive.zip",
    progress: 0,
    timeout: 0, // pas de fermeture auto : on ferme nous-mêmes
    position: "top-right",
  })
  const timer = setInterval(() => {
    progress.value = Math.min(100, progress.value + 20)
    ctrl.update({ progress: progress.value })
    if (progress.value >= 100) {
      clearInterval(timer)
      ctrl.update({ type: "success", message: "Téléversement terminé", progress: 100, timeout: 1500 })
    }
  }, 400)
}

// — Progress « temps restant » : la barre se vide avec le timeout —
const fireTimer = () => {
  $q.notify.show({
    type: "info",
    message: "Fermeture dans 4 s",
    progress: true,
    timeout: 4000,
    position: "top-right",
  })
}

// — Progress indéterminée : activité sans pourcentage —
const fireIndeterminate = () => {
  const ctrl = $q.notify.show({
    message: "Analyse des dossiers…",
    loading: true,
    progress: "indeterminate",
    timeout: 0,
    position: "top-right",
  })
  setTimeout(() => ctrl.dismiss(), 2500)
}

// — Promise : le même toast passe de « chargement » à « succès » / « erreur » —
const firePromise = (fail: boolean) => {
  const job = new Promise<string>((resolve, reject) =>
    setTimeout(() => (fail ? reject(new Error("Quota dépassé")) : resolve("report.pdf")), 1800),
  )
  $q.notify.promise(job, {
    loading: "Génération du rapport…",
    success: (name) => ({ message: "Rapport prêt", caption: name }),
    error: (err) => ({ message: "Échec de la génération", caption: (err as Error).message }),
    position: "top-right",
  })
}

// — Thèmes : un toast par thème (`system` suit le clair/sombre de l'app) —
const notifyThemes = ["system", "highlight", "pastel", "material", "dark", "slate"] as const

const fireTheme = (theme: (typeof notifyThemes)[number]) => {
  $q.notify.show({
    type: theme === "material" ? "info" : "success",
    message: `Theme: ${theme}`,
    caption: "via $q.notify.show({ theme })",
    theme,
    position: "top-right",
    timeout: 4000,
  })
}

// — Anti-doublon : rappeler le même message met à jour le toast affiché —
const fireDuplicate = () => {
  $q.notify.show({
    type: "warning",
    message: "Connexion instable",
    caption: "Cliquez plusieurs fois : un seul toast",
    position: "top-right",
  })
}
</script>

<template>
  <div v-if="demo === 'live'" class="demo-row">
    <q-btn no-caps color="positive" label="Success" @click="fire('success', 'Saved')" />
    <q-btn no-caps color="negative" label="Error" @click="fire('error', 'Failed')" />
    <q-btn no-caps color="warning" label="Warning" @click="fire('warning', 'Careful')" />
    <q-btn no-caps color="info" label="Info" @click="fire('info', 'Heads up')" />
  </div>

  <div v-else-if="demo === 'features'" class="demo-stack">
    <div class="demo-row">
      <q-btn no-caps outline color="primary" label="Progress (0 → 100)" @click="fireProgress" />
      <q-btn no-caps outline color="primary" label="Progress (timer)" @click="fireTimer" />
      <q-btn no-caps outline color="primary" label="Progress (indeterminate)" @click="fireIndeterminate" />
      <q-btn no-caps outline color="positive" label="Promise → success" @click="firePromise(false)" />
      <q-btn no-caps outline color="negative" label="Promise → error" @click="firePromise(true)" />
      <q-btn no-caps outline label="No duplicate" @click="fireDuplicate" />
    </div>
    <p class="demo-p">
      <code>progress</code> : aucune barre par défaut — <code>0–100</code> (déterminée),
      <code>true</code> (temps restant), <code>"indeterminate"</code> (activité).
      <code>$q.notify.promise()</code>, l'anti-doublon par type + message et
      <code>show-close-button</code> sont actifs par défaut.
    </p>
  </div>

  <div v-else-if="demo === 'themes'" class="demo-stack">
    <div class="demo-row">
      <q-btn
        v-for="theme in notifyThemes"
        :key="theme"
        no-caps
        outline
        :label="theme"
        @click="fireTheme(theme)"
      />
    </div>
    <p class="demo-p">
      <code>system</code> (défaut) suit le clair/sombre de <code>q-config-provider</code> ;
      <code>highlight</code>, <code>pastel</code>, <code>material</code>, <code>dark</code> et
      <code>slate</code> sont des variantes explicites.
    </p>
  </div>
</template>

<style scoped>
.demo-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.demo-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
</style>
