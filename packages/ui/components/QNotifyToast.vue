<script setup lang="ts">
// QNotifyToast — rendu d'une notification `$q.notify` (design « carte ») :
// pastille d'icône teintée par la sévérité, titre + description, boutons d'action,
// bouton fermer et barre de progression.
//
// Utilisé par lib/q.ts via `toast.custom` de vue-sonner : **le toast gère lui-même sa
// durée** (barre « temps restant ») parce que sonner ne relance pas son minuteur quand
// un toast est mis à jour en place (promesse, anti-doublon). On lui passe toujours
// `duration: Infinity` et c'est ce composant qui ferme via `onCloseToast`.
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue"
import { Icon } from "@iconify/vue"
import { colorValue, foregroundFor } from "../lib/colors"
import { icons } from "../lib/icons"
import {
  clampNotifyProgress,
  normalizeNotifyTheme,
  notifyIcon,
  notifyProgressMode,
  notifySeverity,
  notifyThemeSetting,
  notifyTimerPercent,
  type NotifyProgress,
  type NotifyTheme,
  type NotifyType,
} from "../lib/notify"
import { radiusStyleNative, useRadius } from "../lib/useComponentProps"
import type { RadiusProp } from "../lib/useComponentProps"

export interface NotifyAction {
  label: string
  handler?: () => void
}

interface Props {
  message?: string
  caption?: string
  icon?: string
  /** Couleur d'accent (token ou hex) — remplace celle du type */
  color?: string
  type?: NotifyType
  /** 0–100 (barre déterminée) | true (temps restant) | "indeterminate" (activité) |
   *  absent ou false (défaut : aucune barre) */
  progress?: NotifyProgress
  /** État chargement : spinner à la place de l'icône + barre indéterminée */
  loading?: boolean
  /** Durée d'affichage en ms ; 0 = reste jusqu'à fermeture */
  timeout?: number
  /** Bouton fermer (défaut : true) */
  showCloseButton?: boolean
  /** Thème visuel de CE toast (sinon le thème global : `QNotifyProvider.notifyTheme`
   *  ou `$q.notify.setTheme()`, `system` par défaut) */
  theme?: NotifyTheme
  actions?: NotifyAction[]
  /** Legacy : libellé d'une action unique */
  actionLabel?: string
  onAction?: () => void
  /** Ferme la notification (sans l'animation de sonner) */
  onDismiss?: () => void
  /** Fourni par sonner : ferme le toast avec son animation */
  onCloseToast?: () => void
  /** Fourni par sonner : toast survolé / déployé / onglet caché → minuteur en pause */
  isPaused?: boolean
  /** Incrémenté à chaque appel de `$q.notify` : relance le minuteur sur une mise à jour */
  nonce?: number
  /** Coins arrondis : true = md, ou none|xs|sm|md|lg. Défaut : le radius du
   *  q-config-provider (componentProps.QNotifyToast puis componentProps.default),
   *  sinon 14px (forme de la carte). */
  radius?: RadiusProp
}

const props = withDefaults(defineProps<Props>(), {
  timeout: 4000,
  showCloseButton: true,
  loading: false,
  isPaused: false,
})

const severity = computed(() => notifySeverity(props.type))

/** Token de couleur porté par une sévérité (donne aussi son `-foreground`). */
const SEVERITY_TOKENS: Record<string, string> = {
  default: "primary",
  success: "positive",
  error: "negative",
  warning: "warning",
  info: "info",
}

/** Source de la couleur d'accent : `color` explicite (token ou hex) sinon le token
 *  de la sévérité — sert à résoudre la couleur ET son texte contrasté. */
const accentSource = computed(() => props.color?.trim() || SEVERITY_TOKENS[severity.value] || "primary")
const accent = computed(() => colorValue(accentSource.value))
/** Texte lisible posé sur l'accent (thème `material` : fond plein accent) */
const accentFg = computed(() => foregroundFor(accentSource.value))

/** Thème effectif : prop du toast > thème global (provider / setTheme) → `system` */
const activeTheme = computed(() => normalizeNotifyTheme(props.theme ?? notifyThemeSetting.value))

// radius : prop du toast > componentProps.QNotifyToast.radius > componentProps.default.radius
// (le radius du q-config-provider, comme QCard/QDialog/QActionSheet). Sans valeur → le CSS
// garde 14px (forme de la carte).
const effectiveRadius = useRadius("QNotifyToast", () => props.radius)
const radiusStyle = computed<Record<string, string> | undefined>(() => {
  const style = radiusStyleNative(effectiveRadius.value)
  return style ? { "--q-notify-radius": style["--q-radius"]! } : undefined
})

