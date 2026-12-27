<script setup lang="ts">
// QNotifyProvider — notifications $q.notify (vue-sonner / shadcn Sonner).
// Intégré dans QConfigProvider (rendu automatiquement par le plus externe),
// mais utilisable aussi en autonome : <q-notify-provider />.
import { watch } from "vue"
import { Toaster } from "vue-sonner"
import "vue-sonner/style.css" // styles du Toaster (sinon les toasts sont rendus mais invisibles)
import { normalizeNotifyTheme, notifyThemeSetting, type NotifyTheme } from "../lib/notify"

interface Props {
  /** Position des toasts (défaut : bottom-right) */
  position?: "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"
  /** Couleurs riches par type (success/error/…) */
  richColors?: boolean
  /** Bouton fermer natif de sonner (sans effet sur nos toasts : chaque
   *  `QNotifyToast` porte le sien — option `showCloseButton` de `$q.notify`). */
  closeButton?: boolean
  /** Thème de sonner (défaut : light). Les toasts `$q.notify` suivent les tokens
   *  CSS de `q-config-provider` (`--card`, `--foreground`, `--border`) : clair et
   *  sombre marchent sans réglage. */
  theme?: "light" | "dark" | "system"
  /**
   * Thème visuel des toasts `$q.notify` :
   * - `system` (défaut) — la carte suit le clair/sombre de l'application (tokens) ;
   * - `highlight` — carte claire soulignée par la couleur du type (bord accent) ;
   * - `pastel` — fond teinté doux de la couleur du type ;
   * - `material` — fond plein de la couleur du type, texte contrasté ;
   * - `dark` — carte sombre fixe ;
   * - `slate` — carte ardoise bleu-gris fixe.
   * Un toast peut surcharger le thème : `$q.notify({ theme: "pastel" })`.
   */
  notifyTheme?: NotifyTheme
}

const props = withDefaults(defineProps<Props>(), {
  position: "bottom-right",
  richColors: true,
  closeButton: true,
  theme: "light",
  notifyTheme: "system",
})

// Thème global des toasts : le provider est la source déclarative ; `$q.notify.setTheme()`
// reste possible à l'exécution (même ref partagée).
watch(
  () => props.notifyTheme,
  (theme) => {
    notifyThemeSetting.value = normalizeNotifyTheme(theme)
  },
  { immediate: true },
)
</script>

<template>
  <Toaster
    :position="props.position"
    :rich-colors="props.richColors"
    :close-button="props.closeButton"
    :theme="props.theme"
  />
</template>