const rootStyle = computed(() => ({
  "--q-notify-accent": accent.value,
  "--q-notify-accent-fg": accentFg.value,
  ...radiusStyle.value,
}))

const iconName = computed(() =>
  props.loading ? undefined : notifyIcon(severity.value, props.icon),
)

const progressMode = computed(() =>
  notifyProgressMode({ progress: props.progress, loading: props.loading, timeout: props.timeout }),
)

const determineWidth = computed(() =>
  clampNotifyProgress(typeof props.progress === "number" ? props.progress : 0),
)

/** Durée totale (ms) — 0 = pas de fermeture automatique */
const total = computed(() => (props.timeout > 0 ? props.timeout : 0))
/** Temps restant (ms) : décrémenté par le ticker, figé en pause */
const left = ref(total.value)

let ticker: ReturnType<typeof setInterval> | undefined
let last = 0

const stopTicker = () => {
  if (ticker) {
    clearInterval(ticker)
    ticker = undefined
  }
}

const close = () => {
  stopTicker()
  if (props.onCloseToast) props.onCloseToast()
  else props.onDismiss?.()
}

const startTicker = () => {
  stopTicker()
  if (!total.value || props.isPaused) return
  last = Date.now()
  ticker = setInterval(() => {
    const now = Date.now()
    left.value = Math.max(0, left.value - (now - last))
    last = now
    if (left.value <= 0) close()
  }, 80)
}

/** Repart de la durée pleine (montage, mise à jour en place, changement de durée) */
const restart = () => {
  left.value = total.value
  startTicker()
}

onMounted(restart)
onBeforeUnmount(stopTicker)

watch(
  () => props.isPaused,
  (paused) => {
    if (paused) stopTicker()
    else startTicker()
  },
)

watch([() => props.nonce, total], () => {
  // une mise à jour en place (même id) ré-arme le minuteur ; `isPaused` peut être
  // encore vrai pendant ce tick (toast survolé) → startTicker s'en charge
  left.value = total.value
  startTicker()
})

const barWidth = computed(() => {
  if (progressMode.value === "determinate") return `${determineWidth.value}%`
  if (progressMode.value === "timer") return `${notifyTimerPercent(left.value, total.value)}%`
  return undefined
})

const actionList = computed<NotifyAction[]>(() => {
  if (props.actions?.length) return props.actions
  if (props.actionLabel) return [{ label: props.actionLabel, handler: props.onAction }]
  return []
})

const runAction = (action: NotifyAction) => {
  action.handler?.()
  close()
}
</script>

<template>
  <div
    class="q-notify"
    :class="[
      `q-notify--${severity}`,
      `q-notify--theme-${activeTheme}`,
      {
        'q-notify--loading': loading,
        'q-notify--paused': isPaused,
        'q-notify--determinate': progressMode === 'determinate',
        'q-notify--indeterminate': progressMode === 'indeterminate',
        'q-notify--timer': progressMode === 'timer',
      },
    ]"
    :style="rootStyle"
    role="status"
    aria-live="polite"
  >
    <span class="q-notify__badge" aria-hidden="true">
      <span v-if="loading" class="q-notify__spinner" />
      <Icon v-else-if="iconName" :icon="iconName" class="q-notify__icon" />
    </span>

    <div class="q-notify__body">
      <div v-if="message" class="q-notify__message">{{ message }}</div>
      <div v-if="caption" class="q-notify__caption">{{ caption }}</div>
      <div v-if="actionList.length" class="q-notify__actions">
        <button
          v-for="(action, index) in actionList"
          :key="index"
          type="button"
          class="q-notify__action"
          @click="runAction(action)"
        >
          {{ action.label }}
        </button>
      </div>
    </div>

    <button
      v-if="showCloseButton"
      type="button"
      class="q-notify__close"
      aria-label="Fermer"
      @click="close"
    >
      <Icon :icon="icons.x" class="q-notify__close-icon" aria-hidden="true" />
    </button>

    <span
      v-if="progressMode === 'determinate' || progressMode === 'timer'"
      class="q-notify__progress"
      :class="`q-notify__progress--${progressMode}`"
      :style="{ width: barWidth }"
      aria-hidden="true"
    />
    <span
      v-else-if="progressMode === 'indeterminate'"
      class="q-notify__progress q-notify__progress--indeterminate"
      aria-hidden="true"
    />
  </div>
</template>
